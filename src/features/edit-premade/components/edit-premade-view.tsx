"use client";

import SelectButton from "@/components/ui/select-button";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Preview from "@/components/ui/preview";
import TabletPreview from "@/components/ui/preview-tablet";
import DesktopEditPreview from "@/components/ui/preview-edit-desktop";
import Pagination from "@/components/ui/pagination";
import ActionButton from "@/components/ui/action-button";
import { useRouter } from "next/navigation";
import { usePhotoboothSessionStore } from "@/stores/photobooth-session-store";
import { filterNames } from "@/components/ui/filters";
import { applyImageFilter, waitForNextFrame } from "@/lib/apply-image-filter";
import { revokeObjectUrl } from "@/lib/object-url";
import {
    PREMADE_STRIPS_BY_MODE,
    findPremadeStrip,
    isStripMode,
    type StripMode,
} from "@/data/premade-strips";
import PremadeStripPicker from "@/components/ui/premade-strip-picker";
import PremadeStripPreview from "@/components/ui/premade-strip-preview";
import ResponsiveNavbar from "@/components/ui/responsive-navbar";
import PageBackground from "@/components/ui/page-background";

const PREMADE_PREVIEW_WIDTH_BY_MODE: Record<StripMode, number> = {
    "IG story": 228,
    "Standard 3": 190,
    "Standard 4": 148,
};

