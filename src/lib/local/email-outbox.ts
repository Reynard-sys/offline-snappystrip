import crypto from "node:crypto";
import net from "node:net";
import {
    MAX_EMAILS_PER_DOWNLOAD_SESSION,
    MAX_EMAIL_TOTAL_ATTACHMENT_BYTES,
    MAX_EMAIL_VIDEO_ATTACHMENT_BYTES,
    MAX_FINAL_IMAGE_BYTES,
    TEMP_EMAIL_JOB_TTL_HOURS,
} from "@/lib/backend/constants";
import {
    type EmailStripMode,
    getEmailSubject,
    getSmtpConfigSummary,
    isEmailStripMode,
    resetEmailTransport,
    type ResolvedSmtpConfig,
    resolveSmtpConfig,
    sendDirectMediaAttachmentsEmail,
    type SendDirectMediaEmailInput,
    type SmtpConfigSummary,
} from "@/lib/backend/email";
import { addHours, getRedactedErrorMessage, logInternalError } from "@/lib/backend/http";
import { createPrivateObjectKey, hashEmailAddress } from "@/lib/backend/tokens";
import { getLocalDatabase } from "./db";
import { getExtensionForMimeType, normalizeMimeType } from "./media-upload";
import { getLocalDatabasePath, type LocalEnv } from "./paths";
import {
    claimDueEmailOutboxJobs,
    countActiveEmailJobsForSession,
    countDueEmailOutboxJobs,
    type EmailOutboxDeliveryMode,
    type EmailOutboxRecord,
    type EmailOutboxSummary,
    getEmailOutboxSummary,
    type MediaAssetRecord,
    recoverStaleSendingEmailOutboxJobs,
    reserveEmailOutboxSlotAndCreateJob,
    updateEmailOutboxJob,
} from "./repositories";
import {
    copyMediaFile,
    deleteMediaFile,
    LocalMediaNotFoundError,
    readMediaFile,
    statMediaFile,
    writeMediaFile,
} from "./storage";

export const DEFAULT_OUTBOX_FLUSH_INTERVAL_MS = 30 * 1000; // 30 seconds
export const DEFAULT_STALE_SENDING_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes
export const DEFAULT_CONNECTIVITY_TIMEOUT_MS = 4 * 1000; // 4 seconds
export const DEFAULT_MAX_FLUSH_JOBS_PER_PASS = 100;
const SENT_JOB_RETENTION_HOURS = Math.max(TEMP_EMAIL_JOB_TTL_HOURS, 24);

const RETRY_BACKOFF_SCHEDULE_MS = [
    15 * 1000,
    30 * 1000,
    60 * 1000,
    2 * 60 * 1000,
    5 * 60 * 1000,
    15 * 60 * 1000,
    30 * 60 * 1000,
] as const;

const CONNECTIVITY_ERROR_CODES = new Set([
    "ENOTFOUND",
    "EAI_AGAIN",
    "ENETUNREACH",
    "EHOSTUNREACH",
    "ECONNREFUSED",
    "ECONNRESET",
    "ETIMEDOUT",
    "ESOCKET",
    "EPIPE",
    "ECONNABORTED",
]);

export class OutboxAttachmentMissingError extends Error {
    constructor(message = "Media attachment file is not available on disk.") {
        super(message);
        this.name = "OutboxAttachmentMissingError";
    }
}

export class OutboxAttachmentTooLargeError extends Error {
    constructor(message = "Media attachment is too large for email delivery.") {
        super(message);
        this.name = "OutboxAttachmentTooLargeError";
    }
}

export type ConnectivityProbeResult =
    | { reachable: true }
    | { reachable: false; reason: string };

export type ConnectivityProbeFn = (
    config: ResolvedSmtpConfig,
    timeoutMs: number,
) => Promise<ConnectivityProbeResult>;

export type SendDirectMailFn = (input: SendDirectMediaEmailInput) => Promise<string>;

export type FlushFailureRecord = {
    jobId: string;
    error: string;
    attemptCount: number;
};

