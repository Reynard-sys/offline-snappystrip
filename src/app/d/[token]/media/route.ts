import { NextRequest, NextResponse } from "next/server";
import { resolveDownloadToken } from "@/lib/backend/download-link";
import { createLocalMediaResponse } from "@/lib/local";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type DownloadMediaRouteContext = {
    params: Promise<{
        token: string;
    }>;
};

async function handleMediaRequest(
    request: NextRequest,
    context: DownloadMediaRouteContext,
    method: "GET" | "HEAD",
) {
    const { token } = await context.params;

    try {
        const resolved = await resolveDownloadToken(token);

        if (!resolved) {
            return new NextResponse(null, {
                status: 404,
                headers: {
                    "Cache-Control": "no-store",
                },
            });
        }

        const { asset, fileStat } = resolved;

        return await createLocalMediaResponse({
            request,
            bucket: asset.bucket,
            objectKey: asset.object_key,
            mimeType: asset.mime_type,
            fileStat,
            disposition: "inline",
            method,
        });
    } catch {
        return new NextResponse(null, {
            status: 404,
            headers: {
                "Cache-Control": "no-store",
            },
        });
    }
}

export async function GET(request: NextRequest, context: DownloadMediaRouteContext) {
    return handleMediaRequest(request, context, "GET");
}

export async function HEAD(request: NextRequest, context: DownloadMediaRouteContext) {
    return handleMediaRequest(request, context, "HEAD");
}
