import crypto from "node:crypto";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after } from "next/server";
import { getRedactedErrorMessage, logInternalError } from "@/lib/backend/http";
import { getExtensionForMimeType, isAllowedMediaMimeType, normalizeMimeType } from "./media-upload";
import {
    getDefaultEventBackupRootDir,
    getLocalDatabasePath,
    type LocalEnv,
    LocalStoragePathError,
    resolveEventBackupDestinationDir,
    resolveLocalMediaPath,
} from "./paths";
import {
    attachEventBackupMetadata,
    type EventBackupCountSummary,
    type EventBackupMediaType,
    type EventBackupRecord,
    findEventBackupByAssetVersion,
    findEventBackupByContentHash,
    findEventBackupByDedupeKey,
    getAppSetting,
    getEventBackupCountSummary,
    getMediaAssetById,
    listRecentEventBackupRecords,
    type MediaAssetRecord,
    recordEventBackup,
    setAppSetting,
    deleteAppSetting,
} from "./repositories";

export const EVENT_BACKUP_ENABLED_SETTING_KEY = "event_backup.enabled";
export const EVENT_BACKUP_DIR_SETTING_KEY = "event_backup.dir";

const BACKUP_DIR_MODE = 0o755;
const BACKUP_FILE_MODE = 0o644;
const BACKUP_TEMP_FILE_PREFIX = ".snappystrip-backup-";
const READ_CHUNK_BYTES = 64 * 1024;
const MAX_COLLISION_ATTEMPTS = 100;
const SAFE_FILENAME_PATTERN = /^[a-z0-9._-]+$/;
const EVENT_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DEDUPE_KEY_LENGTH = 200;

export type EventBackupSettings = {
    enabled: boolean;
    destinationDir: string;
    customDestinationDir: string | null;
    defaultDestinationDir: string;
    todayFolderDir: string;
    eventDate: string;
};

export type EventBackupErrorDiagnostic = {
    message: string;
    code: string | null;
    occurredAt: string;
    mediaType: EventBackupMediaType | null;
};

export type EventBackupStatusSnapshot = {
    settings: EventBackupSettings;
    today: EventBackupCountSummary;
    total: EventBackupCountSummary;
    lastBackupAt: string | null;
    lastError: EventBackupErrorDiagnostic | null;
    recent: EventBackupRecord[];
};

export type EventBackupResult =
    | {
        ok: true;
        status: "archived" | "duplicate";
        record: EventBackupRecord;
        backupPath: string;
        eventDate: string;
        sizeBytes: number;
    }
    | {
        ok: true;
        status: "disabled" | "skipped";
        reason: string;
    }
    | {
        ok: false;
        status: "failed";
        error: string;
        errorCode: string | null;
    };

export type EventBackupFileWriter = (params: {
    tempPath: string;
    targetDir: string;
    writeToTemp: (tempPath: string) => Promise<number>;
    commitTempFile: (tempPath: string) => Promise<{ filename: string; targetPath: string }>;
}) => Promise<{ filename: string; targetPath: string; sizeBytes: number }>;

export type EventBackupOptions = {
    env?: LocalEnv;
    homeDir?: string;
    now?: Date;
    dedupeKey?: string | null;
    fileWriter?: EventBackupFileWriter;
};

type GlobalEventBackupState = typeof globalThis & {
    __snappystripEventBackupInFlight?: Map<string, Promise<EventBackupResult>>;
    __snappystripPendingEventBackups?: Set<Promise<EventBackupResult>>;
    __snappystripEventBackupLastError?: Map<string, EventBackupErrorDiagnostic>;
};

const globalForBackup = globalThis as GlobalEventBackupState;

function getInFlightMap(): Map<string, Promise<EventBackupResult>> {
    if (!globalForBackup.__snappystripEventBackupInFlight) {
        globalForBackup.__snappystripEventBackupInFlight = new Map();
    }
    return globalForBackup.__snappystripEventBackupInFlight;
}

function getPendingSet(): Set<Promise<EventBackupResult>> {
    if (!globalForBackup.__snappystripPendingEventBackups) {
        globalForBackup.__snappystripPendingEventBackups = new Set();
    }
    return globalForBackup.__snappystripPendingEventBackups;
}

