import crypto from "node:crypto";
import fs, { type ReadStream } from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import type { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import {
    getLocalDataDir,
    getLocalDatabasePath,
    getLocalMediaBucketDir,
    getLocalMediaRootDir,
    LOCAL_MEDIA_BUCKETS,
    type LocalEnv,
    type LocalMediaBucket,
    LocalStoragePathError,
    resolveLocalMediaPath,
} from "./paths";

const DIRECTORY_MODE = 0o700;
const FILE_MODE = 0o600;
const TEMP_FILE_PREFIX = ".tmp-";

export class LocalMediaNotFoundError extends Error {
    readonly bucket: LocalMediaBucket;
    readonly objectKey: string;

    constructor(bucket: LocalMediaBucket, objectKey: string) {
        super(`Local media object not found: ${bucket}/${objectKey}`);
        this.name = "LocalMediaNotFoundError";
        this.bucket = bucket;
        this.objectKey = objectKey;
    }
}

export type LocalStorageDirectories = {
    dataDir: string;
    databasePath: string;
    mediaRootDir: string;
    buckets: Record<LocalMediaBucket, string>;
};

export type MediaFileStat = {
    path: string;
    sizeBytes: number;
    mtimeMs: number;
};

function isNodeError(error: unknown, code: string): boolean {
    return Boolean(
        error
        && typeof error === "object"
        && "code" in error
        && (error as NodeJS.ErrnoException).code === code,
    );
}

async function assertSafeTargetHierarchy(bucketDir: string, targetPath: string): Promise<void> {
    const resolvedBucketDir = path.resolve(bucketDir);
    const realBucketDir = await fsp.realpath(resolvedBucketDir);
    const relative = path.relative(resolvedBucketDir, targetPath);

    if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) {
        throw new LocalStoragePathError("Target path escapes media bucket directory.");
    }

    const segments = relative.split(path.sep);
    let currentPath = resolvedBucketDir;

    for (const segment of segments) {
        currentPath = path.join(currentPath, segment);

        try {
            const stat = await fsp.lstat(currentPath);

            if (stat.isSymbolicLink()) {
                throw new LocalStoragePathError("Symbolic links are not allowed inside local media storage.");
            }

            const realCurrent = await fsp.realpath(currentPath);

            if (
                realCurrent !== realBucketDir
                && !realCurrent.startsWith(`${realBucketDir}${path.sep}`)
            ) {
                throw new LocalStoragePathError("Resolved real path escapes media bucket directory.");
            }
        } catch (error) {
            if (isNodeError(error, "ENOENT")) {
                // Remaining segments do not exist yet; safe to create.
                break;
            }
            throw error;
        }
    }
}

async function pruneEmptyParentDirs(bucketDir: string, startDir: string): Promise<void> {
    const resolvedBucketDir = path.resolve(bucketDir);
    let currentDir = path.resolve(startDir);

    while (
        currentDir !== resolvedBucketDir
        && currentDir.startsWith(`${resolvedBucketDir}${path.sep}`)
    ) {
        try {
            const entries = await fsp.readdir(currentDir);

            if (entries.length > 0) {
                break;
            }

            await fsp.rmdir(currentDir);
            currentDir = path.dirname(currentDir);
        } catch {
            break;
        }
    }
}

export function ensureLocalStorageDirectoriesSync(
    env: LocalEnv = process.env,
): LocalStorageDirectories {
    const dataDir = getLocalDataDir(env);
    const databasePath = getLocalDatabasePath(env);
    const mediaRootDir = getLocalMediaRootDir(env);
    const buckets = {
        temp: getLocalMediaBucketDir("temp", env),
        collection: getLocalMediaBucketDir("collection", env),
        outbox: getLocalMediaBucketDir("outbox", env),
    } satisfies Record<LocalMediaBucket, string>;

    fs.mkdirSync(dataDir, { recursive: true, mode: DIRECTORY_MODE });
    fs.mkdirSync(path.dirname(databasePath), { recursive: true, mode: DIRECTORY_MODE });
    fs.mkdirSync(mediaRootDir, { recursive: true, mode: DIRECTORY_MODE });

    for (const bucket of LOCAL_MEDIA_BUCKETS) {
        fs.mkdirSync(buckets[bucket], { recursive: true, mode: DIRECTORY_MODE });
    }

    return {
        dataDir,
        databasePath,
        mediaRootDir,
        buckets,
    };
}

export async function ensureLocalStorageDirectories(
    env: LocalEnv = process.env,
): Promise<LocalStorageDirectories> {
    const dataDir = getLocalDataDir(env);
    const databasePath = getLocalDatabasePath(env);
    const mediaRootDir = getLocalMediaRootDir(env);
    const buckets = {
        temp: getLocalMediaBucketDir("temp", env),
        collection: getLocalMediaBucketDir("collection", env),
        outbox: getLocalMediaBucketDir("outbox", env),
    } satisfies Record<LocalMediaBucket, string>;

    await fsp.mkdir(dataDir, { recursive: true, mode: DIRECTORY_MODE });
    await fsp.mkdir(path.dirname(databasePath), { recursive: true, mode: DIRECTORY_MODE });
    await fsp.mkdir(mediaRootDir, { recursive: true, mode: DIRECTORY_MODE });

    await Promise.all(
        LOCAL_MEDIA_BUCKETS.map((bucket) =>
            fsp.mkdir(buckets[bucket], { recursive: true, mode: DIRECTORY_MODE }),
        ),
    );

    return {
        dataDir,
        databasePath,
        mediaRootDir,
        buckets,
    };
}

