"use client";

import { type ChangeEvent, useEffect, useRef, useState } from "react";
import DefaultButton from "./default-button";
import Image from "next/image";
import { RotateCw, Upload } from "lucide-react";
import PinchResizeButton from "@/components/ui/pinch-resize";
import { CircleCheck } from "lucide-react";
import { ACCEPTED_IMAGE_LABEL, isAcceptedImageFile } from "@/lib/accepted-image-file";
import SnappyConfirmationModal from "./snappy-confirmation-modal";

type PhotoTransform = {
    x: number;
    y: number;
    scale: number;
};

type UploadContainerProps = {
    photoUrl?: string;
    initialTransform?: PhotoTransform;
    controlledScale?: number;
    maxScale?: number;
    aspectRatio?: number;
    width?: string;
    onUpload?: (file: File) => void;
    onEditingChange?: (isEditing: boolean) => void;
    onTransformChange?: (transform: PhotoTransform) => void;
    onFrameSizeChange?: (frameSize: { frameWidth: number; frameHeight: number }) => void;
};

const clampTransform = (
    t: PhotoTransform,
    naturalWidth: number,
    naturalHeight: number,
    frameWidth: number,
    frameHeight: number,
    maxScale: number,
): PhotoTransform => {
    if (naturalWidth <= 0 || naturalHeight <= 0 || frameWidth <= 0 || frameHeight <= 0) {
        return { x: 0, y: 0, scale: 1 };
    }

    const coverScale = Math.max(frameWidth / naturalWidth, frameHeight / naturalHeight);

    const scale = Math.min(maxScale, Math.max(1, t.scale));

    const imgW = naturalWidth * coverScale * scale;
    const imgH = naturalHeight * coverScale * scale;

    const maxX = Math.max(0, (imgW - frameWidth) / 2);
    const maxY = Math.max(0, (imgH - frameHeight) / 2);

    return {
        x: Math.min(maxX, Math.max(-maxX, t.x)),
        y: Math.min(maxY, Math.max(-maxY, t.y)),
        scale,
    };
};