export type EmailOutboxFlushResult = {
    ranAt: string;
    recoveredStaleSending: number;
    attempted: number;
    sent: number;
    failed: number;
    deletedAttachmentFiles: number;
    remainingDue: number;
    skippedReason: "empty" | "smtp_not_configured" | "offline" | null;
    connectivityError: string | null;
    abortedOnConnectivityDrop: boolean;
    failures: FlushFailureRecord[];
    summary: EmailOutboxSummary;
};

export type FlushEmailOutboxOptions = {
    env?: LocalEnv;
    now?: Date;
    force?: boolean;
    maxJobs?: number;
    staleSendingTimeoutMs?: number;
    connectivityTimeoutMs?: number;
    skipConnectivityCheck?: boolean;
    smtpConfig?: ResolvedSmtpConfig;
    connectivityProbe?: ConnectivityProbeFn;
    sendMail?: SendDirectMailFn;
};

export type DirectBufferAttachment = {
    data: Buffer;
    mimeType: string;
    filename?: string;
};

export type EnqueueEmailOutboxInput = {
    downloadSessionId: string;
    recipientEmail: string;
    assetId?: string | null;
    stripMode?: EmailStripMode | null;
    imageAsset?: MediaAssetRecord | null;
    videoAsset?: MediaAssetRecord | null;
    imageBuffer?: DirectBufferAttachment | null;
    videoBuffer?: DirectBufferAttachment | null;
    maxPerSession?: number;
    env?: LocalEnv;
};

export type EnqueueEmailOutboxResult =
    | { ok: true; job: EmailOutboxRecord; activeCount: number }
    | { ok: false; reason: "limit_reached"; activeCount: number };

type OutboxFlusherSchedulerState = {
    timer: ReturnType<typeof setInterval>;
    intervalMs: number;
    startupPromise: Promise<EmailOutboxFlushResult | null>;
    lastResult: EmailOutboxFlushResult | null;
};

const globalForOutbox = globalThis as typeof globalThis & {
    __snappystripOutboxFlushInFlight?: Map<string, Promise<EmailOutboxFlushResult>>;
    __snappystripOutboxPendingReflush?: Set<string>;
    __snappystripOutboxFlusherScheduler?: OutboxFlusherSchedulerState;
};

function getInFlightMap(): Map<string, Promise<EmailOutboxFlushResult>> {
    if (!globalForOutbox.__snappystripOutboxFlushInFlight) {
        globalForOutbox.__snappystripOutboxFlushInFlight = new Map();
    }
    return globalForOutbox.__snappystripOutboxFlushInFlight;
}

function getPendingReflushSet(): Set<string> {
    if (!globalForOutbox.__snappystripOutboxPendingReflush) {
        globalForOutbox.__snappystripOutboxPendingReflush = new Set();
    }
    return globalForOutbox.__snappystripOutboxPendingReflush;
}

export function getOutboxImageFilename(mimeType: string): string {
    const normalized = normalizeMimeType(mimeType);
    if (normalized === "image/png") return "snappystrip.png";
    if (normalized === "image/webp") return "snappystrip.webp";
    return "snappystrip.jpg";
}

export function getOutboxVideoFilename(mimeType: string): string {
    const normalized = normalizeMimeType(mimeType);
    if (normalized === "video/webm") return "snappystrip-video.webm";
    return "snappystrip-video.mp4";
}

export function getOutboxDeliveryMode({
    hasImage,
    hasVideo,
}: {
    hasImage: boolean;
    hasVideo: boolean;
}): EmailOutboxDeliveryMode {
    if (hasImage && hasVideo) return "image_and_video_attachment";
    if (hasVideo) return "video_attachment";
    return "image_attachment";
}

export function createOutboxAttachmentKey(
    jobId: string,
    kind: "image" | "video",
    mimeType: string,
): string {
    const extension = getExtensionForMimeType(mimeType);
    const basename = kind === "image" ? `photo.${extension}` : `video.${extension}`;
    return createPrivateObjectKey([jobId, basename]);
}

