"use client";

import {
    DEFAULT_PHYSICAL_PRINT_PAPER_SIZE,
    getPhysicalPrintLayout,
    type PhysicalPrintMode,
    type PhysicalPrintPaperSize,
} from "@/lib/physical-print/layout";

type DecodedImage = ImageBitmap | HTMLImageElement;

const decodeImageWithElement = async (blob: Blob): Promise<HTMLImageElement> =>
    new Promise((resolve, reject) => {
        const image = new window.Image();
        const url = URL.createObjectURL(blob);

        image.onload = () => {
            URL.revokeObjectURL(url);
            resolve(image);
        };
        image.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error("Could not decode the strip image."));
        };
        image.src = url;
    });

const decodeImage = async (blob: Blob): Promise<DecodedImage> => {
    if (typeof window !== "undefined" && "createImageBitmap" in window) {
        try {
            return await window.createImageBitmap(blob);
        } catch {
            // Fall back to HTMLImageElement decoding for formats createImageBitmap rejects
        }
    }

    return decodeImageWithElement(blob);
};

const canvasToPngBlob = async (canvas: HTMLCanvasElement) =>
    new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((blob) => {
            if (!blob) {
                reject(new Error("Could not create the print sheet."));
                return;
            }

            resolve(blob);
        }, "image/png");
    });

export async function composePhysicalPrintSheet({
    sourceBlob,
    mode,
    paperSize = DEFAULT_PHYSICAL_PRINT_PAPER_SIZE,
}: {
    sourceBlob: Blob;
    mode: PhysicalPrintMode;
    paperSize?: PhysicalPrintPaperSize;
}) {
    if (sourceBlob.size === 0) {
        throw new Error("Could not decode the strip image.");
    }

    const layout = getPhysicalPrintLayout(mode, paperSize);
    const { width, height } = layout.sheet;
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");

    canvas.width = width;
    canvas.height = height;

    if (!context) {
        throw new Error("Could not prepare the print sheet.");
    }

    context.fillStyle = "#FFFFFF";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";

    const image = await decodeImage(sourceBlob);

    try {
        layout.placements.forEach((placement) => {
            if (!placement.rotation) {
                context.drawImage(
                    image,
                    placement.x,
                    placement.y,
                    placement.width,
                    placement.height,
                );
                return;
            }

            context.save();
            if (placement.rotation === 90) {
                context.translate(placement.x + placement.width, placement.y);
                context.rotate(Math.PI / 2);
                context.drawImage(image, 0, 0, placement.height, placement.width);
            } else if (placement.rotation === -90 || placement.rotation === 270) {
                context.translate(placement.x, placement.y + placement.height);
                context.rotate(-Math.PI / 2);
                context.drawImage(image, 0, 0, placement.height, placement.width);
            } else if (placement.rotation === 180) {
                context.translate(placement.x + placement.width, placement.y + placement.height);
                context.rotate(Math.PI);
                context.drawImage(image, 0, 0, placement.width, placement.height);
            }
            context.restore();
        });
    } finally {
        if ("close" in image && typeof image.close === "function") {
            image.close();
        }
    }

    let blob: Blob;
    try {
        blob = await canvasToPngBlob(canvas);
    } finally {
        canvas.width = 0;
        canvas.height = 0;
    }

    return {
        blob,
        width,
        height,
    };
}
