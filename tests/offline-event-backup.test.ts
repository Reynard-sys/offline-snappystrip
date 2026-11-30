import assert from "node:assert/strict";
import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { NextRequest } from "next/server";

import {
    GET as getEventBackup,
    PATCH as patchEventBackup,
    POST as postEventBackup,
} from "@/app/api/event-backup/route";
import { POST as postDownloadLinks } from "@/app/api/download-links/route";
import { POST as postEmailSend } from "@/app/api/email/send/route";
import { POST as postUploadUrl } from "@/app/api/media/upload-url/route";
import { PUT as putUploadAsset } from "@/app/api/media/upload/[assetId]/route";
import { POST as postMultipartUpload } from "@/app/api/media/upload/route";
import {
    buildEventBackupDedupeKey,
    resetClientEventBackupCache,
    triggerLocalEventBackup,
} from "@/lib/event-backup-client";
import {
    backupBufferToEventArchive,
    backupMediaAssetToEventArchive,
    buildEventBackupFilename,
    clearLastEventBackupError,
    closeLocalDatabase,
    EVENT_BACKUP_DIR_SETTING_KEY,
    EVENT_BACKUP_ENABLED_SETTING_KEY,
    formatLocalEventDate,
    getAppSetting,
    getDefaultEventBackupRootDir,
    getEventBackupSettings,
    getEventBackupStatusSnapshot,
    getLastEventBackupError,
    getMediaAssetById,
    isEventBackupEnabled,
    LocalStoragePathError,
    mediaFileExists,
    recordEventBackup,
    resolveEventBackupDestinationDir,
    runExpiredCleanup,
    scheduleAsyncEventBackup,
    setEventBackupSettings,
    waitForPendingEventBackups,
} from "@/lib/local";

const PROJECT_ROOT = process.cwd();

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
    "CRON_SECRET",
    "OUTBOX_ADMIN_SECRET",
    "EVENT_BACKUP_ADMIN_SECRET",
    "SNAPPYSTRIP_LAN_IP",
    "SNAPPYSTRIP_DATA_DIR",
    "SNAPPYSTRIP_DB_PATH",
    "SNAPPYSTRIP_EVENT_BACKUP_DIR",
] as const;

async function withIsolatedOfflineEnv(
    fn: (ctx: { rootDir: string; backupRootDir: string }) => Promise<void>,
): Promise<void> {
    const savedEnv: Record<string, string | undefined> = {};

    for (const key of MANAGED_ENV_KEYS) {
        savedEnv[key] = process.env[key];
        delete process.env[key];
    }

    const rootDir = await fsp.mkdtemp(path.join(os.tmpdir(), "snappystrip-issue7-"));
    const backupRootDir = path.join(rootDir, "Pictures", "SnappyStrip");
    process.env.SNAPPYSTRIP_DATA_DIR = path.join(rootDir, "app-support");
    process.env.SNAPPYSTRIP_EVENT_BACKUP_DIR = backupRootDir;
    process.env.SNAPPYSTRIP_LAN_IP = "192.168.77.10";
    closeLocalDatabase();
    clearLastEventBackupError();

    try {
        await fn({ rootDir, backupRootDir });
    } finally {
        await waitForPendingEventBackups();
        clearLastEventBackupError();
        closeLocalDatabase();

        for (const key of MANAGED_ENV_KEYS) {
            if (savedEnv[key] === undefined) {
                delete process.env[key];
            } else {
                process.env[key] = savedEnv[key];
            }
        }

        // Restore writable permissions on any chmod'd subdirs before rm.
        await restoreWritableTree(rootDir);
        await fsp.rm(rootDir, { recursive: true, force: true });
    }
}

async function restoreWritableTree(dirPath: string): Promise<void> {
    try {
        await fsp.chmod(dirPath, 0o755);
        const entries = await fsp.readdir(dirPath, { withFileTypes: true });
        for (const entry of entries) {
            if (entry.isDirectory()) {
                await restoreWritableTree(path.join(dirPath, entry.name));
            }
        }
    } catch {
        // Ignore missing or non-directory entries during cleanup.
    }
}

async function listFilesRecursive(dirPath: string): Promise<string[]> {
    const files: string[] = [];

    async function walk(current: string): Promise<void> {
        const entries = await fsp.readdir(current, { withFileTypes: true }).catch(() => []);
        for (const entry of entries) {
            const fullPath = path.join(current, entry.name);
            if (entry.isDirectory()) {
                await walk(fullPath);
            } else if (entry.isFile()) {
                files.push(fullPath);
            }
        }
    }

    await walk(dirPath);
    return files.sort();
}

function makeFakeJpeg(label: string, size = 2048): Buffer {
    const header = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);
    const footer = Buffer.from([0xff, 0xd9]);
    const payload = Buffer.alloc(Math.max(32, size - header.length - footer.length), 0x42);
    Buffer.from(label, "utf8").copy(payload, 0);
    return Buffer.concat([header, payload, footer]);
}

function makeFakeMp4(label: string, size = 16 * 1024): Buffer {
    const buf = Buffer.alloc(size);
    Buffer.from([
        0x00, 0x00, 0x00, 0x14,
        0x66, 0x74, 0x79, 0x70,
        0x69, 0x73, 0x6f, 0x6d,
        0x00, 0x00, 0x02, 0x00,
        0x69, 0x73, 0x6f, 0x6d,
    ]).copy(buf, 0);
    Buffer.from(label, "utf8").copy(buf, 20);
    for (let index = 20 + label.length; index < size; index += 1) {
        buf[index] = (index * 29 + 7) & 0xff;
    }
    return buf;
}

