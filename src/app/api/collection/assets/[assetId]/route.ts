import { NextRequest } from "next/server";
import { jsonError } from "@/lib/backend/http";
import {
    createLocalMediaResponse,
    resolveLocalCollectionAsset,
} from "@/lib/local";
import { getCurrentUser } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type CollectionAssetContext = {
    params: Promise<{
        assetId: string;
    }>;
};

async function handleCollectionAssetRequest(
    request: NextRequest,
    context: CollectionAssetContext,
    method: "GET" | "HEAD",
) {
    const { user } = await getCurrentUser();

    if (!user) {
        return jsonError("Login is required to load collection assets.", 401);
    }

    const { assetId } = await context.params;

    if (!assetId?.trim()) {
        return jsonError("Collection asset id is required.", 400);
    }

    try {
        const resolved = await resolveLocalCollectionAsset({
            assetId,
            ownerId: user.id,
        });

        if (!resolved) {
            return jsonError("Collection asset was not found.", 404);
        }

        const { asset, fileStat } = resolved;

        return await createLocalMediaResponse({
            request,
            bucket: asset.bucket,
            objectKey: asset.object_key,
            mimeType: asset.mime_type || "image/png",
            fileStat,
            disposition: "inline",
            method,
        });
    } catch (assetError) {
        return jsonError(
            "Could not read collection asset.",
            500,
            assetError instanceof Error ? assetError.message : undefined,
        );
    }
}

export async function GET(request: NextRequest, context: CollectionAssetContext) {
    return handleCollectionAssetRequest(request, context, "GET");
}

export async function HEAD(request: NextRequest, context: CollectionAssetContext) {
    return handleCollectionAssetRequest(request, context, "HEAD");
}
