import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { ASSET_SESSION_TTL_SECONDS } from "@/lib/backend/constants";
import { attachCreatorSession, getOrCreateCreatorSession } from "@/lib/backend/creator-session";
import { isUploadEdgeRateLimited } from "@/lib/backend/edge-rate-limit";
import { isExpired, jsonError } from "@/lib/backend/http";
import { enforceLocalSecurityRateLimits, getClientIp } from "@/lib/backend/rate-limit";
import { createUploadUrlSchema } from "@/lib/backend/schemas";
import { createSignedAssetSessionToken } from "@/lib/backend/tokens";
import {
    createLocalMediaObjectKey,
    createMediaAsset,
    deleteMediaAssetRecord,
    EmptyUploadError,
    getLocalMediaBucketForType,
    getMaxMediaBytes,
    getMediaAssetById,
    getMediaExpiresAt,
    isAllowedMediaMimeType,
    isArchivableMediaType,
    normalizeMimeType,
    scheduleEventBackupForMediaAsset,
    updateMediaAsset,
    UploadTooLargeError,
    writeBoundedMediaStream,
} from "@/lib/local";
import { getCurrentUser } from "@/lib/supabase/server";

export const runtime = "nodejs";

function getFormString(formData: FormData, key: string) {
    const value = formData.get(key);

    return typeof value === "string" ? value : "";
}

export async function POST(request: NextRequest) {
    try {
        if (await isUploadEdgeRateLimited(request)) {
            return jsonError("Too many upload requests. Try again shortly.", 429);
        }

        let formData: FormData;

        try {
            formData = await request.formData();
        } catch {
            return jsonError("Invalid multipart form data.", 400);
        }

        const file = formData.get("file");

        if (!(file instanceof File)) {
            return jsonError("Upload file is missing.");
        }

        const fileMimeType = normalizeMimeType(file.type);
        const formMimeType = normalizeMimeType(getFormString(formData, "mimeType"));
        const normalizedMimeType = fileMimeType && fileMimeType !== "application/octet-stream"
            ? fileMimeType
            : formMimeType || fileMimeType;
        const parsed = createUploadUrlSchema.safeParse({
            mediaType: getFormString(formData, "mediaType"),
            mimeType: normalizedMimeType,
            sizeBytes: file.size,
            source: getFormString(formData, "source"),
            replaceAssetId: getFormString(formData, "replaceAssetId") || undefined,
        });

        if (!parsed.success) {
            return jsonError("Invalid upload request.", 400, parsed.error.flatten());
        }

        const { mediaType, mimeType, sizeBytes, source, replaceAssetId } = parsed.data;

        if (!isAllowedMediaMimeType(mediaType, mimeType)) {
            return jsonError("Unsupported file type.");
        }

        const maxBytes = getMaxMediaBytes(mediaType);

        if (sizeBytes > maxBytes) {
            return jsonError("File is too large.", 413);
        }

        let ownerId: string | null = null;

        if (mediaType === "custom_design") {
            const { user } = await getCurrentUser();

            if (!user) {
                return jsonError("Login is required to save a custom design.", 401);
            }

            ownerId = user.id;
        }

        const creatorSession = getOrCreateCreatorSession(request);
        const rateLimit = enforceLocalSecurityRateLimits([
            { dimension: "ip", value: getClientIp(request), limit: 60, windowSeconds: 60 },
            { dimension: "creator_session", value: creatorSession.sessionHash, limit: 40, windowSeconds: 60 },
        ]);

        if (rateLimit.limited) {
            return jsonError("Too many upload requests. Try again shortly.", 429);
        }

        const expiresAt = getMediaExpiresAt(mediaType);

        if (replaceAssetId) {
            const asset = getMediaAssetById(replaceAssetId);

            if (!asset || asset.deleted_at || isExpired(asset.expires_at)) {
                return jsonError("This media asset can no longer be replaced.", 404);
            }

            if (asset.media_type !== mediaType) {
                return jsonError("Replacement media type does not match the existing asset.");
            }

            if (mediaType === "custom_design" && asset.owner_id !== ownerId) {
                return jsonError("This custom design asset cannot be replaced.", 403);
            }

            if (!asset.owner_id && asset.creator_session_hash !== creatorSession.sessionHash) {
                return jsonError("This anonymous media asset cannot be replaced.", 403);
            }

            const written = await writeBoundedMediaStream({
                bucket: asset.bucket,
                objectKey: asset.object_key,
                body: file.stream(),
                maxBytes,
            });

            const updated = updateMediaAsset(asset.id, {
                mimeType,
                sizeBytes: written.sizeBytes,
                source,
                expiresAt,
                deletedAt: null,
            });

            if (!updated) {
                return jsonError("Could not update media asset.", 500);
            }

            if (isArchivableMediaType(updated.media_type)) {
                scheduleEventBackupForMediaAsset(updated);
            }

            return attachCreatorSession(
                NextResponse.json({
                    assetId: asset.id,
                    assetSessionToken: createSignedAssetSessionToken(asset.id, ASSET_SESSION_TTL_SECONDS),
                    expiresAt,
                    replaced: true,
                }),
                creatorSession,
                request,
            );
        }

        const assetId = randomUUID();
        const bucket = getLocalMediaBucketForType(mediaType);
        const objectKey = createLocalMediaObjectKey({
            mediaType,
            ownerId,
            assetId,
            mimeType,
        });

        createMediaAsset({
            id: assetId,
            ownerId,
            bucket,
            objectKey,
            mediaType,
            mimeType,
            sizeBytes,
            source,
            expiresAt,
            creatorSessionHash: ownerId ? null : creatorSession.sessionHash,
        });

        try {
            const written = await writeBoundedMediaStream({
                bucket,
                objectKey,
                body: file.stream(),
                maxBytes,
            });

            if (written.sizeBytes !== sizeBytes) {
                updateMediaAsset(assetId, { sizeBytes: written.sizeBytes });
            }
        } catch (error) {
            deleteMediaAssetRecord(assetId);
            throw error;
        }

        if (isArchivableMediaType(mediaType)) {
            const persistedAsset = getMediaAssetById(assetId);
            if (persistedAsset) {
                scheduleEventBackupForMediaAsset(persistedAsset);
            }
        }

        return attachCreatorSession(
            NextResponse.json({
                assetId,
                assetSessionToken: createSignedAssetSessionToken(assetId, ASSET_SESSION_TTL_SECONDS),
                expiresAt,
            }),
            creatorSession,
            request,
        );
    } catch (error) {
        if (error instanceof UploadTooLargeError) {
            return jsonError("File is too large.", 413);
        }

        if (error instanceof EmptyUploadError) {
            return jsonError("Upload body is empty.", 400);
        }

        return jsonError(
            "Could not upload media.",
            500,
            error instanceof Error ? error.message : undefined,
        );
    }
}
