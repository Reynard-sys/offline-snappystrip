"use client";

import DefaultButton from "./default-button";
import { X, QrCode, ArrowLeft } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import ActionButton from "./action-button";

type BankModalProps = {
    onClose: () => void;
};

type BankType = "GCash" | "Maya" | "MariBank" | null;

const QR_IMAGES: Record<NonNullable<BankType>, string> = {
    GCash: "/ui/gcash-qr.png",
    Maya: "/ui/maya-qr.png",
    MariBank: "/ui/maribank-qr.png",
};

export default function BankModal({ onClose }: BankModalProps) {
    const closeButtonRef = useRef<HTMLButtonElement>(null);
    const [selectedBank, setSelectedBank] = useState<BankType>(null);

    useEffect(() => {
        const originalOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        closeButtonRef.current?.focus();

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                if (selectedBank) {
                    setSelectedBank(null);
                } else {
                    onClose();
                }
            }
        };

        document.addEventListener("keydown", handleKeyDown);

        return () => {
            document.body.style.overflow = originalOverflow;
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [onClose, selectedBank]);

    // ADJUST MODAL HEIGHTS HERE
    // The first string is for the Bank Selection view, the second is for the QR Code view.
    const modalHeightClass = !selectedBank
        ? "h-[calc(564/412*100vw)] md:h-[calc(820/834*100vw)] lg:h-[calc(620/1440*var(--dw))]"
        : "h-[calc(650/412*100vw)] md:h-[calc(980/834*100vw)] lg:h-[calc(720/1440*var(--dw))]";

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
                aria-label="Bank Options"
                className={`w-[calc(385/412*100vw)] md:w-[calc(626/834*100vw)] lg:w-[calc(626/1440*var(--dw))] ${modalHeightClass} bg-slate-100 border border-[#3b3538] rounded-[calc(8/412*100vw)] md:rounded-[calc(8/834*100vw)] lg:rounded-[calc(8/1440*var(--dw))] overflow-hidden relative flex flex-col shadow-[0px_0px_4px_0px_rgba(0,0,0,0.50)]`}
            >
                <div className="flex flex-col justify-start gap-[calc(12/412*100vw)] md:gap-[calc(12/834*100vw)] lg:gap-[calc(12/834*100vw)] pt-[calc(20/412*100vw)] md:pt-[calc(32/834*100vw)] lg:pt-[calc(32/1440*var(--dw))] h-full">
                    {!selectedBank ? (
                        <>
                            <div className="flex flex-col items-center gap-[calc(0/412*100vw)] md:gap-[calc(8/834*100vw)] lg:gap-[calc(8/1440*var(--dw))] text-center mt-0 md:mt-[calc(20/834*100vw)] lg:mt-[calc(36/1440*var(--dw))]">
                                <Image
                                    src="/ui/snappy-logo.webp"
                                    alt="Snappy Logo"
                                    width={500}
                                    height={500}
                                    className="w-[calc(93/412*100vw)] md:w-[calc(150/834*100vw)] lg:w-[calc(136/1440*var(--dw))] h-auto object-contain"
                                />
                                <Image
                                    src="/ui/qr-title.webp"
                                    alt="QR Code Title"
                                    width={500}
                                    height={500}
                                    className="w-[calc(136/412*100vw)] md:w-[calc(220/834*100vw)] lg:w-[calc(136/1440*var(--dw))] h-auto object-contain mt-[calc(20/412*100vw)] md:mt-[calc(16/834*100vw)] lg:mt-[calc(-16/1440*var(--dw))]"
                                />
                                <p className="font-quicksand text-[calc(14/412*100vw)] md:text-[calc(20/834*100vw)] lg:text-[calc(18/1440*var(--dw))] font-bold text-[#3D3538] mt-[calc(-4/412*100vw)] md:mt-[calc(-16/834*100vw)] lg:mt-[calc(-16/1440*var(--dw))]">
                                    Select your preferred e-wallet to<br className="md:hidden" /> proceed
                                </p>
                            </div>
                            <div className="flex flex-col items-center justify-center gap-[calc(16/412*100vw)] md:gap-[calc(16/834*100vw)] lg:gap-[calc(16/1440*var(--dw))] mt-[calc(12/412*100vw)] md:mt-[calc(24/834*100vw)] lg:mt-[calc(24/1440*var(--dw))]">
                                <button type="button" onClick={() => setSelectedBank("GCash")}>
                                    <ActionButton
                                        width="w-[calc(316/412*100vw)] md:w-[calc(504/834*100vw)] lg:w-[calc(466/1440*var(--dw))]"
                                        height="h-[calc(65/412*100vw)] md:h-[calc(104/834*100vw)] lg:h-[calc(56/1440*var(--dw))]"
                                        color="bg-[#3D568F]"
                                        shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_rgba(61,86,143,1),inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)] md:shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                                    >
                                        <div className="flex flex-row items-center justify-center gap-[calc(8/412*100vw)] md:gap-[calc(8/834*100vw)]">
                                            <h3 className="text-[calc(16/412*100vw)] md:text-[calc(24/834*100vw)] lg:text-[calc(20/1440*var(--dw))] font-normal font-happy text-white [-webkit-text-stroke:calc(1/412*100vw)_#4F4448] md:[-webkit-text-stroke:calc(1/834*100vw)_#4F4448] lg:[-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448] leading-8">
                                                GCash
                                            </h3>
                                        </div>
                                    </ActionButton>
                                </button>
                                <button type="button" onClick={() => setSelectedBank("Maya")}>
                                    <ActionButton
                                        width="w-[calc(316/412*100vw)] md:w-[calc(504/834*100vw)] lg:w-[calc(466/1440*var(--dw))]"
                                        height="h-[calc(65/412*100vw)] md:h-[calc(104/834*100vw)] lg:h-[calc(56/1440*var(--dw))]"
                                        color="bg-[#3D568F]"
                                        shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_rgba(61,86,143,1),inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)] md:shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                                    >
                                        <div className="flex flex-row items-center justify-center gap-[calc(8/412*100vw)] md:gap-[calc(8/834*100vw)]">
                                            <h3 className="text-[calc(16/412*100vw)] md:text-[calc(24/834*100vw)] lg:text-[calc(20/1440*var(--dw))] font-normal font-happy text-white [-webkit-text-stroke:calc(1/412*100vw)_#4F4448] md:[-webkit-text-stroke:calc(1/834*100vw)_#4F4448] lg:[-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448] leading-8">
                                                Maya
                                            </h3>
                                        </div>
                                    </ActionButton>
                                </button>
                                <button type="button" onClick={() => setSelectedBank("MariBank")}>
                                    <ActionButton
                                        width="w-[calc(316/412*100vw)] md:w-[calc(504/834*100vw)] lg:w-[calc(466/1440*var(--dw))]"
                                        height="h-[calc(65/412*100vw)] md:h-[calc(104/834*100vw)] lg:h-[calc(56/1440*var(--dw))]"
                                        color="bg-[#3D568F]"
                                        shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_rgba(61,86,143,1),inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)] md:shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                                    >
                                        <div className="flex flex-row items-center justify-center gap-[calc(8/412*100vw)] md:gap-[calc(8/834*100vw)]">
                                            <h3 className="text-[calc(16/412*100vw)] md:text-[calc(24/834*100vw)] lg:text-[calc(20/1440*var(--dw))] font-normal font-happy text-white [-webkit-text-stroke:calc(1/412*100vw)_#4F4448] md:[-webkit-text-stroke:calc(1/834*100vw)_#4F4448] lg:[-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448] leading-8">
                                                MariBank
                                            </h3>
                                        </div>
                                    </ActionButton>
                                </button>
                                <button type="button" onClick={onClose}>
                                    <ActionButton
                                        width="w-[calc(316/412*100vw)] md:w-[calc(504/834*100vw)] lg:w-[calc(466/1440*var(--dw))]"
                                        height="h-[calc(40/412*100vw)] md:h-[calc(64/834*100vw)] lg:h-[calc(40/1440*var(--dw))]"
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
                        </>
                    ) : (
                        <div className="flex-1 flex flex-col items-center justify-start relative w-full h-full pb-[calc(20/412*100vw)] md:pb-[calc(32/834*100vw)] lg:pb-[calc(32/1440*var(--dw))]">
                            <div className="flex flex-col items-center justify-start relative z-10 p-[calc(16/412*100vw)] md:p-[calc(16/834*100vw)] lg:p-[calc(16/1440*var(--dw))]">
                                <Image
                                    src="/ui/snappy-logo.webp"
                                    alt="Snappy Logo"
                                    width={500}
                                    height={500}
                                    className="w-[calc(93/412*100vw)] md:w-[calc(110/834*100vw)] lg:w-[calc(100/1440*var(--dw))] h-auto object-contain"
                                />
                                <Image
                                    src="/ui/qr-title.webp"
                                    alt="QR Code Title"
                                    width={500}
                                    height={500}
                                    className="w-[calc(136/412*100vw)] md:w-[calc(220/834*100vw)] lg:w-[calc(136/1440*var(--dw))] h-auto object-contain mt-[calc(20/412*100vw)] md:mt-[calc(0/834*100vw)]"
                                />
                                <p className="font-quicksand text-[calc(14/412*100vw)] md:text-[calc(18/834*100vw)] lg:text-[calc(18/1440*var(--dw))] font-bold text-[#3D3538] mt-[calc(-4/412*100vw)] md:mt-[calc(-4/834*100vw)] lg:mt-[calc(-4/1440*var(--dw))] text-center">
                                    Complete your donation securely using<br />the QR code below.
                                </p>

                                <div className="relative flex items-center justify-center w-[calc(280/412*100vw)] h-[calc(280/412*100vw)] md:w-[calc(500/834*100vw)] md:h-[calc(500/834*100vw)] lg:w-[calc(360/1440*var(--dw))] lg:h-[calc(360/1440*var(--dw))] mt-[calc(16/412*100vw)] md:mt-[calc(24/834*100vw)] lg:mt-[calc(16/1440*var(--dw))]">
                                    <Image
                                        src="/ui/qr-bg.webp"
                                        alt="QR Background"
                                        fill
                                        priority
                                        className="object-contain"
                                    />
                                    <div className="relative z-10 w-[75%] h-[75%] flex items-center justify-center bg-white rounded-[calc(8/412*100vw)] lg:rounded-[calc(8/1440*var(--dw))] shadow-md overflow-hidden">
                                        <Image
                                            src={QR_IMAGES[selectedBank]}
                                            alt={`${selectedBank} QR Code`}
                                            fill
                                            priority
                                            className="object-contain p-2"
                                        />
                                    </div>
                                </div>

                                <div className="mt-auto pt-[calc(24/412*100vw)] md:pt-[calc(24/834*100vw)] lg:pt-[calc(16/1440*var(--dw))]">
                                    <button type="button" onClick={onClose}>
                                        <ActionButton
                                            width="w-[calc(316/412*100vw)] md:w-[calc(452/834*100vw)] lg:w-[calc(466/1440*var(--dw))]"
                                            height="h-[calc(40/412*100vw)] md:h-[calc(57/834*100vw)] lg:h-[calc(56/1440*var(--dw))]"
                                            color="bg-[#3D568F]"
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
                    )}
                </div>
            </div>
        </div>
    );
}
