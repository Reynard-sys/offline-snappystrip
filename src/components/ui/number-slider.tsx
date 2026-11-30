"use client";
import Image from "next/image";
import { type PointerEvent as ReactPointerEvent, useRef } from "react";

type NumberSliderProps = {
    value: number;
    onChange: (value: number) => void;
    title?: string;
    min?: number;
    max?: number;
    step?: number;
    resetValue?: number;
    bg?: string;
};

const DOUBLE_TAP_MS = 350;
const TAP_MOVE_TOLERANCE_PX = 12;

export default function NumberSlider({
    title,
    value,
    onChange,
    min = 0,
    max = 360,
    step = 1,
    resetValue = 0,
    bg = "bg-[linear-gradient(90deg,red,orange,yellow,lime,cyan,blue,magenta,red)]",
}: NumberSliderProps) {
    const tapStartRef = useRef<{ x: number; y: number } | null>(null);
    const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null);
    const controlSize = "var(--control-size)";
    const clampedValue = Math.min(max, Math.max(min, value));
    const percentage = max === min ? 0 : (clampedValue - min) / (max - min);
    const clampedResetValue = Math.min(max, Math.max(min, resetValue));

    const handlePointerDown = (event: ReactPointerEvent<HTMLInputElement>) => {
        tapStartRef.current = { x: event.clientX, y: event.clientY };
    };

    const handlePointerUp = (event: ReactPointerEvent<HTMLInputElement>) => {
        const tapStart = tapStartRef.current;
        tapStartRef.current = null;

        if (!tapStart) return;

        const moveDistance = Math.hypot(event.clientX - tapStart.x, event.clientY - tapStart.y);

        if (moveDistance > TAP_MOVE_TOLERANCE_PX) {
            lastTapRef.current = null;
            return;
        }

        const now = Date.now();
        const lastTap = lastTapRef.current;
        const isDoubleTap = Boolean(
            lastTap
            && now - lastTap.time <= DOUBLE_TAP_MS
            && Math.hypot(event.clientX - lastTap.x, event.clientY - lastTap.y) <= TAP_MOVE_TOLERANCE_PX,
        );

        if (isDoubleTap) {
            lastTapRef.current = null;
            onChange(clampedResetValue);
            return;
        }

        lastTapRef.current = { time: now, x: event.clientX, y: event.clientY };
    };

    return (
        <div className="w-[calc(323/412*100vw)] md:w-[calc(518/834*100vw)] lg:w-[calc(538/1440*var(--dw))] flex flex-col items-start gap-[calc(12/412*100vw)] md:gap-[calc(12/834*100vw)] lg:gap-[calc(12/1440*var(--dw))]">
            {title && (
                <div className="w-full flex items-center justify-between">
                    <h3 className="font-quicksand text-[calc(14/412*100vw)] md:text-[calc(16/834*100vw)] lg:text-[calc(18/1440*var(--dw))] font-bold text-[#4F4448] leading-[calc(16/412*100vw)] md:leading-[calc(16/834*100vw)] lg:leading-[calc(18/1440*var(--dw))] tracking-wide">
                        {title}
                    </h3>

                    <p className="font-quicksand text-[calc(14/412*100vw)] md:text-[calc(16/834*100vw)] lg:text-[calc(18/1440*var(--dw))] font-bold text-[#4F4448] leading-[calc(16/412*100vw)] md:leading-[calc(16/834*100vw)] lg:leading-[calc(18/1440*var(--dw))] tracking-wide">
                        {value}
                    </p>
                </div>
            )
            }
            <div className="relative flex h-[calc(42/412*100vw)] md:h-[calc(42/834*100vw)] lg:h-[calc(42/1440*var(--dw))] w-[calc(323/412*100vw)] md:w-[calc(518/834*100vw)] lg:w-[calc(538/1440*var(--dw))] items-center overflow-visible">
                <div className={`absolute top-1/2 h-[calc(12/412*100vw)] md:h-[calc(12/834*100vw)] lg:h-[calc(13/1440*var(--dw))] w-full -translate-y-1/2 rounded-[calc(20/412*100vw)] md:rounded-[calc(20/834*100vw)] lg:rounded-[calc(20/1440*var(--dw))] border sm:border-[calc(1.5/412*100vw)] md:border lg:border border-[#3D3538] ${bg}`} />
                <input
                    type="range"
                    min={min}
                    max={max}
                    step={step}
                    value={clampedValue}
                    onChange={(e) => onChange(Number(e.target.value))}
                    onPointerDown={handlePointerDown}
                    onPointerUp={handlePointerUp}
                    onDoubleClick={() => onChange(clampedResetValue)}
                    className="absolute inset-0 z-20 h-full w-full cursor-pointer touch-manipulation opacity-0"
                />

                <div
                    className="
                    pointer-events-none
                    absolute
                    top-1/2
                    md:top-[calc(24/834*100vw)]
                    lg:top-[calc(22/1440*var(--dw))]
                    z-10
                    shrink-0
                    -translate-y-1/2

                    [--control-size:calc(42/412*100vw)]
                    md:[--control-size:calc(42/834*100vw)]
                    lg:[--control-size:calc(40/1440*var(--dw))]
                "
                    style={{
                        width: controlSize,
                        height: controlSize,
                        left: `calc(${percentage} * (100% - ${controlSize}))`,
                    }}
                >
                    <Image
                        src="/ui/snappy-logo.webp"
                        alt=""
                        width={500}
                        height={24}
                        className="w-[calc(42/412*100vw)] md:w-[calc(42/834*100vw)] lg:w-[calc(42/1440*var(--dw))] h-auto"
                    />

                </div>
            </div>
        </div >
    );
}
