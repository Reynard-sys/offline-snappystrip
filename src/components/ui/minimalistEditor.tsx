"use client";

import { useEffect, useMemo, useRef } from "react";
import { usePhotoboothSessionStore } from "@/stores/photobooth-session-store";
import { HEART_FRAME_PATHS } from "@/components/ui/heart-frame";
import { STAR_FRAME_PATHS } from "@/components/ui/star-frame";
import { getCoveredImageSize, getRenderedPhotoTransform } from "@/components/ui/uploaded-photo-frame";
import type { CustomStripConfig, CustomStripSlot, UploadedPhotoSlot } from "@/stores/photobooth-session-store";
import { createObjectUrl } from "@/lib/object-url";

type MinimalistEditorProps = {
    backgroundColor: string;
    borderColor: string;
    borderThickness: number;
    className?: string;
    previewWidth?: number;
    mdPreviewWidth?: number;
    lgPreviewWidth?: number;
    renderMimeType?: "image/png" | "image/jpeg";
    renderQuality?: number;
    onRender?: (objectUrl: string, blob: Blob) => void;
    slotShapes?: Record<number, string>;
    slotFramePositions?: Record<number, { x: number; y: number }>;
    slotFrameRotations?: Record<number, number>;
    slotFrameWidths?: Record<number, number>;
    slotFrameGap?: number;
    slotFrameTopMargin?: number;
    selectedSlotIndex?: number | null;
    selectedSlotOutlineColor?: string;
    selectedSlotOutlineGap?: number;
    selectedSlotOutlineWidth?: number;
    stripMode?: string;
    slotCount?: number;
    customStrip?: CustomStripConfig | null;
};

type StripSpec = {
    width: number;
    height: number;
    frameWidth: number;
    frameAspectRatio: number;
    previewWidth: number;
    mdPreviewWidth: number;
    lgPreviewWidth: number;
};

const STRIP_SPECS: Record<string, StripSpec> = {
    "IG story": {
        width: 1080,
        height: 1920,
        frameWidth: 924.44,
        frameAspectRatio: 16 / 9,
        previewWidth: 228,
        mdPreviewWidth: 210,
        lgPreviewWidth: 280,
    },
    "Standard 3": {
        width: 600,
        height: 1400,
        frameWidth: 518,
        frameAspectRatio: 14 / 9,
        previewWidth: 190,
        mdPreviewWidth: 172,
        lgPreviewWidth: 225,
    },
    "Standard 4": {
        width: 600,
        height: 1800,
        frameWidth: 518,
        frameAspectRatio: 14 / 9,
        previewWidth: 148,
        mdPreviewWidth: 128,
        lgPreviewWidth: 200,
    },
};

const DEFAULT_STRIP_SPEC = STRIP_SPECS["IG story"];
const FRAME_TOP_GAP = 80;
const FRAME_GAP = 40;
const FRAME_RADIUS = 8;
const MIN_BORDER_THICKNESS = 0;
const MAX_BORDER_THICKNESS = 5;
const BASE_FRAME_WIDTH_VALUE = 5;
const FRAME_WIDTH_SCALE_STEP = 0.05;

type FrameShape = "Basic" | "Heart" | "Square" | "Circle" | "Star";

type FrameLayout = {
    x: number;
    y: number;
    width: number;
    height: number;
    rotation: number;
    shape: string;
};

const getFrameLayoutFromCustomSlot = (slot: CustomStripSlot): FrameLayout => ({
    x: slot.x,
    y: slot.y,
    width: slot.width,
    height: slot.height,
    rotation: slot.rotation,
    shape: slot.shape,
});

const getFrameShape = (shape?: string): FrameShape => {
    switch (shape) {
        case "Heart":
            return "Heart";
        case "Square":
            return "Square";
        case "Circle":
            return "Circle";
        case "Star":
            return "Star";
        default:
            return "Basic";
    }
};

const loadImage = (src: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new window.Image();

        if (/^https?:\/\//i.test(src)) {
            image.crossOrigin = "anonymous";
            image.referrerPolicy = "no-referrer";
        }

        image.onload = () => resolve(image);
        image.onerror = reject;
        image.src = src;
    });

const getCustomStripImageSrc = (customStrip: CustomStripConfig | null) => {
    if (!customStrip) return null;

    const stripPhotoUrl = customStrip.stripPhotoUrl;

    if (stripPhotoUrl?.startsWith("data:") || stripPhotoUrl?.startsWith("blob:")) {
        return stripPhotoUrl;
    }

    if (customStrip.stripAssetId) {
        return `/api/collection/assets/${encodeURIComponent(customStrip.stripAssetId)}`;
    }

    return stripPhotoUrl;
};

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

