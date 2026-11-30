import { NextRequest, NextResponse } from "next/server";
import {
    MAX_DOWNLOAD_LINKS_PER_ASSET_PER_HOUR,
    PERSISTENT_DOWNLOAD_LINK_TTL_HOURS,
    TEMP_IMAGE_TTL_HOURS,
    TEMP_VIDEO_TTL_HOURS,
} from "@/lib/backend/constants";
import { addHours, isExpired, jsonError, minIsoDate } from "@/lib/backend/http";
import { createDownloadLinkSchema } from "@/lib/backend/schemas";
import { createRawDownloadToken, hashDownloadToken } from "@/lib/backend/tokens";
import {
    countRecentDownloadLinksForAsset,
    createDownloadLink,
    extendMediaAssetExpiryIfActive,
    getLocalLanBaseUrl,
    getMediaAssetById,
    isArchivableMediaType,
    mediaFileExists,
    type MediaAssetType,
    NoLocalLanNetworkError,
    scheduleEventBackupForMediaAsset,
} from "@/lib/local";

export const runtime = "nodejs";

function getFallbackLinkExpiry(mediaType: MediaAssetType) {
    const now = new Date();

    if (mediaType === "video") return addHours(now, TEMP_VIDEO_TTL_HOURS).toISOString();
    if (mediaType === "final_image") return addHours(now, TEMP_IMAGE_TTL_HOURS).toISOString();

    return addHours(now, PERSISTENT_DOWNLOAD_LINK_TTL_HOURS).toISOString();
}

export async function POST(request: NextRequest) {
    try {
        let body: unknown;

        try {
            body = await request.json();
        } catch {
            return jsonError("Invalid JSON body.");
        }

        const parsed = createDownloadLinkSchema.safeParse(body);

        if (!parsed.success) {
            return jsonError("Invalid download link request.", 400, parsed.error.flatten());
        }

        const isQrLink = parsed.data.purpose === "qr";
        const asset = getMediaAssetById(parsed.data.assetId);

        if (!asset || asset.deleted_at || (!isQrLink && isExpired(asset.expires_at))) {
            return jsonError("This media asset is not available.", 404);
        }

        if (asset.media_type === "custom_design") {
            return jsonError("Custom design source files cannot be shared as public downloads.");
        }

        const hasFileOnDisk = await mediaFileExists({
            bucket: asset.bucket,
            objectKey: asset.object_key,
        });

        if (!hasFileOnDisk) {
            return jsonError("This media asset is not available.", 404);
        }

        if (!isQrLink) {
            const linkWindowStart = addHours(new Date(), -1).toISOString();
            const recentLinkCount = countRecentDownloadLinksForAsset(asset.id, linkWindowStart);

            if (recentLinkCount >= MAX_DOWNLOAD_LINKS_PER_ASSET_PER_HOUR) {
                return jsonError("This download session created too many links. Try again later.", 429);
            }
        }

        let lanBaseUrl: string;

        try {
            lanBaseUrl = getLocalLanBaseUrl(request);
        } catch (error) {
            if (error instanceof NoLocalLanNetworkError) {
                return NextResponse.json(
                    {
                        error: error.message,
                        code: "NO_LAN_NETWORK",
                    },
                    {
                        status: 503,
                        headers: {
                            "Cache-Control": "no-store",
                        },
                    },
                );
            }
            throw error;
        }

        const rawToken = createRawDownloadToken();
        const tokenHash = hashDownloadToken(rawToken);
        const fallbackExpiry = getFallbackLinkExpiry(asset.media_type);
        const expiresAt = isQrLink
            ? fallbackExpiry
            : minIsoDate(asset.expires_at, fallbackExpiry);

        if (!expiresAt) {
            return jsonError("Could not determine download expiration.", 500);
        }

        const shouldExtendAssetExpiry = isQrLink
            && asset.expires_at !== null
            && new Date(asset.expires_at).getTime() < new Date(expiresAt).getTime();

        if (shouldExtendAssetExpiry) {
            const extended = extendMediaAssetExpiryIfActive(asset.id, expiresAt);

            if (!extended) {
                return jsonError("This media asset is not available.", 404);
            }
        }

        createDownloadLink({
            assetId: asset.id,
            ownerId: asset.owner_id,
            tokenHash,
            purpose: parsed.data.purpose,
            expiresAt,
        });

        if (isArchivableMediaType(asset.media_type)) {
            scheduleEventBackupForMediaAsset(asset);
        }

        return NextResponse.json(
            {
                url: `${lanBaseUrl}/d/${rawToken}`,
                expiresAt,
            },
            {
                headers: {
                    "Cache-Control": "no-store",
                },
            },
        );
    } catch (error) {
        return jsonError(
            "Could not create download link.",
            500,
            error instanceof Error ? error.message : undefined,
        );
    }
}
