import assert from "node:assert/strict";
import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import test from "node:test";

import {
    cleanupStaleTempStagingFiles,
    closeLocalDatabase,
    consumeDownloadLinkAtomically,
    consumeLocalRateLimit,
    copyMediaFile,
    countActiveEmailJobsForSession,
    countRecentDownloadLinksForAsset,
    createDownloadLink,
    createEmailOutboxJob,
    createMediaAsset,
    createMediaReadStream,
    createSavedStrip,
    deleteAppSetting,
    deleteEmailOutboxJob,
    deleteMediaAssetRecord,
    deleteMediaFile,
    deleteSavedStrip,
    ensureLocalStorageDirectories,
    getAllAppSettings,
    getAppSetting,
    getAppSettingJson,
    getDefaultAppSupportDir,
    getDownloadLinkByTokenHash,
    getEmailOutboxJobById,
    getLocalDatabase,
    getLocalDatabaseJournalMode,
    getLocalDatabasePath,
    getLocalMediaBucketDir,
    getMediaAssetById,
    getOrCreateLocalSecret,
    getSavedStripById,
    isPeriodicCleanupSchedulerRunning,
    listEmailOutboxJobs,
    listPendingEmailOutboxJobs,
    listSavedStripsByOwner,
    LocalMediaNotFoundError,
    LocalStoragePathError,
    mediaFileExists,
    readMediaFile,
    resolveLocalMediaPath,
    runExpiredCleanup,
    setAppSetting,
    setAppSettingJson,
    startPeriodicCleanupScheduler,
    statMediaFile,
    stopPeriodicCleanupScheduler,
    updateEmailOutboxJob,
    updateMediaAsset,
    updateSavedStrip,
    writeMediaFile,
    writeMediaStream,
} from "@/lib/local";
import { decryptJsonValue, encryptJsonValue } from "@/lib/backend/encryption";
import { canCurrentUserUsePhysicalPrint } from "@/lib/backend/physical-print-access";
import {
    createRawDownloadToken,
    createSignedDownloadToken,
    hashDownloadToken,
    hashEmailAddress,
    verifySignedToken,
} from "@/lib/backend/tokens";
import { useAuthUser } from "@/hooks/use-auth-user";
import { usePhysicalPrintAccess } from "@/hooks/use-physical-print-access";
import {
    hasOfflineOperatorRole,
    OFFLINE_OPERATOR_EMAIL,
    OFFLINE_OPERATOR_ID,
    OFFLINE_OPERATOR_USER,
} from "@/lib/offline-operator";
import { getCurrentUser } from "@/lib/supabase/server";

const CLOUD_ENV_KEYS = [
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
    "CLEANUP_CRON_SECRET",
] as const;

async function withIsolatedOfflineEnv(
    fn: (ctx: { rootDir: string }) => Promise<void>,
): Promise<void> {
    const savedEnv: Record<string, string | undefined> = {};
    const keysToManage = [...CLOUD_ENV_KEYS, "SNAPPYSTRIP_DATA_DIR", "SNAPPYSTRIP_DB_PATH", "SNAPPYSTRIP_EVENT_BACKUP_DIR"];

    for (const key of keysToManage) {
        savedEnv[key] = process.env[key];
        delete process.env[key];
    }

    const rootDir = await fsp.mkdtemp(path.join(os.tmpdir(), "snappystrip-issue2-"));
    process.env.SNAPPYSTRIP_DATA_DIR = rootDir;
    process.env.SNAPPYSTRIP_EVENT_BACKUP_DIR = path.join(rootDir, "event-backup");

    try {
        await fn({ rootDir });
    } finally {
        stopPeriodicCleanupScheduler();
        closeLocalDatabase();

        for (const key of keysToManage) {
            if (savedEnv[key] === undefined) {
                delete process.env[key];
            } else {
                process.env[key] = savedEnv[key];
            }
        }

        await fsp.rm(rootDir, { recursive: true, force: true });
    }
}

