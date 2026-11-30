"use client";

import Image from "next/image";
import type React from "react";
import DefaultButton from "./default-button";

type SnappyConfirmationModalProps = {
    title: string;
    message: React.ReactNode;
    confirmLabel?: string;
    cancelLabel?: string;
    tone?: "default" | "warning";
    mobileOnly?: boolean;
    onCancel: () => void;
    onConfirm?: () => void;
};

export default function SnappyConfirmationModal({
    title,
    message,
    confirmLabel = "OK",
    cancelLabel,
    tone = "default",
    mobileOnly = false,
    onCancel,
    onConfirm,
}: SnappyConfirmationModalProps) {
    const accentColor = tone === "warning" ? "#8F493D" : "#3D568F";

    return (
        <div
            className={`fixed inset-0 z-[70] flex items-center justify-center bg-[#3D3538]/45 px-[calc(26*var(--modal-unit))] ${mobileOnly ? "md:hidden" : ""}`}
            style={{ "--modal-unit": "min(calc(100vw / 412), calc(100vh / 700))" } as React.CSSProperties}
            role="dialog"
            aria-modal="true"
        >
            <div className="h-auto w-[calc(360*var(--modal-unit))] rounded-[calc(8*var(--modal-unit))] border border-[#3D3538] bg-[#FDFDF5] p-[calc(24*var(--modal-unit))] shadow-[0px_0px_4px_0px_rgba(0,0,0,0.50)]">
                <div className="flex flex-col items-center justify-center gap-[calc(12*var(--modal-unit))] text-center">
                    <Image
                        src="/ui/snappy-logo.webp"
                        alt="Snappy Logo"
                        width={500}
                        height={100}
                        className="w-[calc(93*var(--modal-unit))]"
                    />
                    <div className="flex flex-col items-center justify-center gap-[calc(8*var(--modal-unit))]">
                        <h3
                            className="font-happy text-[calc(16*var(--modal-unit))] font-normal"
                            style={{ color: accentColor }}
                        >
                            {title}
                        </h3>
                        <div className="font-quicksand text-[calc(14*var(--modal-unit))] font-semibold leading-[calc(18*var(--modal-unit))] text-[#4F4448]">
                            {message}
                        </div>
                    </div>
                    <div className="mt-[calc(20*var(--modal-unit))] flex h-[calc(35*var(--modal-unit))] w-[calc(296*var(--modal-unit))] items-center justify-center gap-[calc(8*var(--modal-unit))]">
                        {cancelLabel && (
                            <button
                                type="button"
                                onClick={onCancel}
                                className="h-full w-[calc(138*var(--modal-unit))]"
                            >
                                <div className="flex h-full w-full items-center justify-center rounded-full border border-[#30292C] bg-[#FDFDF5]">
                                    <p className="font-quicksand text-[calc(14*var(--modal-unit))] font-bold leading-[calc(16*var(--modal-unit))] tracking-tight text-[#334878]">
                                        {cancelLabel}
                                    </p>
                                </div>
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={onConfirm ?? onCancel}
                            className={cancelLabel ? "" : "w-full"}
                        >
                            <DefaultButton
                                width={cancelLabel ? "w-[calc(150*var(--modal-unit))]" : "w-[calc(150*var(--modal-unit))]"}
                                height="h-[calc(35*var(--modal-unit))]"
                                bg={tone === "warning" ? "bg-[#8F493D]" : "bg-[#3D568F]"}
                                outlineClassName="outline-none"
                            >
                                <h4 className="font-quicksand text-[calc(14*var(--modal-unit))] font-semibold text-[#FDFDF5]">
                                    {confirmLabel}
                                </h4>
                            </DefaultButton>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