function makeFakePng(label: string, size = 1536): Buffer {
    const header = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const payload = Buffer.alloc(Math.max(32, size - header.length), 0x33);
    Buffer.from(label, "utf8").copy(payload, 0);
    return Buffer.concat([header, payload]);
}

function extractCookieHeader(response: Response): string {
    const setCookie = response.headers.get("set-cookie") ?? "";
    return setCookie.split(";")[0]?.trim() ?? "";
}

async function uploadAssetViaPut({
    mediaType,
    mimeType,
    source,
    bytes,
    replaceAssetId,
    cookie,
}: {
    mediaType: "final_image" | "video" | "custom_design";
    mimeType: string;
    source: "render" | "video" | "custom_design";
    bytes: Buffer;
    replaceAssetId?: string;
    cookie?: string;
}): Promise<{ assetId: string; assetSessionToken: string; cookie: string }> {
    const prepReq = new NextRequest("http://localhost:3000/api/media/upload-url", {
        method: "POST",
        headers: {
            "content-type": "application/json",
            ...(cookie ? { cookie } : {}),
        },
        body: JSON.stringify({
            mediaType,
            mimeType,
            sizeBytes: bytes.length,
            source,
            ...(replaceAssetId ? { replaceAssetId } : {}),
        }),
    });

    const prepRes = await postUploadUrl(prepReq);
    assert.equal(prepRes.status, 200, `Expected upload-url 200, got ${prepRes.status}`);
    const prepJson = (await prepRes.json()) as {
        assetId: string;
        assetSessionToken: string;
        uploadUrl: string;
    };
    const resolvedCookie = extractCookieHeader(prepRes) || cookie || "";

    const putReq = new NextRequest(`http://localhost:3000${prepJson.uploadUrl}`, {
        method: "PUT",
        headers: {
            "content-type": mimeType,
            "content-length": String(bytes.length),
        },
        body: new Uint8Array(bytes),
    });

    const putRes = await putUploadAsset(putReq, {
        params: Promise.resolve({ assetId: prepJson.assetId }),
    });
    assert.equal(putRes.status, 200, `Expected PUT upload 200, got ${putRes.status}`);

    return {
        assetId: prepJson.assetId,
        assetSessionToken: prepJson.assetSessionToken,
        cookie: resolvedCookie,
    };
}

test("resolves default ~/Pictures/SnappyStrip/<YYYY-MM-DD>/ layout, validates paths, and persists SQLite settings across restarts", async () => {
    assert.equal(
        getDefaultEventBackupRootDir("/Users/operator", {}),
        path.join("/Users/operator", "Pictures", "SnappyStrip"),
    );

    assert.equal(
        resolveEventBackupDestinationDir("~/Pictures/Wedding2026", "/Users/operator"),
        path.join("/Users/operator", "Pictures", "Wedding2026"),
    );

    for (const invalidPath of ["", "   ", "relative/folder", "./local", "/", "/tmp/bad\0path", "/tmp/bad\npath"]) {
        assert.throws(
            () => resolveEventBackupDestinationDir(invalidPath, "/Users/operator"),
            LocalStoragePathError,
            `Expected invalid path "${invalidPath}" to be rejected`,
        );
    }

    const fixedDate = new Date(2026, 10, 30, 9, 5, 3);
    assert.equal(formatLocalEventDate(fixedDate), "2026-11-30");
    assert.equal(
        buildEventBackupFilename({
            mediaType: "final_image",
            mimeType: "image/jpeg",
            contentHash: "a1b2c3d4e5f60000",
            now: fixedDate,
        }),
        "snappystrip-2026-11-30_09-05-03-photo-a1b2c3d4.jpg",
    );
    assert.equal(
        buildEventBackupFilename({
            mediaType: "video",
            mimeType: "video/mp4",
            contentHash: "9988776655443322",
            now: fixedDate,
            collisionIndex: 1,
        }),
        "snappystrip-2026-11-30_09-05-03-video-99887766-2.mp4",
    );

    await withIsolatedOfflineEnv(async ({ rootDir, backupRootDir }) => {
        // Enabled by default before any setting is written
        const initial = getEventBackupSettings(process.env, { now: fixedDate });
        assert.equal(initial.enabled, true);
        assert.equal(initial.destinationDir, backupRootDir);
        assert.equal(initial.customDestinationDir, null);
        assert.equal(initial.todayFolderDir, path.join(backupRootDir, "2026-11-30"));
        assert.equal(isEventBackupEnabled(), true);

        // Update both enabled & custom destination folder in SQLite
        const customFolder = path.join(rootDir, "CustomEvents", "GalaNight");
        const updated = setEventBackupSettings(
            { enabled: false, destinationDir: customFolder },
            process.env,
            { now: fixedDate },
        );
        assert.equal(updated.enabled, false);
        assert.equal(updated.destinationDir, customFolder);
        assert.equal(updated.customDestinationDir, customFolder);
        assert.equal(updated.todayFolderDir, path.join(customFolder, "2026-11-30"));
        assert.equal(getAppSetting(EVENT_BACKUP_ENABLED_SETTING_KEY), "false");
        assert.equal(getAppSetting(EVENT_BACKUP_DIR_SETTING_KEY), customFolder);

        // Close and reopen SQLite DB to prove full persistence
        closeLocalDatabase();
        const reloaded = getEventBackupSettings(process.env, { now: fixedDate });
        assert.equal(reloaded.enabled, false);
        assert.equal(reloaded.destinationDir, customFolder);
        assert.equal(reloaded.customDestinationDir, customFolder);

        // Reset custom destination folder back to default
        const reset = setEventBackupSettings(
            { enabled: true, destinationDir: null },
            process.env,
            { now: fixedDate },
        );
        assert.equal(reset.enabled, true);
        assert.equal(reset.destinationDir, backupRootDir);
        assert.equal(reset.customDestinationDir, null);
        assert.equal(getAppSetting(EVENT_BACKUP_DIR_SETTING_KEY), null);
    });
});

