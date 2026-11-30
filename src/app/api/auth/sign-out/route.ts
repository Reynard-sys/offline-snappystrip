import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST() {
    // Offline operator identity is always active locally; return success without contacting Supabase.
    return NextResponse.json({ ok: true, offlineOperator: true });
}
