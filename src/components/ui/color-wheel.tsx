"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import DefaultButton from "./default-button";
import { X } from "lucide-react";
import ActionButton from "./action-button";

type ColorWheelProps = {
    isOpen: boolean;
    onClose: () => void;
    value?: string;
    onChange?: (value: string) => void;
};

const normalizeHex = (value: string) =>
    value.replace(/[^0-9a-fA-F]/g, "").slice(0, 6).toUpperCase();

const clamp = (value: number, min: number, max: number) =>
    Math.min(max, Math.max(min, value));

const rgbToHex = (red: number, green: number, blue: number) =>
    [red, green, blue]
        .map((value) => clamp(Math.round(value), 0, 255).toString(16).padStart(2, "0"))
        .join("")
        .toUpperCase();

function hslToHex(hue: number, saturation: number, lightness: number) {
    const normalizedHue = (((hue % 360) + 360) % 360) / 360;
    const s = clamp(saturation, 0, 100) / 100;
    const l = clamp(lightness, 0, 100) / 100;

    if (s === 0) {
        return rgbToHex(l * 255, l * 255, l * 255);
    }

    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    const hueToRgb = (tValue: number) => {
        let t = tValue;

        if (t < 0) t += 1;
        if (t > 1) t -= 1;
        if (t < 1 / 6) return p + (q - p) * 6 * t;
        if (t < 1 / 2) return q;
        if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;

        return p;
    };

    return rgbToHex(
        hueToRgb(normalizedHue + 1 / 3) * 255,
        hueToRgb(normalizedHue) * 255,
        hueToRgb(normalizedHue - 1 / 3) * 255,
    );
}

function colorToHex(value: string) {
    const trimmedValue = value.trim();
    const normalizedHex = normalizeHex(trimmedValue);

    if (normalizedHex.length === 6) {
        return normalizedHex;
    }

    const rgbMatch = trimmedValue.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i);

    if (rgbMatch) {
        return rgbToHex(Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3]));
    }

    const hslMatch = trimmedValue.match(/^hsla?\(\s*(-?[\d.]+)\s*,\s*([\d.]+)%\s*,\s*([\d.]+)%/i);

    if (hslMatch) {
        return hslToHex(Number(hslMatch[1]), Number(hslMatch[2]), Number(hslMatch[3]));
    }

    return "FFFFFF";
}

function hsvToHex(h: number, s: number, v: number) {
    const c = v * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = v - c;

    let r = 0;
    let g = 0;
    let b = 0;

    if (h < 60) [r, g, b] = [c, x, 0];
    else if (h < 120) [r, g, b] = [x, c, 0];
    else if (h < 180) [r, g, b] = [0, c, x];
    else if (h < 240) [r, g, b] = [0, x, c];
    else if (h < 300) [r, g, b] = [x, 0, c];
    else[r, g, b] = [c, 0, x];

    return [r, g, b]
        .map((value) =>
            Math.round((value + m) * 255)
                .toString(16)
                .padStart(2, "0")
        )
        .join("")
        .toUpperCase();
}

function hexToHsv(hex: string): { h: number; s: number; v: number } {
    const r = parseInt(hex.slice(0, 2), 16) / 255;
    const g = parseInt(hex.slice(2, 4), 16) / 255;
    const b = parseInt(hex.slice(4, 6), 16) / 255;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const d = max - min;

    let h = 0;
    if (d !== 0) {
        if (max === r) h = ((g - b) / d) % 6;
        else if (max === g) h = (b - r) / d + 2;
        else h = (r - g) / d + 4;
        h = h * 60;
        if (h < 0) h += 360;
    }

    const s = max === 0 ? 0 : d / max;
    const v = max;

    return { h, s, v };
}

