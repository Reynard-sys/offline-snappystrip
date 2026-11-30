import assert from "node:assert/strict";
import fsp from "node:fs/promises";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { NextRequest } from "next/server";

import { POST as postUploadUrl } from "@/app/api/media/upload-url/route";
import { PUT as putUploadAsset } from "@/app/api/media/upload/[assetId]/route";
import { POST as postMultipartUpload } from "@/app/api/media/upload/route";
import { POST as postEmailSend } from "@/app/api/email/send/route";
import { GET as getEmailOutbox, POST as postEmailOutbox } from "@/app/api/email/outbox/route";
import {
    getSmtpConfigSummary,
    isSmtpConfigured,
    resetEmailTransport,
    resolveSmtpConfig,
    SMTP_CONFIG_SETTING_KEY,
} from "@/lib/backend/email";
import { encryptJsonValue } from "@/lib/backend/encryption";
import {
    closeLocalDatabase,
    computeOutboxRetryDelayMs,
    countActiveEmailJobsForSession,
    enqueueEmailOutboxJob,
    flushEmailOutbox,
    getEmailOutboxJobById,
    getEmailOutboxSummary,
    getLocalMediaBucketDir,
    isEmailOutboxFlusherSchedulerRunning,
    listEmailOutboxJobs,
    mediaFileExists,
    readMediaFile,
    runExpiredCleanup,
    setAppSettingJson,
    startEmailOutboxFlusherScheduler,
    stopEmailOutboxFlusherScheduler,
    updateEmailOutboxJob,
    updateMediaAsset,
    waitForPendingEventBackups,
} from "@/lib/local";

const MANAGED_ENV_KEYS = [
    "NEXT_PUBLIC_APP_URL",
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
    "R2_ACCOUNT_ID",
    "R2_ACCESS_KEY_ID",
    "R2_SECRET_ACCESS_KEY",
    "R2_BUCKET_TEMP",
    "R2_BUCKET_COLLECTION",
    "DOWNLOAD_TOKEN_SECRET",
    "STRIP_CONFIG_ENCRYPTION_SECRET",
    "EMAIL_HASH_SECRET",
    "SMTP_HOST",
    "SMTP_PORT",
    "SMTP_USER",
    "SMTP_PASS",
    "SMTP_FROM",
    "SMTP_SECURE",
    "SMTP_TLS_REJECT_UNAUTHORIZED",
    "CRON_SECRET",
    "OUTBOX_ADMIN_SECRET",
    "SNAPPYSTRIP_OUTBOX_FLUSH_INTERVAL_MS",
    "SNAPPYSTRIP_DATA_DIR",
    "SNAPPYSTRIP_DB_PATH",
    "SNAPPYSTRIP_EVENT_BACKUP_DIR",
] as const;

type CapturedSmtpMessage = {
    mailFrom: string;
    rcptTo: string[];
    rawData: string;
    authCredentials: string | null;
};

type LocalSmtpServerHandle = {
    host: string;
    port: number;
    messages: CapturedSmtpMessage[];
    setBehavior: (behavior: {
        rejectNextDataCount?: number;
        rejectRecipient?: string;
        rejectCode?: string;
    }) => void;
    close: () => Promise<void>;
};

async function startLocalTestSmtpServer(): Promise<LocalSmtpServerHandle> {
    const messages: CapturedSmtpMessage[] = [];
    const activeSockets = new Set<net.Socket>();
    let rejectNextDataCount = 0;
    let rejectRecipient: string | null = null;
    let rejectCode = "451 Temporary local SMTP failure";

    const server = net.createServer((socket) => {
        activeSockets.add(socket);
        socket.on("error", () => {
            // Ignore client disconnects/resets during connectivity probes or pool shutdown.
        });
        socket.once("close", () => {
            activeSockets.delete(socket);
        });

        let buffer = "";
        let inDataMode = false;
        let dataLines: string[] = [];
        let mailFrom = "";
        let rcptTo: string[] = [];
        let authCredentials: string | null = null;
        let awaitingAuthLoginStep = 0;

        const send = (line: string) => {
            if (!socket.destroyed) {
                socket.write(`${line}\r\n`);
            }
        };

        send("220 localhost ESMTP SnappyStripTest");

        socket.on("data", (chunk: Buffer) => {
            buffer += chunk.toString("utf8");

            while (true) {
                const lineEnd = buffer.indexOf("\r\n");
                if (lineEnd === -1) break;

                const line = buffer.slice(0, lineEnd);
                buffer = buffer.slice(lineEnd + 2);

                if (inDataMode) {
                    if (line === ".") {
                        inDataMode = false;
                        const rawData = dataLines
                            .map((entry) => (entry.startsWith("..") ? entry.slice(1) : entry))
                            .join("\r\n");
                        dataLines = [];

                        if (rejectNextDataCount > 0) {
                            rejectNextDataCount -= 1;
                            send(rejectCode);
                        } else {
                            messages.push({
                                mailFrom,
                                rcptTo: [...rcptTo],
                                rawData,
                                authCredentials,
                            });
                            send("250 2.0.0 OK queued as local-test");
                        }
                        mailFrom = "";
                        rcptTo = [];
                    } else {
                        dataLines.push(line);
                    }
                    continue;
                }

                if (awaitingAuthLoginStep === 1) {
                    authCredentials = Buffer.from(line, "base64").toString("utf8");
                    awaitingAuthLoginStep = 2;
                    send("334 UGFzc3dvcmQ6");
                    continue;
                }
                if (awaitingAuthLoginStep === 2) {
                    authCredentials = `${authCredentials ?? ""}:${Buffer.from(line, "base64").toString("utf8")}`;
                    awaitingAuthLoginStep = 0;
                    send("235 2.7.0 Authentication successful");
                    continue;
                }

                const upper = line.toUpperCase();
                if (upper.startsWith("EHLO ") || upper.startsWith("HELO ")) {
                    send("250-localhost");
                    send("250-SIZE 35882577");
                    send("250 AUTH PLAIN LOGIN");
                } else if (upper.startsWith("AUTH PLAIN")) {
                    const token = line.slice("AUTH PLAIN".length).trim();
                    authCredentials = token
                        ? Buffer.from(token, "base64").toString("utf8")
                        : null;
                    send("235 2.7.0 Authentication successful");
                } else if (upper === "AUTH LOGIN") {
                    awaitingAuthLoginStep = 1;
                    send("334 VXNlcm5hbWU6");
                } else if (upper.startsWith("MAIL FROM:")) {
                    mailFrom = line.slice("MAIL FROM:".length).trim().replace(/^<|>$/g, "");
                    rcptTo = [];
                    send("250 2.1.0 OK");
                } else if (upper.startsWith("RCPT TO:")) {
                    const recipient = line.slice("RCPT TO:".length).trim().replace(/^<|>$/g, "");
                    if (rejectRecipient && recipient.toLowerCase() === rejectRecipient.toLowerCase()) {
                        send("550 5.1.1 User unknown");
                    } else {
                        rcptTo.push(recipient);
                        send("250 2.1.5 OK");
                    }
                } else if (upper === "DATA") {
                    inDataMode = true;
                    dataLines = [];
                    send("354 Start mail input; end with <CRLF>.<CRLF>");
                } else if (upper === "RSET") {
                    mailFrom = "";
                    rcptTo = [];
                    send("250 2.0.0 OK");
                } else if (upper === "NOOP") {
                    send("250 2.0.0 OK");
                } else if (upper === "QUIT") {
                    send("221 2.0.0 Bye");
                    socket.end();
                } else {
                    send("250 OK");
                }
            }
        });
    });

    await new Promise<void>((resolve, reject) => {
        server.once("error", reject);
        server.listen(0, "127.0.0.1", () => {
            server.off("error", reject);
            resolve();
        });
    });

    const address = server.address();
    if (!address || typeof address === "string") {
        throw new Error("Could not resolve local SMTP server port.");
    }

    return {
        host: "127.0.0.1",
        port: address.port,
        messages,
        setBehavior(behavior) {
            if (behavior.rejectNextDataCount !== undefined) {
                rejectNextDataCount = behavior.rejectNextDataCount;
            }
            if (behavior.rejectRecipient !== undefined) {
                rejectRecipient = behavior.rejectRecipient || null;
            }
            if (behavior.rejectCode !== undefined) {
                rejectCode = behavior.rejectCode;
            }
        },
        close: async () => {
            resetEmailTransport();
            for (const socket of activeSockets) {
                socket.destroy();
            }
            await new Promise<void>((resolve) => {
                server.close(() => resolve());
            });
        },
    };
}