export function computeOutboxRetryDelayMs(attemptCount: number): number {
    const index = Math.max(0, Math.min(attemptCount - 1, RETRY_BACKOFF_SCHEDULE_MS.length - 1));
    return RETRY_BACKOFF_SCHEDULE_MS[index];
}

export function isConnectivityError(error: unknown): boolean {
    if (!error || typeof error !== "object") return false;

    const record = error as { code?: unknown; errno?: unknown; message?: unknown };
    const code = typeof record.code === "string" ? record.code.toUpperCase() : "";

    if (code && CONNECTIVITY_ERROR_CODES.has(code)) {
        return true;
    }

    const message = typeof record.message === "string" ? record.message : "";
    return /\b(ENOTFOUND|EAI_AGAIN|ENETUNREACH|EHOSTUNREACH|ECONNREFUSED|ECONNRESET|ETIMEDOUT|Greeting never received|Connection timeout)\b/i.test(
        message,
    );
}

export async function checkSmtpConnectivity(
    config: ResolvedSmtpConfig,
    timeoutMs: number = DEFAULT_CONNECTIVITY_TIMEOUT_MS,
): Promise<ConnectivityProbeResult> {
    return new Promise<ConnectivityProbeResult>((resolve) => {
        let settled = false;
        const socket = net.createConnection({
            host: config.host,
            port: config.port,
        });

        const finish = (result: ConnectivityProbeResult, graceful: boolean) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            socket.removeAllListeners();
            socket.on("error", () => {});
            if (graceful && !socket.destroyed) {
                socket.end();
                const forceCloseTimer = setTimeout(() => {
                    if (!socket.destroyed) {
                        socket.destroy();
                    }
                }, 250);
                if (typeof forceCloseTimer.unref === "function") {
                    forceCloseTimer.unref();
                }
            } else {
                socket.destroy();
            }
            resolve(result);
        };

        const timer = setTimeout(() => {
            finish(
                {
                    reachable: false,
                    reason: `Connection timed out after ${timeoutMs}ms`,
                },
                false,
            );
        }, Math.max(200, timeoutMs));

        if (typeof timer.unref === "function") {
            timer.unref();
        }

        socket.once("connect", () => {
            finish({ reachable: true }, true);
        });

        socket.once("error", (error: NodeJS.ErrnoException) => {
            finish(
                {
                    reachable: false,
                    reason: error.code || error.message || "Network unreachable",
                },
                false,
            );
        });
    });
}