test("resolves macOS Application Support default layout and rejects unsafe path traversal", async () => {
    const macRoot = getDefaultAppSupportDir("darwin", "/Users/booth", {});
    assert.equal(macRoot, "/Users/booth/Library/Application Support/SnappyStrip");

    await withIsolatedOfflineEnv(async ({ rootDir }) => {
        const dirs = await ensureLocalStorageDirectories();
        assert.equal(dirs.dataDir, path.join(rootDir, "data"));
        assert.equal(dirs.databasePath, path.join(rootDir, "data", "snappystrip.db"));
        assert.equal(dirs.buckets.temp, path.join(rootDir, "media", "temp"));
        assert.equal(dirs.buckets.collection, path.join(rootDir, "media", "collection"));
        assert.equal(dirs.buckets.outbox, path.join(rootDir, "media", "outbox"));

        for (const dirPath of [
            dirs.dataDir,
            dirs.buckets.temp,
            dirs.buckets.collection,
            dirs.buckets.outbox,
        ]) {
            assert.equal(fs.existsSync(dirPath), true);
        }

        const safePath = resolveLocalMediaPath("temp", "2026-11-30/session-1/final.jpg");
        assert.equal(
            safePath,
            path.join(rootDir, "media", "temp", "2026-11-30", "session-1", "final.jpg"),
        );

        const unsafeKeys = [
            "",
            "../secret.db",
            "nested/../../escape.jpg",
            "/etc/passwd",
            "a\\b.jpg",
            "file\0.jpg",
            "a//b.jpg",
            "./file.jpg",
            "folder/.",
            "C:/windows/system.ini",
        ];

        for (const badKey of unsafeKeys) {
            assert.throws(
                () => resolveLocalMediaPath("temp", badKey),
                LocalStoragePathError,
                `Expected unsafe key "${badKey}" to be rejected`,
            );
        }

        assert.throws(
            () => getLocalMediaBucketDir("invalid" as never),
            LocalStoragePathError,
        );
    });
});

test("initializes SQLite database in WAL mode with all required tables and zero cloud env vars", async () => {
    await withIsolatedOfflineEnv(async ({ rootDir }) => {
        const db = getLocalDatabase();
        const dbPath = getLocalDatabasePath();

        assert.equal(dbPath, path.join(rootDir, "data", "snappystrip.db"));
        assert.equal(fs.existsSync(dbPath), true);
        assert.equal(getLocalDatabaseJournalMode(), "wal");
        assert.equal(db.pragma("foreign_keys", { simple: true }), 1);

        const tables = db
            .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
            .all() as Array<{ name: string }>;
        const tableNames = new Set(tables.map((row) => row.name));

        for (const requiredTable of [
            "media_assets",
            "download_links",
            "saved_strips",
            "email_outbox",
            "app_settings",
            "security_rate_limit_events",
            "schema_migrations",
        ]) {
            assert.equal(
                tableNames.has(requiredTable),
                true,
                `Expected table ${requiredTable} to exist`,
            );
        }
    });
});