function getLastErrorMap(): Map<string, EventBackupErrorDiagnostic> {
    if (!globalForBackup.__snappystripEventBackupLastError) {
        globalForBackup.__snappystripEventBackupLastError = new Map();
    }
    return globalForBackup.__snappystripEventBackupLastError;
}

function pad2(value: number): string {
    return String(value).padStart(2, "0");
}

export function formatLocalEventDate(now: Date = new Date()): string {
    const year = now.getFullYear();
    const month = pad2(now.getMonth() + 1);
    const day = pad2(now.getDate());
    return `${year}-${month}-${day}`;
}

export function formatLocalBackupTimestamp(now: Date = new Date()): string {
    const datePart = formatLocalEventDate(now);
    const hours = pad2(now.getHours());
    const minutes = pad2(now.getMinutes());
    const seconds = pad2(now.getSeconds());
    return `${datePart}_${hours}-${minutes}-${seconds}`;
}

export function normalizeEventBackupDedupeKey(value: string | null | undefined): string | null {
    if (typeof value !== "string") return null;
    const trimmed = value.trim();
    if (!trimmed || trimmed.length > MAX_DEDUPE_KEY_LENGTH) return null;
    if (/[\0\r\n]/.test(trimmed)) return null;
    return trimmed;
}

export function isArchivableMediaType(mediaType: string): mediaType is EventBackupMediaType {
    return mediaType === "final_image" || mediaType === "video";
}

function getSafeExtension(mediaType: EventBackupMediaType, mimeType: string): string {
    const ext = getExtensionForMimeType(mimeType);
    if (ext !== "bin" && /^[a-z0-9]+$/.test(ext)) {
        return ext;
    }
    return mediaType === "video" ? "mp4" : "jpg";
}

export function buildEventBackupFilename({
    mediaType,
    mimeType,
    contentHash,
    now = new Date(),
    collisionIndex = 0,
}: {
    mediaType: EventBackupMediaType;
    mimeType: string;
    contentHash: string;
    now?: Date;
    collisionIndex?: number;
}): string {
    const timestamp = formatLocalBackupTimestamp(now);
    const kind = mediaType === "video" ? "video" : "photo";
    const shortHash = contentHash.slice(0, 8).toLowerCase().replace(/[^a-f0-9]/g, "") || "00000000";
    const extension = getSafeExtension(mediaType, mimeType);
    const suffix = collisionIndex > 0 ? `-${collisionIndex + 1}` : "";
    const filename = `snappystrip-${timestamp}-${kind}-${shortHash}${suffix}.${extension}`;

    if (!SAFE_FILENAME_PATTERN.test(filename)) {
        throw new LocalStoragePathError(`Generated unsafe event backup filename: "${filename}".`);
    }

    return filename;
}

function parseEnabledSetting(raw: string | null): boolean {
    if (raw === null) {
        return true;
    }

    const normalized = raw.trim().toLowerCase();
    if (normalized === "false" || normalized === "0" || normalized === "off" || normalized === "no") {
        return false;
    }

    return true;
}

export function isEventBackupEnabled(env: LocalEnv = process.env): boolean {
    return parseEnabledSetting(getAppSetting(EVENT_BACKUP_ENABLED_SETTING_KEY, env));
}

export function getEventBackupSettings(
    env: LocalEnv = process.env,
    options: { homeDir?: string; now?: Date } = {},
): EventBackupSettings {
    const homeDir = options.homeDir ?? os.homedir();
    const now = options.now ?? new Date();
    const eventDate = formatLocalEventDate(now);
    const enabled = isEventBackupEnabled(env);
    const defaultDestinationDir = getDefaultEventBackupRootDir(homeDir, env);
    const rawCustomDir = getAppSetting(EVENT_BACKUP_DIR_SETTING_KEY, env);

    let customDestinationDir: string | null = null;
    let destinationDir = defaultDestinationDir;

    if (rawCustomDir && rawCustomDir.trim().length > 0) {
        try {
            customDestinationDir = resolveEventBackupDestinationDir(rawCustomDir, homeDir);
            destinationDir = customDestinationDir;
        } catch (error) {
            logInternalError("event_backup_invalid_stored_dir", error, {
                fallbackDir: defaultDestinationDir,
            });
        }
    }

    return {
        enabled,
        destinationDir,
        customDestinationDir,
        defaultDestinationDir,
        todayFolderDir: path.join(destinationDir, eventDate),
        eventDate,
    };
}