export async function enqueueEmailOutboxJob(
    input: EnqueueEmailOutboxInput,
): Promise<EnqueueEmailOutboxResult> {
    const env = input.env ?? process.env;
    const maxPerSession = input.maxPerSession ?? MAX_EMAILS_PER_DOWNLOAD_SESSION;
    const normalizedEmail = input.recipientEmail.trim();
    if (!normalizedEmail || /[\r\n]/.test(normalizedEmail)) {
        throw new Error("Invalid recipient email address.");
    }
    const hasImage = Boolean(input.imageAsset || input.imageBuffer);
    const hasVideo = Boolean(input.videoAsset || input.videoBuffer);

    if (!hasImage && !hasVideo) {
        throw new OutboxAttachmentMissingError("At least one image or video attachment is required.");
    }

    // Fast pre-check before touching disk storage (re-checked atomically in SQLite transaction below).
    const preCheckCount = countActiveEmailJobsForSession(input.downloadSessionId, env);
    if (preCheckCount >= maxPerSession) {
        return {
            ok: false,
            reason: "limit_reached",
            activeCount: preCheckCount,
        };
    }

    // Validate source files and size caps before copying into media/outbox/.
    let imageSizeBytes = 0;
    let videoSizeBytes = 0;

    if (input.imageAsset) {
        const stat = await statMediaFile({
            bucket: input.imageAsset.bucket,
            objectKey: input.imageAsset.object_key,
            env,
        });

        if (!stat || stat.sizeBytes <= 0) {
            throw new OutboxAttachmentMissingError("Image media asset file is missing on disk.");
        }

        imageSizeBytes = stat.sizeBytes;
    } else if (input.imageBuffer) {
        if (input.imageBuffer.data.byteLength <= 0) {
            throw new OutboxAttachmentMissingError("Image attachment cannot be empty.");
        }
        imageSizeBytes = input.imageBuffer.data.byteLength;
    }

    if (imageSizeBytes > MAX_FINAL_IMAGE_BYTES) {
        throw new OutboxAttachmentTooLargeError("Image attachment is too large.");
    }

    if (input.videoAsset) {
        const stat = await statMediaFile({
            bucket: input.videoAsset.bucket,
            objectKey: input.videoAsset.object_key,
            env,
        });

        if (!stat || stat.sizeBytes <= 0) {
            throw new OutboxAttachmentMissingError("Video media asset file is missing on disk.");
        }

        videoSizeBytes = stat.sizeBytes;
    } else if (input.videoBuffer) {
        if (input.videoBuffer.data.byteLength <= 0) {
            throw new OutboxAttachmentMissingError("Video attachment cannot be empty.");
        }
        videoSizeBytes = input.videoBuffer.data.byteLength;
    }

    if (videoSizeBytes > MAX_EMAIL_VIDEO_ATTACHMENT_BYTES) {
        throw new OutboxAttachmentTooLargeError("Video attachment is too large for email delivery.");
    }

    if (imageSizeBytes + videoSizeBytes > MAX_EMAIL_TOTAL_ATTACHMENT_BYTES) {
        throw new OutboxAttachmentTooLargeError("Combined email attachments exceed the maximum allowed size.");
    }

    const jobId = crypto.randomUUID();
    const writtenKeys: string[] = [];

    let imageAttachmentKey: string | null = null;
    let imageMimeType: string | null = null;
    let imageFilename: string | null = null;

    let videoAttachmentKey: string | null = null;
    let videoMimeType: string | null = null;
    let videoFilename: string | null = null;

    const cleanupWrittenFiles = async () => {
        for (const key of writtenKeys) {
            await deleteMediaFile({
                bucket: "outbox",
                objectKey: key,
                env,
            }).catch(() => {});
        }
    };

    try {
        if (input.imageAsset) {
            imageMimeType = normalizeMimeType(input.imageAsset.mime_type) || "image/jpeg";
            imageFilename = getOutboxImageFilename(imageMimeType);
            imageAttachmentKey = createOutboxAttachmentKey(jobId, "image", imageMimeType);

            await copyMediaFile({
                sourceBucket: input.imageAsset.bucket,
                sourceObjectKey: input.imageAsset.object_key,
                destinationBucket: "outbox",
                destinationObjectKey: imageAttachmentKey,
                env,
            });
            writtenKeys.push(imageAttachmentKey);
        } else if (input.imageBuffer) {
            imageMimeType = normalizeMimeType(input.imageBuffer.mimeType) || "image/jpeg";
            imageFilename = input.imageBuffer.filename?.trim() || getOutboxImageFilename(imageMimeType);
            imageAttachmentKey = createOutboxAttachmentKey(jobId, "image", imageMimeType);

            await writeMediaFile({
                bucket: "outbox",
                objectKey: imageAttachmentKey,
                data: input.imageBuffer.data,
                env,
            });
            writtenKeys.push(imageAttachmentKey);
        }

        if (input.videoAsset) {
            videoMimeType = normalizeMimeType(input.videoAsset.mime_type) || "video/mp4";
            videoFilename = getOutboxVideoFilename(videoMimeType);
            videoAttachmentKey = createOutboxAttachmentKey(jobId, "video", videoMimeType);

            await copyMediaFile({
                sourceBucket: input.videoAsset.bucket,
                sourceObjectKey: input.videoAsset.object_key,
                destinationBucket: "outbox",
                destinationObjectKey: videoAttachmentKey,
                env,
            });
            writtenKeys.push(videoAttachmentKey);
        } else if (input.videoBuffer) {
            videoMimeType = normalizeMimeType(input.videoBuffer.mimeType) || "video/mp4";
            videoFilename = input.videoBuffer.filename?.trim() || getOutboxVideoFilename(videoMimeType);
            videoAttachmentKey = createOutboxAttachmentKey(jobId, "video", videoMimeType);

            await writeMediaFile({
                bucket: "outbox",
                objectKey: videoAttachmentKey,
                data: input.videoBuffer.data,
                env,
            });
            writtenKeys.push(videoAttachmentKey);
        }

        const deliveryMode = getOutboxDeliveryMode({ hasImage, hasVideo });
        const subject = getEmailSubject({ hasImage, hasVideo });
        const recipientEmailHash = hashEmailAddress(normalizedEmail);

        const reservation = reserveEmailOutboxSlotAndCreateJob(
            {
                id: jobId,
                assetId: input.assetId ?? input.imageAsset?.id ?? input.videoAsset?.id ?? null,
                downloadSessionId: input.downloadSessionId,
                recipientEmail: normalizedEmail,
                recipientEmailHash,
                subject,
                deliveryMode,
                stripMode: input.stripMode ?? null,
                imageAttachmentKey,
                imageMimeType,
                imageFilename,
                videoAttachmentKey,
                videoMimeType,
                videoFilename,
                status: "queued",
                // Keep queued jobs protected from expiration until they are actually sent.
                deleteAfter: null,
            },
            maxPerSession,
            env,
        );

        if (!reservation.ok) {
            await cleanupWrittenFiles();
            return reservation;
        }

        return reservation;
    } catch (error) {
        await cleanupWrittenFiles();
        throw error;
    }
}