test("supports full CRUD across media_assets, download_links, saved_strips, email_outbox, app_settings, and rate limits", async () => {
    await withIsolatedOfflineEnv(async () => {
        const futureExpiry = new Date(Date.now() + 60 * 60 * 1000).toISOString();

        // 1. media_assets CRUD
        const imageAsset = createMediaAsset({
            ownerId: null,
            bucket: "temp",
            objectKey: "qr/strip-1.jpg",
            mediaType: "final_image",
            mimeType: "image/jpeg",
            sizeBytes: 12345,
            source: "render",
            creatorSessionHash: "session-hash-1",
            expiresAt: futureExpiry,
        });
        assert.equal(getMediaAssetById(imageAsset.id)?.object_key, "qr/strip-1.jpg");

        const updatedAsset = updateMediaAsset(imageAsset.id, {
            sizeBytes: 22222,
            objectKey: "qr/strip-1-v2.jpg",
        });
        assert.equal(updatedAsset?.size_bytes, 22222);
        assert.equal(updatedAsset?.object_key, "qr/strip-1-v2.jpg");

        // 2. download_links CRUD + atomic consumption
        const rawToken = createRawDownloadToken();
        const tokenHash = hashDownloadToken(rawToken);
        const link = createDownloadLink({
            assetId: imageAsset.id,
            tokenHash,
            purpose: "email",
            expiresAt: futureExpiry,
            maxUses: 2,
        });
        assert.equal(getDownloadLinkByTokenHash(tokenHash)?.id, link.id);
        assert.equal(
            countRecentDownloadLinksForAsset(
                imageAsset.id,
                new Date(Date.now() - 5 * 60 * 1000).toISOString(),
            ),
            1,
        );

        const firstConsume = consumeDownloadLinkAtomically(tokenHash);
        const secondConsume = consumeDownloadLinkAtomically(tokenHash);
        const thirdConsume = consumeDownloadLinkAtomically(tokenHash);
        assert.equal(firstConsume?.used_count, 1);
        assert.equal(secondConsume?.used_count, 2);
        assert.equal(thirdConsume, null);

        // 3. saved_strips CRUD + FK ON DELETE SET NULL
        const overlayAsset = createMediaAsset({
            ownerId: OFFLINE_OPERATOR_ID,
            bucket: "collection",
            objectKey: "overlays/custom-1.png",
            mediaType: "custom_design",
            mimeType: "image/png",
            sizeBytes: 4096,
            source: "custom_design",
            expiresAt: null,
        });

        const strip = createSavedStrip({
            ownerId: OFFLINE_OPERATOR_ID,
            name: "Wedding Frame 1",
            editorMode: "uploaded",
            selectedMode: "Standard 4",
            finalStripConfig: { backgroundColor: "#ffffff", slots: 4 },
            customDesignAssetId: overlayAsset.id,
        });

        assert.equal(getSavedStripById(strip.id)?.name, "Wedding Frame 1");
        assert.equal(listSavedStripsByOwner(OFFLINE_OPERATOR_ID).length, 1);

        const renamedStrip = updateSavedStrip(strip.id, { name: "Wedding Frame Gold" });
        assert.equal(renamedStrip?.name, "Wedding Frame Gold");

        // Deleting overlay asset sets saved_strips.custom_design_asset_id to NULL cleanly.
        assert.equal(deleteMediaAssetRecord(overlayAsset.id), true);
        assert.equal(getSavedStripById(strip.id)?.custom_design_asset_id, null);
        assert.equal(deleteSavedStrip(strip.id, OFFLINE_OPERATOR_ID), true);
        assert.equal(getSavedStripById(strip.id), null);

        // 4. email_outbox CRUD + per-session limit counting
        const job1 = createEmailOutboxJob({
            downloadLinkId: link.id,
            assetId: imageAsset.id,
            downloadSessionId: "dl-session-1",
            recipientEmail: "guest@example.com",
            recipientEmailHash: hashEmailAddress("guest@example.com"),
            subject: "Your SnappyStrip Photos",
            deliveryMode: "image_and_video_attachment",
            imageAttachmentKey: "job1/strip.jpg",
            imageMimeType: "image/jpeg",
            imageFilename: "snappystrip.jpg",
            videoAttachmentKey: "job1/strip.mp4",
            videoMimeType: "video/mp4",
            videoFilename: "snappystrip-video.mp4",
            deleteAfter: futureExpiry,
        });
        assert.equal(getEmailOutboxJobById(job1.id)?.status, "queued");
        assert.equal(countActiveEmailJobsForSession("dl-session-1"), 1);
        assert.equal(listPendingEmailOutboxJobs().length, 1);
        assert.equal(listEmailOutboxJobs({ status: "queued" }).length, 1);

        const failedJob = updateEmailOutboxJob(job1.id, {
            status: "failed",
            incrementAttemptCount: true,
            lastAttemptAt: new Date().toISOString(),
            errorMessage: "Offline: ENOTFOUND",
        });
        assert.equal(failedJob?.attempt_count, 1);
        assert.equal(failedJob?.status, "failed");
        // Failed jobs are retryable and do not count against active queued/sent cap.
        assert.equal(countActiveEmailJobsForSession("dl-session-1"), 0);
        assert.equal(listPendingEmailOutboxJobs().length, 1);

        const sentJob = updateEmailOutboxJob(job1.id, {
            status: "sent",
            incrementAttemptCount: true,
            sentAt: new Date().toISOString(),
            providerMessageId: "<msg-1@local>",
            errorMessage: null,
        });
        assert.equal(sentJob?.attempt_count, 2);
        assert.equal(sentJob?.status, "sent");
        assert.equal(countActiveEmailJobsForSession("dl-session-1"), 1);
        assert.equal(deleteEmailOutboxJob(job1.id), true);

        // 5. app_settings CRUD + JSON helpers
        setAppSetting("booth.wifi_ssid", "SnappyStrip-Booth-5G");
        assert.equal(getAppSetting("booth.wifi_ssid"), "SnappyStrip-Booth-5G");
        setAppSettingJson("backup.config", { enabled: true, folder: "~/Pictures/SnappyStrip" });
        assert.deepEqual(getAppSettingJson("backup.config", null), {
            enabled: true,
            folder: "~/Pictures/SnappyStrip",
        });
        assert.equal(getAllAppSettings()["booth.wifi_ssid"], "SnappyStrip-Booth-5G");
        assert.equal(deleteAppSetting("booth.wifi_ssid"), true);
        assert.equal(getAppSetting("booth.wifi_ssid"), null);

        // 6. Local rate limiter
        assert.equal(
            consumeLocalRateLimit({ dimension: "ip", keyHash: "ip-1", limit: 2, windowSeconds: 60 }),
            true,
        );
        assert.equal(
            consumeLocalRateLimit({ dimension: "ip", keyHash: "ip-1", limit: 2, windowSeconds: 60 }),
            true,
        );
        assert.equal(
            consumeLocalRateLimit({ dimension: "ip", keyHash: "ip-1", limit: 2, windowSeconds: 60 }),
            false,
        );
    });
});