function extractMimeAttachmentBytes(rawMime: string, filename: string): Buffer | null {
    const escapedName = filename.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const markerPattern = new RegExp(`filename=["']?${escapedName}["']?`, "i");
    const match = markerPattern.exec(rawMime);
    if (!match) return null;

    const afterHeaderStart = rawMime.indexOf("\r\n\r\n", match.index);
    if (afterHeaderStart === -1) return null;

    const bodyStart = afterHeaderStart + 4;
    const nextBoundary = rawMime.indexOf("\r\n--", bodyStart);
    const encodedBlock = (nextBoundary === -1 ? rawMime.slice(bodyStart) : rawMime.slice(bodyStart, nextBoundary))
        .replace(/[\r\n\s]/g, "");

    return Buffer.from(encodedBlock, "base64");
}

function makeFakeJpeg(label: string, size = 4096): Buffer {
    const header = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);
    const footer = Buffer.from([0xff, 0xd9]);
    const payload = Buffer.alloc(Math.max(32, size - header.length - footer.length), 0x52);
    Buffer.from(label).copy(payload, 0);
    return Buffer.concat([header, payload, footer]);
}

function makeFakeMp4(size = 512 * 1024): Buffer {
    const buf = Buffer.alloc(size);
    Buffer.from([
        0x00, 0x00, 0x00, 0x14,
        0x66, 0x74, 0x79, 0x70,
        0x69, 0x73, 0x6f, 0x6d,
        0x00, 0x00, 0x02, 0x00,
        0x69, 0x73, 0x6f, 0x6d,
    ]).copy(buf, 0);

    for (let i = 20; i < size; i += 1) {
        buf[i] = (i * 29 + 13) & 0xff;
    }

    return buf;
}

function extractCookieHeader(response: Response): string {
    const setCookies = response.headers.getSetCookie?.() ?? [];
    return setCookies
        .map((cookie) => cookie.split(";")[0]?.trim())
        .filter(Boolean)
        .join("; ");
}

async function listFilesRecursively(dirPath: string): Promise<string[]> {
    const results: string[] = [];

    async function walk(current: string): Promise<void> {
        const entries = await fsp.readdir(current, { withFileTypes: true }).catch(() => []);
        for (const entry of entries) {
            const fullPath = path.join(current, entry.name);
            if (entry.isDirectory()) {
                await walk(fullPath);
            } else if (entry.isFile()) {
                results.push(fullPath);
            }
        }
    }

    await walk(dirPath);
    return results;
}

async function withIsolatedOfflineEnv(
    fn: (ctx: { rootDir: string }) => Promise<void>,
): Promise<void> {
    const savedEnv: Record<string, string | undefined> = {};

    for (const key of MANAGED_ENV_KEYS) {
        savedEnv[key] = process.env[key];
        delete process.env[key];
    }

    const rootDir = await fsp.mkdtemp(path.join(os.tmpdir(), "snappystrip-issue6-"));
    process.env.SNAPPYSTRIP_DATA_DIR = rootDir;
    process.env.SNAPPYSTRIP_EVENT_BACKUP_DIR = path.join(rootDir, "event-backup");
    resetEmailTransport();
    stopEmailOutboxFlusherScheduler();
    closeLocalDatabase();

    try {
        await fn({ rootDir });
    } finally {
        await waitForPendingEventBackups();
        stopEmailOutboxFlusherScheduler();
        resetEmailTransport();
        closeLocalDatabase();

        for (const key of MANAGED_ENV_KEYS) {
            if (savedEnv[key] === undefined) {
                delete process.env[key];
            } else {
                process.env[key] = savedEnv[key];
            }
        }

        await fsp.rm(rootDir, { recursive: true, force: true });
    }
}