async function deliverClaimedOutboxJob(
    job: EmailOutboxRecord,
    config: ResolvedSmtpConfig,
    sendMail: SendDirectMailFn,
    env: LocalEnv,
    fixedNow?: Date,
): Promise<{
    ok: true;
    deletedAttachmentFiles: number;
} | {
    ok: false;
    error: unknown;
    errorMessage: string;
}> {
    try {
        const imageContent = job.image_attachment_key
            ? await readMediaFile({
                bucket: "outbox",
                objectKey: job.image_attachment_key,
                env,
            })
            : null;
        const videoContent = job.video_attachment_key
            ? await readMediaFile({
                bucket: "outbox",
                objectKey: job.video_attachment_key,
                env,
            })
            : null;

        if (!imageContent && !videoContent) {
            throw new OutboxAttachmentMissingError("Outbox job has no media attachments to deliver.");
        }

        const stripMode = isEmailStripMode(job.strip_mode) ? job.strip_mode : undefined;
        const providerMessageId = await sendMail({
            to: job.recipient_email,
            subject: job.subject || undefined,
            image: imageContent
                ? {
                    content: imageContent,
                    filename: job.image_filename || getOutboxImageFilename(job.image_mime_type || "image/jpeg"),
                    mimeType: job.image_mime_type || "image/jpeg",
                }
                : null,
            video: videoContent
                ? {
                    content: videoContent,
                    filename: job.video_filename || getOutboxVideoFilename(job.video_mime_type || "video/mp4"),
                    mimeType: job.video_mime_type || "video/mp4",
                }
                : null,
            stripMode,
            smtpConfig: config,
            env,
        });

        const sentDate = fixedNow ?? new Date();
        const sentAt = sentDate.toISOString();
        const deleteAfter = addHours(sentDate, SENT_JOB_RETENTION_HOURS).toISOString();

        // Persist "sent" status BEFORE deleting disk attachments so a crash can never duplicate delivery.
        updateEmailOutboxJob(
            job.id,
            {
                status: "sent",
                sentAt,
                providerMessageId: providerMessageId || null,
                errorMessage: null,
                nextAttemptAt: null,
                deleteAfter,
            },
            env,
        );

        let deletedAttachmentFiles = 0;
        const attachmentCleanupUpdates: {
            imageAttachmentKey?: null;
            videoAttachmentKey?: null;
        } = {};

        if (job.image_attachment_key) {
            try {
                const removed = await deleteMediaFile({
                    bucket: "outbox",
                    objectKey: job.image_attachment_key,
                    env,
                });
                if (removed) {
                    deletedAttachmentFiles += 1;
                }
                attachmentCleanupUpdates.imageAttachmentKey = null;
            } catch (cleanupError) {
                logInternalError("email_outbox_attachment_cleanup_failed", cleanupError, {
                    jobId: job.id,
                    objectKey: job.image_attachment_key,
                });
            }
        }

        if (job.video_attachment_key) {
            try {
                const removed = await deleteMediaFile({
                    bucket: "outbox",
                    objectKey: job.video_attachment_key,
                    env,
                });
                if (removed) {
                    deletedAttachmentFiles += 1;
                }
                attachmentCleanupUpdates.videoAttachmentKey = null;
            } catch (cleanupError) {
                logInternalError("email_outbox_attachment_cleanup_failed", cleanupError, {
                    jobId: job.id,
                    objectKey: job.video_attachment_key,
                });
            }
        }

        if (
            attachmentCleanupUpdates.imageAttachmentKey !== undefined
            || attachmentCleanupUpdates.videoAttachmentKey !== undefined
        ) {
            updateEmailOutboxJob(job.id, attachmentCleanupUpdates, env);
        }

        return { ok: true, deletedAttachmentFiles };
    } catch (error) {
        const redactedMessage = error instanceof LocalMediaNotFoundError
            ? `Missing outbox attachment file: ${error.objectKey}`
            : getRedactedErrorMessage(error);
        const retryDelayMs = computeOutboxRetryDelayMs(job.attempt_count);
        const baseNowMs = (fixedNow ?? new Date()).getTime();
        const nextAttemptAt = new Date(baseNowMs + retryDelayMs).toISOString();

        logInternalError("email_outbox_delivery_failed", error, {
            jobId: job.id,
            attemptCount: job.attempt_count,
            nextAttemptAt,
        });

        updateEmailOutboxJob(
            job.id,
            {
                status: "failed",
                errorMessage: redactedMessage,
                nextAttemptAt,
            },
            env,
        );

        return {
            ok: false,
            error,
            errorMessage: redactedMessage,
        };
    }
}