test("supports atomic disk write/read/stream/range/copy/delete and blocks symlink escapes", async () => {
    await withIsolatedOfflineEnv(async ({ rootDir }) => {
        const payload = Buffer.from("0123456789abcdefghijklmnopqrstuvwxyz", "utf8");
        const written = await writeMediaFile({
            bucket: "temp",
            objectKey: "2026-11-30/session-a/strip.jpg",
            data: payload,
        });
        assert.equal(written.sizeBytes, payload.byteLength);
        assert.equal(await mediaFileExists({ bucket: "temp", objectKey: "2026-11-30/session-a/strip.jpg" }), true);

        const loaded = await readMediaFile({ bucket: "temp", objectKey: "2026-11-30/session-a/strip.jpg" });
        assert.deepEqual(loaded, payload);

        const stat = await statMediaFile({ bucket: "temp", objectKey: "2026-11-30/session-a/strip.jpg" });
        assert.equal(stat?.sizeBytes, payload.byteLength);

        // Byte-range read stream (used for iOS Safari HTTP 206 Range streaming)
        const { stream } = await createMediaReadStream({
            bucket: "temp",
            objectKey: "2026-11-30/session-a/strip.jpg",
            start: 10,
            end: 19,
        });
        const chunks: Buffer[] = [];
        for await (const chunk of stream) {
            chunks.push(Buffer.from(chunk));
        }
        assert.equal(Buffer.concat(chunks).toString("utf8"), "abcdefghij");

        // Stream write + copy between buckets
        const videoBytes = Buffer.from("fake-mp4-video-stream-payload", "utf8");
        await writeMediaStream({
            bucket: "temp",
            objectKey: "videos/clip.mp4",
            stream: Readable.from([videoBytes.subarray(0, 10), videoBytes.subarray(10)]),
        });
        await copyMediaFile({
            sourceBucket: "temp",
            sourceObjectKey: "videos/clip.mp4",
            destinationBucket: "outbox",
            destinationObjectKey: "job-1/clip.mp4",
        });
        assert.deepEqual(
            await readMediaFile({ bucket: "outbox", objectKey: "job-1/clip.mp4" }),
            videoBytes,
        );

        // Delete removes file and prunes empty subdirectories up to bucket root
        assert.equal(
            await deleteMediaFile({ bucket: "temp", objectKey: "2026-11-30/session-a/strip.jpg" }),
            true,
        );
        assert.equal(
            await deleteMediaFile({ bucket: "temp", objectKey: "2026-11-30/session-a/strip.jpg" }),
            false,
        );
        assert.equal(fs.existsSync(path.join(rootDir, "media", "temp", "2026-11-30")), false);
        assert.equal(fs.existsSync(path.join(rootDir, "media", "temp")), true);

        await assert.rejects(
            () => readMediaFile({ bucket: "temp", objectKey: "2026-11-30/session-a/strip.jpg" }),
            LocalMediaNotFoundError,
        );

        // Symlink escape guard
        const outsideFile = path.join(rootDir, "outside-secret.txt");
        await fsp.writeFile(outsideFile, "top-secret");
        const symlinkPath = path.join(rootDir, "media", "temp", "escape-link.txt");
        await fsp.symlink(outsideFile, symlinkPath);

        await assert.rejects(
            () => readMediaFile({ bucket: "temp", objectKey: "escape-link.txt" }),
            LocalStoragePathError,
        );
        await assert.rejects(
            () => deleteMediaFile({ bucket: "temp", objectKey: "escape-link.txt" }),
            LocalStoragePathError,
        );
        assert.equal(fs.existsSync(outsideFile), true);
    });
});

