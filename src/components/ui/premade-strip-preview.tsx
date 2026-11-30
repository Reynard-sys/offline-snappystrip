"use client";

import type { PremadeStrip, StripMode } from "@/data/premade-strips";
import type { UploadedPhotoSlot } from "@/stores/photobooth-session-store";
import {
    getCoveredImageSize,
    getRenderedPhotoTransform,
} from "@/components/ui/uploaded-photo-frame";
import Image from "next/image";
import type React from "react";


type PremadeStripPreviewProps = {
    strip: PremadeStrip;
    photos: string[];
    uploadedPhotoSlots?: Array<UploadedPhotoSlot | null>;

    previewWidth?: number;
    mdPreviewWidth?: number;
    lgPreviewWidth?: number;
};

type PreviewWidths = {
    previewWidth: number;
    mdPreviewWidth: number;
    lgPreviewWidth: number;
};

const PREVIEW_WIDTHS_BY_MODE: Record<StripMode, PreviewWidths> = {
    "IG story": {
        previewWidth: 228,
        mdPreviewWidth: 210,
        lgPreviewWidth: 280,
    },
    "Standard 3": {
        previewWidth: 190,
        mdPreviewWidth: 172,
        lgPreviewWidth: 225,
    },
    "Standard 4": {
        previewWidth: 148,
        mdPreviewWidth: 128,
        lgPreviewWidth: 200,
    },
};

const getUploadedPhotoPreviewStyle = (
    photo: UploadedPhotoSlot,
    frameWidth: number,
    frameHeight: number,
): React.CSSProperties => {
    const { baseImageWidth, baseImageHeight } = getCoveredImageSize(
        photo.naturalWidth,
        photo.naturalHeight,
        frameWidth,
        frameHeight,
    );

    const renderedTransform = getRenderedPhotoTransform(
        photo,
        frameWidth,
        frameHeight,
    );

    return {
        width: `${(baseImageWidth / frameWidth) * 100}%`,
        height: `${(baseImageHeight / frameHeight) * 100}%`,

        left: `${50 + (renderedTransform.x / frameWidth) * 100}%`,
        top: `${50 + (renderedTransform.y / frameHeight) * 100}%`,

        transform: `
            translate(-50%, -50%)
            scale(${renderedTransform.scale})
        `,
    };
};

export default function PremadeStripPreview({
    strip,
    photos,
    uploadedPhotoSlots,
    previewWidth,
    mdPreviewWidth,
    lgPreviewWidth,
}: PremadeStripPreviewProps) {
    const modePreviewWidths = PREVIEW_WIDTHS_BY_MODE[strip.mode];
    const resolvedPreviewWidth = previewWidth ?? modePreviewWidths.previewWidth;
    const resolvedMdPreviewWidth = mdPreviewWidth ?? modePreviewWidths.mdPreviewWidth;
    const resolvedLgPreviewWidth = lgPreviewWidth ?? modePreviewWidths.lgPreviewWidth;

    return (
        <div
            className="
                relative
                overflow-hidden

                w-[var(--preview-mobile)]
                md:w-[var(--preview-tablet)]
                lg:w-[var(--preview-desktop)]
            "
            style={
                {
                    "--preview-mobile": `calc(${resolvedPreviewWidth}/412*100vw)`,
                    "--preview-tablet": `calc(${resolvedMdPreviewWidth}/834*100vw)`,
                    "--preview-desktop": `calc(${resolvedLgPreviewWidth}/1440*var(--dw))`,

                    aspectRatio: `${strip.width} / ${strip.height}`,
                } as React.CSSProperties
            }
            aria-label={`${strip.name} premade strip preview`}
        >
            {strip.slots.map((slot, index) => {
                const photo = photos[index];

                if (!photo) return null;

                const uploadedPhotoSlot =
                    uploadedPhotoSlots?.[index] ?? null;

                const uploadedPhotoStyle = uploadedPhotoSlot
                    ? getUploadedPhotoPreviewStyle(
                        uploadedPhotoSlot,
                        slot.width,
                        slot.height,
                    )
                    : undefined;

                return (
                    <div
                        key={`${strip.id}-slot-${index}`}
                        className="absolute overflow-hidden bg-white"
                        style={{
                            left: `${(slot.x / strip.width) * 100}%`,
                            top: `${(slot.y / strip.height) * 100}%`,
                            width: `${(slot.width / strip.width) * 100}%`,
                            height: `${(slot.height / strip.height) * 100}%`,

                            borderRadius: slot.radius
                                ? `${(slot.radius / slot.width) * 100}% / ${(slot.radius / slot.height) * 100
                                }%`
                                : undefined,

                            transform: slot.rotation
                                ? `rotate(${slot.rotation}deg)`
                                : undefined,
                        }}
                    >
                        <img
                            src={photo}
                            alt=""
                            style={uploadedPhotoStyle}
                            className={
                                uploadedPhotoStyle
                                    ? "absolute max-w-none select-none"
                                    : "h-full w-full object-cover"
                            }
                            draggable={false}
                        />
                    </div>
                );
            })}

            <Image
                src={strip.previewSrc}
                alt=""
                fill
                sizes={`
                    (min-width: 1024px) calc(${resolvedLgPreviewWidth}/1440*var(--dw)),
                    (min-width: 768px) calc(${resolvedMdPreviewWidth}/834*100vw),
                    calc(${resolvedPreviewWidth}/412*100vw)
                `}
                className="pointer-events-none object-contain"
            />
        </div>
    );
}
