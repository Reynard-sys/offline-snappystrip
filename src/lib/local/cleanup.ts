import { getLocalDatabase, getLocalDatabaseJournalMode } from "./db";
import { getLocalDatabasePath, type LocalEnv } from "./paths";
import {
    countSavedStripReferencesToAsset,
    deleteEmailOutboxJob,
    deleteExpiredDownloadLinks,
    listExpiredEmailOutboxJobs,
    listExpiredMediaAssets,
    markMediaAssetDeleted,
    pruneOldRateLimitEvents,
    purgeSoftDeletedMediaAssets,
    updateMediaAsset,
} from "./repositories";
import { cleanupStaleTempStagingFiles, deleteMediaFile } from "./storage";

export const DEFAULT_CLEANUP_INTERVAL_MS = 30 * 60 * 1000; // 30 minutes
export const DEFAULT_SOFT_DELETE_RETENTION_MS = 24 * 60 * 60 * 1000; // 24 hours
export const DEFAULT_STALE_TEMP_FILE_AGE_MS = 60 * 60 * 1000; // 1 hour

export type FailedAssetDelete = {
    id: string;
    bucket: string;
    objectKey: string;
    error: string;
};

export type ExpiredCleanupResult = {
    ranAt: string;
    deletedFiles: number;
    markedAssets: number;
    preservedReferencedAssets: number;
    purgedDeletedAssets: number;
    deletedLinks: number;
    deletedEmailOutboxJobs: number;
    deletedOutboxAttachmentFiles: number;
    removedStaleTempFiles: number;
    prunedRateLimitEvents: number;
    failedAssetDeletes: FailedAssetDelete[];
};

export type RunExpiredCleanupOptions = {
    now?: Date;
    batchSize?: number;
    maxBatches?: number;
    softDeleteRetentionMs?: number;
    staleTempFileAgeMs?: number;
    env?: LocalEnv;
};

type SchedulerState = {
    timer: ReturnType<typeof setInterval>;
    intervalMs: number;
    startupPromise: Promise<ExpiredCleanupResult | null>;
    lastResult: ExpiredCleanupResult | null;
};

const globalForCleanup = globalThis as typeof globalThis & {
    __snappystripCleanupInFlight?: Map<string, Promise<ExpiredCleanupResult>>;
    __snappystripCleanupScheduler?: SchedulerState;
};

function getInFlightMap(): Map<string, Promise<ExpiredCleanupResult>> {
    if (!globalForCleanup.__snappystripCleanupInFlight) {
        globalForCleanup.__snappystripCleanupInFlight = new Map();
    }
    return globalForCleanup.__snappystripCleanupInFlight;
}

function getErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : "Unknown cleanup error.";
}

async function executeExpiredCleanup(
    options: RunExpiredCleanupOptions = {},
): Promise<ExpiredCleanupResult> {
    const env = options.env ?? process.env;
    const now = options.now ?? new Date();
    const nowIso = now.toISOString();
    const batchSize = Math.max(1, options.batchSize ?? 200);
    const maxBatches = Math.max(1, options.maxBatches ?? 25);
    const softDeleteRetentionMs = Math.max(0, options.softDeleteRetentionMs ?? DEFAULT_SOFT_DELETE_RETENTION_MS);
    const staleTempFileAgeMs = Math.max(0, options.staleTempFileAgeMs ?? DEFAULT_STALE_TEMP_FILE_AGE_MS);

    // Ensure SQLite database and media directories are initialized.
    getLocalDatabase(env);

    let deletedFiles = 0;
    let markedAssets = 0;
    let preservedReferencedAssets = 0;
    const failedAssetDeletes: FailedAssetDelete[] = [];
    const skippedAssetIds = new Set<string>();

    for (let batch = 0; batch < maxBatches; batch += 1) {
        const rawExpiredAssets = listExpiredMediaAssets(nowIso, batchSize, env);
        const expiredAssets = rawExpiredAssets.filter((asset) => !skippedAssetIds.has(asset.id));

        if (expiredAssets.length === 0) {
            break;
        }

        for (const asset of expiredAssets) {
            // Defensive guard: never delete an asset still referenced by a saved strip.
            if (
                asset.media_type === "custom_design"
                && countSavedStripReferencesToAsset(asset.id, env) > 0
            ) {
                updateMediaAsset(asset.id, { expiresAt: null }, env);
                preservedReferencedAssets += 1;
                continue;
            }

            try {
                const removedFromDisk = await deleteMediaFile({
                    bucket: asset.bucket,
                    objectKey: asset.object_key,
                    env,
                });

                if (removedFromDisk) {
                    deletedFiles += 1;
                }

                if (markMediaAssetDeleted(asset.id, nowIso, env)) {
                    markedAssets += 1;
                }
            } catch (error) {
                skippedAssetIds.add(asset.id);
                failedAssetDeletes.push({
                    id: asset.id,
                    bucket: asset.bucket,
                    objectKey: asset.object_key,
                    error: getErrorMessage(error),
                });
            }
        }

        if (rawExpiredAssets.length < batchSize) {
            break;
        }
    }

    const deletedLinks = deleteExpiredDownloadLinks(nowIso, env);

    let deletedEmailOutboxJobs = 0;
    let deletedOutboxAttachmentFiles = 0;
    const skippedJobIds = new Set<string>();

    for (let batch = 0; batch < maxBatches; batch += 1) {
        const rawExpiredJobs = listExpiredEmailOutboxJobs(nowIso, batchSize, env);
        const expiredJobs = rawExpiredJobs.filter((job) => !skippedJobIds.has(job.id));

        if (expiredJobs.length === 0) {
            break;
        }

        for (const job of expiredJobs) {
            const attachmentKeys = [job.image_attachment_key, job.video_attachment_key].filter(
                (key): key is string => Boolean(key),
            );
            let attachmentCleanupFailed = false;

            for (const key of attachmentKeys) {
                try {
                    const removed = await deleteMediaFile({
                        bucket: "outbox",
                        objectKey: key,
                        env,
                    });
                    if (removed) {
                        deletedOutboxAttachmentFiles += 1;
                    }
                } catch (error) {
                    attachmentCleanupFailed = true;
                    skippedJobIds.add(job.id);
                    failedAssetDeletes.push({
                        id: job.id,
                        bucket: "outbox",
                        objectKey: key,
                        error: getErrorMessage(error),
                    });
                }
            }

            if (!attachmentCleanupFailed && deleteEmailOutboxJob(job.id, env)) {
                deletedEmailOutboxJobs += 1;
            }
        }

        if (rawExpiredJobs.length < batchSize) {
            break;
        }
    }

    const purgeCutoffIso = new Date(now.getTime() - softDeleteRetentionMs).toISOString();
    const purgedDeletedAssets = purgeSoftDeletedMediaAssets(purgeCutoffIso, env);

    const rateLimitCutoffIso = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
    const prunedRateLimitEvents = pruneOldRateLimitEvents(rateLimitCutoffIso, env);

    const removedStaleTempFiles = await cleanupStaleTempStagingFiles({
        maxAgeMs: staleTempFileAgeMs,
        nowMs: now.getTime(),
        env,
    });

    return {
        ranAt: nowIso,
        deletedFiles,
        markedAssets,
        preservedReferencedAssets,
        purgedDeletedAssets,
        deletedLinks,
        deletedEmailOutboxJobs,
        deletedOutboxAttachmentFiles,
        removedStaleTempFiles,
        prunedRateLimitEvents,
        failedAssetDeletes,
    };
}

