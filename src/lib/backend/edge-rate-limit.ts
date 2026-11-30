import { checkRateLimit } from "@vercel/firewall";
import type { NextRequest } from "next/server";
import { getClientIp } from "@/lib/backend/rate-limit";

export async function isUploadEdgeRateLimited(request: NextRequest) {
    if (!process.env.VERCEL) return false;

    const { rateLimited } = await checkRateLimit("media-upload", {
        request,
        rateLimitKey: getClientIp(request),
    });

    return rateLimited;
}
