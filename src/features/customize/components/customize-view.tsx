"use client";

import SelectButton from "@/components/ui/select-button";
import { type PointerEvent as ReactPointerEvent, useEffect, useMemo, useRef, useState } from "react";
import ActionButton from "@/components/ui/action-button";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ColorSlider from "@/components/ui/color-slider";
import PastelSlider from "@/components/ui/pastel-slider";
import ColorPreset from "@/components/ui/color-preset";
import { presetColors } from "@/components/landing/data/page";
import NumberSlider from "@/components/ui/number-slider";
import Customization from "@/components/ui/customization";
import DesktopCustomization from "@/components/ui/desktop-customization";
import Pagination from "@/components/ui/pagination";
import ColorWheel from "@/components/ui/color-wheel";
import MinimalistEditor from "@/components/ui/minimalistEditor";
import { usePhotoboothSessionStore } from "@/stores/photobooth-session-store";
import DefaultButton from "@/components/ui/default-button";
import PinchResizeButton from "@/components/ui/pinch-resize";
import { TextAlignCenter, RotateCcw, CircleCheck } from "lucide-react";
import ResponsiveNavbar from "@/components/ui/responsive-navbar";
import PageBackground from "@/components/ui/page-background";
import CustomStripUploadRouteGuard from "@/components/ui/custom-strip-upload-route-guard";

const hexToHue = (hex: string) => {
    const cleaned = hex.replace(/[^0-9a-fA-F]/g, "").slice(0, 6);
    if (cleaned.length !== 6) return 0;
    if (cleaned.toUpperCase() === "FFFFFF") return 0;
    if (cleaned === "000000") return 360;

    const r = parseInt(cleaned.slice(0, 2), 16) / 255;
    const g = parseInt(cleaned.slice(2, 4), 16) / 255;
    const b = parseInt(cleaned.slice(4, 6), 16) / 255;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const delta = max - min;

    if (delta === 0) return 0;

    let hue = 0;
    if (max === r) hue = ((g - b) / delta) % 6;
    else if (max === g) hue = (b - r) / delta + 2;
    else hue = (r - g) / delta + 4;

    return Math.round((hue * 60 + 360) % 360);
};

