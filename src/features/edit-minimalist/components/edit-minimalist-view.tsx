"use client";

import SelectButton from "@/components/ui/select-button";
import { useEffect, useMemo, useRef, useState } from "react";
import ActionButton from "@/components/ui/action-button";
import Preview from "@/components/ui/preview";
import TabletPreview from "@/components/ui/preview-tablet";
import DesktopEditPreview from "@/components/ui/preview-edit-desktop";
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
import { filterNames } from "@/components/ui/filters";
import { applyImageFilter, waitForNextFrame } from "@/lib/apply-image-filter";
import { revokeObjectUrl } from "@/lib/object-url";
import {
    MinimalistEditorDraftProvider,
    useMinimalistEditorDraft,
} from "./minimalist-editor-draft";
import ResponsiveNavbar from "@/components/ui/responsive-navbar";
import PageBackground from "@/components/ui/page-background";

const getToneColor = (hue: number, toneAmount: number) => {
    const normalizedHue = ((hue % 360) + 360) % 360;
    const clampedTone = Math.min(100, Math.max(0, toneAmount));
    const distanceFromBase = Math.abs(clampedTone - 50) / 50;
    const saturation = 90 * (1 - distanceFromBase);
    const lightness = 100 - clampedTone;

    return `hsl(${normalizedHue}, ${saturation}%, ${lightness}%)`;
};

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