test("archives JPEG photo strips and MP4 videos asynchronously across QR, upload, and email flows while excluding custom designs and surviving temp cleanup", async () => {
    await withIsolatedOfflineEnv(async ({ backupRootDir }) => {
        const today = formatLocalEventDate();
        const todayDir = path.join(backupRootDir, today);

        const photoBytes = makeFakeJpeg("guest-session-1-photo", 4096);
        const videoBytes = makeFakeMp4("guest-session-1-video", 32 * 1024);
        const customOverlayBytes = makeFakePng("operator-template-overlay", 2048);

        // 1. Direct PUT upload for final JPEG (QR / Email path)
        const photoUpload = await uploadAssetViaPut({
            mediaType: "final_image",
            mimeType: "image/jpeg",
            source: "render",
            bytes: photoBytes,
        });

        // 2. Multipart POST upload for final MP4 video
        const videoForm = new FormData();
        videoForm.append("mediaType", "video");
        videoForm.append("mimeType", "video/mp4");
        videoForm.append("source", "video");
        videoForm.append("file", new File([new Uint8Array(videoBytes)], "snapstrip-video.mp4", { type: "video/mp4" }));
        const videoRes = await postMultipartUpload(
            new NextRequest("http://localhost:3000/api/media/upload", {
                method: "POST",
                headers: { cookie: photoUpload.cookie },
                body: videoForm,
            }),
        );
        assert.equal(videoRes.status, 200);
        const videoPayload = (await videoRes.json()) as { assetId: string };

        // 3. Custom design upload MUST NOT be archived to event folder
        const customForm = new FormData();
        customForm.append("mediaType", "custom_design");
        customForm.append("mimeType", "image/png");
        customForm.append("source", "custom_design");
        customForm.append("file", new File([new Uint8Array(customOverlayBytes)], "overlay.png", { type: "image/png" }));
        const customRes = await postMultipartUpload(
            new NextRequest("http://localhost:3000/api/media/upload", {
                method: "POST",
                body: customForm,
            }),
        );
        assert.equal(customRes.status, 200);

        await waitForPendingEventBackups();

        const archivedFiles = await listFilesRecursive(todayDir);
        assert.equal(archivedFiles.length, 2, `Expected exactly 2 archived files (1 JPEG + 1 MP4), got ${archivedFiles.length}`);

        const archivedPhotoPath = archivedFiles.find((file) => file.endsWith(".jpg"));
        const archivedVideoPath = archivedFiles.find((file) => file.endsWith(".mp4"));
        assert.ok(archivedPhotoPath, "Expected archived JPEG file in today's folder");
        assert.ok(archivedVideoPath, "Expected archived MP4 file in today's folder");
        assert.match(path.basename(archivedPhotoPath), /^snappystrip-\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}-photo-[a-f0-9]{8}\.jpg$/);
        assert.match(path.basename(archivedVideoPath), /^snappystrip-\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}-video-[a-f0-9]{8}\.mp4$/);

        // Verify byte-for-byte integrity
        assert.deepEqual(await fsp.readFile(archivedPhotoPath), photoBytes);
        assert.deepEqual(await fsp.readFile(archivedVideoPath), videoBytes);

        // 4. Direct multipart email with a brand new photo + video also archives both
        const emailPhotoBytes = makeFakeJpeg("direct-email-photo", 3072);
        const emailVideoBytes = makeFakeMp4("direct-email-video", 20 * 1024);
        const emailForm = new FormData();
        emailForm.append("recipientEmail", "guest@example.com");
        emailForm.append("stripMode", "Standard 3");
        emailForm.append("file", new File([new Uint8Array(emailPhotoBytes)], "snapstrip.jpg", { type: "image/jpeg" }));
        emailForm.append("videoFile", new File([new Uint8Array(emailVideoBytes)], "snapstrip-video.mp4", { type: "video/mp4" }));

        const emailRes = await postEmailSend(
            new NextRequest("http://localhost:3000/api/email/send", {
                method: "POST",
                headers: { cookie: photoUpload.cookie },
                body: emailForm,
            }),
        );
        assert.equal(emailRes.status, 200);
        await waitForPendingEventBackups();

        const afterEmailFiles = await listFilesRecursive(todayDir);
        assert.equal(afterEmailFiles.length, 4);

        // 5. Periodic expired cleanup purges temp media after 24h, while permanent event backups remain untouched
        const photoAsset = getMediaAssetById(photoUpload.assetId)!;
        const videoAsset = getMediaAssetById(videoPayload.assetId)!;
        const cleanupResult = await runExpiredCleanup({
            now: new Date(Date.now() + 48 * 60 * 60 * 1000),
        });
        assert.ok(cleanupResult.deletedFiles >= 2);
        assert.equal(
            await mediaFileExists({ bucket: photoAsset.bucket, objectKey: photoAsset.object_key }),
            false,
        );
        assert.equal(
            await mediaFileExists({ bucket: videoAsset.bucket, objectKey: videoAsset.object_key }),
            false,
        );

        // Event backups survive intact!
        assert.deepEqual(await fsp.readFile(archivedPhotoPath), photoBytes);
        assert.deepEqual(await fsp.readFile(archivedVideoPath), videoBytes);
        assert.equal((await listFilesRecursive(todayDir)).length, 4);
    });
});