const colorToHue = (color: string) => {
    const hslMatch = color.match(/^hsl\(\s*(-?\d+(?:\.\d+)?)/i);

    if (hslMatch) {
        return Math.round(((Number(hslMatch[1]) % 360) + 360) % 360);
    }

    return hexToHue(color);
};

const getToneColor = (hue: number, toneAmount: number) => {
    const normalizedHue = ((hue % 360) + 360) % 360;
    const clampedTone = Math.min(100, Math.max(0, toneAmount));
    const distanceFromBase = Math.abs(clampedTone - 50) / 50;
    const saturation = 90 * (1 - distanceFromBase);
    const lightness = 100 - clampedTone;

    return `hsl(${normalizedHue}, ${saturation}%, ${lightness}%)`;
};

const FRAME_TOP_GAP = 80;
const FRAME_GAP = 40;
const BASE_FRAME_WIDTH_VALUE = 5;
const BASE_FRAME_ROTATION = 0;
const FRAME_WIDTH_SCALE_STEP = 0.05;
const CUSTOMIZE_ORIGIN_STORAGE_KEY = "snapstrip:customize-origin";

const getFrameRotation = (value: number) => Math.round(Math.min(90, Math.max(-90, value)));

// -------------------------------------------------------------
// MOBILE CUSTOMIZE (Matching baseline src/components/customize/mobile/page.tsx)
// -------------------------------------------------------------
const mobileSlotFrameByMode: Record<
    string,
    {
        width: number;
        height: number;
        frameWidth: number;
        frameAspectRatio: number;
        previewWidth: number;
        uploadPreviewWidth: number;
    }
> = {
    "IG story": {
        width: 1080,
        height: 1920,
        frameWidth: 924.44,
        frameAspectRatio: 16 / 9,
        previewWidth: 228,
        uploadPreviewWidth: 360,
    },
    "Standard 3": {
        width: 600,
        height: 1400,
        frameWidth: 518,
        frameAspectRatio: 14 / 9,
        previewWidth: 190,
        uploadPreviewWidth: 274,
    },
    "Standard 4": {
        width: 600,
        height: 1800,
        frameWidth: 518,
        frameAspectRatio: 14 / 9,
        previewWidth: 148,
        uploadPreviewWidth: 212,
    },
};

function MobileCustomize() {
    const {
        finalStripConfig,
        numberOfShots,
        selectedFilter,
        selectedMode: createSelectedMode,
        createDesign,
        setFinalStripConfig,
    } = usePhotoboothSessionStore();

    const savedMinimalistConfig =
        finalStripConfig.editorMode === "minimalist" || finalStripConfig.editorMode === "custom"
            ? finalStripConfig
            : null;
    const selectedCreateFrame =
        mobileSlotFrameByMode[createSelectedMode] ?? mobileSlotFrameByMode["IG story"];
    const savedCustomConfig =
        finalStripConfig.editorMode === "custom" ? finalStripConfig.customStrip : null;
    const savedSlotShapes = savedCustomConfig
        ? Object.fromEntries(savedCustomConfig.slots.map((slot, index) => [index, slot.shape]))
        : savedMinimalistConfig?.slotShapes ?? {};
    const savedSlotFramePositions = savedCustomConfig
        ? Object.fromEntries(savedCustomConfig.slots.map((slot, index) => [index, { x: slot.x, y: slot.y }]))
        : {};
    const savedSlotFrameWidths = savedCustomConfig
        ? Object.fromEntries(
            savedCustomConfig.slots.map((slot, index) => [
                index,
                BASE_FRAME_WIDTH_VALUE +
                    (slot.width / selectedCreateFrame.frameWidth - 1) / FRAME_WIDTH_SCALE_STEP,
            ]),
        )
        : {};
    const savedSlotFrameRotations = savedCustomConfig
        ? Object.fromEntries(
            savedCustomConfig.slots.map((slot, index) => [
                index,
                getFrameRotation(slot.rotation),
            ]),
        )
        : {};

    const [selectedSlotIndex, setSelectedSlotIndex] = useState(0);
    const [slotShapes, setSlotShapes] = useState<Record<number, string>>(savedSlotShapes);
    const [selectedBorderColor, setSelectedBorderColor] = useState(
        savedMinimalistConfig?.borderColor ?? "#FFFFFF",
    );
    const [borderHue, setBorderHue] = useState(
        colorToHue(savedMinimalistConfig?.borderColor ?? "#FFFFFF"),
    );
    const [borderTone, setBorderTone] = useState(50);
    const [borderThickness, setBorderThickness] = useState(
        savedMinimalistConfig?.borderThickness ?? 0,
    );
    const [slotFramePositions, setSlotFramePositions] =
        useState<Record<number, { x: number; y: number }>>(savedSlotFramePositions);
    const [slotFrameWidths, setSlotFrameWidths] =
        useState<Record<number, number>>(savedSlotFrameWidths);
    const [slotFrameRotations, setSlotFrameRotations] =
        useState<Record<number, number>>(savedSlotFrameRotations);
    const [editingSlotIndex, setEditingSlotIndex] = useState<number | null>(null);
    const [openCustomization, setOpenCustomization] = useState<string | null>("shape");
    const [isBorderModalOpen, setIsBorderModalOpen] = useState(false);
    const router = useRouter();
    const [isSaving, setIsSaving] = useState(false);
    const [createImageSize, setCreateImageSize] = useState({ width: 0, height: 0 });
    const stripPreviewRef = useRef<HTMLDivElement>(null);
    const [stripPreviewSize, setStripPreviewSize] = useState({ width: 0, height: 0 });
    const [backRoute, setBackRoute] = useState("/create");
    const slotDragStartRef = useRef<{
        pointerId: number;
        clientX: number;
        clientY: number;
        x: number;
        y: number;
    } | null>(null);

    const slotChoices = useMemo(
        () => Array.from({ length: numberOfShots }, (_, index) => `Slot ${index + 1}`),
        [numberOfShots],
    );

    useEffect(() => {
        Promise.resolve().then(() => {
            const customizeOrigin = window.sessionStorage.getItem(CUSTOMIZE_ORIGIN_STORAGE_KEY);
            setBackRoute(customizeOrigin === "collection" ? "/collection" : "/create");
        });
    }, []);

    const resolvedSelectedSlotIndex = Math.min(
        selectedSlotIndex,
        Math.max(0, numberOfShots - 1),
    );
    const selectedSlot = slotChoices[resolvedSelectedSlotIndex] ?? slotChoices[0] ?? "Slot 1";
    const selectedShape = slotShapes[resolvedSelectedSlotIndex] ?? "Basic";
    const selectedFrameWidth = slotFrameWidths[resolvedSelectedSlotIndex] ?? BASE_FRAME_WIDTH_VALUE;
    const selectedFrameRotation = getFrameRotation(
        slotFrameRotations[resolvedSelectedSlotIndex] ?? BASE_FRAME_ROTATION,
    );
    const previewScale =
        stripPreviewSize.width > 0
            ? stripPreviewSize.width / selectedCreateFrame.width
            : selectedCreateFrame.previewWidth / selectedCreateFrame.width;

    const getFrameWidthScale = (value: number) =>
        1 + (value - BASE_FRAME_WIDTH_VALUE) * FRAME_WIDTH_SCALE_STEP;

    const getSlotFrame = (index: number) => {
        const frameWidthValue = slotFrameWidths[index] ?? BASE_FRAME_WIDTH_VALUE;
        const frameWidthScale = getFrameWidthScale(frameWidthValue);
        const frameWidth = selectedCreateFrame.frameWidth * frameWidthScale;
        const frameHeight = frameWidth / selectedCreateFrame.frameAspectRatio;
        const defaultFrameX =
            (selectedCreateFrame.width - selectedCreateFrame.frameWidth) / 2 +
            (selectedCreateFrame.frameWidth - frameWidth) / 2;
        const baseFrameHeight =
            selectedCreateFrame.frameWidth / selectedCreateFrame.frameAspectRatio;
        const defaultFrameY =
            FRAME_TOP_GAP +
            index * (baseFrameHeight + FRAME_GAP) +
            (baseFrameHeight - frameHeight) / 2;
        const position = slotFramePositions[index] ?? {
            x: defaultFrameX,
            y: defaultFrameY,
        };

        return {
            x: position.x,
            y: position.y,
            width: frameWidth,
            height: frameHeight,
            rotation: getFrameRotation(slotFrameRotations[index] ?? BASE_FRAME_ROTATION),
        };
    };

    const selectedSlotFrame = getSlotFrame(resolvedSelectedSlotIndex);
    const previewSlotFrames = Array.from({ length: numberOfShots }, (_, index) => ({
        index,
        frame: getSlotFrame(index),
        isSelected: index === resolvedSelectedSlotIndex,
    }));

    useEffect(() => {
        const previewElement = stripPreviewRef.current;
        if (!previewElement) return;

        const measure = () => {
            const rect = previewElement.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) {
                setStripPreviewSize({
                    width: rect.width,
                    height: rect.height,
                });
            }
        };

        measure();

        const resizeObserver = new ResizeObserver(measure);
        resizeObserver.observe(previewElement);

        return () => resizeObserver.disconnect();
    }, []);

    useEffect(() => {
        if (!createDesign.photoUrl) {
            Promise.resolve().then(() => {
                setCreateImageSize({ width: 0, height: 0 });
            });
            return;
        }

        const image = new window.Image();
        image.onload = () => {
            setCreateImageSize({
                width: image.naturalWidth,
                height: image.naturalHeight,
            });
        };
        image.src = createDesign.photoUrl;

        if (image.complete && image.naturalWidth > 0) {
            const { naturalWidth, naturalHeight } = image;
            Promise.resolve().then(() => {
                setCreateImageSize({
                    width: naturalWidth,
                    height: naturalHeight,
                });
            });
        }
    }, [createDesign.photoUrl]);

    useEffect(() => {
        Promise.resolve().then(() => {
            setSelectedSlotIndex(0);
            setEditingSlotIndex(null);
        });
    }, [createSelectedMode, numberOfShots]);

    const transformedCreatePreview = useMemo(() => {
        if (
            createImageSize.width <= 0 ||
            createImageSize.height <= 0 ||
            stripPreviewSize.width <= 0 ||
            stripPreviewSize.height <= 0
        ) {
            return null;
        }

        const coverScale = Math.max(
            stripPreviewSize.width / createImageSize.width,
            stripPreviewSize.height / createImageSize.height,
        );
        const transformScale =
            selectedCreateFrame.previewWidth / selectedCreateFrame.uploadPreviewWidth;
        const scale = Math.max(1, createDesign.transform.scale);
        const width = createImageSize.width * coverScale * scale;
        const height = createImageSize.height * coverScale * scale;
        const maxX = Math.max(0, (width - stripPreviewSize.width) / 2);
        const maxY = Math.max(0, (height - stripPreviewSize.height) / 2);
        const scaledX = createDesign.transform.x * transformScale;
        const scaledY = createDesign.transform.y * transformScale;

        return {
            width,
            height,
            x: Math.min(maxX, Math.max(-maxX, scaledX)),
            y: Math.min(maxY, Math.max(-maxY, scaledY)),
        };
    }, [
        createDesign.transform,
        createImageSize,
        selectedCreateFrame.previewWidth,
        selectedCreateFrame.uploadPreviewWidth,
        stripPreviewSize,
    ]);

    const handleSlotChange = (slot: string) => {
        const nextSlotIndex = slotChoices.indexOf(slot);
        if (nextSlotIndex >= 0) {
            setSelectedSlotIndex(nextSlotIndex);
            setEditingSlotIndex(null);
        }
    };

    const handlePreviewSlotSelect = (index: number) => {
        if (index === resolvedSelectedSlotIndex) return;
        setSelectedSlotIndex(index);
        setEditingSlotIndex(null);
    };

    const handleShapeChange = (shape: string) => {
        setSlotShapes((currentShapes) => ({
            ...currentShapes,
            [resolvedSelectedSlotIndex]: shape,
        }));
    };

    const handleFrameWidthChange = (value: number) => {
        setSlotFrameWidths((currentWidths) => ({
            ...currentWidths,
            [resolvedSelectedSlotIndex]: value,
        }));
    };

    const updateSlotFramePosition = (index: number, x: number, y: number) => {
        const currentFrame = getSlotFrame(index);
        const nextX = Math.min(
            Math.max(0, x),
            Math.max(0, selectedCreateFrame.width - currentFrame.width),
        );
        const nextY = Math.min(
            Math.max(0, y),
            Math.max(0, selectedCreateFrame.height - currentFrame.height),
        );

        setSlotFramePositions((currentPositions) => ({
            ...currentPositions,
            [index]: {
                x: nextX,
                y: nextY,
            },
        }));
    };

    const handleSlotMovePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
        if (editingSlotIndex !== resolvedSelectedSlotIndex) return;
        if (previewScale <= 0) return;

        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);

        slotDragStartRef.current = {
            pointerId: event.pointerId,
            clientX: event.clientX,
            clientY: event.clientY,
            x: selectedSlotFrame.x,
            y: selectedSlotFrame.y,
        };
    };

    const handleSlotMovePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
        const gesture = slotDragStartRef.current;
        if (editingSlotIndex !== resolvedSelectedSlotIndex) return;
        if (!gesture || gesture.pointerId !== event.pointerId || previewScale <= 0) return;

        event.preventDefault();

        updateSlotFramePosition(
            resolvedSelectedSlotIndex,
            gesture.x + (event.clientX - gesture.clientX) / previewScale,
            gesture.y + (event.clientY - gesture.clientY) / previewScale,
        );
    };

    const handleSlotMovePointerEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
        const gesture = slotDragStartRef.current;
        if (!gesture || gesture.pointerId !== event.pointerId) return;

        slotDragStartRef.current = null;

        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
        }
    };

    const handleFrameRotationChange = (value: number) => {
        setSlotFrameRotations((currentRotations) => ({
            ...currentRotations,
            [resolvedSelectedSlotIndex]: getFrameRotation(value),
        }));
    };

    const handleAutoAlignSlots = () => {
        const alignedPositions = Array.from({ length: numberOfShots }, (_, index) => {
            const frame = getSlotFrame(index);
            return [
                index,
                {
                    x: (selectedCreateFrame.width - frame.width) / 2,
                    y: frame.y,
                },
            ] as const;
        });

        setSlotFramePositions(Object.fromEntries(alignedPositions));
        setEditingSlotIndex(null);
    };

    const handleResetAllSlots = () => {
        setSlotShapes({});
        setSlotFramePositions({});
        setSlotFrameWidths({});
        setSlotFrameRotations({});
        setSelectedBorderColor("#FFFFFF");
        setBorderHue(0);
        setBorderTone(50);
        setBorderThickness(0);
        setEditingSlotIndex(null);
    };

    const handleBorderHueChange = (value: number) => {
        setBorderHue(value);
        setSelectedBorderColor(getToneColor(value, borderTone));
    };

    const handleBorderToneChange = (value: number) => {
        setBorderTone(value);
        setSelectedBorderColor(getToneColor(borderHue, value));
    };

    const handleBorderColorChange = (value: string) => {
        setSelectedBorderColor(value);
        setBorderHue(hexToHue(value));
        setBorderTone(50);
    };

    const handleNext = async (e?: React.MouseEvent) => {
        if (e) e.preventDefault();
        setIsSaving(true);
        try {
            const slots = Array.from({ length: numberOfShots }, (_, index) => {
                const frame = getSlotFrame(index);
                return {
                    x: frame.x,
                    y: frame.y,
                    width: frame.width,
                    height: frame.height,
                    aspectRatio: selectedCreateFrame.frameAspectRatio,
                    rotation: frame.rotation,
                    shape: slotShapes[index] ?? "Basic",
                };
            });

            let persistableUrl = createDesign.photoUrl;

            if (persistableUrl?.startsWith("blob:")) {
                const response = await fetch(persistableUrl);
                const blob = await response.blob();

                persistableUrl = await new Promise<string>((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onload = () => {
                        if (typeof reader.result === "string") {
                            resolve(reader.result);
                            return;
                        }
                        reject(new Error("Could not prepare custom strip for saving."));
                    };
                    reader.onerror = () =>
                        reject(reader.error ?? new Error("Could not prepare custom strip for saving."));
                    reader.readAsDataURL(blob);
                });
            }

            setFinalStripConfig({
                editorMode: "custom",
                backgroundColor: "#FFFFFF",
                borderColor: selectedBorderColor,
                borderThickness,
                slotShapes,
                selectedFilter,
                customStrip: {
                    stripPhotoUrl: persistableUrl,
                    stripTransform: createDesign.transform,
                    stripNaturalWidth: createImageSize.width,
                    stripNaturalHeight: createImageSize.height,
                    stripSourcePreviewWidth: selectedCreateFrame.uploadPreviewWidth,
                    slots,
                },
                premadeStrip: null,
            });
            window.sessionStorage.removeItem(CUSTOMIZE_ORIGIN_STORAGE_KEY);
            router.push("/save");
        } finally {
            setIsSaving(false);
        }
    };

    const toggleCustomization = (section: string) => {
        setOpenCustomization((current) => {
            if (current !== section) return section;
            if (section === "shape") {
                setEditingSlotIndex(null);
                return "border";
            }
            if (section === "border") return null;
            return null;
        });
    };

    return (
        <section className="w-full flex relative pb-[calc(10/412*100vw)] h-auto mb-[calc(60/412*100vw)] justify-center overflow-hidden">
            <div className="flex flex-col justify-start items-center mt-[calc(40/412*100vw)] gap-[calc(24/412*100vw)]">
                <DefaultButton
                    width="w-[calc(82/412*100vw)]"
                    height="h-[calc(35/412*100vw)]"
                    className="absolute left-[calc(28/412*100vw)]"
                >
                    <Link href={backRoute} className="flex gap-[calc(4/412*100vw)] justify-center items-center">
                        <p className="text-[#FEF7FF] font-quicksand font-bold text-[calc(10/412*100vw)] leading-[calc(16/412*100vw)] tracking-tight">
                            ←
                        </p>
                        <p className="text-[#FEF7FF] font-quicksand font-bold text-[calc(14/412*100vw)] leading-[calc(16/412*100vw)] tracking-wide">
                            Back
                        </p>
                    </Link>
                </DefaultButton>

                <div className="flex flex-col justify-center items-center gap-[calc(24/412*100vw)] mt-[calc(75/412*100vw)]">
                    <div className="flex w-[calc(360/412*100vw)] flex-col items-start gap-[calc(12/412*100vw)]">
                        <div
                            ref={stripPreviewRef}
                            className="relative self-center overflow-visible bg-transparent"
                            style={{
                                width: `calc(${selectedCreateFrame.previewWidth}/412*100vw)`,
                                height: `calc(${selectedCreateFrame.previewWidth * selectedCreateFrame.height / selectedCreateFrame.width}/412*100vw)`,
                            }}
                        >
                            <div className="absolute inset-0 overflow-hidden">
                                {createDesign.photoUrl && transformedCreatePreview && (
                                    <img
                                        src={createDesign.photoUrl}
                                        alt="Custom strip design preview"
                                        draggable={false}
                                        className="absolute left-1/2 top-1/2 max-w-none select-none"
                                        style={{
                                            width: transformedCreatePreview.width,
                                            height: transformedCreatePreview.height,
                                            transform: `translate(-50%, -50%) translate(${transformedCreatePreview.x}px, ${transformedCreatePreview.y}px)`,
                                        }}
                                    />
                                )}

                                {!createDesign.photoUrl && (
                                    <div className="absolute inset-0 flex items-center justify-center px-[calc(16/412*100vw)] text-center">
                                        <p className="font-quicksand text-[calc(12/412*100vw)] font-bold leading-[calc(16/412*100vw)] tracking-tight text-[#8D8D8D]">
                                            Upload a strip design first to place your slots.
                                        </p>
                                    </div>
                                )}

                                {stripPreviewSize.width > 0 && (
                                    <MinimalistEditor
                                        backgroundColor="transparent"
                                        borderColor={selectedBorderColor}
                                        borderThickness={borderThickness}
                                        slotShapes={slotShapes}
                                        slotFramePositions={slotFramePositions}
                                        slotFrameWidths={slotFrameWidths}
                                        slotFrameRotations={slotFrameRotations}
                                        previewWidth={selectedCreateFrame.previewWidth}
                                        selectedSlotIndex={openCustomization === "shape" ? resolvedSelectedSlotIndex : null}
                                        className="relative z-10"
                                    />
                                )}
                            </div>

                            {stripPreviewSize.width > 0 && openCustomization === "shape" && (
                                <>
                                    {previewSlotFrames.map(({ index, frame, isSelected }) => (
                                        <div
                                            key={index}
                                            className={`absolute z-20 flex items-center justify-center ${isSelected && editingSlotIndex === resolvedSelectedSlotIndex
                                                ? "touch-none cursor-grab active:cursor-grabbing"
                                                : "cursor-pointer"
                                                }`}
                                            style={{
                                                left: frame.x * previewScale,
                                                top: frame.y * previewScale,
                                                width: frame.width * previewScale,
                                                height: frame.height * previewScale,
                                                transform: `rotate(${frame.rotation}deg)`,
                                                transformOrigin: "center",
                                            }}
                                            onClick={() => handlePreviewSlotSelect(index)}
                                            onPointerDown={isSelected ? handleSlotMovePointerDown : undefined}
                                            onPointerMove={isSelected ? handleSlotMovePointerMove : undefined}
                                            onPointerUp={isSelected ? handleSlotMovePointerEnd : undefined}
                                            onPointerCancel={isSelected ? handleSlotMovePointerEnd : undefined}
                                        >
                                            {isSelected && editingSlotIndex === resolvedSelectedSlotIndex ? (
                                                <button
                                                    type="button"
                                                    onPointerDown={(event) => event.stopPropagation()}
                                                    onClick={(event) => {
                                                        event.stopPropagation();
                                                        setEditingSlotIndex(null);
                                                    }}
                                                    className="absolute bottom-[calc(8/412*100vw)] left-1/2 z-10 -translate-x-1/2"
                                                >
                                                    <DefaultButton
                                                        width="w-[calc(60/412*100vw)]"
                                                        height="h-[calc(24/412*100vw)]"
                                                        outlineClassName="outline-none"
                                                    >
                                                        <div className="flex items-center justify-center gap-[calc(5/412*100vw)]">
                                                            <CircleCheck
                                                                strokeWidth={2}
                                                                className="h-auto w-[calc(9/412*100vw)] text-white"
                                                            />
                                                            <p className="font-quicksand text-[calc(10/412*100vw)] font-semibold leading-[calc(16/412*100vw)] tracking-wide text-white">
                                                                Done
                                                            </p>
                                                        </div>
                                                    </DefaultButton>
                                                </button>
                                            ) : isSelected ? (
                                                <button
                                                    type="button"
                                                    className="bg-transparent p-0"
                                                    onClick={(event) => {
                                                        event.stopPropagation();
                                                        setEditingSlotIndex(resolvedSelectedSlotIndex);
                                                    }}
                                                >
                                                    <PinchResizeButton
                                                        label="Click to Move"
                                                        className="border-0 !bg-transparent px-0 py-0"
                                                    />
                                                </button>
                                            ) : null}
                                        </div>
                                    ))}
                                </>
                            )}
                        </div>
                    </div>

                    <div className="flex w-[calc(359/412*100vw)] h-[calc(43/412*100vw)] gap-[calc(12/412*100vw)] justify-center">
                        <button
                            type="button"
                            onClick={handleAutoAlignSlots}
                        >
                            <div className="w-[calc(171/412*100vw)] h-full flex justify-start items-center bg-white rounded-[calc(8/412*100vw)] outline sm:outline-[calc(1.5/412*100vw)] outline-[#3D3538] pl-[calc(16/412*100vw)] gap-[calc(12/412*100vw)]">
                                <TextAlignCenter
                                    className="size-[calc(16/412*100vw)] stroke-[#3D568F]"
                                />
                                <p className="text-[#3D568F] font-quicksand font-bold text-[calc(14/412*100vw)] leading-[calc(4/412*100vw)] tracking-[0.21px]">
                                    Auto Align
                                </p>
                            </div>
                        </button>
                        <button
                            type="button"
                            onClick={handleResetAllSlots}
                        >
                            <div className="w-[calc(171/412*100vw)] h-full flex justify-start items-center bg-white rounded-[calc(8/412*100vw)] outline sm:outline-[calc(1.5/412*100vw)] outline-[#3D3538] pl-[calc(16/412*100vw)] gap-[calc(12/412*100vw)]">
                                <RotateCcw
                                    className="size-[calc(16/412*100vw)] stroke-[#3D568F]"
                                />
                                <p className="text-[#3D568F] font-quicksand font-bold text-[calc(14/412*100vw)] leading-[calc(4/412*100vw)] tracking-[0.21px]">
                                    Reset All
                                </p>
                            </div>
                        </button>
                    </div>

                    <Customization
                        title="Frame Shape"
                        isOpen={openCustomization === "shape"}
                        onToggle={() => toggleCustomization("shape")}
                        containerClassName="gap-[calc(0/412*100vw)] pt-[calc(18/412*100vw)] pb-[calc(18/412*100vw)] pl-[calc(16/412*100vw)] pr-[calc(16/412*100vw)]"
                    >
                        <div className="flex flex-col gap-[calc(20/412*100vw)] items-center justify-center mt-[calc(20/412*100vw)]">
                            <SelectButton
                                choices={slotChoices}
                                width="w-[calc(320/412*100vw)]"
                                height="h-[calc(53/412*100vw)]"
                                rounded="rounded-[calc(8/412*100vw)]"
                                value={selectedSlot}
                                onChange={handleSlotChange}
                            />
                            <Pagination
                                choices={["Basic", "Heart", "Circle", "Star"]}
                                title=""
                                width="w-[calc(355/412*100vw)]"
                                pt="calc(18/412*100vw)"
                                pl="calc(18/412*100vw)"
                                pr="calc(18/412*100vw)"
                                pb="calc(18/412*100vw)"
                                columns={4}
                                rows={1}
                                columnGap="calc(9/412*100vw)"
                                rowGap="calc(8/412*100vw)"
                                value={selectedShape}
                                onChange={handleShapeChange}
                                className="outline-none bg-transparent -mt-[calc(16/412*100vw)]"
                            />
                            <NumberSlider
                                value={selectedFrameWidth}
                                onChange={handleFrameWidthChange}
                                min={1}
                                max={10}
                                resetValue={BASE_FRAME_WIDTH_VALUE}
                                title="Width"
                                bg="bg-[#F1DCDB]"
                            />
                            <NumberSlider
                                value={selectedFrameRotation}
                                onChange={handleFrameRotationChange}
                                min={-90}
                                max={90}
                                step={1}
                                resetValue={BASE_FRAME_ROTATION}
                                title="Rotation"
                                bg="bg-[#F1DCDB]"
                            />
                        </div>
                    </Customization>

                    <div className="w-full flex flex-col gap-[calc(12/412*100vw)] items-center justify-center -mt-[calc(12/412*100vw)]">
                        <Customization
                            title="Border Settings"
                            isOpen={openCustomization === "border"}
                            onToggle={() => toggleCustomization("border")}
                            containerClassName="gap-[calc(0/412*100vw)] pt-[calc(18/412*100vw)] pb-[calc(18/412*100vw)] pl-[calc(16/412*100vw)] pr-[calc(16/412*100vw)]"
                        >
                            <div className="flex flex-col gap-[calc(20/412*100vw)] items-center justify-center mt-[calc(20/412*100vw)]">
                                <NumberSlider
                                    value={borderThickness}
                                    onChange={setBorderThickness}
                                    min={0}
                                    max={5}
                                    title="Border Thickness"
                                    bg="bg-[#F1DCDB]"
                                />
                                <ColorSlider
                                    value={borderHue}
                                    onChange={handleBorderHueChange}
                                    title="Border Color"
                                />
                                <PastelSlider
                                    value={borderTone}
                                    onChange={handleBorderToneChange}
                                    hue={borderHue}
                                    title="Border Softness"
                                />
                                <ColorPreset
                                    colors={presetColors}
                                    value={selectedBorderColor}
                                    title="Border Presets"
                                    onChange={handleBorderColorChange}
                                />
                                <div className="w-full flex justify-end">
                                    <button
                                        type="button"
                                        onClick={() => setIsBorderModalOpen(true)}
                                        className="font-quicksand text-[calc(14/412*100vw)] font-bold text-[#3D568F] underline underline-offset-2 sm:underline-offset-[calc(2/412*100vw)] leading-[calc(16/412*100vw)] tracking-tight"
                                    >
                                        Advanced Settings
                                    </button>
                                </div>

                                <ColorWheel
                                    isOpen={isBorderModalOpen}
                                    value={selectedBorderColor}
                                    onChange={handleBorderColorChange}
                                    onClose={() => setIsBorderModalOpen(false)}
                                />
                            </div>
                        </Customization>

                        <div className="w-full flex flex-col gap-[calc(12/412*100vw)] items-center justify-center mt-[calc(28/412*100vw)]">
                            <button
                                type="button"
                                onClick={handleNext}
                                disabled={isSaving}
                                className="w-full disabled:opacity-70"
                            >
                                <ActionButton
                                    width="w-full"
                                    height="h-[calc(40/412*100vw)]"
                                    color="bg-[#3D568F]"
                                    shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_rgba(61,86,143,1),inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)]"
                                >
                                    <h3 className="font-happy text-white text-[calc(18/412*100vw)] font-normal leading-8 [-webkit-text-stroke:calc(1/412*100vw)_#4F4448]">
                                        Next
                                    </h3>
                                </ActionButton>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}