export function setEventBackupSettings(
    updates: {
        enabled?: boolean;
        destinationDir?: string | null;
    },
    env: LocalEnv = process.env,
    options: { homeDir?: string; now?: Date } = {},
): EventBackupSettings {
    const homeDir = options.homeDir ?? os.homedir();

    if (updates.enabled !== undefined) {
        setAppSetting(EVENT_BACKUP_ENABLED_SETTING_KEY, updates.enabled ? "true" : "false", env);
    }

    if (updates.destinationDir !== undefined) {
        if (updates.destinationDir === null || updates.destinationDir.trim() === "") {
            deleteAppSetting(EVENT_BACKUP_DIR_SETTING_KEY, env);
        } else {
            const resolved = resolveEventBackupDestinationDir(updates.destinationDir, homeDir);
            setAppSetting(EVENT_BACKUP_DIR_SETTING_KEY, resolved, env);
        }
    }

    return getEventBackupSettings(env, options);
}

export function getLastEventBackupError(
    env: LocalEnv = process.env,
): EventBackupErrorDiagnostic | null {
    const dbKey = getLocalDatabasePath(env);
    return getLastErrorMap().get(dbKey) ?? null;
}

export function clearLastEventBackupError(env: LocalEnv = process.env): void {
    const dbKey = getLocalDatabasePath(env);
    getLastErrorMap().delete(dbKey);
}

function recordLastError(
    env: LocalEnv,
    mediaType: EventBackupMediaType | null,
    error: unknown,
): EventBackupErrorDiagnostic {
    const dbKey = getLocalDatabasePath(env);
    const code = error && typeof error === "object" && "code" in error && typeof (error as { code?: unknown }).code === "string"
        ? (error as { code: string }).code
        : null;
    const diagnostic: EventBackupErrorDiagnostic = {
        message: getRedactedErrorMessage(error),
        code,
        occurredAt: new Date().toISOString(),
        mediaType,
    };
    getLastErrorMap().set(dbKey, diagnostic);
    return diagnostic;
}

export function getEventBackupStatusSnapshot(
    env: LocalEnv = process.env,
    options: { homeDir?: string; now?: Date; recentLimit?: number } = {},
): EventBackupStatusSnapshot {
    const settings = getEventBackupSettings(env, options);
    const today = getEventBackupCountSummary(
        {
            eventDate: settings.eventDate,
            destinationDir: settings.destinationDir,
        },
        env,
    );
    const total = getEventBackupCountSummary({}, env);
    const recent = listRecentEventBackupRecords(
        {
            limit: options.recentLimit ?? 25,
        },
        env,
    );

    return {
        settings,
        today,
        total,
        lastBackupAt: recent[0]?.created_at ?? null,
        lastError: getLastEventBackupError(env),
        recent,
    };
}

async function backupFileExistsOnDisk(filePath: string): Promise<boolean> {
    try {
        const stat = await fsp.stat(filePath);
        return stat.isFile() && stat.size > 0;
    } catch {
        return false;
    }
}

async function hashFileHandle(handle: fsp.FileHandle): Promise<{ contentHash: string; sizeBytes: number }> {
    const hash = crypto.createHash("sha256");
    const buffer = Buffer.allocUnsafe(READ_CHUNK_BYTES);
    let offset = 0;

    while (true) {
        const { bytesRead } = await handle.read(buffer, 0, buffer.length, offset);
        if (bytesRead === 0) break;
        hash.update(buffer.subarray(0, bytesRead));
        offset += bytesRead;
    }

    return {
        contentHash: hash.digest("hex"),
        sizeBytes: offset,
    };
}