test("deduplicates repeated QR clicks, repeated local downloads, cross-flow actions, and concurrent writes while archiving retakes and recovering deleted files", async () => {
    await withIsolatedOfflineEnv(async ({ rootDir, backupRootDir }) => {
        const today = formatLocalEventDate();
        const todayDir = path.join(backupRootDir, today);
        const photoV1 = makeFakeJpeg("session-a-v1", 3500);
        const photoV2 = makeFakeJpeg("session-a-retake-v2", 3600);
        const dedupeKey = "session-a:image:sig12345678";

        // 1. Local Download triggers POST /api/event-backup (multipart)
        const dlForm1 = new FormData();
        dlForm1.append("mediaType", "final_image");
        dlForm1.append("mimeType", "image/jpeg");
        dlForm1.append("dedupeKey", dedupeKey);
        dlForm1.append("file", new File([new Uint8Array(photoV1)], "snapstrip.jpg", { type: "image/jpeg" }));

        const dlRes1 = await postEventBackup(
            new NextRequest("http://localhost:3000/api/event-backup", {
                method: "POST",
                headers: {
                    host: "localhost:3000",
                    "x-backup-dedupe-key": dedupeKey,
                    "x-backup-media-type": "final_image",
                },
                body: dlForm1,
            }),
        );
        assert.equal(dlRes1.status, 202);
        await waitForPendingEventBackups();

        let files = await listFilesRecursive(todayDir);
        assert.equal(files.length, 1);
        const firstBackupPath = files[0]!;

        // 2. Re-clicking Download with same dedupeKey hits fast-path duplicate immediately (200)
        const dlForm2 = new FormData();
        dlForm2.append("mediaType", "final_image");
        dlForm2.append("mimeType", "image/jpeg");
        dlForm2.append("dedupeKey", dedupeKey);
        dlForm2.append("file", new File([new Uint8Array(photoV1)], "snapstrip.jpg", { type: "image/jpeg" }));

        const dlRes2 = await postEventBackup(
            new NextRequest("http://localhost:3000/api/event-backup", {
                method: "POST",
                headers: {
                    host: "localhost:3000",
                    "x-backup-dedupe-key": dedupeKey,
                    "x-backup-media-type": "final_image",
                },
                body: dlForm2,
            }),
        );
        assert.equal(dlRes2.status, 200);
        const dlJson2 = (await dlRes2.json()) as { status: string };
        assert.equal(dlJson2.status, "duplicate");

        // 3. Guest then clicks Scan QR (PUT upload + multiple POST /api/download-links) and Email
        const uploaded = await uploadAssetViaPut({
            mediaType: "final_image",
            mimeType: "image/jpeg",
            source: "render",
            bytes: photoV1,
        });

        for (let attempt = 0; attempt < 3; attempt += 1) {
            const qrRes = await postDownloadLinks(
                new NextRequest("http://localhost:3000/api/download-links", {
                    method: "POST",
                    headers: { "content-type": "application/json" },
                    body: JSON.stringify({
                        assetId: uploaded.assetId,
                        purpose: "qr",
                    }),
                }),
            );
            assert.equal(qrRes.status, 200);
        }

        const emailRes = await postEmailSend(
            new NextRequest("http://localhost:3000/api/email/send", {
                method: "POST",
                headers: {
                    "content-type": "application/json",
                    cookie: uploaded.cookie,
                },
                body: JSON.stringify({
                    assetId: uploaded.assetId,
                    assetSessionToken: uploaded.assetSessionToken,
                    recipientEmail: "guest@example.com",
                    stripMode: "IG story",
                }),
            }),
        );
        assert.equal(emailRes.status, 200);

        // 4. Also trigger JSON POST /api/event-backup with assetId
        const assetBackupRes = await postEventBackup(
            new NextRequest("http://localhost:3000/api/event-backup", {
                method: "POST",
                headers: {
                    host: "localhost:3000",
                    "content-type": "application/json",
                },
                body: JSON.stringify({ assetId: uploaded.assetId }),
            }),
        );
        assert.equal(assetBackupRes.status, 202);

        await waitForPendingEventBackups();

        // STILL exactly 1 backup file!
        files = await listFilesRecursive(todayDir);
        assert.equal(files.length, 1);
        assert.equal(files[0], firstBackupPath);

        // 5. 10 concurrent backup calls for brand new content produce exactly 1 new file
        const concurrentBytes = makeFakeJpeg("concurrent-burst-strip", 2800);
        const concurrentResults = await Promise.all(
            Array.from({ length: 10 }, () =>
                backupBufferToEventArchive({
                    data: concurrentBytes,
                    mediaType: "final_image",
                    mimeType: "image/jpeg",
                }),
            ),
        );
        assert.equal(concurrentResults.every((r) => r.ok), true);
        assert.equal(concurrentResults.filter((r) => r.status === "archived").length, 1);
        assert.equal(concurrentResults.filter((r) => r.status === "duplicate").length, 9);
        assert.equal((await listFilesRecursive(todayDir)).length, 2);

        // 6. Retake/edit replaces the asset in-place with NEW bytes -> archives a new file without overwriting v1
        await uploadAssetViaPut({
            mediaType: "final_image",
            mimeType: "image/jpeg",
            source: "render",
            bytes: photoV2,
            replaceAssetId: uploaded.assetId,
            cookie: uploaded.cookie,
        });
        await waitForPendingEventBackups();

        files = await listFilesRecursive(todayDir);
        assert.equal(files.length, 3);
        assert.deepEqual(await fsp.readFile(firstBackupPath), photoV1);

        // 7. If operator manually deletes a backup file from disk, re-archiving restores it cleanly
        await fsp.unlink(firstBackupPath);
        assert.equal(fs.existsSync(firstBackupPath), false);

        const restored = await backupBufferToEventArchive({
            data: photoV1,
            mediaType: "final_image",
            mimeType: "image/jpeg",
        });
        assert.equal(restored.ok, true);
        assert.equal(restored.status, "archived");
        assert.equal((await listFilesRecursive(todayDir)).length, 3);

        // 8. Switching to a new custom destination folder archives cleanly into the new folder
        const secondFolder = path.join(rootDir, "ExternalDrive", "Day2");
        setEventBackupSettings({ destinationDir: secondFolder });

        const movedResult = await backupBufferToEventArchive({
            data: photoV1,
            mediaType: "final_image",
            mimeType: "image/jpeg",
        });
        assert.equal(movedResult.ok, true);
        assert.equal(movedResult.status, "archived");
        assert.equal((await listFilesRecursive(path.join(secondFolder, today))).length, 1);

        // 9. Atomic no-clobber collision: if a file already occupies the exact timestamp+hash name, writes -2 without overwriting
        const fixedNow = new Date(2026, 10, 30, 14, 30, 45);
        const fixedDate = formatLocalEventDate(fixedNow);
        const collisionDir = path.join(rootDir, "CollisionCheck");
        setEventBackupSettings({ destinationDir: collisionDir });
        const collisionPayload = makeFakeJpeg("collision-payload", 2400);
        const collisionHash = (await import("node:crypto")).createHash("sha256").update(collisionPayload).digest("hex");
        const collidingName = buildEventBackupFilename({
            mediaType: "final_image",
            mimeType: "image/jpeg",
            contentHash: collisionHash,
            now: fixedNow,
        });
        const collidingPath = path.join(collisionDir, fixedDate, collidingName);
        await fsp.mkdir(path.dirname(collidingPath), { recursive: true });
        await fsp.writeFile(collidingPath, Buffer.from("pre-existing-operator-file"));

        const noClobberResult = await backupBufferToEventArchive(
            {
                data: collisionPayload,
                mediaType: "final_image",
                mimeType: "image/jpeg",
            },
            { now: fixedNow },
        );
        assert.equal(noClobberResult.ok, true);
        assert.equal(noClobberResult.status, "archived");
        assert.match(path.basename(noClobberResult.backupPath), /-2\.jpg$/);
        // Pre-existing file was NOT overwritten!
        assert.equal(await fsp.readFile(collidingPath, "utf8"), "pre-existing-operator-file");
        assert.deepEqual(await fsp.readFile(noClobberResult.backupPath), collisionPayload);

        // 10. Multi-process conflict race: if another process inserts the UNIQUE row while we write, our duplicate file is cleaned up
        const raceDir = path.join(rootDir, "RaceCheck");
        setEventBackupSettings({ destinationDir: raceDir });
        const racePayload = makeFakeJpeg("multi-process-race-payload", 2600);
        const raceHash = (await import("node:crypto")).createHash("sha256").update(racePayload).digest("hex");
        const winnerPath = path.join(raceDir, fixedDate, "winner-file.jpg");
        await fsp.mkdir(path.dirname(winnerPath), { recursive: true });

        const raceResult = await backupBufferToEventArchive(
            {
                data: racePayload,
                mediaType: "final_image",
                mimeType: "image/jpeg",
            },
            {
                now: fixedNow,
                fileWriter: async ({ tempPath, targetDir, writeToTemp, commitTempFile }) => {
                    await fsp.mkdir(targetDir, { recursive: true });
                    // Simulate another process finishing and recording right before our SQLite write
                    await fsp.writeFile(winnerPath, racePayload);
                    recordEventBackup({
                        mediaType: "final_image",
                        mimeType: "image/jpeg",
                        contentHash: raceHash,
                        destinationDir: raceDir,
                        eventDate: fixedDate,
                        filename: "winner-file.jpg",
                        backupPath: winnerPath,
                        sizeBytes: racePayload.length,
                    });
                    const sizeBytes = await writeToTemp(tempPath);
                    const { filename, targetPath } = await commitTempFile(tempPath);
                    return { filename, targetPath, sizeBytes };
                },
            },
        );
        assert.equal(raceResult.ok, true);
        assert.equal(raceResult.status, "duplicate");
        assert.equal(raceResult.backupPath, winnerPath);
        assert.deepEqual(await listFilesRecursive(path.join(raceDir, fixedDate)), [winnerPath]);
    });
});

