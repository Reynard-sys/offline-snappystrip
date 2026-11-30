"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useState } from "react";

type CustomizationProps = {
    title: string;
    children?: React.ReactNode;
    containerClassName?: string;
    isOpen: boolean;
    onToggle: () => void;
};

export default function Customization({
    title,
    children,
    containerClassName = "",
    isOpen,
    onToggle,
}: CustomizationProps) {
    const [shouldRenderChildren, setShouldRenderChildren] = useState(isOpen);

    useEffect(() => {
        const frame = requestAnimationFrame(() => {
            setShouldRenderChildren(isOpen);
        });

        return () => cancelAnimationFrame(frame);
    }, [isOpen]);

    return (
        <div className="flex w-[calc(360/412*100vw)] md:w-[calc(554/834*100vw)] lg:w-[calc(575/1440*var(--dw))] flex-col items-center">
            <div
                className={`w-full box-border bg-white rounded-[calc(8/412*100vw)] md:rounded-[calc(8/834*100vw)] lg:rounded-[calc(8/1440*var(--dw))] border sm:border-[calc(1.5/412*100vw)] md:border lg:border border-[#7A5365] flex flex-col ${containerClassName}`}
            >
                <button
                    type="button"
                    onClick={onToggle}
                    className="w-full flex justify-between items-center"
                >
                    <h3 className="font-quicksand text-[calc(14/412*100vw)] md:text-[calc(16/834*100vw)] lg:text-[calc(18/1440*var(--dw))] font-bold text-[#4F4448] leading-[calc(16/412*100vw)] md:leading-[calc(16/834*100vw)] lg:leading-[calc(18/1440*var(--dw))] tracking-wide">
                        {title}
                    </h3>

                    <ChevronDown
                        className={`h-[calc(20/412*100vw)] md:h-[calc(24/834*100vw)] lg:h-[calc(24/1440*var(--dw))] w-[calc(20/412*100vw)] md:w-[calc(24/834*100vw)] lg:w-[calc(24/1440*var(--dw))] text-[#202024] transition-transform duration-200 ${isOpen ? "rotate-180" : "rotate-0"
                            }`}
                    />
                </button>

                {shouldRenderChildren && (
                    <div
                        hidden={!isOpen}
                        className="overflow-visible"
                    >
                        {children}
                    </div>
                )}
            </div>
        </div>
    );
}