async function copyFileHandleToPath(sourceHandle: fsp.FileHandle, destinationPath: string): Promise<number> {
    const destHandle = await fsp.open(destinationPath, "w", BACKUP_FILE_MODE);
    const buffer = Buffer.allocUnsafe(READ_CHUNK_BYTES);
    let offset = 0;

    try {
        while (true) {
            const { bytesRead } = await sourceHandle.read(buffer, 0, buffer.length, offset);
            if (bytesRead === 0) break;
            let writtenOffset = 0;
            while (writtenOffset < bytesRead) {
                const { bytesWritten } = await destHandle.write(
                    buffer,
                    writtenOffset,
                    bytesRead - writtenOffset,
                );
                if (bytesWritten <= 0) {
                    throw new Error("Short write while archiving event backup file.");
                }
                writtenOffset += bytesWritten;
            }
            offset += bytesRead;
        }
        await destHandle.datasync().catch(() => {});
        return offset;
    } finally {
        await destHandle.close().catch(() => {});
    }
}

function getErrnoCode(error: unknown): string | null {
    return error
        && typeof error === "object"
        && "code" in error
        && typeof (error as { code?: unknown }).code === "string"
        ? (error as { code: string }).code
        : null;
}

async function commitTempFileNoClobber({
    tempPath,
    eventDir,
    mediaType,
    mimeType,
    contentHash,
    now,
}: {
    tempPath: string;
    eventDir: string;
    mediaType: EventBackupMediaType;
    mimeType: string;
    contentHash: string;
    now: Date;
}): Promise<{ filename: string; targetPath: string }> {
    let hardlinkUnsupported = false;

    for (let attempt = 0; attempt < MAX_COLLISION_ATTEMPTS; attempt += 1) {
        const filename = buildEventBackupFilename({
            mediaType,
            mimeType,
            contentHash,
            now,
            collisionIndex: attempt,
        });
        const targetPath = path.join(eventDir, filename);

        if (!hardlinkUnsupported) {
            try {
                // Atomic no-clobber link on POSIX/APFS/ext4: fails with EEXIST if filename exists.
                await fsp.link(tempPath, targetPath);
                await fsp.unlink(tempPath).catch(() => {});
                return { filename, targetPath };
            } catch (error) {
                const code = getErrnoCode(error);
                if (code === "EEXIST") {
                    continue;
                }
                if (
                    code === "ENOTSUP"
                    || code === "EOPNOTSUPP"
                    || code === "EPERM"
                    || code === "EXDEV"
                ) {
                    // Filesystems without hardlink support (e.g. exFAT/FAT32 USB drives)
                    hardlinkUnsupported = true;
                } else {
                    throw error;
                }
            }
        }

        // Fallback for filesystems without hardlink support (exFAT/FAT32)
        try {
            await fsp.lstat(targetPath);
            continue;
        } catch (error) {
            if (getErrnoCode(error) !== "ENOENT") {
                throw error;
            }
        }

        await fsp.rename(tempPath, targetPath);
        return { filename, targetPath };
    }

    const fallbackExt = getSafeExtension(mediaType, mimeType);
    const kind = mediaType === "video" ? "video" : "photo";
    const filename = `snappystrip-${formatLocalBackupTimestamp(now)}-${kind}-${crypto.randomUUID().slice(0, 12)}.${fallbackExt}`;
    const targetPath = path.join(eventDir, filename);
    await fsp.rename(tempPath, targetPath);
    return { filename, targetPath };
}

async function defaultAtomicFileWriter({
    tempPath,
    targetDir,
    writeToTemp,
    commitTempFile,
}: {
    tempPath: string;
    targetDir: string;
    writeToTemp: (tempPath: string) => Promise<number>;
    commitTempFile: (tempPath: string) => Promise<{ filename: string; targetPath: string }>;
}): Promise<{ filename: string; targetPath: string; sizeBytes: number }> {
    await fsp.mkdir(targetDir, { recursive: true, mode: BACKUP_DIR_MODE });

    try {
        const sizeBytes = await writeToTemp(tempPath);
        const { filename, targetPath } = await commitTempFile(tempPath);
        await fsp.chmod(targetPath, BACKUP_FILE_MODE).catch(() => {});
        return {
            filename,
            targetPath,
            sizeBytes,
        };
    } catch (error) {
        await fsp.rm(tempPath, { force: true }).catch(() => {});
        throw error;
    }
}

