import type { CSSProperties, ReactNode } from "react";

export const STAR_FRAME_PATHS = {
    "IG story": {
        width: 925,
        height: 520,
        path: "M462.22 0L596.484 178.139L924.44 198.611L679.463 329.178L747.888 519.969L462.22 422.525L176.552 519.969L244.977 329.178L0 198.611L327.956 178.139L462.22 0Z",
    },
    standard: {
        width: 518,
        height: 333,
        path: "M259 0L334.233 114.084L518 127.195L380.73 210.813L419.071 333L259 270.594L98.9292 333L137.27 210.813L0 127.195L183.767 114.084L259 0Z",
    },
} as const;

type StarFrameProps = {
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

export default function StarFrame({
    selectedMode,
    backgroundColor = "#FFFFFF",
    strokeColor = "transparent",
    strokeWidth = 0,
    children,
    className = "",
    frameAspectRatio,
    frameWidth,
    style,
}: StarFrameProps) {
    const starSpec =
        selectedMode === "IG story"
            ? STAR_FRAME_PATHS["IG story"]
            : STAR_FRAME_PATHS.standard;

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
                viewBox={`0 0 ${starSpec.width} ${starSpec.height}`}
                className="absolute inset-0 h-full w-full"
                aria-hidden="true"
                preserveAspectRatio="none"
            >
                <path
                    d={starSpec.path}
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
