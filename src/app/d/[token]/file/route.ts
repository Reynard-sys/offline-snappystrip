import { NextRequest, NextResponse } from "next/server";
import { consumeDownloadToken, getDownloadFilename, resolveDownloadToken } from "@/lib/backend/download-link";
import { enforceSecurityRateLimits, getClientIp } from "@/lib/backend/rate-limit";
import { createPresignedDownloadUrl } from "@/lib/backend/r2";

export const runtime = "nodejs";

type DownloadFileRouteContext = {
    params: Promise<{
        token: string;
    }>;
};

function getExpiredUrl(request: NextRequest, token: string) {
    return new URL(`/d/${encodeURIComponent(token || "missing")}/expired`, request.url);
}

export async function GET(request: NextRequest, context: DownloadFileRouteContext) {
    const { token } = await context.params;

    try {
        const resolved = await resolveDownloadToken(token);

        if (!resolved) {
            return NextResponse.redirect(getExpiredUrl(request, token));
        }

        const { supabase, link, asset } = resolved;
        if (link.purpose !== "qr") {
            const rateLimit = await enforceSecurityRateLimits(supabase, [
                { dimension: "ip", value: getClientIp(request), limit: 60, windowSeconds: 60 * 60 },
                { dimension: "download_session", value: link.signed_session_hash, limit: link.max_uses ?? 2, windowSeconds: 60 * 60 },
                { dimension: "recipient", value: link.recipient_email_hash, limit: 4, windowSeconds: 60 * 60 },
            ]);

            if (rateLimit.limited || !await consumeDownloadToken(token)) {
                return NextResponse.redirect(getExpiredUrl(request, token));
            }
        }

        const signedUrl = await createPresignedDownloadUrl({
            bucket: asset.bucket,
            objectKey: asset.object_key,
            contentType: asset.mime_type,
            filename: getDownloadFilename(asset),
        });

        return NextResponse.redirect(signedUrl);
    } catch {
        return NextResponse.redirect(getExpiredUrl(request, token));
    }
}