test("logs backup failures safely (ENOTDIR, EACCES, ENOSPC), leaves zero orphan temp files, and never blocks QR/upload/email/download", async () => {
    await withIsolatedOfflineEnv(async ({ rootDir, backupRootDir }) => {
        const photoBytes = makeFakeJpeg("resilience-photo", 2500);
        const videoBytes = makeFakeMp4("resilience-video", 12 * 1024);

        // 1. Simulate invalid destination (regular file where directory is expected -> ENOTDIR/EEXIST)
        const blockerFile = path.join(rootDir, "not-a-directory");
        await fsp.writeFile(blockerFile, "blocker");
        setEventBackupSettings({ destinationDir: blockerFile });

        const upload = await uploadAssetViaPut({
            mediaType: "final_image",
            mimeType: "image/jpeg",
            source: "render",
            bytes: photoBytes,
        });

        const qrRes = await postDownloadLinks(
            new NextRequest("http://localhost:3000/api/download-links", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({
                    assetId: upload.assetId,
                    purpose: "qr",
                }),
            }),
        );
        assert.equal(qrRes.status, 200);
        const qrJson = (await qrRes.json()) as { url: string };
        assert.match(qrJson.url, /^http:\/\/192\.168\.77\.10:3000\/d\//);

        const emailRes = await postEmailSend(
            new NextRequest("http://localhost:3000/api/email/send", {
                method: "POST",
                headers: {
                    "content-type": "application/json",
                    cookie: upload.cookie,
                },
                body: JSON.stringify({
                    assetId: upload.assetId,
                    assetSessionToken: upload.assetSessionToken,
                    recipientEmail: "guest@example.com",
                    stripMode: "Standard 3",
                }),
            }),
        );
        assert.equal(emailRes.status, 200);

        await waitForPendingEventBackups();

        const errAfterBlocker = getLastEventBackupError();
        assert.ok(errAfterBlocker, "Expected backup error diagnostic to be recorded");
        assert.equal(errAfterBlocker.mediaType, "final_image");

        // 2. Simulate read-only folder (EACCES) when not running as root
        const readOnlyDir = path.join(rootDir, "readonly-backup");
        await fsp.mkdir(readOnlyDir, { recursive: true, mode: 0o555 });
        await fsp.chmod(readOnlyDir, 0o555);
        setEventBackupSettings({ destinationDir: readOnlyDir });

        const readOnlyResult = await backupBufferToEventArchive({
            data: videoBytes,
            mediaType: "video",
            mimeType: "video/mp4",
        });

        if (process.getuid && process.getuid() !== 0) {
            assert.equal(readOnlyResult.ok, false);
            assert.equal(readOnlyResult.status, "failed");
            assert.equal(readOnlyResult.errorCode, "EACCES");
        }

        // 3. Simulate ENOSPC mid-write and verify temp file cleanup + zero throw
        setEventBackupSettings({ destinationDir: backupRootDir });
        const enospcResult = await backupBufferToEventArchive(
            {
                data: photoBytes,
                mediaType: "final_image",
                mimeType: "image/jpeg",
            },
            {
                fileWriter: async ({ tempPath, targetDir }) => {
                    await fsp.mkdir(targetDir, { recursive: true });
                    await fsp.writeFile(tempPath, Buffer.from("partial"));
                    const err = Object.assign(new Error("ENOSPC: no space left on device"), {
                        code: "ENOSPC",
                    });
                    await fsp.rm(tempPath, { force: true });
                    throw err;
                },
            },
        );
        assert.equal(enospcResult.ok, false);
        assert.equal(enospcResult.status, "failed");
        assert.equal(enospcResult.errorCode, "ENOSPC");
        assert.equal(getLastEventBackupError()?.code, "ENOSPC");

        const filesAfterEnospc = await listFilesRecursive(backupRootDir);
        assert.equal(filesAfterEnospc.length, 0, "No orphan .tmp files may remain after ENOSPC");

        // 4. Scheduled backup runs asynchronously (does not block caller even if task is slow)
        let slowTaskStarted = false;
        let slowTaskFinished = false;
        const schedulePromise = scheduleAsyncEventBackup(async () => {
            slowTaskStarted = true;
            await new Promise((resolve) => setTimeout(resolve, 40));
            slowTaskFinished = true;
            return {
                ok: false,
                status: "failed",
                error: "Simulated slow failure",
                errorCode: "EIO",
            };
        });
        // Immediately after scheduling, caller has control before slow task finishes
        assert.equal(slowTaskFinished, false);
        const slowResult = await schedulePromise;
        assert.equal(slowTaskStarted, true);
        assert.equal(slowTaskFinished, true);
        assert.equal(slowResult.ok, false);

        // 5. Recovery: normal write clears lastError cleanly
        const recovered = await backupMediaAssetToEventArchive(upload.assetId);
        assert.equal(recovered.ok, true);
        assert.equal(recovered.status, "archived");
        assert.equal(getLastEventBackupError(), null);
    });
});

