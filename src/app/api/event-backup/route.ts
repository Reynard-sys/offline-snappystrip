import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { MAX_VIDEO_BYTES } from "@/lib/backend/constants";
import { getCreatorSession } from "@/lib/backend/creator-session";
import { jsonError } from "@/lib/backend/http";
import { enforceLocalSecurityRateLimits, getClientIp } from "@/lib/backend/rate-limit";
import {
    checkEventBackupDuplicateByDedupeKey,
    type EventBackupRecord,
    getEventBackupStatusSnapshot,
    getMaxMediaBytes,
    getMediaAssetById,
    isAllowedMediaMimeType,
    isArchivableMediaType,
    isEventBackupEnabled,
    LocalStoragePathError,
    normalizeEventBackupDedupeKey,
    normalizeMimeType,
    scheduleEventBackupForBuffer,
    scheduleEventBackupForMediaAsset,
    setEventBackupSettings,
} from "@/lib/local";

export const runtime = "nodejs";

const updateSettingsSchema = z
    .object({
        enabled: z.boolean().optional(),
        destinationDir: z.string().nullable().optional(),
    })
    .refine((value) => value.enabled !== undefined || value.destinationDir !== undefined, {
        message: "At least one setting field (enabled or destinationDir) must be provided.",
    });

const triggerAssetBackupSchema = z.object({
    assetId: z.string().uuid(),
    dedupeKey: z.string().trim().min(1).max(200).optional(),
});

