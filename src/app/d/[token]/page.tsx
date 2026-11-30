import { redirect } from "next/navigation";
import { resolveDownloadToken } from "@/lib/backend/download-link";
import { DownloadPreviewView } from "@/features/d";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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
    const previewUrl = `/d/${encodeURIComponent(token)}/media`;
    const videoPreviewUrl = videoOutput && requestedVideoToken
        ? `/d/${encodeURIComponent(requestedVideoToken)}/media`
        : null;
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
