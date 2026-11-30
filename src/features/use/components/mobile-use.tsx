import Image from "next/image";
import Link from "next/link";
import DefaultButton from "@/components/ui/default-button";
import ActionButton from "@/components/ui/action-button";
import { clearPendingSavedStripUse } from "@/lib/saved-strip-use-flow";

interface MobileUseProps {
    onTakePhoto: () => void;
    onUploadImages: () => void;
}

export default function MobileUse({ onTakePhoto, onUploadImages }: MobileUseProps) {
    return (
        <section className="w-full flex relative h-[calc(730/412*100vw)] justify-center overflow-hidden">
            <div className="flex flex-col justify-start items-center mt-[calc(40/412*100vw)] gap-[calc(24/412*100vw)]">
                <DefaultButton
                    width={"w-[calc(82/412*100vw)]"}
                    height={"h-[calc(35/412*100vw)]"}
                    className="absolute left-[calc(28/412*100vw)]"
                >
                    <Link
                        href="/"
                        onClick={clearPendingSavedStripUse}
                        className="flex gap-1 justify-center items-center"
                    >
                        <p className="text-[#FEF7FF] font-quicksand font-bold text-[calc(10/412*100vw)] leading-[calc(16/412*100vw)] tracking-tight">
                            ←
                        </p>
                        <p className="text-[#FEF7FF] font-quicksand font-bold text-[calc(14/412*100vw)] leading-[calc(16/412*100vw)] tracking-wide">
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
                    className="w-[calc(328/412*100vw)] h-auto object-contain mt-[calc(75/412*100vw)]"
                />
                <div className="flex flex-col gap-[calc(16/412*100vw)] items-center justify-center absolute mt-[calc(508/412*100vw)]">
                    <button
                        type="button"
                        onClick={onTakePhoto}
                        className="z-2"
                    >
                        <ActionButton
                            width="w-[calc(344/412*100vw)]"
                            height="h-[calc(67/412*100vw)]"
                            color="bg-[#3D568F]"
                            shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_rgba(61,86,143,1),inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)]"
                        >
                            <h3 className="text-[calc(20/412*100vw)] font-normal font-happy text-white [-webkit-text-stroke:calc(1/412*100vw)_#4F4448] leading-8">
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
                            width="w-[calc(344/412*100vw)]"
                            height="h-[calc(67/412*100vw)]"
                            color="bg-[#3D568F]"
                            px="px-[calc(2/412*100vw)]"
                            shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_rgba(61,86,143,1),inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)]"
                        >
                            <h3 className="text-[calc(20/412*100vw)] font-normal font-happy text-white [-webkit-text-stroke:calc(1/412*100vw)_#4F4448] leading-8">
                                Upload Images
                            </h3>
                        </ActionButton>
                    </button>
                </div>
            </div>
        </section>
    );
}
