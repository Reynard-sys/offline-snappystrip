import { NextResponse } from "next/server";
import { jsonError } from "@/lib/backend/http";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function POST() {
    try {
        const supabase = await createSupabaseServerClient();
        const { error } = await supabase.auth.signOut();

        if (error) {
            return jsonError("Could not log out.", 500, error.message);
        }

        return NextResponse.json({ ok: true });
    } catch (error) {
        return jsonError(
            "Could not log out.",
            500,
            error instanceof Error ? error.message : undefined,
        );
    }
}