async function uploadLocalMediaAsset({
    mediaType,
    mimeType,
    source,
    bytes,
    cookie,
}: {
    mediaType: "final_image" | "video";
    mimeType: string;
    source: "render" | "video";
    bytes: Buffer;
    cookie?: string;
}): Promise<{ assetId: string; assetSessionToken: string; cookie: string }> {
    const uploadUrlReq = new NextRequest("http://localhost:3000/api/media/upload-url", {
        method: "POST",
        headers: {
            "content-type": "application/json",
            ...(cookie ? { cookie } : {}),
        },
        body: JSON.stringify({
            mediaType,
            mimeType,
            sizeBytes: bytes.byteLength,
            source,
        }),
    });
    const uploadUrlRes = await postUploadUrl(uploadUrlReq);
    assert.equal(uploadUrlRes.status, 200);
    const nextCookie = extractCookieHeader(uploadUrlRes) || cookie || "";
    const uploadUrlJson = (await uploadUrlRes.json()) as {
        assetId: string;
        assetSessionToken: string;
        uploadUrl: string;
    };

    const putReq = new NextRequest(`http://localhost:3000${uploadUrlJson.uploadUrl}`, {
        method: "PUT",
        headers: {
            "content-type": mimeType,
            ...(nextCookie ? { cookie: nextCookie } : {}),
        },
        body: new Uint8Array(bytes),
    });
    const putRes = await putUploadAsset(putReq, {
        params: Promise.resolve({ assetId: uploadUrlJson.assetId }),
    });
    assert.equal(putRes.status, 200);

    return {
        assetId: uploadUrlJson.assetId,
        assetSessionToken: uploadUrlJson.assetSessionToken,
        cookie: nextCookie,
    };
}

