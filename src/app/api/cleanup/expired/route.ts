import { NextRequest, NextResponse } from "next/server";
import { jsonError } from "@/lib/backend/http";
import { deleteR2Object } from "@/lib/backend/r2";
import { getSupabaseAdmin } from "@/lib/backend/supabase-admin";

export const runtime = "nodejs";

type MediaAsset = {
    id: string;
    bucket: string;
    object_key: string;
};

type FailedAssetDelete = {
    id: string;
    objectKey: string;
    error: string;
};

function getErrorMessage(error: unknown) {
    return error instanceof Error ? error.message : "Unknown cleanup error.";
}

function isAuthorized(request: NextRequest) {
    const secret = process.env.CRON_SECRET ?? process.env.CLEANUP_CRON_SECRET;

    if (!secret) {
        throw new Error("Missing CRON_SECRET or CLEANUP_CRON_SECRET.");
    }

    return request.headers.get("authorization") === `Bearer ${secret}`;
}

async function runCleanup(request: NextRequest) {
    try {
        if (!isAuthorized(request)) {
            return jsonError("Unauthorized.", 401);
        }

        const supabase = getSupabaseAdmin();
        const now = new Date().toISOString();
        const { data: expiredAssetsData, error: assetError } = await supabase
            .from("media_assets")
            .select("id, bucket, object_key")
            .not("expires_at", "is", null)
            .lte("expires_at", now)
            .is("deleted_at", null)
            .limit(100);

        if (assetError) {
            return jsonError("Could not load expired assets.", 500, assetError.message);
        }

        let deletedObjects = 0;
        const failedAssetDeletes: FailedAssetDelete[] = [];

        const expiredAssets = (expiredAssetsData ?? []) as MediaAsset[];

        for (const asset of expiredAssets) {
            try {
                await deleteR2Object({
                    bucket: asset.bucket,
                    objectKey: asset.object_key,
                });

                const { error: updateError } = await supabase
                    .from("media_assets")
                    .update({ deleted_at: new Date().toISOString() })
                    .eq("id", asset.id);

                if (updateError) {
                    failedAssetDeletes.push({
                        id: asset.id,
                        objectKey: asset.object_key,
                        error: updateError.message,
                    });
                    continue;
                }

                deletedObjects += 1;
            } catch (error) {
                failedAssetDeletes.push({
                    id: asset.id,
                    objectKey: asset.object_key,
                    error: getErrorMessage(error),
                });
            }
        }

        const { count: deletedLinks, error: linkDeleteError } = await supabase
            .from("download_links")
            .delete({ count: "exact" })
            .lte("expires_at", now);

        if (linkDeleteError) {
            return jsonError("Could not delete expired download links.", 500, linkDeleteError.message);
        }

        const { count: deletedEmailJobs, error: emailJobDeleteError } = await supabase
            .from("email_jobs")
            .delete({ count: "exact" })
            .lte("delete_after", now);

        if (emailJobDeleteError) {
            return jsonError("Could not delete expired email jobs.", 500, emailJobDeleteError.message);
        }

        const responseBody = {
            deletedObjects,
            markedAssets: deletedObjects,
            failedAssetDeletes,
            deletedLinks: deletedLinks ?? 0,
            deletedEmailJobs: deletedEmailJobs ?? 0,
        };

        if (failedAssetDeletes.length > 0) {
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