export async function writeMediaFile({
    bucket,
    objectKey,
    data,
    env = process.env,
}: {
    bucket: LocalMediaBucket;
    objectKey: string;
    data: Buffer | Uint8Array;
    env?: LocalEnv;
}): Promise<{ path: string; sizeBytes: number }> {
    await ensureLocalStorageDirectories(env);
    const bucketDir = getLocalMediaBucketDir(bucket, env);
    const targetPath = resolveLocalMediaPath(bucket, objectKey, env);
    const targetDir = path.dirname(targetPath);

    await assertSafeTargetHierarchy(bucketDir, targetPath);
    await fsp.mkdir(targetDir, { recursive: true, mode: DIRECTORY_MODE });
    await assertSafeTargetHierarchy(bucketDir, targetPath);

    const tempPath = path.join(
        targetDir,
        `${TEMP_FILE_PREFIX}${process.pid}-${crypto.randomUUID()}`,
    );

    try {
        await fsp.writeFile(tempPath, data, { mode: FILE_MODE });
        await fsp.rename(tempPath, targetPath);
        const stat = await fsp.stat(targetPath);

        return {
            path: targetPath,
            sizeBytes: stat.size,
        };
    } catch (error) {
        await fsp.rm(tempPath, { force: true }).catch(() => {});
        throw error;
    }
}

export async function writeMediaStream({
    bucket,
    objectKey,
    stream,
    env = process.env,
}: {
    bucket: LocalMediaBucket;
    objectKey: string;
    stream: Readable;
    env?: LocalEnv;
}): Promise<{ path: string; sizeBytes: number }> {
    await ensureLocalStorageDirectories(env);
    const bucketDir = getLocalMediaBucketDir(bucket, env);
    const targetPath = resolveLocalMediaPath(bucket, objectKey, env);
    const targetDir = path.dirname(targetPath);

    await assertSafeTargetHierarchy(bucketDir, targetPath);
    await fsp.mkdir(targetDir, { recursive: true, mode: DIRECTORY_MODE });
    await assertSafeTargetHierarchy(bucketDir, targetPath);

    const tempPath = path.join(
        targetDir,
        `${TEMP_FILE_PREFIX}${process.pid}-${crypto.randomUUID()}`,
    );

    try {
        const writeStream = fs.createWriteStream(tempPath, { mode: FILE_MODE });
        await pipeline(stream, writeStream);
        await fsp.rename(tempPath, targetPath);
        const stat = await fsp.stat(targetPath);

        return {
            path: targetPath,
            sizeBytes: stat.size,
        };
    } catch (error) {
        await fsp.rm(tempPath, { force: true }).catch(() => {});
        throw error;
    }
}

export async function readMediaFile({
    bucket,
    objectKey,
    env = process.env,
}: {
    bucket: LocalMediaBucket;
    objectKey: string;
    env?: LocalEnv;
}): Promise<Buffer> {
    await ensureLocalStorageDirectories(env);
    const bucketDir = getLocalMediaBucketDir(bucket, env);
    const targetPath = resolveLocalMediaPath(bucket, objectKey, env);

    await assertSafeTargetHierarchy(bucketDir, targetPath);

    try {
        return await fsp.readFile(targetPath);
    } catch (error) {
        if (isNodeError(error, "ENOENT")) {
            throw new LocalMediaNotFoundError(bucket, objectKey);
        }
        throw error;
    }
}

export async function statMediaFile({
    bucket,
    objectKey,
    env = process.env,
}: {
    bucket: LocalMediaBucket;
    objectKey: string;
    env?: LocalEnv;
}): Promise<MediaFileStat | null> {
    await ensureLocalStorageDirectories(env);
    const bucketDir = getLocalMediaBucketDir(bucket, env);
    const targetPath = resolveLocalMediaPath(bucket, objectKey, env);

    await assertSafeTargetHierarchy(bucketDir, targetPath);

    try {
        const stat = await fsp.stat(targetPath);

        if (!stat.isFile()) {
            return null;
        }

        return {
            path: targetPath,
            sizeBytes: stat.size,
            mtimeMs: stat.mtimeMs,
        };
    } catch (error) {
        if (isNodeError(error, "ENOENT")) {
            return null;
        }
        throw error;
    }
}

export async function mediaFileExists({
    bucket,
    objectKey,
    env = process.env,
}: {
    bucket: LocalMediaBucket;
    objectKey: string;
    env?: LocalEnv;
}): Promise<boolean> {
    const stat = await statMediaFile({ bucket, objectKey, env });
    return stat !== null;
}

