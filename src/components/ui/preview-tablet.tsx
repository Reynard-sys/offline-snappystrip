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

export default function TabletPreview({
    children,
    className = "",
    width = "w-[calc(559/834*100vw)]",
    rounded = "rounded-[calc(8/834*100vw)]",
    title = "Preview"
}: PreviewProps) {
    return (
        <div className={`${width} flex flex-col items-start gap-[calc(12/834*100vw)]`}>

            <h3 className="font-quicksand text-[calc(14/834*100vw)] font-bold text-[#4F4448] translate-x-[calc(12/834*100vw)] leading-[calc(16/834*100vw)] tracking-wide">
                {title}
            </h3>

            <div className="flex flex-col gap-[calc(24/834*100vw)] items-center justify-center w-full h-auto -mt-[calc(28/834*100vw)]">
                <div
                    className={`relative w-full h-[calc(557/834*100vw)] inline-flex justify-center items-center ${className}`}
                >
                    <Image
                        src="/ui/edit-tablet-bg.svg"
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
                        className={`absolute left-1/2 top-1/2 w-[calc(231/834*100vw)] h-auto -translate-x-1/2 -translate-y-1/2 ${rounded}`}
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