async function executeArchiveWithContentHash({
    mediaType,
    mimeType,
    contentHash,
    sizeBytes,
    assetId,
    dedupeKey,
    sourceUpdatedAt,
    settings,
    now,
    env,
    writeToTemp,
    fileWriter,
}: {
    mediaType: EventBackupMediaType;
    mimeType: string;
    contentHash: string;
    sizeBytes: number;
    assetId: string | null;
    dedupeKey: string | null;
    sourceUpdatedAt: string | null;
    settings: EventBackupSettings;
    now: Date;
    env: LocalEnv;
    writeToTemp: (tempPath: string) => Promise<number>;
    fileWriter: EventBackupFileWriter;
}): Promise<EventBackupResult> {
    if (sizeBytes <= 0) {
        return {
            ok: true,
            status: "skipped",
            reason: "Empty media payload cannot be archived.",
        };
    }

    const { destinationDir, eventDate, todayFolderDir } = settings;

    if (!EVENT_DATE_PATTERN.test(eventDate)) {
        throw new LocalStoragePathError(`Invalid event backup date folder: "${eventDate}".`);
    }

    const dbKey = getLocalDatabasePath(env);
    const inFlightKey = `${dbKey}::${destinationDir}::${eventDate}::${mediaType}::${contentHash}`;
    const inFlightMap = getInFlightMap();
    const activePromise = inFlightMap.get(inFlightKey);

    if (activePromise) {
        const sharedResult = await activePromise;
        if (sharedResult.ok && (sharedResult.status === "archived" || sharedResult.status === "duplicate")) {
            attachEventBackupMetadata(
                sharedResult.record.id,
                { assetId, dedupeKey, sourceUpdatedAt },
                env,
            );
            return {
                ok: true,
                status: "duplicate",
                record: sharedResult.record,
                backupPath: sharedResult.backupPath,
                eventDate: sharedResult.eventDate,
                sizeBytes: sharedResult.sizeBytes,
            };
        }
        return sharedResult;
    }

    const workPromise = (async (): Promise<EventBackupResult> => {
        // 1. Check canonical deduplication by content hash first.
        const existingByHash = findEventBackupByContentHash(
            {
                destinationDir,
                eventDate,
                mediaType,
                contentHash,
            },
            env,
        );

        if (existingByHash && await backupFileExistsOnDisk(existingByHash.backup_path)) {
            const updatedRecord = attachEventBackupMetadata(
                existingByHash.id,
                { assetId, dedupeKey, sourceUpdatedAt },
                env,
            ) ?? existingByHash;

            return {
                ok: true,
                status: "duplicate",
                record: updatedRecord,
                backupPath: updatedRecord.backup_path,
                eventDate: updatedRecord.event_date,
                sizeBytes: updatedRecord.size_bytes,
            };
        }

        // 2. Also check dedupeKey (covers rare non-deterministic re-renders of same session output).
        if (dedupeKey) {
            const existingByKey = findEventBackupByDedupeKey(
                {
                    destinationDir,
                    eventDate,
                    mediaType,
                    dedupeKey,
                },
                env,
            );

            if (existingByKey && await backupFileExistsOnDisk(existingByKey.backup_path)) {
                const updatedRecord = attachEventBackupMetadata(
                    existingByKey.id,
                    { assetId, sourceUpdatedAt },
                    env,
                ) ?? existingByKey;

                return {
                    ok: true,
                    status: "duplicate",
                    record: updatedRecord,
                    backupPath: updatedRecord.backup_path,
                    eventDate: updatedRecord.event_date,
                    sizeBytes: updatedRecord.size_bytes,
                };
            }
        }

        // 3. Write atomically into <destinationDir>/<YYYY-MM-DD>/.
        const tempFilename = `${BACKUP_TEMP_FILE_PREFIX}${process.pid}-${crypto.randomUUID()}.tmp`;
        const tempPath = path.join(todayFolderDir, tempFilename);

        const written = await fileWriter({
            tempPath,
            targetDir: todayFolderDir,
            writeToTemp,
            commitTempFile: (stagedPath) =>
                commitTempFileNoClobber({
                    tempPath: stagedPath,
                    eventDir: todayFolderDir,
                    mediaType,
                    mimeType,
                    contentHash,
                    now,
                }),
        });

        // 4. Persist backup record in SQLite atomically.
        const persisted = recordEventBackup(
            {
                assetId,
                mediaType,
                mimeType,
                contentHash,
                dedupeKey,
                sourceUpdatedAt,
                destinationDir,
                eventDate,
                filename: written.filename,
                backupPath: written.targetPath,
                sizeBytes: written.sizeBytes,
                replaceMissingRecordId: existingByHash?.id ?? null,
                createdAt: now.toISOString(),
            },
            env,
        );

        // If another process concurrently won the UNIQUE constraint and its file exists on disk,
        // delete our extra copy so zero duplicate files remain.
        if (
            persisted.conflict
            && persisted.record.backup_path !== written.targetPath
            && await backupFileExistsOnDisk(persisted.record.backup_path)
        ) {
            await fsp.rm(written.targetPath, { force: true }).catch(() => {});
            clearLastEventBackupError(env);

            return {
                ok: true,
                status: "duplicate",
                record: persisted.record,
                backupPath: persisted.record.backup_path,
                eventDate: persisted.record.event_date,
                sizeBytes: persisted.record.size_bytes,
            };
        }

        clearLastEventBackupError(env);

        return {
            ok: true,
            status: "archived",
            record: persisted.record,
            backupPath: persisted.record.backup_path,
            eventDate: persisted.record.event_date,
            sizeBytes: persisted.record.size_bytes,
        };
    })().finally(() => {
        inFlightMap.delete(inFlightKey);
    });

    inFlightMap.set(inFlightKey, workPromise);
    return workPromise;
}

