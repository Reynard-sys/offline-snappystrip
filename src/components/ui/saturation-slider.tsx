"use client";
import Image from "next/image";

type SaturationSliderProps = {
    value: number;
    onChange: (value: number) => void;
    baseColor: string;
    title?: string;
};

export default function SaturationSlider({ title, value, onChange, baseColor }: SaturationSliderProps) {
    const controlSize = "calc(42/412*100vw)";
    const clampedValue = Math.min(100, Math.max(0, value));

    const cleaned = baseColor.replace("#", "");
    const r = parseInt(cleaned.slice(0, 2) || "00", 16);
    const g = parseInt(cleaned.slice(2, 4) || "00", 16);
    const b = parseInt(cleaned.slice(4, 6) || "00", 16);
    const gray = Math.round(0.299 * r + 0.587 * g + 0.114 * b);

    const desaturated = `rgb(${gray}, ${gray}, ${gray})`;
    const saturated = `rgb(${r}, ${g}, ${b})`;

    return (
        <div className="w-[calc(323/412*100vw)] flex flex-col items-start gap-[calc(12/412*100vw)]">
            {title && (
                <h3 className="font-quicksand text-[calc(14/412*100vw)] font-bold text-[#4F4448] leading-[calc(16/412*100vw)] tracking-wide">
                    {title}
                </h3>
            )}
            <div className="relative w-[calc(323/412*100vw)] h-[calc(28/412*100vw)] flex items-center">
                <div
                    className="absolute w-full border-1 border-[#3D3538] h-[calc(12/412*100vw)] rounded-[calc(20/412*100vw)]"
                    style={{
                        background: `linear-gradient(90deg, ${desaturated}, ${saturated})`,
                    }}
                />
                <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={clampedValue}
                    onChange={(e) => onChange(Number(e.target.value))}
                    className="absolute z-20 w-full h-full opacity-0 cursor-pointer"
                />

                <div
                    className="absolute z-10 pointer-events-none shrink-0 mt-[calc(12/412*100vw)]"
                    style={{
                        width: controlSize,
                        height: controlSize,
                        left: `calc((${clampedValue} / 100) * (100% - ${controlSize}))`,
                    }}
                >
                    <Image
                        src="/ui/snappy-logo.webp"
                        alt=""
                        width={500}
                        height={24}
                        className="w-[calc(42/412*100vw)] h-auto"
                    />

                </div>
            </div>
        </div>
    );
}
