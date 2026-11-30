"use client";

const MAX_DIMENSION = 2048;
const MIN_SAVINGS_BYTES = 32 * 1024;
const QUALITY_STEPS = [0.92, 0.88, 0.84, 0.8] as const;
const SUPPORTED_MIME_TYPES = new Set([
    "image/jpeg",
    "image/png",
    "image/webp",
]);

type OptimizedImageResult = {
    file: File;
    wasOptimized: boolean;
};

const blobToObjectUrl = (blob: Blob) => URL.createObjectURL(blob);

const revokeObjectUrl = (url: string) => URL.revokeObjectURL(url);

const loadImage = (file: File) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new window.Image();
        const objectUrl = blobToObjectUrl(file);

        image.onload = () => {
            revokeObjectUrl(objectUrl);
            resolve(image);
        };
        image.onerror = () => {
            revokeObjectUrl(objectUrl);
            reject(new Error("Could not read image."));
        };
        image.src = objectUrl;
    });

const canvasToBlob = (canvas: HTMLCanvasElement, type: string, quality: number) =>
    new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((blob) => {
            if (!blob) {
                reject(new Error("Could not optimize image."));
                return;
            }

            resolve(blob);
        }, type, quality);
    });

const replaceFileExtension = (name: string, extension: string) => {
    const trimmedName = name.trim();
    const baseName = trimmedName.includes(".")
        ? trimmedName.replace(/\.[^.]+$/, "")
        : trimmedName || "upload";

    return `${baseName}.${extension}`;
};

export async function optimizeUploadedImage(file: File): Promise<OptimizedImageResult> {
    if (!SUPPORTED_MIME_TYPES.has(file.type)) {
        return { file, wasOptimized: false };
    }

    const image = await loadImage(file);
    const longestSide = Math.max(image.naturalWidth, image.naturalHeight);
    const resizeScale = longestSide > MAX_DIMENSION ? MAX_DIMENSION / longestSide : 1;
    const targetWidth = Math.max(1, Math.round(image.naturalWidth * resizeScale));
    const targetHeight = Math.max(1, Math.round(image.naturalHeight * resizeScale));
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d", { alpha: true });

    if (!context) {
        return { file, wasOptimized: false };
    }

    canvas.width = targetWidth;
    canvas.height = targetHeight;
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, targetWidth, targetHeight);

    let smallestCandidate: File | null = null;

    for (const quality of QUALITY_STEPS) {
        const blob = await canvasToBlob(canvas, "image/webp", quality);
        const candidate = new File(
            [blob],
            replaceFileExtension(file.name, "webp"),
            {
                type: "image/webp",
                lastModified: file.lastModified,
            },
        );

        if (!smallestCandidate || candidate.size < smallestCandidate.size) {
            smallestCandidate = candidate;
        }

        const savedBytes = file.size - candidate.size;
        const savedRatio = file.size > 0 ? savedBytes / file.size : 0;
        const resizedImage = resizeScale < 1;

        if (candidate.size < file.size && (
            savedRatio >= 0.18
            || savedBytes >= 250 * 1024
            || (resizedImage && savedBytes >= MIN_SAVINGS_BYTES)
        )) {
            return { file: candidate, wasOptimized: true };
        }
    }

    if (smallestCandidate && file.size - smallestCandidate.size >= MIN_SAVINGS_BYTES) {
        return { file: smallestCandidate, wasOptimized: true };
    }

    return { file, wasOptimized: false };
}