function useEditMinimalistLogic() {
    const router = useRouter();
    const {
        finalStripConfig,
        numberOfShots,
        originalPhotos,
        photoSource,
        selectedFilter,
        setFilteredPhotos,
        setFinalStripConfig,
        setSelectedFilter,
    } = usePhotoboothSessionStore();
    const filterRequestIdRef = useRef(0);
    const didHydrateFilterRef = useRef(false);
    const savedMinimalistConfig = finalStripConfig.editorMode === "minimalist"
        ? finalStripConfig
        : null;

    const [selectedMode, setSelectedMode] = useState("Minimalist");
    const {
        selectedSlotIndex,
        setSelectedSlotIndex,
        slotShapes,
        setSlotShapes,
        selectedStripColor,
        setSelectedStripColor,
        selectedBorderColor,
        setSelectedBorderColor,
        stripHue,
        setStripHue,
        stripTone,
        setStripTone,
        borderHue,
        setBorderHue,
        borderTone,
        setBorderTone,
        borderThickness,
        setBorderThickness,
        openCustomization,
        setOpenCustomization,
        isStripModalOpen,
        setIsStripModalOpen,
        isBorderModalOpen,
        setIsBorderModalOpen,
    } = useMinimalistEditorDraft();

    const modeRoutes: Record<string, string> = {
        Minimalist: "/edit-minimalist",
        "Pre-made": "/edit-premade",
        Uploaded: "/edit-uploaded",
    };

    const handleModeChange = (mode: string) => {
        setSelectedMode(mode);
        router.push(modeRoutes[mode]);
    };

    const handlePhotoChange = () => {
        router.push(photoSource === "upload" ? "/upload" : "/retake");
    };

    const slotChoices = useMemo(
        () => Array.from({ length: numberOfShots }, (_, index) => `Slot ${index + 1}`),
        [numberOfShots],
    );

    const resolvedSelectedSlotIndex = Math.min(
        selectedSlotIndex,
        Math.max(0, numberOfShots - 1),
    );
    const selectedSlot = slotChoices[resolvedSelectedSlotIndex] ?? slotChoices[0] ?? "Slot 1";
    const selectedShape = slotShapes[resolvedSelectedSlotIndex] ?? "Basic";

    const handleSlotChange = (slot: string) => {
        const nextSlotIndex = slotChoices.indexOf(slot);

        if (nextSlotIndex >= 0) {
            setSelectedSlotIndex(nextSlotIndex);
        }
    };

    const handleShapeChange = (shape: string) => {
        setSlotShapes((currentShapes) => ({
            ...currentShapes,
            [resolvedSelectedSlotIndex]: shape,
        }));
    };

    const handleStripHueChange = (value: number) => {
        setStripHue(value);
        setSelectedStripColor(getToneColor(value, stripTone));
    };

    const handleStripToneChange = (value: number) => {
        setStripTone(value);
        setSelectedStripColor(getToneColor(stripHue, value));
    };

    const handleStripColorChange = (value: string) => {
        setSelectedStripColor(value);
        setStripHue(hexToHue(value));
        setStripTone(50);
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

    const handleFilterChange = async (filterName: string) => {
        const requestId = filterRequestIdRef.current + 1;
        filterRequestIdRef.current = requestId;
        setSelectedFilter(filterName);
        await waitForNextFrame();

        const nextFilteredPhotos = await Promise.all(
            originalPhotos.map((photoUrl) => {
                if (!photoUrl) return photoUrl;

                return applyImageFilter(photoUrl, filterName);
            }),
        );

        if (requestId !== filterRequestIdRef.current) {
            nextFilteredPhotos.forEach((filteredPhotoUrl, index) => {
                if (filteredPhotoUrl !== originalPhotos[index]) {
                    revokeObjectUrl(filteredPhotoUrl);
                }
            });

            return;
        }

        setFilteredPhotos(nextFilteredPhotos);
    };

    const handleNext = () => {
        setFinalStripConfig({
            editorMode: "minimalist",
            backgroundColor: selectedStripColor,
            borderColor: selectedBorderColor,
            borderThickness,
            slotShapes,
            selectedFilter,
            customStrip: null,
            premadeStrip: null,
        });
    };

    const toggleCustomization = (section: string) => {
        setOpenCustomization((current) => {
            if (current !== section) return section;

            if (section === "shape") return "strip";
            if (section === "strip") return "border";
            if (section === "border") return null;

            return null;
        });
    };

    useEffect(() => {
        const hasEnoughPhotos = originalPhotos.filter(Boolean).length >= numberOfShots;

        if (!hasEnoughPhotos) {
            router.replace("/options");
        }
    }, [numberOfShots, originalPhotos, router]);

    useEffect(() => {
        if (didHydrateFilterRef.current || !savedMinimalistConfig) return;

        didHydrateFilterRef.current = true;
        setSelectedFilter(savedMinimalistConfig.selectedFilter);
    }, [savedMinimalistConfig, setSelectedFilter]);

    return {
        selectedMode,
        handleModeChange,
        selectedStripColor,
        selectedBorderColor,
        borderThickness,
        slotShapes,
        openCustomization,
        resolvedSelectedSlotIndex,
        toggleCustomization,
        slotChoices,
        selectedSlot,
        handleSlotChange,
        selectedShape,
        handleShapeChange,
        stripHue,
        handleStripHueChange,
        stripTone,
        handleStripToneChange,
        handleStripColorChange,
        isStripModalOpen,
        setIsStripModalOpen,
        borderHue,
        handleBorderHueChange,
        borderTone,
        handleBorderToneChange,
        setBorderThickness,
        handleBorderColorChange,
        isBorderModalOpen,
        setIsBorderModalOpen,
        selectedFilter,
        handleFilterChange,
        handleNext,
        handlePhotoChange,
        photoSource,
    };
}

function MobileEditMinimalist() {
    const {
        selectedMode,
        handleModeChange,
        selectedStripColor,
        selectedBorderColor,
        borderThickness,
        slotShapes,
        openCustomization,
        resolvedSelectedSlotIndex,
        toggleCustomization,
        slotChoices,
        selectedSlot,
        handleSlotChange,
        selectedShape,
        handleShapeChange,
        stripHue,
        handleStripHueChange,
        stripTone,
        handleStripToneChange,
        handleStripColorChange,
        isStripModalOpen,
        setIsStripModalOpen,
        borderHue,
        handleBorderHueChange,
        borderTone,
        handleBorderToneChange,
        setBorderThickness,
        handleBorderColorChange,
        isBorderModalOpen,
        setIsBorderModalOpen,
        selectedFilter,
        handleFilterChange,
        handleNext,
        handlePhotoChange,
        photoSource,
    } = useEditMinimalistLogic();

    return (
        <section className="block md:hidden w-full flex relative pb-[calc(10/412*100vw)] h-auto mb-[calc(60/412*100vw)] justify-center overflow-hidden">
                    <div className="flex flex-col justify-start items-center mt-[calc(40/412*100vw)] gap-[calc(24/412*100vw)]">
                        <div className="flex flex-col justify-center items-center gap-[calc(24/412*100vw)]">
                            <SelectButton
                                choices={["Minimalist", "Pre-made", "Uploaded"]}
                                title="Select Mode"
                                width="w-[calc(360/412*100vw)]"
                                height="h-[calc(52/412*100vw)]"
                                rounded="rounded-[calc(8/412*100vw)]"
                                value={selectedMode}
                                onChange={handleModeChange}
                            />
                            <Preview>
                                <MinimalistEditor
                                    backgroundColor={selectedStripColor}
                                    borderColor={selectedBorderColor}
                                    borderThickness={borderThickness}
                                    slotShapes={slotShapes}
                                    selectedSlotIndex={openCustomization === "shape" ? resolvedSelectedSlotIndex : null}
                                />
                            </Preview>
                            <Customization
                                title="Frame Shape"
                                isOpen={openCustomization === "shape"}
                                onToggle={() => toggleCustomization("shape")}
                                containerClassName="gap-[calc(0/412*100vw)] p-[calc(18/412*100vw)]"
                            >
                                <div className="flex flex-col gap-[calc(12/412*100vw)] items-center justify-center mt-[calc(20/412*100vw)]">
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
                                        columns={2}
                                        rows={2}
                                        columnGap="calc(9/412*100vw)"
                                        rowGap="calc(8/412*100vw)"
                                        value={selectedShape}
                                        onChange={handleShapeChange}
                                        className="outline-none bg-transparent -mt-[calc(16/412*100vw)]"
                                    />
                                </div>
                            </Customization>
                            <div className="w-full flex flex-col gap-[calc(12/412*100vw)] items-center justify-center -mt-[calc(12/412*100vw)]">
                                <Customization
                                    title="Strip Settings"
                                    isOpen={openCustomization === "strip"}
                                    onToggle={() => toggleCustomization("strip")}
                                    containerClassName="gap-[calc(0/412*100vw)] py-[calc(18/412*100vw)] px-[calc(16/412*100vw)]"
                                >
                                    <div className="flex flex-col gap-[calc(20/412*100vw)] items-center justify-center mt-[calc(20/412*100vw)]">
                                        <ColorSlider
                                            value={stripHue}
                                            onChange={handleStripHueChange}
                                            title="Strip Color"
                                        />
                                        <PastelSlider
                                            value={stripTone}
                                            onChange={handleStripToneChange}
                                            hue={stripHue}
                                            title="Strip Brightness"
                                        />
                                        <ColorPreset
                                            colors={presetColors}
                                            value={selectedStripColor}
                                            title="Strip Presets"
                                            onChange={handleStripColorChange}
                                        />
                                        <div className="w-full flex justify-end">
                                            <button
                                                type="button"
                                                onClick={() => setIsStripModalOpen(true)}
                                                className="font-quicksand text-[calc(14/412*100vw)] font-bold text-[#3D568F] underline underline-offset-2 sm:underline-offset-[calc(2/412*100vw)] leading-[calc(16/412*100vw)] tracking-tight"
                                            >
                                                Advanced Settings
                                            </button>
                                        </div>

                                        <ColorWheel
                                            isOpen={isStripModalOpen}
                                            value={selectedStripColor}
                                            onChange={handleStripColorChange}
                                            onClose={() => setIsStripModalOpen(false)}
                                        />
                                    </div>
                                </Customization>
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
                                <Pagination
                                    choices={filterNames}
                                    title="Filter"
                                    width="w-[calc(360/412*100vw)]"
                                    pt="calc(18/412*100vw)"
                                    pl="calc(18/412*100vw)"
                                    pr="calc(18/412*100vw)"
                                    pb="calc(18/412*100vw)"
                                    rounded="rounded-[calc(8/412*100vw)]"
                                    columns={3}
                                    rows={2}
                                    columnGap="calc(11/412*100vw)"
                                    rowGap="calc(18/412*100vw)"
                                    value={selectedFilter}
                                    onChange={handleFilterChange}
                                />
                                <div className="w-full flex flex-col gap-[calc(12/412*100vw)] items-center justify-center mt-[calc(28/412*100vw)]">
                                    <Link
                                        href="/download"
                                        onClick={handleNext}
                                        className="w-full"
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
                                    </Link>
                                    <button
                                        type="button"
                                        onClick={handlePhotoChange}
                                        className="w-full"
                                    >
                                        <ActionButton
                                            width="w-full"
                                            height="h-[calc(40/412*100vw)]"
                                            color="bg-[#FABAC8]"
                                            shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_rgba(61,86,143,1),inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)]"
                                        >
                                            <h3 className="font-happy text-white text-[calc(18/412*100vw)] font-normal leading-8 [-webkit-text-stroke:calc(1/412*100vw)_#4F4448]">
                                                {photoSource === "upload" ? "Replace" : "Retake"}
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

function TabletEditMinimalist() {
    const {
        selectedMode,
        handleModeChange,
        selectedStripColor,
        selectedBorderColor,
        borderThickness,
        slotShapes,
        openCustomization,
        resolvedSelectedSlotIndex,
        toggleCustomization,
        slotChoices,
        selectedSlot,
        handleSlotChange,
        selectedShape,
        handleShapeChange,
        stripHue,
        handleStripHueChange,
        stripTone,
        handleStripToneChange,
        handleStripColorChange,
        isStripModalOpen,
        setIsStripModalOpen,
        borderHue,
        handleBorderHueChange,
        borderTone,
        handleBorderToneChange,
        setBorderThickness,
        handleBorderColorChange,
        isBorderModalOpen,
        setIsBorderModalOpen,
        selectedFilter,
        handleFilterChange,
        handleNext,
        handlePhotoChange,
        photoSource,
    } = useEditMinimalistLogic();

    return (
        <section className="hidden md:flex lg:hidden w-full relative pb-[calc(10/834*100vw)] h-auto mb-[calc(60/834*100vw)] justify-center overflow-hidden">
                    <div className="flex flex-col justify-start items-center mt-[calc(40/834*100vw)] gap-[calc(24/834*100vw)]">
                        <div className="flex flex-col justify-center items-center gap-[calc(24/834*100vw)]">
                            <SelectButton
                                choices={["Minimalist", "Pre-made", "Uploaded"]}
                                title="Select Mode"
                                width="w-[calc(554/834*100vw)]"
                                height="h-[calc(58/834*100vw)]"
                                rounded="rounded-[calc(8/834*100vw)]"
                                value={selectedMode}
                                onChange={handleModeChange}
                                mdPt="calc(11.5/834*100vw)"
                                mdPl="calc(9/834*100vw)"
                                mdPb="calc(11.5/834*100vw)"
                                mdPr="calc(9/834*100vw)"
                                mdGap="calc(0/834*100vw)"
                            />
                            <TabletPreview>
                                <MinimalistEditor
                                    backgroundColor={selectedStripColor}
                                    borderColor={selectedBorderColor}
                                    borderThickness={borderThickness}
                                    slotShapes={slotShapes}
                                    selectedSlotIndex={openCustomization === "shape" ? resolvedSelectedSlotIndex : null}
                                />
                            </TabletPreview>

                            <div className="w-full flex flex-col gap-[calc(10/834*100vw)] items-center justify-center mt-[calc(-24/834*100vw)]">
                                <Customization
                                    title="Frame Shape"
                                    isOpen={openCustomization === "shape"}
                                    onToggle={() => toggleCustomization("shape")}
                                    containerClassName="gap-[calc(0/834*100vw)] p-[calc(18/834*100vw)]"
                                >
                                    <div className="flex flex-col gap-[calc(12/834*100vw)] items-center justify-center mt-[calc(20/834*100vw)]">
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
                                            columns={2}
                                            rows={2}
                                            columnGap="calc(9/834*100vw)"
                                            rowGap="calc(8/834*100vw)"
                                            value={selectedShape}
                                            onChange={handleShapeChange}
                                            className="outline-none bg-transparent -mt-[calc(16/834*100vw)]"
                                        />
                                    </div>
                                </Customization>
                                <Customization
                                    title="Strip Settings"
                                    isOpen={openCustomization === "strip"}
                                    onToggle={() => toggleCustomization("strip")}
                                    containerClassName="gap-[calc(0/834*100vw)] py-[calc(18/834*100vw)] px-[calc(16/834*100vw)]"
                                >
                                    <div className="flex flex-col gap-[calc(20/834*100vw)] items-center justify-center mt-[calc(20/834*100vw)]">
                                        <ColorSlider
                                            value={stripHue}
                                            onChange={handleStripHueChange}
                                            title="Strip Color"
                                        />
                                        <PastelSlider
                                            value={stripTone}
                                            onChange={handleStripToneChange}
                                            hue={stripHue}
                                            title="Strip Brightness"
                                        />
                                        <ColorPreset
                                            colors={presetColors}
                                            value={selectedStripColor}
                                            title="Strip Presets"
                                            onChange={handleStripColorChange}
                                        />
                                        <div className="w-full flex justify-end">
                                            <button
                                                type="button"
                                                onClick={() => setIsStripModalOpen(true)}
                                                className="font-quicksand text-[calc(16/834*100vw)] font-bold text-[#3D568F] underline underline-offset-2 tracking-tight"
                                            >
                                                Advanced Settings
                                            </button>
                                        </div>
                                        <ColorWheel
                                            isOpen={isStripModalOpen}
                                            value={selectedStripColor}
                                            onChange={handleStripColorChange}
                                            onClose={() => setIsStripModalOpen(false)}
                                        />
                                    </div>
                                </Customization>
                                <Customization
                                    title="Border Settings"
                                    isOpen={openCustomization === "border"}
                                    onToggle={() => toggleCustomization("border")}
                                    containerClassName="gap-[calc(0/834*100vw)] py-[calc(18/834*100vw)] px-[calc(16/834*100vw)]"
                                >
                                    <div className="flex flex-col gap-[calc(20/834*100vw)] items-center justify-center mt-[calc(20/834*100vw)]">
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
                                <Pagination
                                    choices={filterNames}
                                    title="Filter"
                                    width="w-[calc(554/834*100vw)]"
                                    pt="calc(18/834*100vw)"
                                    pl="calc(18/834*100vw)"
                                    pr="calc(18/834*100vw)"
                                    pb="calc(18/834*100vw)"
                                    rounded="rounded-[calc(8/834*100vw)]"
                                    columns={3}
                                    rows={2}
                                    columnGap="calc(12/834*100vw)"
                                    rowGap="calc(18/834*100vw)"
                                    value={selectedFilter}
                                    onChange={handleFilterChange}
                                />
                                <div className="w-full flex flex-col gap-[calc(12/834*100vw)] items-center justify-center mt-[calc(28/834*100vw)]">
                                    <Link
                                        href="/download"
                                        onClick={handleNext}
                                        className="w-full"
                                    >
                                        <ActionButton
                                            width="w-full"
                                            height="h-[calc(53/834*100vw)]"
                                            color="bg-[#3D568F]"
                                            shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                                        >
                                            <h3 className="font-happy text-white text-[calc(24/834*100vw)] font-normal leading-8 [-webkit-text-stroke:calc(1/834*100vw)_#4F4448]">
                                                Next
                                            </h3>
                                        </ActionButton>
                                    </Link>
                                    <button
                                        type="button"
                                        onClick={handlePhotoChange}
                                        className="w-full"
                                    >
                                        <ActionButton
                                            width="w-full"
                                            height="h-[calc(53/834*100vw)]"
                                            color="bg-[#FABAC8]"
                                            shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                                        >
                                            <h3 className="font-happy text-white text-[calc(24/834*100vw)] font-normal leading-8 [-webkit-text-stroke:calc(1/834*100vw)_#4F4448]">
                                                {photoSource === "upload" ? "Replace" : "Retake"}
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

function DesktopEditMinimalist() {
    const {
        selectedMode,
        handleModeChange,
        selectedStripColor,
        selectedBorderColor,
        borderThickness,
        slotShapes,
        openCustomization,
        resolvedSelectedSlotIndex,
        toggleCustomization,
        slotChoices,
        selectedSlot,
        handleSlotChange,
        selectedShape,
        handleShapeChange,
        stripHue,
        handleStripHueChange,
        stripTone,
        handleStripToneChange,
        handleStripColorChange,
        isStripModalOpen,
        setIsStripModalOpen,
        borderHue,
        handleBorderHueChange,
        borderTone,
        handleBorderToneChange,
        setBorderThickness,
        handleBorderColorChange,
        isBorderModalOpen,
        setIsBorderModalOpen,
        selectedFilter,
        handleFilterChange,
        handleNext,
        handlePhotoChange,
        photoSource,
    } = useEditMinimalistLogic();

    return (
        <section className="hidden lg:flex w-full relative pb-[calc(10/1440*var(--dw))] h-auto mb-[calc(60/1440*var(--dw))] justify-center overflow-hidden">
                    <div className="flex justify-start items-start mt-[calc(40/1440*var(--dw))] gap-[calc(24/1440*var(--dw))]">
                        <div className="flex flex-col justify-center items-start gap-[calc(40/1440*var(--dw))]">
                            <SelectButton
                                choices={["Minimalist", "Pre-made", "Uploaded"]}
                                title="Select Mode"
                                width="w-[calc(575/1440*var(--dw))]"
                                height="h-[calc(55/1440*var(--dw))]"
                                rounded="rounded-[calc(8/1440*var(--dw))]"
                                value={selectedMode}
                                onChange={handleModeChange}
                                mdPt="calc(8.26/1440*var(--dw))"
                                mdPl="calc(8.26/1440*var(--dw))"
                                mdPb="calc(8.26/1440*var(--dw))"
                                mdPr="calc(8.26/1440*var(--dw))"
                                mdGap="calc(0/1440*var(--dw))"
                            />
                            <DesktopEditPreview>
                                <MinimalistEditor
                                    backgroundColor={selectedStripColor}
                                    borderColor={selectedBorderColor}
                                    borderThickness={borderThickness}
                                    slotShapes={slotShapes}
                                    selectedSlotIndex={openCustomization === "shape" ? resolvedSelectedSlotIndex : null}
                                />
                            </DesktopEditPreview>
                            <div className="h-[calc(90/1440*var(--dw))]" aria-hidden="true" />
                        </div>
                        <div className="w-full flex flex-col gap-[calc(24/1440*var(--dw))] items-center justify-center">
                            <DesktopCustomization
                                title="Frame Shape"
                                containerClassName="gap-[calc(0/1440*var(--dw))] p-[calc(18/1440*var(--dw))]"
                            >
                                <div className="flex flex-col gap-[calc(12/1440*var(--dw))] items-center justify-center mt-[calc(20/1440*var(--dw))]">
                                    <SelectButton
                                        choices={slotChoices}
                                        width="w-[calc(518/1440*var(--dw))]"
                                        height="h-[calc(53/1440*var(--dw))]"
                                        rounded="rounded-[calc(8/1440*var(--dw))]"
                                        value={selectedSlot}
                                        onChange={handleSlotChange}
                                    />
                                    <Pagination
                                        choices={["Basic", "Heart", "Circle", "Star"]}
                                        title=""
                                        width="w-[calc(513/1440*var(--dw))]"
                                        pt="calc(18/1440*var(--dw))"
                                        pl="calc(0/1440*var(--dw))"
                                        pr="calc(0/1440*var(--dw))"
                                        pb="calc(0/1440*var(--dw))"
                                        columns={2}
                                        rows={2}
                                        columnGap="calc(9/1440*var(--dw))"
                                        rowGap="calc(8/1440*var(--dw))"
                                        value={selectedShape}
                                        onChange={handleShapeChange}
                                        className="outline-none bg-transparent -mt-[calc(16/1440*var(--dw))]"
                                    />
                                </div>
                            </DesktopCustomization>
                            <Customization
                                title="Strip Settings"
                                isOpen={openCustomization === "strip"}
                                onToggle={() => toggleCustomization("strip")}
                                containerClassName="gap-[calc(0/1440*var(--dw))] py-[calc(18/1440*var(--dw))] px-[calc(16/1440*var(--dw))]"
                            >
                                <div className="flex flex-col gap-[calc(20/1440*var(--dw))] items-center justify-center mt-[calc(20/1440*var(--dw))]">
                                    <ColorSlider
                                        value={stripHue}
                                        onChange={handleStripHueChange}
                                        title="Strip Color"
                                    />
                                    <PastelSlider
                                        value={stripTone}
                                        onChange={handleStripToneChange}
                                        hue={stripHue}
                                        title="Strip Brightness"
                                    />
                                    <ColorPreset
                                        colors={presetColors}
                                        value={selectedStripColor}
                                        title="Strip Presets"
                                        onChange={handleStripColorChange}
                                    />
                                    <div className="w-full flex justify-end">
                                        <button
                                            type="button"
                                            onClick={() => setIsStripModalOpen(true)}
                                            className="font-quicksand text-[calc(16/1440*var(--dw))] font-bold text-[#3D568F] underline underline-offset-2 tracking-tight"
                                        >
                                            Advanced Settings
                                        </button>
                                    </div>
                                    <ColorWheel
                                        isOpen={isStripModalOpen}
                                        value={selectedStripColor}
                                        onChange={handleStripColorChange}
                                        onClose={() => setIsStripModalOpen(false)}
                                    />
                                </div>
                            </Customization>
                            <Customization
                                title="Border Settings"
                                isOpen={openCustomization === "border"}
                                onToggle={() => toggleCustomization("border")}
                                containerClassName="gap-[calc(0/1440*var(--dw))] py-[calc(18/1440*var(--dw))] px-[calc(16/1440*var(--dw))]"
                            >
                                <div className="flex flex-col gap-[calc(20/1440*var(--dw))] items-center justify-center mt-[calc(20/1440*var(--dw))]">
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
                            <Pagination
                                choices={filterNames}
                                title="Filter"
                                width="w-[calc(575/1440*var(--dw))]"
                                pt="calc(18/1440*var(--dw))"
                                pl="calc(18/1440*var(--dw))"
                                pr="calc(18/1440*var(--dw))"
                                pb="calc(18/1440*var(--dw))"
                                rounded="rounded-[calc(8/1440*var(--dw))]"
                                columns={3}
                                rows={2}
                                columnGap="calc(12/1440*var(--dw))"
                                rowGap="calc(18/1440*var(--dw))"
                                value={selectedFilter}
                                onChange={handleFilterChange}
                            />
                            <div className="w-full flex flex-col gap-[calc(12/1440*var(--dw))] items-center justify-center mt-[calc(28/1440*var(--dw))]">
                                <Link
                                    href="/download"
                                    onClick={handleNext}
                                    className="w-full"
                                >
                                    <ActionButton
                                        width="w-full"
                                        height="h-[calc(55/1440*var(--dw))]"
                                        color="bg-[#3D568F]"
                                        shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                                    >
                                        <h3 className="font-happy text-white text-[calc(24/1440*var(--dw))] font-normal leading-8 [-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448]">
                                            Next
                                        </h3>
                                    </ActionButton>
                                </Link>
                                <button
                                    type="button"
                                    onClick={handlePhotoChange}
                                    className="w-full"
                                >
                                    <ActionButton
                                        width="w-full"
                                        height="h-[calc(55/1440*var(--dw))]"
                                        color="bg-[#FABAC8]"
                                        shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                                    >
                                        <h3 className="font-happy text-white text-[calc(24/1440*var(--dw))] font-normal leading-8 [-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448]">
                                            {photoSource === "upload" ? "Replace" : "Retake"}
                                        </h3>
                                    </ActionButton>
                                </button>
                            </div>
                        </div>
                    </div>
                </section>
    );
}

function EditMinimalistContent() {
    return (
        <div className="w-full lg:max-w-[1920px] mx-auto relative">
            {/* Desktop Page Background */}
            <div className="hidden lg:block">
                <PageBackground variant="pink" />
            </div>

            {/* Viewport-responsive Sticky Navbars */}
            <ResponsiveNavbar />

            {/* Main responsive edit-minimalist container */}
            <main id="home" className="create-striped-main flex min-h-screen flex-col items-center bg-[#fbe6ee]">
                <MobileEditMinimalist />
                <TabletEditMinimalist />
                <DesktopEditMinimalist />
            </main>
        </div>
    );
}

export default function EditMinimalistView() {
    return (
        <MinimalistEditorDraftProvider>
            <EditMinimalistContent />
        </MinimalistEditorDraftProvider>
    );
}
