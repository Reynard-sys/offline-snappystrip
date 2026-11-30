"use client";

import SelectButton from "@/components/ui/select-button";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Preview from "@/components/ui/preview";
import TabletPreview from "@/components/ui/preview-tablet";
import DesktopEditPreview from "@/components/ui/preview-edit-desktop";
import Pagination from "@/components/ui/pagination";
import ActionButton from "@/components/ui/action-button";
import LoopingText from "@/components/ui/looping-text";
import { useRouter } from "next/navigation";
import { usePhotoboothSessionStore } from "@/stores/photobooth-session-store";
import { filterNames } from "@/components/ui/filters";
import { applyImageFilter, waitForNextFrame } from "@/lib/apply-image-filter";
import { revokeObjectUrl } from "@/lib/object-url";
import { getStripSequenceNumber } from "@/lib/strip-name";
import { useAuthUser } from "@/hooks/use-auth-user";
import MinimalistEditor from "@/components/ui/minimalistEditor";
import PremadeStripPreview from "@/components/ui/premade-strip-preview";
import Image from "next/image";
import DefaultButton from "@/components/ui/default-button";
import { resolveOverlayStrip } from "@/lib/resolve-overlay-strip";
import {
    getAccountSavedStrips,
    getGuestSavedStrips,
    type GuestSavedStrip,
} from "@/components/ui/collection-container";
import NotLoggedInModal from "@/components/ui/not-logged-in-modal";
import type { UploadedPhotoSlot } from "@/stores/photobooth-session-store";
import {
    clearPendingSavedStripUse,
    isPendingSavedStripMatch,
    readPendingSavedStripUse,
} from "@/lib/saved-strip-use-flow";
import SnappyConfirmationModal from "@/components/ui/snappy-confirmation-modal";
import ResponsiveNavbar from "@/components/ui/responsive-navbar";
import PageBackground from "@/components/ui/page-background";

const BASE_FRAME_WIDTH_VALUE = 5;
const FRAME_WIDTH_SCALE_STEP = 0.05;
const EDIT_UPLOADED_AUTH_SNAPSHOT_KEY = "snapstrip:edit-uploaded-auth-snapshot";
const EDIT_UPLOADED_AUTH_SNAPSHOT_MAX_AGE_MS = 60 * 60 * 1000;

const stripFrameByMode: Record<
    string,
    {
        width: number;
        height: number;
        frameWidth: number;
        previewWidth: number;
        mdPreviewWidth: number;
        lgPreviewWidth: number;
    }
> = {
    "IG story": {
        width: 1080,
        height: 1920,
        frameWidth: 924.44,
        previewWidth: 228,
        mdPreviewWidth: 210,
        lgPreviewWidth: 280,
    },
    "Standard 3": {
        width: 600,
        height: 1400,
        frameWidth: 518,
        previewWidth: 190,
        mdPreviewWidth: 172,
        lgPreviewWidth: 225,
    },
    "Standard 4": {
        width: 600,
        height: 1800,
        frameWidth: 518,
        previewWidth: 148,
        mdPreviewWidth: 128,
        lgPreviewWidth: 200,
    },
};

const getStripName = (savedStrip: GuestSavedStrip, index: number) => {
    const explicitName = savedStrip.name?.trim();

    if (explicitName) {
        return explicitName;
    }

    const parsedNumber = getStripSequenceNumber(savedStrip.name);

    return parsedNumber ? `Strip${parsedNumber}` : `Strip${index + 1}`;
};

type EditUploadedAuthSnapshot = {
    version: 1;
    createdAt: number;
    numberOfShots: number;
    selectedMode: string;
    photoSource: "photobooth" | "upload";
    selectedFilter: string;
    originalPhotos: string[];
    filteredPhotos: string[];
    uploadedPhotoSlots: Array<UploadedPhotoSlot | null>;
};

const clearEditUploadedAuthSnapshot = () => {
    window.sessionStorage.removeItem(EDIT_UPLOADED_AUTH_SNAPSHOT_KEY);
    window.localStorage.removeItem(EDIT_UPLOADED_AUTH_SNAPSHOT_KEY);
};

const readEditUploadedAuthSnapshot = (): EditUploadedAuthSnapshot | null => {
    const rawSnapshot =
        window.sessionStorage.getItem(EDIT_UPLOADED_AUTH_SNAPSHOT_KEY)
        ?? window.localStorage.getItem(EDIT_UPLOADED_AUTH_SNAPSHOT_KEY);

    if (!rawSnapshot) return null;

    const snapshot = JSON.parse(rawSnapshot) as Partial<EditUploadedAuthSnapshot>;
    const isFreshSnapshot = typeof snapshot.createdAt === "number"
        && Date.now() - snapshot.createdAt <= EDIT_UPLOADED_AUTH_SNAPSHOT_MAX_AGE_MS;
    const canRestoreSnapshot = snapshot.version === 1
        && isFreshSnapshot
        && typeof snapshot.numberOfShots === "number"
        && typeof snapshot.selectedMode === "string"
        && (snapshot.photoSource === "photobooth" || snapshot.photoSource === "upload")
        && typeof snapshot.selectedFilter === "string"
        && Array.isArray(snapshot.originalPhotos)
        && Array.isArray(snapshot.filteredPhotos)
        && Array.isArray(snapshot.uploadedPhotoSlots);

    if (!canRestoreSnapshot) {
        clearEditUploadedAuthSnapshot();
        return null;
    }

    return snapshot as EditUploadedAuthSnapshot;
};

