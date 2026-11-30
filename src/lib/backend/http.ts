import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";

export function jsonError(message: string, status = 400, details?: unknown) {
    const requestId = randomUUID();
    const isServerError = status >= 500;
    const safeDetails = status >= 400 && status < 500 && isSchemaValidationDetails(details)
        ? details
        : undefined;

    if (isServerError) {
        logInternalError("http_request_failed", details, {
            requestId,
            status,
            publicMessage: message,
        });
    }

    return NextResponse.json(
        {
            error: isServerError ? "The request could not be completed." : message,
            requestId,
            ...(safeDetails ? { details: safeDetails } : {}),
        },
        {
            status,
            headers: {
                "Cache-Control": "no-store",
                "X-Request-Id": requestId,
            },
        },
    );
}

export function logInternalError(
    event: string,
    error: unknown,
    context: Record<string, unknown> = {},
) {
    console.error(JSON.stringify({
        level: "error",
        event,
        ...redactSecrets(context) as Record<string, unknown>,
        error: redactSecrets(error instanceof Error
            ? { name: error.name, message: error.message, stack: error.stack }
            : error),
    }));
}

export function getRedactedErrorMessage(error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error.";
    const redacted = redactSecrets(message);

    return typeof redacted === "string" ? redacted : "Unknown error.";
}

export function getAppBaseUrl() {
    const configuredUrl = process.env.NEXT_PUBLIC_APP_URL;

    if (!configuredUrl) {
        throw new Error("Missing NEXT_PUBLIC_APP_URL.");
    }

    const applicationUrl = new URL(configuredUrl);

    if (!["http:", "https:"].includes(applicationUrl.protocol) || applicationUrl.username || applicationUrl.password) {
        throw new Error("Application URL must be an HTTP(S) origin without credentials.");
    }

    return applicationUrl.origin;
}

export function addHours(date: Date, hours: number) {
    return new Date(date.getTime() + hours * 60 * 60 * 1000);
}

export function isExpired(value: string | null | undefined, now = new Date()) {
    return Boolean(value && new Date(value).getTime() <= now.getTime());
}

export function minIsoDate(...values: Array<string | Date | null | undefined>) {
    const dates = values
        .filter(Boolean)
        .map((value) => value instanceof Date ? value : new Date(value as string));

    if (dates.length === 0) return null;

    return new Date(Math.min(...dates.map((date) => date.getTime()))).toISOString();
}

export function getSafeApplicationPath(
    value: string | null,
    applicationOrigin: string,
    fallback = "/",
) {
    if (
        !value
        || /[\u0000-\u001f\u007f\\]/.test(value)
        || /%(?:0[0-9a-f]|1[0-9a-f]|7f|2f|5c|25(?:2f|5c))/i.test(value)
    ) {
        return fallback;
    }

    try {
        const expectedUrl = new URL(applicationOrigin);

        if (
            !["http:", "https:"].includes(expectedUrl.protocol)
            || expectedUrl.username
            || expectedUrl.password
        ) {
            return fallback;
        }

        const expectedOrigin = expectedUrl.origin;
        const parsed = new URL(value, `${expectedOrigin}/`);

        if (
            !["http:", "https:"].includes(parsed.protocol)
            || parsed.origin !== expectedOrigin
            || parsed.username
            || parsed.password
        ) {
            return fallback;
        }

        return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    } catch {
        return fallback;
    }
}

function isSchemaValidationDetails(value: unknown) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return false;

    const details = value as Record<string, unknown>;

    return Array.isArray(details.formErrors)
        && Boolean(details.fieldErrors)
        && typeof details.fieldErrors === "object"
        && !Array.isArray(details.fieldErrors);
}

function redactSecrets(value: unknown, depth = 0): unknown {
    if (depth > 5) return "[TRUNCATED]";
    if (typeof value === "string") {
        return value
            .replace(/(authorization|cookie|token|secret|password|key)\s*[:=]\s*[^\s,;]+/gi, "$1=[REDACTED]")
            .replace(/([?&](?:x-amz-signature|x-amz-credential|access_token|api_key)=)[^&#\s]+/gi, "$1[REDACTED]")
            .slice(0, 2_000);
    }
    if (Array.isArray(value)) {
        return value.slice(0, 50).map((item) => redactSecrets(item, depth + 1));
    }
    if (value && typeof value === "object") {
        return Object.fromEntries(
            Object.entries(value as Record<string, unknown>)
                .slice(0, 50)
                .map(([key, item]) => [
                    key,
                    /(authorization|cookie|token|secret|password|key)/i.test(key)
                        ? "[REDACTED]"
                        : redactSecrets(item, depth + 1),
                ]),
        );
    }

    return value;
}