async function executeEmailOutboxFlush(
    options: FlushEmailOutboxOptions = {},
): Promise<EmailOutboxFlushResult> {
    const env = options.env ?? process.env;
    const now = options.now ?? new Date();
    const nowIso = now.toISOString();
    const force = Boolean(options.force);
    const maxJobs = Math.max(1, options.maxJobs ?? DEFAULT_MAX_FLUSH_JOBS_PER_PASS);
    const staleSendingTimeoutMs = Math.max(
        1_000,
        options.staleSendingTimeoutMs ?? DEFAULT_STALE_SENDING_TIMEOUT_MS,
    );
    const connectivityTimeoutMs = Math.max(
        200,
        options.connectivityTimeoutMs ?? DEFAULT_CONNECTIVITY_TIMEOUT_MS,
    );

    // Ensure SQLite database and media directories are initialized.
    getLocalDatabase(env);

    const staleBeforeIso = new Date(now.getTime() - staleSendingTimeoutMs).toISOString();
    const recoveredStaleSending = recoverStaleSendingEmailOutboxJobs(staleBeforeIso, nowIso, env);

    const dueCount = countDueEmailOutboxJobs({ nowIso, force }, env);
    if (dueCount === 0) {
        return {
            ranAt: nowIso,
            recoveredStaleSending,
            attempted: 0,
            sent: 0,
            failed: 0,
            deletedAttachmentFiles: 0,
            remainingDue: 0,
            skippedReason: "empty",
            connectivityError: null,
            abortedOnConnectivityDrop: false,
            failures: [],
            summary: getEmailOutboxSummary(env),
        };
    }

    const smtpConfig = options.smtpConfig ?? resolveSmtpConfig(env);
    if (!smtpConfig) {
        return {
            ranAt: nowIso,
            recoveredStaleSending,
            attempted: 0,
            sent: 0,
            failed: 0,
            deletedAttachmentFiles: 0,
            remainingDue: dueCount,
            skippedReason: "smtp_not_configured",
            connectivityError: null,
            abortedOnConnectivityDrop: false,
            failures: [],
            summary: getEmailOutboxSummary(env),
        };
    }

    if (!options.skipConnectivityCheck) {
        const probe = options.connectivityProbe ?? checkSmtpConnectivity;
        const connectivity = await probe(smtpConfig, connectivityTimeoutMs);

        if (!connectivity.reachable) {
            return {
                ranAt: nowIso,
                recoveredStaleSending,
                attempted: 0,
                sent: 0,
                failed: 0,
                deletedAttachmentFiles: 0,
                remainingDue: dueCount,
                skippedReason: "offline",
                connectivityError: connectivity.reason,
                abortedOnConnectivityDrop: false,
                failures: [],
                summary: getEmailOutboxSummary(env),
            };
        }
    }

    const sendMail = options.sendMail ?? sendDirectMediaAttachmentsEmail;
    let attempted = 0;
    let sent = 0;
    let failed = 0;
    let deletedAttachmentFiles = 0;
    let abortedOnConnectivityDrop = false;
    const failures: FlushFailureRecord[] = [];
    const seenJobIds = new Set<string>();

    try {
        for (let index = 0; index < maxJobs; index += 1) {
            const claimed = claimDueEmailOutboxJobs(
                {
                    nowIso: options.now ? options.now.toISOString() : new Date().toISOString(),
                    limit: 1,
                    force,
                    excludeIds: Array.from(seenJobIds),
                },
                env,
            );

            const job = claimed[0];
            if (!job) {
                break;
            }

            seenJobIds.add(job.id);
            attempted += 1;

            const outcome = await deliverClaimedOutboxJob(job, smtpConfig, sendMail, env, options.now);

            if (outcome.ok) {
                sent += 1;
                deletedAttachmentFiles += outcome.deletedAttachmentFiles;
            } else {
                failed += 1;
                failures.push({
                    jobId: job.id,
                    error: outcome.errorMessage,
                    attemptCount: job.attempt_count,
                });

                if (isConnectivityError(outcome.error)) {
                    abortedOnConnectivityDrop = true;
                    break;
                }
            }
        }
    } finally {
        // Close pooled SMTP sockets once the batch finishes so idle connections
        // are never left dangling across Wi-Fi switches, sleep, or app shutdown.
        if (attempted > 0 && !options.sendMail) {
            resetEmailTransport();
        }
    }

    const remainingDue = countDueEmailOutboxJobs(
        {
            nowIso: options.now ? options.now.toISOString() : new Date().toISOString(),
            force: false,
        },
        env,
    );

    return {
        ranAt: nowIso,
        recoveredStaleSending,
        attempted,
        sent,
        failed,
        deletedAttachmentFiles,
        remainingDue,
        skippedReason: null,
        connectivityError: null,
        abortedOnConnectivityDrop,
        failures,
        summary: getEmailOutboxSummary(env),
    };
}

