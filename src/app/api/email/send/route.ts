import { after, NextRequest, NextResponse } from "next/server";
import {
    FINAL_IMAGE_MIME_TYPES,
    MAX_EMAILS_PER_DOWNLOAD_SESSION,
    MAX_EMAIL_VIDEO_ATTACHMENT_BYTES,
    MAX_FINAL_IMAGE_BYTES,
    VIDEO_MIME_TYPES,
} from "@/lib/backend/constants";
import { getCreatorSession } from "@/lib/backend/creator-session";
import { isExpired, jsonError } from "@/lib/backend/http";
import {
    enforceLocalSecurityRateLimits,
    getClientIp,
} from "@/lib/backend/rate-limit";
import { sendDirectImageEmailSchema, sendEmailSchema } from "@/lib/backend/schemas";
import {
    hashEmailAddress,
    hashSecurityIdentifier,
    verifySignedToken,
} from "@/lib/backend/tokens";
import {
    countActiveEmailJobsForSession,
    enqueueEmailOutboxJob,
    flushEmailOutbox,
    getMediaAssetById,
    isArchivableMediaType,
    type MediaAssetRecord,
    normalizeMimeType,
    OutboxAttachmentMissingError,
    OutboxAttachmentTooLargeError,
    scheduleEventBackupForBuffer,
    scheduleEventBackupForMediaAsset,
} from "@/lib/local";

export const runtime = "nodejs";

type EmailSecurityContext = {
    creatorSessionHash: string;
    requesterIp: string;
};

function scheduleBackgroundOutboxFlush(): void {
    try {
        after(async () => {
            try {
                await flushEmailOutbox();
            } catch {
                // Errors are logged and persisted inside flushEmailOutbox.
            }
        });
    } catch {
        // Outside a Next.js request scope (e.g. direct route invocation in tests);
        // periodic scheduler or explicit flush handles queued items cleanly.
    }
}

function loadAvailableLocalAsset(
    assetId: string,
    creatorSessionHash: string,
): MediaAssetRecord | null {
    const asset = getMediaAssetById(assetId);

    if (
        !asset
        || asset.deleted_at
        || isExpired(asset.expires_at)
        || asset.media_type === "custom_design"
        || asset.owner_id !== null
        || asset.creator_session_hash !== creatorSessionHash
    ) {
        return null;
    }

    return asset;
}

function checkLocalEmailRateLimits(
    recipientEmail: string,
    security: EmailSecurityContext,
) {
    const recipientEmailHash = hashEmailAddress(recipientEmail);
    return enforceLocalSecurityRateLimits([
        { dimension: "ip", value: security.requesterIp, limit: 100, windowSeconds: 60 * 60 },
        { dimension: "recipient", value: recipientEmailHash, limit: 50, windowSeconds: 60 * 60 },
        { dimension: "creator_session", value: security.creatorSessionHash, limit: 100, windowSeconds: 60 * 60 },
    ]);
}

async function handleDirectImageAttachmentEmail(
    request: NextRequest,
    security: EmailSecurityContext,
) {
    let formData: FormData;

    try {
        formData = await request.formData();
    } catch {
        return jsonError("Invalid multipart form data.", 400);
    }

    const file = formData.get("file");
    const videoFile = formData.get("videoFile");
    const rawVideoAssetId = formData.get("videoAssetId");
    const rawDeviceTimeZone = formData.get("deviceTimeZone");
    const rawStripMode = formData.get("stripMode");
    const parsed = sendDirectImageEmailSchema.safeParse({
        recipientEmail: formData.get("recipientEmail"),
        deviceTimeZone: typeof rawDeviceTimeZone === "string" && rawDeviceTimeZone
            ? rawDeviceTimeZone
            : undefined,
        videoAssetId: typeof rawVideoAssetId === "string" && rawVideoAssetId
            ? rawVideoAssetId
            : undefined,
        stripMode: typeof rawStripMode === "string" && rawStripMode
            ? rawStripMode
            : undefined,
    });

    if (!parsed.success) {
        return jsonError("Invalid email request.", 400, parsed.error.flatten());
    }

    if (!(file instanceof File)) {
        return jsonError("Image attachment is missing.");
    }

    const imageMimeType = normalizeMimeType(file.type);
    if (!FINAL_IMAGE_MIME_TYPES.includes(imageMimeType as never)) {
        return jsonError("Unsupported image attachment type.");
    }

    if (file.size <= 0) {
        return jsonError("Image attachment is empty.");
    }

    if (file.size > MAX_FINAL_IMAGE_BYTES) {
        return jsonError("Image attachment is too large.", 413);
    }

    let videoMimeType: string | null = null;
    if (videoFile instanceof File) {
        videoMimeType = normalizeMimeType(videoFile.type);
        if (!VIDEO_MIME_TYPES.includes(videoMimeType as never)) {
            return jsonError("Unsupported video attachment type.");
        }
        if (videoFile.size <= 0) {
            return jsonError("Video attachment is empty.");
        }
        if (videoFile.size > MAX_EMAIL_VIDEO_ATTACHMENT_BYTES) {
            return jsonError("Video attachment is too large for email.", 413);
        }
    }

    const { recipientEmail, videoAssetId, stripMode } = parsed.data;
    const downloadSessionId = security.creatorSessionHash;

    if (countActiveEmailJobsForSession(downloadSessionId) >= MAX_EMAILS_PER_DOWNLOAD_SESSION) {
        return jsonError("Email limit reached.", 429);
    }

    const videoAsset = !videoMimeType && videoAssetId
        ? loadAvailableLocalAsset(videoAssetId, security.creatorSessionHash)
        : null;

    if (!videoMimeType && videoAssetId && videoAsset?.media_type !== "video") {
        return jsonError("This video asset is not available.", 404);
    }

    const rateLimit = checkLocalEmailRateLimits(recipientEmail, security);
    if (rateLimit.limited) {
        return jsonError("Email limit reached.", 429);
    }

    const imageData = Buffer.from(await file.arrayBuffer());
    const videoData = videoFile instanceof File && videoMimeType
        ? Buffer.from(await videoFile.arrayBuffer())
        : null;

    const result = await enqueueEmailOutboxJob({
        downloadSessionId,
        recipientEmail,
        stripMode: stripMode ?? null,
        imageBuffer: {
            data: imageData,
            mimeType: imageMimeType,
        },
        videoAsset: videoData ? null : videoAsset,
        videoBuffer: videoData && videoMimeType
            ? {
                data: videoData,
                mimeType: videoMimeType,
            }
            : null,
    });

    if (!result.ok) {
        return jsonError("Email limit reached.", 429);
    }

    scheduleEventBackupForBuffer({
        data: imageData,
        mediaType: "final_image",
        mimeType: imageMimeType,
    });
    if (videoData && videoMimeType) {
        scheduleEventBackupForBuffer({
            data: videoData,
            mediaType: "video",
            mimeType: videoMimeType,
        });
    } else if (videoAsset && isArchivableMediaType(videoAsset.media_type)) {
        scheduleEventBackupForMediaAsset(videoAsset);
    }

    scheduleBackgroundOutboxFlush();

    return NextResponse.json(
        {
            ok: true,
            queued: true,
            jobId: result.job.id,
            deliveryMode: result.job.delivery_mode,
        },
        {
            headers: {
                "Cache-Control": "no-store",
            },
        },
    );
}

