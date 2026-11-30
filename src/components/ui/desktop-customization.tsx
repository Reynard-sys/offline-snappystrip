"use client";

import { useEffect, useState } from "react";

type CustomizationProps = {
    title: string;
    children?: React.ReactNode;
    containerClassName?: string;
};

export default function DesktopCustomization({
    title,
    children,
    containerClassName = "",
}: CustomizationProps) {
    const shouldRenderChildren = true;

    return (
        <div className="flex w-[calc(575/1440*var(--dw))] flex-col items-center gap-[calc(11/1440*var(--dw))]">
            <h3 className="font-quicksand text-[calc(18/1440*var(--dw))] font-bold text-[#4F4448] leading-[calc(18/1440*var(--dw))] tracking-wide self-start">
                {title}
            </h3>
            <div
                className={`w-full box-border bg-white rounded-[calc(8/1440*var(--dw))] border border-[#7A5365] flex flex-col ${containerClassName}`}
            >
                {shouldRenderChildren && (
                    <div
                        className="overflow-visible"
                    >
                        {children}
                    </div>
                )}
            </div>
        </div>
    );
}
