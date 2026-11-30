import { NextRequest, NextResponse } from "next/server";
import {
    consumeDownloadToken,
    getDownloadFilename,
    resolveDownloadToken,
} from "@/lib/backend/download-link";
import { enforceLocalSecurityRateLimits, getClientIp } from "@/lib/backend/rate-limit";
import { createLocalMediaResponse } from "@/lib/local";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type DownloadFileRouteContext = {
    params: Promise<{
        token: string;
    }>;
};

function createExpiredRedirect(token: string) {
    return new NextResponse(null, {
        status: 307,
        headers: {
            Location: `/d/${encodeURIComponent(token || "missing")}/expired`,
            "Cache-Control": "no-store",
        },
    });
}

async function handleDownloadFileRequest(
    request: NextRequest,
    context: DownloadFileRouteContext,
    method: "GET" | "HEAD",
) {
    // Next.js <Link> soft-navigation sends an RSC fetch probe before falling back to a full
    // browser navigation. Return an empty non-RSC response so we neither stream megabytes into
    // client JS memory nor consume single-use download limits before the real attachment download.
    if (request.headers.get("rsc") === "1" || request.headers.get("next-router-prefetch") !== null) {
        return new NextResponse(null, {
            status: 204,
            headers: {
                "Cache-Control": "no-store",
                "Vary": "RSC, Next-Router-Prefetch",
            },
        });
    }

    const { token } = await context.params;

    try {
        const resolved = await resolveDownloadToken(token);

        if (!resolved) {
            return createExpiredRedirect(token);
        }

        const { link, asset, fileStat } = resolved;

        if (method === "GET" && link.purpose !== "qr") {
            const rateLimit = enforceLocalSecurityRateLimits([
                { dimension: "ip", value: getClientIp(request), limit: 60, windowSeconds: 60 * 60 },
                { dimension: "download_session", value: link.signed_session_hash, limit: link.max_uses ?? 2, windowSeconds: 60 * 60 },
                { dimension: "recipient", value: link.recipient_email_hash, limit: 4, windowSeconds: 60 * 60 },
            ]);

            if (rateLimit.limited || !await consumeDownloadToken(token)) {
                return createExpiredRedirect(token);
            }
        }

        return await createLocalMediaResponse({
            request,
            bucket: asset.bucket,
            objectKey: asset.object_key,
            mimeType: asset.mime_type,
            fileStat,
            disposition: "attachment",
            filename: getDownloadFilename(asset),
            method,
        });
    } catch {
        return createExpiredRedirect(token);
    }
}

export async function GET(request: NextRequest, context: DownloadFileRouteContext) {
    return handleDownloadFileRequest(request, context, "GET");
}

export async function HEAD(request: NextRequest, context: DownloadFileRouteContext) {
    return handleDownloadFileRequest(request, context, "HEAD");
}