test("cleans up expired temp files, download links, and sent outbox jobs while preserving active & queued records", async () => {
    await withIsolatedOfflineEnv(async ({ rootDir }) => {
        const now = new Date();
        const expiredIso = new Date(now.getTime() - 10 * 60 * 1000).toISOString();
        const futureIso = new Date(now.getTime() + 60 * 60 * 1000).toISOString();

        // Expired temp asset with file on disk
        await writeMediaFile({
            bucket: "temp",
            objectKey: "expired/photo.jpg",
            data: Buffer.from("expired-photo"),
        });
        const expiredAsset = createMediaAsset({
            bucket: "temp",
            objectKey: "expired/photo.jpg",
            mediaType: "final_image",
            mimeType: "image/jpeg",
            sizeBytes: 13,
            source: "render",
            expiresAt: expiredIso,
        });

        // Expired temp asset whose file is already missing on disk (must still mark deleted cleanly)
        const missingFileExpiredAsset = createMediaAsset({
            bucket: "temp",
            objectKey: "expired/already-gone.mp4",
            mediaType: "video",
            mimeType: "video/mp4",
            sizeBytes: 100,
            source: "video",
            expiresAt: expiredIso,
        });

        // Active non-expired temp asset (must be kept)
        await writeMediaFile({
            bucket: "temp",
            objectKey: "active/photo.jpg",
            data: Buffer.from("active-photo"),
        });
        const activeAsset = createMediaAsset({
            bucket: "temp",
            objectKey: "active/photo.jpg",
            mediaType: "final_image",
            mimeType: "image/jpeg",
            sizeBytes: 12,
            source: "render",
            expiresAt: futureIso,
        });

        // Persistent collection asset referenced by a saved strip (must be kept even if expires_at was set)
        await writeMediaFile({
            bucket: "collection",
            objectKey: "custom/overlay.png",
            data: Buffer.from("custom-overlay"),
        });
        const referencedOverlay = createMediaAsset({
            ownerId: OFFLINE_OPERATOR_ID,
            bucket: "collection",
            objectKey: "custom/overlay.png",
            mediaType: "custom_design",
            mimeType: "image/png",
            sizeBytes: 14,
            source: "custom_design",
            expiresAt: expiredIso,
        });
        createSavedStrip({
            ownerId: OFFLINE_OPERATOR_ID,
            name: "Protected Strip",
            editorMode: "uploaded",
            selectedMode: "Standard 4",
            finalStripConfig: { safe: true },
            customDesignAssetId: referencedOverlay.id,
        });

        // Expired and active download links
        const expiredLink = createDownloadLink({
            assetId: activeAsset.id,
            tokenHash: "hash-expired-link",
            purpose: "qr",
            expiresAt: expiredIso,
        });
        const activeLink = createDownloadLink({
            assetId: activeAsset.id,
            tokenHash: "hash-active-link",
            purpose: "qr",
            expiresAt: futureIso,
        });

        // Sent expired outbox job (must delete DB row + attachment file)
        await writeMediaFile({
            bucket: "outbox",
            objectKey: "sent-job/strip.jpg",
            data: Buffer.from("sent-attachment"),
        });
        const sentExpiredJob = createEmailOutboxJob({
            downloadSessionId: "sess-sent",
            recipientEmail: "sent@example.com",
            recipientEmailHash: "hash-sent",
            deliveryMode: "image_attachment",
            imageAttachmentKey: "sent-job/strip.jpg",
            status: "sent",
            deleteAfter: expiredIso,
        });

        // Queued offline outbox job with past deleteAfter (MUST NOT be deleted before sending!)
        await writeMediaFile({
            bucket: "outbox",
            objectKey: "queued-job/strip.jpg",
            data: Buffer.from("queued-attachment"),
        });
        const queuedJob = createEmailOutboxJob({
            downloadSessionId: "sess-queued",
            recipientEmail: "queued@example.com",
            recipientEmailHash: "hash-queued",
            deliveryMode: "image_attachment",
            imageAttachmentKey: "queued-job/strip.jpg",
            status: "queued",
            deleteAfter: expiredIso,
        });

        // Stale staging file in temp bucket
        const staleTmpPath = path.join(rootDir, "media", "temp", ".tmp-stale-abandoned");
        await fsp.writeFile(staleTmpPath, "abandoned");
        const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000);
        await fsp.utimes(staleTmpPath, twoHoursAgo, twoHoursAgo);

        const result = await runExpiredCleanup({ now });

        assert.equal(result.failedAssetDeletes.length, 0);
        assert.equal(result.deletedFiles, 1);
        assert.equal(result.markedAssets, 2);
        assert.equal(result.preservedReferencedAssets, 1);
        assert.equal(result.deletedLinks, 1);
        assert.equal(result.deletedEmailOutboxJobs, 1);
        assert.equal(result.deletedOutboxAttachmentFiles, 1);
        assert.equal(result.removedStaleTempFiles, 1);

        // Verify disk & DB state
        assert.equal(await mediaFileExists({ bucket: "temp", objectKey: "expired/photo.jpg" }), false);
        assert.notEqual(getMediaAssetById(expiredAsset.id)?.deleted_at, null);
        assert.notEqual(getMediaAssetById(missingFileExpiredAsset.id)?.deleted_at, null);

        assert.equal(await mediaFileExists({ bucket: "temp", objectKey: "active/photo.jpg" }), true);
        assert.equal(getMediaAssetById(activeAsset.id)?.deleted_at, null);

        assert.equal(await mediaFileExists({ bucket: "collection", objectKey: "custom/overlay.png" }), true);
        assert.equal(getMediaAssetById(referencedOverlay.id)?.expires_at, null);
        assert.equal(getMediaAssetById(referencedOverlay.id)?.deleted_at, null);

        assert.equal(getDownloadLinkByTokenHash(expiredLink.token_hash), null);
        assert.notEqual(getDownloadLinkByTokenHash(activeLink.token_hash), null);

        assert.equal(getEmailOutboxJobById(sentExpiredJob.id), null);
        assert.equal(await mediaFileExists({ bucket: "outbox", objectKey: "sent-job/strip.jpg" }), false);

        assert.notEqual(getEmailOutboxJobById(queuedJob.id), null);
        assert.equal(await mediaFileExists({ bucket: "outbox", objectKey: "queued-job/strip.jpg" }), true);
        assert.equal(fs.existsSync(staleTmpPath), false);

        // Purge soft-deleted records when retention window passes
        const futureCleanup = await runExpiredCleanup({
            now: new Date(now.getTime() + 25 * 60 * 60 * 1000),
        });
        assert.equal(futureCleanup.purgedDeletedAssets >= 2, true);
        assert.equal(getMediaAssetById(expiredAsset.id), null);

        // Verify stale staging helper standalone
        assert.equal(await cleanupStaleTempStagingFiles(), 0);
    });
});