// -------------------------------------------------------------
// TABLET CUSTOMIZE (Matching baseline src/components/customize/tablet/page.tsx)
// -------------------------------------------------------------
const tabletSlotFrameByMode: Record<
    string,
    {
        width: number;
        height: number;
        frameWidth: number;
        frameAspectRatio: number;
        previewWidth: number;
        uploadPreviewWidth: number;
    }
> = {
    "IG story": {
        width: 1080,
        height: 1920,
        frameWidth: 924.44,
        frameAspectRatio: 16 / 9,
        previewWidth: 300,
        uploadPreviewWidth: 360,
    },
    "Standard 3": {
        width: 600,
        height: 1400,
        frameWidth: 518,
        frameAspectRatio: 14 / 9,
        previewWidth: 190,
        uploadPreviewWidth: 274,
    },
    "Standard 4": {
        width: 600,
        height: 1800,
        frameWidth: 518,
        frameAspectRatio: 14 / 9,
        previewWidth: 148,
        uploadPreviewWidth: 212,
    },
};

function TabletCustomize() {
    const {
        finalStripConfig,
        numberOfShots,
        selectedFilter,
        selectedMode: createSelectedMode,
        createDesign,
        setFinalStripConfig,
    } = usePhotoboothSessionStore();

    const savedMinimalistConfig =
        finalStripConfig.editorMode === "minimalist" || finalStripConfig.editorMode === "custom"
            ? finalStripConfig
            : null;
    const selectedCreateFrame =
        tabletSlotFrameByMode[createSelectedMode] ?? tabletSlotFrameByMode["IG story"];
    const savedCustomConfig =
        finalStripConfig.editorMode === "custom" ? finalStripConfig.customStrip : null;
    const savedSlotShapes = savedCustomConfig
        ? Object.fromEntries(savedCustomConfig.slots.map((slot, index) => [index, slot.shape]))
        : savedMinimalistConfig?.slotShapes ?? {};
    const savedSlotFramePositions = savedCustomConfig
        ? Object.fromEntries(savedCustomConfig.slots.map((slot, index) => [index, { x: slot.x, y: slot.y }]))
        : {};
    const savedSlotFrameWidths = savedCustomConfig
        ? Object.fromEntries(
            savedCustomConfig.slots.map((slot, index) => [
                index,
                BASE_FRAME_WIDTH_VALUE +
                    (slot.width / selectedCreateFrame.frameWidth - 1) / FRAME_WIDTH_SCALE_STEP,
            ]),
        )
        : {};
    const savedSlotFrameRotations = savedCustomConfig
        ? Object.fromEntries(
            savedCustomConfig.slots.map((slot, index) => [
                index,
                getFrameRotation(slot.rotation),
            ]),
        )
        : {};

    const [selectedSlotIndex, setSelectedSlotIndex] = useState(0);
    const [slotShapes, setSlotShapes] = useState<Record<number, string>>(savedSlotShapes);
    const [selectedBorderColor, setSelectedBorderColor] = useState(
        savedMinimalistConfig?.borderColor ?? "#FFFFFF",
    );
    const [borderHue, setBorderHue] = useState(
        colorToHue(savedMinimalistConfig?.borderColor ?? "#FFFFFF"),
    );
    const [borderTone, setBorderTone] = useState(50);
    const [borderThickness, setBorderThickness] = useState(
        savedMinimalistConfig?.borderThickness ?? 0,
    );
    const [slotFramePositions, setSlotFramePositions] =
        useState<Record<number, { x: number; y: number }>>(savedSlotFramePositions);
    const [slotFrameWidths, setSlotFrameWidths] =
        useState<Record<number, number>>(savedSlotFrameWidths);
    const [slotFrameRotations, setSlotFrameRotations] =
        useState<Record<number, number>>(savedSlotFrameRotations);
    const [editingSlotIndex, setEditingSlotIndex] = useState<number | null>(null);
    const [openCustomization, setOpenCustomization] = useState<string | null>("shape");
    const [isBorderModalOpen, setIsBorderModalOpen] = useState(false);
    const router = useRouter();
    const [isSaving, setIsSaving] = useState(false);
    const [createImageSize, setCreateImageSize] = useState({ width: 0, height: 0 });
    const stripPreviewRef = useRef<HTMLDivElement>(null);
    const [stripPreviewSize, setStripPreviewSize] = useState({ width: 0, height: 0 });
    const [backRoute, setBackRoute] = useState("/create");
    const slotDragStartRef = useRef<{
        pointerId: number;
        clientX: number;
        clientY: number;
        x: number;
        y: number;
    } | null>(null);

    const slotChoices = useMemo(
        () => Array.from({ length: numberOfShots }, (_, index) => `Slot ${index + 1}`),
        [numberOfShots],
    );

    useEffect(() => {
        Promise.resolve().then(() => {
            const customizeOrigin = window.sessionStorage.getItem(CUSTOMIZE_ORIGIN_STORAGE_KEY);
            setBackRoute(customizeOrigin === "collection" ? "/collection" : "/create");
        });
    }, []);

    const resolvedSelectedSlotIndex = Math.min(
        selectedSlotIndex,
        Math.max(0, numberOfShots - 1),
    );
    const selectedSlot = slotChoices[resolvedSelectedSlotIndex] ?? slotChoices[0] ?? "Slot 1";
    const selectedShape = slotShapes[resolvedSelectedSlotIndex] ?? "Basic";
    const selectedFrameWidth = slotFrameWidths[resolvedSelectedSlotIndex] ?? BASE_FRAME_WIDTH_VALUE;
    const selectedFrameRotation = getFrameRotation(
        slotFrameRotations[resolvedSelectedSlotIndex] ?? BASE_FRAME_ROTATION,
    );
    const previewScale =
        stripPreviewSize.width > 0
            ? stripPreviewSize.width / selectedCreateFrame.width
            : selectedCreateFrame.previewWidth / selectedCreateFrame.width;

    const getFrameWidthScale = (value: number) =>
        1 + (value - BASE_FRAME_WIDTH_VALUE) * FRAME_WIDTH_SCALE_STEP;

    const getSlotFrame = (index: number) => {
        const frameWidthValue = slotFrameWidths[index] ?? BASE_FRAME_WIDTH_VALUE;
        const frameWidthScale = getFrameWidthScale(frameWidthValue);
        const frameWidth = selectedCreateFrame.frameWidth * frameWidthScale;
        const frameHeight = frameWidth / selectedCreateFrame.frameAspectRatio;
        const defaultFrameX =
            (selectedCreateFrame.width - selectedCreateFrame.frameWidth) / 2 +
            (selectedCreateFrame.frameWidth - frameWidth) / 2;
        const baseFrameHeight =
            selectedCreateFrame.frameWidth / selectedCreateFrame.frameAspectRatio;
        const defaultFrameY =
            FRAME_TOP_GAP +
            index * (baseFrameHeight + FRAME_GAP) +
            (baseFrameHeight - frameHeight) / 2;
        const position = slotFramePositions[index] ?? {
            x: defaultFrameX,
            y: defaultFrameY,
        };

        return {
            x: position.x,
            y: position.y,
            width: frameWidth,
            height: frameHeight,
            rotation: getFrameRotation(slotFrameRotations[index] ?? BASE_FRAME_ROTATION),
        };
    };

    const selectedSlotFrame = getSlotFrame(resolvedSelectedSlotIndex);
    const previewSlotFrames = Array.from({ length: numberOfShots }, (_, index) => ({
        index,
        frame: getSlotFrame(index),
        isSelected: index === resolvedSelectedSlotIndex,
    }));

    useEffect(() => {
        const previewElement = stripPreviewRef.current;
        if (!previewElement) return;

        const measure = () => {
            const rect = previewElement.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) {
                setStripPreviewSize({
                    width: rect.width,
                    height: rect.height,
                });
            }
        };

        measure();

        const resizeObserver = new ResizeObserver(measure);
        resizeObserver.observe(previewElement);

        return () => resizeObserver.disconnect();
    }, []);

    useEffect(() => {
        if (!createDesign.photoUrl) {
            Promise.resolve().then(() => {
                setCreateImageSize({ width: 0, height: 0 });
            });
            return;
        }

        const image = new window.Image();
        image.onload = () => {
            setCreateImageSize({
                width: image.naturalWidth,
                height: image.naturalHeight,
            });
        };
        image.src = createDesign.photoUrl;

        if (image.complete && image.naturalWidth > 0) {
            const { naturalWidth, naturalHeight } = image;
            Promise.resolve().then(() => {
                setCreateImageSize({
                    width: naturalWidth,
                    height: naturalHeight,
                });
            });
        }
    }, [createDesign.photoUrl]);

    useEffect(() => {
        Promise.resolve().then(() => {
            setSelectedSlotIndex(0);
            setEditingSlotIndex(null);
        });
    }, [createSelectedMode, numberOfShots]);

    const transformedCreatePreview = useMemo(() => {
        if (
            createImageSize.width <= 0 ||
            createImageSize.height <= 0 ||
            stripPreviewSize.width <= 0 ||
            stripPreviewSize.height <= 0
        ) {
            return null;
        }

        const coverScale = Math.max(
            stripPreviewSize.width / createImageSize.width,
            stripPreviewSize.height / createImageSize.height,
        );
        const transformScale =
            selectedCreateFrame.previewWidth / selectedCreateFrame.uploadPreviewWidth;
        const scale = Math.max(1, createDesign.transform.scale);
        const width = createImageSize.width * coverScale * scale;
        const height = createImageSize.height * coverScale * scale;
        const maxX = Math.max(0, (width - stripPreviewSize.width) / 2);
        const maxY = Math.max(0, (height - stripPreviewSize.height) / 2);
        const scaledX = createDesign.transform.x * transformScale;
        const scaledY = createDesign.transform.y * transformScale;

        return {
            width,
            height,
            x: Math.min(maxX, Math.max(-maxX, scaledX)),
            y: Math.min(maxY, Math.max(-maxY, scaledY)),
        };
    }, [
        createDesign.transform,
        createImageSize,
        selectedCreateFrame.previewWidth,
        selectedCreateFrame.uploadPreviewWidth,
        stripPreviewSize,
    ]);

    const handleSlotChange = (slot: string) => {
        const nextSlotIndex = slotChoices.indexOf(slot);
        if (nextSlotIndex >= 0) {
            setSelectedSlotIndex(nextSlotIndex);
            setEditingSlotIndex(null);
        }
    };

    const handlePreviewSlotSelect = (index: number) => {
        if (index === resolvedSelectedSlotIndex) return;
        setSelectedSlotIndex(index);
        setEditingSlotIndex(null);
    };

    const handleShapeChange = (shape: string) => {
        setSlotShapes((currentShapes) => ({
            ...currentShapes,
            [resolvedSelectedSlotIndex]: shape,
        }));
    };

    const handleFrameWidthChange = (value: number) => {
        setSlotFrameWidths((currentWidths) => ({
            ...currentWidths,
            [resolvedSelectedSlotIndex]: value,
        }));
    };

    const updateSlotFramePosition = (index: number, x: number, y: number) => {
        const currentFrame = getSlotFrame(index);
        const nextX = Math.min(
            Math.max(0, x),
            Math.max(0, selectedCreateFrame.width - currentFrame.width),
        );
        const nextY = Math.min(
            Math.max(0, y),
            Math.max(0, selectedCreateFrame.height - currentFrame.height),
        );

        setSlotFramePositions((currentPositions) => ({
            ...currentPositions,
            [index]: {
                x: nextX,
                y: nextY,
            },
        }));
    };

    const handleSlotMovePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
        if (editingSlotIndex !== resolvedSelectedSlotIndex) return;
        if (previewScale <= 0) return;

        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);

        slotDragStartRef.current = {
            pointerId: event.pointerId,
            clientX: event.clientX,
            clientY: event.clientY,
            x: selectedSlotFrame.x,
            y: selectedSlotFrame.y,
        };
    };

    const handleSlotMovePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
        const gesture = slotDragStartRef.current;
        if (editingSlotIndex !== resolvedSelectedSlotIndex) return;
        if (!gesture || gesture.pointerId !== event.pointerId || previewScale <= 0) return;

        event.preventDefault();

        updateSlotFramePosition(
            resolvedSelectedSlotIndex,
            gesture.x + (event.clientX - gesture.clientX) / previewScale,
            gesture.y + (event.clientY - gesture.clientY) / previewScale,
        );
    };

    const handleSlotMovePointerEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
        const gesture = slotDragStartRef.current;
        if (!gesture || gesture.pointerId !== event.pointerId) return;

        slotDragStartRef.current = null;

        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
        }
    };

    const handleFrameRotationChange = (value: number) => {
        setSlotFrameRotations((currentRotations) => ({
            ...currentRotations,
            [resolvedSelectedSlotIndex]: getFrameRotation(value),
        }));
    };

    const handleAutoAlignSlots = () => {
        const alignedPositions = Array.from({ length: numberOfShots }, (_, index) => {
            const frame = getSlotFrame(index);
            return [
                index,
                {
                    x: (selectedCreateFrame.width - frame.width) / 2,
                    y: frame.y,
                },
            ] as const;
        });

        setSlotFramePositions(Object.fromEntries(alignedPositions));
        setEditingSlotIndex(null);
    };

    const handleResetAllSlots = () => {
        setSlotShapes({});
        setSlotFramePositions({});
        setSlotFrameWidths({});
        setSlotFrameRotations({});
        setSelectedBorderColor("#FFFFFF");
        setBorderHue(0);
        setBorderTone(50);
        setBorderThickness(0);
        setEditingSlotIndex(null);
    };

    const handleBorderHueChange = (value: number) => {
        setBorderHue(value);
        setSelectedBorderColor(getToneColor(value, borderTone));
    };

    const handleBorderToneChange = (value: number) => {
        setBorderTone(value);
        setSelectedBorderColor(getToneColor(borderHue, value));
    };

    const handleBorderColorChange = (value: string) => {
        setSelectedBorderColor(value);
        setBorderHue(hexToHue(value));
        setBorderTone(50);
    };

    const handleNext = async (e?: React.MouseEvent) => {
        if (e) e.preventDefault();
        setIsSaving(true);
        try {
            const slots = Array.from({ length: numberOfShots }, (_, index) => {
                const frame = getSlotFrame(index);
                return {
                    x: frame.x,
                    y: frame.y,
                    width: frame.width,
                    height: frame.height,
                    aspectRatio: selectedCreateFrame.frameAspectRatio,
                    rotation: frame.rotation,
                    shape: slotShapes[index] ?? "Basic",
                };
            });

            let persistableUrl = createDesign.photoUrl;

            if (persistableUrl?.startsWith("blob:")) {
                const response = await fetch(persistableUrl);
                const blob = await response.blob();

                persistableUrl = await new Promise<string>((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onload = () => {
                        if (typeof reader.result === "string") {
                            resolve(reader.result);
                            return;
                        }
                        reject(new Error("Could not prepare custom strip for saving."));
                    };
                    reader.onerror = () =>
                        reject(reader.error ?? new Error("Could not prepare custom strip for saving."));
                    reader.readAsDataURL(blob);
                });
            }

            setFinalStripConfig({
                editorMode: "custom",
                backgroundColor: "#FFFFFF",
                borderColor: selectedBorderColor,
                borderThickness,
                slotShapes,
                selectedFilter,
                customStrip: {
                    stripPhotoUrl: persistableUrl,
                    stripTransform: createDesign.transform,
                    stripNaturalWidth: createImageSize.width,
                    stripNaturalHeight: createImageSize.height,
                    stripSourcePreviewWidth: selectedCreateFrame.uploadPreviewWidth,
                    slots,
                },
                premadeStrip: null,
            });
            window.sessionStorage.removeItem(CUSTOMIZE_ORIGIN_STORAGE_KEY);
            router.push("/save");
        } finally {
            setIsSaving(false);
        }
    };

    const toggleCustomization = (section: string) => {
        setOpenCustomization((current) => {
            if (current !== section) return section;
            if (section === "shape") {
                setEditingSlotIndex(null);
                return "border";
            }
            if (section === "border") return null;
            return null;
        });
    };

    return (
        <section className="w-full flex relative pb-[calc(10/834*100vw)] h-auto mb-[calc(60/834*100vw)] justify-center overflow-hidden">
            <div className="flex flex-col justify-start items-center mt-[calc(40/834*100vw)] gap-[calc(24/834*100vw)]">
                <DefaultButton
                    width="w-[calc(100/834*100vw)]"
                    height="h-[calc(40/834*100vw)]"
                    className="absolute left-[calc(36/834*100vw)]"
                >
                    <Link href={backRoute} className="flex gap-[calc(4/834*100vw)] justify-center items-center">
                        <p className="text-[#FEF7FF] font-quicksand font-bold text-[calc(12/834*100vw)] leading-[calc(16/834*100vw)] tracking-tight">
                            ←
                        </p>
                        <p className="text-[#FEF7FF] font-quicksand font-semibold text-[calc(16/834*100vw)] leading-[calc(16/834*100vw)] tracking-wide">
                            Back
                        </p>
                    </Link>
                </DefaultButton>

                <div className="flex flex-col justify-center items-center gap-[calc(24/834*100vw)] mt-[calc(75/834*100vw)]">
                    <div className="flex w-[calc(360/834*100vw)] flex-col items-start gap-[calc(12/834*100vw)]">
                        <div
                            ref={stripPreviewRef}
                            className="relative self-center overflow-visible bg-transparent"
                            style={{
                                width: `calc(${selectedCreateFrame.previewWidth}/834*100vw)`,
                                height: `calc(${selectedCreateFrame.previewWidth * selectedCreateFrame.height / selectedCreateFrame.width}/834*100vw)`,
                            }}
                        >
                            <div className="absolute inset-0 overflow-hidden">
                                {createDesign.photoUrl && transformedCreatePreview && (
                                    <img
                                        src={createDesign.photoUrl}
                                        alt="Custom strip design preview"
                                        draggable={false}
                                        className="absolute left-1/2 top-1/2 max-w-none select-none"
                                        style={{
                                            width: transformedCreatePreview.width,
                                            height: transformedCreatePreview.height,
                                            transform: `translate(-50%, -50%) translate(${transformedCreatePreview.x}px, ${transformedCreatePreview.y}px)`,
                                        }}
                                    />
                                )}

                                {!createDesign.photoUrl && (
                                    <div className="absolute inset-0 flex items-center justify-center px-[calc(16/834*100vw)] text-center">
                                        <p className="font-quicksand text-[calc(14/834*100vw)] font-bold leading-[calc(16/834*100vw)] tracking-tight text-[#8D8D8D]">
                                            Upload a strip design first to place your slots.
                                        </p>
                                    </div>
                                )}

                                {stripPreviewSize.width > 0 && (
                                    <MinimalistEditor
                                        backgroundColor="transparent"
                                        borderColor={selectedBorderColor}
                                        borderThickness={borderThickness}
                                        slotShapes={slotShapes}
                                        slotFramePositions={slotFramePositions}
                                        slotFrameWidths={slotFrameWidths}
                                        slotFrameRotations={slotFrameRotations}
                                        previewWidth={selectedCreateFrame.previewWidth}
                                        mdPreviewWidth={selectedCreateFrame.previewWidth}
                                        selectedSlotIndex={openCustomization === "shape" ? resolvedSelectedSlotIndex : null}
                                        className="relative z-10"
                                    />
                                )}
                            </div>

                            {stripPreviewSize.width > 0 && openCustomization === "shape" && (
                                <>
                                    {previewSlotFrames.map(({ index, frame, isSelected }) => (
                                        <div
                                            key={index}
                                            className={`absolute z-20 flex items-center justify-center ${isSelected && editingSlotIndex === resolvedSelectedSlotIndex
                                                ? "touch-none cursor-grab active:cursor-grabbing"
                                                : "cursor-pointer"
                                                }`}
                                            style={{
                                                left: frame.x * previewScale,
                                                top: frame.y * previewScale,
                                                width: frame.width * previewScale,
                                                height: frame.height * previewScale,
                                                transform: `rotate(${frame.rotation}deg)`,
                                                transformOrigin: "center",
                                            }}
                                            onClick={() => handlePreviewSlotSelect(index)}
                                            onPointerDown={isSelected ? handleSlotMovePointerDown : undefined}
                                            onPointerMove={isSelected ? handleSlotMovePointerMove : undefined}
                                            onPointerUp={isSelected ? handleSlotMovePointerEnd : undefined}
                                            onPointerCancel={isSelected ? handleSlotMovePointerEnd : undefined}
                                        >
                                            {isSelected && editingSlotIndex === resolvedSelectedSlotIndex ? (
                                                <button
                                                    type="button"
                                                    onPointerDown={(event) => event.stopPropagation()}
                                                    onClick={(event) => {
                                                        event.stopPropagation();
                                                        setEditingSlotIndex(null);
                                                    }}
                                                    className="absolute bottom-[calc(8/834*100vw)] left-1/2 z-10 -translate-x-1/2"
                                                >
                                                    <DefaultButton
                                                        width="w-[calc(60/834*100vw)]"
                                                        height="h-[calc(24/834*100vw)]"
                                                        outlineClassName="outline-none"
                                                    >
                                                        <div className="flex items-center justify-center gap-[calc(5/834*100vw)]">
                                                            <CircleCheck
                                                                strokeWidth={2}
                                                                className="h-auto w-[calc(9/834*100vw)] text-white"
                                                            />
                                                            <p className="font-quicksand text-[calc(10/834*100vw)] font-semibold leading-[calc(16/834*100vw)] tracking-wide text-white">
                                                                Done
                                                            </p>
                                                        </div>
                                                    </DefaultButton>
                                                </button>
                                            ) : isSelected ? (
                                                <button
                                                    type="button"
                                                    className="bg-transparent p-0"
                                                    onClick={(event) => {
                                                        event.stopPropagation();
                                                        setEditingSlotIndex(resolvedSelectedSlotIndex);
                                                    }}
                                                >
                                                    <PinchResizeButton
                                                        label="Click to Move"
                                                        className="border-0 !bg-transparent px-0 py-0"
                                                    />
                                                </button>
                                            ) : null}
                                        </div>
                                    ))}
                                </>
                            )}
                        </div>
                    </div>

                    <div className="flex w-[calc(513/834*100vw)] h-[calc(43/834*100vw)] gap-[calc(12/834*100vw)] justify-center">
                        <button
                            type="button"
                            onClick={handleAutoAlignSlots}
                        >
                            <div className="w-[calc(270/834*100vw)] h-full flex justify-start items-center bg-white rounded-[calc(8/834*100vw)] outline outline-[#3D3538] pl-[calc(16/834*100vw)] gap-[calc(12/834*100vw)]">
                                <TextAlignCenter
                                    className="size-[calc(16/834*100vw)] stroke-[#3D568F]"
                                />
                                <p className="text-[#3D568F] font-quicksand font-bold text-[calc(14/834*100vw)] leading-[calc(4/834*100vw)] tracking-[0.21px]">
                                    Auto Align
                                </p>
                            </div>
                        </button>
                        <button
                            type="button"
                            onClick={handleResetAllSlots}
                        >
                            <div className="w-[calc(270/834*100vw)] h-full flex justify-start items-center bg-white rounded-[calc(8/834*100vw)] outline outline-[#3D3538] pl-[calc(16/834*100vw)] gap-[calc(12/834*100vw)]">
                                <RotateCcw
                                    className="size-[calc(16/834*100vw)] stroke-[#3D568F]"
                                />
                                <p className="text-[#3D568F] font-quicksand font-bold text-[calc(14/834*100vw)] leading-[calc(4/834*100vw)] tracking-[0.21px]">
                                    Reset All
                                </p>
                            </div>
                        </button>
                    </div>

                    <Customization
                        title="Frame Shape"
                        isOpen={openCustomization === "shape"}
                        onToggle={() => toggleCustomization("shape")}
                        containerClassName="gap-[calc(0/834*100vw)] pt-[calc(18/834*100vw)] pb-[calc(18/834*100vw)] pl-[calc(16/834*100vw)] pr-[calc(16/834*100vw)]"
                    >
                        <div className="flex flex-col gap-[calc(20/834*100vw)] items-center justify-center mt-[calc(20/834*100vw)]">
                            <SelectButton
                                choices={slotChoices}
                                width="w-[calc(518/834*100vw)]"
                                height="h-[calc(53/834*100vw)]"
                                rounded="rounded-[calc(8/834*100vw)]"
                                value={selectedSlot}
                                onChange={handleSlotChange}
                            />
                            <Pagination
                                choices={["Basic", "Heart", "Circle", "Star"]}
                                title=""
                                width="w-[calc(513/834*100vw)]"
                                pt="calc(18/834*100vw)"
                                pl="calc(0/834*100vw)"
                                pr="calc(0/834*100vw)"
                                pb="calc(0/834*100vw)"
                                columns={4}
                                rows={1}
                                columnGap="calc(9/834*100vw)"
                                rowGap="calc(8/834*100vw)"
                                value={selectedShape}
                                onChange={handleShapeChange}
                                className="outline-none bg-transparent -mt-[calc(16/834*100vw)]"
                            />
                            <NumberSlider
                                value={selectedFrameWidth}
                                onChange={handleFrameWidthChange}
                                min={1}
                                max={10}
                                resetValue={BASE_FRAME_WIDTH_VALUE}
                                title="Width"
                                bg="bg-[#F0DBDA]"
                            />
                            <NumberSlider
                                value={selectedFrameRotation}
                                onChange={handleFrameRotationChange}
                                min={-90}
                                max={90}
                                step={1}
                                resetValue={BASE_FRAME_ROTATION}
                                title="Rotation"
                                bg="bg-[#F0DBDA]"
                            />
                        </div>
                    </Customization>

                    <div className="w-full flex flex-col gap-[calc(12/834*100vw)] items-center justify-center -mt-[calc(12/834*100vw)]">
                        <Customization
                            title="Border Settings"
                            isOpen={openCustomization === "border"}
                            onToggle={() => toggleCustomization("border")}
                            containerClassName="gap-[calc(0/834*100vw)] pt-[calc(18/834*100vw)] pb-[calc(18/834*100vw)] pl-[calc(16/834*100vw)] pr-[calc(16/834*100vw)]"
                        >
                            <div className="flex flex-col gap-[calc(20/834*100vw)] items-center justify-center mt-[calc(20/834*100vw)]">
                                <NumberSlider
                                    value={borderThickness}
                                    onChange={setBorderThickness}
                                    min={0}
                                    max={5}
                                    title="Border Thickness"
                                    bg="bg-[#F2DDDC]"
                                />
                                <ColorSlider
                                    value={borderHue}
                                    onChange={handleBorderHueChange}
                                    title="Border Color"
                                />
                                <PastelSlider
                                    value={borderTone}
                                    onChange={handleBorderToneChange}
                                    hue={borderHue}
                                    title="Border Softness"
                                />
                                <ColorPreset
                                    colors={presetColors}
                                    value={selectedBorderColor}
                                    title="Border Presets"
                                    onChange={handleBorderColorChange}
                                />
                                <div className="w-full flex justify-end">
                                    <button
                                        type="button"
                                        onClick={() => setIsBorderModalOpen(true)}
                                        className="font-quicksand text-[calc(16/834*100vw)] font-bold text-[#3D568F] underline underline-offset-2 tracking-tight"
                                    >
                                        Advanced Settings
                                    </button>
                                </div>

                                <ColorWheel
                                    isOpen={isBorderModalOpen}
                                    value={selectedBorderColor}
                                    onChange={handleBorderColorChange}
                                    onClose={() => setIsBorderModalOpen(false)}
                                />
                            </div>
                        </Customization>

                        <div className="w-full flex flex-col gap-[calc(12/834*100vw)] items-center justify-center mt-[calc(28/834*100vw)]">
                            <button
                                type="button"
                                onClick={handleNext}
                                disabled={isSaving}
                                className="w-full disabled:opacity-70"
                            >
                                <ActionButton
                                    width="w-full"
                                    height="h-[calc(56/834*100vw)]"
                                    color="bg-[#3D568F]"
                                    shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                                >
                                    <h3 className="font-happy text-white text-[calc(24/834*100vw)] font-normal leading-8 [-webkit-text-stroke:calc(1/834*100vw)_#4F4448]">
                                        Next
                                    </h3>
                                </ActionButton>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}