test("enforces loopback-only access on /api/event-backup settings & status and honors enabled/disabled toggle", async () => {
    await withIsolatedOfflineEnv(async ({ rootDir, backupRootDir }) => {
        // Non-loopback requests are rejected
        const remoteGet = await getEventBackup(
            new NextRequest("http://192.168.77.10:3000/api/event-backup", {
                headers: { host: "192.168.77.10:3000" },
            }),
        );
        assert.equal(remoteGet.status, 401);

        const remotePatch = await patchEventBackup(
            new NextRequest("http://192.168.77.10:3000/api/event-backup", {
                method: "PATCH",
                headers: {
                    host: "192.168.77.10:3000",
                    "content-type": "application/json",
                },
                body: JSON.stringify({ enabled: false }),
            }),
        );
        assert.equal(remotePatch.status, 401);

        const remotePost = await postEventBackup(
            new NextRequest("http://192.168.77.10:3000/api/event-backup", {
                method: "POST",
                headers: {
                    host: "192.168.77.10:3000",
                    "content-type": "application/json",
                },
                body: JSON.stringify({ assetId: "00000000-0000-4000-8000-000000000000" }),
            }),
        );
        assert.equal(remotePost.status, 401);

        // Loopback GET returns initial snapshot
        const getRes = await getEventBackup(
            new NextRequest("http://localhost:3000/api/event-backup", {
                headers: { host: "localhost:3000" },
            }),
        );
        assert.equal(getRes.status, 200);
        const initialSnapshot = (await getRes.json()) as {
            settings: { enabled: boolean; destinationDir: string };
            today: { total: number };
        };
        assert.equal(initialSnapshot.settings.enabled, true);
        assert.equal(initialSnapshot.settings.destinationDir, backupRootDir);
        assert.equal(initialSnapshot.today.total, 0);

        // Loopback PATCH rejects relative destinationDir
        const badPatch = await patchEventBackup(
            new NextRequest("http://localhost:3000/api/event-backup", {
                method: "PATCH",
                headers: {
                    host: "localhost:3000",
                    "content-type": "application/json",
                },
                body: JSON.stringify({ destinationDir: "relative/unsafe" }),
            }),
        );
        assert.equal(badPatch.status, 400);

        // Loopback PATCH disables auto-backup
        const disableRes = await patchEventBackup(
            new NextRequest("http://localhost:3000/api/event-backup", {
                method: "PATCH",
                headers: {
                    host: "localhost:3000",
                    "content-type": "application/json",
                },
                body: JSON.stringify({ enabled: false }),
            }),
        );
        assert.equal(disableRes.status, 200);

        // Uploading & posting while disabled writes zero files
        const photoBytes = makeFakeJpeg("disabled-test-photo", 2200);
        await uploadAssetViaPut({
            mediaType: "final_image",
            mimeType: "image/jpeg",
            source: "render",
            bytes: photoBytes,
        });

        const disabledForm = new FormData();
        disabledForm.append("mediaType", "final_image");
        disabledForm.append("mimeType", "image/jpeg");
        disabledForm.append("file", new File([new Uint8Array(photoBytes)], "snapstrip.jpg", { type: "image/jpeg" }));
        const disabledPost = await postEventBackup(
            new NextRequest("http://localhost:3000/api/event-backup", {
                method: "POST",
                headers: { host: "localhost:3000" },
                body: disabledForm,
            }),
        );
        assert.equal(disabledPost.status, 200);
        assert.equal(((await disabledPost.json()) as { status: string }).status, "disabled");

        await waitForPendingEventBackups();
        assert.equal((await listFilesRecursive(backupRootDir)).length, 0);

        // Re-enable with a custom destination folder via PATCH
        const customDir = path.join(rootDir, "CustomBoothBackups");
        const enableRes = await patchEventBackup(
            new NextRequest("http://localhost:3000/api/event-backup", {
                method: "PATCH",
                headers: {
                    host: "localhost:3000",
                    "content-type": "application/json",
                },
                body: JSON.stringify({ enabled: true, destinationDir: customDir }),
            }),
        );
        assert.equal(enableRes.status, 200);

        const enabledForm = new FormData();
        enabledForm.append("mediaType", "final_image");
        enabledForm.append("mimeType", "image/jpeg");
        enabledForm.append("file", new File([new Uint8Array(photoBytes)], "snapstrip.jpg", { type: "image/jpeg" }));
        const enabledPost = await postEventBackup(
            new NextRequest("http://localhost:3000/api/event-backup", {
                method: "POST",
                headers: { host: "localhost:3000" },
                body: enabledForm,
            }),
        );
        assert.equal(enabledPost.status, 202);
        await waitForPendingEventBackups();

        const today = formatLocalEventDate();
        const savedFiles = await listFilesRecursive(path.join(customDir, today));
        assert.equal(savedFiles.length, 1);

        const finalSnapshot = getEventBackupStatusSnapshot();
        assert.equal(finalSnapshot.today.total, 1);
        assert.equal(finalSnapshot.today.images, 1);
        assert.equal(finalSnapshot.today.videos, 0);
        assert.equal(finalSnapshot.today.totalBytes, photoBytes.length);

        // Oversized multipart Content-Length is rejected fast with 413
        const hugeReq = new NextRequest("http://localhost:3000/api/event-backup", {
            method: "POST",
            headers: {
                host: "localhost:3000",
                "content-type": "multipart/form-data; boundary=----test",
                "content-length": String(60 * 1024 * 1024),
            },
            body: "------test--",
        });
        const hugeRes = await postEventBackup(hugeReq);
        assert.equal(hugeRes.status, 413);
    });
});

