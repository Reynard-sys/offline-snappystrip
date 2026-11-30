import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
    CUSTOM_DESIGN_MIME_TYPES,
    ASSET_SESSION_TTL_SECONDS,
    FINAL_IMAGE_MIME_TYPES,
    MAX_CUSTOM_DESIGN_BYTES,
    MAX_FINAL_IMAGE_BYTES,
    MAX_VIDEO_BYTES,
    TEMP_IMAGE_TTL_HOURS,
    TEMP_VIDEO_TTL_HOURS,
    VIDEO_MIME_TYPES,
} from "@/lib/backend/constants";
import { addHours, isExpired, jsonError } from "@/lib/backend/http";
import { attachCreatorSession, getOrCreateCreatorSession } from "@/lib/backend/creator-session";
import { isUploadEdgeRateLimited } from "@/lib/backend/edge-rate-limit";
import { enforceSecurityRateLimits, getClientIp } from "@/lib/backend/rate-limit";
import {
    getR2CollectionBucket,
    getR2TempBucket,
    putR2Object,
} from "@/lib/backend/r2";
import { createUploadUrlSchema } from "@/lib/backend/schemas";
import { getSupabaseAdmin } from "@/lib/backend/supabase-admin";
import { createPrivateObjectKey, createSignedAssetSessionToken } from "@/lib/backend/tokens";
import { getCurrentUser } from "@/lib/supabase/server";

export const runtime = "nodejs";

type MediaAsset = {
    id: string;
    owner_id: string | null;
    bucket: string;
    object_key: string;
    media_type: "video" | "final_image" | "custom_design";
    expires_at: string | null;
    deleted_at: string | null;
    creator_session_hash: string | null;
};

const extensionByMimeType: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "video/webm": "webm",
    "video/mp4": "mp4",
};

function isAllowedMimeType(mediaType: string, mimeType: string) {
    if (mediaType === "final_image") return FINAL_IMAGE_MIME_TYPES.includes(mimeType as never);
    if (mediaType === "video") return VIDEO_MIME_TYPES.includes(mimeType as never);
    if (mediaType === "custom_design") return CUSTOM_DESIGN_MIME_TYPES.includes(mimeType as never);
    return false;
}

function getMaxBytes(mediaType: string) {
    if (mediaType === "video") return MAX_VIDEO_BYTES;
    if (mediaType === "custom_design") return MAX_CUSTOM_DESIGN_BYTES;
    return MAX_FINAL_IMAGE_BYTES;
}

function getExpiresAt(mediaType: string) {
    const now = new Date();

    if (mediaType === "custom_design") return null;
    if (mediaType === "video") return addHours(now, TEMP_VIDEO_TTL_HOURS).toISOString();
    return addHours(now, TEMP_IMAGE_TTL_HOURS).toISOString();
}

function getMissingUploadConfig(mediaType: string) {
    const keys = [
        "NEXT_PUBLIC_SUPABASE_URL",
        "SUPABASE_SERVICE_ROLE_KEY",
        "DOWNLOAD_TOKEN_SECRET",
        "R2_ACCOUNT_ID",
        "R2_ACCESS_KEY_ID",
        "R2_SECRET_ACCESS_KEY",
        mediaType === "custom_design" ? "R2_BUCKET_COLLECTION" : "R2_BUCKET_TEMP",
    ];

    return keys.filter((key) => !process.env[key]);
}

function getFormString(formData: FormData, key: string) {
    const value = formData.get(key);

    return typeof value === "string" ? value : "";
}

