"use client";

import Image from "next/image";

type ZoomProps = {
    value: number;
    onChange: (value: number) => void;
    disabled?: boolean;
    title?: string;
    width?: string;
};

const MIN_ZOOM = 0;
const MAX_ZOOM = 100;
const ZOOM_STEP = 1;

const clampZoom = (value: number) =>
    Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value));

export default function Zoom({
    value,
    onChange,
    disabled = false,
    title = "Upload size",
    width = "w-[calc(569/1440*var(--dw))]"
}: ZoomProps) {
    const clampedValue = clampZoom(value);
    const percentage = clampedValue / MAX_ZOOM;
    const decreaseDisabled = disabled || clampedValue <= MIN_ZOOM;
    const increaseDisabled = disabled || clampedValue >= MAX_ZOOM;

    const updateZoom = (nextValue: number) => {
        if (disabled) return;
        onChange(clampZoom(nextValue));
    };

    return (
        <div
            aria-disabled={disabled}
            className={`flex flex-col items-start gap-[calc(12/1440*var(--dw))] transition-[filter,opacity] ${disabled ? "opacity-85 grayscale" : ""
                }`}
        >
            <h3 className="font-quicksand text-[calc(18/1440*var(--dw))] font-bold text-[#4F4448] translate-x-[calc(0/1440*var(--dw))] leading-[calc(18/1440*var(--dw))] tracking-wide">
                {title}
            </h3>

            <div className={`flex h-[calc(78/1440*var(--dw))] ${width} items-center justify-between rounded-[calc(9/1440*var(--dw))] border border-[#3D3538] bg-white px-[calc(12/1440*var(--dw))]`}>
                <button
                    type="button"
                    aria-label="Zoom out"
                    disabled={decreaseDisabled}
                    onClick={() => updateZoom(clampedValue - ZOOM_STEP)}
                    className="flex h-[calc(38/1440*var(--dw))] w-[calc(38/1440*var(--dw))] shrink-0 items-center justify-center rounded-full bg-[#3D568F] font-quicksand text-[calc(24/1440*var(--dw))] font-bold leading-none text-white shadow-[inset_-2.0651838779449463px_-2.0651838779449463px_4.130367755889893px_0px_rgba(0,0,0,0.25)] disabled:cursor-not-allowed"
                >
                    <span aria-hidden="true">−</span>
                </button>

                <div className="relative flex h-[calc(38/1440*var(--dw))] w-[calc(445/1440*var(--dw))] items-center">
                    <div className="absolute left-0 top-1/2 h-[calc(12/1440*var(--dw))] w-full -translate-y-1/2 rounded-full border border-[#3D3538] bg-[#F2DDDC]" />
                    <input
                        type="range"
                        aria-label="Zoom"
                        min={MIN_ZOOM}
                        max={MAX_ZOOM}
                        step={ZOOM_STEP}
                        value={clampedValue}
                        disabled={disabled}
                        onChange={(event) => updateZoom(Number(event.target.value))}
                        className="absolute inset-0 z-20 h-full w-full cursor-pointer touch-none opacity-0 disabled:cursor-not-allowed"
                    />
                    <div
                        className="pointer-events-none absolute top-1/2 z-10 h-[calc(38/1440*var(--dw))] w-[calc(38/1440*var(--dw))] -translate-y-1/2"
                        style={{
                            left: `calc(${percentage} * (100% - calc(38/1440*var(--dw))))`,
                        }}
                    >
                        <Image
                            src="/ui/snappy-logo.webp"
                            alt=""
                            width={500}
                            height={38}
                            className="h-auto w-full"
                        />
                    </div>
                </div>

                <button
                    type="button"
                    aria-label="Zoom in"
                    disabled={increaseDisabled}
                    onClick={() => updateZoom(clampedValue + ZOOM_STEP)}
                    className="flex h-[calc(38/1440*var(--dw))] w-[calc(38/1440*var(--dw))] shrink-0 items-center justify-center rounded-full bg-[#3D568F] font-quicksand text-[calc(24/1440*var(--dw))] font-bold leading-none text-white shadow-[inset_-2.0651838779449463px_-2.0651838779449463px_4.130367755889893px_0px_rgba(0,0,0,0.25)] disabled:cursor-not-allowed"
                >
                    <span aria-hidden="true">+</span>
                </button>
            </div>
        </div>
    );
}
