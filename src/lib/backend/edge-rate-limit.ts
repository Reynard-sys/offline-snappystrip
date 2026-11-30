import type { NextRequest } from "next/server";

export async function isUploadEdgeRateLimited(_request: NextRequest) {
    void _request;
    return false;
}