const blobToDataUrl = (blob: Blob) =>
    new Promise<string>((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = () => {
            if (typeof reader.result === "string") {
                resolve(reader.result);
                return;
            }

            reject(new Error("Could not prepare image for login."));
        };
        reader.onerror = () => reject(reader.error ?? new Error("Could not prepare image for login."));
        reader.readAsDataURL(blob);
    });

const toSerializableImageUrl = async (url: string) => {
    if (!url) return "";
    if (url.startsWith("data:")) return url;

    const response = await fetch(url);

    if (!response.ok) {
        throw new Error("Could not prepare current photos for login.");
    }

    return blobToDataUrl(await response.blob());
};

const saveEditUploadedAuthSnapshot = async ({
    numberOfShots,
    selectedMode,
    photoSource,
    selectedFilter,
    originalPhotos,
    filteredPhotos,
    uploadedPhotoSlots,
}: {
    numberOfShots: number;
    selectedMode: string;
    photoSource: "photobooth" | "upload" | null;
    selectedFilter: string;
    originalPhotos: string[];
    filteredPhotos: string[];
    uploadedPhotoSlots: Array<UploadedPhotoSlot | null>;
}) => {
    if (!photoSource || originalPhotos.filter(Boolean).length < numberOfShots) {
        return;
    }

    const serializedOriginalPhotos = await Promise.all(
        originalPhotos.map((photoUrl) => toSerializableImageUrl(photoUrl)),
    );
    const serializedFilteredPhotos = await Promise.all(
        filteredPhotos.map((photoUrl, index) => {
            if (!photoUrl) return Promise.resolve("");
            if (photoUrl === originalPhotos[index]) {
                return Promise.resolve(serializedOriginalPhotos[index] ?? photoUrl);
            }

            return toSerializableImageUrl(photoUrl);
        }),
    );
    const serializedUploadedSlots = await Promise.all(
        uploadedPhotoSlots.map(async (slot, index) => {
            if (!slot) return null;

            return {
                ...slot,
                src: serializedOriginalPhotos[index] || await toSerializableImageUrl(slot.src),
            };
        }),
    );

    const snapshot: EditUploadedAuthSnapshot = {
        version: 1,
        createdAt: Date.now(),
        numberOfShots,
        selectedMode,
        photoSource,
        selectedFilter,
        originalPhotos: serializedOriginalPhotos,
        filteredPhotos: serializedFilteredPhotos,
        uploadedPhotoSlots: serializedUploadedSlots,
    };
    const serializedSnapshot = JSON.stringify(snapshot);
    let didWriteSnapshot = false;
    let writeError: unknown = null;

    try {
        window.sessionStorage.setItem(EDIT_UPLOADED_AUTH_SNAPSHOT_KEY, serializedSnapshot);
        didWriteSnapshot = true;
    } catch (error) {
        writeError = error;
    }

    try {
        window.localStorage.setItem(EDIT_UPLOADED_AUTH_SNAPSHOT_KEY, serializedSnapshot);
        didWriteSnapshot = true;
    } catch (error) {
        writeError = error;
    }

    if (!didWriteSnapshot) {
        throw writeError instanceof Error
            ? writeError
            : new Error("Could not prepare current photos for login.");
    }
};

