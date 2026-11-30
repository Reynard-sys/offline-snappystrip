import { randomUUID } from "node:crypto";
import { after } from "next/server";
import { NextRequest, NextResponse } from "next/server";
import {
    FINAL_IMAGE_MIME_TYPES,
    DOWNLOAD_SESSION_TTL_SECONDS,
    MAX_EMAILS_PER_DOWNLOAD_SESSION,
    MAX_FINAL_IMAGE_BYTES,
    TEMP_EMAIL_JOB_TTL_HOURS,
    TEMP_IMAGE_TTL_HOURS,
} from "@/lib/backend/constants";
import {
    addHours,
    getAppBaseUrl,
    getRedactedErrorMessage,
    isExpired,
    jsonError,
    logInternalError,
    minIsoDate,
} from "@/lib/backend/http";
import { getCreatorSession } from "@/lib/backend/creator-session";
import {
    enforceSecurityRateLimits,
    getClientIp,
    hashRateLimitValue,
} from "@/lib/backend/rate-limit";
import {
    getR2ObjectBuffer,
    getR2TempBucket,
    putR2Object,
} from "@/lib/backend/r2";
import { sendDirectImageEmailSchema, sendEmailSchema } from "@/lib/backend/schemas";
import { getSupabaseAdmin } from "@/lib/backend/supabase-admin";
import {
    createSignedDownloadToken,
    createPrivateObjectKey,
    hashDownloadToken,
    hashEmailAddress,
    hashSecurityIdentifier,
    verifySignedToken,
} from "@/lib/backend/tokens";
import {
    sendImageAttachmentEmail,
    sendVideoLinkEmail,
} from "@/lib/backend/email";

export const runtime = "nodejs";

type MediaAsset = {
    id: string;
    owner_id: string | null;
    bucket: string;
    object_key: string;
    media_type: "final_image" | "video" | "custom_design";
    mime_type: string;
    expires_at: string | null;
    deleted_at: string | null;
    creator_session_hash: string | null;
};

type SupabaseAdmin = ReturnType<typeof getSupabaseAdmin>;

type EmailSecurityContext = {
    creatorSessionHash: string;
    requesterIp: string;
};

type EmailDownloadLink = {
    id: string;
    rawToken: string;
    downloadUrl: string;
    expiresAt: string;
};

function getImageFilename(mimeType: string) {
    if (mimeType === "image/png") return "snappystrip.png";
    if (mimeType === "image/webp") return "snappystrip.webp";
    return "snappystrip.jpg";
}

function getImageExtension(mimeType: string) {
    if (mimeType === "image/png") return "png";
    if (mimeType === "image/webp") return "webp";
    return "jpg";
}

function getMissingEmailConfig() {
    return [
        "NEXT_PUBLIC_SUPABASE_URL",
        "SUPABASE_SERVICE_ROLE_KEY",
        "DOWNLOAD_TOKEN_SECRET",
        "EMAIL_HASH_SECRET",
        "SMTP_HOST",
        "SMTP_USER",
        "SMTP_PASS",
        "SMTP_FROM",
        "R2_ACCOUNT_ID",
        "R2_ACCESS_KEY_ID",
        "R2_SECRET_ACCESS_KEY",
        "R2_BUCKET_TEMP",
    ].filter((key) => !process.env[key]);
}

async function checkEmailLimit(supabase: SupabaseAdmin, downloadSessionId: string) {
    const { count, error: countError } = await supabase
        .from("email_jobs")
        .select("id", { count: "exact", head: true })
        .eq("download_session_id", downloadSessionId)
        .in("status", ["queued", "sent"]);

    if (countError) {
        return {
            errorResponse: jsonError("Could not check email send limit.", 500, countError.message),
        };
    }

    if ((count ?? 0) >= MAX_EMAILS_PER_DOWNLOAD_SESSION) {
        return {
            errorResponse: jsonError("Email limit reached.", 429),
        };
    }

    return { errorResponse: null };
}