export async function checkEventBackupDuplicateByDedupeKey(
    {
        dedupeKey,
        mediaType,
        env = process.env,
        homeDir,
        now = new Date(),
    }: {
        dedupeKey: string;
        mediaType?: EventBackupMediaType;
        env?: LocalEnv;
        homeDir?: string;
        now?: Date;
    },
): Promise<EventBackupRecord | null> {
    const normalizedKey = normalizeEventBackupDedupeKey(dedupeKey);
    if (!normalizedKey) return null;

    const settings = getEventBackupSettings(env, { homeDir, now });
    if (!settings.enabled) return null;

    const existing = findEventBackupByDedupeKey(
        {
            destinationDir: settings.destinationDir,
            eventDate: settings.eventDate,
            mediaType,
            dedupeKey: normalizedKey,
        },
        env,
    );

    if (!existing) return null;

    if (!await backupFileExistsOnDisk(existing.backup_path)) {
        return null;
    }

    return existing;
}

export async function backupMediaAssetToEventArchive(
    assetOrId: string | MediaAssetRecord,
    options: EventBackupOptions = {},
): Promise<EventBackupResult> {
    const env = options.env ?? process.env;
    const now = options.now ?? new Date();
    const dedupeKey = normalizeEventBackupDedupeKey(options.dedupeKey);
    const fileWriter = options.fileWriter ?? defaultAtomicFileWriter;
    let mediaTypeForError: EventBackupMediaType | null = null;
    let assetIdForLog: string | null = typeof assetOrId === "string" ? assetOrId : assetOrId.id;

    try {
        const settings = getEventBackupSettings(env, {
            homeDir: options.homeDir,
            now,
        });

        if (!settings.enabled) {
            return {
                ok: true,
                status: "disabled",
                reason: "Automatic event backup is disabled.",
            };
        }

        const asset = typeof assetOrId === "string"
            ? getMediaAssetById(assetOrId, env)
            : assetOrId;

        if (!asset || asset.deleted_at) {
            return {
                ok: true,
                status: "skipped",
                reason: "Media asset is no longer available.",
            };
        }

        assetIdForLog = asset.id;

        if (!isArchivableMediaType(asset.media_type)) {
            return {
                ok: true,
                status: "skipped",
                reason: `Media type "${asset.media_type}" is excluded from event backup.`,
            };
        }

        mediaTypeForError = asset.media_type;
        const normalizedMimeType = normalizeMimeType(asset.mime_type);

        if (!isAllowedMediaMimeType(asset.media_type, normalizedMimeType)) {
            return {
                ok: true,
                status: "skipped",
                reason: `Unsupported MIME type "${asset.mime_type}" for event backup.`,
            };
        }

        // Fast-path: if this exact asset version (id + updated_at) was already archived today and still exists on disk, skip hashing & I/O.
        const existingByAssetVersion = findEventBackupByAssetVersion(
            {
                assetId: asset.id,
                destinationDir: settings.destinationDir,
                eventDate: settings.eventDate,
                mediaType: asset.media_type,
                sourceUpdatedAt: asset.updated_at,
            },
            env,
        );

        if (existingByAssetVersion && await backupFileExistsOnDisk(existingByAssetVersion.backup_path)) {
            const updatedRecord = dedupeKey
                ? attachEventBackupMetadata(existingByAssetVersion.id, { dedupeKey }, env) ?? existingByAssetVersion
                : existingByAssetVersion;

            return {
                ok: true,
                status: "duplicate",
                record: updatedRecord,
                backupPath: updatedRecord.backup_path,
                eventDate: updatedRecord.event_date,
                sizeBytes: updatedRecord.size_bytes,
            };
        }

        const sourcePath = resolveLocalMediaPath(asset.bucket, asset.object_key, env);
        let sourceHandle: fsp.FileHandle;

        try {
            sourceHandle = await fsp.open(sourcePath, "r");
        } catch (error) {
            const code = error && typeof error === "object" && "code" in error
                ? (error as NodeJS.ErrnoException).code
                : null;
            if (code === "ENOENT") {
                return {
                    ok: true,
                    status: "skipped",
                    reason: "Source media file has not been written or was already removed.",
                };
            }
            throw error;
        }

        try {
            const { contentHash, sizeBytes } = await hashFileHandle(sourceHandle);

            return await executeArchiveWithContentHash({
                mediaType: asset.media_type,
                mimeType: normalizedMimeType,
                contentHash,
                sizeBytes,
                assetId: asset.id,
                dedupeKey,
                sourceUpdatedAt: asset.updated_at,
                settings,
                now,
                env,
                writeToTemp: (tempPath) => copyFileHandleToPath(sourceHandle, tempPath),
                fileWriter,
            });
        } finally {
            await sourceHandle.close().catch(() => {});
        }
    } catch (error) {
        const diagnostic = recordLastError(env, mediaTypeForError, error);
        logInternalError("event_backup_failed", error, {
            source: "media_asset",
            assetId: assetIdForLog,
            mediaType: mediaTypeForError,
            code: diagnostic.code,
        });

        return {
            ok: false,
            status: "failed",
            error: diagnostic.message,
            errorCode: diagnostic.code,
        };
    }
}