function SavedUploadedStripPreview({
    savedStrip,
    selectedMode,
}: {
    savedStrip: GuestSavedStrip;
    selectedMode: string;
}) {
    const customStrip = savedStrip.finalStripConfig.customStrip;
    const selectedStripFrame = stripFrameByMode[selectedMode] ?? stripFrameByMode["IG story"];
    const [stripPreviewSize, setStripPreviewSize] = useState({ width: 0, height: 0 });
    const stripPreviewRef = useRef<HTMLDivElement>(null);
    const savedSlotPreview = useMemo(() => {
        if (!customStrip) {
            return {
                slotShapes: {},
                slotFramePositions: {},
                slotFrameWidths: {},
                slotFrameRotations: {},
            };
        }

        return {
            slotShapes: Object.fromEntries(
                customStrip.slots.map((slot, index) => [index, slot.shape]),
            ),
            slotFramePositions: Object.fromEntries(
                customStrip.slots.map((slot, index) => [index, { x: slot.x, y: slot.y }]),
            ),
            slotFrameWidths: Object.fromEntries(
                customStrip.slots.map((slot, index) => [
                    index,
                    BASE_FRAME_WIDTH_VALUE
                    + (slot.width / selectedStripFrame.frameWidth - 1) / FRAME_WIDTH_SCALE_STEP,
                ]),
            ),
            slotFrameRotations: Object.fromEntries(
                customStrip.slots.map((slot, index) => [index, slot.rotation]),
            ),
        };
    }, [customStrip, selectedStripFrame.frameWidth]);
    const transformedStripPreview = useMemo(() => {
        if (!customStrip?.stripPhotoUrl) return null;
        if (customStrip.stripNaturalWidth <= 0 || customStrip.stripNaturalHeight <= 0) return null;

        const previewWidth = stripPreviewSize.width > 0
            ? stripPreviewSize.width
            : selectedStripFrame.previewWidth;
        const previewHeight = stripPreviewSize.height > 0
            ? stripPreviewSize.height
            : previewWidth * (selectedStripFrame.height / selectedStripFrame.width);
        const coverScale = Math.max(
            previewWidth / customStrip.stripNaturalWidth,
            previewHeight / customStrip.stripNaturalHeight,
        );
        const transformScale = customStrip.stripSourcePreviewWidth > 0
            ? previewWidth / customStrip.stripSourcePreviewWidth
            : 1;
        const scale = Math.max(1, customStrip.stripTransform.scale);
        const width = customStrip.stripNaturalWidth * coverScale * scale;
        const height = customStrip.stripNaturalHeight * coverScale * scale;
        const maxX = Math.max(0, (width - previewWidth) / 2);
        const maxY = Math.max(0, (height - previewHeight) / 2);
        const scaledX = customStrip.stripTransform.x * transformScale;
        const scaledY = customStrip.stripTransform.y * transformScale;

        return {
            width,
            height,
            x: Math.min(maxX, Math.max(-maxX, scaledX)),
            y: Math.min(maxY, Math.max(-maxY, scaledY)),
        };
    }, [customStrip, selectedStripFrame, stripPreviewSize]);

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
    }, [customStrip?.stripPhotoUrl, selectedMode]);

    const overlayStrip = useMemo(
        () => resolveOverlayStrip(savedStrip.finalStripConfig),
        [savedStrip.finalStripConfig],
    );

    if (overlayStrip && !customStrip) {
        return (
            <PremadeStripPreview
                strip={overlayStrip}
                photos={[]}
                previewWidth={selectedStripFrame.previewWidth}
                mdPreviewWidth={selectedStripFrame.mdPreviewWidth}
                lgPreviewWidth={selectedStripFrame.lgPreviewWidth}
            />
        );
    }

    if (!customStrip && savedStrip.finalStripConfig.editorMode === "minimalist") {
        return (
            <MinimalistEditor
                backgroundColor={savedStrip.finalStripConfig.backgroundColor}
                borderColor={savedStrip.finalStripConfig.borderColor}
                borderThickness={savedStrip.finalStripConfig.borderThickness}
                slotShapes={savedStrip.finalStripConfig.slotShapes}
                previewWidth={selectedStripFrame.previewWidth}
                mdPreviewWidth={selectedStripFrame.mdPreviewWidth}
                lgPreviewWidth={selectedStripFrame.lgPreviewWidth}
                stripMode={selectedMode}
                className="relative"
            />
        );
    }

    if (!customStrip?.stripPhotoUrl || !transformedStripPreview) return null;

    return (
        <div
            ref={stripPreviewRef}
            className="relative w-[var(--preview-mobile)] overflow-hidden bg-transparent md:w-[var(--preview-tablet)] lg:w-[var(--preview-desktop)]"
            style={
                {
                    "--preview-mobile": `calc(${selectedStripFrame.previewWidth}/412*100vw)`,
                    "--preview-tablet": `calc(${selectedStripFrame.mdPreviewWidth}/834*100vw)`,
                    "--preview-desktop": `calc(${selectedStripFrame.lgPreviewWidth}/1440*var(--dw))`,
                    aspectRatio: `${selectedStripFrame.width} / ${selectedStripFrame.height}`,
                } as React.CSSProperties
            }
        >
            <img
                src={customStrip.stripPhotoUrl}
                alt="Selected saved strip preview"
                draggable={false}
                className="absolute left-1/2 top-1/2 max-w-none select-none"
                style={{
                    width: transformedStripPreview.width,
                    height: transformedStripPreview.height,
                    transform: `translate(-50%, -50%) translate(${transformedStripPreview.x}px, ${transformedStripPreview.y}px)`,
                }}
            />
            <MinimalistEditor
                backgroundColor="transparent"
                borderColor={savedStrip.finalStripConfig.borderColor}
                borderThickness={savedStrip.finalStripConfig.borderThickness}
                slotShapes={savedSlotPreview.slotShapes}
                slotFramePositions={savedSlotPreview.slotFramePositions}
                slotFrameWidths={savedSlotPreview.slotFrameWidths}
                slotFrameRotations={savedSlotPreview.slotFrameRotations}
                previewWidth={selectedStripFrame.previewWidth}
                mdPreviewWidth={selectedStripFrame.mdPreviewWidth}
                lgPreviewWidth={selectedStripFrame.lgPreviewWidth}
                stripMode={selectedMode}
                slotCount={customStrip.slots.length}
                className="relative z-10"
            />
        </div>
    );
}