// -------------------------------------------------------------
// DESKTOP CUSTOMIZE (Matching baseline src/components/customize/desktop/page.tsx)
// -------------------------------------------------------------
const desktopSlotFrameByMode: Record<
    string,
    {
        width: number;
        height: number;
        frameWidth: number;
        frameAspectRatio: number;
        previewWidth: number;
        uploadPreviewWidth: number;
    }
> = {
    "IG story": {
        width: 1080,
        height: 1920,
        frameWidth: 924.44,
        frameAspectRatio: 16 / 9,
        previewWidth: 380,
        uploadPreviewWidth: 360,
    },
    "Standard 3": {
        width: 600,
        height: 1400,
        frameWidth: 518,
        frameAspectRatio: 14 / 9,
        previewWidth: 340,
        uploadPreviewWidth: 274,
    },
    "Standard 4": {
        width: 600,
        height: 1800,
        frameWidth: 518,
        frameAspectRatio: 14 / 9,
        previewWidth: 260,
        uploadPreviewWidth: 212,
    },
};

function DesktopCustomize() {
    const {
        finalStripConfig,
        numberOfShots,
        selectedFilter,
        selectedMode: createSelectedMode,
        createDesign,
        setFinalStripConfig,
    } = usePhotoboothSessionStore();

    const savedMinimalistConfig =
        finalStripConfig.editorMode === "minimalist" || finalStripConfig.editorMode === "custom"
            ? finalStripConfig
            : null;
    const selectedCreateFrame =
        desktopSlotFrameByMode[createSelectedMode] ?? desktopSlotFrameByMode["IG story"];
    const savedCustomConfig =
        finalStripConfig.editorMode === "custom" ? finalStripConfig.customStrip : null;
    const savedSlotShapes = savedCustomConfig
        ? Object.fromEntries(savedCustomConfig.slots.map((slot, index) => [index, slot.shape]))
        : savedMinimalistConfig?.slotShapes ?? {};
    const savedSlotFramePositions = savedCustomConfig
        ? Object.fromEntries(savedCustomConfig.slots.map((slot, index) => [index, { x: slot.x, y: slot.y }]))
        : {};
    const savedSlotFrameWidths = savedCustomConfig
        ? Object.fromEntries(
            savedCustomConfig.slots.map((slot, index) => [
                index,
                BASE_FRAME_WIDTH_VALUE +
                    (slot.width / selectedCreateFrame.frameWidth - 1) / FRAME_WIDTH_SCALE_STEP,
            ]),
        )
        : {};
    const savedSlotFrameRotations = savedCustomConfig
        ? Object.fromEntries(
            savedCustomConfig.slots.map((slot, index) => [
                index,
                getFrameRotation(slot.rotation),
            ]),
        )
        : {};

    const [selectedSlotIndex, setSelectedSlotIndex] = useState(0);
    const [slotShapes, setSlotShapes] = useState<Record<number, string>>(savedSlotShapes);
    const [selectedBorderColor, setSelectedBorderColor] = useState(
        savedMinimalistConfig?.borderColor ?? "#FFFFFF",
    );
    const [borderHue, setBorderHue] = useState(
        colorToHue(savedMinimalistConfig?.borderColor ?? "#FFFFFF"),
    );
    const [borderTone, setBorderTone] = useState(50);
    const [borderThickness, setBorderThickness] = useState(
        savedMinimalistConfig?.borderThickness ?? 0,
    );
    const [slotFramePositions, setSlotFramePositions] =
        useState<Record<number, { x: number; y: number }>>(savedSlotFramePositions);
    const [slotFrameWidths, setSlotFrameWidths] =
        useState<Record<number, number>>(savedSlotFrameWidths);
    const [slotFrameRotations, setSlotFrameRotations] =
        useState<Record<number, number>>(savedSlotFrameRotations);
    const [editingSlotIndex, setEditingSlotIndex] = useState<number | null>(null);
    const [openCustomization, setOpenCustomization] = useState<string | null>("shape");
    const [isBorderModalOpen, setIsBorderModalOpen] = useState(false);
    const router = useRouter();
    const [isSaving, setIsSaving] = useState(false);
    const [createImageSize, setCreateImageSize] = useState({ width: 0, height: 0 });
    const stripPreviewRef = useRef<HTMLDivElement>(null);
    const [stripPreviewSize, setStripPreviewSize] = useState({ width: 0, height: 0 });
    const [backRoute, setBackRoute] = useState("/create");
    const slotDragStartRef = useRef<{
        pointerId: number;
        clientX: number;
        clientY: number;
        x: number;
        y: number;
    } | null>(null);

    const slotChoices = useMemo(
        () => Array.from({ length: numberOfShots }, (_, index) => `Slot ${index + 1}`),
        [numberOfShots],
    );

    useEffect(() => {
        Promise.resolve().then(() => {
            const customizeOrigin = window.sessionStorage.getItem(CUSTOMIZE_ORIGIN_STORAGE_KEY);
            setBackRoute(customizeOrigin === "collection" ? "/collection" : "/create");
        });
    }, []);

    const resolvedSelectedSlotIndex = Math.min(
        selectedSlotIndex,
        Math.max(0, numberOfShots - 1),
    );
    const selectedSlot = slotChoices[resolvedSelectedSlotIndex] ?? slotChoices[0] ?? "Slot 1";
    const selectedShape = slotShapes[resolvedSelectedSlotIndex] ?? "Basic";
    const selectedFrameWidth = slotFrameWidths[resolvedSelectedSlotIndex] ?? BASE_FRAME_WIDTH_VALUE;
    const selectedFrameRotation = getFrameRotation(
        slotFrameRotations[resolvedSelectedSlotIndex] ?? BASE_FRAME_ROTATION,
    );
    const previewScale =
        stripPreviewSize.width > 0
            ? stripPreviewSize.width / selectedCreateFrame.width
            : selectedCreateFrame.previewWidth / selectedCreateFrame.width;

    const getFrameWidthScale = (value: number) =>
        1 + (value - BASE_FRAME_WIDTH_VALUE) * FRAME_WIDTH_SCALE_STEP;

    const getSlotFrame = (index: number) => {
        const frameWidthValue = slotFrameWidths[index] ?? BASE_FRAME_WIDTH_VALUE;
        const frameWidthScale = getFrameWidthScale(frameWidthValue);
        const frameWidth = selectedCreateFrame.frameWidth * frameWidthScale;
        const frameHeight = frameWidth / selectedCreateFrame.frameAspectRatio;
        const defaultFrameX =
            (selectedCreateFrame.width - selectedCreateFrame.frameWidth) / 2 +
            (selectedCreateFrame.frameWidth - frameWidth) / 2;
        const baseFrameHeight =
            selectedCreateFrame.frameWidth / selectedCreateFrame.frameAspectRatio;
        const defaultFrameY =
            FRAME_TOP_GAP +
            index * (baseFrameHeight + FRAME_GAP) +
            (baseFrameHeight - frameHeight) / 2;
        const position = slotFramePositions[index] ?? {
            x: defaultFrameX,
            y: defaultFrameY,
        };

        return {
            x: position.x,
            y: position.y,
            width: frameWidth,
            height: frameHeight,
            rotation: getFrameRotation(slotFrameRotations[index] ?? BASE_FRAME_ROTATION),
        };
    };

    const selectedSlotFrame = getSlotFrame(resolvedSelectedSlotIndex);
    const previewSlotFrames = Array.from({ length: numberOfShots }, (_, index) => ({
        index,
        frame: getSlotFrame(index),
        isSelected: index === resolvedSelectedSlotIndex,
    }));

    useEffect(() => {
        const previewElement = stripPreviewRef.current;
        if (!previewElement) return;

        const measure = () => {
            const rect = previewElement.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) {
                setStripPreviewSize({
                    width: rect.width,
                    height: rect.height,
                });
            }
        };

        measure();

        const resizeObserver = new ResizeObserver(measure);
        resizeObserver.observe(previewElement);

        return () => resizeObserver.disconnect();
    }, []);

    useEffect(() => {
        if (!createDesign.photoUrl) {
            Promise.resolve().then(() => {
                setCreateImageSize({ width: 0, height: 0 });
            });
            return;
        }

        const image = new window.Image();
        image.onload = () => {
            setCreateImageSize({
                width: image.naturalWidth,
                height: image.naturalHeight,
            });
        };
        image.src = createDesign.photoUrl;

        if (image.complete && image.naturalWidth > 0) {
            const { naturalWidth, naturalHeight } = image;
            Promise.resolve().then(() => {
                setCreateImageSize({
                    width: naturalWidth,
                    height: naturalHeight,
                });
            });
        }
    }, [createDesign.photoUrl]);

    useEffect(() => {
        Promise.resolve().then(() => {
            setSelectedSlotIndex(0);
            setEditingSlotIndex(null);
        });
    }, [createSelectedMode, numberOfShots]);

    const transformedCreatePreview = useMemo(() => {
        if (
            createImageSize.width <= 0 ||
            createImageSize.height <= 0 ||
            stripPreviewSize.width <= 0 ||
            stripPreviewSize.height <= 0
        ) {
            return null;
        }

        const coverScale = Math.max(
            stripPreviewSize.width / createImageSize.width,
            stripPreviewSize.height / createImageSize.height,
        );
        const transformScale =
            selectedCreateFrame.previewWidth / selectedCreateFrame.uploadPreviewWidth;
        const scale = Math.max(1, createDesign.transform.scale);
        const width = createImageSize.width * coverScale * scale;
        const height = createImageSize.height * coverScale * scale;
        const maxX = Math.max(0, (width - stripPreviewSize.width) / 2);
        const maxY = Math.max(0, (height - stripPreviewSize.height) / 2);
        const scaledX = createDesign.transform.x * transformScale;
        const scaledY = createDesign.transform.y * transformScale;

        return {
            width,
            height,
            x: Math.min(maxX, Math.max(-maxX, scaledX)),
            y: Math.min(maxY, Math.max(-maxY, scaledY)),
        };
    }, [
        createDesign.transform,
        createImageSize,
        selectedCreateFrame.previewWidth,
        selectedCreateFrame.uploadPreviewWidth,
        stripPreviewSize,
    ]);

    const handleSlotChange = (slot: string) => {
        const nextSlotIndex = slotChoices.indexOf(slot);
        if (nextSlotIndex >= 0) {
            setSelectedSlotIndex(nextSlotIndex);
            setEditingSlotIndex(null);
        }
    };

    const handlePreviewSlotSelect = (index: number) => {
        if (index === resolvedSelectedSlotIndex) return;
        setSelectedSlotIndex(index);
        setEditingSlotIndex(null);
    };

    const handleShapeChange = (shape: string) => {
        setSlotShapes((currentShapes) => ({
            ...currentShapes,
            [resolvedSelectedSlotIndex]: shape,
        }));
    };

    const handleFrameWidthChange = (value: number) => {
        setSlotFrameWidths((currentWidths) => ({
            ...currentWidths,
            [resolvedSelectedSlotIndex]: value,
        }));
    };

    const updateSlotFramePosition = (index: number, x: number, y: number) => {
        const currentFrame = getSlotFrame(index);
        const nextX = Math.min(
            Math.max(0, x),
            Math.max(0, selectedCreateFrame.width - currentFrame.width),
        );
        const nextY = Math.min(
            Math.max(0, y),
            Math.max(0, selectedCreateFrame.height - currentFrame.height),
        );

        setSlotFramePositions((currentPositions) => ({
            ...currentPositions,
            [index]: {
                x: nextX,
                y: nextY,
            },
        }));
    };

    const handleSlotMovePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
        if (editingSlotIndex !== resolvedSelectedSlotIndex) return;
        if (previewScale <= 0) return;

        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);

        slotDragStartRef.current = {
            pointerId: event.pointerId,
            clientX: event.clientX,
            clientY: event.clientY,
            x: selectedSlotFrame.x,
            y: selectedSlotFrame.y,
        };
    };

    const handleSlotMovePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
        const gesture = slotDragStartRef.current;
        if (editingSlotIndex !== resolvedSelectedSlotIndex) return;
        if (!gesture || gesture.pointerId !== event.pointerId || previewScale <= 0) return;

        event.preventDefault();

        updateSlotFramePosition(
            resolvedSelectedSlotIndex,
            gesture.x + (event.clientX - gesture.clientX) / previewScale,
            gesture.y + (event.clientY - gesture.clientY) / previewScale,
        );
    };

    const handleSlotMovePointerEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
        const gesture = slotDragStartRef.current;
        if (!gesture || gesture.pointerId !== event.pointerId) return;

        slotDragStartRef.current = null;

        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
        }
    };

    const handleFrameRotationChange = (value: number) => {
        setSlotFrameRotations((currentRotations) => ({
            ...currentRotations,
            [resolvedSelectedSlotIndex]: getFrameRotation(value),
        }));
    };

    const handleAutoAlignSlots = () => {
        const alignedPositions = Array.from({ length: numberOfShots }, (_, index) => {
            const frame = getSlotFrame(index);
            return [
                index,
                {
                    x: (selectedCreateFrame.width - frame.width) / 2,
                    y: frame.y,
                },
            ] as const;
        });

        setSlotFramePositions(Object.fromEntries(alignedPositions));
        setEditingSlotIndex(null);
    };

    const handleResetAllSlots = () => {
        setSlotShapes({});
        setSlotFramePositions({});
        setSlotFrameWidths({});
        setSlotFrameRotations({});
        setSelectedBorderColor("#FFFFFF");
        setBorderHue(0);
        setBorderTone(50);
        setBorderThickness(0);
        setEditingSlotIndex(null);
    };

    const handleBorderHueChange = (value: number) => {
        setBorderHue(value);
        setSelectedBorderColor(getToneColor(value, borderTone));
    };

    const handleBorderToneChange = (value: number) => {
        setBorderTone(value);
        setSelectedBorderColor(getToneColor(borderHue, value));
    };

    const handleBorderColorChange = (value: string) => {
        setSelectedBorderColor(value);
        setBorderHue(hexToHue(value));
        setBorderTone(50);
    };

    const handleSave = async () => {
        if (!createDesign.photoUrl) return;

        setIsSaving(true);
        try {
            const slots = Array.from({ length: numberOfShots }, (_, index) => {
                const frame = getSlotFrame(index);
                return {
                    x: frame.x,
                    y: frame.y,
                    width: frame.width,
                    height: frame.height,
                    aspectRatio: frame.width / frame.height,
                    rotation: frame.rotation,
                    shape: slotShapes[index] ?? "Basic",
                };
            });

            let persistableUrl = createDesign.photoUrl;

            if (persistableUrl?.startsWith("blob:")) {
                const response = await fetch(persistableUrl);
                const blob = await response.blob();

                persistableUrl = await new Promise<string>((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onload = () => {
                        if (typeof reader.result === "string") {
                            resolve(reader.result);
                            return;
                        }
                        reject(new Error("Could not prepare custom strip for saving."));
                    };
                    reader.onerror = () =>
                        reject(reader.error ?? new Error("Could not prepare custom strip for saving."));
                    reader.readAsDataURL(blob);
                });
            }

            setFinalStripConfig({
                editorMode: "custom",
                backgroundColor: "#FFFFFF",
                borderColor: selectedBorderColor,
                borderThickness,
                slotShapes,
                selectedFilter,
                customStrip: {
                    stripPhotoUrl: persistableUrl,
                    stripTransform: createDesign.transform,
                    stripNaturalWidth: createImageSize.width,
                    stripNaturalHeight: createImageSize.height,
                    stripSourcePreviewWidth: selectedCreateFrame.uploadPreviewWidth,
                    slots,
                },
                premadeStrip: null,
            });
            window.sessionStorage.removeItem(CUSTOMIZE_ORIGIN_STORAGE_KEY);
            router.push("/save");
        } finally {
            setIsSaving(false);
        }
    };

    const toggleCustomization = (section: string) => {
        setOpenCustomization((current) => {
            if (current !== section) return section;
            if (section === "shape") {
                setEditingSlotIndex(null);
                return "border";
            }
            if (section === "border") return null;
            return null;
        });
    };

    return (
        <section className="w-full relative pb-[calc(10/1440*var(--dw))] h-auto mb-[calc(60/1440*var(--dw))] flex justify-center overflow-hidden">
            <div className="flex justify-start items-start mt-[calc(40/1440*var(--dw))] gap-[calc(24/1440*var(--dw))]">
                <DefaultButton
                    width={"w-[calc(85/1440*var(--dw))]"}
                    height={"h-[calc(36/1440*var(--dw))]"}
                    className="absolute left-[calc(132/1440*var(--dw))]"
                >
                    <Link href={backRoute} className="flex gap-[calc(4/1440*var(--dw))] justify-center items-center">
                        <p className="text-[#FEF7FF] font-quicksand font-bold text-[calc(12/1440*var(--dw))] leading-[calc(16/1440*var(--dw))] tracking-tight">
                            ←
                        </p>
                        <p className="text-[#FEF7FF] font-quicksand font-bold text-[calc(18/1440*var(--dw))] leading-[calc(16/1440*var(--dw))] tracking-wide">
                            Back
                        </p>
                    </Link>
                </DefaultButton>

                <div className="mt-[calc(75/1440*var(--dw))] flex items-start justify-center gap-[calc(40/1440*var(--dw))]">
                    <div className="flex flex-col w-[calc(574/1440*var(--dw))] items-center gap-[calc(40/1440*var(--dw))]">
                        <div className="flex w-[calc(360/1440*var(--dw))] flex-col items-start gap-[calc(12/1440*var(--dw))]">
                            <div
                                ref={stripPreviewRef}
                                className="relative self-center overflow-visible bg-transparent"
                                style={{
                                    width: `calc(${selectedCreateFrame.previewWidth}/1440*var(--dw))`,
                                    height: `calc(${selectedCreateFrame.previewWidth * selectedCreateFrame.height / selectedCreateFrame.width}/1440*var(--dw))`,
                                }}
                            >
                                <div className="absolute inset-0 overflow-hidden">
                                    {createDesign.photoUrl && transformedCreatePreview && (
                                        <img
                                            src={createDesign.photoUrl}
                                            alt="Custom strip design preview"
                                            draggable={false}
                                            className="absolute left-1/2 top-1/2 max-w-none select-none"
                                            style={{
                                                width: transformedCreatePreview.width,
                                                height: transformedCreatePreview.height,
                                                transform: `translate(-50%, -50%) translate(${transformedCreatePreview.x}px, ${transformedCreatePreview.y}px)`,
                                            }}
                                        />
                                    )}

                                    {!createDesign.photoUrl && (
                                        <div className="absolute inset-0 flex items-center justify-center px-[calc(16/1440*var(--dw))] text-center">
                                            <p className="font-quicksand text-[calc(14/1440*var(--dw))] font-bold leading-[calc(16/1440*var(--dw))] tracking-tight text-[#8D8D8D]">
                                                Upload a strip design first to place your slots.
                                            </p>
                                        </div>
                                    )}

                                    {stripPreviewSize.width > 0 && (
                                        <MinimalistEditor
                                            backgroundColor="transparent"
                                            borderColor={selectedBorderColor}
                                            borderThickness={borderThickness}
                                            slotShapes={slotShapes}
                                            slotFramePositions={slotFramePositions}
                                            slotFrameWidths={slotFrameWidths}
                                            slotFrameRotations={slotFrameRotations}
                                            previewWidth={selectedCreateFrame.previewWidth}
                                            mdPreviewWidth={selectedCreateFrame.previewWidth}
                                            lgPreviewWidth={selectedCreateFrame.previewWidth}
                                            selectedSlotIndex={openCustomization === "border" ? null : resolvedSelectedSlotIndex}
                                            className="relative z-10"
                                        />
                                    )}
                                </div>

                                {stripPreviewSize.width > 0 && openCustomization !== "border" && (
                                    <>
                                        {previewSlotFrames.map(({ index, frame, isSelected }) => (
                                            <div
                                                key={index}
                                                className={`absolute z-20 flex items-center justify-center ${isSelected && editingSlotIndex === resolvedSelectedSlotIndex
                                                    ? "touch-none cursor-grab active:cursor-grabbing"
                                                    : "cursor-pointer"
                                                    }`}
                                                style={{
                                                    left: frame.x * previewScale,
                                                    top: frame.y * previewScale,
                                                    width: frame.width * previewScale,
                                                    height: frame.height * previewScale,
                                                    transform: `rotate(${frame.rotation}deg)`,
                                                    transformOrigin: "center",
                                                }}
                                                onClick={() => handlePreviewSlotSelect(index)}
                                                onPointerDown={isSelected ? handleSlotMovePointerDown : undefined}
                                                onPointerMove={isSelected ? handleSlotMovePointerMove : undefined}
                                                onPointerUp={isSelected ? handleSlotMovePointerEnd : undefined}
                                                onPointerCancel={isSelected ? handleSlotMovePointerEnd : undefined}
                                            >
                                                {isSelected && editingSlotIndex === resolvedSelectedSlotIndex ? (
                                                    <button
                                                        type="button"
                                                        onPointerDown={(event) => event.stopPropagation()}
                                                        onClick={(event) => {
                                                            event.stopPropagation();
                                                            setEditingSlotIndex(null);
                                                        }}
                                                        className="absolute bottom-[calc(8/1440*var(--dw))] left-1/2 z-10 -translate-x-1/2"
                                                    >
                                                        <DefaultButton
                                                            width="w-[calc(60/1440*var(--dw))]"
                                                            height="h-[calc(24/1440*var(--dw))]"
                                                            outlineClassName="outline-none"
                                                        >
                                                            <div className="flex items-center justify-center gap-[calc(5/1440*var(--dw))]">
                                                                <CircleCheck
                                                                    strokeWidth={2}
                                                                    className="h-auto w-[calc(9/1440*var(--dw))] text-white"
                                                                />
                                                                <p className="font-quicksand text-[calc(10/1440*var(--dw))] font-semibold leading-[calc(16/1440*var(--dw))] tracking-wide text-white">
                                                                    Done
                                                                </p>
                                                            </div>
                                                        </DefaultButton>
                                                    </button>
                                                ) : isSelected ? (
                                                    <button
                                                        type="button"
                                                        className="bg-transparent p-0"
                                                        onClick={(event) => {
                                                            event.stopPropagation();
                                                            setEditingSlotIndex(resolvedSelectedSlotIndex);
                                                        }}
                                                    >
                                                        <PinchResizeButton
                                                            label="Click to Move"
                                                            className="border-0 !bg-transparent px-0 py-0"
                                                        />
                                                    </button>
                                                ) : null}
                                            </div>
                                        ))}
                                    </>
                                )}
                            </div>
                        </div>

                        <div className="flex w-[calc(574/1440*var(--dw))] h-[calc(47/1440*var(--dw))] gap-[calc(12/1440*var(--dw))] justify-center">
                            <button
                                type="button"
                                onClick={handleAutoAlignSlots}
                            >
                                <div className="w-[calc(281/1440*var(--dw))] h-full flex justify-start items-center bg-white rounded-[calc(8/1440*var(--dw))] outline outline-[#3D3538] pl-[calc(16/1440*var(--dw))] gap-[calc(12/1440*var(--dw))]">
                                    <TextAlignCenter
                                        className="size-[calc(16/1440*var(--dw))] stroke-[#3D568F]"
                                    />
                                    <p className="text-[#3D568F] font-quicksand font-bold text-[calc(14/1440*var(--dw))] leading-[calc(4/1440*var(--dw))] tracking-[0.21px]">
                                        Auto Align
                                    </p>
                                </div>
                            </button>
                            <button
                                type="button"
                                onClick={handleResetAllSlots}
                            >
                                <div className="w-[calc(281/1440*var(--dw))] h-full flex justify-start items-center bg-white rounded-[calc(8/1440*var(--dw))] outline outline-[#3D3538] pl-[calc(16/1440*var(--dw))] gap-[calc(12/1440*var(--dw))]">
                                    <RotateCcw
                                        className="size-[calc(16/1440*var(--dw))] stroke-[#3D568F]"
                                    />
                                    <p className="text-[#3D568F] font-quicksand font-bold text-[calc(14/1440*var(--dw))] leading-[calc(4/1440*var(--dw))] tracking-[0.21px]">
                                        Reset All
                                    </p>
                                </div>
                            </button>
                        </div>
                    </div>

                    <div className="flex flex-col">
                        <SelectButton
                            choices={slotChoices}
                            width="w-[calc(575/1440*var(--dw))]"
                            height="h-[calc(53/1440*var(--dw))]"
                            rounded="rounded-[calc(8/1440*var(--dw))]"
                            value={selectedSlot}
                            onChange={handleSlotChange}
                            title="Frame Settings"
                        />
                        <DesktopCustomization
                            title=""
                            containerClassName="gap-[calc(0/1440*var(--dw))] pt-[calc(18/1440*var(--dw))] pb-[calc(18/1440*var(--dw))] pl-[calc(16/1440*var(--dw))] pr-[calc(16/1440*var(--dw))]"
                        >
                            <div className="flex flex-col gap-[calc(20/1440*var(--dw))] items-center justify-center mt-[calc(20/1440*var(--dw))]">
                                <Pagination
                                    choices={["Basic", "Heart", "Circle", "Star"]}
                                    title="Frame Shape"
                                    width="w-[calc(518/1440*var(--dw))]"
                                    pt="calc(18/1440*var(--dw))"
                                    pl="calc(0/1440*var(--dw))"
                                    pr="calc(0/1440*var(--dw))"
                                    pb="calc(0/1440*var(--dw))"
                                    columns={4}
                                    rows={1}
                                    columnGap="calc(9/1440*var(--dw))"
                                    value={selectedShape}
                                    onChange={handleShapeChange}
                                    titleClassName="lg:-translate-y-[calc(16/1440*var(--dw))]"
                                    className="outline-none bg-transparent -mt-[calc(16/1440*var(--dw))]"
                                />
                                <NumberSlider
                                    value={selectedFrameWidth}
                                    onChange={handleFrameWidthChange}
                                    min={1}
                                    max={10}
                                    resetValue={BASE_FRAME_WIDTH_VALUE}
                                    title="Width"
                                    bg="bg-[#F0DBDA]"
                                />
                                <NumberSlider
                                    value={selectedFrameRotation}
                                    onChange={handleFrameRotationChange}
                                    min={-90}
                                    max={90}
                                    step={1}
                                    resetValue={BASE_FRAME_ROTATION}
                                    title="Rotation"
                                    bg="bg-[#F0DBDA]"
                                />
                            </div>
                        </DesktopCustomization>
                        <Customization
                            title="Border Settings"
                            isOpen={openCustomization === "border"}
                            onToggle={() => toggleCustomization("border")}
                            containerClassName="mt-[calc(24/1440*var(--dw))] gap-[calc(0/1440*var(--dw))] pt-[calc(18/1440*var(--dw))] pb-[calc(18/1440*var(--dw))] pl-[calc(16/1440*var(--dw))] pr-[calc(16/1440*var(--dw))]"
                        >
                            <div className="flex flex-col gap-[calc(20/1440*var(--dw))] items-center justify-center mt-[calc(20/1440*var(--dw))]">
                                <NumberSlider
                                    value={borderThickness}
                                    onChange={setBorderThickness}
                                    min={0}
                                    max={5}
                                    title="Border Thickness"
                                    bg="bg-[#F0DBDA]"
                                />
                                <ColorSlider
                                    value={borderHue}
                                    onChange={handleBorderHueChange}
                                    title="Border Color"
                                />
                                <PastelSlider
                                    value={borderTone}
                                    onChange={handleBorderToneChange}
                                    hue={borderHue}
                                    title="Border Softness"
                                />
                                <ColorPreset
                                    colors={presetColors}
                                    value={selectedBorderColor}
                                    title="Border Presets"
                                    onChange={handleBorderColorChange}
                                />
                                <div className="w-full flex justify-end">
                                    <button
                                        type="button"
                                        onClick={() => setIsBorderModalOpen(true)}
                                        className="font-quicksand text-[calc(16/1440*var(--dw))] font-bold text-[#3D568F] underline underline-offset-2 tracking-tight"
                                    >
                                        Advanced Settings
                                    </button>
                                </div>

                                <ColorWheel
                                    isOpen={isBorderModalOpen}
                                    value={selectedBorderColor}
                                    onChange={handleBorderColorChange}
                                    onClose={() => setIsBorderModalOpen(false)}
                                />
                            </div>
                        </Customization>
                        <div className="w-full flex flex-col gap-[calc(12/1440*var(--dw))] items-center justify-center mt-[calc(28/1440*var(--dw))]">
                            <button
                                type="button"
                                disabled={isSaving || !createDesign.photoUrl}
                                onClick={handleSave}
                                className="w-full z-2"
                            >
                                <ActionButton
                                    width="w-full"
                                    height="h-[calc(55/1440*var(--dw))]"
                                    color={isSaving || !createDesign.photoUrl ? "bg-[#8D8D8D]" : "bg-[#3D568F]"}
                                    shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                                >
                                    <h3 className="font-happy text-white text-[calc(24/1440*var(--dw))] font-normal leading-8 [-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448]">
                                        {isSaving ? "Saving..." : "Save"}
                                    </h3>
                                </ActionButton>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}

// -------------------------------------------------------------
// MAIN CONSOLIDATED EXPORT
// -------------------------------------------------------------
export default function CustomizeView() {
    return (
        <CustomStripUploadRouteGuard>
            <div className="w-full lg:max-w-[1920px] mx-auto relative">
                {/* Desktop Page Background */}
                <div className="hidden lg:block">
                    <PageBackground variant="pink" />
                </div>

                {/* Viewport-responsive Sticky Navbars */}
                <ResponsiveNavbar />

                {/* Main responsive customize container */}
                <main id="home" className="create-striped-main flex min-h-screen flex-col items-center bg-[#fbe6ee]">
                    <div className="block md:hidden w-full">
                        <MobileCustomize />
                    </div>
                    <div className="hidden md:block lg:hidden w-full">
                        <TabletCustomize />
                    </div>
                    <div className="hidden lg:block w-full">
                        <DesktopCustomize />
                    </div>
                </main>
            </div>
        </CustomStripUploadRouteGuard>
    );
}