test("client event backup helper deduplicates, reuses assetId with 404 fallback, swallows errors, and is wired non-blockingly across all download views", async () => {
    resetClientEventBackupCache();

    const key1 = buildEventBackupDedupeKey({
        downloadSessionId: "sess-1",
        kind: "image",
        outputSignature: "sig-alpha",
    });
    const key2 = buildEventBackupDedupeKey({
        downloadSessionId: "sess-1",
        kind: "image",
        outputSignature: "sig-alpha",
    });
    const key3 = buildEventBackupDedupeKey({
        downloadSessionId: "sess-1",
        kind: "image",
        outputSignature: "sig-beta",
    });
    assert.equal(key1, key2);
    assert.notEqual(key1, key3);

    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const blob = new Blob([new Uint8Array(makeFakeJpeg("client-test", 1024))], { type: "image/jpeg" });

    // 1. First call sends multipart and caches dedupeKey on queued response
    const outcome1 = await triggerLocalEventBackup({
        kind: "image",
        blob,
        mimeType: "image/jpeg",
        downloadSessionId: "sess-1",
        outputSignature: "sig-alpha",
        fetchImpl: (async (url: string | URL | Request, init?: RequestInit) => {
            calls.push({ url: String(url), init });
            return new Response(JSON.stringify({ ok: true, status: "queued" }), { status: 202 });
        }) as typeof fetch,
    });
    assert.equal(outcome1, "queued");
    assert.equal(calls.length, 1);
    assert.equal(calls[0]!.url, "/api/event-backup");
    assert.ok(calls[0]!.init?.body instanceof FormData);

    // 2. Repeated click for same output skips network call completely
    const outcome2 = await triggerLocalEventBackup({
        kind: "image",
        blob,
        mimeType: "image/jpeg",
        downloadSessionId: "sess-1",
        outputSignature: "sig-alpha",
        fetchImpl: (async () => {
            throw new Error("Should not fetch again for cached dedupeKey");
        }) as typeof fetch,
    });
    assert.equal(outcome2, "skipped_cached");

    // 3. When assetId is provided and returns 404 (expired), falls back cleanly to multipart blob
    const fallbackCalls: Array<{ isJson: boolean }> = [];
    const outcome3 = await triggerLocalEventBackup({
        kind: "image",
        blob,
        mimeType: "image/jpeg",
        downloadSessionId: "sess-2",
        outputSignature: "sig-gamma",
        assetId: "11111111-1111-4111-8111-111111111111",
        fetchImpl: (async (_url: string | URL | Request, init?: RequestInit) => {
            const isJson = typeof init?.body === "string";
            fallbackCalls.push({ isJson });
            if (isJson) {
                return new Response(JSON.stringify({ error: "Not found" }), { status: 404 });
            }
            return new Response(JSON.stringify({ ok: true, status: "queued" }), { status: 202 });
        }) as typeof fetch,
    });
    assert.equal(outcome3, "queued");
    assert.deepEqual(fallbackCalls, [{ isJson: true }, { isJson: false }]);

    // 4. Disabled responses are NOT cached permanently so re-enabling works on next click
    let disabledFetchCount = 0;
    const disabledOutcome = await triggerLocalEventBackup({
        kind: "image",
        blob,
        mimeType: "image/jpeg",
        downloadSessionId: "sess-3",
        outputSignature: "sig-disabled",
        fetchImpl: (async () => {
            disabledFetchCount += 1;
            return new Response(JSON.stringify({ ok: true, status: "disabled" }), { status: 200 });
        }) as typeof fetch,
    });
    assert.equal(disabledOutcome, "disabled");
    const retryAfterEnable = await triggerLocalEventBackup({
        kind: "image",
        blob,
        mimeType: "image/jpeg",
        downloadSessionId: "sess-3",
        outputSignature: "sig-disabled",
        fetchImpl: (async () => {
            disabledFetchCount += 1;
            return new Response(JSON.stringify({ ok: true, status: "queued" }), { status: 202 });
        }) as typeof fetch,
    });
    assert.equal(retryAfterEnable, "queued");
    assert.equal(disabledFetchCount, 2);

    // 5. Network failure never throws
    const errorOutcome = await triggerLocalEventBackup({
        kind: "video",
        blob: new Blob([new Uint8Array(makeFakeMp4("err-video", 2048))], { type: "video/mp4" }),
        mimeType: "video/mp4",
        downloadSessionId: "sess-4",
        outputSignature: "sig-err",
        fetchImpl: (async () => {
            throw new Error("Simulated offline fetch error");
        }) as typeof fetch,
    });
    assert.equal(errorOutcome, "failed");

    // 6. Verify all 3 download views wire fire-and-forget triggerLocalEventBackup with zero UI impact
    for (const relPath of [
        "src/features/download/components/desktop-download.tsx",
        "src/features/download/components/tablet-download.tsx",
        "src/features/download/components/mobile-download.tsx",
    ]) {
        const source = fs.readFileSync(path.join(PROJECT_ROOT, relPath), "utf8");
        const matches = source.match(/void triggerLocalEventBackup\(/g) ?? [];
        assert.equal(
            matches.length,
            3,
            `Expected 3 non-blocking triggerLocalEventBackup calls (image download, video download, print) in ${relPath}`,
        );
        assert.doesNotMatch(
            source,
            /await triggerLocalEventBackup\(/,
            `triggerLocalEventBackup must never be awaited in ${relPath}`,
        );
    }

    resetClientEventBackupCache();
});
