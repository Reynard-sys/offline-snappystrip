import PreviewDesktop from "./preview-desktop";
import Image from "next/image";

type ModePreviewDesktopProps = {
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
        width: "w-[calc(240/1440*var(--dw))]",
        intrinsicWidth: 422,
        intrinsicHeight: 748,
    },
    "Standard 3": {
        src: "/ui/standard3-snappy-preview.webp",
        alt: "Standard 3 photo strip preview",
        width: "w-[calc(200/1440*var(--dw))]",
        intrinsicWidth: 362,
        intrinsicHeight: 844,
    },
    "Standard 4": {
        src: "/ui/standard4-snappy-preview.webp",
        alt: "Standard 4 photo strip preview",
        width: "w-[calc(150/1440*var(--dw))]",
        intrinsicWidth: 280,
        intrinsicHeight: 836,
    },
};

export default function ModePreviewDesktop({ selectedMode }: ModePreviewDesktopProps) {
    const resolvedMode = previewByMode[selectedMode] ? selectedMode : "IG story";
    return (
        <PreviewDesktop
            title="">
            <div className="relative flex h-full w-[calc(320/1440*var(--dw))] items-center justify-center">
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
        </PreviewDesktop>
    );
}