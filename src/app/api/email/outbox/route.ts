import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { jsonError } from "@/lib/backend/http";
import {
    flushEmailOutbox,
    getEmailOutboxStatusSnapshot,
    listEmailOutboxJobs,
    type EmailOutboxRecord,
} from "@/lib/local";

export const runtime = "nodejs";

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

function isAuthorized(request: NextRequest): boolean {
    const secret = process.env.CRON_SECRET?.trim() || process.env.OUTBOX_ADMIN_SECRET?.trim();

    if (secret && timingSafeMatches(request.headers.get("authorization"), `Bearer ${secret}`)) {
        return true;
    }

    // In local offline mode without an explicit secret, allow local loopback calls only.
    const forwardedFor = request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip");
    return !secret && isLoopbackHost(request.headers.get("host")) && isLoopbackIp(forwardedFor);
}

function serializeOutboxJob(job: EmailOutboxRecord) {
    return {
        id: job.id,
        recipientEmail: job.recipient_email,
        subject: job.subject,
        deliveryMode: job.delivery_mode,
        status: job.status,
        attemptCount: job.attempt_count,
        lastAttemptAt: job.last_attempt_at,
        nextAttemptAt: job.next_attempt_at,
        errorMessage: job.error_message,
        hasImageAttachment: Boolean(job.image_attachment_key),
        hasVideoAttachment: Boolean(job.video_attachment_key),
        createdAt: job.created_at,
        updatedAt: job.updated_at,
        sentAt: job.sent_at,
    };
}

export async function GET(request: NextRequest) {
    try {
        if (!isAuthorized(request)) {
            return jsonError("Unauthorized.", 401);
        }

        const snapshot = getEmailOutboxStatusSnapshot();
        const jobs = listEmailOutboxJobs({ limit: 50 }).map(serializeOutboxJob);

        return NextResponse.json(
            {
                ...snapshot,
                jobs,
            },
            {
                headers: {
                    "Cache-Control": "no-store",
                },
            },
        );
    } catch (error) {
        return jsonError(
            "Could not read email outbox status.",
            500,
            error instanceof Error ? error.message : undefined,
        );
    }
}

export async function POST(request: NextRequest) {
    try {
        if (!isAuthorized(request)) {
            return jsonError("Unauthorized.", 401);
        }

        let force = true;
        let maxJobs: number | undefined;

        const contentType = request.headers.get("content-type") ?? "";
        if (contentType.includes("application/json")) {
            try {
                const body = await request.json() as Record<string, unknown>;
                if (typeof body.force === "boolean") {
                    force = body.force;
                }
                if (typeof body.maxJobs === "number" && Number.isInteger(body.maxJobs) && body.maxJobs > 0) {
                    maxJobs = Math.min(body.maxJobs, 500);
                }
            } catch {
                return jsonError("Invalid JSON body.", 400);
            }
        }

        const result = await flushEmailOutbox({ force, maxJobs });

        return NextResponse.json(result, {
            headers: {
                "Cache-Control": "no-store",
            },
        });
    } catch (error) {
        return jsonError(
            "Could not flush email outbox.",
            500,
            error instanceof Error ? error.message : undefined,
        );
    }
}
