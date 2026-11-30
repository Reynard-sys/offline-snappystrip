import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/backend/http";
import { isLocalAdminRequestAuthorized } from "@/lib/backend/internal-auth";
import {
    clearRuntimePreferredLanInterfaceCache,
    resolveActiveLanState,
    setPreferredLanInterface,
} from "@/lib/local";

export const runtime = "nodejs";

const updateNetworkSchema = z.object({
    preferredInterface: z.string().trim().max(64).nullable().optional(),
    refresh: z.boolean().optional(),
});

function isAuthorized(request: NextRequest): boolean {
    return isLocalAdminRequestAuthorized(request, [
        "NETWORK_ADMIN_SECRET",
        "OUTBOX_ADMIN_SECRET",
        "CRON_SECRET",
    ]);
}

export async function GET(request: NextRequest) {
    try {
        if (!isAuthorized(request)) {
            return jsonError("Unauthorized.", 401);
        }

        const state = resolveActiveLanState(request);

        return NextResponse.json(state, {
            headers: {
                "Cache-Control": "no-store",
            },
        });
    } catch (error) {
        return jsonError(
            "Could not detect local LAN network state.",
            500,
            error instanceof Error ? error.message : undefined,
        );
    }
}

export async function POST(request: NextRequest) {
    try {
        if (!isAuthorized(request)) {
            return jsonError("Unauthorized.", 401);
        }

        const contentType = request.headers.get("content-type") ?? "";
        if (contentType.includes("application/json")) {
            let body: unknown;
            try {
                body = await request.json();
            } catch {
                return jsonError("Invalid JSON body.", 400);
            }

            const parsed = updateNetworkSchema.safeParse(body);
            if (!parsed.success) {
                return jsonError("Invalid network update payload.", 400, parsed.error.flatten());
            }

            if (parsed.data.preferredInterface !== undefined) {
                try {
                    setPreferredLanInterface(parsed.data.preferredInterface);
                } catch (error) {
                    return jsonError(
                        error instanceof Error ? error.message : "Invalid preferred interface.",
                        400,
                    );
                }
            } else if (parsed.data.refresh) {
                clearRuntimePreferredLanInterfaceCache();
            }
        } else {
            clearRuntimePreferredLanInterfaceCache();
        }

        const state = resolveActiveLanState(request);

        return NextResponse.json(state, {
            headers: {
                "Cache-Control": "no-store",
            },
        });
    } catch (error) {
        return jsonError(
            "Could not update local LAN network state.",
            500,
            error instanceof Error ? error.message : undefined,
        );
    }
}
