import type { CSSProperties, ReactNode } from "react";

export const HEART_FRAME_PATHS = {
    "IG story": {
        width: 924,
        height: 520,
        path: "M924 154.141C924 67.8769 817.966 0 687.305 0C581.798 0 492.547 46.6155 461.974 109.601C431.376 46.6237 342.125 1.62219 236.618 1.62219C105.931 1.62219 0 67.564 0 153.861C0 197.406 27.0541 228.17 70.5949 261.091L462.193 520L853.341 261.091C896.92 228.17 924 197.653 924 154.141Z",
    },
    standard: {
        width: 518,
        height: 333,
        path: "M518 98.7098C518 43.4673 458.557 0 385.308 0C326.16 0 276.125 29.8518 258.986 70.1869C241.832 29.8571 191.797 1.03883 132.649 1.03883C59.3855 1.03883 0 43.2669 0 98.5305C0 126.415 15.1667 146.116 39.5759 167.199L259.108 333L478.388 167.199C502.819 146.116 518 126.574 518 98.7098Z",
    },
} as const;

type HeartFrameProps = {
    selectedMode: string;
    backgroundColor?: string;
    strokeColor?: string;
    strokeWidth?: number;
    children?: ReactNode;
    className?: string;
    frameAspectRatio: number;
    frameWidth: number | string;
    style?: CSSProperties;
};

export default function HeartFrame({
    selectedMode,
    backgroundColor = "#FFFFFF",
    strokeColor = "transparent",
    strokeWidth = 0,
    children,
    className = "",
    frameAspectRatio,
    frameWidth,
    style,
}: HeartFrameProps) {
    const heartSpec =
        selectedMode === "IG story"
            ? HEART_FRAME_PATHS["IG story"]
            : HEART_FRAME_PATHS.standard;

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
                viewBox={`0 0 ${heartSpec.width} ${heartSpec.height}`}
                className="absolute inset-0 h-full w-full"
                aria-hidden="true"
                preserveAspectRatio="none"
            >
                <path
                    d={heartSpec.path}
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
