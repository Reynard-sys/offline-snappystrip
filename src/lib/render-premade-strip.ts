import type { PremadeSlot, PremadeStrip } from "@/data/premade-strips";
import { createObjectUrl } from "@/lib/object-url";
import type { PhotoTransform, UploadedPhotoSlot } from "@/stores/photobooth-session-store";

type RenderPremadeStripInput = {
    strip: PremadeStrip;
    photos: string[];
    uploadedPhotoSlots?: Array<UploadedPhotoSlot | null>;
    mimeType?: "image/png" | "image/jpeg";
    quality?: number;
};

export type RenderedPremadeStrip = {
    url: string;
    blob: Blob;
    mimeType: string;
};

const loadImage = (src: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new window.Image();
        image.onload = () => resolve(image);
        image.onerror = reject;
        image.src = src;
    });

const drawImageCover = (
    ctx: CanvasRenderingContext2D,
    image: HTMLImageElement,
    x: number,
    y: number,
    width: number,
    height: number,
) => {
    const sourceAspect = image.naturalWidth / image.naturalHeight;
    const targetAspect = width / height;

    let sourceX = 0;
    let sourceY = 0;
    let sourceWidth = image.naturalWidth;
    let sourceHeight = image.naturalHeight;

    if (sourceAspect > targetAspect) {
        sourceWidth = image.naturalHeight * targetAspect;
        sourceX = (image.naturalWidth - sourceWidth) / 2;
    } else if (sourceAspect < targetAspect) {
        sourceHeight = image.naturalWidth / targetAspect;
        sourceY = (image.naturalHeight - sourceHeight) / 2;
    }

    ctx.drawImage(
        image,
        sourceX,
        sourceY,
        sourceWidth,
        sourceHeight,
        x,
        y,
        width,
        height,
    );
};

const getCoveredImageSize = (
    naturalWidth: number,
    naturalHeight: number,
    frameWidth: number,
    frameHeight: number,
) => {
    if (naturalWidth <= 0 || naturalHeight <= 0 || frameWidth <= 0 || frameHeight <= 0) {
        return {
            baseImageWidth: frameWidth,
            baseImageHeight: frameHeight,
        };
    }

    const coverScale = Math.max(frameWidth / naturalWidth, frameHeight / naturalHeight);

    return {
        baseImageWidth: naturalWidth * coverScale,
        baseImageHeight: naturalHeight * coverScale,
    };
};

const clampPhotoTransform = (
    transform: PhotoTransform,
    naturalWidth: number,
    naturalHeight: number,
    frameWidth: number,
    frameHeight: number,
): PhotoTransform => {
    const { baseImageWidth, baseImageHeight } = getCoveredImageSize(
        naturalWidth,
        naturalHeight,
        frameWidth,
        frameHeight,
    );
    const nextScale = Math.max(1, transform.scale);
    const maxX = Math.max(0, (baseImageWidth * nextScale - frameWidth) / 2);
    const maxY = Math.max(0, (baseImageHeight * nextScale - frameHeight) / 2);

    return {
        x: Math.min(maxX, Math.max(-maxX, transform.x)),
        y: Math.min(maxY, Math.max(-maxY, transform.y)),
        scale: nextScale,
    };
};

const getRenderedPhotoTransform = (
    photo: UploadedPhotoSlot,
    currentFrameWidth: number,
    currentFrameHeight: number,
): PhotoTransform => {
    const scaleX = photo.frameWidth > 0 ? currentFrameWidth / photo.frameWidth : 1;
    const scaleY = photo.frameHeight > 0 ? currentFrameHeight / photo.frameHeight : 1;

    return clampPhotoTransform(
        {
            x: photo.transform.x * scaleX,
            y: photo.transform.y * scaleY,
            scale: photo.transform.scale,
        },
        photo.naturalWidth,
        photo.naturalHeight,
        currentFrameWidth,
        currentFrameHeight,
    );
};

