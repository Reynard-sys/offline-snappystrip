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
    createLocalUploadUrl,
    createMediaAsset,
    getLocalMediaBucketForType,
    getMaxMediaBytes,
    getMediaAssetById,
    getMediaExpiresAt,
    isAllowedMediaMimeType,
    normalizeMimeType,
    updateMediaAsset,
} from "@/lib/local";
import { getCurrentUser } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
    try {
        if (await isUploadEdgeRateLimited(request)) {
            return jsonError("Too many upload requests. Try again shortly.", 429);
        }

        let body: unknown;

        try {
            body = await request.json();
        } catch {
            return jsonError("Invalid JSON body.");
        }

        const parsed = createUploadUrlSchema.safeParse(body);

        if (!parsed.success) {
            return jsonError("Invalid upload request.", 400, parsed.error.flatten());
        }

        const { mediaType, sizeBytes, source, replaceAssetId } = parsed.data;
        const mimeType = normalizeMimeType(parsed.data.mimeType);

        if (!isAllowedMediaMimeType(mediaType, mimeType)) {
            return jsonError("Unsupported file type.");
        }

        if (sizeBytes > getMaxMediaBytes(mediaType)) {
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

            const updated = updateMediaAsset(asset.id, {
                source,
                expiresAt,
                deletedAt: null,
            });

            if (!updated) {
                return jsonError("Could not update media asset.", 500);
            }

            const uploadUrl = createLocalUploadUrl(asset.id);

            return attachCreatorSession(
                NextResponse.json({
                    assetId: asset.id,
                    assetSessionToken: createSignedAssetSessionToken(asset.id, ASSET_SESSION_TTL_SECONDS),
                    uploadUrl,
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

        const uploadUrl = createLocalUploadUrl(assetId);

        return attachCreatorSession(
            NextResponse.json({
                assetId,
                assetSessionToken: createSignedAssetSessionToken(assetId, ASSET_SESSION_TTL_SECONDS),
                uploadUrl,
                expiresAt,
            }),
            creatorSession,
            request,
        );
    } catch (error) {
        return jsonError(
            "Could not prepare upload.",
            500,
            error instanceof Error ? error.message : undefined,
        );
    }
}
