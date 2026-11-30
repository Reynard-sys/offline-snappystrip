import { toCanvas as createQrCanvas } from "qrcode";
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

export function rewriteQrDownloadUrlBase(
    downloadUrl: string,
    nextLanBaseUrl: string | null | undefined,
): string {
    if (!nextLanBaseUrl) return downloadUrl;

    try {
        const current = new URL(downloadUrl);
        const targetBase = new URL(nextLanBaseUrl);

        if (current.origin === targetBase.origin) {
            return downloadUrl;
        }

        const rewritten = new URL(
            `${current.pathname}${current.search}${current.hash}`,
            targetBase.origin,
        );
        return rewritten.toString();
    } catch {
        return downloadUrl;
    }
}

export async function renderBrandedQrImageDataUrl(downloadLink: string): Promise<string> {
    const canvas = document.createElement("canvas");

    await createQrCanvas(canvas, downloadLink, {
        errorCorrectionLevel: "H",
        margin: 0,
        width: 1024,
        color: {
            dark: "#000000",
            light: "#FFFFFF",
        },
    });

    const context = canvas.getContext("2d");
    if (!context) return canvas.toDataURL("image/png");

    try {
        const logo = await new Promise<HTMLImageElement>((resolve, reject) => {
            const image = new window.Image();
            image.onload = () => resolve(image);
            image.onerror = () => reject(new Error("Could not load QR logo."));
            image.src = "/ui/snappy-logo.webp";
        });
        const logoSize = Math.round(canvas.width * 0.27);
        const boxSize = logoSize;
        const boxX = (canvas.width - boxSize) / 2;
        const boxY = (canvas.height - boxSize) / 2;
        const radius = Math.round(canvas.width * 0.035);

        context.fillStyle = "#FFFFFF";
        context.beginPath();
        context.roundRect(boxX, boxY, boxSize, boxSize, radius);
        context.fill();
        context.drawImage(logo, boxX, boxY, logoSize, logoSize);
    } catch {
        // Fall back to clean unbranded QR if logo asset fails to decode.
    }

    return canvas.toDataURL("image/png");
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
