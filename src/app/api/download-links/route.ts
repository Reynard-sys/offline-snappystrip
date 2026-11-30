import { NextRequest, NextResponse } from "next/server";
import {
    MAX_DOWNLOAD_LINKS_PER_ASSET_PER_HOUR,
    PERSISTENT_DOWNLOAD_LINK_TTL_HOURS,
    TEMP_IMAGE_TTL_HOURS,
    TEMP_VIDEO_TTL_HOURS,
} from "@/lib/backend/constants";
import { addHours, getAppBaseUrl, isExpired, jsonError, minIsoDate } from "@/lib/backend/http";
import { createDownloadLinkSchema } from "@/lib/backend/schemas";
import { getSupabaseAdmin } from "@/lib/backend/supabase-admin";
import { createRawDownloadToken, hashDownloadToken } from "@/lib/backend/tokens";

export const runtime = "nodejs";

type MediaAsset = {
    id: string;
    owner_id: string | null;
    media_type: "final_image" | "video" | "custom_design";
    expires_at: string | null;
    deleted_at: string | null;
};

function getFallbackLinkExpiry(mediaType: MediaAsset["media_type"]) {
    const now = new Date();

    if (mediaType === "video") return addHours(now, TEMP_VIDEO_TTL_HOURS).toISOString();
    if (mediaType === "final_image") return addHours(now, TEMP_IMAGE_TTL_HOURS).toISOString();

    return addHours(now, PERSISTENT_DOWNLOAD_LINK_TTL_HOURS).toISOString();
}

function getMissingDownloadLinkConfig() {
    return [
        "NEXT_PUBLIC_SUPABASE_URL",
        "SUPABASE_SERVICE_ROLE_KEY",
        "DOWNLOAD_TOKEN_SECRET",
    ].filter((key) => !process.env[key]);
}

export async function POST(request: NextRequest) {
    try {
        const missingConfig = getMissingDownloadLinkConfig();

        if (missingConfig.length > 0) {
            return jsonError(
                "Download link backend is not configured.",
                500,
                `Missing ${missingConfig.join(", ")}.`,
            );
        }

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

        const supabase = getSupabaseAdmin();
        const isQrLink = parsed.data.purpose === "qr";
        const { data: asset, error: assetError } = await supabase
            .from("media_assets")
            .select("id, owner_id, media_type, expires_at, deleted_at")
            .eq("id", parsed.data.assetId)
            .maybeSingle<MediaAsset>();

        if (assetError) {
            return jsonError("Could not load media asset.", 500, assetError.message);
        }

        if (!asset || asset.deleted_at || (!isQrLink && isExpired(asset.expires_at))) {
            return jsonError("This media asset is not available.", 404);
        }

        if (asset.media_type === "custom_design") {
            return jsonError("Custom design source files cannot be shared as public downloads.");
        }

        if (!isQrLink) {
            const linkWindowStart = addHours(new Date(), -1).toISOString();
            const { count: recentLinkCount, error: recentLinkError } = await supabase
                .from("download_links")
                .select("id", { count: "exact", head: true })
                .eq("asset_id", asset.id)
                .gte("created_at", linkWindowStart);

            if (recentLinkError) {
                return jsonError("Could not check download link limit.", 500, recentLinkError.message);
            }

            if ((recentLinkCount ?? 0) >= MAX_DOWNLOAD_LINKS_PER_ASSET_PER_HOUR) {
                return jsonError("This download session created too many links. Try again later.", 429);
            }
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
            const { data: extendedAsset, error: extendAssetError } = await supabase
                .from("media_assets")
                .update({ expires_at: expiresAt })
                .eq("id", asset.id)
                .is("deleted_at", null)
                .select("id")
                .maybeSingle<{ id: string }>();

            if (extendAssetError) {
                return jsonError("Could not start the QR download window.", 500, extendAssetError.message);
            }

            if (!extendedAsset) {
                return jsonError("This media asset is not available.", 404);
            }
        }

        const { error: linkError } = await supabase
            .from("download_links")
            .insert({
                asset_id: asset.id,
                owner_id: asset.owner_id,
                token_hash: tokenHash,
                purpose: parsed.data.purpose,
                expires_at: expiresAt,
            });

        if (linkError) {
            return jsonError("Could not create download link.", 500, linkError.message);
        }

        return NextResponse.json({
            url: `${getAppBaseUrl()}/d/${rawToken}`,
            expiresAt,
        });
    } catch (error) {
        return jsonError(
            "Could not create download link.",
            500,
            error instanceof Error ? error.message : undefined,
        );
    }
}
