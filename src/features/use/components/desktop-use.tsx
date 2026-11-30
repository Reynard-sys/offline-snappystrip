import Image from "next/image";
import Link from "next/link";
import DefaultButton from "@/components/ui/default-button";
import ActionButton from "@/components/ui/action-button";
import { clearPendingSavedStripUse } from "@/lib/saved-strip-use-flow";

interface DesktopUseProps {
    onTakePhoto: () => void;
    onUploadImages: () => void;
}

export default function DesktopUse({ onTakePhoto, onUploadImages }: DesktopUseProps) {
    return (
        <section className="w-full flex relative h-[calc(995/1440*var(--dw))] justify-center overflow-hidden">
            <div className="flex flex-col justify-start items-center mt-[calc(44/1440*var(--dw))] gap-[calc(24/1440*var(--dw))]">
                <DefaultButton
                    width={"w-[calc(85/1440*var(--dw))]"}
                    height={"h-[calc(36/1440*var(--dw))]"}
                    className="absolute left-[calc(132/1440*var(--dw))]"
                >
                    <Link
                        href="/"
                        onClick={clearPendingSavedStripUse}
                        className="flex gap-[calc(4/1440*var(--dw))] justify-center items-center"
                    >
                        <p className="text-[#FEF7FF] font-quicksand font-bold text-[calc(12/1440*var(--dw))] leading-[calc(16/1440*var(--dw))] tracking-tight">
                            ←
                        </p>
                        <p className="text-[#FEF7FF] font-quicksand font-bold text-[calc(18/1440*var(--dw))] leading-[calc(16/1440*var(--dw))] tracking-wide">
                            Back
                        </p>
                    </Link>
                </DefaultButton>
                <div className="flex gap-[calc(80/1440*var(--dw))] items-center justify-center lef">
                    <Image
                        src="/ui/about-photobooth.webp"
                        alt="Photobooth Image"
                        width={500}
                        height={500}
                        priority
                        className="w-[calc(612/1440*var(--dw))] h-auto object-contain mt-[calc(96/1440*var(--dw))]"
                    />
                    <div className="flex flex-col gap-[calc(20/1440*var(--dw))] items-center justify-center">
                        <button
                            type="button"
                            onClick={onTakePhoto}
                            className="z-2"
                        >
                            <ActionButton
                                width="w-[calc(481/1440*var(--dw))]"
                                height="h-[calc(80/1440*var(--dw))]"
                                color="bg-[#3D568F]"
                                shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                            >
                                <h3 className="text-[calc(24/1440*var(--dw))] font-normal font-happy text-white [-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448] leading-8">
                                    Take a Photo
                                </h3>
                            </ActionButton>
                        </button>
                        <div className="flex gap-[calc(20/1440*var(--dw))] items-center justify-center">
                            <button
                                type="button"
                                onClick={onUploadImages}
                                className="z-2"
                            >
                                <ActionButton
                                    width="w-[calc(481/1440*var(--dw))]"
                                    height="h-[calc(80/1440*var(--dw))]"
                                    color="bg-[#3D568F]"
                                    shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                                >
                                    <h3 className="text-[calc(24/1440*var(--dw))] tracking-tight font-normal font-happy text-white [-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448] leading-8">
                                        Upload Images
                                    </h3>
                                </ActionButton>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
