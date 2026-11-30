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

export default function Preview({
    children,
    className = "",
    width = "w-[calc(360/412*100vw)]",
    rounded = "rounded-[calc(8/412*100vw)]",
    title = "Preview"
}: PreviewProps) {

    return (
        <div className={`${width} flex flex-col items-start gap-[calc(12/412*100vw)]`}>

            <h3 className="font-quicksand text-[calc(14/412*100vw)] font-bold text-[#4F4448] translate-x-[calc(12/412*100vw)] leading-[calc(16/412*100vw)] tracking-wide">
                {title}
            </h3>

            <div className="flex flex-col gap-[calc(24/412*100vw)] items-center justify-center w-full h-auto">
                <div
                    className={`relative w-full h-[calc(557/412*100vw)] inline-flex justify-center items-center ${className}`}
                >
                    <Image
                        src="/ui/edit-bg.webp"
                        alt=""
                        width={500}
                        height={100}
                        className={`${width} h-auto`}
                    />
                    <Image
                        src="/ui/edit-card-bg.svg"
                        alt=""
                        width={100}
                        height={100}
                        className={`absolute left-1/2 top-1/2 w-[calc(250/412*100vw)] h-auto -translate-x-1/2 -translate-y-1/2 ${rounded}`}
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
