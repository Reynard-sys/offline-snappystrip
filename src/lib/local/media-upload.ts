import crypto from "node:crypto";
import { Readable } from "node:stream";
import type { ReadableStream as NodeWebReadableStream } from "node:stream/web";
import {
    CUSTOM_DESIGN_MIME_TYPES,
    FINAL_IMAGE_MIME_TYPES,
    MAX_CUSTOM_DESIGN_BYTES,
    MAX_FINAL_IMAGE_BYTES,
    MAX_VIDEO_BYTES,
    SIGNED_UPLOAD_TTL_SECONDS,
    TEMP_IMAGE_TTL_HOURS,
    TEMP_VIDEO_TTL_HOURS,
    VIDEO_MIME_TYPES,
} from "@/lib/backend/constants";
import { addHours } from "@/lib/backend/http";
import { createPrivateObjectKey, createSignedMediaUploadToken } from "@/lib/backend/tokens";
import type { LocalEnv, LocalMediaBucket } from "./paths";
import type { MediaAssetType } from "./repositories";
import { writeMediaStream } from "./storage";

const EXTENSION_BY_MIME_TYPE: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "video/webm": "webm",
    "video/mp4": "mp4",
};

export class UploadTooLargeError extends Error {
    readonly maxBytes: number;

    constructor(maxBytes: number) {
        super(`Upload exceeds maximum allowed size of ${maxBytes} bytes.`);
        this.name = "UploadTooLargeError";
        this.maxBytes = maxBytes;
    }
}

export class EmptyUploadError extends Error {
    constructor() {
        super("Upload body cannot be empty.");
        this.name = "EmptyUploadError";
    }
}

export function normalizeMimeType(value: string | null | undefined): string {
    if (!value) return "";

    return value.split(";")[0]?.trim().toLowerCase() ?? "";
}

export function isAllowedMediaMimeType(mediaType: MediaAssetType, mimeType: string): boolean {
    const normalized = normalizeMimeType(mimeType);

    if (mediaType === "final_image") {
        return FINAL_IMAGE_MIME_TYPES.includes(normalized as never);
    }

    if (mediaType === "video") {
        return VIDEO_MIME_TYPES.includes(normalized as never);
    }

    if (mediaType === "custom_design") {
        return CUSTOM_DESIGN_MIME_TYPES.includes(normalized as never);
    }

    return false;
}

export function getMaxMediaBytes(mediaType: MediaAssetType): number {
    if (mediaType === "video") return MAX_VIDEO_BYTES;
    if (mediaType === "custom_design") return MAX_CUSTOM_DESIGN_BYTES;

    return MAX_FINAL_IMAGE_BYTES;
}

export function getMediaExpiresAt(mediaType: MediaAssetType, now: Date = new Date()): string | null {
    if (mediaType === "custom_design") return null;
    if (mediaType === "video") return addHours(now, TEMP_VIDEO_TTL_HOURS).toISOString();

    return addHours(now, TEMP_IMAGE_TTL_HOURS).toISOString();
}

export function getLocalMediaBucketForType(mediaType: MediaAssetType): LocalMediaBucket {
    return mediaType === "custom_design" ? "collection" : "temp";
}

export function getExtensionForMimeType(mimeType: string): string {
    return EXTENSION_BY_MIME_TYPE[normalizeMimeType(mimeType)] ?? "bin";
}

export function createLocalMediaObjectKey({
    mediaType,
    ownerId,
    assetId,
    mimeType,
}: {
    mediaType: MediaAssetType;
    ownerId: string | null;
    assetId: string;
    mimeType: string;
}): string {
    const fileId = crypto.randomUUID();
    const extension = getExtensionForMimeType(mimeType);

    return createPrivateObjectKey([
        mediaType === "custom_design" ? "collection" : "temp",
        mediaType,
        ownerId ?? "anonymous",
        assetId,
        `${fileId}.${extension}`,
    ]);
}

export function createLocalUploadUrl(
    assetId: string,
    ttlSeconds: number = SIGNED_UPLOAD_TTL_SECONDS,
): string {
    const token = createSignedMediaUploadToken(assetId, ttlSeconds);

    return `/api/media/upload/${encodeURIComponent(assetId)}?token=${encodeURIComponent(token)}`;
}

export async function writeBoundedMediaStream({
    bucket,
    objectKey,
    body,
    maxBytes,
    env = process.env,
}: {
    bucket: LocalMediaBucket;
    objectKey: string;
    body: Readable | ReadableStream<Uint8Array>;
    maxBytes: number;
    env?: LocalEnv;
}): Promise<{ path: string; sizeBytes: number }> {
    const sourceStream = body instanceof Readable
        ? body
        : Readable.fromWeb(body as unknown as NodeWebReadableStream<Uint8Array>);

    async function* boundedChunks(): AsyncGenerator<Buffer> {
        let totalBytes = 0;

        for await (const chunk of sourceStream) {
            const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
            totalBytes += buffer.length;

            if (totalBytes > maxBytes) {
                throw new UploadTooLargeError(maxBytes);
            }

            if (buffer.length > 0) {
                yield buffer;
            }
        }

        if (totalBytes === 0) {
            throw new EmptyUploadError();
        }
    }

    const boundedStream = Readable.from(boundedChunks());

    try {
        return await writeMediaStream({
            bucket,
            objectKey,
            stream: boundedStream,
            env,
        });
    } catch (error) {
        boundedStream.destroy();
        sourceStream.destroy();
        throw error;
    }
}