test("runs startup and periodic cleanup scheduler cleanly without leaking handles", async () => {
    await withIsolatedOfflineEnv(async () => {
        await writeMediaFile({
            bucket: "temp",
            objectKey: "startup-expired.jpg",
            data: Buffer.from("bye"),
        });
        createMediaAsset({
            bucket: "temp",
            objectKey: "startup-expired.jpg",
            mediaType: "final_image",
            mimeType: "image/jpeg",
            sizeBytes: 3,
            source: "render",
            expiresAt: new Date(Date.now() - 60_000).toISOString(),
        });

        const scheduler = startPeriodicCleanupScheduler({ intervalMs: 60_000 });
        assert.equal(isPeriodicCleanupSchedulerRunning(), true);

        const startupResult = await scheduler.startupPromise;
        assert.equal(startupResult?.deletedFiles, 1);
        assert.equal(await mediaFileExists({ bucket: "temp", objectKey: "startup-expired.jpg" }), false);

        stopPeriodicCleanupScheduler();
        assert.equal(isPeriodicCleanupSchedulerRunning(), false);
    });
});

test("persists local cryptographic secrets and supports tokens/encryption with zero env vars", async () => {
    await withIsolatedOfflineEnv(async () => {
        const secretA = getOrCreateLocalSecret("secret.test_key");
        const token = createSignedDownloadToken("asset-123", 3600);
        const emailHash1 = hashEmailAddress("Guest@Example.com ");
        const encrypted = encryptJsonValue({ title: "Offline Booth", slots: [1, 2, 3, 4] });

        // Close and reopen SQLite to confirm secrets survive restarts identically.
        closeLocalDatabase();

        const secretB = getOrCreateLocalSecret("secret.test_key");
        assert.equal(secretB, secretA);

        const verified = verifySignedToken(token, "download");
        assert.equal(verified?.aid, "asset-123");
        assert.equal(hashEmailAddress("guest@example.com"), emailHash1);
        assert.deepEqual(decryptJsonValue(encrypted), {
            title: "Offline Booth",
            slots: [1, 2, 3, 4],
        });
    });
});

