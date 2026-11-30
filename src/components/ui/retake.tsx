import DefaultButton from "./default-button";
import Image from "next/image";
import { RotateCw } from "lucide-react";

type RetakeProps = {
    photoUrl?: string;
    width?: string;
    aspectRatio?: number;
    onRetake?: () => void;
};

export default function Retake({
    photoUrl,
    width = "w-[calc(350/412*100vw)] md:w-[calc(566/834*100vw)] lg:w-[calc(728/1440*var(--dw))]",
    aspectRatio = 16 / 9,
    onRetake,
}: RetakeProps) {
    return (
        <div
            style={{ aspectRatio: String(aspectRatio) }}
            className={`${width} relative overflow-hidden border-[calc(2/412*100vw)] md:border-[calc(4/834*100vw)] lg:border-[calc(4/1440*var(--dw))] border-[#4F4448] bg-white`}
        >
            {photoUrl && (
                <Image
                    src={photoUrl}
                    alt="Captured shot"
                    fill
                    unoptimized
                    sizes="calc(350/412*100vw) md:calc(566/834*100vw) lg:calc(728/1440*var(--dw))"
                    className="object-cover"
                />
            )}

            <button
                type="button"
                onClick={onRetake}
                className="absolute right-[calc(10/412*100vw)] md:right-[calc(10/834*100vw)] lg:right-[calc(18/1440*var(--dw))] top-[calc(5/412*100vw)] md:top-[calc(5/834*100vw)] lg:top-[calc(16/1440*var(--dw))] z-10"
            >
                <DefaultButton
                    width="w-[calc(77/412*100vw)] md:w-[calc(86/834*100vw)] lg:w-[calc(114/1440*var(--dw))]"
                    height="h-[calc(25/412*100vw)] md:h-[calc(28/834*100vw)] lg:h-[calc(37/1440*var(--dw))]"
                    outlineClassName="outline-none"
                >
                    <div className="flex justify-center items-center gap-[calc(5/412*100vw)] md:gap-[calc(5/834*100vw)] lg:gap-[calc(5/1440*var(--dw))]">
                        <RotateCw
                            strokeWidth={2}
                            className="w-[calc(12/412*100vw)] md:w-[calc(14/834*100vw)] lg:w-[calc(14/1440*var(--dw))] h-auto text-white"
                        />
                        <p className="text-white font-quicksand font-semibold text-[calc(10/412*100vw)] md:text-[calc(14/834*100vw)] lg:text-[calc(14/1440*var(--dw))] leading-[calc(16/412*100vw)] md:leading-[calc(16/834*100vw)] lg:leading-[calc(16/1440*var(--dw))] tracking-wide">
                            Retake
                        </p>
                    </div>
                </DefaultButton>
            </button>
        </div>
    );
}
