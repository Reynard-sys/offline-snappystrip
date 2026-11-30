import Preview from "./preview";
import Image from "next/image";

type ModePreviewProps = {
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
        width: "w-[calc(210/412*100vw)]",
        intrinsicWidth: 422,
        intrinsicHeight: 748,
    },
    "Standard 3": {
        src: "/ui/standard3-snappy-preview.webp",
        alt: "Standard 3 photo strip preview",
        width: "w-[calc(188/412*100vw)]",
        intrinsicWidth: 362,
        intrinsicHeight: 844,
    },
    "Standard 4": {
        src: "/ui/standard4-snappy-preview.webp",
        alt: "Standard 4 photo strip preview",
        width: "w-[calc(148/412*100vw)]",
        intrinsicWidth: 280,
        intrinsicHeight: 836,
    },
};

export default function ModePreview({ selectedMode }: ModePreviewProps) {
    const resolvedMode = previewByMode[selectedMode] ? selectedMode : "IG story";

    return (
        <Preview
            title="">
            <div className="relative flex h-full w-[calc(250/412*100vw)] items-center justify-center">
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
        </Preview>
    );
}