test("E2E: queues 2 JPEG + MP4 emails completely offline, enforces 2-per-session cap, survives temp cleanup, and flushes both via SMTP when internet returns", async () => {
    await withIsolatedOfflineEnv(async () => {
        const jpegBytes = makeFakeJpeg("E2E-OFFLINE-STRIP-JPEG", 12 * 1024);
        const mp4Bytes = makeFakeMp4(1_200_000); // ~1.14 MB (<= 3.65 MB target)

        // 1. Upload rendered strip JPEG + MP4 video completely offline (zero cloud or SMTP env vars).
        const imageUpload = await uploadLocalMediaAsset({
            mediaType: "final_image",
            mimeType: "image/jpeg",
            source: "render",
            bytes: jpegBytes,
        });
        const videoUpload = await uploadLocalMediaAsset({
            mediaType: "video",
            mimeType: "video/mp4",
            source: "video",
            bytes: mp4Bytes,
            cookie: imageUpload.cookie,
        });

        assert.equal(isSmtpConfigured(), false);

        // 2. Submit 1st email on /download while completely offline.
        const emailRes1 = await postEmailSend(
            new NextRequest("http://localhost:3000/api/email/send", {
                method: "POST",
                headers: {
                    "content-type": "application/json",
                    cookie: imageUpload.cookie,
                },
                body: JSON.stringify({
                    assetId: imageUpload.assetId,
                    assetSessionToken: imageUpload.assetSessionToken,
                    videoAssetId: videoUpload.assetId,
                    recipientEmail: "  alice.guest@example.com ",
                    deviceTimeZone: "Asia/Manila",
                    stripMode: "Standard 4",
                }),
            }),
        );
        assert.equal(emailRes1.status, 200);
        const emailBody1 = (await emailRes1.json()) as {
            ok: boolean;
            queued: boolean;
            jobId: string;
            deliveryMode: string;
        };
        assert.equal(emailBody1.ok, true);
        assert.equal(emailBody1.queued, true);
        assert.equal(emailBody1.deliveryMode, "image_and_video_attachment");

        // 3. Submit 2nd email in the same download session while completely offline.
        const emailRes2 = await postEmailSend(
            new NextRequest("http://localhost:3000/api/email/send", {
                method: "POST",
                headers: {
                    "content-type": "application/json",
                    cookie: imageUpload.cookie,
                },
                body: JSON.stringify({
                    assetId: imageUpload.assetId,
                    assetSessionToken: imageUpload.assetSessionToken,
                    videoAssetId: videoUpload.assetId,
                    recipientEmail: "bob.guest@example.com",
                    deviceTimeZone: "Asia/Manila",
                    stripMode: "Standard 4",
                }),
            }),
        );
        assert.equal(emailRes2.status, 200);
        const emailBody2 = (await emailRes2.json()) as {
            ok: boolean;
            queued: boolean;
            jobId: string;
            deliveryMode: string;
        };
        assert.equal(emailBody2.ok, true);
        assert.equal(emailBody2.queued, true);
        assert.equal(emailBody2.deliveryMode, "image_and_video_attachment");

        // 4. Attempting a 3rd email in the same download session while still offline MUST hit 429 limit.
        const emailRes3 = await postEmailSend(
            new NextRequest("http://localhost:3000/api/email/send", {
                method: "POST",
                headers: {
                    "content-type": "application/json",
                    cookie: imageUpload.cookie,
                },
                body: JSON.stringify({
                    assetId: imageUpload.assetId,
                    assetSessionToken: imageUpload.assetSessionToken,
                    videoAssetId: videoUpload.assetId,
                    recipientEmail: "charlie.guest@example.com",
                    deviceTimeZone: "Asia/Manila",
                    stripMode: "Standard 4",
                }),
            }),
        );
        assert.equal(emailRes3.status, 429);

        // Verify SQLite email_outbox state + media/outbox/ attachment files on disk.
        const job1 = getEmailOutboxJobById(emailBody1.jobId);
        const job2 = getEmailOutboxJobById(emailBody2.jobId);
        assert.ok(job1 && job2);
        assert.equal(job1.status, "queued");
        assert.equal(job2.status, "queued");
        assert.equal(job1.recipient_email, "alice.guest@example.com");
        assert.equal(job2.recipient_email, "bob.guest@example.com");
        assert.equal(job1.strip_mode, "Standard 4");
        assert.equal(countActiveEmailJobsForSession(job1.download_session_id), 2);
        assert.ok(job1.image_attachment_key && job1.video_attachment_key);
        assert.ok(job2.image_attachment_key && job2.video_attachment_key);
        assert.deepEqual(
            await readMediaFile({ bucket: "outbox", objectKey: job1.image_attachment_key }),
            jpegBytes,
        );
        assert.deepEqual(
            await readMediaFile({ bucket: "outbox", objectKey: job1.video_attachment_key }),
            mp4Bytes,
        );

        // 5. Simulate venue remaining offline for 14 hours so temp media expires and cleanup runs.
        // Outbox copies in media/outbox/ MUST survive completely intact!
        const futureAfterTempExpiry = new Date(Date.now() + 14 * 60 * 60 * 1000);
        const cleanupResult = await runExpiredCleanup({ now: futureAfterTempExpiry });
        assert.equal(cleanupResult.deletedFiles, 2); // Both temp JPEG + temp MP4 cleaned up
        assert.equal(cleanupResult.deletedEmailOutboxJobs, 0);
        assert.equal(
            await mediaFileExists({ bucket: "outbox", objectKey: job1.image_attachment_key }),
            true,
        );
        assert.equal(
            await mediaFileExists({ bucket: "outbox", objectKey: job1.video_attachment_key }),
            true,
        );

        // 6. While SMTP is not configured, flushing leaves jobs cleanly queued without failing them.
        const noSmtpFlush = await flushEmailOutbox();
        assert.equal(noSmtpFlush.skippedReason, "smtp_not_configured");
        assert.equal(noSmtpFlush.attempted, 0);
        assert.equal(getEmailOutboxJobById(job1.id)?.status, "queued");

        // 7. Even with SMTP configured, when internet/SMTP is unreachable (offline), jobs remain queued.
        process.env.SMTP_HOST = "127.0.0.1";
        process.env.SMTP_PORT = "1"; // Unreachable closed port
        process.env.SMTP_USER = "booth@snappystrip.local";
        process.env.SMTP_PASS = "super-secret-smtp-pass";
        process.env.SMTP_FROM = "SnappyStrip <booth@snappystrip.local>";
        process.env.SMTP_SECURE = "false";

        const offlineFlush = await flushEmailOutbox({ connectivityTimeoutMs: 500 });
        assert.equal(offlineFlush.skippedReason, "offline");
        assert.equal(offlineFlush.attempted, 0);
        assert.equal(getEmailOutboxJobById(job1.id)?.attempt_count, 0);
        assert.equal(getEmailOutboxJobById(job2.id)?.attempt_count, 0);

        // 8. Restore internet connectivity -> real local SMTP server comes online!
        const smtpServer = await startLocalTestSmtpServer();
        try {
            process.env.SMTP_HOST = smtpServer.host;
            process.env.SMTP_PORT = String(smtpServer.port);

            const onlineFlush = await flushEmailOutbox();
            assert.equal(onlineFlush.skippedReason, null);
            assert.equal(onlineFlush.attempted, 2);
            assert.equal(onlineFlush.sent, 2);
            assert.equal(onlineFlush.failed, 0);
            assert.equal(onlineFlush.deletedAttachmentFiles, 4); // 2 JPEGs + 2 MP4s removed
            assert.deepEqual(onlineFlush.summary, {
                queued: 0,
                sending: 0,
                sent: 2,
                failed: 0,
                total: 2,
            });

            // Verify both real SMTP messages delivered with exact JPEG + MP4 attachments and ZERO dead links.
            assert.equal(smtpServer.messages.length, 2);
            assert.deepEqual(smtpServer.messages[0].rcptTo, ["alice.guest@example.com"]);
            assert.deepEqual(smtpServer.messages[1].rcptTo, ["bob.guest@example.com"]);

            for (const msg of smtpServer.messages) {
                assert.equal(msg.mailFrom, "booth@snappystrip.local");
                assert.match(msg.rawData, /Subject: Your SnappyStrip photo \+ video are ready!/);
                assert.equal(msg.rawData.includes("192.168."), false, "Must not contain dead LAN IP links");
                assert.equal(msg.rawData.includes("127.0.0.1"), false, "Must not contain localhost IP links");
                assert.equal(msg.rawData.includes("http://localhost"), false, "Must not contain localhost URLs");
                assert.equal(msg.rawData.includes("/d/"), false, "Must not contain local /d/ download links");
                assert.equal(msg.rawData.includes("r2.cloudflarestorage"), false, "Must not reference R2");

                const receivedJpeg = extractMimeAttachmentBytes(msg.rawData, "snappystrip.jpg");
                const receivedMp4 = extractMimeAttachmentBytes(msg.rawData, "snappystrip-video.mp4");
                assert.ok(receivedJpeg, "Expected snappystrip.jpg attachment in MIME message");
                assert.ok(receivedMp4, "Expected snappystrip-video.mp4 attachment in MIME message");
                assert.deepEqual(receivedJpeg, jpegBytes);
                assert.deepEqual(receivedMp4, mp4Bytes);
            }

            // Verify DB status updated to sent and media/outbox/ directory is clean of sent files!
            const sentJob1 = getEmailOutboxJobById(job1.id);
            const sentJob2 = getEmailOutboxJobById(job2.id);
            assert.equal(sentJob1?.status, "sent");
            assert.equal(sentJob1?.attempt_count, 1);
            assert.ok(sentJob1?.sent_at);
            assert.ok(sentJob1?.provider_message_id);
            assert.equal(sentJob1?.error_message, null);
            assert.equal(sentJob1?.image_attachment_key, null);
            assert.equal(sentJob1?.video_attachment_key, null);
            assert.ok(sentJob1?.delete_after);

            assert.equal(sentJob2?.status, "sent");
            assert.equal(sentJob2?.image_attachment_key, null);
            assert.equal(sentJob2?.video_attachment_key, null);

            const remainingOutboxFiles = await listFilesRecursively(getLocalMediaBucketDir("outbox"));
            assert.deepEqual(remainingOutboxFiles, []);

            // 9. Per-session limit MUST still block a 3rd email even after both jobs transitioned to "sent"!
            // Re-activate image asset expiry just to test the session limit specifically.
            updateMediaAsset(imageUpload.assetId, {
                deletedAt: null,
                expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
            });
            const emailResAfterSent = await postEmailSend(
                new NextRequest("http://localhost:3000/api/email/send", {
                    method: "POST",
                    headers: {
                        "content-type": "application/json",
                        cookie: imageUpload.cookie,
                    },
                    body: JSON.stringify({
                        assetId: imageUpload.assetId,
                        assetSessionToken: imageUpload.assetSessionToken,
                        recipientEmail: "late.guest@example.com",
                    }),
                }),
            );
            assert.equal(emailResAfterSent.status, 429);
        } finally {
            await smtpServer.close();
        }
    });
});

