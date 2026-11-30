"use client";

import {
    type CSSProperties,
    type PointerEvent as ReactPointerEvent,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import type { PhotoTransform, UploadedPhotoSlot } from "@/stores/photobooth-session-store";

type FrameSize = {
    frameWidth: number;
    frameHeight: number;
};

type CoveredImageSize = {
    baseImageWidth: number;
    baseImageHeight: number;
};

type UploadedPhotoFrameProps = {
    photo: UploadedPhotoSlot;
    alt?: string;
    className?: string;
    imageSrc?: string;
    interactive?: boolean;
    onTransformChange?: (transform: PhotoTransform) => void;
    onFrameSizeChange?: (frameSize: FrameSize) => void;
};

const getDistance = (first: PointerEvent, second: PointerEvent) =>
    Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY);

export const getCoveredImageSize = (
    naturalWidth: number,
    naturalHeight: number,
    frameWidth: number,
    frameHeight: number,
): CoveredImageSize => {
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

export const clampPhotoTransform = (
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

export const getRenderedPhotoTransform = (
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

export const getUploadedPhotoImageStyle = (
    photo: UploadedPhotoSlot,
    currentFrameWidth: number,
    currentFrameHeight: number,
): CSSProperties => {
    const { baseImageWidth, baseImageHeight } = getCoveredImageSize(
        photo.naturalWidth,
        photo.naturalHeight,
        currentFrameWidth,
        currentFrameHeight,
    );
    const renderedTransform = getRenderedPhotoTransform(photo, currentFrameWidth, currentFrameHeight);

    return {
        width: baseImageWidth,
        height: baseImageHeight,
        transform: `translate(-50%, -50%) translate(${renderedTransform.x}px, ${renderedTransform.y}px) scale(${renderedTransform.scale})`,
    };
};

export default function UploadedPhotoFrame({
    photo,
    alt = "Uploaded preview",
    className = "",
    imageSrc,
    interactive = false,
    onTransformChange,
    onFrameSizeChange,
}: UploadedPhotoFrameProps) {
    const frameRef = useRef<HTMLDivElement | null>(null);
    const activePointersRef = useRef<Map<number, PointerEvent>>(new Map());
    const gestureRef = useRef<{
        transform: PhotoTransform;
        centerX: number;
        centerY: number;
        distance: number;
    } | null>(null);
    const [frameSize, setFrameSize] = useState<FrameSize>({
        frameWidth: photo.frameWidth,
        frameHeight: photo.frameHeight,
    });
    const [measured, setMeasured] = useState(false);
    const onFrameSizeChangeRef = useRef(onFrameSizeChange);

    useEffect(() => {
        onFrameSizeChangeRef.current = onFrameSizeChange;
    }, [onFrameSizeChange]);

    useEffect(() => {
        const frame = frameRef.current;

        if (!frame) return;

        const updateFrameSize = () => {
            const rect = frame.getBoundingClientRect();
            const nextFrameSize = {
                frameWidth: rect.width,
                frameHeight: rect.height,
            };

            if (nextFrameSize.frameWidth <= 0 || nextFrameSize.frameHeight <= 0) return;

            setFrameSize(nextFrameSize);
            setMeasured(true);
            onFrameSizeChangeRef.current?.(nextFrameSize);
        };
        const resizeObserver = new ResizeObserver(updateFrameSize);

        updateFrameSize();
        resizeObserver.observe(frame);

        return () => resizeObserver.disconnect();
    }, []);

    useEffect(() => {
        activePointersRef.current.clear();
        gestureRef.current = null;
    }, [photo.id]);

    const renderedTransform = useMemo(
        () => getRenderedPhotoTransform(photo, frameSize.frameWidth, frameSize.frameHeight),
        [frameSize.frameHeight, frameSize.frameWidth, photo],
    );

    const imageStyle = useMemo(
        () => getUploadedPhotoImageStyle(photo, frameSize.frameWidth, frameSize.frameHeight),
        [frameSize.frameHeight, frameSize.frameWidth, photo],
    );

    const commitTransform = (transform: PhotoTransform) => {
        const nextTransform = clampPhotoTransform(
            transform,
            photo.naturalWidth,
            photo.naturalHeight,
            frameSize.frameWidth,
            frameSize.frameHeight,
        );

        onTransformChange?.(nextTransform);

        return nextTransform;
    };

    const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
        if (!interactive) return;

        event.currentTarget.setPointerCapture(event.pointerId);
        activePointersRef.current.set(event.pointerId, event.nativeEvent);

        const pointers = Array.from(activePointersRef.current.values());

        if (pointers.length >= 2) {
            const [first, second] = pointers;

            gestureRef.current = {
                transform: renderedTransform,
                centerX: (first.clientX + second.clientX) / 2,
                centerY: (first.clientY + second.clientY) / 2,
                distance: getDistance(first, second),
            };
        } else {
            gestureRef.current = {
                transform: renderedTransform,
                centerX: event.clientX,
                centerY: event.clientY,
                distance: 0,
            };
        }
    };

    const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
        if (!interactive || !gestureRef.current || !activePointersRef.current.has(event.pointerId)) {
            return;
        }

        activePointersRef.current.set(event.pointerId, event.nativeEvent);

        const pointers = Array.from(activePointersRef.current.values());
        const gesture = gestureRef.current;

        if (pointers.length >= 2) {
            const [first, second] = pointers;
            const centerX = (first.clientX + second.clientX) / 2;
            const centerY = (first.clientY + second.clientY) / 2;
            const distance = getDistance(first, second);
            const scaleDelta = gesture.distance > 0 ? distance / gesture.distance : 1;

            commitTransform({
                x: gesture.transform.x + centerX - gesture.centerX,
                y: gesture.transform.y + centerY - gesture.centerY,
                scale: gesture.transform.scale * scaleDelta,
            });

            return;
        }

        const [pointer] = pointers;

        commitTransform({
            ...gesture.transform,
            x: gesture.transform.x + pointer.clientX - gesture.centerX,
            y: gesture.transform.y + pointer.clientY - gesture.centerY,
        });
    };

    const handlePointerEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
        if (!interactive) return;

        activePointersRef.current.delete(event.pointerId);

        const pointers = Array.from(activePointersRef.current.values());

        if (pointers.length >= 2) {
            const [first, second] = pointers;

            gestureRef.current = {
                transform: renderedTransform,
                centerX: (first.clientX + second.clientX) / 2,
                centerY: (first.clientY + second.clientY) / 2,
                distance: getDistance(first, second),
            };
        } else if (pointers.length === 1) {
            const [pointer] = pointers;

            gestureRef.current = {
                transform: renderedTransform,
                centerX: pointer.clientX,
                centerY: pointer.clientY,
                distance: 0,
            };
        } else {
            gestureRef.current = null;
        }
    };

    return (
        <div
            ref={frameRef}
            className={`relative overflow-hidden aspect-video ${interactive ? "touch-none cursor-grab active:cursor-grabbing" : ""} ${className}`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
        >
            <img
                src={imageSrc ?? photo.src}
                alt={alt}
                draggable={false}
                style={measured ? imageStyle : undefined}
                className={measured
                    ? "absolute left-1/2 top-1/2 max-w-none select-none"
                    : "absolute inset-0 w-full h-full object-cover select-none"
                }
            />
        </div>
    );
}
