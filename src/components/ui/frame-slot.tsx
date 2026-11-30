"use client";

import HeartFrame from "@/components/ui/heart-frame";
import OvalFrame from "@/components/ui/oval-frame";
import StarFrame from "@/components/ui/star-frame";
import type { CSSProperties, ReactNode } from "react";

type FrameSlotProps = {
    shape: string;
    selectedMode: string;
    frameAspectRatio: number;
    backgroundColor?: string;
    borderColor: string;
    borderThickness: number;
    children?: ReactNode;
    className?: string;
    style?: CSSProperties;
};

const renderBasicShape = (
    backgroundColor: string,
    children?: ReactNode,
) => (
    <div className="absolute inset-0 overflow-hidden rounded-[calc(8/412*100vw)] bg-transparent">
        <div
            className="h-full w-full rounded-[inherit]"
            style={{ backgroundColor }}
        >
            {children}
        </div>
    </div>
);

export default function FrameSlot({
    shape,
    selectedMode,
    frameAspectRatio,
    backgroundColor = "#FFFFFF",
    borderColor,
    borderThickness,
    children,
    className = "",
    style,
}: FrameSlotProps) {
    const innerShapeStyle = borderThickness > 0
        ? ({
            inset: `${borderThickness}px`,
        } satisfies CSSProperties)
        : undefined;

    const renderShape = (
        fillColor: string,
        layerChildren?: ReactNode,
        layerStyle?: CSSProperties,
    ) => {
        if (shape === "Heart") {
            return (
                <HeartFrame
                    selectedMode={selectedMode}
                    backgroundColor={fillColor}
                    frameAspectRatio={frameAspectRatio}
                    frameWidth="100%"
                    className="absolute inset-0 h-full w-full"
                    style={layerStyle}
                >
                    {layerChildren}
                </HeartFrame>
            );
        }

        if (shape === "Star") {
            return (
                <StarFrame
                    selectedMode={selectedMode}
                    backgroundColor={fillColor}
                    frameAspectRatio={frameAspectRatio}
                    frameWidth="100%"
                    className="absolute inset-0 h-full w-full"
                    style={layerStyle}
                >
                    {layerChildren}
                </StarFrame>
            );
        }

        if (shape === "Circle") {
            return (
                <OvalFrame
                    backgroundColor={fillColor}
                    frameAspectRatio={frameAspectRatio}
                    frameWidth="100%"
                    className="absolute inset-0 h-full w-full"
                    style={layerStyle}
                >
                    {layerChildren}
                </OvalFrame>
            );
        }

        return (
            <div
                className="absolute inset-0"
                style={layerStyle}
            >
                {renderBasicShape(fillColor, layerChildren)}
            </div>
        );
    };

    return (
        <div
            className={`relative isolate h-full w-full overflow-visible ${className}`}
            style={style}
        >
            {renderShape(borderThickness > 0 ? borderColor : backgroundColor)}
            {borderThickness > 0
                ? renderShape(backgroundColor, children, innerShapeStyle)
                : renderShape(backgroundColor, children)}
        </div>
    );
}
