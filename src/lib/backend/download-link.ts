import { isExpired } from "@/lib/backend/http";
import { getSupabaseAdmin } from "@/lib/backend/supabase-admin";
import { hashDownloadToken } from "@/lib/backend/tokens";

export type DownloadLinkRow = {
    id: string;
    asset_id: string;
    purpose: "qr" | "email" | "direct";
    expires_at: string;
    used_count: number;
    max_uses: number | null;
    signed_session_hash: string | null;
    recipient_email_hash: string | null;
};

export type DownloadMediaAsset = {
    id: string;
    bucket: string;
    object_key: string;
    media_type: "final_image" | "video" | "custom_design";
    mime_type: string;
    expires_at: string | null;
    deleted_at: string | null;
};

export function getDownloadFilename(asset: DownloadMediaAsset) {
    if (asset.mime_type === "video/mp4") return "snapstrip-video.mp4";
    if (asset.mime_type === "video/webm") return "snapstrip-video.webm";
    if (asset.mime_type === "image/png") return "snapstrip.png";
    if (asset.mime_type === "image/webp") return "snapstrip.webp";
    return "snapstrip.jpg";
}

export async function resolveDownloadToken(token: string) {
    if (!token) return null;

    const supabase = getSupabaseAdmin();
    const tokenHash = hashDownloadToken(token);
    const { data: link, error: linkError } = await supabase
        .from("download_links")
        .select("id, asset_id, purpose, expires_at, used_count, max_uses, signed_session_hash, recipient_email_hash")
        .eq("token_hash", tokenHash)
        .maybeSingle<DownloadLinkRow>();

    if (linkError || !link || isExpired(link.expires_at)) {
        return null;
    }

    if (link.purpose !== "qr" && link.max_uses !== null && link.used_count >= link.max_uses) {
        return null;
    }

    const { data: asset, error: assetError } = await supabase
        .from("media_assets")
        .select("id, bucket, object_key, media_type, mime_type, expires_at, deleted_at")
        .eq("id", link.asset_id)
        .maybeSingle<DownloadMediaAsset>();

    if (
        assetError
        || !asset
        || asset.deleted_at
        || (link.purpose !== "qr" && isExpired(asset.expires_at))
        || asset.media_type === "custom_design"
    ) {
        return null;
    }

    return {
        supabase,
        link,
        asset,
        tokenHash,
    };
}

export async function consumeDownloadToken(token: string) {
    const resolved = await resolveDownloadToken(token);

    if (!resolved) return null;
    if (resolved.link.purpose === "qr") return resolved;

    const { data, error } = await resolved.supabase.rpc("consume_download_link", {
        p_token_hash: resolved.tokenHash,
    });
    const consumed = Array.isArray(data) ? data[0] : null;

    if (error || !consumed || consumed.asset_id !== resolved.asset.id) {
        return null;
    }

    return {
        ...resolved,
        link: {
            ...resolved.link,
            used_count: consumed.used_count as number,
        },
    };
}
