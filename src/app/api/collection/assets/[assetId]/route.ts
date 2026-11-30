import { NextRequest, NextResponse } from "next/server";
import { jsonError } from "@/lib/backend/http";
import { getR2ObjectBuffer } from "@/lib/backend/r2";
import { getSupabaseAdmin } from "@/lib/backend/supabase-admin";
import { getCurrentUser } from "@/lib/supabase/server";

export const runtime = "nodejs";

type MediaAsset = {
    id: string;
    owner_id: string | null;
    bucket: string;
    object_key: string;
    media_type: string;
    mime_type: string;
    deleted_at: string | null;
};

export async function GET(
    _request: NextRequest,
    context: { params: Promise<{ assetId: string }> },
) {
    const { user } = await getCurrentUser();

    if (!user) {
        return jsonError("Login is required to load collection assets.", 401);
    }

    const { assetId } = await context.params;

    if (!assetId) {
        return jsonError("Collection asset id is required.");
    }

    const supabase = getSupabaseAdmin();
    const { data: asset, error } = await supabase
        .from("media_assets")
        .select("id, owner_id, bucket, object_key, media_type, mime_type, deleted_at")
        .eq("id", assetId)
        .eq("owner_id", user.id)
        .eq("media_type", "custom_design")
        .maybeSingle<MediaAsset>();

    if (error) {
        return jsonError("Could not load collection asset.", 500, error.message);
    }

    if (!asset || asset.deleted_at) {
        return jsonError("Collection asset was not found.", 404);
    }

    try {
        const body = await getR2ObjectBuffer({
            bucket: asset.bucket,
            objectKey: asset.object_key,
        });

        return new NextResponse(body, {
            headers: {
                "Content-Type": asset.mime_type || "image/png",
                "Content-Length": String(body.byteLength),
                "Cache-Control": "private, max-age=300",
            },
        });
    } catch (assetError) {
        return jsonError(
            "Could not read collection asset.",
            500,
            assetError instanceof Error ? assetError.message : undefined,
        );
    }
}
