import { NextRequest, NextResponse } from "next/server";
import { jsonError } from "@/lib/backend/http";
import { saveStripSchema } from "@/lib/backend/schemas";
import { containsUnsafeClientUrl } from "@/lib/backend/strip-config";
import { CollectionAssetUnavailableError, saveLocalStrip } from "@/lib/local";
import { getCurrentUser } from "@/lib/supabase/server";

export const runtime = "nodejs";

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

    try {
        const savedStrip = await saveLocalStrip({
            ownerId: user.id,
            preferredName,
            selectedMode,
            editorMode,
            finalStripConfig,
            customDesignAssetId: customDesignAssetId ?? null,
        });

        return NextResponse.json(
            {
                id: savedStrip.id,
                name: savedStrip.name,
            },
            {
                headers: {
                    "Cache-Control": "no-store",
                },
            },
        );
    } catch (error) {
        if (error instanceof CollectionAssetUnavailableError) {
            return jsonError(error.message, 400);
        }

        return jsonError(
            "Could not save strip.",
            500,
            error instanceof Error ? error.message : undefined,
        );
    }
}