test("Photo-only email and direct multipart upload attach media directly with zero dead links", async () => {
    await withIsolatedOfflineEnv(async () => {
        const smtpServer = await startLocalTestSmtpServer();

        try {
            process.env.SMTP_HOST = smtpServer.host;
            process.env.SMTP_PORT = String(smtpServer.port);
            process.env.SMTP_USER = "booth@snappystrip.local";
            process.env.SMTP_PASS = "pass-123";
            process.env.SMTP_FROM = "SnappyStrip <booth@snappystrip.local>";
            process.env.SMTP_SECURE = "false";

            // 1. Photo-only via JSON stored asset flow
            const photoBytes = makeFakeJpeg("PHOTO-ONLY-STRIP", 8192);
            const photoUpload = await uploadLocalMediaAsset({
                mediaType: "final_image",
                mimeType: "image/jpeg",
                source: "render",
                bytes: photoBytes,
            });

            const jsonEmailRes = await postEmailSend(
                new NextRequest("http://localhost:3000/api/email/send", {
                    method: "POST",
                    headers: {
                        "content-type": "application/json",
                        cookie: photoUpload.cookie,
                    },
                    body: JSON.stringify({
                        assetId: photoUpload.assetId,
                        assetSessionToken: photoUpload.assetSessionToken,
                        recipientEmail: "photo.only@example.com",
                        stripMode: "IG story",
                    }),
                }),
            );
            assert.equal(jsonEmailRes.status, 200);
            const jsonEmailBody = (await jsonEmailRes.json()) as { deliveryMode: string; jobId: string };
            assert.equal(jsonEmailBody.deliveryMode, "image_attachment");

            // 2. Direct multipart/form-data upload with JPEG + MP4
            const directJpeg = makeFakeJpeg("DIRECT-MULTIPART-JPEG", 6144);
            const directMp4 = makeFakeMp4(64 * 1024);
            const formData = new FormData();
            formData.append("recipientEmail", "multipart@example.com");
            formData.append("stripMode", "Standard 3");
            formData.append("file", new File([new Uint8Array(directJpeg)], "strip.jpg", { type: "image/jpeg" }));
            formData.append("videoFile", new File([new Uint8Array(directMp4)], "strip.mp4", { type: "video/mp4" }));

            const multipartRes = await postEmailSend(
                new NextRequest("http://localhost:3000/api/email/send", {
                    method: "POST",
                    headers: {
                        cookie: photoUpload.cookie,
                    },
                    body: formData,
                }),
            );
            assert.equal(multipartRes.status, 200);
            const multipartBody = (await multipartRes.json()) as { deliveryMode: string };
            assert.equal(multipartBody.deliveryMode, "image_and_video_attachment");

            const flush = await flushEmailOutbox();
            assert.equal(flush.sent, 2);
            assert.equal(flush.failed, 0);
            assert.equal(smtpServer.messages.length, 2);

            // Photo-only message checks
            const photoMsg = smtpServer.messages[0];
            assert.match(photoMsg.rawData, /Subject: Your SnappyStrip photo is ready!/);
            assert.deepEqual(extractMimeAttachmentBytes(photoMsg.rawData, "snappystrip.jpg"), photoBytes);
            assert.equal(extractMimeAttachmentBytes(photoMsg.rawData, "snappystrip-video.mp4"), null);
            assert.equal(photoMsg.rawData.includes("/d/"), false);

            // Multipart photo+video checks
            const multiMsg = smtpServer.messages[1];
            assert.match(multiMsg.rawData, /Subject: Your SnappyStrip photo \+ video are ready!/);
            assert.deepEqual(extractMimeAttachmentBytes(multiMsg.rawData, "snappystrip.jpg"), directJpeg);
            assert.deepEqual(extractMimeAttachmentBytes(multiMsg.rawData, "snappystrip-video.mp4"), directMp4);
            assert.equal(multiMsg.rawData.includes("/d/"), false);

            const remainingOutboxFiles = await listFilesRecursively(getLocalMediaBucketDir("outbox"));
            assert.deepEqual(remainingOutboxFiles, []);
        } finally {
            await smtpServer.close();
        }
    });
});