function useEditPremadeLogic() {
    const router = useRouter();
    const {
        finalStripConfig,
        numberOfShots,
        originalPhotos,
        filteredPhotos,
        photoSource,
        selectedMode,
        uploadedPhotoSlots,
        setFilteredPhotos,
        setFinalStripConfig,
    } = usePhotoboothSessionStore();

    const stripMode: StripMode = isStripMode(selectedMode) ? selectedMode : "IG story";
    const premadePreviewWidth = PREMADE_PREVIEW_WIDTH_BY_MODE[stripMode];
    const savedPremadeConfig = finalStripConfig.editorMode === "premade"
        ? finalStripConfig.premadeStrip
        : null;

    const initialStrip = findPremadeStrip(
        savedPremadeConfig?.mode === stripMode ? savedPremadeConfig.mode : stripMode,
        savedPremadeConfig?.stripId,
    );

    const [selectedEditorTab, setSelectedEditorTab] = useState("Pre-made");
    const [selectedStripId, setSelectedStripId] = useState(initialStrip?.id ?? "");
    const [selectedFilter, setSelectedFilter] = useState(
        finalStripConfig.editorMode === "premade" ? finalStripConfig.selectedFilter : "None",
    );
    const filterRequestIdRef = useRef(0);

    const stripsForMode = PREMADE_STRIPS_BY_MODE[stripMode];
    const selectedStrip = useMemo(
        () => stripsForMode.find((strip) => strip.id === selectedStripId) ?? stripsForMode[0] ?? null,
        [selectedStripId, stripsForMode],
    );

    const modeRoutes: Record<string, string> = {
        Minimalist: "/edit-minimalist",
        "Pre-made": "/edit-premade",
        Uploaded: "/edit-uploaded",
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

    const handleModeChange = (mode: string) => {
        setSelectedEditorTab(mode);
        router.push(modeRoutes[mode]);
    };

    const handlePhotoChange = () => {
        router.push(photoSource === "upload" ? "/upload" : "/retake");
    };

    const handleNext = () => {
        if (!selectedStrip) return;

        setFinalStripConfig({
            editorMode: "premade",
            backgroundColor: "#000000",
            borderColor: "#000000",
            borderThickness: 0,
            slotShapes: {},
            selectedFilter,
            customStrip: null,
            premadeStrip: {
                stripId: selectedStrip.id,
                mode: selectedStrip.mode,
            },
        });
    };

    useEffect(() => {
        const hasEnoughPhotos = originalPhotos.filter(Boolean).length >= numberOfShots;

        if (!hasEnoughPhotos) {
            router.replace("/options");
        }
    }, [numberOfShots, originalPhotos, router]);

    return {
        stripMode,
        premadePreviewWidth,
        selectedEditorTab,
        handleModeChange,
        selectedStrip,
        filteredPhotos,
        photoSource,
        uploadedPhotoSlots,
        selectedStripId,
        setSelectedStripId,
        selectedFilter,
        handleFilterChange,
        handleNext,
        handlePhotoChange,
    };
}

function MobileEditPremade() {
    const {
        stripMode,
        premadePreviewWidth,
        selectedEditorTab,
        handleModeChange,
        selectedStrip,
        filteredPhotos,
        photoSource,
        uploadedPhotoSlots,
        selectedStripId,
        setSelectedStripId,
        selectedFilter,
        handleFilterChange,
        handleNext,
        handlePhotoChange,
    } = useEditPremadeLogic();

    return (
        <section className="block md:hidden w-full flex relative pb-[calc(10/412*100vw)] h-auto mb-[calc(60/412*100vw)] justify-center overflow-hidden">
                    <div className="flex flex-col justify-start items-center -mt-[calc(30/412*100vw)] gap-[calc(24/412*100vw)]">
                        <div className="flex flex-col justify-center items-center gap-[calc(24/412*100vw)] mt-[calc(70/412*100vw)]">
                            <SelectButton
                                choices={["Minimalist", "Pre-made", "Uploaded"]}
                                title="Select Mode"
                                width="w-[calc(360/412*100vw)]"
                                height="h-[calc(52/412*100vw)]"
                                rounded="rounded-[calc(8/412*100vw)]"
                                value={selectedEditorTab}
                                onChange={handleModeChange}
                            />
                            <Preview>
                                {selectedStrip && (
                                    <PremadeStripPreview
                                        strip={selectedStrip}
                                        photos={filteredPhotos}
                                        uploadedPhotoSlots={photoSource === "upload" ? uploadedPhotoSlots : undefined}
                                        previewWidth={premadePreviewWidth}
                                    />
                                )}
                            </Preview>
                            <div className="w-full flex flex-col gap-[calc(24/412*100vw)] items-center justify-center">
                                <PremadeStripPicker
                                    mode={stripMode}
                                    selectedStripId={selectedStripId}
                                    onSelectStrip={setSelectedStripId}
                                />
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
                            </div>
                        </div>
                        <div className="w-full flex flex-col gap-[calc(12/412*100vw)] items-center justify-center mt-[calc(16/412*100vw)]">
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
                </section>
    );
}

function TabletEditPremade() {
    const {
        stripMode,
        premadePreviewWidth,
        selectedEditorTab,
        handleModeChange,
        selectedStrip,
        filteredPhotos,
        photoSource,
        uploadedPhotoSlots,
        selectedStripId,
        setSelectedStripId,
        selectedFilter,
        handleFilterChange,
        handleNext,
        handlePhotoChange,
    } = useEditPremadeLogic();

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
                                value={selectedEditorTab}
                                onChange={handleModeChange}
                                mdPt="calc(11.5/834*100vw)"
                                mdPl="calc(9/834*100vw)"
                                mdPb="calc(11.5/834*100vw)"
                                mdPr="calc(9/834*100vw)"
                                mdGap="calc(0/834*100vw)"
                            />
                            <TabletPreview>
                                {selectedStrip && (
                                    <PremadeStripPreview
                                        strip={selectedStrip}
                                        photos={filteredPhotos}
                                        uploadedPhotoSlots={photoSource === "upload" ? uploadedPhotoSlots : undefined}
                                        previewWidth={premadePreviewWidth}
                                    />
                                )}
                            </TabletPreview>
                            <div className="w-full flex flex-col gap-[calc(24/834*100vw)] items-center justify-center mt-[calc(-24/834*100vw)]">
                                <PremadeStripPicker
                                    mode={stripMode}
                                    selectedStripId={selectedStripId}
                                    onSelectStrip={setSelectedStripId}
                                />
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

function DesktopEditPremade() {
    const {
        stripMode,
        premadePreviewWidth,
        selectedEditorTab,
        handleModeChange,
        selectedStrip,
        filteredPhotos,
        photoSource,
        uploadedPhotoSlots,
        selectedStripId,
        setSelectedStripId,
        selectedFilter,
        handleFilterChange,
        handleNext,
        handlePhotoChange,
    } = useEditPremadeLogic();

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
                                value={selectedEditorTab}
                                onChange={handleModeChange}
                                mdPt="calc(8.26/1440*var(--dw))"
                                mdPl="calc(8.26/1440*var(--dw))"
                                mdPb="calc(8.26/1440*var(--dw))"
                                mdPr="calc(8.26/1440*var(--dw))"
                                mdGap="calc(0/1440*var(--dw))"
                            />
                            <DesktopEditPreview>
                                {selectedStrip && (
                                    <PremadeStripPreview
                                        strip={selectedStrip}
                                        photos={filteredPhotos}
                                        uploadedPhotoSlots={photoSource === "upload" ? uploadedPhotoSlots : undefined}
                                        previewWidth={premadePreviewWidth}
                                    />
                                )}
                            </DesktopEditPreview>
                            <div className="h-[calc(90/1440*var(--dw))]" aria-hidden="true" />
                        </div>
                        <div className="w-full flex flex-col gap-[calc(24/1440*var(--dw))] items-center justify-center">
                            <PremadeStripPicker
                                mode={stripMode}
                                selectedStripId={selectedStripId}
                                onSelectStrip={setSelectedStripId}
                            />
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
                                        height="h-[calc(40/1440*var(--dw))]"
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
                                        height="h-[calc(40/1440*var(--dw))]"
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

export default function EditPremadeView() {
    return (
        <div className="w-full lg:max-w-[1920px] mx-auto relative">
            {/* Desktop Page Background */}
            <div className="hidden lg:block">
                <PageBackground variant="pink" />
            </div>

            {/* Viewport-responsive Sticky Navbars */}
            <ResponsiveNavbar />

            {/* Main responsive edit-premade container */}
            <main id="home" className="create-striped-main flex min-h-screen flex-col items-center bg-[#fbe6ee]">
                <MobileEditPremade />
                <TabletEditPremade />
                <DesktopEditPremade />
            </main>
        </div>
    );
}
