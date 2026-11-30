import { redirect } from "next/navigation";
import { createPresignedDownloadUrl } from "@/lib/backend/r2";
import { resolveDownloadToken } from "@/lib/backend/download-link";
import { DownloadPreviewView } from "@/features/d";

export const runtime = "nodejs";

type DownloadPreviewPageProps = {
    params: Promise<{
        token: string;
    }>;
    searchParams: Promise<{
        video?: string | string[];
    }>;
};

function getExpiredPath() {
    return "/d/expired";
}

function getEarlierExpiration(first: string, second?: string) {
    if (!second) return first;

    return new Date(first).getTime() <= new Date(second).getTime() ? first : second;
}

export default async function DownloadPreviewPage({
    params,
    searchParams,
}: DownloadPreviewPageProps) {
    const [{ token }, query] = await Promise.all([params, searchParams]);
    const requestedVideoToken = Array.isArray(query.video) ? query.video[0] : query.video;
    const resolved = await resolveDownloadToken(token);

    if (!resolved) {
        redirect(getExpiredPath());
    }

    const { link, asset } = resolved;
    const resolvedVideo = requestedVideoToken && requestedVideoToken !== token
        ? await resolveDownloadToken(requestedVideoToken)
        : null;
    const videoOutput = resolvedVideo?.asset.media_type === "video" ? resolvedVideo : null;
    const [previewUrl, videoPreviewUrl] = await Promise.all([
        createPresignedDownloadUrl({
            bucket: asset.bucket,
            objectKey: asset.object_key,
            contentType: asset.mime_type,
        }),
        videoOutput
            ? createPresignedDownloadUrl({
                bucket: videoOutput.asset.bucket,
                objectKey: videoOutput.asset.object_key,
                contentType: videoOutput.asset.mime_type,
            })
            : Promise.resolve(null),
    ]);
    const isPrimaryVideo = asset.media_type === "video";
    const hasPictureAndVideo = !isPrimaryVideo && Boolean(videoOutput && videoPreviewUrl);
    const expiresAt = getEarlierExpiration(link.expires_at, videoOutput?.link.expires_at);
    const initialRemainingSeconds = Math.max(
        0,
        Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 1000),
    );
    const previewPath = requestedVideoToken && videoOutput
        ? `/d/${encodeURIComponent(token)}?video=${encodeURIComponent(requestedVideoToken)}`
        : `/d/${encodeURIComponent(token)}`;
    const viewProps = {
        token,
        requestedVideoToken,
        previewUrl,
        videoPreviewUrl,
        isPrimaryVideo,
        hasPictureAndVideo,
        expiresAt,
        initialRemainingSeconds,
        previewPath,
    };

    return <DownloadPreviewView {...viewProps} />;
}