export default function EditUploadedView() {
    const router = useRouter();
    const { user, isLoading: isAuthLoading } = useAuthUser();
    const isLoggedIn = Boolean(user);
    const {
        finalStripConfig,
        numberOfShots,
        originalPhotos,
        filteredPhotos,
        photoSource,
        selectedMode: selectedBoothMode,
        selectedFilter,
        setSessionSettings,
        setPhotoSource,
        setCapturedPhotos,
        clearCapturedPhotos,
        setFilteredPhotos,
        setFinalStripConfig,
        setSelectedFilter,
        setUploadedPhotoSlot,
    } = usePhotoboothSessionStore();
    const filterRequestIdRef = useRef(0);
    const didHydrateFilterRef = useRef(false);
    const savedUploadedConfig = finalStripConfig.editorMode === "uploaded"
        ? finalStripConfig
        : null;
    const savedUploadedShape = savedUploadedConfig?.slotShapes[0] ?? "Basic";

    const [selectedMode, setSelectedMode] = useState("Uploaded");
    const [selectedStrip, setSelectedStrip] = useState(savedUploadedShape);
    const [savedStrips, setSavedStrips] = useState<GuestSavedStrip[]>([]);
    const [savedStripsStatus, setSavedStripsStatus] = useState<"idle" | "loading" | "error">("idle");
    const [savedStripsMessage, setSavedStripsMessage] = useState("");
    const [isNotLoggedInModalOpen, setIsNotLoggedInModalOpen] = useState(false);
    const [isUploadWarningModalOpen, setIsUploadWarningModalOpen] = useState(false);
    const [isRestoringAuthSnapshot, setIsRestoringAuthSnapshot] = useState(true);

    useEffect(() => {
        try {
            if (originalPhotos.filter(Boolean).length >= numberOfShots) {
                clearEditUploadedAuthSnapshot();
                return;
            }

            const snapshot = readEditUploadedAuthSnapshot();
            if (!snapshot) return;

            setSessionSettings({
                timer: 3,
                numberOfShots: snapshot.numberOfShots,
                selectedMode: snapshot.selectedMode,
                videoEnabled: false,
            });
            setPhotoSource(snapshot.photoSource);

            if (snapshot.photoSource === "upload") {
                snapshot.uploadedPhotoSlots.forEach((slot, index) => {
                    if (!slot) return;
                    setUploadedPhotoSlot(index, slot);
                });
            } else {
                setCapturedPhotos(snapshot.originalPhotos);
            }

            setSelectedFilter(snapshot.selectedFilter);
            setFilteredPhotos(snapshot.filteredPhotos);
            clearEditUploadedAuthSnapshot();
        } catch {
            clearEditUploadedAuthSnapshot();
        } finally {
            setIsRestoringAuthSnapshot(false);
        }
    }, [
        numberOfShots,
        originalPhotos,
        setCapturedPhotos,
        setFilteredPhotos,
        setPhotoSource,
        setSelectedFilter,
        setSessionSettings,
        setUploadedPhotoSlot,
    ]);

    useEffect(() => {
        if (isAuthLoading) return;

        let cancelled = false;

        const loadSavedStrips = async () => {
            setSavedStripsStatus("loading");
            setSavedStripsMessage("");

            try {
                const availableStrips = isLoggedIn
                    ? await getAccountSavedStrips()
                    : getGuestSavedStrips();

                if (cancelled) return;

                setSavedStrips(availableStrips);
                setSavedStripsStatus("idle");
            } catch (error) {
                if (cancelled) return;

                setSavedStrips(isLoggedIn ? [] : getGuestSavedStrips());
                setSavedStripsStatus("error");
                setSavedStripsMessage(
                    error instanceof Error ? error.message : "Could not load your saved strips.",
                );
            }
        };

        void loadSavedStrips();

        return () => {
            cancelled = true;
        };
    }, [isAuthLoading, isLoggedIn]);

    const savedStripsForMode = useMemo(
        () => savedStrips.filter((savedStrip) => savedStrip.selectedMode === selectedBoothMode),
        [savedStrips, selectedBoothMode],
    );
    const pendingSelectedSavedStrip = useMemo(() => {
        const pendingSavedStripUse = readPendingSavedStripUse();

        if (!pendingSavedStripUse) return null;

        const savedCollectionStrip = savedStripsForMode.find((savedStrip) => {
            const savedStripIndex = savedStrips.findIndex((strip) => strip.id === savedStrip.id);

            return isPendingSavedStripMatch(
                savedStrip,
                getStripName(savedStrip, savedStripIndex),
                pendingSavedStripUse,
            );
        });

        if (savedCollectionStrip) return savedCollectionStrip;

        if (
            pendingSavedStripUse.finalStripConfig?.customStrip
            && pendingSavedStripUse.selectedMode === selectedBoothMode
        ) {
            return {
                id: pendingSavedStripUse.stripId,
                name: pendingSavedStripUse.stripName,
                createdAt: pendingSavedStripUse.createdAt,
                selectedMode: pendingSavedStripUse.selectedMode,
                finalStripConfig: pendingSavedStripUse.finalStripConfig,
            };
        }

        return null;
    }, [savedStrips, savedStripsForMode, selectedBoothMode]);
    const stripOptionsForMode = useMemo(() => {
        if (
            pendingSelectedSavedStrip
            && !savedStripsForMode.some((savedStrip) => savedStrip.id === pendingSelectedSavedStrip.id)
        ) {
            return [pendingSelectedSavedStrip, ...savedStripsForMode];
        }

        return savedStripsForMode;
    }, [pendingSelectedSavedStrip, savedStripsForMode]);
    const selectedSavedStrip = stripOptionsForMode.find((savedStrip) => savedStrip.id === selectedStrip)
        ?? pendingSelectedSavedStrip
        ?? stripOptionsForMode[0]
        ?? null;

    useEffect(() => {
        if (isRestoringAuthSnapshot) return;

        const hasEnoughPhotos = originalPhotos.filter(Boolean).length >= numberOfShots;

        if (!hasEnoughPhotos) {
            router.replace("/options");
        }
    }, [isRestoringAuthSnapshot, numberOfShots, originalPhotos, router]);

    useEffect(() => {
        if (didHydrateFilterRef.current || !savedUploadedConfig) return;

        didHydrateFilterRef.current = true;
        setSelectedFilter(savedUploadedConfig.selectedFilter);
    }, [savedUploadedConfig, setSelectedFilter]);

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

    const handleUploadHereContinue = () => {
        clearCapturedPhotos();
        setIsUploadWarningModalOpen(false);
        router.push("/create-mode");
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
        if (selectedSavedStrip?.finalStripConfig.customStrip) {
            setFinalStripConfig({
                ...selectedSavedStrip.finalStripConfig,
                editorMode: "custom",
                selectedFilter,
            });
            clearPendingSavedStripUse();

            return;
        }

        if (selectedSavedStrip?.finalStripConfig) {
            setFinalStripConfig({
                ...selectedSavedStrip.finalStripConfig,
                selectedFilter,
            });
            clearPendingSavedStripUse();

            return;
        }

        setFinalStripConfig({
            editorMode: "uploaded",
            backgroundColor: "#000000",
            borderColor: "#000000",
            borderThickness: 0,
            slotShapes: {},
            selectedFilter,
            customStrip: null,
            premadeStrip: null,
        });
        clearPendingSavedStripUse();
    };

    return (
        <div className="w-full lg:max-w-[1920px] mx-auto relative">
            {/* Desktop Page Background */}
            <div className="hidden lg:block">
                <PageBackground variant="pink" />
            </div>

            {/* Viewport-responsive Sticky Navbars */}
            <ResponsiveNavbar />

            {/* Main responsive edit-uploaded container */}
            <main id="home" className="create-striped-main flex min-h-screen flex-col items-center bg-[#fbe6ee]">
                {/* Mobile Edit Uploaded Layout */}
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
                            {savedStripsStatus === "error" && savedStripsMessage && (
                                <p className="w-[calc(360/412*100vw)] text-center font-quicksand text-[calc(12/412*100vw)] font-bold leading-[calc(16/412*100vw)] text-[#B3261E]">
                                    {savedStripsMessage}
                                </p>
                            )}
                            {savedStripsStatus === "loading" || isAuthLoading ? (
                                <div className="flex h-[calc(223/412*100vw)] w-full items-center justify-center rounded-[calc(8/412*100vw)] bg-stone-50 p-[calc(18/412*100vw)] text-center outline sm:outline-[calc(1.5/412*100vw)] outline-stone-500">
                                    <p className="font-quicksand text-[calc(14/412*100vw)] font-bold leading-[calc(16/412*100vw)] text-[#4F4448]">
                                        Loading your saved strips...
                                    </p>
                                </div>
                            ) : stripOptionsForMode.length > 0 ? (
                                <>
                                    <Preview>
                                        {selectedSavedStrip && (
                                            <SavedUploadedStripPreview
                                                savedStrip={selectedSavedStrip}
                                                selectedMode={selectedBoothMode}
                                            />
                                        )}
                                    </Preview>
                                    <div className="w-full flex flex-col gap-[calc(24/412*100vw)] items-center justify-center">
                                        <div className="w-[calc(360/412*100vw)] flex flex-col items-start gap-[calc(12/412*100vw)]">
                                            <h3 className="font-quicksand text-[calc(14/412*100vw)] font-bold text-[#4F4448] translate-x-[calc(12/412*100vw)] leading-[calc(16/412*100vw)] tracking-wide">
                                                Strip Design
                                            </h3>
                                            <div className="grid w-full grid-cols-2 gap-[calc(8/412*100vw)] rounded-[calc(8/412*100vw)] bg-stone-50 p-[calc(18/412*100vw)] outline sm:outline-[calc(1.5/412*100vw)] outline-stone-500">
                                                {stripOptionsForMode.map((savedStrip) => {
                                                    const savedStripIndex = savedStrips.findIndex((strip) => strip.id === savedStrip.id);
                                                    const isSelected = selectedSavedStrip?.id === savedStrip.id;

                                                    return (
                                                        <button
                                                            key={savedStrip.id}
                                                            type="button"
                                                            onClick={() => setSelectedStrip(savedStrip.id)}
                                                            className={`flex h-[calc(36/412*100vw)] min-w-0 items-center justify-center rounded-full border border-[#30292C] px-[calc(8/412*100vw)] overflow-hidden ${isSelected
                                                                ? "bg-[#3D568F] shadow-[inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                                                                : "bg-transparent"
                                                                }`}
                                                        >
                                                            <LoopingText
                                                                text={getStripName(savedStrip, savedStripIndex)}
                                                                className={`font-quicksand text-[calc(14/412*100vw)] font-semibold leading-none tracking-wider ${isSelected ? "text-white" : "text-[#3D568F]"
                                                                    }`}
                                                            />
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>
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
                                </>
                            ) : (
                                <>
                                    {!isLoggedIn && (
                                        <div className="flex items-center justify-between w-[calc(360/412*100vw)] h-[calc(118/412*100vw)] rounded-[calc(8/412*100vw)] p-[calc(17/412*100vw)] bg-white border sm:border-[calc(1.5/412*100vw)] border-[#3D3538] shadow-[0px_0px_4px_0px_rgba(0,0,0,0.25)] mb-[calc(0/412*100vw)]">
                                            <Image
                                                src="/ui/snappy-logo.webp"
                                                alt="No Saved Strips"
                                                width={500}
                                                height={500}
                                                priority
                                                className="w-[calc(93/412*100vw)] h-auto object-contain"
                                            />
                                            <p className="font-quicksand text-[calc(14/412*100vw)] font-bold leading-[calc(16/412*100vw)] text-[#4F4448]">
                                                Already have<br />strip design in<br />your account?
                                            </p>
                                            <button
                                                type="button"
                                                onClick={() => setIsNotLoggedInModalOpen(true)}
                                            >
                                                <DefaultButton
                                                    width="w-[calc(107/412*100vw)]"
                                                    height="h-[calc(64/412*100vw)]"
                                                    bg="bg-[#3D568F]"
                                                    rounded="rounded-[calc(12/412*100vw)]"
                                                >
                                                    <p className="font-quicksand text-[calc(14/412*100vw)] font-bold leading-[calc(16/412*100vw)] text-[#FDFDF5]">
                                                        Log in
                                                    </p>
                                                </DefaultButton>
                                            </button>
                                        </div>
                                    )}
                                    <div className="flex flex-col h-[calc(223/412*100vw)] w-full items-center justify-start rounded-[calc(8/412*100vw)] bg-stone-50 p-[calc(18/412*100vw)] text-center outline sm:outline-[calc(1.5/412*100vw)] outline-stone-500 gap-[calc(12/412*100vw)]">
                                        <Image
                                            src="/ui/snappy-logo.webp"
                                            alt="No Saved Strips"
                                            width={500}
                                            height={500}
                                            priority
                                            className="w-[calc(93/412*100vw)] h-auto object-contain"
                                        />
                                        <p className="font-quicksand text-[calc(14/412*100vw)] font-bold leading-[calc(16/412*100vw)] text-[#4F4448]">
                                            Your uploaded strips will appear here.<br />No uploads yet?
                                        </p>
                                        <button
                                            type="button"
                                            onClick={() => setIsUploadWarningModalOpen(true)}
                                        >
                                            <DefaultButton
                                                width="w-[calc(136/412*100vw)]"
                                                height="h-[calc(35/412*100vw)]"
                                                className="mt-[calc(12/412*100vw)]"
                                            >
                                                <h3 className="font-quicksand text-white text-[calc(14/412*100vw)] font-semibold leading-8">
                                                    Upload Here
                                                </h3>
                                            </DefaultButton>
                                        </button>
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                </section>

                {/* Tablet Edit Uploaded Layout */}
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
                            {savedStripsStatus === "error" && savedStripsMessage && (
                                <p className="w-[calc(360/834*100vw)] text-center font-quicksand text-[calc(12/834*100vw)] font-bold leading-[calc(16/834*100vw)] text-[#B3261E]">
                                    {savedStripsMessage}
                                </p>
                            )}
                            {savedStripsStatus === "loading" || isAuthLoading ? (
                                <div className="flex h-[calc(223/834*100vw)] w-full items-center justify-center rounded-[calc(8/834*100vw)] bg-stone-50 p-[calc(18/834*100vw)] text-center outline outline-stone-500">
                                    <p className="font-quicksand text-[calc(14/834*100vw)] font-bold leading-[calc(16/834*100vw)] text-[#4F4448]">
                                        Loading your saved strips...
                                    </p>
                                </div>
                            ) : stripOptionsForMode.length > 0 ? (
                                <>
                                    <TabletPreview>
                                        {selectedSavedStrip && (
                                            <SavedUploadedStripPreview
                                                savedStrip={selectedSavedStrip}
                                                selectedMode={selectedBoothMode}
                                            />
                                        )}
                                    </TabletPreview>
                                    <div className="w-full flex flex-col gap-[calc(24/834*100vw)] items-center justify-center mt-[calc(-24/834*100vw)]">
                                        <div className="w-[calc(554/834*100vw)] flex flex-col items-start gap-[calc(12/834*100vw)]">
                                            <h3 className="font-quicksand text-[calc(14/834*100vw)] font-bold text-[#4F4448] translate-x-[calc(12/834*100vw)] leading-[calc(16/834*100vw)] tracking-wide">
                                                Strip Design
                                            </h3>
                                            <div className="grid w-full grid-cols-2 gap-[calc(8/834*100vw)] rounded-[calc(8/834*100vw)] bg-stone-50 p-[calc(18/834*100vw)] outline outline-stone-500">
                                                {stripOptionsForMode.map((savedStrip) => {
                                                    const savedStripIndex = savedStrips.findIndex((strip) => strip.id === savedStrip.id);
                                                    const isSelected = selectedSavedStrip?.id === savedStrip.id;

                                                    return (
                                                        <button
                                                            key={savedStrip.id}
                                                            type="button"
                                                            onClick={() => setSelectedStrip(savedStrip.id)}
                                                            className={`flex h-[calc(36/834*100vw)] min-w-0 items-center justify-center rounded-full border border-[#30292C] px-[calc(8/834*100vw)] overflow-hidden ${isSelected
                                                                ? "bg-[#3D568F] shadow-[inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                                                                : "bg-transparent"
                                                                }`}
                                                        >
                                                            <LoopingText
                                                                text={getStripName(savedStrip, savedStripIndex)}
                                                                className={`font-quicksand text-[calc(16/834*100vw)] font-semibold leading-none tracking-wider ${isSelected ? "text-white" : "text-[#3D568F]"
                                                                    }`}
                                                            />
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>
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
                                    </div>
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
                                </>
                            ) : (
                                <>
                                    {!isLoggedIn && (
                                        <div className="flex items-center justify-evenly w-[calc(554/834*100vw)] h-[calc(118/834*100vw)] rounded-[calc(8/834*100vw)] p-[calc(17/834*100vw)] bg-white border border-[#3D3538] shadow-[0px_0px_4px_0px_rgba(0,0,0,0.25)] mb-[calc(0/834*100vw)]">
                                            <Image
                                                src="/ui/snappy-logo.webp"
                                                alt="No Saved Strips"
                                                width={500}
                                                height={500}
                                                priority
                                                className="w-[calc(93/834*100vw)] h-auto object-contain"
                                            />
                                            <p className="font-quicksand text-[calc(14/834*100vw)] font-bold leading-[calc(16/834*100vw)] text-[#4F4448]">
                                                Already have<br />strip design in<br />your account?
                                            </p>
                                            <button
                                                type="button"
                                                onClick={() => setIsNotLoggedInModalOpen(true)}
                                            >
                                                <DefaultButton
                                                    width="w-[calc(107/834*100vw)]"
                                                    height="h-[calc(64/834*100vw)]"
                                                    bg="bg-[#3D568F]"
                                                    rounded="rounded-[calc(12/834*100vw)]"
                                                >
                                                    <p className="font-quicksand text-[calc(14/834*100vw)] font-bold leading-[calc(16/834*100vw)] text-[#FDFDF5]">
                                                        Log in
                                                    </p>
                                                </DefaultButton>
                                            </button>
                                        </div>
                                    )}
                                    <div className="flex flex-col h-[calc(223/834*100vw)] w-full items-center justify-start rounded-[calc(8/834*100vw)] bg-stone-50 p-[calc(18/834*100vw)] text-center outline outline-stone-500 gap-[calc(12/834*100vw)]">
                                        <Image
                                            src="/ui/snappy-logo.webp"
                                            alt="No Saved Strips"
                                            width={500}
                                            height={500}
                                            priority
                                            className="w-[calc(93/834*100vw)] h-auto object-contain"
                                        />
                                        <p className="font-quicksand text-[calc(14/834*100vw)] font-bold leading-[calc(16/834*100vw)] text-[#4F4448]">
                                            Your uploaded strips will appear here.<br />No uploads yet?
                                        </p>
                                        <button
                                            type="button"
                                            onClick={() => setIsUploadWarningModalOpen(true)}
                                        >
                                            <DefaultButton
                                                width="w-[calc(136/834*100vw)]"
                                                height="h-[calc(35/834*100vw)]"
                                                className="mt-[calc(12/834*100vw)]"
                                            >
                                                <h3 className="font-quicksand text-white text-[calc(14/834*100vw)] font-semibold leading-8">
                                                    Upload Here
                                                </h3>
                                            </DefaultButton>
                                        </button>
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                </section>

                {/* Desktop Edit Uploaded Layout */}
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
                            {savedStripsStatus === "error" && savedStripsMessage && (
                                <p className="w-[calc(575/1440*var(--dw))] text-center font-quicksand text-[calc(12/1440*var(--dw))] font-bold leading-[calc(16/1440*var(--dw))] text-[#B3261E]">
                                    {savedStripsMessage}
                                </p>
                            )}
                            {savedStripsStatus === "loading" || isAuthLoading ? (
                                <div className="flex h-[calc(575/1440*var(--dw))] w-full items-center justify-center rounded-[calc(8/1440*var(--dw))] bg-stone-50 p-[calc(18/1440*var(--dw))] text-center outline outline-stone-500">
                                    <p className="font-quicksand text-[calc(14/1440*var(--dw))] font-bold leading-[calc(16/1440*var(--dw))] text-[#4F4448]">
                                        Loading your saved strips...
                                    </p>
                                </div>
                            ) : stripOptionsForMode.length > 0 ? (
                                <>
                                    <div className="flex justify-start items-start mt-[calc(0/1440*var(--dw))] gap-[calc(12/1440*var(--dw))]">
                                        <DesktopEditPreview>
                                            {selectedSavedStrip && (
                                                <SavedUploadedStripPreview
                                                    savedStrip={selectedSavedStrip}
                                                    selectedMode={selectedBoothMode}
                                                />
                                            )}
                                        </DesktopEditPreview>
                                        <div className="h-[calc(830/1440*var(--dw))]" aria-hidden="true" />
                                        <div className="w-[calc(575/1440*var(--dw))] flex flex-col gap-[calc(24/1440*var(--dw))] items-center justify-center">
                                            <div className="w-full flex flex-col gap-[calc(24/1440*var(--dw))] items-center justify-center mt-[calc(-124/1440*var(--dw))]">
                                                <div className="w-[calc(575/1440*var(--dw))] flex flex-col items-start gap-[calc(12/1440*var(--dw))]">
                                                    <h3 className="font-quicksand text-[calc(18/1440*var(--dw))] font-bold text-[#4F4448] leading-[calc(16/1440*var(--dw))] tracking-wide">
                                                        Strip Design
                                                    </h3>
                                                    <div className="grid w-full grid-cols-2 gap-[calc(8/1440*var(--dw))] rounded-[calc(8/1440*var(--dw))] bg-stone-50 p-[calc(18/1440*var(--dw))] outline outline-stone-500">
                                                        {stripOptionsForMode.map((savedStrip) => {
                                                            const savedStripIndex = savedStrips.findIndex((strip) => strip.id === savedStrip.id);
                                                            const isSelected = selectedSavedStrip?.id === savedStrip.id;

                                                            return (
                                                                <button
                                                                    key={savedStrip.id}
                                                                    type="button"
                                                                    onClick={() => setSelectedStrip(savedStrip.id)}
                                                                    className={`flex h-[calc(36/1440*var(--dw))] min-w-0 items-center justify-center rounded-full border border-[#30292C] px-[calc(8/1440*var(--dw))] overflow-hidden ${isSelected
                                                                        ? "bg-[#3D568F] shadow-[inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                                                                        : "bg-transparent"
                                                                        }`}
                                                                >
                                                                    <LoopingText
                                                                        text={getStripName(savedStrip, savedStripIndex)}
                                                                        className={`font-quicksand text-[calc(16/1440*var(--dw))] font-semibold leading-none tracking-wider ${isSelected ? "text-white" : "text-[#3D568F]"
                                                                            }`}
                                                                    />
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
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
                                            </div>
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
                                </>
                            ) : (
                                <>
                                    {!isLoggedIn && (
                                        <div className="flex items-center justify-between w-[calc(575/1440*var(--dw))] h-[calc(142/1440*var(--dw))] rounded-[calc(8/1440*var(--dw))] p-[calc(16/1440*var(--dw))] bg-white border border-[#3D3538] shadow-[0px_0px_4px_0px_rgba(0,0,0,0.25)] mb-[calc(0/1440*var(--dw))]">
                                            <div className="flex gap-[calc(24/1440*var(--dw))] items-center justify-center">
                                                <Image
                                                    src="/ui/snappy-logo.webp"
                                                    alt="No Saved Strips"
                                                    width={500}
                                                    height={500}
                                                    priority
                                                    className="w-[calc(110/1440*var(--dw))] h-auto object-contain"
                                                />
                                                <p className="font-quicksand text-[calc(18/1440*var(--dw))] font-bold leading-[calc(16/1440*var(--dw))] text-[#4F4448]">
                                                    Already have strip<br />design in your account?
                                                </p>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => setIsNotLoggedInModalOpen(true)}
                                            >
                                                <DefaultButton
                                                    width="w-[calc(162/1440*var(--dw))]"
                                                    height="h-[calc(64/1440*var(--dw))]"
                                                    bg="bg-[#3D568F]"
                                                    rounded="rounded-[calc(12/1440*var(--dw))]"
                                                >
                                                    <p className="font-quicksand text-[calc(18/1440*var(--dw))] font-bold leading-[calc(16/1440*var(--dw))] text-[#FDFDF5]">
                                                        Log in
                                                    </p>
                                                </DefaultButton>
                                            </button>
                                        </div>
                                    )}
                                    <div className="flex flex-col h-[calc(305/1440*var(--dw))] w-full items-center justify-start rounded-[calc(8/1440*var(--dw))] bg-stone-50 text-center outline outline-stone-500 gap-[calc(12/1440*var(--dw))]">
                                        <Image
                                            src="/ui/snappy-logo.webp"
                                            alt="No Saved Strips"
                                            width={500}
                                            height={500}
                                            priority
                                            className="w-[calc(93/1440*var(--dw))] h-auto object-contain mt-[calc(48/1440*var(--dw))]"
                                        />
                                        <p className="font-quicksand text-[calc(18/1440*var(--dw))] font-bold leading-[calc(24/1440*var(--dw))] text-[#4F4448]">
                                            Your uploaded strips will appear here.<br />No uploads yet?
                                        </p>
                                        <button
                                            type="button"
                                            onClick={() => setIsUploadWarningModalOpen(true)}
                                        >
                                            <DefaultButton
                                                width="w-[calc(175/1440*var(--dw))]"
                                                height="h-[calc(45/1440*var(--dw))]"
                                                className="mt-[calc(12/1440*var(--dw))]"
                                            >
                                                <h3 className="font-quicksand text-white text-[calc(18/1440*var(--dw))] font-semibold leading-8">
                                                    Upload Here
                                                </h3>
                                            </DefaultButton>
                                        </button>
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                </section>
            </main>

            {isNotLoggedInModalOpen && !isLoggedIn && (
                <NotLoggedInModal
                    mobileOnly={false}
                    onClose={() => setIsNotLoggedInModalOpen(false)}
                    onBeforeAuthRedirect={() => saveEditUploadedAuthSnapshot({
                        numberOfShots,
                        selectedMode: selectedBoothMode,
                        photoSource,
                        selectedFilter,
                        originalPhotos,
                        filteredPhotos,
                        uploadedPhotoSlots: usePhotoboothSessionStore.getState().uploadedPhotoSlots,
                    })}
                    onAuthSuccess={() => setIsNotLoggedInModalOpen(false)}
                />
            )}
            {isUploadWarningModalOpen && (
                <SnappyConfirmationModal
                    title="Start New Upload?"
                    tone="warning"
                    message={(
                        <p>
                            If you continue, your current photobooth<br />session will be gone.
                        </p>
                    )}
                    cancelLabel="Cancel"
                    confirmLabel="Continue"
                    onCancel={() => setIsUploadWarningModalOpen(false)}
                    onConfirm={handleUploadHereContinue}
                />
            )}
        </div>
    );
}