const createSlotPath = (slot: PremadeSlot) => {
    const path = new Path2D();
    const radius = Math.min(slot.radius ?? 0, slot.width / 2, slot.height / 2);

    if (radius <= 0) {
        path.rect(slot.x, slot.y, slot.width, slot.height);
        return path;
    }

    path.moveTo(slot.x + radius, slot.y);
    path.lineTo(slot.x + slot.width - radius, slot.y);
    path.quadraticCurveTo(slot.x + slot.width, slot.y, slot.x + slot.width, slot.y + radius);
    path.lineTo(slot.x + slot.width, slot.y + slot.height - radius);
    path.quadraticCurveTo(slot.x + slot.width, slot.y + slot.height, slot.x + slot.width - radius, slot.y + slot.height);
    path.lineTo(slot.x + radius, slot.y + slot.height);
    path.quadraticCurveTo(slot.x, slot.y + slot.height, slot.x, slot.y + slot.height - radius);
    path.lineTo(slot.x, slot.y + radius);
    path.quadraticCurveTo(slot.x, slot.y, slot.x + radius, slot.y);
    path.closePath();

    return path;
};

function drawPhotoInSlot(
    ctx: CanvasRenderingContext2D,
    image: HTMLImageElement,
    slot: PremadeSlot,
    uploadedPhotoSlot?: UploadedPhotoSlot | null,
) {
    const centerX = slot.x + slot.width / 2;
    const centerY = slot.y + slot.height / 2;
    const rotation = ((slot.rotation ?? 0) * Math.PI) / 180;

    ctx.save();
    if (rotation !== 0) {
        ctx.translate(centerX, centerY);
        ctx.rotate(rotation);
        ctx.translate(-centerX, -centerY);
    }

    ctx.clip(createSlotPath(slot));

    if (uploadedPhotoSlot) {
        const { baseImageWidth, baseImageHeight } = getCoveredImageSize(
            uploadedPhotoSlot.naturalWidth,
            uploadedPhotoSlot.naturalHeight,
            slot.width,
            slot.height,
        );
        const renderedTransform = getRenderedPhotoTransform(uploadedPhotoSlot, slot.width, slot.height);

        ctx.save();
        ctx.translate(slot.x + slot.width / 2, slot.y + slot.height / 2);
        ctx.translate(renderedTransform.x, renderedTransform.y);
        ctx.scale(renderedTransform.scale, renderedTransform.scale);
        ctx.drawImage(
            image,
            -baseImageWidth / 2,
            -baseImageHeight / 2,
            baseImageWidth,
            baseImageHeight,
        );
        ctx.restore();
    } else {
        drawImageCover(ctx, image, slot.x, slot.y, slot.width, slot.height);
    }

    ctx.restore();
}

export async function renderPremadeStrip({
    strip,
    photos,
    uploadedPhotoSlots,
    mimeType = "image/jpeg",
    quality = 0.98,
}: RenderPremadeStripInput) {
    const canvas = document.createElement("canvas");
    canvas.width = strip.width;
    canvas.height = strip.height;

    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not create premade strip canvas context.");

    ctx.clearRect(0, 0, strip.width, strip.height);

    const [overlayImage, photoImages] = await Promise.all([
        loadImage(strip.exportSrc),
        Promise.all(
            strip.slots.map(async (_slot, index) => {
                const photo = photos[index];
                if (!photo) return null;

                try {
                    return await loadImage(photo);
                } catch {
                    return null;
                }
            }),
        ),
    ]);

    strip.slots.forEach((slot, index) => {
        const photoImage = photoImages[index];
        if (!photoImage) return;

        drawPhotoInSlot(ctx, photoImage, slot, uploadedPhotoSlots?.[index] ?? null);
    });

    ctx.drawImage(overlayImage, 0, 0, strip.width, strip.height);

    const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
            (nextBlob) => {
                if (nextBlob) {
                    resolve(nextBlob);
                } else {
                    reject(new Error("Could not export premade strip."));
                }
            },
            mimeType,
            quality,
        );
    });

    return {
        url: createObjectUrl(blob),
        blob,
        mimeType: blob.type || mimeType,
    };
}
