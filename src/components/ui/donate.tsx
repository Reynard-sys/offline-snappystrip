"use client";

import DefaultButton from "./default-button";
import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import ActionButton from "./action-button";
import { QrCode } from "lucide-react";
import BankModal from "./bankmodal";
import KofiModal from "./kofimodal";

type DonateModalProps = {
    onClose: () => void;
};

export default function DonateModal({ onClose }: DonateModalProps) {
    const closeButtonRef = useRef<HTMLButtonElement>(null);
    const [isBankModalOpen, setIsBankModalOpen] = useState(false);
    const [isKofiModalOpen, setIsKofiModalOpen] = useState(false);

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

    return (
        <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                    onClose();
                }
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label="Support SnappyStrip"
                className="w-[calc(359/412*100vw)] md:w-[calc(626/834*100vw)] lg:w-[calc(626/1440*var(--dw))] h-[calc(410/412*100vw)] md:h-[calc(532/834*100vw)] lg:h-[calc(532/1440*var(--dw))] bg-slate-100 border border-[#3b3538] rounded-[calc(16/412*100vw)] md:rounded-[calc(16/834*100vw)] lg:rounded-[calc(16/1440*var(--dw))]"
            >
                <div className="flex flex-col justify-center gap-[calc(12/412*100vw)] md:gap-[calc(12/834*100vw)] lg:gap-[calc(12/834*100vw)] pt-[calc(20/412*100vw)] md:pt-[calc(32/834*100vw)] lg:pt-[calc(32/1440*var(--dw))]">
                    <div className="flex items-center justify-between mr-[calc(20/412*100vw)] md:mr-[calc(42/834*100vw)] lg:mr-[calc(42/1440*var(--dw))]">
                        <div className="w-full flex justify-end">
                            <button
                                ref={closeButtonRef}
                                type="button"
                                onClick={onClose}
                                aria-label="Close donation modal"
                                className="flex items-center justify-center"
                            >
                                <DefaultButton
                                    width="w-[calc(45/412*100vw)] md:w-[calc(57/834*100vw)] lg:w-[calc(57/1440*var(--dw))]"
                                    height="h-[calc(28/412*100vw)] md:h-[calc(32/834*100vw)] lg:h-[calc(32/1440*var(--dw))]"
                                    bg="bg-[#8F3D3D]"
                                    outlineClassName="outline-none"
                                    className="flex items-center justify-center"
                                >
                                    <span className="flex h-[calc(13/412*100vw)] md:h-[calc(15/834*100vw)] lg:h-[calc(15/1440*var(--dw))] w-[calc(13/412*100vw)] md:w-[calc(15/834*100vw)] lg:w-[calc(15/1440*var(--dw))] items-center justify-center rounded-full bg-white">
                                        <X
                                            className="h-[calc(10/412*100vw)] md:h-[calc(12/834*100vw)] lg:h-[calc(12/1440*var(--dw))] w-[calc(10/412*100vw)] md:w-[calc(12/834*100vw)] lg:w-[calc(12/1440*var(--dw))] text-[#8F3D3D]"
                                            strokeWidth={5}
                                        />
                                    </span>
                                </DefaultButton>
                            </button>
                        </div>
                    </div>
                    <div className="flex flex-col items-center gap-[calc(8/412*100vw)] md:gap-[calc(8/834*100vw)] lg:gap-[calc(8/1440*var(--dw))] text-center mt-0 md:mt-[calc(40/834*100vw)] lg:mt-[calc(36/1440*var(--dw))]">
                        <Image
                            src="/ui/team-help.webp"
                            alt="Help us keep it alive"
                            width={1420}
                            height={60}
                            className="w-[calc(262/412*100vw)] md:w-[calc(335/834*100vw)] lg:w-[calc(335/1440*var(--dw))]"
                        />
                        <p className="font-quicksand text-[calc(14/412*100vw)] md:text-[calc(18/834*100vw)] lg:text-[calc(18/1440*var(--dw))] font-bold text-[#3D3538]">
                            Enjoyed SnappyStrip? You can be part of<br />keeping it alive!!
                        </p>
                    </div>
                    <div className="flex flex-col items-center justify-center gap-[calc(16/412*100vw)] md:gap-[calc(16/834*100vw)] lg:gap-[calc(16/1440*var(--dw))] mt-[calc(38/412*100vw)] md:mt-[calc(38/834*100vw)] lg:mt-[calc(36/1440*var(--dw))]">
                        <button type="button" onClick={() => setIsKofiModalOpen(true)}>
                            <ActionButton
                                width="w-[calc(290/412*100vw)] md:w-[calc(466/834*100vw)] lg:w-[calc(466/1440*var(--dw))]"
                                height="h-[calc(56/412*100vw)] md:h-[calc(68/834*100vw)] lg:h-[calc(56/1440*var(--dw))]"
                                color="bg-[#3D568F]"
                                shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_rgba(61,86,143,1),inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)] md:shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                            >
                                <div className="flex flex-row items-center justify-center gap-[calc(8/412*100vw)] md:gap-[calc(8/834*100vw)]">
                                    <Image
                                        src="/ui/team-coffee.webp"
                                        alt="Coffee"
                                        width={500}
                                        height={500}
                                        className="w-[calc(32/412*100vw)] md:w-[calc(36/834*100vw)] lg:w-[calc(32/1440*var(--dw))] h-auto object-contain"
                                    />
                                    <h3 className="text-[calc(20/412*100vw)] md:text-[calc(24/834*100vw)] lg:text-[calc(20/1440*var(--dw))] font-normal font-happy text-white [-webkit-text-stroke:calc(1/412*100vw)_#4F4448] md:[-webkit-text-stroke:calc(1/834*100vw)_#4F4448] lg:[-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448] leading-8">
                                        Buy me a coffee
                                    </h3>
                                </div>
                            </ActionButton>
                        </button>
                        <button type="button" onClick={() => setIsBankModalOpen(true)}>
                            <ActionButton
                                width="w-[calc(290/412*100vw)] md:w-[calc(466/834*100vw)] lg:w-[calc(466/1440*var(--dw))]"
                                height="h-[calc(56/412*100vw)] md:h-[calc(68/834*100vw)] lg:h-[calc(56/1440*var(--dw))]"
                                color="bg-[#3D568F]"
                                shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_rgba(61,86,143,1),inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)] md:shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                            >
                                <div className="flex flex-row items-center justify-center gap-[calc(8/412*100vw)] md:gap-[calc(8/834*100vw)]">
                                    <QrCode />
                                    <h3 className="text-[calc(20/412*100vw)] md:text-[calc(24/834*100vw)] lg:text-[calc(20/1440*var(--dw))] font-normal font-happy text-white [-webkit-text-stroke:calc(1/412*100vw)_#4F4448] md:[-webkit-text-stroke:calc(1/834*100vw)_#4F4448] lg:[-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448] leading-8">
                                        Instapay
                                    </h3>
                                </div>
                            </ActionButton>
                        </button>
                    </div>
                </div>
            </div>
            
            {/* Hidden preload for QR images so they load instantly when opened */}
            <div className="hidden">
                <Image src="/ui/qr-bg.webp" alt="preload" width={10} height={10} priority />
                <Image src="/ui/gcash-qr.png" alt="preload" width={10} height={10} priority />
                <Image src="/ui/maya-qr.png" alt="preload" width={10} height={10} priority />
                <Image src="/ui/maribank-qr.png" alt="preload" width={10} height={10} priority />
                <Image src="/ui/kofi.png" alt="preload" width={10} height={10} priority />
                <Image src="/ui/buy-kofi.webp" alt="preload" width={10} height={10} priority />
            </div>

            {isBankModalOpen && <BankModal onClose={() => setIsBankModalOpen(false)} />}
            {isKofiModalOpen && <KofiModal onClose={() => setIsKofiModalOpen(false)} />}
        </div>
    );
}
