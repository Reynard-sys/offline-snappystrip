"use client";

import { type ChangeEvent, useEffect, useRef, useState } from "react";
import DefaultButton from "./default-button";
import { RotateCw, Upload, CircleCheck } from "lucide-react";
import PinchResizeButton from "./pinch-resize";
import { ACCEPTED_IMAGE_LABEL, isAcceptedImageFile } from "@/lib/accepted-image-file";
import SnappyConfirmationModal from "./snappy-confirmation-modal";
import { optimizeUploadedImage } from "@/lib/optimize-uploaded-image";

const MAX_UPLOAD_SIZE_BYTES = 5 * 1024 * 1024;

type PhotoTransform = {
    x: number;
    y: number;
    scale: number;
};

type CreateUploadProps = {
    photoUrl?: string;
    initialTransform?: PhotoTransform;
    controlledScale?: number;
    maxScale?: number;
    className?: string;
    selectedMode?: string;
    frameClassName?: string;
    onUpload?: (file: File) => void;
    onEditingChange?: (isEditing: boolean) => void;
    onTransformChange?: (transform: PhotoTransform) => void;
};

const frameByMode: Record<string, string> = {
    "IG story": "aspect-[9/16] w-[calc(360/412*100vw)] md:w-[calc(360/834*100vw)] lg:w-[calc(410/1440*var(--dw))]",
    "Standard 3": "aspect-[3/7] w-[calc(274/412*100vw)] md:w-[calc(274/834*100vw)] lg:w-[calc(311/1440*var(--dw))]",
    "Standard 4": "aspect-[1/3] w-[calc(212/412*100vw)] md:w-[calc(212/834*100vw)] lg:w-[calc(244/1440*var(--dw))]",
};

const clampTransform = (
    transform: PhotoTransform,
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
    const scale = Math.min(maxScale, Math.max(1, transform.scale));

    const imageWidth = naturalWidth * coverScale * scale;
    const imageHeight = naturalHeight * coverScale * scale;

    const maxX = Math.max(0, (imageWidth - frameWidth) / 2);
    const maxY = Math.max(0, (imageHeight - frameHeight) / 2);

    return {
        x: Math.min(maxX, Math.max(-maxX, transform.x)),
        y: Math.min(maxY, Math.max(-maxY, transform.y)),
        scale,
    };
};