test("resolves offline operator identity and physical print permissions immediately without Supabase", async () => {
    await withIsolatedOfflineEnv(async () => {
        // Server-side resolution
        const { user: serverUser, error, supabase: serverSupabase } = await getCurrentUser();
        assert.equal(error, null);
        assert.equal(serverSupabase, null);
        assert.equal(serverUser?.id, OFFLINE_OPERATOR_ID);
        assert.equal(serverUser?.email, OFFLINE_OPERATOR_EMAIL);
        assert.equal(await canCurrentUserUsePhysicalPrint(), true);

        // Client-side hooks resolve synchronously without React effects or Supabase clients
        const authState = useAuthUser();
        assert.equal(authState.isLoading, false);
        assert.equal(authState.isAuthConfigured, true);
        assert.equal(authState.supabase, null);
        assert.deepEqual(authState.user, OFFLINE_OPERATOR_USER);
        assert.equal(authState.user.user_metadata.offline_operator, true);

        assert.equal(usePhysicalPrintAccess(), true);
        assert.equal(hasOfflineOperatorRole("print_operator"), true);
        assert.equal(hasOfflineOperatorRole("unknown_role"), false);
    });
});

test("validates byte-range bounds, refuses expired link consumption, coalesces concurrent cleanup, and runs periodic ticks", async () => {
    await withIsolatedOfflineEnv(async ({ rootDir }) => {
        const customEnv = { SNAPPYSTRIP_DATA_DIR: rootDir };

        // Byte-range validation
        await writeMediaFile({
            bucket: "temp",
            objectKey: "range-check.bin",
            data: Buffer.from("0123456789"),
            env: customEnv,
        });
        await assert.rejects(
            () => createMediaReadStream({ bucket: "temp", objectKey: "range-check.bin", start: -1, env: customEnv }),
            RangeError,
        );
        await assert.rejects(
            () => createMediaReadStream({ bucket: "temp", objectKey: "range-check.bin", start: 5, end: 2, env: customEnv }),
            RangeError,
        );
        await assert.rejects(
            () => createMediaReadStream({ bucket: "temp", objectKey: "range-check.bin", start: 10, env: customEnv }),
            RangeError,
        );

        // Expired link cannot be consumed atomically
        const asset = createMediaAsset({
            bucket: "temp",
            objectKey: "range-check.bin",
            mediaType: "final_image",
            mimeType: "image/jpeg",
            sizeBytes: 10,
            source: "render",
            expiresAt: new Date(Date.now() + 60_000).toISOString(),
        }, customEnv);
        createDownloadLink({
            assetId: asset.id,
            tokenHash: "already-expired-hash",
            purpose: "email",
            expiresAt: new Date(Date.now() - 1_000).toISOString(),
            maxUses: 5,
        }, customEnv);
        assert.equal(consumeDownloadLinkAtomically("already-expired-hash", undefined, customEnv), null);

        // Concurrent runExpiredCleanup calls coalesce to the exact same result object
        const [resA, resB] = await Promise.all([
            runExpiredCleanup({ env: customEnv }),
            runExpiredCleanup({ env: customEnv }),
        ]);
        assert.equal(resA, resB);

        // Periodic scheduler fires on interval to clean newly expired assets
        const scheduler = startPeriodicCleanupScheduler({
            intervalMs: 40,
            runImmediately: false,
            env: customEnv,
        });
        await writeMediaFile({
            bucket: "temp",
            objectKey: "periodic-tick.jpg",
            data: Buffer.from("tick"),
            env: customEnv,
        });
        createMediaAsset({
            bucket: "temp",
            objectKey: "periodic-tick.jpg",
            mediaType: "final_image",
            mimeType: "image/jpeg",
            sizeBytes: 4,
            source: "render",
            expiresAt: new Date(Date.now() - 5_000).toISOString(),
        }, customEnv);

        for (let attempt = 0; attempt < 25; attempt += 1) {
            if (!(await mediaFileExists({ bucket: "temp", objectKey: "periodic-tick.jpg", env: customEnv }))) {
                break;
            }
            await new Promise((resolve) => setTimeout(resolve, 25));
        }

        assert.equal(
            await mediaFileExists({ bucket: "temp", objectKey: "periodic-tick.jpg", env: customEnv }),
            false,
        );
        assert.notEqual(scheduler.lastResult, null);
        stopPeriodicCleanupScheduler();
    });
});