async function loadAvailableAsset(
    supabase: SupabaseAdmin,
    assetId: string,
    creatorSessionHash: string,
) {
    const { data: asset, error: assetError } = await supabase
        .from("media_assets")
        .select("id, owner_id, bucket, object_key, media_type, mime_type, expires_at, deleted_at, creator_session_hash")
        .eq("id", assetId)
        .maybeSingle<MediaAsset>();

    if (
        assetError
        || !asset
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

async function createEmailDownloadLink(
    appBaseUrl: string,
    supabase: SupabaseAdmin,
    asset: MediaAsset,
    recipientEmailHash: string,
    requesterIp: string,
): Promise<EmailDownloadLink> {
    const rawToken = createSignedDownloadToken(asset.id, DOWNLOAD_SESSION_TTL_SECONDS);
    const tokenClaims = verifySignedToken(rawToken, "download");

    if (!tokenClaims) {
        throw new Error("Generated email download token could not be verified.");
    }

    const tokenHash = hashDownloadToken(rawToken);
    const expiresAt = minIsoDate(
        asset.expires_at,
        addHours(new Date(), DOWNLOAD_SESSION_TTL_SECONDS / 3600),
    );

    if (!expiresAt) {
        throw new Error("Could not determine video link expiration.");
    }

    const { data: link, error: linkError } = await supabase
        .from("download_links")
        .insert({
            asset_id: asset.id,
            owner_id: asset.owner_id,
            token_hash: tokenHash,
            purpose: "email",
            expires_at: expiresAt,
            max_uses: 2,
            signed_session_hash: hashSecurityIdentifier(tokenClaims.sid),
            requester_ip_hash: hashRateLimitValue(requesterIp),
            recipient_email_hash: recipientEmailHash,
        })
        .select("id")
        .single<{ id: string }>();

    if (linkError || !link) {
        throw new Error(linkError?.message ?? "Could not create video email link.");
    }

    return {
        id: link.id,
        rawToken,
        downloadUrl: `${appBaseUrl}/d/${rawToken}`,
        expiresAt,
    };
}

function createCombinedDownloadUrl(imageLink: EmailDownloadLink, videoLink: EmailDownloadLink) {
    return `${imageLink.downloadUrl}?video=${encodeURIComponent(videoLink.rawToken)}`;
}

function createImageFileUrl(imageLink: EmailDownloadLink) {
    return `${imageLink.downloadUrl}/file`;
}

async function createTemporaryImageAsset(
    supabase: SupabaseAdmin,
    image: Buffer,
    mimeType: string,
    creatorSessionHash: string,
): Promise<MediaAsset> {
    const assetId = randomUUID();
    const fileId = randomUUID();
    const bucket = getR2TempBucket();
    const objectKey = createPrivateObjectKey([
        "temp",
        "final_image",
        "anonymous",
        assetId,
        `${fileId}.${getImageExtension(mimeType)}`,
    ]);
    const expiresAt = addHours(new Date(), TEMP_IMAGE_TTL_HOURS).toISOString();
    const asset: MediaAsset = {
        id: assetId,
        owner_id: null,
        bucket,
        object_key: objectKey,
        media_type: "final_image",
        mime_type: mimeType,
        expires_at: expiresAt,
        deleted_at: null,
        creator_session_hash: creatorSessionHash,
    };
    const { error: assetError } = await supabase
        .from("media_assets")
        .insert({
            ...asset,
            size_bytes: image.byteLength,
            source: "render",
        });

    if (assetError) {
        throw new Error(assetError.message);
    }

    try {
        await putR2Object({
            bucket,
            objectKey,
            body: image,
            contentType: mimeType,
        });
    } catch (error) {
        await supabase
            .from("media_assets")
            .update({ deleted_at: new Date().toISOString() })
            .eq("id", assetId);

        throw error;
    }

    return asset;
}

async function handleDirectImageAttachmentEmail(
    request: NextRequest,
    security: EmailSecurityContext,
) {
    const formData = await request.formData();
    const file = formData.get("file");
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

    if (!FINAL_IMAGE_MIME_TYPES.includes(file.type as never)) {
        return jsonError("Unsupported image attachment type.");
    }

    if (file.size > MAX_FINAL_IMAGE_BYTES) {
        return jsonError("Image attachment is too large.", 413);
    }

    const {
        recipientEmail,
        deviceTimeZone,
        videoAssetId,
        stripMode,
    } = parsed.data;
    const supabase = getSupabaseAdmin();
    const { errorResponse } = await checkEmailLimit(supabase, security.creatorSessionHash);

    if (errorResponse) return errorResponse;

    const videoAsset = videoAssetId
        ? await loadAvailableAsset(supabase, videoAssetId, security.creatorSessionHash)
        : null;

    if (videoAssetId && videoAsset?.media_type !== "video") {
        return jsonError("This video asset is not available.", 404);
    }

    const recipientEmailHash = hashEmailAddress(recipientEmail);
    const rateLimit = await enforceSecurityRateLimits(supabase, [
        { dimension: "ip", value: security.requesterIp, limit: 100, windowSeconds: 60 * 60 },
        { dimension: "recipient", value: recipientEmailHash, limit: 50, windowSeconds: 60 * 60 },
        { dimension: "creator_session", value: security.creatorSessionHash, limit: 100, windowSeconds: 60 * 60 },
    ]);

    if (rateLimit.limited) {
        return jsonError("Email limit reached.", 429);
    }

    const image = Buffer.from(await file.arrayBuffer());
    const imageAsset = await createTemporaryImageAsset(
        supabase,
        image,
        file.type,
        security.creatorSessionHash,
    );
    const deleteAfter = addHours(new Date(), TEMP_EMAIL_JOB_TTL_HOURS).toISOString();
    const { data: job, error: jobError } = await supabase
        .from("email_jobs")
        .insert({
            asset_id: imageAsset.id,
            download_session_id: security.creatorSessionHash,
            recipient_email_hash: recipientEmailHash,
            delivery_mode: videoAsset ? "image_attachment_video_link" : "image_attachment",
            status: "queued",
            delete_after: deleteAfter,
        })
        .select("id")
        .single<{ id: string }>();

    if (jobError || !job) {
        return jsonError("Could not create email job.", 500, jobError?.message);
    }

    const appBaseUrl = getAppBaseUrl();

    after(async () => {
        try {
            const imageLink = await createEmailDownloadLink(
                appBaseUrl,
                supabase,
                imageAsset,
                recipientEmailHash,
                security.requesterIp,
            );
            const videoLink = videoAsset
                ? await createEmailDownloadLink(
                    appBaseUrl,
                    supabase,
                    videoAsset,
                    recipientEmailHash,
                    security.requesterIp,
                )
                : null;
            const providerMessageId = await sendImageAttachmentEmail({
                to: recipientEmail,
                image,
                filename: getImageFilename(file.type),
                mimeType: file.type,
                homeUrl: appBaseUrl,
                deviceTimeZone,
                imageDownloadUrl: createImageFileUrl(imageLink),
                videoDownloadUrl: videoLink
                    ? createCombinedDownloadUrl(imageLink, videoLink)
                    : undefined,
                videoExpiresAt: videoLink?.expiresAt,
                stripMode,
            });

            await supabase
                .from("email_jobs")
                .update({
                    download_link_id: imageLink.id,
                    status: "sent",
                    provider_message_id: providerMessageId,
                    sent_at: new Date().toISOString(),
                })
                .eq("id", job.id);
        } catch (error) {
            logInternalError("email_delivery_failed", error, { jobId: job.id });
            await supabase
                .from("email_jobs")
                .update({
                    status: "failed",
                    error_message: getRedactedErrorMessage(error),
                })
                .eq("id", job.id);
        }
    });

    return NextResponse.json({ ok: true, queued: true });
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
        deviceTimeZone,
        stripMode,
    } = parsed.data;
    const supabase = getSupabaseAdmin();
    const assetSessionClaims = verifySignedToken(assetSessionToken, "asset_session");

    if (!assetSessionClaims || assetSessionClaims.aid !== assetId) {
        return jsonError("The download session is invalid or expired.", 401);
    }

    const signedSessionHash = hashSecurityIdentifier(assetSessionClaims.sid);
    const { errorResponse } = await checkEmailLimit(supabase, signedSessionHash);

    if (errorResponse) return errorResponse;

    const asset = await loadAvailableAsset(supabase, assetId, security.creatorSessionHash);

    if (!asset) {
        return jsonError("This media asset is not available.", 404);
    }

    const videoAsset = videoAssetId
        ? await loadAvailableAsset(supabase, videoAssetId, security.creatorSessionHash)
        : null;

    if (videoAssetId && videoAsset?.media_type !== "video") {
        return jsonError("This video asset is not available.", 404);
    }

    if (videoAsset && asset.media_type !== "final_image") {
        return jsonError("A combined email must use a picture as its primary asset.");
    }

    const recipientEmailHash = hashEmailAddress(recipientEmail);
    const rateLimit = await enforceSecurityRateLimits(supabase, [
        { dimension: "ip", value: security.requesterIp, limit: 100, windowSeconds: 60 * 60 },
        { dimension: "recipient", value: recipientEmailHash, limit: 50, windowSeconds: 60 * 60 },
        { dimension: "creator_session", value: security.creatorSessionHash, limit: 100, windowSeconds: 60 * 60 },
    ]);

    if (rateLimit.limited) {
        return jsonError("Email limit reached.", 429);
    }

    const deleteAfter = addHours(new Date(), TEMP_EMAIL_JOB_TTL_HOURS).toISOString();
    const deliveryMode = videoAsset
        ? "image_attachment_video_link"
        : asset.media_type === "video"
            ? "video_link"
            : "image_attachment";
    const { data: job, error: jobError } = await supabase
        .from("email_jobs")
        .insert({
            asset_id: asset.id,
            download_session_id: signedSessionHash,
            recipient_email_hash: recipientEmailHash,
            delivery_mode: deliveryMode,
            status: "queued",
            delete_after: deleteAfter,
        })
        .select("id")
        .single<{ id: string }>();

    if (jobError || !job) {
        return jsonError("Could not create email job.", 500, jobError?.message);
    }

    const appBaseUrl = getAppBaseUrl();

    after(async () => {
        try {
        if (asset.media_type === "video") {
            const videoLink = await createEmailDownloadLink(
                appBaseUrl,
                supabase,
                asset,
                recipientEmailHash,
                security.requesterIp,
            );

            const providerMessageId = await sendVideoLinkEmail({
                to: recipientEmail,
                downloadUrl: videoLink.downloadUrl,
                expiresAt: videoLink.expiresAt,
                homeUrl: appBaseUrl,
                deviceTimeZone,
            });

            await supabase
                .from("email_jobs")
                .update({
                    download_link_id: videoLink.id,
                    status: "sent",
                    provider_message_id: providerMessageId,
                    sent_at: new Date().toISOString(),
                })
                .eq("id", job.id);
        } else {
            const [image, imageLink, videoLink] = await Promise.all([
                getR2ObjectBuffer({
                    bucket: asset.bucket,
                    objectKey: asset.object_key,
                }),
                createEmailDownloadLink(
                    appBaseUrl,
                    supabase,
                    asset,
                    recipientEmailHash,
                    security.requesterIp,
                ),
                videoAsset
                    ? createEmailDownloadLink(
                        appBaseUrl,
                        supabase,
                        videoAsset,
                        recipientEmailHash,
                        security.requesterIp,
                    )
                    : Promise.resolve(null),
            ]);
            const providerMessageId = await sendImageAttachmentEmail({
                to: recipientEmail,
                image,
                filename: getImageFilename(asset.mime_type),
                mimeType: asset.mime_type,
                homeUrl: appBaseUrl,
                deviceTimeZone,
                imageDownloadUrl: createImageFileUrl(imageLink),
                videoDownloadUrl: videoLink
                    ? createCombinedDownloadUrl(imageLink, videoLink)
                    : undefined,
                videoExpiresAt: videoLink?.expiresAt,
                stripMode,
            });

            await supabase
                .from("email_jobs")
                .update({
                    download_link_id: imageLink.id,
                    status: "sent",
                    provider_message_id: providerMessageId,
                    sent_at: new Date().toISOString(),
                })
                .eq("id", job.id);
        }
        } catch (error) {
            logInternalError("email_delivery_failed", error, { jobId: job.id });
            await supabase
                .from("email_jobs")
                .update({
                    status: "failed",
                    error_message: getRedactedErrorMessage(error),
                })
                .eq("id", job.id);
        }
    });

    return NextResponse.json({ ok: true, queued: true });
}

export async function POST(request: NextRequest) {
    try {
        const missingConfig = getMissingEmailConfig();

        if (missingConfig.length > 0) {
            return jsonError(
                "Email backend is not configured.",
                500,
                `Missing ${missingConfig.join(", ")}.`,
            );
        }

        const creatorSession = getCreatorSession(request);

        if (!creatorSession) {
            return jsonError("The media creator session is missing or expired.", 401);
        }

        const security = {
            creatorSessionHash: creatorSession.sessionHash,
            requesterIp: getClientIp(request),
        };
        const contentType = request.headers.get("content-type") ?? "";

        if (contentType.includes("multipart/form-data")) {
            return handleDirectImageAttachmentEmail(request, security);
        }

        return handleStoredAssetEmail(request, security);
    } catch (error) {
        return jsonError(
            "Could not send email.",
            500,
            error instanceof Error ? error.message : undefined,
        );
    }
}
