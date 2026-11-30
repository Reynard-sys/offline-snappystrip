import Image from "next/image";
import Link from "next/link";
import DefaultButton from "@/components/ui/default-button";
import ActionButton from "@/components/ui/action-button";
import { clearPendingSavedStripUse } from "@/lib/saved-strip-use-flow";

interface TabletUseProps {
    onTakePhoto: () => void;
    onUploadImages: () => void;
}

export default function TabletUse({ onTakePhoto, onUploadImages }: TabletUseProps) {
    return (
        <section className="w-full flex relative h-[calc(995/834*100vw)] pb-[calc(120/834*100vw)] justify-center overflow-hidden">
            <div className="flex flex-col justify-start items-center mt-[calc(60/834*100vw)]">
                <DefaultButton
                    width={"w-[calc(100/834*100vw)]"}
                    height={"h-[calc(40/834*100vw)]"}
                    className="absolute left-[calc(36/834*100vw)]"
                >
                    <Link
                        href="/"
                        onClick={clearPendingSavedStripUse}
                        className="flex gap-[calc(4/834*100vw)] justify-center items-center"
                    >
                        <p className="text-[#FEF7FF] font-quicksand font-bold text-[calc(12/834*100vw)] leading-[calc(16/834*100vw)] tracking-tight">
                            ←
                        </p>
                        <p className="text-[#FEF7FF] font-quicksand font-semibold text-[calc(16/834*100vw)] leading-[calc(16/834*100vw)] tracking-wide">
                            Back
                        </p>
                    </Link>
                </DefaultButton>
                <Image
                    src="/ui/about-photobooth.webp"
                    alt="Photobooth Image"
                    width={500}
                    height={500}
                    priority
                    className="w-[calc(488/834*100vw)] h-auto object-contain mt-[calc(75/834*100vw)]"
                />
                <div className="flex flex-col gap-[calc(20/834*100vw)] items-center justify-center absolute mt-[calc(720/834*100vw)]">
                    <button
                        type="button"
                        onClick={onTakePhoto}
                        className="z-2"
                    >
                        <ActionButton
                            width="w-[calc(481/834*100vw)]"
                            height="h-[calc(67/834*100vw)]"
                            color="bg-[#3D568F]"
                            shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                        >
                            <h3 className="text-[calc(24/834*100vw)] font-normal font-happy text-white [-webkit-text-stroke:calc(1/834*100vw)_#4F4448] leading-8">
                                Take a Photo
                            </h3>
                        </ActionButton>
                    </button>
                    <button
                        type="button"
                        onClick={onUploadImages}
                        className="z-2"
                    >
                        <ActionButton
                            width="w-[calc(481/834*100vw)]"
                            height="h-[calc(67/834*100vw)]"
                            color="bg-[#3D568F]"
                            shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                        >
                            <h3 className="text-[calc(24/834*100vw)] font-normal font-happy text-white [-webkit-text-stroke:calc(1/834*100vw)_#4F4448] leading-8">
                                Upload Images
                            </h3>
                        </ActionButton>
                    </button>
                </div>
            </div>
        </section>
    );
}
