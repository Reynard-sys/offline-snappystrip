import { NextRequest, NextResponse } from "next/server";
import { jsonError } from "@/lib/backend/http";
import { isLocalAdminRequestAuthorized } from "@/lib/backend/internal-auth";
import { runExpiredCleanup } from "@/lib/local/cleanup";

export const runtime = "nodejs";

function getErrorMessage(error: unknown) {
    return error instanceof Error ? error.message : "Unknown cleanup error.";
}

function isAuthorized(request: NextRequest): boolean {
    return isLocalAdminRequestAuthorized(request, ["CRON_SECRET", "CLEANUP_CRON_SECRET"]);
}

async function runCleanup(request: NextRequest) {
    try {
        if (!isAuthorized(request)) {
            return jsonError("Unauthorized.", 401);
        }

        const result = await runExpiredCleanup();
        const responseBody = {
            ...result,
            deletedObjects: result.deletedFiles,
            deletedEmailJobs: result.deletedEmailOutboxJobs,
        };

        if (result.failedAssetDeletes.length > 0) {
            return NextResponse.json(responseBody, { status: 207 });
        }

        return NextResponse.json(responseBody);
    } catch (error) {
        return jsonError("Could not run cleanup.", 500, getErrorMessage(error));
    }
}

export async function POST(request: NextRequest) {
    return runCleanup(request);
}

export async function GET(request: NextRequest) {
    return runCleanup(request);
}
