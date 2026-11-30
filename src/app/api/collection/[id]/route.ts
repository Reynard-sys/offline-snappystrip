import { NextRequest, NextResponse } from "next/server";
import { encryptJsonValue } from "@/lib/backend/encryption";
import { isExpired, jsonError } from "@/lib/backend/http";
import { deleteR2Object } from "@/lib/backend/r2";
import { renameStripSchema, saveStripSchema } from "@/lib/backend/schemas";
import { getSupabaseAdmin } from "@/lib/backend/supabase-admin";
import { containsUnsafeClientUrl } from "@/lib/backend/strip-config";
import { getCurrentUser } from "@/lib/supabase/server";

export const runtime = "nodejs";

type CollectionItemContext = {
    params: Promise<{
        id: string;
    }>;
};

type SavedStripRow = {
    id: string;
    custom_design_asset_id: string | null;
};

type MediaAsset = {
    id: string;
    bucket: string;
    object_key: string;
};

type CustomDesignAsset = {
    id: string;
    owner_id: string | null;
    media_type: "final_image" | "video" | "custom_design";
    expires_at: string | null;
    deleted_at: string | null;
};

export async function PATCH(request: NextRequest, context: CollectionItemContext) {
    const { user } = await getCurrentUser();

    if (!user) {
        return jsonError("Login is required.", 401);
    }

    const { id } = await context.params;
    let body: unknown;

    try {
        body = await request.json();
    } catch {
        return jsonError("Invalid JSON body.");
    }

    const parsed = renameStripSchema.safeParse(body);

    if (!parsed.success) {
        return jsonError("Invalid rename request.", 400, parsed.error.flatten());
    }

    const { error } = await getSupabaseAdmin()
        .from("saved_strips")
        .update({
            name: parsed.data.name,
            updated_at: new Date().toISOString(),
        })
        .eq("id", id)
        .eq("owner_id", user.id);

    if (error) {
        return jsonError("Could not rename strip.", 500, error.message);
    }

    return NextResponse.json({ ok: true });
}