const createRoundedRectPath = (
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number,
) => {
    const resolvedRadius = Math.min(radius, width / 2, height / 2);
    const path = new Path2D();

    path.moveTo(x + resolvedRadius, y);
    path.lineTo(x + width - resolvedRadius, y);
    path.quadraticCurveTo(x + width, y, x + width, y + resolvedRadius);
    path.lineTo(x + width, y + height - resolvedRadius);
    path.quadraticCurveTo(x + width, y + height, x + width - resolvedRadius, y + height);
    path.lineTo(x + resolvedRadius, y + height);
    path.quadraticCurveTo(x, y + height, x, y + height - resolvedRadius);
    path.lineTo(x, y + resolvedRadius);
    path.quadraticCurveTo(x, y, x + resolvedRadius, y);
    path.closePath();

    return path;
};

const createOvalPath = (
    x: number,
    y: number,
    width: number,
    height: number,
) => {
    const path = new Path2D();

    path.ellipse(
        x + width / 2,
        y + height / 2,
        width / 2,
        height / 2,
        0,
        0,
        Math.PI * 2,
    );
    path.closePath();

    return path;
};

const createHeartPath = (
    x: number,
    y: number,
    width: number,
    height: number,
) => {
    const heartSpec =
        width > HEART_FRAME_PATHS.standard.width
            ? HEART_FRAME_PATHS["IG story"]
            : HEART_FRAME_PATHS.standard;
    const path = new Path2D(heartSpec.path);
    const matrix = new DOMMatrix()
        .translate(x, y)
        .scale(width / heartSpec.width, height / heartSpec.height);
    const transformedPath = new Path2D();

    transformedPath.addPath(path, matrix);

    return transformedPath;
};

const createStarPath = (
    x: number,
    y: number,
    width: number,
    height: number,
) => {
    const starSpec =
        width > STAR_FRAME_PATHS.standard.width
            ? STAR_FRAME_PATHS["IG story"]
            : STAR_FRAME_PATHS.standard;
    const path = new Path2D(starSpec.path);
    const matrix = new DOMMatrix()
        .translate(x, y)
        .scale(width / starSpec.width, height / starSpec.height);
    const transformedPath = new Path2D();

    transformedPath.addPath(path, matrix);

    return transformedPath;
};

const createFramePath = (
    shape: FrameShape,
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number,
) => {
    if (shape === "Circle") {
        return createOvalPath(x, y, width, height);
    }

    if (shape === "Heart") {
        return createHeartPath(x, y, width, height);
    }

    if (shape === "Star") {
        return createStarPath(x, y, width, height);
    }

    return createRoundedRectPath(x, y, width, height, radius);
};

const fillFrame = (
    ctx: CanvasRenderingContext2D,
    shape: FrameShape,
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number,
) => {
    ctx.fill(createFramePath(shape, x, y, width, height, radius));
};

const strokeFrame = (
    ctx: CanvasRenderingContext2D,
    shape: FrameShape,
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number,
    lineWidth: number,
) => {
    const strokeInset = lineWidth / 2;

    ctx.stroke(
        createFramePath(
            shape,
            x + strokeInset,
            y + strokeInset,
            width - lineWidth,
            height - lineWidth,
            Math.max(0, radius - strokeInset),
        ),
    );
};

const drawImageCoverClipped = (
    ctx: CanvasRenderingContext2D,
    image: HTMLImageElement,
    shape: FrameShape,
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number,
) => {
    ctx.save();
    ctx.clip(createFramePath(shape, x, y, width, height, radius));
    drawImageCover(ctx, image, x, y, width, height);
    ctx.restore();
};

const drawUploadedPhotoClipped = (
    ctx: CanvasRenderingContext2D,
    image: HTMLImageElement,
    photo: UploadedPhotoSlot,
    shape: FrameShape,
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number,
) => {
    const { baseImageWidth, baseImageHeight } = getCoveredImageSize(
        photo.naturalWidth,
        photo.naturalHeight,
        width,
        height,
    );
    const renderedTransform = getRenderedPhotoTransform(photo, width, height);
    const imageX = x + width / 2 + renderedTransform.x - (baseImageWidth * renderedTransform.scale) / 2;
    const imageY = y + height / 2 + renderedTransform.y - (baseImageHeight * renderedTransform.scale) / 2;

    ctx.save();
    ctx.clip(createFramePath(shape, x, y, width, height, radius));
    ctx.drawImage(
        image,
        imageX,
        imageY,
        baseImageWidth * renderedTransform.scale,
        baseImageHeight * renderedTransform.scale,
    );
    ctx.restore();
};

