import { NextRequest, NextResponse } from "next/server";
import { isExpired, jsonError } from "@/lib/backend/http";
import { verifySignedToken } from "@/lib/backend/tokens";
import {
    EmptyUploadError,
    getMaxMediaBytes,
    getMediaAssetById,
    isAllowedMediaMimeType,
    isArchivableMediaType,
    normalizeMimeType,
    scheduleEventBackupForMediaAsset,
    updateMediaAsset,
    UploadTooLargeError,
    writeBoundedMediaStream,
} from "@/lib/local";

export const runtime = "nodejs";

type UploadPutRouteContext = {
    params: Promise<{
        assetId: string;
    }>;
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function PUT(request: NextRequest, context: UploadPutRouteContext) {
    try {
        const { assetId } = await context.params;

        if (!assetId || !UUID_PATTERN.test(assetId)) {
            return jsonError("Invalid media asset identifier.", 400);
        }

        const uploadToken = request.nextUrl.searchParams.get("token")
            || request.headers.get("x-upload-token")
            || "";
        const claims = uploadToken ? verifySignedToken(uploadToken, "media_upload") : null;

        if (!claims || claims.aid !== assetId) {
            return jsonError("Invalid or expired upload token.", 401);
        }

        const asset = getMediaAssetById(assetId);

        if (!asset || asset.deleted_at || isExpired(asset.expires_at)) {
            return jsonError("This media asset is not available for upload.", 404);
        }

        const headerMimeType = normalizeMimeType(request.headers.get("content-type"));
        const resolvedMimeType = headerMimeType || normalizeMimeType(asset.mime_type);

        if (!isAllowedMediaMimeType(asset.media_type, resolvedMimeType)) {
            return jsonError("Unsupported file type.", 400);
        }

        const maxBytes = getMaxMediaBytes(asset.media_type);
        const contentLengthHeader = request.headers.get("content-length");

        if (contentLengthHeader !== null) {
            const trimmedLength = contentLengthHeader.trim();

            if (!/^\d+$/.test(trimmedLength)) {
                return jsonError("Invalid Content-Length header.", 400);
            }

            const declaredBytes = Number(trimmedLength);

            if (!Number.isSafeInteger(declaredBytes) || declaredBytes <= 0) {
                return jsonError("Upload body is empty.", 400);
            }

            if (declaredBytes > maxBytes) {
                return jsonError("File is too large.", 413);
            }
        }

        if (!request.body) {
            return jsonError("Upload body is empty.", 400);
        }

        const written = await writeBoundedMediaStream({
            bucket: asset.bucket,
            objectKey: asset.object_key,
            body: request.body,
            maxBytes,
        });

        const updatedAsset = updateMediaAsset(asset.id, {
            mimeType: resolvedMimeType,
            sizeBytes: written.sizeBytes,
            deletedAt: null,
        });

        if (isArchivableMediaType(asset.media_type)) {
            scheduleEventBackupForMediaAsset(updatedAsset ?? {
                ...asset,
                mime_type: resolvedMimeType,
                size_bytes: written.sizeBytes,
            });
        }

        return NextResponse.json(
            {
                ok: true,
                assetId: asset.id,
                sizeBytes: written.sizeBytes,
                mimeType: resolvedMimeType,
            },
            {
                status: 200,
                headers: {
                    "Cache-Control": "no-store",
                },
            },
        );
    } catch (error) {
        if (error instanceof UploadTooLargeError) {
            return jsonError("File is too large.", 413);
        }

        if (error instanceof EmptyUploadError) {
            return jsonError("Upload body is empty.", 400);
        }

        return jsonError(
            "Could not store uploaded media.",
            500,
            error instanceof Error ? error.message : undefined,
        );
    }
}
