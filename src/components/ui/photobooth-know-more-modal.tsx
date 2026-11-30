"use client";

import Image from "next/image";
import { useState } from "react";
import type React from "react";

type PhotoboothKnowMoreModalProps = {
    onClose: () => void;
};

const PAGES = [
    {
        mode: "Automatic Mode",
        description:
            "Keep the timer going without interruptions. Each timer starts automatically after the previous one ends.",
        bestFor:
            "Solo and fast-paced sessions,  quick snaps, and continuous poses",
    },
    {
        mode: "Manual Mode",
        description:
            "Continue only when you’re ready for the next snap!",
        bestFor:
            "Group photos, outfit/ prop changes, for taking your time and adjusting poses between frames",
    },
] as const;

export default function PhotoboothKnowMoreModal({
    onClose,
}: PhotoboothKnowMoreModalProps) {
    const [page, setPage] = useState(0);
    const current = PAGES[page];
    const isFirst = page === 0;
    const isLast = page === PAGES.length - 1;

    return (
        <div
            className="fixed inset-0 z-[70] flex items-center justify-center bg-[#3D3538]/45 px-[calc(26*var(--modal-unit))]"
            style={{ "--modal-unit": "min(calc(100vw / 412), calc(100vh / 700))" } as React.CSSProperties}
            role="dialog"
            aria-modal="true"
        >
            <div className="h-auto w-[calc(360*var(--modal-unit))] rounded-[calc(8*var(--modal-unit))] border border-[#3D3538] bg-[#FDFDF5] p-[calc(32*var(--modal-unit))] shadow-[0px_0px_4px_0px_rgba(0,0,0,0.50)]">
                <div className="flex flex-col items-center justify-center text-center">

                    {/* Logo */}
                    <Image
                        src="/ui/snappy-question.svg"
                        alt="Snappy Logo"
                        width={100}
                        height={100}
                        className="w-[calc(93*var(--modal-unit))]"
                    />

                    {/* Content */}
                    <div className="flex flex-col items-center justify-center gap-[calc(0*var(--modal-unit))] w-full mt-[calc(-12*var(--modal-unit))] min-h-[calc(170*var(--modal-unit))]">
                        {/* Mode title */}
                        <h3 className="font-happy text-[calc(16*var(--modal-unit))] font-normal text-[#3D568F]">
                            {current.mode}
                        </h3>

                        {/* Description */}
                        <p className="font-quicksand text-[calc(13*var(--modal-unit))] font-semibold leading-[calc(18*var(--modal-unit))] text-[#4F4448] text-center">
                            {current.description}
                        </p>

                        {/* Best for */}
                        <div className="flex flex-col gap-[calc(4*var(--modal-unit))] items-center w-full mt-[calc(12*var(--modal-unit))]">
                            <p className="font-quicksand text-[calc(13*var(--modal-unit))] font-bold text-[#3D568F]">
                                Best for:
                            </p>
                            <p className="font-quicksand text-[calc(13*var(--modal-unit))] font-semibold leading-[calc(18*var(--modal-unit))] text-[#4F4448] text-center">
                                {current.bestFor}
                            </p>
                        </div>
                    </div>

                    {/* Navigation row: back | dots | next/ok */}
                    <div className="mt-[calc(0*var(--modal-unit))] flex items-center justify-between w-[calc(296*var(--modal-unit))]">

                        {/* Back circle */}
                        <button
                            type="button"
                            aria-label="Previous page"
                            disabled={isFirst}
                            onClick={() => setPage((p) => p - 1)}
                            className="flex h-[calc(38*var(--modal-unit))] w-[calc(38*var(--modal-unit))] shrink-0 items-center justify-center rounded-full bg-[#3D568F] font-quicksand text-[calc(24*var(--modal-unit))] font-bold leading-none text-white shadow-[inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] disabled:opacity-30 disabled:cursor-not-allowed transition-opacity"
                        >
                            <span aria-hidden="true" className="mb-[calc(4*var(--modal-unit))]">‹</span>
                        </button>

                        {/* Page dots */}
                        <div className="flex gap-[calc(8*var(--modal-unit))] items-center justify-center">
                            {PAGES.map((_, i) => (
                                <button
                                    key={i}
                                    type="button"
                                    aria-label={`Go to page ${i + 1}`}
                                    onClick={() => setPage(i)}
                                    className={`rounded-full transition-all ${i === page
                                        ? "w-[calc(10*var(--modal-unit))] h-[calc(10*var(--modal-unit))] bg-[#3D568F]"
                                        : "w-[calc(8*var(--modal-unit))] h-[calc(8*var(--modal-unit))] bg-[#3D568F]/30"
                                        }`}
                                />
                            ))}
                        </div>

                        {/* Next / OK circle */}
                        {isLast ? (
                            <button
                                type="button"
                                aria-label="Close"
                                onClick={onClose}
                                className="flex h-[calc(38*var(--modal-unit))] w-[calc(38*var(--modal-unit))] shrink-0 items-center justify-center rounded-full bg-[#3D568F] font-quicksand font-bold leading-none text-white shadow-[inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] transition-opacity"
                            >
                                <span aria-hidden="true" className="text-[calc(10*var(--modal-unit))] tracking-tight">OK</span>
                            </button>
                        ) : (
                            <button
                                type="button"
                                aria-label="Next page"
                                onClick={() => setPage((p) => p + 1)}
                                className="flex h-[calc(38*var(--modal-unit))] w-[calc(38*var(--modal-unit))] shrink-0 items-center justify-center rounded-full bg-[#3D568F] font-quicksand text-[calc(24*var(--modal-unit))] font-bold leading-none text-white shadow-[inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] transition-opacity"
                            >
                                <span aria-hidden="true" className="mb-[calc(4*var(--modal-unit))] ml-[calc(1*var(--modal-unit))]">›</span>
                            </button>
                        )}
                    </div>

                </div>
            </div>
        </div>
    );
}