export async function backupBufferToEventArchive(
    input: {
        data: Buffer | Uint8Array;
        mediaType: EventBackupMediaType;
        mimeType: string;
        assetId?: string | null;
        dedupeKey?: string | null;
    },
    options: EventBackupOptions = {},
): Promise<EventBackupResult> {
    const env = options.env ?? process.env;
    const now = options.now ?? new Date();
    const dedupeKey = normalizeEventBackupDedupeKey(input.dedupeKey ?? options.dedupeKey);
    const fileWriter = options.fileWriter ?? defaultAtomicFileWriter;
    const mediaTypeForError: EventBackupMediaType | null = isArchivableMediaType(input.mediaType)
        ? input.mediaType
        : null;

    try {
        const settings = getEventBackupSettings(env, {
            homeDir: options.homeDir,
            now,
        });

        if (!settings.enabled) {
            return {
                ok: true,
                status: "disabled",
                reason: "Automatic event backup is disabled.",
            };
        }

        if (!isArchivableMediaType(input.mediaType)) {
            return {
                ok: true,
                status: "skipped",
                reason: `Media type "${String(input.mediaType)}" is excluded from event backup.`,
            };
        }

        const normalizedMimeType = normalizeMimeType(input.mimeType);
        if (!isAllowedMediaMimeType(input.mediaType, normalizedMimeType)) {
            return {
                ok: true,
                status: "skipped",
                reason: `Unsupported MIME type "${input.mimeType}" for event backup.`,
            };
        }

        const buffer = Buffer.isBuffer(input.data) ? input.data : Buffer.from(input.data);
        if (buffer.length === 0) {
            return {
                ok: true,
                status: "skipped",
                reason: "Empty media buffer cannot be archived.",
            };
        }

        const contentHash = crypto.createHash("sha256").update(buffer).digest("hex");

        return await executeArchiveWithContentHash({
            mediaType: input.mediaType,
            mimeType: normalizedMimeType,
            contentHash,
            sizeBytes: buffer.length,
            assetId: input.assetId ?? null,
            dedupeKey,
            sourceUpdatedAt: null,
            settings,
            now,
            env,
            writeToTemp: async (tempPath) => {
                const destHandle = await fsp.open(tempPath, "w", BACKUP_FILE_MODE);
                try {
                    await destHandle.writeFile(buffer);
                    await destHandle.datasync().catch(() => {});
                } finally {
                    await destHandle.close().catch(() => {});
                }
                return buffer.length;
            },
            fileWriter,
        });
    } catch (error) {
        const diagnostic = recordLastError(env, mediaTypeForError, error);
        logInternalError("event_backup_failed", error, {
            source: "buffer",
            assetId: input.assetId ?? null,
            mediaType: mediaTypeForError,
            code: diagnostic.code,
        });

        return {
            ok: false,
            status: "failed",
            error: diagnostic.message,
            errorCode: diagnostic.code,
        };
    }
}

