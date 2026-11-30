import os from "node:os";
import path from "node:path";

export const LOCAL_MEDIA_BUCKETS = ["temp", "collection", "outbox"] as const;
export type LocalMediaBucket = (typeof LOCAL_MEDIA_BUCKETS)[number];
export type LocalEnv = Record<string, string | undefined>;

const MAX_OBJECT_KEY_LENGTH = 512;
const SAFE_SEGMENT_PATTERN = /^[a-zA-Z0-9._=@+-]+$/;

export class LocalStoragePathError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "LocalStoragePathError";
    }
}

export function isLocalMediaBucket(value: string): value is LocalMediaBucket {
    return (LOCAL_MEDIA_BUCKETS as readonly string[]).includes(value);
}

export function getDefaultAppSupportDir(
    platform: NodeJS.Platform = process.platform,
    homeDir: string = os.homedir(),
    env: LocalEnv = process.env,
): string {
    if (platform === "darwin") {
        return path.join(homeDir, "Library", "Application Support", "SnappyStrip");
    }

    if (platform === "win32") {
        const appData = env.APPDATA?.trim() || path.join(homeDir, "AppData", "Roaming");
        return path.join(appData, "SnappyStrip");
    }

    const xdgDataHome = env.XDG_DATA_HOME?.trim() || path.join(homeDir, ".local", "share");
    return path.join(xdgDataHome, "SnappyStrip");
}

export function getSnappyStripRootDir(env: LocalEnv = process.env): string {
    const customDir = env.SNAPPYSTRIP_DATA_DIR?.trim();

    if (customDir) {
        return path.resolve(customDir);
    }

    return getDefaultAppSupportDir(process.platform, os.homedir(), env);
}

export function getLocalDataDir(env: LocalEnv = process.env): string {
    return path.join(getSnappyStripRootDir(env), "data");
}

export function getLocalDatabasePath(env: LocalEnv = process.env): string {
    const customDbPath = env.SNAPPYSTRIP_DB_PATH?.trim();

    if (customDbPath) {
        return path.resolve(customDbPath);
    }

    return path.join(getLocalDataDir(env), "snappystrip.db");
}

export function getLocalMediaRootDir(env: LocalEnv = process.env): string {
    return path.join(getSnappyStripRootDir(env), "media");
}

export function getLocalMediaBucketDir(
    bucket: LocalMediaBucket,
    env: LocalEnv = process.env,
): string {
    if (!isLocalMediaBucket(bucket)) {
        throw new LocalStoragePathError(`Unsupported local media bucket: "${String(bucket)}".`);
    }

    return path.join(getLocalMediaRootDir(env), bucket);
}

export function normalizeLocalObjectKey(objectKey: string): string {
    if (typeof objectKey !== "string" || objectKey.length === 0) {
        throw new LocalStoragePathError("Object key must be a non-empty string.");
    }

    if (objectKey.length > MAX_OBJECT_KEY_LENGTH) {
        throw new LocalStoragePathError("Object key exceeds maximum allowed length.");
    }

    if (
        objectKey.includes("\0")
        || objectKey.includes("\\")
        || objectKey.startsWith("/")
        || /^[a-zA-Z]:/.test(objectKey)
    ) {
        throw new LocalStoragePathError(`Unsafe object key: "${objectKey}".`);
    }

    const segments = objectKey.split("/");

    for (const segment of segments) {
        if (
            segment.length === 0
            || segment === "."
            || segment === ".."
            || !SAFE_SEGMENT_PATTERN.test(segment)
        ) {
            throw new LocalStoragePathError(`Invalid path segment in object key: "${objectKey}".`);
        }
    }

    return segments.join("/");
}

export function resolveLocalMediaPath(
    bucket: LocalMediaBucket,
    objectKey: string,
    env: LocalEnv = process.env,
): string {
    const normalizedKey = normalizeLocalObjectKey(objectKey);
    const bucketDir = path.resolve(getLocalMediaBucketDir(bucket, env));
    const resolvedPath = path.resolve(bucketDir, normalizedKey);
    const relative = path.relative(bucketDir, resolvedPath);

    if (
        !relative
        || relative.startsWith("..")
        || path.isAbsolute(relative)
        || !resolvedPath.startsWith(`${bucketDir}${path.sep}`)
    ) {
        throw new LocalStoragePathError(`Resolved path escapes bucket "${bucket}".`);
    }

    return resolvedPath;
}
