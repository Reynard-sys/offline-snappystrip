import { NextResponse } from "next/server";
import { jsonError } from "@/lib/backend/http";
import { listLocalSavedStrips, SavedStripDecryptError } from "@/lib/local";
import { getCurrentUser } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
    const { user } = await getCurrentUser();

    if (!user) {
        return jsonError("Login is required to load account collection.", 401);
    }

    try {
        const strips = await listLocalSavedStrips(user.id);

        return NextResponse.json(
            { strips },
            {
                headers: {
                    "Cache-Control": "private, no-store",
                },
            },
        );
    } catch (error) {
        if (error instanceof SavedStripDecryptError) {
            return jsonError("Could not decrypt saved strip.", 500, error.message);
        }

        return jsonError(
            "Could not load collection.",
            500,
            error instanceof Error ? error.message : undefined,
        );
    }
}