test("Handles retryable SMTP failures with exponential backoff, per-recipient isolation, connectivity drop abort, and crash recovery", async () => {
    await withIsolatedOfflineEnv(async () => {
        const smtpServer = await startLocalTestSmtpServer();

        try {
            process.env.SMTP_HOST = smtpServer.host;
            process.env.SMTP_PORT = String(smtpServer.port);
            process.env.SMTP_USER = "booth@snappystrip.local";
            process.env.SMTP_PASS = "secret-password-do-not-leak";
            process.env.SMTP_FROM = "SnappyStrip <booth@snappystrip.local>";
            process.env.SMTP_SECURE = "false";

            // 1. Transient SMTP 451 error -> marks failed with attempt_count=1, preserves attachment, respects backoff, succeeds on retry.
            const img1 = makeFakeJpeg("RETRY-JOB-1", 4096);
            const enqueued1 = await enqueueEmailOutboxJob({
                downloadSessionId: "session-retry-1",
                recipientEmail: "retry1@example.com",
                imageBuffer: { data: img1, mimeType: "image/jpeg" },
            });
            assert.equal(enqueued1.ok, true);
            const jobId1 = enqueued1.job.id;
            const imgKey1 = enqueued1.job.image_attachment_key!;

            smtpServer.setBehavior({
                rejectNextDataCount: 1,
                rejectCode: "451 Temporary server busy password=leakme",
            });

            const t0 = new Date("2026-11-30T10:00:00.000Z");
            const firstFlush = await flushEmailOutbox({ now: t0 });
            assert.equal(firstFlush.attempted, 1);
            assert.equal(firstFlush.sent, 0);
            assert.equal(firstFlush.failed, 1);

            const failedRow = getEmailOutboxJobById(jobId1);
            assert.equal(failedRow?.status, "failed");
            assert.equal(failedRow?.attempt_count, 1);
            assert.ok(failedRow?.error_message?.includes("[REDACTED]"));
            assert.equal(failedRow?.error_message?.includes("leakme"), false);
            assert.ok(failedRow?.next_attempt_at);
            // Attachment MUST still exist on disk for retry!
            assert.equal(await mediaFileExists({ bucket: "outbox", objectKey: imgKey1 }), true);

            // Non-forced flush before backoff window expires MUST skip.
            const tooSoonFlush = await flushEmailOutbox({
                now: new Date(t0.getTime() + 5_000),
                force: false,
            });
            assert.equal(tooSoonFlush.skippedReason, "empty");
            assert.equal(tooSoonFlush.attempted, 0);

            // Non-forced flush after backoff window elapses retries and succeeds!
            const afterBackoff = new Date(t0.getTime() + computeOutboxRetryDelayMs(1) + 1_000);
            const secondFlush = await flushEmailOutbox({ now: afterBackoff, force: false });
            assert.equal(secondFlush.attempted, 1);
            assert.equal(secondFlush.sent, 1);
            assert.equal(secondFlush.failed, 0);
            assert.equal(getEmailOutboxJobById(jobId1)?.status, "sent");
            assert.equal(getEmailOutboxJobById(jobId1)?.attempt_count, 2);
            assert.equal(getEmailOutboxJobById(jobId1)?.error_message, null);
            assert.equal(await mediaFileExists({ bucket: "outbox", objectKey: imgKey1 }), false);

            // 2. Non-connectivity failure on Job A during forced flush MUST NOT block Job B!
            const badRecipientJob = await enqueueEmailOutboxJob({
                downloadSessionId: "session-iso-a",
                recipientEmail: "bad-address@example.com",
                imageBuffer: { data: makeFakeJpeg("BAD-RCPT", 2048), mimeType: "image/jpeg" },
            });
            const goodRecipientJob = await enqueueEmailOutboxJob({
                downloadSessionId: "session-iso-b",
                recipientEmail: "good-address@example.com",
                imageBuffer: { data: makeFakeJpeg("GOOD-RCPT", 2048), mimeType: "image/jpeg" },
            });
            assert.ok(badRecipientJob.ok);
            assert.ok(goodRecipientJob.ok);

            smtpServer.setBehavior({ rejectRecipient: "bad-address@example.com" });
            const isoFlush = await flushEmailOutbox({ force: true });
            assert.equal(isoFlush.attempted, 2);
            assert.equal(isoFlush.failed, 1);
            assert.equal(isoFlush.sent, 1);
            assert.equal(getEmailOutboxJobById(badRecipientJob.job.id)?.status, "failed");
            assert.equal(getEmailOutboxJobById(goodRecipientJob.job.id)?.status, "sent");
            smtpServer.setBehavior({ rejectRecipient: "" });

            // Re-flush bad job now that recipient is accepted, clean it up.
            const fixBadFlush = await flushEmailOutbox({ force: true });
            assert.equal(fixBadFlush.sent, 1);

            // 3. Mid-batch connectivity error (ECONNRESET) aborts pass cleanly so subsequent jobs stay queued.
            const connJob1 = await enqueueEmailOutboxJob({
                downloadSessionId: "session-drop-1",
                recipientEmail: "drop1@example.com",
                imageBuffer: { data: makeFakeJpeg("DROP-1", 2048), mimeType: "image/jpeg" },
            });
            const connJob2 = await enqueueEmailOutboxJob({
                downloadSessionId: "session-drop-2",
                recipientEmail: "drop2@example.com",
                imageBuffer: { data: makeFakeJpeg("DROP-2", 2048), mimeType: "image/jpeg" },
            });
            assert.ok(connJob1.ok);
            assert.ok(connJob2.ok);

            const dropFlush = await flushEmailOutbox({
                skipConnectivityCheck: true,
                sendMail: async () => {
                    const err = new Error("Socket closed unexpectedly") as NodeJS.ErrnoException;
                    err.code = "ECONNRESET";
                    throw err;
                },
            });
            assert.equal(dropFlush.abortedOnConnectivityDrop, true);
            assert.equal(dropFlush.attempted, 1);
            assert.equal(getEmailOutboxJobById(connJob1.job.id)?.status, "failed");
            assert.equal(getEmailOutboxJobById(connJob2.job.id)?.status, "queued");
            assert.equal(getEmailOutboxJobById(connJob2.job.id)?.attempt_count, 0);

            // 4. Crash recovery: a job stuck in "sending" is recovered back to "queued" and sent.
            updateEmailOutboxJob(connJob2.job.id, { status: "sending" });
            const staleFuture = new Date(Date.now() + 10 * 60 * 1000);
            const recoveryFlush = await flushEmailOutbox({ now: staleFuture, force: true });
            assert.equal(recoveryFlush.recoveredStaleSending, 1);
            assert.equal(recoveryFlush.sent, 2);
            assert.equal(getEmailOutboxJobById(connJob1.job.id)?.status, "sent");
            assert.equal(getEmailOutboxJobById(connJob2.job.id)?.status, "sent");
        } finally {
            await smtpServer.close();
        }
    });
});