export async function flushEmailOutbox(
    options: FlushEmailOutboxOptions = {},
): Promise<EmailOutboxFlushResult> {
    const env = options.env ?? process.env;
    const dbKey = getLocalDatabasePath(env);
    const inFlightMap = getInFlightMap();
    const pendingReflushSet = getPendingReflushSet();
    const existing = inFlightMap.get(dbKey);

    if (existing) {
        if (options.force) {
            await existing.catch(() => {});
            return flushEmailOutbox(options);
        }

        pendingReflushSet.add(dbKey);
        return existing;
    }

    const runPromise = executeEmailOutboxFlush(options).finally(() => {
        inFlightMap.delete(dbKey);

        if (pendingReflushSet.has(dbKey)) {
            pendingReflushSet.delete(dbKey);
            // Only kick off an automatic follow-up flush when using default runtime options (no custom mocks).
            if (!options.sendMail && !options.connectivityProbe) {
                void flushEmailOutbox({ env }).catch(() => {});
            }
        }
    });

    inFlightMap.set(dbKey, runPromise);
    return runPromise;
}

export type EmailOutboxStatusSnapshot = {
    summary: EmailOutboxSummary;
    smtp: SmtpConfigSummary;
    flusherRunning: boolean;
    lastFlushResult: EmailOutboxFlushResult | null;
};

