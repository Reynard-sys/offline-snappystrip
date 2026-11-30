import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { jsonError } from "@/lib/backend/http";
import { runExpiredCleanup } from "@/lib/local/cleanup";

export const runtime = "nodejs";

function getErrorMessage(error: unknown) {
    return error instanceof Error ? error.message : "Unknown cleanup error.";
}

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
    const secret = process.env.CRON_SECRET?.trim() || process.env.CLEANUP_CRON_SECRET?.trim();

    if (secret && timingSafeMatches(request.headers.get("authorization"), `Bearer ${secret}`)) {
        return true;
    }

    // In local offline mode without an explicit secret, allow local loopback calls only.
    const forwardedFor = request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip");
    return !secret && isLoopbackHost(request.headers.get("host")) && isLoopbackIp(forwardedFor);
}

async function runCleanup(request: NextRequest) {
    try {
        if (!isAuthorized(request)) {
            return jsonError("Unauthorized.", 401);
        }

        const result = await runExpiredCleanup();
        const responseBody = {
            ...result,
            deletedObjects: result.deletedFiles,
            deletedEmailJobs: result.deletedEmailOutboxJobs,
        };

        if (result.failedAssetDeletes.length > 0) {
            return NextResponse.json(responseBody, { status: 207 });
        }

        return NextResponse.json(responseBody);
    } catch (error) {
        return jsonError("Could not run cleanup.", 500, getErrorMessage(error));
    }
}

export async function POST(request: NextRequest) {
    return runCleanup(request);
}

export async function GET(request: NextRequest) {
    return runCleanup(request);
}