test("Supports encrypted app_settings SMTP config, loopback-only /api/email/outbox admin API, and automatic periodic flusher", async () => {
    await withIsolatedOfflineEnv(async () => {
        const smtpServer = await startLocalTestSmtpServer();

        try {
            // Configure SMTP purely via encrypted SQLite app_settings (zero SMTP_* env vars!).
            setAppSettingJson(
                SMTP_CONFIG_SETTING_KEY,
                encryptJsonValue({
                    host: smtpServer.host,
                    port: smtpServer.port,
                    secure: false,
                    user: "keychain-user@snappystrip.local",
                    pass: "keychain-super-secret",
                    from: "SnappyStrip Booth <booth@snappystrip.local>",
                }),
            );

            const resolved = resolveSmtpConfig();
            assert.equal(resolved?.source, "settings");
            assert.equal(resolved?.host, smtpServer.host);
            assert.equal(resolved?.port, smtpServer.port);

            const summary = getSmtpConfigSummary();
            assert.equal(summary.configured, true);
            assert.equal(summary.source, "settings");
            assert.equal(summary.hasCredentials, true);
            assert.equal("pass" in summary, false);

            // Queue a job offline via repository helper.
            const queued = await enqueueEmailOutboxJob({
                downloadSessionId: "session-admin-1",
                recipientEmail: "operator.test@example.com",
                imageBuffer: { data: makeFakeJpeg("OPERATOR-TEST", 3072), mimeType: "image/jpeg" },
            });
            assert.equal(queued.ok, true);

            // Non-loopback LAN request to /api/email/outbox MUST be rejected (401 Unauthorized).
            const lanGetRes = await getEmailOutbox(
                new NextRequest("http://192.168.1.50:3000/api/email/outbox", {
                    headers: { host: "192.168.1.50:3000" },
                }),
            );
            assert.equal(lanGetRes.status, 401);

            const lanPostRes = await postEmailOutbox(
                new NextRequest("http://192.168.1.50:3000/api/email/outbox", {
                    method: "POST",
                    headers: { host: "192.168.1.50:3000" },
                }),
            );
            assert.equal(lanPostRes.status, 401);

            // Loopback GET returns accurate counts + redacted SMTP summary.
            const localGetRes = await getEmailOutbox(
                new NextRequest("http://localhost:3000/api/email/outbox", {
                    headers: { host: "localhost:3000" },
                }),
            );
            assert.equal(localGetRes.status, 200);
            const localGetBody = (await localGetRes.json()) as {
                summary: { queued: number; sent: number };
                smtp: { configured: boolean; pass?: string };
                jobs: Array<{ id: string; status: string }>;
            };
            assert.equal(localGetBody.summary.queued, 1);
            assert.equal(localGetBody.smtp.configured, true);
            assert.equal(localGetBody.smtp.pass, undefined);
            assert.equal(localGetBody.jobs[0]?.id, queued.job.id);

            // Loopback POST manually flushes queued job immediately!
            const localPostRes = await postEmailOutbox(
                new NextRequest("http://localhost:3000/api/email/outbox", {
                    method: "POST",
                    headers: {
                        host: "localhost:3000",
                        "content-type": "application/json",
                    },
                    body: JSON.stringify({ force: true }),
                }),
            );
            assert.equal(localPostRes.status, 200);
            const localPostBody = (await localPostRes.json()) as { sent: number };
            assert.equal(localPostBody.sent, 1);
            assert.equal(smtpServer.messages.length, 1);

            // Automatic periodic flusher scheduler picks up a newly queued email on tick.
            const autoQueued = await enqueueEmailOutboxJob({
                downloadSessionId: "session-auto-scheduler",
                recipientEmail: "auto.flush@example.com",
                imageBuffer: { data: makeFakeJpeg("AUTO-FLUSH", 2048), mimeType: "image/jpeg" },
            });
            assert.equal(autoQueued.ok, true);

            const scheduler = startEmailOutboxFlusherScheduler({
                intervalMs: 40,
                runImmediately: false,
            });
            assert.equal(isEmailOutboxFlusherSchedulerRunning(), true);

            const deadline = Date.now() + 2_000;
            while (Date.now() < deadline && getEmailOutboxJobById(autoQueued.job.id)?.status !== "sent") {
                await new Promise((resolve) => setTimeout(resolve, 25));
            }

            assert.equal(getEmailOutboxJobById(autoQueued.job.id)?.status, "sent");
            assert.equal(scheduler.lastResult?.sent, 1);
            assert.equal(smtpServer.messages.length, 2);

            stopEmailOutboxFlusherScheduler();
            assert.equal(isEmailOutboxFlusherSchedulerRunning(), false);
        } finally {
            await smtpServer.close();
        }
    });
});

