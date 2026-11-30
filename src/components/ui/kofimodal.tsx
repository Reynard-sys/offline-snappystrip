"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import ActionButton from "./action-button";

type KofiModalProps = {
    onClose: () => void;
};

export default function KofiModal({ onClose }: KofiModalProps) {
    const closeButtonRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        const originalOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        closeButtonRef.current?.focus();

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                onClose();
            }
        };

        document.addEventListener("keydown", handleKeyDown);

        return () => {
            document.body.style.overflow = originalOverflow;
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [onClose]);

    // Same height as the bank QR view, plus a bit more for the second button
    const modalHeightClass = "h-[calc(650/412*100vw)] md:h-[calc(990/834*100vw)] lg:h-[calc(720/1440*var(--dw))]";

    return (
        <div
            className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                    onClose();
                }
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label="Ko-fi Options"
                className={`w-[calc(385/412*100vw)] md:w-[calc(626/834*100vw)] lg:w-[calc(626/1440*var(--dw))] ${modalHeightClass} bg-slate-100 border border-[#3b3538] rounded-[calc(8/412*100vw)] md:rounded-[calc(8/834*100vw)] lg:rounded-[calc(8/1440*var(--dw))] overflow-hidden relative flex flex-col shadow-[0px_0px_4px_0px_rgba(0,0,0,0.50)]`}
            >
                <div className="flex-1 flex flex-col items-center justify-start relative w-full h-full pb-[calc(20/412*100vw)] md:pb-[calc(32/834*100vw)] lg:pb-[calc(32/1440*var(--dw))]">
                    <div className="flex flex-col items-center justify-start gap-[calc(8/412*100vw)] md:gap-[calc(16/834*100vw)] lg:gap-[calc(16/1440*var(--dw))] relative z-10 p-[calc(16/412*100vw)] lg:p-[calc(54/1440*var(--dw))] w-full">
                        <Image
                            src="/ui/snappy-logo.webp"
                            alt="Snappy Logo"
                            width={500}
                            height={500}
                            className="w-[calc(93/412*100vw)] md:w-[calc(140/834*100vw)] lg:w-[calc(80/1440*var(--dw))] h-auto object-contain lg:mt-[calc(-20/1440*var(--dw))]"
                        />
                        <Image
                            src="/ui/buy-kofi.webp"
                            alt="Buy Kofi"
                            width={500}
                            height={500}
                            className="w-[calc(220/412*100vw)] md:w-[calc(250/834*100vw)] lg:w-[calc(200/1440*var(--dw))] h-auto object-contain "
                        />
                        <p className="font-quicksand text-[calc(14/412*100vw)] md:text-[calc(18/834*100vw)] lg:text-[calc(16/1440*var(--dw))] font-bold text-[#3D3538] mt-[calc(-4/412*100vw)] md:mt-[calc(-16/834*100vw)] lg:mt-[calc(-16/1440*var(--dw))] text-center">
                            Every contribution counts. Click our<br className="md:hidden" /> ko-fi account to proceed
                        </p>
                        <div className="relative flex items-center justify-center w-[calc(260/412*100vw)] h-[calc(260/412*100vw)] md:w-[calc(420/834*100vw)] md:h-[calc(420/834*100vw)] lg:w-[calc(300/1440*var(--dw))] lg:h-[calc(300/1440*var(--dw))] mt-[calc(8/412*100vw)] md:mt-[calc(16/834*100vw)] lg:mt-[calc(12/1440*var(--dw))]">
                            <Image
                                src="/ui/qr-bg.webp"
                                alt="QR Background"
                                fill
                                priority
                                className="object-contain"
                            />
                            <div className="relative z-10 w-[75%] h-[75%] flex items-center justify-center bg-white rounded-[calc(8/412*100vw)] lg:rounded-[calc(8/1440*var(--dw))] shadow-md overflow-hidden">
                                <Image
                                    src="/ui/kofi.png"
                                    alt="Ko-fi QR Code"
                                    fill
                                    priority
                                    className="object-contain p-2"
                                />
                            </div>
                        </div>
                    </div>

                    <div className="mt-auto flex flex-col items-center justify-center gap-[calc(12/412*100vw)] md:gap-[calc(16/834*100vw)] lg:gap-[calc(16/1440*var(--dw))] w-full relative z-20 lg:mt-[calc(-40/1440*var(--dw))]">
                        <a href="https://ko-fi.com/snappystrip08" target="_blank" rel="noopener noreferrer" className="block relative z-20">
                            <ActionButton
                                width="w-[calc(316/412*100vw)] md:w-[calc(466/834*100vw)] lg:w-[calc(466/1440*var(--dw))]"
                                height="h-[calc(48/412*100vw)] md:h-[calc(68/834*100vw)] lg:h-[calc(56/1440*var(--dw))]"
                                color="bg-[#3D568F]"
                                shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_rgba(61,86,143,1),inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)] md:shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                            >
                                <div className="flex flex-row items-center justify-center gap-[calc(8/412*100vw)] md:gap-[calc(8/834*100vw)]">
                                    <Image
                                        src="/ui/team-coffee.webp"
                                        alt="Coffee"
                                        width={500}
                                        height={500}
                                        className="w-[calc(24/412*100vw)] md:w-[calc(36/834*100vw)] lg:w-[calc(32/1440*var(--dw))] h-auto object-contain"
                                    />
                                    <h3 className="text-[calc(16/412*100vw)] md:text-[calc(24/834*100vw)] lg:text-[calc(20/1440*var(--dw))] font-normal font-happy text-white [-webkit-text-stroke:calc(1/412*100vw)_#4F4448] md:[-webkit-text-stroke:calc(1/834*100vw)_#4F4448] lg:[-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448] leading-8">
                                        Go to Ko-fi
                                    </h3>
                                </div>
                            </ActionButton>
                        </a>
                        <button type="button" onClick={onClose} ref={closeButtonRef}>
                            <ActionButton
                                width="w-[calc(316/412*100vw)] md:w-[calc(466/834*100vw)] lg:w-[calc(466/1440*var(--dw))]"
                                height="h-[calc(40/412*100vw)] md:h-[calc(68/834*100vw)] lg:h-[calc(56/1440*var(--dw))]"
                                color="bg-[#FABAC8]"
                                shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_rgba(61,86,143,1),inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)] md:shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                            >
                                <div className="flex flex-row items-center justify-center gap-[calc(8/412*100vw)] md:gap-[calc(8/834*100vw)]">
                                    <h3 className="text-[calc(16/412*100vw)] md:text-[calc(24/834*100vw)] lg:text-[calc(20/1440*var(--dw))] font-normal font-happy text-white [-webkit-text-stroke:calc(1/412*100vw)_#4F4448] md:[-webkit-text-stroke:calc(1/834*100vw)_#4F4448] lg:[-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448] leading-8">
                                        Exit
                                    </h3>
                                </div>
                            </ActionButton>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