export async function POST(request: NextRequest) {
    try {
        if (await isUploadEdgeRateLimited(request)) {
            return jsonError("Too many upload requests. Try again shortly.", 429);
        }

        const formData = await request.formData();
        const file = formData.get("file");

        if (!(file instanceof File)) {
            return jsonError("Upload file is missing.");
        }

        const parsed = createUploadUrlSchema.safeParse({
            mediaType: getFormString(formData, "mediaType"),
            mimeType: file.type || getFormString(formData, "mimeType"),
            sizeBytes: file.size,
            source: getFormString(formData, "source"),
            replaceAssetId: getFormString(formData, "replaceAssetId") || undefined,
        });

        if (!parsed.success) {
            return jsonError("Invalid upload request.", 400, parsed.error.flatten());
        }

        const { mediaType, mimeType, sizeBytes, source, replaceAssetId } = parsed.data;
        const missingConfig = getMissingUploadConfig(mediaType);

        if (missingConfig.length > 0) {
            return jsonError(
                "Upload backend is not configured.",
                500,
                `Missing ${missingConfig.join(", ")}.`,
            );
        }

        if (!isAllowedMimeType(mediaType, mimeType)) {
            return jsonError("Unsupported file type.");
        }

        if (sizeBytes > getMaxBytes(mediaType)) {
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

        const supabase = getSupabaseAdmin();
        const creatorSession = getOrCreateCreatorSession(request);
        const rateLimit = await enforceSecurityRateLimits(supabase, [
            { dimension: "ip", value: getClientIp(request), limit: 30, windowSeconds: 60 },
            { dimension: "creator_session", value: creatorSession.sessionHash, limit: 20, windowSeconds: 60 },
        ]);

        if (rateLimit.limited) {
            return jsonError("Too many upload requests. Try again shortly.", 429);
        }

        const expiresAt = getExpiresAt(mediaType);
        const fileBuffer = Buffer.from(await file.arrayBuffer());

        if (replaceAssetId) {
            const { data: asset, error: assetError } = await supabase
                .from("media_assets")
                .select("id, owner_id, bucket, object_key, media_type, expires_at, deleted_at, creator_session_hash")
                .eq("id", replaceAssetId)
                .maybeSingle<MediaAsset>();

            if (assetError) {
                return jsonError("Could not load media asset.", 500, assetError.message);
            }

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

            await putR2Object({
                bucket: asset.bucket,
                objectKey: asset.object_key,
                body: fileBuffer,
                contentType: mimeType,
            });

            const { error: updateError } = await supabase
                .from("media_assets")
                .update({
                    mime_type: mimeType,
                    size_bytes: sizeBytes,
                    source,
                    expires_at: expiresAt,
                    deleted_at: null,
                })
                .eq("id", asset.id);

            if (updateError) {
                return jsonError("Could not update media asset.", 500, updateError.message);
            }

            return attachCreatorSession(NextResponse.json({
                assetId: asset.id,
                assetSessionToken: createSignedAssetSessionToken(asset.id, ASSET_SESSION_TTL_SECONDS),
                expiresAt,
                replaced: true,
            }), creatorSession);
        }

        const assetId = randomUUID();
        const fileId = randomUUID();
        const extension = extensionByMimeType[mimeType] ?? "bin";
        const bucket = mediaType === "custom_design" ? getR2CollectionBucket() : getR2TempBucket();
        const objectKey = createPrivateObjectKey([
            mediaType === "custom_design" ? "collection" : "temp",
            mediaType,
            ownerId ?? "anonymous",
            assetId,
            `${fileId}.${extension}`,
        ]);

        const { error } = await supabase
            .from("media_assets")
            .insert({
                id: assetId,
                owner_id: ownerId,
                bucket,
                object_key: objectKey,
                media_type: mediaType,
                mime_type: mimeType,
                size_bytes: sizeBytes,
                source,
                expires_at: expiresAt,
                creator_session_hash: ownerId ? null : creatorSession.sessionHash,
            });

        if (error) {
            return jsonError("Could not create media asset.", 500, error.message);
        }

        try {
            await putR2Object({
                bucket,
                objectKey,
                body: fileBuffer,
                contentType: mimeType,
            });
        } catch (error) {
            await supabase
                .from("media_assets")
                .update({ deleted_at: new Date().toISOString() })
                .eq("id", assetId);

            throw error;
        }

        return attachCreatorSession(NextResponse.json({
            assetId,
            assetSessionToken: createSignedAssetSessionToken(assetId, ASSET_SESSION_TTL_SECONDS),
            expiresAt,
        }), creatorSession);
    } catch (error) {
        return jsonError(
            "Could not upload media.",
            500,
            error instanceof Error ? error.message : undefined,
        );
    }
}
