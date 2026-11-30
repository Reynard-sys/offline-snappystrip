"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

type LoopingTextProps = {
    text: string;
    className?: string;
    speed?: number; // Speed in pixels per second
};

const useIsomorphicLayoutEffect =
    typeof window !== "undefined" ? useLayoutEffect : useEffect;

export default function LoopingText({
    text,
    className = "",
    speed = 25,
}: LoopingTextProps) {
    const containerRef = useRef<HTMLSpanElement>(null);
    const measurerRef = useRef<HTMLSpanElement>(null);
    const [isOverflowing, setIsOverflowing] = useState(false);
    const [textWidth, setTextWidth] = useState(0);

    useIsomorphicLayoutEffect(() => {
        const checkOverflow = () => {
            if (!containerRef.current || !measurerRef.current) return;
            const containerWidth = containerRef.current.clientWidth;
            const measuredWidth = Math.ceil(
                measurerRef.current.getBoundingClientRect().width
            );

            if (measuredWidth > containerWidth && containerWidth > 0) {
                setIsOverflowing(true);
                setTextWidth(measuredWidth);
            } else {
                setIsOverflowing(false);
                setTextWidth(0);
            }
        };

        checkOverflow();

        const containerEl = containerRef.current;
        let observer: ResizeObserver | null = null;

        if (containerEl && typeof ResizeObserver !== "undefined") {
            observer = new ResizeObserver(() => {
                checkOverflow();
            });
            observer.observe(containerEl);
        }

        if (typeof document !== "undefined" && "fonts" in document) {
            document.fonts.ready.then(checkOverflow).catch(() => {});
        }

        return () => {
            observer?.disconnect();
        };
    }, [text]);

    if (!text) {
        return null;
    }

    // Gap between repeated copies is 24px (pr-6)
    const gapWidth = 24;
    const duration = Math.max(3.5, (textWidth + gapWidth) / speed);

    return (
        <span
            ref={containerRef}
            className="relative block w-full min-w-0 overflow-hidden"
        >
            {/* Off-screen measurer to compute exact text width without truncation or marquee transforms */}
            <span
                ref={measurerRef}
                aria-hidden="true"
                className={`invisible absolute left-[-9999px] top-0 pointer-events-none whitespace-nowrap ${className}`}
            >
                {text}
            </span>

            {isOverflowing ? (
                <span
                    className="inline-flex w-max animate-loop-scroll will-change-transform"
                    style={{
                        animationDuration: `${duration}s`,
                    }}
                >
                    <span className="shrink-0 pr-6 inline-block">
                        <span className={className}>{text}</span>
                    </span>
                    <span aria-hidden="true" className="shrink-0 pr-6 inline-block">
                        <span className={className}>{text}</span>
                    </span>
                </span>
            ) : (
                <span className={`block w-full min-w-0 text-center truncate ${className}`}>
                    {text}
                </span>
            )}
        </span>
    );
}
