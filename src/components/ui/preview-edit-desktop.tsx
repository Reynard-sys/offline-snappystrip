import Image from "next/image";
import type { ReactNode } from "react";


type PreviewProps = {
    className?: string;
    width?: string;
    height?: string;
    rounded?: string;
    children?: ReactNode;
    title?: string;
};

export default function DesktopEditPreview({
    children,
    className = "",
    width = "w-[calc(575/1440*var(--dw))]",
    rounded = "rounded-[calc(8/1440*var(--dw))]",
    title = "Preview"
}: PreviewProps) {
    return (
        <div className={`${width} flex flex-col items-start gap-[calc(160/1440*var(--dw))]`}>

            <h3 className="font-quicksand text-[calc(18/1440*var(--dw))] font-bold text-[#4F4448] translate-x-[calc(12/1440*var(--dw))] leading-[calc(16/1440*var(--dw))] tracking-wide">
                {title}
            </h3>

            <div className="flex flex-col gap-[calc(24/1440*var(--dw))] items-center justify-center w-full h-auto -mt-[calc(28/1440*var(--dw))]">
                <div
                    className={`relative w-full h-[calc(557/1440*var(--dw))] inline-flex justify-center items-center ${className}`}
                >
                    <Image
                        src="/ui/desktop-bg.svg"
                        alt=""
                        width={100}
                        height={100}
                        className={`${width} h-auto`}
                    />
                    <Image
                        src="/ui/edit-card-bg.svg"
                        alt=""
                        width={100}
                        height={100}
                        className={`absolute left-1/2 top-1/2 w-[calc(313/1440*var(--dw))] h-auto -translate-x-1/2 -translate-y-1/2 ${rounded}`}
                    />
                    {children && (
                        <div className="w-full absolute left-1/2 top-1/2 z-10 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center">
                            {children}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}