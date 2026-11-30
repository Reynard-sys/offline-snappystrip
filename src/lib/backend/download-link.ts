import { isExpired } from "@/lib/backend/http";
import { hashDownloadToken } from "@/lib/backend/tokens";
import {
    consumeDownloadLinkAtomically,
    getDownloadLinkByTokenHash,
    getMediaAssetById,
    type DownloadLinkRecord,
    type LocalEnv,
    type MediaAssetRecord,
    type MediaFileStat,
    statMediaFile,
} from "@/lib/local";

export type DownloadLinkRow = DownloadLinkRecord;
export type DownloadMediaAsset = MediaAssetRecord;

export type ResolvedDownloadToken = {
    link: DownloadLinkRow;
    asset: DownloadMediaAsset;
    fileStat: MediaFileStat;
    tokenHash: string;
};

export function getDownloadFilename(asset: Pick<DownloadMediaAsset, "mime_type">) {
    if (asset.mime_type === "video/mp4") return "snapstrip-video.mp4";
    if (asset.mime_type === "video/webm") return "snapstrip-video.webm";
    if (asset.mime_type === "image/png") return "snapstrip.png";
    if (asset.mime_type === "image/webp") return "snapstrip.webp";
    return "snapstrip.jpg";
}

export async function resolveDownloadToken(
    token: string,
    env: LocalEnv = process.env,
): Promise<ResolvedDownloadToken | null> {
    if (!token) return null;

    const tokenHash = hashDownloadToken(token);
    const link = getDownloadLinkByTokenHash(tokenHash, env);

    if (!link || isExpired(link.expires_at)) {
        return null;
    }

    if (link.purpose !== "qr" && link.max_uses !== null && link.used_count >= link.max_uses) {
        return null;
    }

    const asset = getMediaAssetById(link.asset_id, env);

    if (
        !asset
        || asset.deleted_at
        || (link.purpose !== "qr" && isExpired(asset.expires_at))
        || asset.media_type === "custom_design"
    ) {
        return null;
    }

    const fileStat = await statMediaFile({
        bucket: asset.bucket,
        objectKey: asset.object_key,
        env,
    });

    if (!fileStat) {
        return null;
    }

    return {
        link,
        asset,
        fileStat,
        tokenHash,
    };
}

export async function consumeDownloadToken(
    token: string,
    env: LocalEnv = process.env,
): Promise<ResolvedDownloadToken | null> {
    const resolved = await resolveDownloadToken(token, env);

    if (!resolved) return null;
    if (resolved.link.purpose === "qr") return resolved;

    const consumed = consumeDownloadLinkAtomically(
        resolved.tokenHash,
        new Date().toISOString(),
        env,
    );

    if (!consumed || consumed.asset_id !== resolved.asset.id) {
        return null;
    }

    return {
        ...resolved,
        link: consumed,
    };
}