function timingSafeMatches(provided: string | null, expected: string): boolean {
    if (!provided) return false;
    const providedBuf = Buffer.from(provided);
    const expectedBuf = Buffer.from(expected);

    if (providedBuf.length !== expectedBuf.length) {
        return false;
    }

    return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

function extractHostname(hostHeader: string | null): string {
    if (!hostHeader) return "";
    const trimmed = hostHeader.trim().toLowerCase();

    if (trimmed.startsWith("[")) {
        const closingIndex = trimmed.indexOf("]");
        return closingIndex > 1 ? trimmed.slice(1, closingIndex) : "";
    }

    return trimmed.split(":")[0] ?? "";
}

function isLoopbackHost(hostHeader: string | null): boolean {
    const hostname = extractHostname(hostHeader);
    return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
}

function isLoopbackIp(ipHeader: string | null): boolean {
    if (!ipHeader) return true;
    const firstIp = ipHeader.split(",")[0]?.trim().toLowerCase() ?? "";
    return (
        firstIp === "127.0.0.1"
        || firstIp === "::1"
        || firstIp === "::ffff:127.0.0.1"
    );
}

function isLoopbackRequest(request: NextRequest): boolean {
    const forwardedFor = request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip");
    return isLoopbackHost(request.headers.get("host")) && isLoopbackIp(forwardedFor);
}

function isAdminAuthorized(request: NextRequest): boolean {
    const secret = process.env.EVENT_BACKUP_ADMIN_SECRET?.trim()
        || process.env.OUTBOX_ADMIN_SECRET?.trim()
        || process.env.CRON_SECRET?.trim();

    if (secret && timingSafeMatches(request.headers.get("authorization"), `Bearer ${secret}`)) {
        return true;
    }

    return !secret && isLoopbackRequest(request);
}

function serializeBackupRecord(record: EventBackupRecord) {
    return {
        id: record.id,
        assetId: record.asset_id,
        mediaType: record.media_type,
        mimeType: record.mime_type,
        eventDate: record.event_date,
        filename: record.filename,
        backupPath: record.backup_path,
        sizeBytes: record.size_bytes,
        createdAt: record.created_at,
    };
}

function buildStatusResponse() {
    const snapshot = getEventBackupStatusSnapshot();

    return NextResponse.json(
        {
            ...snapshot,
            recent: snapshot.recent.map(serializeBackupRecord),
        },
        {
            headers: {
                "Cache-Control": "no-store",
            },
        },
    );
}

function getFormString(formData: FormData, key: string): string {
    const value = formData.get(key);
    return typeof value === "string" ? value : "";
}

export async function GET(request: NextRequest) {
    try {
        if (!isAdminAuthorized(request)) {
            return jsonError("Unauthorized.", 401);
        }

        return buildStatusResponse();
    } catch (error) {
        return jsonError(
            "Could not read event backup status.",
            500,
            error instanceof Error ? error.message : undefined,
        );
    }
}

export async function PATCH(request: NextRequest) {
    try {
        if (!isAdminAuthorized(request)) {
            return jsonError("Unauthorized.", 401);
        }

        let body: unknown;
        try {
            body = await request.json();
        } catch {
            return jsonError("Invalid JSON body.", 400);
        }

        const parsed = updateSettingsSchema.safeParse(body);
        if (!parsed.success) {
            return jsonError("Invalid event backup settings.", 400, parsed.error.flatten());
        }

        setEventBackupSettings(parsed.data);
        return buildStatusResponse();
    } catch (error) {
        if (error instanceof LocalStoragePathError) {
            return jsonError(error.message, 400);
        }

        return jsonError(
            "Could not update event backup settings.",
            500,
            error instanceof Error ? error.message : undefined,
        );
    }
}

export async function POST(request: NextRequest) {
    try {
        const loopback = isLoopbackRequest(request);
        const creatorSession = getCreatorSession(request);

        if (!loopback && !creatorSession) {
            return jsonError("Unauthorized.", 401);
        }

        const rateLimit = enforceLocalSecurityRateLimits([
            { dimension: "ip", value: getClientIp(request), limit: 120, windowSeconds: 60 },
        ]);

        if (rateLimit.limited) {
            return jsonError("Too many event backup requests.", 429);
        }

        if (!isEventBackupEnabled()) {
            return NextResponse.json(
                {
                    ok: true,
                    status: "disabled",
                },
                {
                    status: 200,
                    headers: {
                        "Cache-Control": "no-store",
                    },
                },
            );
        }

        const headerDedupeKey = normalizeEventBackupDedupeKey(
            request.headers.get("x-backup-dedupe-key"),
        );
        const rawHeaderMediaType = request.headers.get("x-backup-media-type")?.trim() ?? "";
        const headerMediaType = isArchivableMediaType(rawHeaderMediaType)
            ? rawHeaderMediaType
            : undefined;

        if (headerDedupeKey) {
            const existing = await checkEventBackupDuplicateByDedupeKey({
                dedupeKey: headerDedupeKey,
                mediaType: headerMediaType,
            });

            if (existing) {
                return NextResponse.json(
                    {
                        ok: true,
                        status: "duplicate",
                        eventDate: existing.event_date,
                        filename: existing.filename,
                    },
                    {
                        status: 200,
                        headers: {
                            "Cache-Control": "no-store",
                        },
                    },
                );
            }
        }

        const contentType = request.headers.get("content-type") ?? "";

        if (contentType.includes("multipart/form-data")) {
            const contentLengthHeader = request.headers.get("content-length");
            if (contentLengthHeader !== null) {
                const trimmedLength = contentLengthHeader.trim();
                if (/^\d+$/.test(trimmedLength)) {
                    const declaredBytes = Number(trimmedLength);
                    if (declaredBytes > MAX_VIDEO_BYTES + 1024 * 1024) {
                        return jsonError("Backup file is too large.", 413);
                    }
                }
            }

            let formData: FormData;

            try {
                formData = await request.formData();
            } catch {
                return jsonError("Invalid multipart form data.", 400);
            }

            const file = formData.get("file");
            if (!(file instanceof File)) {
                return jsonError("Backup file is missing.", 400);
            }

            const rawMediaType = getFormString(formData, "mediaType");
            if (!isArchivableMediaType(rawMediaType)) {
                return jsonError("Unsupported backup media type.", 400);
            }

            const fileMimeType = normalizeMimeType(file.type);
            const formMimeType = normalizeMimeType(getFormString(formData, "mimeType"));
            const resolvedMimeType = fileMimeType && fileMimeType !== "application/octet-stream"
                ? fileMimeType
                : formMimeType || fileMimeType;

            if (!isAllowedMediaMimeType(rawMediaType, resolvedMimeType)) {
                return jsonError("Unsupported backup file type.", 400);
            }

            if (file.size <= 0) {
                return jsonError("Backup file is empty.", 400);
            }

            const maxBytes = getMaxMediaBytes(rawMediaType);
            if (file.size > maxBytes) {
                return jsonError("Backup file is too large.", 413);
            }

            const formDedupeKey = normalizeEventBackupDedupeKey(
                getFormString(formData, "dedupeKey") || headerDedupeKey,
            );

            if (formDedupeKey && formDedupeKey !== headerDedupeKey) {
                const existing = await checkEventBackupDuplicateByDedupeKey({
                    dedupeKey: formDedupeKey,
                    mediaType: rawMediaType,
                });

                if (existing) {
                    return NextResponse.json(
                        {
                            ok: true,
                            status: "duplicate",
                            eventDate: existing.event_date,
                            filename: existing.filename,
                        },
                        {
                            status: 200,
                            headers: {
                                "Cache-Control": "no-store",
                            },
                        },
                    );
                }
            }

            const data = Buffer.from(await file.arrayBuffer());

            scheduleEventBackupForBuffer({
                data,
                mediaType: rawMediaType,
                mimeType: resolvedMimeType,
                dedupeKey: formDedupeKey,
            });

            return NextResponse.json(
                {
                    ok: true,
                    status: "queued",
                },
                {
                    status: 202,
                    headers: {
                        "Cache-Control": "no-store",
                    },
                },
            );
        }

        let body: unknown;
        try {
            body = await request.json();
        } catch {
            return jsonError("Invalid JSON body.", 400);
        }

        const parsed = triggerAssetBackupSchema.safeParse(body);
        if (!parsed.success) {
            return jsonError("Invalid event backup request.", 400, parsed.error.flatten());
        }

        const asset = getMediaAssetById(parsed.data.assetId);

        if (!asset || asset.deleted_at) {
            return jsonError("Media asset is not available.", 404);
        }

        if (!isArchivableMediaType(asset.media_type)) {
            return jsonError("Only final images and videos can be archived.", 400);
        }

        if (
            !loopback
            && (asset.owner_id !== null || asset.creator_session_hash !== creatorSession?.sessionHash)
        ) {
            return jsonError("Unauthorized.", 403);
        }

        const dedupeKey = normalizeEventBackupDedupeKey(parsed.data.dedupeKey ?? headerDedupeKey);

        scheduleEventBackupForMediaAsset(asset, { dedupeKey });

        return NextResponse.json(
            {
                ok: true,
                status: "queued",
            },
            {
                status: 202,
                headers: {
                    "Cache-Control": "no-store",
                },
            },
        );
    } catch (error) {
        return jsonError(
            "Could not schedule event backup.",
            500,
            error instanceof Error ? error.message : undefined,
        );
    }
}
