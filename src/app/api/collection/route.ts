import { NextResponse } from "next/server";
import { decryptJsonValue } from "@/lib/backend/encryption";
import { jsonError } from "@/lib/backend/http";
import { getSupabaseAdmin } from "@/lib/backend/supabase-admin";
import { attachCustomDesignUrlToConfig } from "@/lib/backend/strip-config";
import { getCurrentUser } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type SavedStripRow = {
    id: string;
    name: string;
    editor_mode: string;
    selected_mode: string;
    final_strip_config: unknown;
    custom_design_asset_id: string | null;
    created_at: string;
    updated_at: string;
};

type MediaAsset = {
    id: string;
    deleted_at: string | null;
};

export async function GET() {
    const { user } = await getCurrentUser();

    if (!user) {
        return jsonError("Login is required to load account collection.", 401);
    }

    const supabase = getSupabaseAdmin();
    const { data: savedStrips, error } = await supabase
        .from("saved_strips")
        .select("id, name, editor_mode, selected_mode, final_strip_config, custom_design_asset_id, created_at, updated_at")
        .eq("owner_id", user.id)
        .order("created_at", { ascending: false })
        .returns<SavedStripRow[]>();

    if (error) {
        return jsonError("Could not load collection.", 500, error.message);
    }

    const assetIds = Array.from(
        new Set((savedStrips ?? []).map((strip) => strip.custom_design_asset_id).filter(Boolean)),
    ) as string[];
    const availableAssetIds = new Set<string>();

    if (assetIds.length > 0) {
        const { data: assets, error: assetError } = await supabase
            .from("media_assets")
            .select("id, deleted_at")
            .eq("owner_id", user.id)
            .eq("media_type", "custom_design")
            .in("id", assetIds)
            .returns<MediaAsset[]>();

        if (assetError) {
            return jsonError("Could not load collection assets.", 500, assetError.message);
        }

        (assets ?? []).forEach((asset) => {
            if (!asset.deleted_at) {
                availableAssetIds.add(asset.id);
            }
        });
    }

    const strips = [];

    for (const strip of savedStrips ?? []) {
        let finalStripConfig: unknown;

        try {
            finalStripConfig = decryptJsonValue(strip.final_strip_config);
        } catch (error) {
            return jsonError(
                "Could not decrypt saved strip.",
                500,
                error instanceof Error ? error.message : undefined,
            );
        }

        const customDesignUrl = strip.custom_design_asset_id
            && availableAssetIds.has(strip.custom_design_asset_id)
            ? `/api/collection/assets/${encodeURIComponent(strip.custom_design_asset_id)}`
            : null;

        strips.push({
            id: strip.id,
            name: strip.name,
            editorMode: strip.editor_mode,
            selectedMode: strip.selected_mode,
            finalStripConfig: attachCustomDesignUrlToConfig(
                finalStripConfig,
                customDesignUrl,
                strip.custom_design_asset_id,
            ),
            customDesignAssetId: strip.custom_design_asset_id,
            createdAt: strip.created_at,
            updatedAt: strip.updated_at,
        });
    }

    return NextResponse.json(
        { strips },
        {
            headers: {
                "Cache-Control": "private, no-store",
            },
        },
    );
}
