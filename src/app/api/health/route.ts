import { NextRequest, NextResponse } from "next/server";
import {
    getLocalDatabase,
    getLocalDatabaseJournalMode,
    resolveActiveLanState,
} from "@/lib/local";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
    try {
        getLocalDatabase();
        const journalMode = getLocalDatabaseJournalMode();
        const lan = resolveActiveLanState(request);

        return NextResponse.json(
            {
                ok: true,
                status: "ready",
                pid: process.pid,
                uptimeSeconds: Math.round(process.uptime()),
                journalMode,
                electronShell: process.env.SNAPPYSTRIP_ELECTRON_SHELL === "1",
                lan,
            },
            {
                headers: {
                    "Cache-Control": "no-store",
                },
            },
        );
    } catch (error) {
        return NextResponse.json(
            {
                ok: false,
                status: "error",
                error: error instanceof Error ? error.message : "Health check failed.",
            },
            {
                status: 503,
                headers: {
                    "Cache-Control": "no-store",
                },
            },
        );
    }
}