export async function createMediaReadStream({
    bucket,
    objectKey,
    start,
    end,
    env = process.env,
}: {
    bucket: LocalMediaBucket;
    objectKey: string;
    start?: number;
    end?: number;
    env?: LocalEnv;
}): Promise<{ stream: ReadStream; stat: MediaFileStat }> {
    const stat = await statMediaFile({ bucket, objectKey, env });

    if (!stat) {
        throw new LocalMediaNotFoundError(bucket, objectKey);
    }

    if (
        start !== undefined
        && (!Number.isInteger(start) || start < 0 || (stat.sizeBytes > 0 && start >= stat.sizeBytes))
    ) {
        throw new RangeError(`Invalid read stream start offset: ${start}`);
    }

    if (
        end !== undefined
        && (
            !Number.isInteger(end)
            || end < 0
            || (start !== undefined && end < start)
            || (stat.sizeBytes > 0 && end >= stat.sizeBytes)
        )
    ) {
        throw new RangeError(`Invalid read stream end offset: ${end}`);
    }

    const stream = fs.createReadStream(stat.path, {
        ...(start !== undefined ? { start } : {}),
        ...(end !== undefined ? { end } : {}),
    });

    return { stream, stat };
}

export async function copyMediaFile({
    sourceBucket,
    sourceObjectKey,
    destinationBucket,
    destinationObjectKey,
    env = process.env,
}: {
    sourceBucket: LocalMediaBucket;
    sourceObjectKey: string;
    destinationBucket: LocalMediaBucket;
    destinationObjectKey: string;
    env?: LocalEnv;
}): Promise<{ path: string; sizeBytes: number }> {
    await ensureLocalStorageDirectories(env);
    const sourceStat = await statMediaFile({
        bucket: sourceBucket,
        objectKey: sourceObjectKey,
        env,
    });

    if (!sourceStat) {
        throw new LocalMediaNotFoundError(sourceBucket, sourceObjectKey);
    }

    const destBucketDir = getLocalMediaBucketDir(destinationBucket, env);
    const destPath = resolveLocalMediaPath(destinationBucket, destinationObjectKey, env);
    const destDir = path.dirname(destPath);

    await assertSafeTargetHierarchy(destBucketDir, destPath);
    await fsp.mkdir(destDir, { recursive: true, mode: DIRECTORY_MODE });
    await assertSafeTargetHierarchy(destBucketDir, destPath);

    const tempPath = path.join(
        destDir,
        `${TEMP_FILE_PREFIX}${process.pid}-${crypto.randomUUID()}`,
    );

    try {
        await fsp.copyFile(sourceStat.path, tempPath);
        await fsp.chmod(tempPath, FILE_MODE);
        await fsp.rename(tempPath, destPath);
        const stat = await fsp.stat(destPath);

        return {
            path: destPath,
            sizeBytes: stat.size,
        };
    } catch (error) {
        await fsp.rm(tempPath, { force: true }).catch(() => {});
        throw error;
    }
}

export async function deleteMediaFile({
    bucket,
    objectKey,
    env = process.env,
}: {
    bucket: LocalMediaBucket;
    objectKey: string;
    env?: LocalEnv;
}): Promise<boolean> {
    await ensureLocalStorageDirectories(env);
    const bucketDir = getLocalMediaBucketDir(bucket, env);
    const targetPath = resolveLocalMediaPath(bucket, objectKey, env);

    await assertSafeTargetHierarchy(bucketDir, targetPath);

    try {
        await fsp.unlink(targetPath);
    } catch (error) {
        if (isNodeError(error, "ENOENT")) {
            return false;
        }
        throw error;
    }

    await pruneEmptyParentDirs(bucketDir, path.dirname(targetPath));
    return true;
}

export async function cleanupStaleTempStagingFiles({
    maxAgeMs = 60 * 60 * 1000,
    nowMs = Date.now(),
    env = process.env,
}: {
    maxAgeMs?: number;
    nowMs?: number;
    env?: LocalEnv;
} = {}): Promise<number> {
    const dirs = await ensureLocalStorageDirectories(env);
    let removedCount = 0;

    async function walk(bucketRoot: string, currentDir: string): Promise<void> {
        let entries: fs.Dirent[];

        try {
            entries = await fsp.readdir(currentDir, { withFileTypes: true });
        } catch {
            return;
        }

        for (const entry of entries) {
            if (entry.isSymbolicLink()) continue;
            const fullPath = path.join(currentDir, entry.name);

            if (entry.isDirectory()) {
                await walk(bucketRoot, fullPath);
                await pruneEmptyParentDirs(bucketRoot, fullPath);
                continue;
            }

            if (entry.isFile() && entry.name.startsWith(TEMP_FILE_PREFIX)) {
                try {
                    const stat = await fsp.stat(fullPath);

                    if (nowMs - stat.mtimeMs >= maxAgeMs) {
                        await fsp.unlink(fullPath);
                        removedCount += 1;
                    }
                } catch {
                    // Ignore race if file was already renamed or deleted.
                }
            }
        }
    }

    for (const bucket of LOCAL_MEDIA_BUCKETS) {
        await walk(dirs.buckets[bucket], dirs.buckets[bucket]);
    }

    return removedCount;
}