export function getEmailOutboxStatusSnapshot(
    env: LocalEnv = process.env,
): EmailOutboxStatusSnapshot {
    return {
        summary: getEmailOutboxSummary(env),
        smtp: getSmtpConfigSummary(env),
        flusherRunning: isEmailOutboxFlusherSchedulerRunning()
            || env.SNAPPYSTRIP_ELECTRON_MANAGED_SCHEDULERS === "1",
        lastFlushResult: globalForOutbox.__snappystripOutboxFlusherScheduler?.lastResult ?? null,
    };
}

function resolveFlushIntervalMs(
    overrideMs?: number,
    env: LocalEnv = process.env,
): number {
    if (overrideMs !== undefined && Number.isFinite(overrideMs) && overrideMs > 0) {
        return overrideMs;
    }

    const fromEnv = Number(env.SNAPPYSTRIP_OUTBOX_FLUSH_INTERVAL_MS);
    if (Number.isFinite(fromEnv) && fromEnv >= 1_000) {
        return fromEnv;
    }

    return DEFAULT_OUTBOX_FLUSH_INTERVAL_MS;
}

export function startEmailOutboxFlusherScheduler(options: {
    intervalMs?: number;
    runImmediately?: boolean;
    env?: LocalEnv;
} = {}): OutboxFlusherSchedulerState {
    if (globalForOutbox.__snappystripOutboxFlusherScheduler) {
        return globalForOutbox.__snappystripOutboxFlusherScheduler;
    }

    const env = options.env ?? process.env;
    const intervalMs = resolveFlushIntervalMs(options.intervalMs, env);
    const runImmediately = options.runImmediately ?? true;

    // Ensure SQLite database is ready and recover any jobs left in "sending" before a crash/restart.
    getLocalDatabase(env);
    recoverStaleSendingEmailOutboxJobs(null, new Date().toISOString(), env);

    const state: OutboxFlusherSchedulerState = {
        timer: undefined as unknown as ReturnType<typeof setInterval>,
        intervalMs,
        startupPromise: Promise.resolve(null),
        lastResult: null,
    };

    const safeRun = async (): Promise<EmailOutboxFlushResult | null> => {
        try {
            const result = await flushEmailOutbox({ env });
            state.lastResult = result;
            return result;
        } catch (error) {
            console.error("[snappystrip:email-outbox] Periodic flush failed:", error);
            return null;
        }
    };

    state.startupPromise = runImmediately ? safeRun() : Promise.resolve(null);
    state.timer = setInterval(() => {
        void safeRun();
    }, intervalMs);

    if (typeof state.timer.unref === "function") {
        state.timer.unref();
    }

    globalForOutbox.__snappystripOutboxFlusherScheduler = state;
    return state;
}

export function stopEmailOutboxFlusherScheduler(): void {
    const existing = globalForOutbox.__snappystripOutboxFlusherScheduler;

    if (!existing) return;

    clearInterval(existing.timer);
    delete globalForOutbox.__snappystripOutboxFlusherScheduler;
}

export function isEmailOutboxFlusherSchedulerRunning(): boolean {
    return Boolean(globalForOutbox.__snappystripOutboxFlusherScheduler);
}
