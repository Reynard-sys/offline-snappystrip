"use client";

import { useEffect, useState } from "react";

type SelectButtonProps = {
    className?: string;
    buttonClassName?: string;
    title?: string;
    choices: string[];
    value: string;
    onChange: (choice: string) => void;
    width?: string;
    height?: string;
    rounded?: string;
    pt?: string;
    pb?: string;
    pl?: string;
    pr?: string;
    gap?: string;
    mdPt?: string;
    mdPb?: string;
    mdPl?: string;
    mdPr?: string;
    mdGap?: string;
    lgPt?: string;
    lgPb?: string;
    lgPl?: string;
    lgPr?: string;
    lgGap?: string;
};

export default function SelectButton({
    className = "",
    buttonClassName = "",
    title,
    choices,
    value,
    onChange,
    width = "w-[calc(360/412*100vw)] md:w-[calc(559/834*100vw)] lg:w-[calc(577/1440*var(--dw))]",
    height = "h-[calc(52/412*100vw)] md:h-[calc(53/834*100vw)] lg:h-[calc(55/1440*var(--dw))]",
    rounded = "rounded-none",
    pt = "calc(8/412*100vw)",
    pl = "calc(8/412*100vw)",
    pb = "calc(8/412*100vw)",
    pr = "calc(8/412*100vw)",
    gap = "calc(11/412*100vw)",
    mdPt = "calc(8/834*100vw)",
    mdPl = "calc(8/834*100vw)",
    mdPb = "calc(8/834*100vw)",
    mdPr = "calc(8/834*100vw)",
    mdGap = "calc(8/834*100vw)",
    lgPt = "calc(8/1440*var(--dw))",
    lgPl = "calc(8/1440*var(--dw))",
    lgPb = "calc(8/1440*var(--dw))",
    lgPr = "calc(8/1440*var(--dw))",
    lgGap = "calc(8/1440*var(--dw))",
}: SelectButtonProps) {
    const breakpoint = useResponsiveBreakpoint();
    const selectedIndex = choices.indexOf(value);
    const currentPt = getResponsiveValue(breakpoint, pt, mdPt, lgPt);
    const currentPl = getResponsiveValue(breakpoint, pl, mdPl, lgPl);
    const currentPb = getResponsiveValue(breakpoint, pb, mdPb, lgPb);
    const currentPr = getResponsiveValue(breakpoint, pr, mdPr, lgPr);
    const currentGap = getResponsiveValue(breakpoint, gap, mdGap, lgGap);

    return (
        <div className={`${width} flex flex-col items-start gap-[calc(12/412*100vw)] md:gap-[calc(12/834*100vw)] lg:gap-[calc(12/1440*var(--dw))]`}>
            {title && (
                <h3 className="font-quicksand text-[calc(14/412*100vw)] md:text-[calc(16/834*100vw)] lg:text-[calc(18/1440*var(--dw))] font-bold text-[#4F4448] translate-x-[calc(12/412*100vw)] md:translate-x-[calc(24/834*100vw)] lg:translate-x-[calc(12/1440*var(--dw))] leading-[calc(16/412*100vw)] md:leading-[calc(18/834*100vw)] lg:leading-[calc(18/1440*var(--dw))] tracking-wide">
                    {title}
                </h3>
            )}

            <div
                className={`relative w-full ${height} ${rounded} bg-stone-50 outline sm:outline-[calc(1.5/412*100vw)] md:outline-[calc(1/834*100vw)] lg:outline-[calc(1/1440*var(--dw))] outline-stone-500 inline-flex justify-between items-center overflow-hidden ${className}`}
                style={{
                    paddingTop: currentPt,
                    paddingLeft: currentPl,
                    paddingBottom: currentPb,
                    paddingRight: currentPr,
                    gap: currentGap,
                }}
                role="radiogroup"
            >
                <div
                    className="absolute top-1/2 h-[calc(36/412*100vw)] -translate-y-1/2 rounded-full bg-[#3D568F] shadow-[inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)] md:h-[calc(36/834*100vw)] md:shadow-[inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] lg:h-[calc(36/1440*var(--dw))]"
                    style={{
                        width: `calc((100% - ${currentPl} - ${currentPr} - (${choices.length - 1} * ${currentGap})) / ${choices.length})`,
                        left: `calc(${currentPl} + ${selectedIndex} * (((100% - ${currentPl} - ${currentPr} - (${choices.length - 1} * ${currentGap})) / ${choices.length}) + ${currentGap}))`,
                    }}
                />

                {choices.map((choice) => {
                    const isSelected = value === choice;

                    return (
                        <button
                            key={choice}
                            type="button"
                            role="radio"
                            aria-checked={isSelected}
                            onClick={() => onChange(choice)}
                            className={`relative z-10 h-[calc(36/412*100vw)] md:h-[calc(36/834*100vw)] lg:h-[calc(36/1440*var(--dw))] px-[calc(8/412*100vw)] md:px-[calc(6/834*100vw)] lg:px-[calc(8/1440*var(--dw))] inline-flex flex-1 flex-col justify-center items-center rounded-full ${buttonClassName}`}
                        >
                            <span
                                className={`inline-block -translate-y-[calc(1/412*100vw)] md:-translate-y-[calc(1/834*100vw)] lg:-translate-y-[calc(1/1440*var(--dw))] font-quicksand text-[calc(14/412*100vw)] md:text-[calc(16/834*100vw)] lg:text-[calc(18/1440*var(--dw))] font-bold leading-none tracking-tight ${isSelected ? "text-white" : "text-[#3D568F]"}`}
                            >
                                {choice}
                            </span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

type ResponsiveBreakpoint = "base" | "md" | "lg";

function useResponsiveBreakpoint() {
    const [breakpoint, setBreakpoint] = useState<ResponsiveBreakpoint>("base");

    useEffect(() => {
        const mdQuery = window.matchMedia("(min-width: 768px)");
        const lgQuery = window.matchMedia("(min-width: 1024px)");
        const syncBreakpoint = () => {
            if (lgQuery.matches) {
                setBreakpoint("lg");
            } else if (mdQuery.matches) {
                setBreakpoint("md");
            } else {
                setBreakpoint("base");
            }
        };

        syncBreakpoint();
        mdQuery.addEventListener("change", syncBreakpoint);
        lgQuery.addEventListener("change", syncBreakpoint);

        return () => {
            mdQuery.removeEventListener("change", syncBreakpoint);
            lgQuery.removeEventListener("change", syncBreakpoint);
        };
    }, []);

    return breakpoint;
}

function getResponsiveValue(
    breakpoint: ResponsiveBreakpoint,
    baseValue: string,
    mdValue: string,
    lgValue: string,
) {
    if (breakpoint === "lg") return lgValue;
    if (breakpoint === "md") return mdValue;

    return baseValue;
}