export async function runExpiredCleanup(
    options: RunExpiredCleanupOptions = {},
): Promise<ExpiredCleanupResult> {
    const env = options.env ?? process.env;
    const dbKey = getLocalDatabasePath(env);
    const inFlightMap = getInFlightMap();
    const existing = inFlightMap.get(dbKey);

    if (existing) {
        return existing;
    }

    const runPromise = executeExpiredCleanup(options).finally(() => {
        inFlightMap.delete(dbKey);
    });

    inFlightMap.set(dbKey, runPromise);
    return runPromise;
}

function resolveCleanupIntervalMs(
    overrideMs?: number,
    env: LocalEnv = process.env,
): number {
    if (overrideMs !== undefined && Number.isFinite(overrideMs) && overrideMs > 0) {
        return overrideMs;
    }

    const fromEnv = Number(env.SNAPPYSTRIP_CLEANUP_INTERVAL_MS);
    if (Number.isFinite(fromEnv) && fromEnv >= 1_000) {
        return fromEnv;
    }

    return DEFAULT_CLEANUP_INTERVAL_MS;
}

export function startPeriodicCleanupScheduler(options: {
    intervalMs?: number;
    runImmediately?: boolean;
    env?: LocalEnv;
} = {}): SchedulerState {
    if (globalForCleanup.__snappystripCleanupScheduler) {
        return globalForCleanup.__snappystripCleanupScheduler;
    }

    const env = options.env ?? process.env;
    const intervalMs = resolveCleanupIntervalMs(options.intervalMs, env);
    const runImmediately = options.runImmediately ?? true;

    // Initialize local SQLite (WAL) & media directories immediately on startup.
    getLocalDatabase(env);
    getLocalDatabaseJournalMode(env);

    const state: SchedulerState = {
        timer: undefined as unknown as ReturnType<typeof setInterval>,
        intervalMs,
        startupPromise: Promise.resolve(null),
        lastResult: null,
    };

    const safeRun = async (): Promise<ExpiredCleanupResult | null> => {
        try {
            const result = await runExpiredCleanup({ env });
            state.lastResult = result;
            return result;
        } catch (error) {
            console.error("[snappystrip:cleanup] Periodic cleanup failed:", error);
            return null;
        }
    };

    state.startupPromise = runImmediately ? safeRun() : Promise.resolve(null);
    state.timer = setInterval(() => {
        void safeRun();
    }, intervalMs);

    if (typeof state.timer.unref === "function") {
        state.timer.unref();
    }

    globalForCleanup.__snappystripCleanupScheduler = state;
    return state;
}

export function stopPeriodicCleanupScheduler(): void {
    const existing = globalForCleanup.__snappystripCleanupScheduler;

    if (!existing) return;

    clearInterval(existing.timer);
    delete globalForCleanup.__snappystripCleanupScheduler;
}

export function isPeriodicCleanupSchedulerRunning(): boolean {
    return Boolean(globalForCleanup.__snappystripCleanupScheduler);
}
