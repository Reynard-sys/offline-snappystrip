"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import Image from "next/image";

type StripUploadLimitModalProps = {
    isLoggedIn: boolean;
    onClose: () => void;
    onLogIn: () => void;
};


const guestLimitMessage = (
    <>
        You&apos;ve used all two (2) strip uploads.{" "}
        <span className="text-[##3D568F]">Log in unlock more uploads</span> and keep track of your strip collection across all devices.
    </>
);

const accountLimitMessage = (
    <>
        You&apos;ve used all four (4) strip uploads.{" "}
        <span className="text-[#8F493D]">Delete existing strip</span> to upload a
        new one.
    </>
);

export default function StripUploadLimitModal({
    isLoggedIn,
    onClose,
    onLogIn,
}: StripUploadLimitModalProps) {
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

    return (
        <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-[#3D3538]/45 px-[calc(26/412*100vw)] md:px-[calc(32/834*100vw)]"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                    onClose();
                }
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="strip-upload-limit-title"
                aria-describedby="strip-upload-limit-message"
                className="flex w-[calc(360/412*100vw)] md:w-[calc(551/834*100vw)] lg:w-[calc(600/1440*var(--dw))] flex-col items-center gap-[calc(20/412*100vw)] md:gap-[calc(24/834*100vw)] lg:gap-[calc(24/1440*var(--dw))] rounded-[calc(8/412*100vw)] md:rounded-[calc(8/834*100vw)] lg:rounded-[calc(8/1440*var(--dw))] bg-[#FDFDF5] p-[calc(24/412*100vw)] text-center  md:p-[calc(40/834*100vw)] lg:p-[calc(40/1440*var(--dw))] shadow-[0px_0px_4px_0px_rgba(0,0,0,0.50)] "
            >
                <div className="flex flex-col gap-[calc(12/412*100vw)] md:gap-[calc(12/834*100vw)] lg:gap-[calc(12/1440*var(--dw))] justify-center items-center">
                    <Image
                        src="/ui/snappy-sad.webp"
                        alt="Email limit"
                        width={500}
                        height={40}
                        className="w-[calc(93/412*100vw)] md:w-[calc(126/834*100vw)] lg:w-[calc(126/1440*var(--dw))]"
                    />
                    <h2
                        id="strip-upload-limit-title"
                        className="font-happy text-[calc(16/412*100vw)] font-normal text-[#3D568F] md:text-[calc(24/834*100vw)] lg:text-[calc(30/1440*var(--dw))]"
                    >
                        You&apos;ve reached your upload limit
                    </h2>
                    <p
                        id="strip-upload-limit-message"
                        className="font-quicksand text-[calc(14/412*100vw)] md:text-[calc(18/834*100vw)] lg:text-[calc(24/1440*var(--dw))] font-bold leading-[calc(20/412*100vw)] md:leading-[calc(28/834*100vw)] text-[#4F4448]"
                    >
                        {isLoggedIn ? accountLimitMessage : guestLimitMessage}
                    </p>
                </div>
                {isLoggedIn ? (
                    <div className="flex gap-[calc(16/412*100vw)] md:gap-[calc(16/834*100vw)] lg:gap-[calc(16/1440*var(--dw))]">
                        <button
                            ref={closeButtonRef}
                            type="button"
                            onClick={onClose}
                            className="flex h-[calc(40/412*100vw)] w-[calc(140/412*100vw)] md:w-[calc(244/834*100vw)] lg:w-[calc(257/1440*var(--dw))] items-center justify-center rounded-full bg-transparent px-[calc(20/412*100vw)] font-quicksand text-[calc(14/412*100vw)] md:text-[calc(16/834*100vw)] lg:text-[calc(24/1440*var(--dw))] font-bold text-[#324776] md:h-[calc(44/834*100vw)] md:px-[calc(24/834*100vw)] outline outline-[#30292C]"
                        >
                            Not now
                        </button>
                        <Link
                            href="/collection"
                            onClick={onClose}
                            className="flex h-[calc(40/412*100vw)] w-[calc(140/412*100vw)] md:w-[calc(244/834*100vw)] lg:w-[calc(257/1440*var(--dw))] items-center justify-center rounded-full bg-[#3D568F] px-[calc(10/412*100vw)] font-quicksand text-[calc(14/412*100vw)] md:text-[calc(16/834*100vw)] lg:text-[calc(24/1440*var(--dw))] font-bold text-white shadow-[inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] md:h-[calc(44/834*100vw)] md:px-[calc(24/834*100vw)]"
                        >
                            View collection
                        </Link>
                    </div>
                ) : (
                    <button
                        type="button"
                        onClick={onLogIn}
                        className="flex h-[calc(40/412*100vw)] w-full items-center justify-center rounded-full bg-[#3D568F] px-[calc(20/412*100vw)] font-quicksand text-[calc(14/412*100vw)] font-bold text-white shadow-[inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] md:h-[calc(44/834*100vw)] md:px-[calc(24/834*100vw)] md:text-[calc(16/834*100vw)]"
                    >
                        Log in
                    </button>
                )}
            </div>
        </div>
    );
}
