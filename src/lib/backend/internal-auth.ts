import crypto from "node:crypto";
import type { NextRequest } from "next/server";

export const INTERNAL_AUTH_HEADER = "x-snappystrip-internal-token";

export function timingSafeMatches(provided: string | null, expected: string): boolean {
    if (!provided || !expected) return false;
    const providedBuf = Buffer.from(provided);
    const expectedBuf = Buffer.from(expected);

    if (providedBuf.length !== expectedBuf.length) {
        return false;
    }

    return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

export function extractHostname(hostHeader: string | null): string {
    if (!hostHeader) return "";
    const trimmed = hostHeader.trim().toLowerCase();

    if (trimmed.startsWith("[")) {
        const closingIndex = trimmed.indexOf("]");
        return closingIndex > 1 ? trimmed.slice(1, closingIndex) : "";
    }

    return trimmed.split(":")[0] ?? "";
}

export function isLoopbackHost(hostHeader: string | null): boolean {
    const hostname = extractHostname(hostHeader);
    return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
}

export function isLoopbackIp(ipHeader: string | null): boolean {
    if (!ipHeader) return true;
    const firstIp = ipHeader.split(",")[0]?.trim().toLowerCase() ?? "";
    return (
        firstIp === "127.0.0.1"
        || firstIp === "::1"
        || firstIp === "::ffff:127.0.0.1"
    );
}

export function isLoopbackRequest(request: Pick<NextRequest, "headers">): boolean {
    const forwardedFor = request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip");
    return isLoopbackHost(request.headers.get("host")) && isLoopbackIp(forwardedFor);
}

export function hasValidInternalElectronToken(
    request: Pick<NextRequest, "headers">,
    env: Record<string, string | undefined> = process.env,
): boolean {
    const expected = env.SNAPPYSTRIP_INTERNAL_AUTH_TOKEN?.trim();
    if (!expected) return false;

    return timingSafeMatches(request.headers.get(INTERNAL_AUTH_HEADER), expected);
}

export function isLocalAdminRequestAuthorized(
    request: Pick<NextRequest, "headers">,
    secretEnvKeys: readonly string[],
    env: Record<string, string | undefined> = process.env,
): boolean {
    if (hasValidInternalElectronToken(request, env)) {
        return true;
    }

    let configuredSecret = "";
    for (const key of secretEnvKeys) {
        const value = env[key]?.trim();
        if (value) {
            configuredSecret = value;
            break;
        }
    }

    if (
        configuredSecret
        && timingSafeMatches(request.headers.get("authorization"), `Bearer ${configuredSecret}`)
    ) {
        return true;
    }

    return !configuredSecret && isLoopbackRequest(request);
}