export async function PUT(request: NextRequest, context: CollectionItemContext) {
    const { user } = await getCurrentUser();

    if (!user) {
        return jsonError("Login is required.", 401);
    }

    const { id } = await context.params;
    let body: unknown;

    try {
        body = await request.json();
    } catch {
        return jsonError("Invalid JSON body.");
    }

    const parsed = saveStripSchema.safeParse(body);

    if (!parsed.success) {
        return jsonError("Invalid saved strip request.", 400, parsed.error.flatten());
    }

    const {
        selectedMode,
        editorMode,
        finalStripConfig,
        customDesignAssetId,
    } = parsed.data;

    if (containsUnsafeClientUrl(finalStripConfig)) {
        return jsonError("Saved strip config cannot contain local, signed, or public URLs.");
    }

    const supabase = getSupabaseAdmin();
    const { data: existingStrip, error: existingStripError } = await supabase
        .from("saved_strips")
        .select("id, custom_design_asset_id")
        .eq("id", id)
        .eq("owner_id", user.id)
        .maybeSingle<SavedStripRow>();

    if (existingStripError) {
        return jsonError("Could not load saved strip.", 500, existingStripError.message);
    }

    if (!existingStrip) {
        return jsonError("Saved strip was not found.", 404);
    }

    let savedFinalStripConfig: unknown;

    try {
        savedFinalStripConfig = encryptJsonValue(finalStripConfig);
    } catch (error) {
        return jsonError(
            "Saved strip privacy backend is not configured.",
            500,
            error instanceof Error ? error.message : undefined,
        );
    }

    if (customDesignAssetId) {
        const { data: asset, error: assetError } = await supabase
            .from("media_assets")
            .select("id, owner_id, media_type, expires_at, deleted_at")
            .eq("id", customDesignAssetId)
            .maybeSingle<CustomDesignAsset>();

        if (
            assetError
            || !asset
            || asset.owner_id !== user.id
            || asset.media_type !== "custom_design"
            || isExpired(asset.expires_at)
            || asset.deleted_at
        ) {
            return jsonError("Custom design asset is not available for this account.", 400);
        }

        const { error: persistAssetError } = await supabase
            .from("media_assets")
            .update({ expires_at: null })
            .eq("id", customDesignAssetId)
            .eq("owner_id", user.id);

        if (persistAssetError) {
            return jsonError("Could not persist custom design asset.", 500, persistAssetError.message);
        }
    }

    const { data: updatedStrip, error: updateError } = await supabase
        .from("saved_strips")
        .update({
            editor_mode: editorMode,
            selected_mode: selectedMode,
            final_strip_config: savedFinalStripConfig,
            custom_design_asset_id: customDesignAssetId ?? null,
            updated_at: new Date().toISOString(),
        })
        .eq("id", id)
        .eq("owner_id", user.id)
        .select("id")
        .maybeSingle<{ id: string }>();

    if (updateError) {
        return jsonError("Could not update saved strip.", 500, updateError.message);
    }

    if (!updatedStrip) {
        return jsonError("Saved strip was not found.", 404);
    }

    if (existingStrip.custom_design_asset_id && customDesignAssetId !== existingStrip.custom_design_asset_id) {
        const { count } = await supabase
            .from("saved_strips")
            .select("id", { count: "exact", head: true })
            .eq("custom_design_asset_id", existingStrip.custom_design_asset_id);

        if ((count ?? 0) === 0) {
            const { data: oldAsset } = await supabase
                .from("media_assets")
                .select("id, bucket, object_key")
                .eq("id", existingStrip.custom_design_asset_id)
                .eq("owner_id", user.id)
                .maybeSingle<MediaAsset>();

            if (oldAsset) {
                try {
                    await deleteR2Object({
                        bucket: oldAsset.bucket,
                        objectKey: oldAsset.object_key,
                    });
                } catch {
                    // Ignore R2 deletion errors during cleanup so the endpoint still succeeds
                }

                await supabase
                    .from("media_assets")
                    .update({ deleted_at: new Date().toISOString() })
                    .eq("id", oldAsset.id);
            }
        }
    }

    return NextResponse.json({ id: updatedStrip.id });
}

export async function DELETE(_request: NextRequest, context: CollectionItemContext) {
    const { user } = await getCurrentUser();

    if (!user) {
        return jsonError("Login is required.", 401);
    }

    const { id } = await context.params;
    const supabase = getSupabaseAdmin();
    const { data: savedStrip, error: loadError } = await supabase
        .from("saved_strips")
        .select("id, custom_design_asset_id")
        .eq("id", id)
        .eq("owner_id", user.id)
        .maybeSingle<SavedStripRow>();

    if (loadError) {
        return jsonError("Could not load saved strip.", 500, loadError.message);
    }

    if (!savedStrip) {
        return jsonError("Saved strip was not found.", 404);
    }

    const { error: deleteError } = await supabase
        .from("saved_strips")
        .delete()
        .eq("id", id)
        .eq("owner_id", user.id);

    if (deleteError) {
        return jsonError("Could not delete saved strip.", 500, deleteError.message);
    }

    if (savedStrip.custom_design_asset_id) {
        const { count } = await supabase
            .from("saved_strips")
            .select("id", { count: "exact", head: true })
            .eq("custom_design_asset_id", savedStrip.custom_design_asset_id);

        if ((count ?? 0) === 0) {
            const { data: asset } = await supabase
                .from("media_assets")
                .select("id, bucket, object_key")
                .eq("id", savedStrip.custom_design_asset_id)
                .eq("owner_id", user.id)
                .maybeSingle<MediaAsset>();

            if (asset) {
                await deleteR2Object({
                    bucket: asset.bucket,
                    objectKey: asset.object_key,
                });
                await supabase
                    .from("media_assets")
                    .update({ deleted_at: new Date().toISOString() })
                    .eq("id", asset.id);
            }
        }
    }

    return NextResponse.json({ ok: true });
}