export function scheduleAsyncEventBackup(
    task: () => Promise<EventBackupResult>,
    options: { runAfter?: (callback: () => Promise<void>) => void } = {},
): Promise<EventBackupResult> {
    const pendingSet = getPendingSet();
    let resolvePromise!: (value: EventBackupResult) => void;

    const trackedPromise = new Promise<EventBackupResult>((resolve) => {
        resolvePromise = resolve;
    });

    pendingSet.add(trackedPromise);

    const executeSafely = async (): Promise<void> => {
        let result: EventBackupResult;
        try {
            result = await task();
        } catch (error) {
            logInternalError("event_backup_unhandled_schedule_error", error);
            result = {
                ok: false,
                status: "failed",
                error: getRedactedErrorMessage(error),
                errorCode: null,
            };
        } finally {
            pendingSet.delete(trackedPromise);
        }
        resolvePromise(result);
    };

    const afterFn = options.runAfter ?? after;

    try {
        afterFn(executeSafely);
    } catch {
        // Outside a Next.js request scope (e.g. unit tests or standalone callers):
        // defer onto the next tick so callers return immediately without awaiting disk I/O.
        setImmediate(() => {
            void executeSafely();
        });
    }

    return trackedPromise;
}

export function scheduleEventBackupForMediaAsset(
    assetOrId: string | MediaAssetRecord,
    options: EventBackupOptions & { runAfter?: (callback: () => Promise<void>) => void } = {},
): Promise<EventBackupResult> {
    return scheduleAsyncEventBackup(
        () => backupMediaAssetToEventArchive(assetOrId, options),
        { runAfter: options.runAfter },
    );
}

export function scheduleEventBackupForBuffer(
    input: {
        data: Buffer | Uint8Array;
        mediaType: EventBackupMediaType;
        mimeType: string;
        assetId?: string | null;
        dedupeKey?: string | null;
    },
    options: EventBackupOptions & { runAfter?: (callback: () => Promise<void>) => void } = {},
): Promise<EventBackupResult> {
    return scheduleAsyncEventBackup(
        () => backupBufferToEventArchive(input, options),
        { runAfter: options.runAfter },
    );
}

export async function waitForPendingEventBackups(timeoutMs = 10_000): Promise<void> {
    const pendingSet = getPendingSet();
    const deadline = Date.now() + Math.max(0, timeoutMs);

    while (pendingSet.size > 0) {
        const remainingMs = deadline - Date.now();
        if (remainingMs <= 0) {
            break;
        }

        const snapshot = Array.from(pendingSet);
        let timer: ReturnType<typeof setTimeout> | undefined;

        await Promise.race([
            Promise.allSettled(snapshot),
            new Promise<void>((resolve) => {
                timer = setTimeout(resolve, remainingMs);
                if (typeof timer.unref === "function") {
                    timer.unref();
                }
            }),
        ]).finally(() => {
            if (timer) clearTimeout(timer);
        });
    }
}
