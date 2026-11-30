"use client";

import { useState } from "react";
import type { StripMode } from "@/data/premade-strips/types";

type PreviewWidths = Record<StripMode, number>;

type ModeSizedPreviewProps = {
    kind: "image" | "video";
    src: string;
    alt?: string;
    viewportBase: 412 | 834 | 1440;
    previewWidths: PreviewWidths;
    frameClassName: string;
    mediaClassName: string;
};

const outputAspectRatios: Record<StripMode, number> = {
    "IG story": 1080 / 1920,
    "Standard 3": 600 / 1400,
    "Standard 4": 600 / 1800,
};

function getClosestStripMode(width: number, height: number): StripMode {
    if (width <= 0 || height <= 0) return "IG story";

    const aspectRatio = width / height;
    let closestMode: StripMode = "IG story";

    for (const [mode, targetAspectRatio] of (
        Object.entries(outputAspectRatios) as Array<[StripMode, number]>
    )) {
        if (
            Math.abs(aspectRatio - targetAspectRatio)
            < Math.abs(aspectRatio - outputAspectRatios[closestMode])
        ) {
            closestMode = mode;
        }
    }

    return closestMode;
}

export default function ModeSizedPreview({
    kind,
    src,
    alt = "",
    viewportBase,
    previewWidths,
    frameClassName,
    mediaClassName,
}: ModeSizedPreviewProps) {
    const [stripMode, setStripMode] = useState<StripMode>("IG story");
    const mediaStyle = {
        width: `calc(${previewWidths[stripMode]}/${viewportBase}*100vw)`,
    };

    return (
        <div className={frameClassName}>
            {kind === "video" ? (
                <video
                    src={src}
                    controls
                    playsInline
                    preload="metadata"
                    onLoadedMetadata={(event) => {
                        setStripMode(getClosestStripMode(
                            event.currentTarget.videoWidth,
                            event.currentTarget.videoHeight,
                        ));
                    }}
                    style={mediaStyle}
                    className={mediaClassName}
                />
            ) : (
                // The signed R2 preview must bypass the Next image proxy.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                    src={src}
                    alt={alt}
                    onLoad={(event) => {
                        setStripMode(getClosestStripMode(
                            event.currentTarget.naturalWidth,
                            event.currentTarget.naturalHeight,
                        ));
                    }}
                    style={mediaStyle}
                    className={mediaClassName}
                />
            )}
        </div>
    );
}
