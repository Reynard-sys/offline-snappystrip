import PreviewTablet from "./preview-tablet";
import Image from "next/image";

type ModePreviewTabletProps = {
    selectedMode: string;
}
const previewByMode: Record<
    string,
    {
        src: string;
        alt: string;
        width: string;
        intrinsicWidth: number;
        intrinsicHeight: number;
    }
> = {
    "IG story": {
        src: "/ui/ig-snappy-preview.webp",
        alt: "IG story photo strip preview",
        width: "w-[calc(190/834*100vw)]",
        intrinsicWidth: 422,
        intrinsicHeight: 748,
    },
    "Standard 3": {
        src: "/ui/standard3-snappy-preview.webp",
        alt: "Standard 3 photo strip preview",
        width: "w-[calc(170/834*100vw)]",
        intrinsicWidth: 362,
        intrinsicHeight: 844,
    },
    "Standard 4": {
        src: "/ui/standard4-snappy-preview.webp",
        alt: "Standard 4 photo strip preview",
        width: "w-[calc(128/834*100vw)]",
        intrinsicWidth: 280,
        intrinsicHeight: 836,
    },
};

export default function ModePreviewTablet({ selectedMode }: ModePreviewTabletProps) {
    const resolvedMode = previewByMode[selectedMode] ? selectedMode : "IG story";
    return (
        <PreviewTablet
            title="">
            <div className="relative flex h-full w-[calc(250/834*100vw)] items-center justify-center">
                {Object.entries(previewByMode).map(([mode, preview]) => {
                    const isActive = mode === resolvedMode;

                    return (
                        <Image
                            key={mode}
                            src={preview.src}
                            alt={isActive ? preview.alt : ""}
                            aria-hidden={!isActive}
                            width={preview.intrinsicWidth}
                            height={preview.intrinsicHeight}
                            loading="eager"
                            unoptimized
                            className={`absolute h-auto object-contain ${preview.width} ${isActive ? "visible" : "invisible"}`}
                        />
                    );
                })}
            </div>
        </PreviewTablet>
    );
}