export default function UploadContainer({
    photoUrl,
    initialTransform,
    controlledScale,
    maxScale = Number.POSITIVE_INFINITY,
    aspectRatio = 16 / 9,
    width,
    onUpload,
    onEditingChange,
    onTransformChange,
    onFrameSizeChange,
}: UploadContainerProps) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const frameRef = useRef<HTMLDivElement>(null);
    const onFrameSizeChangeRef = useRef(onFrameSizeChange);
    const [isEditing, setIsEditing] = useState(false);
    const [isInvalidFileModalOpen, setIsInvalidFileModalOpen] = useState(false);

    const [naturalSize, setNaturalSize] = useState({ w: 0, h: 0 });
    const [frameSize, setFrameSize] = useState({ w: 0, h: 0 });

    const [transform, setTransform] = useState<PhotoTransform>(initialTransform ?? { x: 0, y: 0, scale: 1 });
    const draftTransformRef = useRef<PhotoTransform>(transform);

    const activePtrs = useRef<Map<number, { x: number; y: number }>>(new Map());
    const dragStart = useRef<{ px: number; py: number; tx: number; ty: number } | null>(null);
    const pinchStart = useRef<{ dist: number; scale: number } | null>(null);

    useEffect(() => {
        onFrameSizeChangeRef.current = onFrameSizeChange;
    }, [onFrameSizeChange]);

    useEffect(() => {
        const el = frameRef.current;
        if (!el) return;

        const measure = () => {
            const r = el.getBoundingClientRect();
            if (r.width > 0 && r.height > 0) {
                setFrameSize({ w: r.width, h: r.height });
            }
        };

        measure();
        const ro = new ResizeObserver(measure);
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    useEffect(() => {
        if (!photoUrl) return;

        const img = new window.Image();
        img.onload = () => setNaturalSize({ w: img.naturalWidth, h: img.naturalHeight });
        img.src = photoUrl;
    }, [photoUrl]);

    useEffect(() => {
        if (!photoUrl || frameSize.w <= 0 || frameSize.h <= 0) return;

        onFrameSizeChangeRef.current?.({
            frameWidth: frameSize.w,
            frameHeight: frameSize.h,
        });
    }, [frameSize.h, frameSize.w, photoUrl]);

    const clamped = clampTransform(
        controlledScale === undefined
            ? transform
            : { ...transform, scale: controlledScale },
        naturalSize.w,
        naturalSize.h,
        frameSize.w,
        frameSize.h,
        maxScale,
    );

    const coverScale = naturalSize.w > 0 && naturalSize.h > 0
        ? Math.max(frameSize.w / naturalSize.w, frameSize.h / naturalSize.h)
        : 1;
    const imgW = naturalSize.w * coverScale * clamped.scale;
    const imgH = naturalSize.h * coverScale * clamped.scale;

    const openFilePicker = () => {
        fileInputRef.current?.click();
    };

    const updateEditing = (nextIsEditing: boolean) => {
        setIsEditing(nextIsEditing);
        onEditingChange?.(nextIsEditing);
    };

    const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];

        if (file) {
            if (!isAcceptedImageFile(file)) {
                setIsInvalidFileModalOpen(true);
                event.target.value = "";
                return;
            }

            onUpload?.(file);
            updateEditing(false);
            draftTransformRef.current = { x: 0, y: 0, scale: 1 };
            setTransform({ x: 0, y: 0, scale: 1 });
        }

        event.target.value = "";
    };

    const commit = (next: PhotoTransform) => {
        const c = clampTransform(
            next,
            naturalSize.w,
            naturalSize.h,
            frameSize.w,
            frameSize.h,
            maxScale,
        );
        draftTransformRef.current = c;
        setTransform(c);

        if (controlledScale !== undefined) {
            onTransformChange?.(c);
        }
    };

    const commitTransformChange = () => {
        const nextTransform = controlledScale === undefined
            ? draftTransformRef.current
            : { ...draftTransformRef.current, scale: controlledScale };

        onTransformChange?.(nextTransform);
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
        if (!isEditing) return;
        e.preventDefault();
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
        activePtrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

        const pts = Array.from(activePtrs.current.values());
        if (pts.length >= 2) {
            const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
            pinchStart.current = { dist, scale: clamped.scale };
            dragStart.current = null;
        } else {
            dragStart.current = { px: e.clientX, py: e.clientY, tx: clamped.x, ty: clamped.y };
            pinchStart.current = null;
        }
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
        if (!isEditing || !activePtrs.current.has(e.pointerId)) return;
        activePtrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

        const pts = Array.from(activePtrs.current.values());

        if (pts.length >= 2 && pinchStart.current) {
            const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
            const newScale = pinchStart.current.scale * (dist / pinchStart.current.dist);
            commit({ ...clamped, scale: newScale });
        } else if (dragStart.current) {
            const dx = e.clientX - dragStart.current.px;
            const dy = e.clientY - dragStart.current.py;
            commit({ ...clamped, x: dragStart.current.tx + dx, y: dragStart.current.ty + dy });
        }
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
        if (!isEditing) return;
        activePtrs.current.delete(e.pointerId);

        if (activePtrs.current.size === 0) {
            dragStart.current = null;
            pinchStart.current = null;
            commitTransformChange();
        } else if (activePtrs.current.size === 1) {
            const remaining = Array.from(activePtrs.current.values())[0];
            dragStart.current = {
                px: remaining.x,
                py: remaining.y,
                tx: draftTransformRef.current.x,
                ty: draftTransformRef.current.y,
            };
            pinchStart.current = null;
        }
    };

    return (
        <>
            <div
                ref={frameRef}
                style={{ width, aspectRatio }}
                className={`${width ? "" : "w-[calc(350/412*100vw)] md:w-[calc(566/834*100vw)] lg:w-[calc(399/1440*var(--dw))]"} relative flex items-center justify-center overflow-hidden border-[calc(2/412*100vw)] border-[#4F4448] bg-white md:border-[calc(4/834*100vw)] lg:border-[calc(4/1440*var(--dw))]`}
            >
            <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileChange}
            />
            {photoUrl && (
                <div
                    className={`absolute inset-0 overflow-hidden ${isEditing ? "touch-none cursor-grab active:cursor-grabbing" : ""}`}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerCancel={handlePointerUp}
                >
                    {naturalSize.w > 0 && naturalSize.h > 0 ? (
                        <img
                            src={photoUrl}
                            alt="Uploaded preview"
                            draggable={false}
                            className="absolute left-1/2 top-1/2 max-w-none select-none"
                            style={{
                                width: imgW,
                                height: imgH,
                                transform: `translate(-50%, -50%) translate(${clamped.x}px, ${clamped.y}px)`,
                            }}
                        />
                    ) : (
                        <Image
                            src={photoUrl}
                            alt="Uploaded preview"
                            fill
                            unoptimized
                            sizes={width ?? "(min-width: 1024px) calc(566/1440*var(--dw)), (min-width: 768px) calc(566/834*100vw), calc(350/412*100vw)"}
                            className="object-cover select-none"
                            draggable={false}
                        />
                    )}
                </div>
            )}
            {photoUrl && !isEditing && (
                <button
                    type="button"
                    onClick={() => updateEditing(true)}
                    className="absolute inset-0 z-[5] flex items-center justify-center"
                >
                    <PinchResizeButton />
                </button>
            )}
            {photoUrl && isEditing && (
                <button
                    type="button"
                    onClick={() => updateEditing(false)}
                    className="absolute bottom-[calc(8/412*100vw)] left-1/2 z-10 -translate-x-1/2 md:bottom-[calc(8/834*100vw)] lg:bottom-[calc(8/1440*var(--dw))]"
                >
                    <DefaultButton
                        width="w-[calc(92/412*100vw)] md:w-[calc(92/834*100vw)] lg:w-[calc(92/1440*var(--dw))]"
                        height="h-[calc(36/412*100vw)] md:h-[calc(36/834*100vw)] lg:h-[calc(36/1440*var(--dw))]"
                        outlineClassName="outline-none"
                    >
                        <div className="flex items-center justify-center gap-[calc(5/412*100vw)] md:gap-[calc(5/834*100vw)] lg:gap-[calc(5/1440*var(--dw))]">
                            <CircleCheck
                                strokeWidth={2}
                                className="h-auto w-[calc(12/412*100vw)] text-white md:w-[calc(12/834*100vw)] lg:w-[calc(12/1440*var(--dw))]"
                            />
                            <p className="font-quicksand text-[calc(12/412*100vw)] font-semibold leading-[calc(16/412*100vw)] tracking-wide text-white md:text-[calc(12/834*100vw)] md:leading-[calc(16/834*100vw)] lg:text-[calc(12/1440*var(--dw))] lg:leading-[calc(16/1440*var(--dw))]">
                                Done
                            </p>
                        </div>
                    </DefaultButton>
                </button>
            )}
            {photoUrl && (
                <button
                    type="button"
                    onClick={openFilePicker}
                    className="absolute right-[calc(10/412*100vw)] top-[calc(5/412*100vw)] z-10 md:right-[calc(10/834*100vw)] md:top-[calc(5/834*100vw)] lg:right-[calc(10/1440*var(--dw))] lg:top-[calc(5/1440*var(--dw))]"
                >
                    <DefaultButton
                        width="w-[calc(77/412*100vw)] md:w-[calc(86/834*100vw)] lg:w-[calc(86/1440*var(--dw))]"
                        height="h-[calc(25/412*100vw)] md:h-[calc(28/834*100vw)] lg:h-[calc(28/1440*var(--dw))]"
                        outlineClassName="outline-none"
                    >
                        <div className="flex justify-center items-center gap-[calc(5/412*100vw)] md:gap-[calc(5/834*100vw)] lg:gap-[calc(5/1440*var(--dw))]">
                            <RotateCw
                                strokeWidth={2}
                                className="w-[calc(12/412*100vw)] h-auto text-white md:w-[calc(14/834*100vw)] lg:w-[calc(14/1440*var(--dw))]"
                            />
                            <p className="text-white font-quicksand font-semibold text-[calc(10/412*100vw)] leading-[calc(16/412*100vw)] tracking-wide md:text-[calc(14/834*100vw)] md:leading-[calc(16/834*100vw)] lg:text-[calc(14/1440*var(--dw))] lg:leading-[calc(16/1440*var(--dw))]">
                                Replace
                            </p>
                        </div>
                    </DefaultButton>
                </button>
            )}
            {!photoUrl && (
                <button type="button" onClick={openFilePicker}>
                    <DefaultButton
                        width="w-[calc(144/412*100vw)] md:w-[calc(144/834*100vw)] lg:w-[calc(144/1440*var(--dw))]"
                        height="h-[calc(59/412*100vw)] md:h-[calc(59/834*100vw)] lg:h-[calc(59/1440*var(--dw))]"
                        outlineClassName="outline-none"
                        rounded="rounded-[calc(8/412*100vw)] md:rounded-[calc(8/834*100vw)] lg:rounded-[calc(8/1440*var(--dw))]"
                        className="self-center"
                    >
                        <div className="flex flex-col justify-center items-center gap-[calc(4/412*100vw)] md:gap-[calc(4/834*100vw)] lg:gap-[calc(4/1440*var(--dw))]">
                            <Upload
                                strokeWidth={2}
                                className="w-[calc(16/412*100vw)] h-auto text-white md:w-[calc(16/834*100vw)] lg:w-[calc(16/1440*var(--dw))]"
                            />
                            <p className="text-white font-quicksand font-semibold text-[calc(12/412*100vw)] leading-[calc(16/412*100vw)] tracking-wide md:text-[calc(12/834*100vw)] md:leading-[calc(16/834*100vw)] lg:text-[calc(12/1440*var(--dw))] lg:leading-[calc(16/1440*var(--dw))]">
                                Upload from Device
                            </p>
                        </div>
                    </DefaultButton>
                </button>
            )}
            </div>
            {isInvalidFileModalOpen && (
                <SnappyConfirmationModal
                    title="Invalid File"
                    message={(
                        <p>
                            Please upload an image file only.<br />
                            Accepted files: {ACCEPTED_IMAGE_LABEL}.
                        </p>
                    )}
                    confirmLabel="Got it"
                    onCancel={() => setIsInvalidFileModalOpen(false)}
                />
            )}
        </>
    );
}
