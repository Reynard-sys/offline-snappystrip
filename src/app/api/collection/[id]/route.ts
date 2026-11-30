import { NextRequest, NextResponse } from "next/server";
import { jsonError } from "@/lib/backend/http";
import { renameStripSchema, saveStripSchema } from "@/lib/backend/schemas";
import { containsUnsafeClientUrl } from "@/lib/backend/strip-config";
import {
    CollectionAssetUnavailableError,
    deleteLocalStrip,
    renameLocalStrip,
    SavedStripNotFoundError,
    updateLocalStrip,
} from "@/lib/local";
import { getCurrentUser } from "@/lib/supabase/server";

export const runtime = "nodejs";

type CollectionItemContext = {
    params: Promise<{
        id: string;
    }>;
};

export async function PATCH(request: NextRequest, context: CollectionItemContext) {
    const { user } = await getCurrentUser();

    if (!user) {
        return jsonError("Login is required.", 401);
    }

    const { id } = await context.params;
    const trimmedId = id?.trim();

    if (!trimmedId) {
        return jsonError("Saved strip id is required.", 400);
    }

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

    try {
        const updated = renameLocalStrip({
            id: trimmedId,
            ownerId: user.id,
            name: parsed.data.name,
        });

        return NextResponse.json(
            {
                ok: true,
                id: updated.id,
                name: updated.name,
            },
            {
                headers: {
                    "Cache-Control": "no-store",
                },
            },
        );
    } catch (error) {
        if (error instanceof SavedStripNotFoundError) {
            return jsonError(error.message, 404);
        }

        return jsonError(
            "Could not rename strip.",
            500,
            error instanceof Error ? error.message : undefined,
        );
    }
}

export async function PUT(request: NextRequest, context: CollectionItemContext) {
    const { user } = await getCurrentUser();

    if (!user) {
        return jsonError("Login is required.", 401);
    }

    const { id } = await context.params;
    const trimmedId = id?.trim();

    if (!trimmedId) {
        return jsonError("Saved strip id is required.", 400);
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
        selectedMode,
        editorMode,
        finalStripConfig,
        customDesignAssetId,
    } = parsed.data;

    if (containsUnsafeClientUrl(finalStripConfig)) {
        return jsonError("Saved strip config cannot contain local, signed, or public URLs.");
    }

    try {
        const updated = await updateLocalStrip({
            id: trimmedId,
            ownerId: user.id,
            selectedMode,
            editorMode,
            finalStripConfig,
            customDesignAssetId: customDesignAssetId ?? null,
        });

        return NextResponse.json(
            {
                id: updated.id,
                name: updated.name,
            },
            {
                headers: {
                    "Cache-Control": "no-store",
                },
            },
        );
    } catch (error) {
        if (error instanceof SavedStripNotFoundError) {
            return jsonError(error.message, 404);
        }

        if (error instanceof CollectionAssetUnavailableError) {
            return jsonError(error.message, 400);
        }

        return jsonError(
            "Could not update saved strip.",
            500,
            error instanceof Error ? error.message : undefined,
        );
    }
}

export async function DELETE(_request: NextRequest, context: CollectionItemContext) {
    const { user } = await getCurrentUser();

    if (!user) {
        return jsonError("Login is required.", 401);
    }

    const { id } = await context.params;
    const trimmedId = id?.trim();

    if (!trimmedId) {
        return jsonError("Saved strip id is required.", 400);
    }

    try {
        await deleteLocalStrip({
            id: trimmedId,
            ownerId: user.id,
        });

        return NextResponse.json(
            { ok: true },
            {
                headers: {
                    "Cache-Control": "no-store",
                },
            },
        );
    } catch (error) {
        if (error instanceof SavedStripNotFoundError) {
            return jsonError(error.message, 404);
        }

        return jsonError(
            "Could not delete saved strip.",
            500,
            error instanceof Error ? error.message : undefined,
        );
    }
}