async function handleStoredAssetEmail(
    request: NextRequest,
    security: EmailSecurityContext,
) {
    let body: unknown;

    try {
        body = await request.json();
    } catch {
        return jsonError("Invalid JSON body.");
    }

    const parsed = sendEmailSchema.safeParse(body);

    if (!parsed.success) {
        return jsonError("Invalid email request.", 400, parsed.error.flatten());
    }

    const {
        assetId,
        assetSessionToken,
        videoAssetId,
        recipientEmail,
        stripMode,
    } = parsed.data;

    const assetSessionClaims = verifySignedToken(assetSessionToken, "asset_session");

    if (!assetSessionClaims || assetSessionClaims.aid !== assetId) {
        return jsonError("The download session is invalid or expired.", 401);
    }

    const signedSessionHash = hashSecurityIdentifier(assetSessionClaims.sid);

    if (countActiveEmailJobsForSession(signedSessionHash) >= MAX_EMAILS_PER_DOWNLOAD_SESSION) {
        return jsonError("Email limit reached.", 429);
    }

    const asset = loadAvailableLocalAsset(assetId, security.creatorSessionHash);

    if (!asset) {
        return jsonError("This media asset is not available.", 404);
    }

    const videoAsset = videoAssetId
        ? loadAvailableLocalAsset(videoAssetId, security.creatorSessionHash)
        : null;

    if (videoAssetId && videoAsset?.media_type !== "video") {
        return jsonError("This video asset is not available.", 404);
    }

    if (videoAsset && asset.media_type !== "final_image") {
        return jsonError("A combined email must use a picture as its primary asset.");
    }

    const rateLimit = checkLocalEmailRateLimits(recipientEmail, security);
    if (rateLimit.limited) {
        return jsonError("Email limit reached.", 429);
    }

    const result = await enqueueEmailOutboxJob({
        downloadSessionId: signedSessionHash,
        recipientEmail,
        assetId: asset.id,
        stripMode: stripMode ?? null,
        imageAsset: asset.media_type === "final_image" ? asset : null,
        videoAsset: asset.media_type === "video" ? asset : videoAsset,
    });

    if (!result.ok) {
        return jsonError("Email limit reached.", 429);
    }

    if (isArchivableMediaType(asset.media_type)) {
        scheduleEventBackupForMediaAsset(asset);
    }
    if (videoAsset && isArchivableMediaType(videoAsset.media_type)) {
        scheduleEventBackupForMediaAsset(videoAsset);
    }

    scheduleBackgroundOutboxFlush();

    return NextResponse.json(
        {
            ok: true,
            queued: true,
            jobId: result.job.id,
            deliveryMode: result.job.delivery_mode,
        },
        {
            headers: {
                "Cache-Control": "no-store",
            },
        },
    );
}

export async function POST(request: NextRequest) {
    try {
        const creatorSession = getCreatorSession(request);

        if (!creatorSession) {
            return jsonError("The media creator session is missing or expired.", 401);
        }

        const security: EmailSecurityContext = {
            creatorSessionHash: creatorSession.sessionHash,
            requesterIp: getClientIp(request),
        };
        const contentType = request.headers.get("content-type") ?? "";

        if (contentType.includes("multipart/form-data")) {
            return await handleDirectImageAttachmentEmail(request, security);
        }

        return await handleStoredAssetEmail(request, security);
    } catch (error) {
        if (error instanceof OutboxAttachmentMissingError) {
            return jsonError("This media asset is not available.", 404);
        }

        if (error instanceof OutboxAttachmentTooLargeError) {
            return jsonError(error.message, 413);
        }

        return jsonError(
            "Could not queue email.",
            500,
            error instanceof Error ? error.message : undefined,
        );
    }
}
