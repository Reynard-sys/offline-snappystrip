import { getResponseError, readJsonResponse } from "@/lib/http-client";

type QrDownloadLink = {
    url: string;
    expiresAt: string | null;
};

export async function createQrDownloadLink(assetId: string): Promise<QrDownloadLink> {
    const response = await fetch("/api/download-links", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            assetId,
            purpose: "qr",
        }),
    });
    const payload = await readJsonResponse(response);

    if (!response.ok) {
        throw new Error(getResponseError(payload, "Could not create QR download link."));
    }

    if (typeof payload.url !== "string") {
        throw new Error("QR download link response was incomplete.");
    }

    return {
        url: payload.url,
        expiresAt: typeof payload.expiresAt === "string" ? payload.expiresAt : null,
    };
}

export function createCombinedQrDownloadUrl(
    imageDownloadUrl: string,
    videoDownloadUrl: string,
) {
    const imageUrl = new URL(imageDownloadUrl);
    const videoUrl = new URL(videoDownloadUrl);
    const videoToken = videoUrl.pathname.split("/").filter(Boolean).at(-1);

    if (!videoToken) {
        throw new Error("Video QR download link was incomplete.");
    }

    imageUrl.searchParams.set("video", decodeURIComponent(videoToken));
    return imageUrl.toString();
}

export function getEarliestQrExpiration(
    ...values: Array<string | null>
) {
    const validDates = values
        .filter((value): value is string => Boolean(value))
        .map((value) => new Date(value))
        .filter((value) => !Number.isNaN(value.getTime()));

    if (validDates.length === 0) return null;

    return new Date(Math.min(...validDates.map((value) => value.getTime()))).toISOString();
}
