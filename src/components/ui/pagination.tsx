import { ArrowLeft, ArrowRight } from "lucide-react";
import { useState } from "react";
import LoopingText from "@/components/ui/looping-text";

type PaginationProps = {
    className?: string;
    titleClassName?: string;
    title?: string;
    choices: string[];
    value: string;
    onChange: (choice: string) => void;
    width?: string;
    rounded?: string;
    pt?: string;
    pl?: string;
    pr?: string;
    pb?: string;
    columns?: number;
    rows?: number;
    columnGap?: string;
    rowGap?: string;
};

const isUtilityClassList = (value: string, utility: string) =>
    value
        .trim()
        .split(/\s+/)
        .every((className) => className.split(":").at(-1)?.startsWith(`${utility}-`));

export default function Pagination({
    className = "",
    titleClassName = "",
    title,
    choices,
    value,
    onChange,
    width = "w-[calc(360/412*100vw)]",
    rounded = "rounded-none",
    pt = "pt-[calc(20/412*100vw)]",
    pl = "pl-[calc(18/412*100vw)]",
    pr = "pr-[calc(18/412*100vw)]",
    pb = "pb-[calc(82/412*100vw)]",
    columns = 4,
    rows = 2,
    columnGap = "gap-x-[calc(8/412*100vw)] md:gap-x-[calc(12/834*100vw)] lg:gap-x-[calc(12/1440*var(--dw))]",
    rowGap = "gap-y-[calc(8/412*100vw)] md:gap-y-[calc(8/834*100vw)] lg:gap-y-[calc(8/1440*var(--dw))]",
}: PaginationProps) {
    const [page, setPage] = useState(1);

    const capacity = columns * rows;
    const totalPages = Math.ceil(choices.length / capacity);

    const startIndex = (page - 1) * capacity;
    const visibleChoices = choices.slice(startIndex, startIndex + capacity);
    const gridChoices = Array.from({ length: capacity }, (_, index) => visibleChoices[index] ?? null);

    const isFirstPage = page === 1;
    const isLastPage = page === totalPages;

    const selectedIndex = visibleChoices.indexOf(value);
    const selectedCol = selectedIndex % columns;
    const selectedRow = Math.floor(selectedIndex / columns);

    const buttonHeight = "var(--button-height)";

    const usesPtClasses = isUtilityClassList(pt, "pt");
    const usesPlClasses = isUtilityClassList(pl, "pl");
    const usesPrClasses = isUtilityClassList(pr, "pr");
    const usesPbClasses = isUtilityClassList(pb, "pb");
    const usesColumnGapClasses = isUtilityClassList(columnGap, "gap-x");
    const usesRowGapClasses = isUtilityClassList(rowGap, "gap-y");

    const paddingClasses = [
        usesPtClasses ? pt : "",
        usesPlClasses ? pl : "",
        usesPrClasses ? pr : "",
        usesPbClasses ? pb : "",
    ].filter(Boolean).join(" ");

    const gapClasses = [
        usesColumnGapClasses ? columnGap : "",
        usesRowGapClasses ? rowGap : "",
    ].filter(Boolean).join(" ");

    const goToPage = (nextPage: number) => {
        setPage(nextPage);

        const nextStartIndex = (nextPage - 1) * capacity;
        const firstChoiceOnPage = choices[nextStartIndex];

        if (firstChoiceOnPage) {
            onChange(firstChoiceOnPage);
        }
    };

    return (
        <div className={`${width} flex flex-col items-start gap-[calc(12/412*100vw)] md:gap-[calc(12/834*100vw)] lg:gap-[calc(12/1440*var(--dw))]`}>
            {title && (
                <h3 className={`font-quicksand text-[calc(14/412*100vw)] md:text-[calc(16/834*100vw)] lg:text-[calc(18/1440*var(--dw))] font-bold text-[#4F4448] translate-x-[calc(12/412*100vw)] md:translate-x-[calc(12/834*100vw)] lg:translate-x-[calc(0/1440*var(--dw))] leading-[calc(16/412*100vw)] md:leading-[calc(18/834*100vw)] lg:leading-[calc(18/1440*var(--dw))] tracking-wide ${titleClassName}`}>
                    {title}
                </h3>
            )}

            <div
                className={`relative w-full ${rounded}
                    bg-stone-50 outline sm:outline-[calc(1.5/412*100vw)] md:outline outline-stone-500
                    flex flex-col
                    overflow-hidden ${paddingClasses} ${className}`}
                style={{
                    paddingTop: usesPtClasses ? undefined : pt,
                    paddingLeft: usesPlClasses ? undefined : pl,
                    paddingRight: usesPrClasses ? undefined : pr,
                    paddingBottom: usesPbClasses ? undefined : pb,
                }}
                role="radiogroup"
            >
                <div
                    className={`relative grid [--button-height:calc(36/412*100vw)] md:[--button-height:calc(35/834*100vw)] lg:[--button-height:calc(36/1440*var(--dw))] ${gapClasses}`}
                    style={{
                        gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
                        gridTemplateRows: `repeat(${rows}, ${buttonHeight})`,
                        columnGap: usesColumnGapClasses ? undefined : columnGap,
                        rowGap: usesRowGapClasses ? undefined : rowGap,
                    }}
                >
                    {selectedIndex !== -1 && (
                        <div
                            className="pointer-events-none absolute rounded-full bg-[#3D568F] shadow-[inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)] md:shadow-[inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                            style={{
                                height: buttonHeight,
                                gridColumnStart: selectedCol + 1,
                                gridColumnEnd: selectedCol + 2,
                                gridRowStart: selectedRow + 1,
                                gridRowEnd: selectedRow + 2,
                                inset: 0,
                            }}
                        />
                    )}

                    {gridChoices.map((choice, index) => {
                        if (!choice) {
                            return <div key={`empty-${page}-${index}`} aria-hidden="true" />;
                        }

                        const isSelected = value === choice;

                        return (
                            <button
                                key={choice}
                                type="button"
                                role="radio"
                                aria-checked={isSelected}
                                onClick={() => onChange(choice)}
                                className="relative z-10 h-[calc(36/412*100vw)] md:h-[calc(35/834*100vw)] lg:h-[calc(36/1440*var(--dw))] px-[calc(8/412*100vw)] md:px-[calc(8/834*100vw)] lg:px-[calc(8/1440*var(--dw))] py-[calc(12/412*100vw)] md:py-[calc(8/834*100vw)] lg:py-[calc(8/1440*var(--dw))] inline-flex justify-center items-center rounded-full border sm:border-[calc(1.5/412*100vw)] md:border border-color[#30292C] overflow-hidden"
                            >
                                <LoopingText
                                    text={choice}
                                    className={`font-quicksand text-[calc(14/412*100vw)] md:text-[calc(16/834*100vw)] lg:text-[calc(18/1440*var(--dw))] font-semibold leading-[calc(16/412*100vw)] md:leading-[calc(20/834*100vw)] lg:leading-[calc(20/1440*var(--dw))] tracking-wider ${isSelected ? "text-white" : "text-[#3D568F]"
                                        }`}
                                />
                            </button>
                        );
                    })}
                </div>

                {choices.length > capacity && (
                    <div className="flex self-center items-center w-[calc(240/412*100vw)] md:w-[calc(240/834*100vw)] lg:w-[calc(230/1440*var(--dw))] h-auto gap-[calc(24/412*100vw)] md:gap-[calc(24/834*100vw)] lg:gap-[calc(24/1440*var(--dw))] pt-[calc(16/412*100vw)] md:pt-[calc(16/834*100vw)] lg:pt-[calc(16/1440*var(--dw))]">
                        <button
                            type="button"
                            disabled={isFirstPage}
                            onClick={() => goToPage(Math.max(page - 1, 1))}
                            className={`pt-[calc(12/412*100vw)] md:pt-[calc(12/834*100vw)] lg:pt-[calc(12/1440*var(--dw))] pl-[calc(16/412*100vw)] md:pl-[calc(16/834*100vw)] lg:pl-[calc(16/1440*var(--dw))] pr-[calc(16/412*100vw)] md:pr-[calc(16/834*100vw)] lg:pr-[calc(16/1440*var(--dw))] pb-[calc(12/412*100vw)] md:pb-[calc(12/834*100vw)] lg:pb-[calc(12/1440*var(--dw))] rounded-[calc(8/412*100vw)] md:rounded-[calc(8/834*100vw)] lg:rounded-[calc(8/1440*var(--dw))] ${isFirstPage
                                ? "text-[#8E8E8E]"
                                : "bg-[#3D568F] text-white shadow-[inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)] md:shadow-[inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                                }`}
                        >
                            <ArrowLeft className="h-[calc(16/412*100vw)] md:h-[calc(16/834*100vw)] lg:h-[calc(16/1440*var(--dw))] w-[calc(16/412*100vw)] md:w-[calc(16/834*100vw)] lg:w-[calc(16/1440*var(--dw))]" />
                        </button>

                        <div className="flex items-center gap-[calc(8/412*100vw)] md:gap-[calc(8/834*100vw)] lg:gap-[calc(8/1440*var(--dw))]">
                            {Array.from({ length: totalPages }, (_, index) => {
                                const pageNumber = index + 1;
                                const isSelected = page === pageNumber;

                                return (
                                    <button
                                        key={pageNumber}
                                        type="button"
                                        onClick={() => goToPage(pageNumber)}
                                        className={`w-full h-auto pt-[calc(12/412*100vw)] sm:pt-[calc(16/412*100vw)] md:pt-[calc(16/834*100vw)] lg:pt-[calc(16/1440*var(--dw))] pb-[calc(12/412*100vw)] sm:pb-[calc(16/412*100vw)] md:pb-[calc(16/834*100vw)] lg:pb-[calc(16/1440*var(--dw))] pl-[calc(15/412*100vw)] md:pl-[calc(15/834*100vw)] lg:pl-[calc(15/1440*var(--dw))] pr-[calc(15/412*100vw)] md:pr-[calc(15/834*100vw)] lg:pr-[calc(15/1440*var(--dw))] rounded-[calc(4/412*100vw)] md:rounded-[calc(8/834*100vw)] lg:rounded-[calc(8/1440*var(--dw))] font-quicksand text-[calc(14/412*100vw)] md:text-[calc(14/834*100vw)] lg:text-[calc(14/1440*var(--dw))] font-bold leading-[calc(16/412*100vw)] md:leading-[calc(16/834*100vw)] lg:leading-[calc(16/1440*var(--dw))] ${isSelected
                                            ? "bg-[#3D568F] text-white shadow-[inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)] md:shadow-[inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                                            : "text-[#3D568F]"
                                            }`}
                                    >
                                        {pageNumber}
                                    </button>
                                );
                            })}
                        </div>

                        <button
                            type="button"
                            disabled={isLastPage}
                            onClick={() => goToPage(Math.min(page + 1, totalPages))}
                            className={`pt-[calc(12/412*100vw)] md:pt-[calc(12/834*100vw)] lg:pt-[calc(12/1440*var(--dw))] pl-[calc(16/412*100vw)] md:pl-[calc(16/834*100vw)] lg:pl-[calc(16/1440*var(--dw))] pr-[calc(16/412*100vw)] md:pr-[calc(16/834*100vw)] lg:pr-[calc(16/1440*var(--dw))] pb-[calc(12/412*100vw)] md:pb-[calc(12/834*100vw)] lg:pb-[calc(12/1440*var(--dw))] rounded-[calc(8/412*100vw)] md:rounded-[calc(8/834*100vw)] lg:rounded-[calc(8/1440*var(--dw))] ${isLastPage
                                ? "text-[#8E8E8E]"
                                : "bg-[#3D568F] text-white shadow-[inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)] md:shadow-[inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                                }`}
                        >
                            <ArrowRight className="h-[calc(16/412*100vw)] md:h-[calc(16/834*100vw)] lg:h-[calc(16/1440*var(--dw))] w-[calc(16/412*100vw)] md:w-[calc(16/834*100vw)] lg:w-[calc(16/1440*var(--dw))]" />
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}