test("Rejects unauthorized sessions, unwritten/expired assets, oversized videos, and preserves mixed queued+sent limit", async () => {
    await withIsolatedOfflineEnv(async () => {
        // 1. Missing creator session cookie -> 401
        const noCookieRes = await postEmailSend(
            new NextRequest("http://localhost:3000/api/email/send", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({
                    assetId: "00000000-0000-4000-8000-000000000001",
                    assetSessionToken: "x".repeat(40),
                    recipientEmail: "guest@example.com",
                }),
            }),
        );
        assert.equal(noCookieRes.status, 401);

        // 2. Asset created via upload-url WITHOUT PUT bytes on disk -> 404
        const uploadUrlRes = await postUploadUrl(
            new NextRequest("http://localhost:3000/api/media/upload-url", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({
                    mediaType: "final_image",
                    mimeType: "image/jpeg",
                    sizeBytes: 2048,
                    source: "render",
                }),
            }),
        );
        const cookie = extractCookieHeader(uploadUrlRes);
        const unwritten = (await uploadUrlRes.json()) as {
            assetId: string;
            assetSessionToken: string;
        };

        const unwrittenRes = await postEmailSend(
            new NextRequest("http://localhost:3000/api/email/send", {
                method: "POST",
                headers: {
                    "content-type": "application/json",
                    cookie,
                },
                body: JSON.stringify({
                    assetId: unwritten.assetId,
                    assetSessionToken: unwritten.assetSessionToken,
                    recipientEmail: "guest@example.com",
                }),
            }),
        );
        assert.equal(unwrittenRes.status, 404);
        assert.equal(listEmailOutboxJobs().length, 0);

        // 3. Oversized video (> 15 MB) uploaded via multipart -> rejected with 413 for email attachment!
        const validImage = await uploadLocalMediaAsset({
            mediaType: "final_image",
            mimeType: "image/jpeg",
            source: "render",
            bytes: makeFakeJpeg("VALID-IMG", 4096),
            cookie,
        });
        const oversizedVideoForm = new FormData();
        oversizedVideoForm.append("mediaType", "video");
        oversizedVideoForm.append("mimeType", "video/mp4");
        oversizedVideoForm.append("source", "video");
        oversizedVideoForm.append(
            "file",
            new File([new Uint8Array(16 * 1024 * 1024)], "huge.mp4", { type: "video/mp4" }),
        );
        const hugeUploadRes = await postMultipartUpload(
            new NextRequest("http://localhost:3000/api/media/upload", {
                method: "POST",
                headers: { cookie },
                body: oversizedVideoForm,
            }),
        );
        assert.equal(hugeUploadRes.status, 200);
        const hugeVideo = (await hugeUploadRes.json()) as { assetId: string };

        const hugeEmailRes = await postEmailSend(
            new NextRequest("http://localhost:3000/api/email/send", {
                method: "POST",
                headers: {
                    "content-type": "application/json",
                    cookie,
                },
                body: JSON.stringify({
                    assetId: validImage.assetId,
                    assetSessionToken: validImage.assetSessionToken,
                    videoAssetId: hugeVideo.assetId,
                    recipientEmail: "guest@example.com",
                }),
            }),
        );
        assert.equal(hugeEmailRes.status, 413);
        assert.equal(getEmailOutboxSummary().total, 0);

        // 4. Mixed sent (1) + queued (1) enforces cap of 2 cleanly!
        const smtpServer = await startLocalTestSmtpServer();
        try {
            process.env.SMTP_HOST = smtpServer.host;
            process.env.SMTP_PORT = String(smtpServer.port);
            process.env.SMTP_USER = "booth@snappystrip.local";
            process.env.SMTP_PASS = "pass";
            process.env.SMTP_FROM = "SnappyStrip <booth@snappystrip.local>";
            process.env.SMTP_SECURE = "false";

            const r1 = await postEmailSend(
                new NextRequest("http://localhost:3000/api/email/send", {
                    method: "POST",
                    headers: { "content-type": "application/json", cookie },
                    body: JSON.stringify({
                        assetId: validImage.assetId,
                        assetSessionToken: validImage.assetSessionToken,
                        recipientEmail: "first@example.com",
                    }),
                }),
            );
            assert.equal(r1.status, 200);
            await flushEmailOutbox(); // Now 1 is "sent"

            const r2 = await postEmailSend(
                new NextRequest("http://localhost:3000/api/email/send", {
                    method: "POST",
                    headers: { "content-type": "application/json", cookie },
                    body: JSON.stringify({
                        assetId: validImage.assetId,
                        assetSessionToken: validImage.assetSessionToken,
                        recipientEmail: "second@example.com",
                    }),
                }),
            );
            assert.equal(r2.status, 200); // Now 1 sent + 1 queued = 2

            const r3 = await postEmailSend(
                new NextRequest("http://localhost:3000/api/email/send", {
                    method: "POST",
                    headers: { "content-type": "application/json", cookie },
                    body: JSON.stringify({
                        assetId: validImage.assetId,
                        assetSessionToken: validImage.assetSessionToken,
                        recipientEmail: "third@example.com",
                    }),
                }),
            );
            assert.equal(r3.status, 429);
        } finally {
            await smtpServer.close();
        }
    });
});

test("Serializes concurrent email submissions atomically at 2-per-session with zero orphan files and rejects CRLF header injection", async () => {
    await withIsolatedOfflineEnv(async () => {
        const imageUpload = await uploadLocalMediaAsset({
            mediaType: "final_image",
            mimeType: "image/jpeg",
            source: "render",
            bytes: makeFakeJpeg("CONCURRENT-STRIP", 8192),
        });
        const videoUpload = await uploadLocalMediaAsset({
            mediaType: "video",
            mimeType: "video/mp4",
            source: "video",
            bytes: makeFakeMp4(64 * 1024),
            cookie: imageUpload.cookie,
        });

        // Fire 4 concurrent requests for the exact same download session.
        const responses = await Promise.all(
            ["c1@example.com", "c2@example.com", "c3@example.com", "c4@example.com"].map((email) =>
                postEmailSend(
                    new NextRequest("http://localhost:3000/api/email/send", {
                        method: "POST",
                        headers: {
                            "content-type": "application/json",
                            cookie: imageUpload.cookie,
                        },
                        body: JSON.stringify({
                            assetId: imageUpload.assetId,
                            assetSessionToken: imageUpload.assetSessionToken,
                            videoAssetId: videoUpload.assetId,
                            recipientEmail: email,
                            stripMode: "Standard 4",
                        }),
                    }),
                ),
            ),
        );

        const statuses = responses.map((r) => r.status).sort((a, b) => a - b);
        assert.deepEqual(statuses, [200, 200, 429, 429]);
        assert.equal(getEmailOutboxSummary().queued, 2);

        // Exactly 4 attachment files (2 jobs x [photo + video]) — zero orphaned files from rejected requests!
        const outboxFiles = await listFilesRecursively(getLocalMediaBucketDir("outbox"));
        assert.equal(outboxFiles.length, 4);

        // CRLF injection attempt directly against enqueueEmailOutboxJob must throw.
        await assert.rejects(
            () =>
                enqueueEmailOutboxJob({
                    downloadSessionId: "session-crlf",
                    recipientEmail: "victim@example.com\r\nBcc: attacker@evil.test",
                    imageBuffer: { data: makeFakeJpeg("CRLF", 1024), mimeType: "image/jpeg" },
                }),
            /Invalid recipient email address/,
        );
    });
});