export default function ColorWheel({
    isOpen,
    onClose,
    value = "#FFFFFF",
    onChange,
}: ColorWheelProps) {
    const wheelRef = useRef<HTMLDivElement>(null);
    const [hex, setHex] = useState(() => colorToHex(value));
    const [pickerPosition, setPickerPosition] = useState({ x: 120, y: 120 });

    const updatePickerFromHex = useCallback((hexValue: string) => {
        const wheel = wheelRef.current;
        if (!wheel || hexValue.length !== 6) return;

        const { h, s } = hexToHsv(hexValue);
        const rect = wheel.getBoundingClientRect();
        const radius = rect.width / 2;

        const distance = s * radius * 0.65;

        const angleRad = (h * Math.PI) / 180;
        const dx = Math.sin(angleRad) * distance;
        const dy = -Math.cos(angleRad) * distance;

        setPickerPosition({ x: radius + dx, y: radius + dy });
    }, []);

    useEffect(() => {
        if (!isOpen) return;

        document.documentElement.style.overflow = "hidden";
        document.body.style.overflow = "hidden";

        return () => {
            document.documentElement.style.overflow = "";
            document.body.style.overflow = "";
        };
    }, [isOpen]);

    useEffect(() => {
        if (!isOpen) return;

        const resolvedHex = colorToHex(value);

        const frame = requestAnimationFrame(() => {
            setHex(resolvedHex);
            updatePickerFromHex(resolvedHex);
        });

        return () => {
            cancelAnimationFrame(frame);
        };
    }, [isOpen, updatePickerFromHex, value]);

    useEffect(() => {
        if (!isOpen) return;

        const handleResize = () => {
            requestAnimationFrame(() => {
                updatePickerFromHex(hex);
            });
        };

        window.addEventListener("resize", handleResize);

        return () => {
            window.removeEventListener("resize", handleResize);
        };
    }, [isOpen, updatePickerFromHex, hex]);

    const updateColorFromPointer = (clientX: number, clientY: number) => {
        const wheel = wheelRef.current;
        if (!wheel) return;

        const rect = wheel.getBoundingClientRect();
        const radius = rect.width / 2;
        const centerX = rect.left + radius;
        const centerY = rect.top + radius;

        const dx = clientX - centerX;
        const dy = clientY - centerY;
        const distance = Math.min(Math.sqrt(dx * dx + dy * dy), radius);

        const angle = Math.atan2(dx, -dy);
        let hue = (angle * 180) / Math.PI;
        if (hue < 0) hue += 360;
        const saturation = Math.min(distance / (radius * 0.65), 1);

        const clampedDx = distance > 0 ? (dx / Math.sqrt(dx * dx + dy * dy)) * distance : 0;
        const clampedDy = distance > 0 ? (dy / Math.sqrt(dx * dx + dy * dy)) * distance : 0;
        const limitedX = radius + clampedDx;
        const limitedY = radius + clampedDy;

        setPickerPosition({ x: limitedX, y: limitedY });
        setHex(hsvToHex(hue, saturation, 1));
    };

    const handleHexChange = (value: string) => {
        const cleaned = normalizeHex(value);

        setHex(cleaned);

        if (cleaned.length === 6) {
            updatePickerFromHex(cleaned);
        }
    };

    const handleCancel = () => {
        const resolvedHex = colorToHex(value);

        setHex(resolvedHex);
        updatePickerFromHex(resolvedHex);
        onClose();
    };

    const handleApply = () => {
        if (hex.length !== 6) return;

        onChange?.(`#${hex}`);
        onClose();
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
            <div className="w-[calc(357/412*100vw)] md:w-[calc(389/834*100vw)] lg:w-[calc(516/1440*var(--dw))] h-[calc(643/412*100vw)] md:h-[calc(694/834*100vw)] lg:h-[calc(680/1440*var(--dw))] rounded-[calc(8/412*100vw)] md:rounded-[calc(8/834*100vw)] lg:rounded-[calc(8/1440*var(--dw))] bg-white p-[calc(24/412*100vw)] md:p-[calc(24/834*100vw)] lg:p-[calc(24/1440*var(--dw))] border border-[#7A5365]">
                <div className="flex flex-col justify-center gap-[calc(12/412*100vw)] md:gap-[calc(12/834*100vw)] lg:gap-[calc(12/1440*var(--dw))]">
                    <div className="flex items-center justify-between">
                        <div className="w-full flex justify-end">
                            <button
                                type="button"
                                onClick={handleCancel}
                                className="flex items-center justify-center"
                            >
                                <DefaultButton
                                    width="w-[calc(45/412*100vw)] md:w-[calc(45/834*100vw)] lg:w-[calc(45/1440*var(--dw))]"
                                    height="h-[calc(28/412*100vw)] md:h-[calc(28/834*100vw)] lg:h-[calc(28/1440*var(--dw))]"
                                    bg="bg-[#8F3D3D]"
                                    outlineClassName="outline-none"
                                    className="flex items-center justify-center"
                                >
                                    <span className="flex h-[calc(13/412*100vw)] md:h-[calc(13/834*100vw)] lg:h-[calc(13/1440*var(--dw))] w-[calc(13/412*100vw)] md:w-[calc(13/834*100vw)] lg:w-[calc(13/1440*var(--dw))] items-center justify-center rounded-full bg-white">
                                        <X
                                            className="h-[calc(10/412*100vw)] md:h-[calc(10/834*100vw)] lg:h-[calc(10/1440*var(--dw))] w-[calc(10/412*100vw)] md:w-[calc(10/834*100vw)] lg:w-[calc(20/1440*var(--dw))] text-[#8F3D3D]"
                                            strokeWidth={5}
                                        />
                                    </span>
                                </DefaultButton>
                            </button>
                        </div>
                    </div>

                    <div className="flex flex-col justify-start gap-[calc(4/412*100vw)] md:gap-[calc(12/834*100vw)] lg:gap-[calc(4/1440*var(--dw))]">
                        <p className="text-[calc(24/412*100vw)] md:text-[calc(24/834*100vw)] lg:text-[calc(24/1440*var(--dw))] font-quicksand font-bold text-[#3D3538]">
                            Advanced Settings
                        </p>
                        <p className="text-[calc(14/412*100vw)] md:text-[calc(14/834*100vw)] lg:text-[calc(14/1440*var(--dw))] font-quicksand font-bold text-[#3D3538]">
                            Color Wheel
                        </p>
                    </div>

                    <div className="mt-[calc(24/412*100vw)] md:mt-[calc(24/834*100vw)] lg:mt-[calc(0/1440*var(--dw))] flex w-full justify-center">
                        <div
                            ref={wheelRef}
                            onPointerDown={(event) => {
                                event.currentTarget.setPointerCapture(event.pointerId);
                                updateColorFromPointer(event.clientX, event.clientY);
                            }}
                            onPointerMove={(event) => {
                                if (event.buttons !== 1) return;
                                updateColorFromPointer(event.clientX, event.clientY);
                            }}
                            className="relative h-[calc(285/412*100vw)] md:h-[calc(309/834*100vw)] lg:h-[calc(309/1440*var(--dw))] w-[calc(285/412*100vw)] md:w-[calc(309/834*100vw)] lg:w-[calc(309/1440*var(--dw))] cursor-pointer touch-none rounded-full outline sm:outline-[calc(2.75/412*100vw)] md:outline-[calc(2.75/834*100vw)] lg:outline-[calc(2.75/1440*var(--dw))] outline-[#3D3538]"
                            style={{
                                background:
                                    "radial-gradient(circle, white 0%, transparent 65%), conic-gradient(red, yellow, lime, cyan, blue, magenta, red)",
                            }}
                        >
                            <div
                                className="absolute h-[calc(18/412*100vw)] md:h-[calc(18/834*100vw)] lg:h-[calc(23/1440*var(--dw))] w-[calc(18/412*100vw)] md:w-[calc(18/834*100vw)] lg:w-[calc(23/1440*var(--dw))] -translate-x-1/2 -translate-y-1/2 rounded-full border-[calc(2/412*100vw)] md:border-[calc(2/834*100vw)] lg:border-[calc(2/1440*var(--dw))] border-white shadow-[0px_2px_6px_rgba(0,0,0,0.35)]"
                                style={{
                                    left: pickerPosition.x,
                                    top: pickerPosition.y,
                                    backgroundColor: `#${hex}`,
                                }}
                            />
                        </div>
                    </div>

                    <div className="flex flex-col justify-start gap-[calc(4/412*100vw)] md:gap-[calc(12/834*100vw)] lg:gap-[calc(4/1440*var(--dw))] md:mt-[calc(8/834*100vw)] lg:mt-0">
                        <p className="text-[calc(14/412*100vw)] md:text-[calc(14/834*100vw)] lg:text-[calc(12/1440*var(--dw))] font-quicksand font-bold text-[#3D3538]">
                            Hex Code
                        </p>

                        <div className="w-full h-[calc(48/412*100vw)] md:h-[calc(48/834*100vw)] lg:h-[calc(48/1440*var(--dw))] flex items-center border sm:border-[calc(1.5/412*100vw)] md:border-[calc(1.5/834*100vw)] lg:border-[calc(1.5/1440*var(--dw))] border-[#3D3538] rounded-[calc(12/412*100vw)] md:rounded-[calc(12/834*100vw)] lg:rounded-[calc(12/1440*var(--dw))] px-[calc(16/412*100vw)] md:px-[calc(16/834*100vw)] lg:px-[calc(16/1440*var(--dw))] bg-[#FDFDF5]">
                            <span className="font-quicksand text-[calc(14/412*100vw)] md:text-[calc(14/834*100vw)] lg:text-[calc(18/1440*var(--dw))] font-bold text-[#3D3538]">
                                #
                            </span>

                            <input
                                value={hex}
                                onChange={(event) => handleHexChange(event.target.value)}
                                maxLength={6}
                                className="w-full bg-transparent font-quicksand text-[calc(14/412*100vw)] md:text-[calc(14/834*100vw)] lg:text-[calc(18/1440*var(--dw))] font-bold text-[#3D3538] outline-none"
                            />

                            <div
                                className="w-[calc(28/412*100vw)] md:w-[calc(28/834*100vw)] lg:w-[calc(28/1440*var(--dw))] h-[calc(28/412*100vw)] md:h-[calc(28/834*100vw)] lg:h-[calc(28/1440*var(--dw))] rounded-[calc(6/412*100vw)] md:rounded-[calc(6/834*100vw)] lg:rounded-[calc(6/1440*var(--dw))] border sm:border-[calc(1.5/412*100vw)] md:border-[calc(1.5/834*100vw)] lg:border-[calc(1.5/1440*var(--dw))] border-[#3D3538] shrink-0 ml-[calc(8/412*100vw)] md:ml-[calc(8/834*100vw)] lg:ml-[calc(8/1440*var(--dw))]"
                                style={{ backgroundColor: hex.length === 6 ? `#${hex}` : '#FFFFFF' }}
                            />
                        </div>
                    </div>
                    <div className="w-full flex items-center justify-between gap-[calc(12/412*100vw)] md:gap-[calc(12/834*100vw)] lg:gap-[calc(12/1440*var(--dw))] mt-[calc(12/412*100vw)] md:mt-[calc(12/834*100vw)] lg:mt-0">
                        <button
                            type="button"
                            onClick={handleCancel}
                            className="min-w-0 flex-1"
                        >
                            <ActionButton
                                width="w-full"
                                height={"h-[calc(40/412*100vw)] md:h-[calc(40/834*100vw)] lg:h-[calc(51/1440*var(--dw))]"}
                                color="bg-[#FABAC8]"
                                shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_rgba(61,86,143,1),inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)] md:shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                                px="px-[calc(2/412*100vw)] md:px-[calc(2/834*100vw)] lg:px-[calc(2/1440*var(--dw))]">
                                <h3
                                    className="text-[calc(16/412*100vw)] md:text-[calc(18/834*100vw)] lg:text-[calc(20/1440*var(--dw))] font-normal font-happy text-white [-webkit-text-stroke:calc(1/412*100vw)_#4F4448] md:[-webkit-text-stroke:calc(1/834*100vw)_#4F4448] lg:[-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448] leading-8">
                                    Cancel
                                </h3>
                            </ActionButton>
                        </button>
                        <button
                            type="button"
                            onClick={handleApply}
                            disabled={hex.length !== 6}
                            className="min-w-0 flex-1 disabled:opacity-60"
                        >
                            <ActionButton
                                width="w-full"
                                height={"h-[calc(40/412*100vw)] md:h-[calc(40/834*100vw)] lg:h-[calc(51/1440*var(--dw))]"}
                                color="bg-[#3D568F]"
                                shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_rgba(61,86,143,1),inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)] md:shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                                px="px-[calc(2/412*100vw)] md:px-[calc(2/834*100vw)] lg:px-[calc(2/1440*var(--dw))]">
                                <h3
                                    className="text-[calc(16/412*100vw)] md:text-[calc(18/834*100vw)] lg:text-[calc(20/1440*var(--dw))] font-normal font-happy text-white [-webkit-text-stroke:calc(1/412*100vw)_#4F4448] md:[-webkit-text-stroke:calc(1/834*100vw)_#4F4448] lg:[-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448] leading-8">
                                    Apply
                                </h3>
                            </ActionButton>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
