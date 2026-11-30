import { NextRequest, NextResponse } from "next/server";
import { encryptJsonValue } from "@/lib/backend/encryption";
import { isExpired, jsonError } from "@/lib/backend/http";
import { saveStripSchema } from "@/lib/backend/schemas";
import { getSupabaseAdmin } from "@/lib/backend/supabase-admin";
import { resolveUniqueStripName } from "@/lib/strip-name";
import { containsUnsafeClientUrl } from "@/lib/backend/strip-config";
import { getCurrentUser } from "@/lib/supabase/server";

export const runtime = "nodejs";
const MAX_ACCOUNT_CUSTOM_STRIPS = 4;

type MediaAsset = {
    id: string;
    owner_id: string | null;
    media_type: "final_image" | "video" | "custom_design";
    expires_at: string | null;
    deleted_at: string | null;
};

type SavedStripNameRow = {
    id: string;
    name: string;
};

export async function POST(request: NextRequest) {
    const { user } = await getCurrentUser();

    if (!user) {
        return jsonError("Login is required to save to account.", 401);
    }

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
        preferredName,
        selectedMode,
        editorMode,
        finalStripConfig,
        customDesignAssetId,
    } = parsed.data;

    if (containsUnsafeClientUrl(finalStripConfig)) {
        return jsonError("Saved strip config cannot contain local, signed, or public URLs.");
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

    const supabase = getSupabaseAdmin();
    const { data: existingStrips, error: existingStripsError } = await supabase
        .from("saved_strips")
        .select("id, name")
        .eq("owner_id", user.id)
        .returns<SavedStripNameRow[]>();

    if (existingStripsError) {
        return jsonError("Could not determine the next strip name.", 500, existingStripsError.message);
    }

    if ((existingStrips?.length ?? 0) >= MAX_ACCOUNT_CUSTOM_STRIPS) {
        return jsonError(
            "Your account collection is full.",
            409,
            `Delete one saved strip to add another. Maximum: ${MAX_ACCOUNT_CUSTOM_STRIPS}.`,
        );
    }

    const nextStripName = resolveUniqueStripName(preferredName, existingStrips ?? []);

    if (customDesignAssetId) {
        const { data: asset, error: assetError } = await supabase
            .from("media_assets")
            .select("id, owner_id, media_type, expires_at, deleted_at")
            .eq("id", customDesignAssetId)
            .maybeSingle<MediaAsset>();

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

    const { data: savedStrip, error } = await supabase
        .from("saved_strips")
        .insert({
            owner_id: user.id,
            name: nextStripName,
            editor_mode: editorMode,
            selected_mode: selectedMode,
            final_strip_config: savedFinalStripConfig,
            custom_design_asset_id: customDesignAssetId ?? null,
        })
        .select("id")
        .single<{ id: string }>();

    if (error || !savedStrip) {
        return jsonError("Could not save strip.", 500, error?.message);
    }

    return NextResponse.json({ id: savedStrip.id });
}
