import type { CSSProperties, ReactNode } from "react";

type ShapeFrameProps = {
    backgroundColor?: string;
    strokeColor?: string;
    strokeWidth?: number;
    children?: ReactNode;
    className?: string;
    frameWidth: number | string;
    frameAspectRatio: number;
    style?: CSSProperties;
};

export default function OvalFrame({
    backgroundColor = "#FFFFFF",
    strokeColor = "transparent",
    strokeWidth = 0,
    children,
    className = "",
    frameWidth,
    frameAspectRatio,
    style,
}: ShapeFrameProps) {
    return (
        <div
            style={{
                ...style,
                width: typeof frameWidth === "number" ? `${frameWidth}px` : frameWidth,
                aspectRatio: frameAspectRatio,
            }}
            className={`relative overflow-hidden ${className}`}
        >
            <svg
                viewBox="0 0 100 100"
                className="absolute inset-0 h-full w-full"
                aria-hidden="true"
                preserveAspectRatio="none"
            >
                <ellipse
                    cx="50"
                    cy="50"
                    rx="46"
                    ry="46"
                    fill={backgroundColor}
                    stroke={strokeWidth > 0 ? strokeColor : "none"}
                    strokeWidth={strokeWidth}
                    vectorEffect="non-scaling-stroke"
                />
            </svg>
            {children}
        </div>
    );
}