const drawCustomStripBackground = (
    ctx: CanvasRenderingContext2D,
    image: HTMLImageElement,
    customStrip: CustomStripConfig,
    stripWidth: number,
    stripHeight: number,
) => {
    const naturalWidth = customStrip.stripNaturalWidth || image.naturalWidth;
    const naturalHeight = customStrip.stripNaturalHeight || image.naturalHeight;

    if (naturalWidth <= 0 || naturalHeight <= 0) return;

    const coverScale = Math.max(stripWidth / naturalWidth, stripHeight / naturalHeight);
    const transformScale = customStrip.stripSourcePreviewWidth > 0
        ? stripWidth / customStrip.stripSourcePreviewWidth
        : 1;
    const scale = Math.max(1, customStrip.stripTransform.scale);
    const width = naturalWidth * coverScale * scale;
    const height = naturalHeight * coverScale * scale;
    const imageX = stripWidth / 2 + customStrip.stripTransform.x * transformScale - width / 2;
    const imageY = stripHeight / 2 + customStrip.stripTransform.y * transformScale - height / 2;

    ctx.drawImage(image, imageX, imageY, width, height);
};

export default function MinimalistEditor({
    backgroundColor,
    borderColor,
    borderThickness,
    className = "",
    previewWidth,
    mdPreviewWidth,
    lgPreviewWidth,
    renderMimeType = "image/png",
    renderQuality = 0.92,
    onRender,
    slotShapes = {},
    slotFramePositions = {},
    slotFrameRotations = {},
    slotFrameWidths = {},
    slotFrameGap,
    slotFrameTopMargin,
    selectedSlotIndex = null,
    selectedSlotOutlineColor = "#3D568F",
    selectedSlotOutlineGap = 3,
    selectedSlotOutlineWidth = 3,
    stripMode,
    slotCount: slotCountOverride,
    customStrip = null,
}: MinimalistEditorProps) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
    const {
        filteredPhotos,
        numberOfShots,
        photoSource,
        selectedMode,
        uploadedPhotoSlots,
    } = usePhotoboothSessionStore();

    const stripSpec = STRIP_SPECS[stripMode ?? selectedMode] ?? DEFAULT_STRIP_SPEC;
    const slotCount = Math.max(0, customStrip?.slots.length ?? slotCountOverride ?? numberOfShots);
    const frameHeight = stripSpec.frameWidth / stripSpec.frameAspectRatio;
    const frameX = (stripSpec.width - stripSpec.frameWidth) / 2;
    const resolvedPreviewWidth = previewWidth ?? stripSpec.previewWidth;
    const resolvedMdPreviewWidth = mdPreviewWidth ?? stripSpec.mdPreviewWidth;
    const resolvedLgPreviewWidth = lgPreviewWidth ?? stripSpec.lgPreviewWidth;
    const canvasToPreviewScale = stripSpec.width / stripSpec.previewWidth;
    const customLayoutScale = stripSpec.width / resolvedPreviewWidth;
    const resolvedFrameGap = slotFrameGap === undefined
        ? FRAME_GAP
        : slotFrameGap * customLayoutScale;
    const resolvedFrameTopGap = slotFrameTopMargin === undefined
        ? FRAME_TOP_GAP
        : slotFrameTopMargin * customLayoutScale;
    const resolvedBorderThickness = Math.min(
        MAX_BORDER_THICKNESS,
        Math.max(MIN_BORDER_THICKNESS, borderThickness),
    ) * canvasToPreviewScale;
    const resolvedSelectedSlotOutlineGap = Math.max(0, selectedSlotOutlineGap) * canvasToPreviewScale;
    const resolvedSelectedSlotOutlineWidth = Math.max(0, selectedSlotOutlineWidth) * canvasToPreviewScale;

    const photoSlots = useMemo(
        () =>
            Array.from({ length: slotCount }, (_, index) => ({
                photoUrl: filteredPhotos[index],
                uploadedSlot: uploadedPhotoSlots[index] ?? null,
            })),
        [filteredPhotos, slotCount, uploadedPhotoSlots],
    );
    const customStripImageSrc = useMemo(
        () => getCustomStripImageSrc(customStrip),
        [customStrip],
    );

    const getFrameWidthScale = (index: number) =>
        1 + ((slotFrameWidths[index] ?? BASE_FRAME_WIDTH_VALUE) - BASE_FRAME_WIDTH_VALUE) * FRAME_WIDTH_SCALE_STEP;

    useEffect(() => {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext("2d");

        if (!canvas || !ctx) return;

        let cancelled = false;
        const getPhotoImage = async (photoUrl: string) => {
            const cachedImage = imageCacheRef.current.get(photoUrl);
            if (cachedImage) return cachedImage;

            const image = await loadImage(photoUrl);
            imageCacheRef.current.set(photoUrl, image);

            return image;
        };

        const getDefaultFrameLayout = (index: number, frameY: number): FrameLayout => {
            const frameWidthScale = getFrameWidthScale(index);
            const resolvedFrameWidth = stripSpec.frameWidth * frameWidthScale;
            const resolvedFrameHeight = resolvedFrameWidth / stripSpec.frameAspectRatio;
            const defaultFrameX = frameX + (stripSpec.frameWidth - resolvedFrameWidth) / 2;
            const defaultFrameY = frameY + (frameHeight - resolvedFrameHeight) / 2;

            return {
                x: slotFramePositions[index]?.x ?? defaultFrameX,
                y: slotFramePositions[index]?.y ?? defaultFrameY,
                width: resolvedFrameWidth,
                height: resolvedFrameHeight,
                rotation: slotFrameRotations[index] ?? 0,
                shape: slotShapes[index] ?? "Basic",
            };
        };

        const drawFrame = (
            frameLayout: FrameLayout,
            image: HTMLImageElement | null,
            uploadedSlot: UploadedPhotoSlot | null,
            isSelected: boolean,
        ) => {
            const frameShape = getFrameShape(frameLayout.shape);
            const resolvedFrameX = frameLayout.x;
            const resolvedFrameY = frameLayout.y;
            const resolvedFrameWidth = frameLayout.width;
            const resolvedFrameHeight = frameLayout.height;
            const frameCenterX = resolvedFrameX + resolvedFrameWidth / 2;
            const frameCenterY = resolvedFrameY + resolvedFrameHeight / 2;
            const rotation = (frameLayout.rotation * Math.PI) / 180;
            const innerX = resolvedFrameX + resolvedBorderThickness;
            const innerY = resolvedFrameY + resolvedBorderThickness;
            const innerWidth = resolvedFrameWidth - resolvedBorderThickness * 2;
            const innerHeight = resolvedFrameHeight - resolvedBorderThickness * 2;
            const innerRadius = Math.max(0, FRAME_RADIUS - resolvedBorderThickness);
            const drawSelectedOutline = () => {
                if (!isSelected || resolvedSelectedSlotOutlineWidth <= 0) return;

                const gapOffset = resolvedSelectedSlotOutlineGap;
                const outlineOffset = gapOffset + resolvedSelectedSlotOutlineWidth / 2;

                if (gapOffset > 0) {
                    ctx.strokeStyle = "#FFFFFF";
                    ctx.lineWidth = gapOffset * 2;
                    ctx.stroke(createFramePath(
                        frameShape,
                        resolvedFrameX - gapOffset,
                        resolvedFrameY - gapOffset,
                        resolvedFrameWidth + gapOffset * 2,
                        resolvedFrameHeight + gapOffset * 2,
                        FRAME_RADIUS + gapOffset,
                    ));
                }

                ctx.strokeStyle = selectedSlotOutlineColor;
                ctx.lineWidth = resolvedSelectedSlotOutlineWidth;
                ctx.stroke(createFramePath(
                    frameShape,
                    resolvedFrameX - outlineOffset,
                    resolvedFrameY - outlineOffset,
                    resolvedFrameWidth + outlineOffset * 2,
                    resolvedFrameHeight + outlineOffset * 2,
                    FRAME_RADIUS + outlineOffset,
                ));
            };

            ctx.save();
            if (rotation !== 0) {
                ctx.translate(frameCenterX, frameCenterY);
                ctx.rotate(rotation);
                ctx.translate(-frameCenterX, -frameCenterY);
            }

            ctx.fillStyle = resolvedBorderThickness > 0 ? borderColor : "#FFFFFF";
            fillFrame(
                ctx,
                frameShape,
                resolvedFrameX,
                resolvedFrameY,
                resolvedFrameWidth,
                resolvedFrameHeight,
                FRAME_RADIUS,
            );

            if (innerWidth <= 0 || innerHeight <= 0) {
                drawSelectedOutline();
                ctx.restore();
                return;
            }

            ctx.fillStyle = "#FFFFFF";
            fillFrame(ctx, frameShape, innerX, innerY, innerWidth, innerHeight, innerRadius);

            if (image && photoSource === "upload" && uploadedSlot) {
                drawUploadedPhotoClipped(
                    ctx,
                    image,
                    uploadedSlot,
                    frameShape,
                    innerX,
                    innerY,
                    innerWidth,
                    innerHeight,
                    innerRadius,
                );
            } else if (image) {
                drawImageCoverClipped(
                    ctx,
                    image,
                    frameShape,
                    innerX,
                    innerY,
                    innerWidth,
                    innerHeight,
                    innerRadius,
                );
            }

            if (resolvedBorderThickness <= 0) {
                drawSelectedOutline();
                ctx.restore();
                return;
            }

            ctx.strokeStyle = borderColor;
            ctx.lineWidth = resolvedBorderThickness;
            strokeFrame(
                ctx,
                frameShape,
                resolvedFrameX,
                resolvedFrameY,
                resolvedFrameWidth,
                resolvedFrameHeight,
                FRAME_RADIUS,
                resolvedBorderThickness,
            );

            drawSelectedOutline();
            ctx.restore();
        };

        const drawStrip = async () => {
            const [customStripImage, images] = await Promise.all([
                customStripImageSrc
                    ? getPhotoImage(customStripImageSrc).catch((err) => {
                        console.warn("[MinimalistEditor] Failed to load custom strip image:", err);
                        return null;
                    })
                    : Promise.resolve(null),
                Promise.all(photoSlots.map(async ({ photoUrl }) => {
                    if (!photoUrl) return null;

                    try {
                        return await getPhotoImage(photoUrl);
                    } catch {
                        return null;
                    }
                })),
            ]);

            if (cancelled) return;

            ctx.clearRect(0, 0, stripSpec.width, stripSpec.height);

            if (customStrip && customStripImage) {
                drawCustomStripBackground(ctx, customStripImage, customStrip, stripSpec.width, stripSpec.height);
            } else {
                ctx.fillStyle = backgroundColor;
                ctx.fillRect(0, 0, stripSpec.width, stripSpec.height);
            }

            for (let index = 0; index < slotCount; index += 1) {
                const frameY = resolvedFrameTopGap + index * (frameHeight + resolvedFrameGap);
                const frameLayout = customStrip?.slots[index]
                    ? getFrameLayoutFromCustomSlot(customStrip.slots[index])
                    : getDefaultFrameLayout(index, frameY);

                drawFrame(
                    frameLayout,
                    images[index],
                    photoSlots[index]?.uploadedSlot ?? null,
                    index === selectedSlotIndex,
                );
            }

            if (resolvedBorderThickness > 0) {
                const stripStrokeInset = resolvedBorderThickness / 2;

                ctx.strokeStyle = borderColor;
                ctx.lineWidth = resolvedBorderThickness;
                ctx.strokeRect(
                    stripStrokeInset,
                    stripStrokeInset,
                    stripSpec.width - resolvedBorderThickness,
                    stripSpec.height - resolvedBorderThickness,
                );
            }

            if (onRender) {
                canvas.toBlob(
                    (blob) => {
                        if (!blob || cancelled) return;

                        onRender(createObjectUrl(blob), blob);
                    },
                    renderMimeType,
                    renderQuality,
                );
            }
        };

        drawStrip();

        return () => {
            cancelled = true;
        };
    }, [
        backgroundColor,
        borderColor,
        customStrip,
        customStripImageSrc,
        frameHeight,
        frameX,
        onRender,
        photoSlots,
        photoSource,
        renderMimeType,
        renderQuality,
        resolvedBorderThickness,
        resolvedFrameGap,
        resolvedFrameTopGap,
        resolvedSelectedSlotOutlineGap,
        resolvedSelectedSlotOutlineWidth,
        selectedSlotIndex,
        selectedSlotOutlineColor,
        slotCount,
        slotFramePositions,
        slotFrameRotations,
        slotFrameWidths,
        slotShapes,
        stripSpec.frameAspectRatio,
        stripSpec.frameWidth,
        stripSpec.height,
        stripSpec.previewWidth,
        stripSpec.width,
    ]);

    return (
        <div
            className={`
            relative
            w-[var(--preview-mobile)]
            md:w-[var(--preview-tablet)]
            lg:w-[var(--preview-desktop)]
            ${className}
        `}
            style={
                {
                    "--preview-mobile": `calc(${resolvedPreviewWidth}/412*100vw)`,
                    "--preview-tablet": `calc(${resolvedMdPreviewWidth}/834*100vw)`,
                    "--preview-desktop": `calc(${resolvedLgPreviewWidth}/1440*var(--dw))`,
                    aspectRatio: `${stripSpec.width} / ${stripSpec.height}`,
                } as React.CSSProperties
            }
        >
            <canvas
                ref={canvasRef}
                width={stripSpec.width}
                height={stripSpec.height}
                className="block h-full w-full"
                aria-label="Minimalist photo strip preview"
            />
        </div>
    );
}