export default function CreateUpload({
    photoUrl,
    initialTransform,
    controlledScale,
    maxScale = Number.POSITIVE_INFINITY,
    className = "",
    selectedMode = "IG story",
    frameClassName,
    onUpload,
    onEditingChange,
    onTransformChange,
}: CreateUploadProps) {
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const frameRef = useRef<HTMLDivElement | null>(null);

    const [isEditing, setIsEditing] = useState(false);
    const [isInvalidFileModalOpen, setIsInvalidFileModalOpen] = useState(false);
    const [isFileTooLargeModalOpen, setIsFileTooLargeModalOpen] = useState(false);
    const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 });
    const [frameSize, setFrameSize] = useState({ width: 0, height: 0 });
    const [transform, setTransform] = useState<PhotoTransform>({ x: 0, y: 0, scale: 1 });

    const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
    const dragStartRef = useRef<{ x: number; y: number; startX: number; startY: number } | null>(null);
    const pinchStartRef = useRef<{ distance: number; scale: number } | null>(null);

    const resolvedFrame =
        frameClassName ?? frameByMode[selectedMode] ?? frameByMode["IG story"];

    useEffect(() => {
        const frame = frameRef.current;
        if (!frame) return;

        const updateFrameSize = () => {
            const rect = frame.getBoundingClientRect();

            if (rect.width > 0 && rect.height > 0) {
                setFrameSize({
                    width: rect.width,
                    height: rect.height,
                });
            }
        };

        updateFrameSize();

        const resizeObserver = new ResizeObserver(updateFrameSize);
        resizeObserver.observe(frame);

        return () => resizeObserver.disconnect();
    }, [selectedMode]);

    useEffect(() => {
        if (!photoUrl) {
            const resetTransform = window.setTimeout(() => {
                setTransform({ x: 0, y: 0, scale: 1 });
            }, 0);

            return () => window.clearTimeout(resetTransform);
        }

        const image = new window.Image();

        image.onload = () => {
            setNaturalSize({
                width: image.naturalWidth,
                height: image.naturalHeight,
            });

            setTransform(initialTransform ?? { x: 0, y: 0, scale: 1 });
        };

        image.src = photoUrl;
    }, [initialTransform, photoUrl]);

    const clampedTransform = clampTransform(
        controlledScale === undefined
            ? transform
            : { ...transform, scale: controlledScale },
        naturalSize.width,
        naturalSize.height,
        frameSize.width,
        frameSize.height,
        maxScale,
    );

    const coverScale =
        naturalSize.width > 0 && naturalSize.height > 0
            ? Math.max(frameSize.width / naturalSize.width, frameSize.height / naturalSize.height)
            : 1;

    const imageWidth = naturalSize.width * coverScale * clampedTransform.scale;
    const imageHeight = naturalSize.height * coverScale * clampedTransform.scale;

    const openFilePicker = () => {
        fileInputRef.current?.click();
    };

    const updateEditing = (nextIsEditing: boolean) => {
        setIsEditing(nextIsEditing);
        onEditingChange?.(nextIsEditing);
    };

    const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];

        if (!file) return;

        if (!isAcceptedImageFile(file)) {
            setIsInvalidFileModalOpen(true);
            event.target.value = "";
            return;
        }

        let uploadFile = file;

        try {
            const optimized = await optimizeUploadedImage(file);
            uploadFile = optimized.file;
        } catch {
        }

        if (uploadFile.size > MAX_UPLOAD_SIZE_BYTES) {
            setIsFileTooLargeModalOpen(true);
            event.target.value = "";
            return;
        }

        onUpload?.(uploadFile);
        updateEditing(false);
        setTransform({ x: 0, y: 0, scale: 1 });

        event.target.value = "";
    };

    const commitTransform = (nextTransform: PhotoTransform) => {
        const next = clampTransform(
            nextTransform,
            naturalSize.width,
            naturalSize.height,
            frameSize.width,
            frameSize.height,
            maxScale,
        );

        setTransform(next);
        onTransformChange?.(next);
    };

    const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
        if (!isEditing) return;

        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);

        activePointersRef.current.set(event.pointerId, {
            x: event.clientX,
            y: event.clientY,
        });

        const pointers = Array.from(activePointersRef.current.values());

        if (pointers.length >= 2) {
            const [first, second] = pointers;

            const distance = Math.hypot(first.x - second.x, first.y - second.y);

            pinchStartRef.current = {
                distance,
                scale: clampedTransform.scale,
            };

            dragStartRef.current = null;
        } else {
            dragStartRef.current = {
                x: event.clientX,
                y: event.clientY,
                startX: clampedTransform.x,
                startY: clampedTransform.y,
            };

            pinchStartRef.current = null;
        }
    };

    const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
        if (!isEditing || !activePointersRef.current.has(event.pointerId)) return;

        event.preventDefault();

        activePointersRef.current.set(event.pointerId, {
            x: event.clientX,
            y: event.clientY,
        });

        const pointers = Array.from(activePointersRef.current.values());

        if (pointers.length >= 2 && pinchStartRef.current) {
            const [first, second] = pointers;

            const distance = Math.hypot(first.x - second.x, first.y - second.y);
            const scaleDelta = distance / pinchStartRef.current.distance;

            commitTransform({
                ...clampedTransform,
                scale: pinchStartRef.current.scale * scaleDelta,
            });

            return;
        }

        if (dragStartRef.current) {
            const dx = event.clientX - dragStartRef.current.x;
            const dy = event.clientY - dragStartRef.current.y;

            commitTransform({
                ...clampedTransform,
                x: dragStartRef.current.startX + dx,
                y: dragStartRef.current.startY + dy,
            });
        }
    };

    const handlePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
        if (!isEditing) return;

        activePointersRef.current.delete(event.pointerId);

        if (activePointersRef.current.size === 0) {
            dragStartRef.current = null;
            pinchStartRef.current = null;
        }
    };

    return (
        <>
            <div
                ref={frameRef}
                className={`relative flex items-center justify-center ${resolvedFrame} overflow-hidden border sm:border-[calc(1.5/412*100vw)] md:border border-[#4F4448] bg-white ${className}`}
            >
            <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
            />

            {photoUrl && (
                <div
                    className={`absolute inset-0 overflow-hidden ${isEditing ? "z-[4] touch-none cursor-grab active:cursor-grabbing" : ""
                        }`}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerCancel={handlePointerUp}
                >
                    <img
                        src={photoUrl}
                        alt="Uploaded Design"
                        draggable={false}
                        className="absolute left-1/2 top-1/2 max-w-none select-none"
                        style={{
                            width: imageWidth,
                            height: imageHeight,
                            transform: `translate(-50%, -50%) translate(${clampedTransform.x}px, ${clampedTransform.y}px)`,
                        }}
                    />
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
                    className="absolute bottom-[calc(8/412*100vw)] md:bottom-[calc(8/834*100vw)] lg:bottom-[calc(8/1440*var(--dw))] left-1/2 z-10 -translate-x-1/2"
                >
                    <DefaultButton
                        width="w-[calc(92/412*100vw)] md:w-[calc(92/834*100vw)] lg:w-[calc(92/1440*var(--dw))]"
                        height="h-[calc(36/412*100vw)] md:h-[calc(36/834*100vw)] lg:h-[calc(36/1440*var(--dw))]"
                        outlineClassName="outline-none"
                    >
                        <div className="flex items-center justify-center gap-[calc(5/412*100vw)] md:gap-[calc(5/834*100vw)] lg:gap-[calc(5/1440*var(--dw))]">
                            <CircleCheck
                                strokeWidth={2}
                                className="h-auto w-[calc(12/412*100vw)] md:w-[calc(12/834*100vw)] lg:w-[calc(12/1440*var(--dw))] text-white"
                            />
                            <p className="font-quicksand text-[calc(12/412*100vw)] md:text-[calc(12/834*100vw)] lg:text-[calc(12/1440*var(--dw))] font-semibold leading-[calc(16/412*100vw)] md:leading-[calc(16/834*100vw)] lg:leading-[calc(16/1440*var(--dw))] tracking-wide text-white">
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
                    className="absolute right-[calc(10/412*100vw)] md:right-[calc(10/834*100vw)] lg:right-[calc(10/1440*var(--dw))] top-[calc(5/412*100vw)] md:top-[calc(10/834*100vw)] lg:top-[calc(10/1440*var(--dw))] z-10"
                >
                    <DefaultButton
                        width="w-[calc(77/412*100vw)] md:w-[calc(86/834*100vw)] lg:w-[calc(86/1440*var(--dw))]"
                        height="h-[calc(25/412*100vw)] md:h-[calc(28/834*100vw)] lg:h-[calc(28/1440*var(--dw))]"
                        outlineClassName="outline-none"
                    >
                        <div className="flex justify-center items-center gap-[calc(5/412*100vw)] md:gap-[calc(5/834*100vw)] lg:gap-[calc(5/1440*var(--dw))]">
                            <RotateCw
                                strokeWidth={2}
                                className="w-[calc(12/412*100vw)] md:w-[calc(12/834*100vw)] lg:w-[calc(12/1440*var(--dw))] h-auto text-white"
                            />
                            <p className="text-white font-quicksand font-semibold text-[calc(10/412*100vw)] md:text-[calc(14/834*100vw)] lg:text-[calc(14/1440*var(--dw))] leading-[calc(16/412*100vw)] md:leading-[calc(16/834*100vw)] lg:leading-[calc(16/1440*var(--dw))] tracking-wide">
                                Replace
                            </p>
                        </div>
                    </DefaultButton>
                </button>
            )}

            {!photoUrl && (
                <button type="button" onClick={openFilePicker}>
                    <DefaultButton
                        width="w-[calc(144/412*100vw)] md:w-[calc(147/834*100vw)] lg:w-[calc(147/1440*var(--dw))]"
                        height="h-[calc(59/412*100vw)] md:h-[calc(59/834*100vw)] lg:h-[calc(59/1440*var(--dw))]"
                        outlineClassName="outline-none"
                        rounded="rounded-[calc(8/412*100vw)] md:rounded-[calc(8/834*100vw)] lg:rounded-[calc(8/1440*var(--dw))]"
                    >
                        <div className="flex flex-col items-center justify-center gap-[calc(4/412*100vw)] md:gap-[calc(4/834*100vw)] lg:gap-[calc(4/1440*var(--dw))]">
                            <Upload
                                strokeWidth={2}
                                className="h-auto w-[calc(16/412*100vw)] md:w-[calc(16/834*100vw)] lg:w-[calc(16/1440*var(--dw))] text-white"
                            />
                            <p className="font-quicksand text-[calc(12/412*100vw)] md:text-[calc(12/834*100vw)] lg:text-[calc(12/1440*var(--dw))] font-semibold leading-[calc(16/412*100vw)] md:leading-[calc(16/834*100vw)] lg:leading-[calc(16/1440*var(--dw))] tracking-wide text-white">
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
            {isFileTooLargeModalOpen && (
                <SnappyConfirmationModal
                    title="File Too Large"
                    message={(
                        <p>
                            Upload failed. Please choose a photo 5 MB or smaller.
                        </p>
                    )}
                    confirmLabel="Got it"
                    onCancel={() => setIsFileTooLargeModalOpen(false)}
                />
            )}
        </>
    );
}
