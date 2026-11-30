"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type React from "react";
import { useRouter } from "next/navigation";
import { SquarePen, Trash2 } from "lucide-react";
import DefaultButton from "../ui/default-button";
import MinimalistEditor from "@/components/ui/minimalistEditor";
import PremadeStripPreview from "@/components/ui/premade-strip-preview";
import { usePhotoboothSessionStore, type FinalStripConfig } from "@/stores/photobooth-session-store";
import Image from "next/image";
import { useAuthUser } from "@/hooks/use-auth-user";
import { getResponseError, readJsonResponse } from "@/lib/http-client";
import { getStripSequenceNumber } from "@/lib/strip-name";
import { resolveOverlayStrip } from "@/lib/resolve-overlay-strip";
import { savePendingSavedStripUse } from "@/lib/saved-strip-use-flow";
import { setIntendedEditor, type IntendedEditor } from "@/lib/intended-editor";
import {
    EDITING_ACCOUNT_CUSTOM_STRIP_STORAGE_KEY,
    EDITING_CUSTOM_STRIP_STORAGE_KEY,
} from "@/lib/custom-strip-upload-flow";

const GUEST_CUSTOM_STRIPS_STORAGE_KEY = "snapstrip:guest-custom-strips";
const CUSTOMIZE_ORIGIN_STORAGE_KEY = "snapstrip:customize-origin";
const BASE_FRAME_WIDTH_VALUE = 5;
const FRAME_WIDTH_SCALE_STEP = 0.05;
const COLLECTION_GRID_COLUMN_GAP = "calc(14/412*100vw)";
const COLLECTION_GRID_ROW_GAP = "calc(22/412*100vw)";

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
        previewWidth: 142,
        mdPreviewWidth: 204,
        lgPreviewWidth: 180,
    },
    "Standard 3": {
        width: 600,
        height: 1400,
        frameWidth: 518,
        previewWidth: 117,
        mdPreviewWidth: 155,
        lgPreviewWidth: 143,
    },
    "Standard 4": {
        width: 600,
        height: 1800,
        frameWidth: 518,
        previewWidth: 95,
        mdPreviewWidth: 120,
        lgPreviewWidth: 112,
    },
};

export type GuestSavedStrip = {
    id: string;
    name?: string;
    createdAt: number | string;
    updatedAt?: string;
    selectedMode?: string;
    customDesignAssetId?: string | null;
    finalStripConfig: FinalStripConfig;
};

export const getGuestSavedStrips = () => {
    try {
        const savedStrips = JSON.parse(
            window.sessionStorage.getItem(GUEST_CUSTOM_STRIPS_STORAGE_KEY) ?? "[]",
        );

        return Array.isArray(savedStrips) ? savedStrips as GuestSavedStrip[] : [];
    } catch {
        return [];
    }
};

let accountSavedStripsRequest: Promise<GuestSavedStrip[]> | null = null;

export const getAccountSavedStrips = () => {
    if (accountSavedStripsRequest) return accountSavedStripsRequest;

    accountSavedStripsRequest = fetch("/api/collection", {
        headers: { "Cache-Control": "no-cache, no-store, must-revalidate" },
    })
        .then(async (response) => {
            const payload = await readJsonResponse(response);

            if (!response.ok) {
                throw new Error(getResponseError(payload, "Could not load your collection."));
            }

            return Array.isArray(payload.strips) ? payload.strips as GuestSavedStrip[] : [];
        })
        .finally(() => {
            accountSavedStripsRequest = null;
        });

    return accountSavedStripsRequest;
};

export function SavedStripPreview({
    savedStrip,
    previewWidthOverride,
    mdPreviewWidthOverride,
    lgPreviewWidthOverride,
}: {
    savedStrip: GuestSavedStrip;
    previewWidthOverride?: number;
    mdPreviewWidthOverride?: number;
    lgPreviewWidthOverride?: number;
}) {
    const customStrip = savedStrip.finalStripConfig.customStrip;
    const selectedMode = savedStrip.selectedMode ?? "IG story";
    const selectedStripFrame = stripFrameByMode[selectedMode] ?? stripFrameByMode["IG story"];
    const resolvedPreviewWidth = previewWidthOverride ?? selectedStripFrame.previewWidth;
    const resolvedMdPreviewWidth = mdPreviewWidthOverride ?? selectedStripFrame.mdPreviewWidth;
    const resolvedLgPreviewWidth = lgPreviewWidthOverride ?? selectedStripFrame.lgPreviewWidth;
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
            : resolvedPreviewWidth;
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
    }, [customStrip, resolvedPreviewWidth, selectedStripFrame.height, selectedStripFrame.width, stripPreviewSize]);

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
    }, [customStrip?.stripPhotoUrl, resolvedPreviewWidth, selectedMode]);

    const overlayStrip = useMemo(
        () => resolveOverlayStrip(savedStrip.finalStripConfig),
        [savedStrip.finalStripConfig],
    );

    if (overlayStrip && !customStrip) {
        return (
            <PremadeStripPreview
                strip={overlayStrip}
                photos={[]}
                previewWidth={resolvedPreviewWidth}
                mdPreviewWidth={resolvedMdPreviewWidth}
                lgPreviewWidth={resolvedLgPreviewWidth}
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
                previewWidth={resolvedPreviewWidth}
                mdPreviewWidth={resolvedMdPreviewWidth}
                lgPreviewWidth={resolvedLgPreviewWidth}
                stripMode={selectedMode}
                className="relative"
            />
        );
    }

    if (!customStrip?.stripPhotoUrl || !transformedStripPreview) {
        return (
            <p className="px-[calc(10/412*100vw)] text-center font-quicksand text-[calc(11/412*100vw)] font-bold leading-[calc(16/412*100vw)] text-[#8D8D8D]">
                Preview unavailable.
            </p>
        );
    }

    return (
        <div
            ref={stripPreviewRef}
            className="relative max-h-full max-w-full w-[var(--preview-mobile)] overflow-hidden bg-transparent md:w-[var(--preview-tablet)] lg:w-[var(--preview-desktop)]"
            style={
                {
                    "--preview-mobile": `calc(${resolvedPreviewWidth}/412*100vw)`,
                    "--preview-tablet": `calc(${resolvedMdPreviewWidth}/834*100vw)`,
                    "--preview-desktop": `calc(${resolvedLgPreviewWidth}/1440*var(--dw))`,
                    aspectRatio: `${selectedStripFrame.width} / ${selectedStripFrame.height}`,
                } as React.CSSProperties
            }
        >
            <img
                src={customStrip.stripPhotoUrl}
                alt="Saved custom strip preview"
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
                previewWidth={resolvedPreviewWidth}
                mdPreviewWidth={resolvedMdPreviewWidth}
                lgPreviewWidth={resolvedLgPreviewWidth}
                stripMode={selectedMode}
                slotCount={customStrip.slots.length}
                className="relative z-10"
            />
        </div>
    );
}

export default function CollectionContainer({
    refreshKey = 0,
    onCollectionChange,
}: {
    refreshKey?: number;
    onCollectionChange?: () => void;
}) {
    const router = useRouter();
    const setSelectedMode = usePhotoboothSessionStore((state) => state.setSelectedMode);
    const setNumberOfShots = usePhotoboothSessionStore((state) => state.setNumberOfShots);
    const setFinalStripConfig = usePhotoboothSessionStore((state) => state.setFinalStripConfig);
    const setCreateDesignPhotoUrl = usePhotoboothSessionStore((state) => state.setCreateDesignPhotoUrl);
    const setCreateDesignTransform = usePhotoboothSessionStore((state) => state.setCreateDesignTransform);
    const { user, isLoading: isAuthLoading } = useAuthUser();
    const isLoggedIn = Boolean(user);
    const [savedStrips, setSavedStrips] = useState<GuestSavedStrip[]>([]);
    const [collectionStatus, setCollectionStatus] = useState<"idle" | "loading" | "error">("idle");
    const [collectionMessage, setCollectionMessage] = useState("");
    const [editingStripId, setEditingStripId] = useState<string | null>(null);
    const [editingStripName, setEditingStripName] = useState("");
    const [isTemporarySaveModalOpen, setIsTemporarySaveModalOpen] = useState(false);
    const [stripToDeleteId, setStripToDeleteId] = useState<string | null>(null);

    useEffect(() => {
        if (isAuthLoading) return;

        let cancelled = false;

        if (!isLoggedIn) {
            Promise.resolve().then(() => {
                if (cancelled) return;

                setSavedStrips(getGuestSavedStrips());
                setCollectionStatus("idle");
                setCollectionMessage("");
            });

            return () => {
                cancelled = true;
            };
        }

        Promise.resolve().then(() => {
            if (cancelled) return;

            setCollectionStatus("loading");
        });
        getAccountSavedStrips()
            .then((strips) => {
                if (cancelled) return;
                setSavedStrips(strips);
                setCollectionStatus("idle");
                setCollectionMessage("");
            })
            .catch((error) => {
                if (cancelled) return;
                setCollectionStatus("error");
                setCollectionMessage(error instanceof Error ? error.message : "Could not load your collection.");
            });

        return () => {
            cancelled = true;
        };
    }, [isAuthLoading, isLoggedIn, refreshKey]);

    const persistSavedStrips = (nextSavedStrips: GuestSavedStrip[]) => {
        setSavedStrips(nextSavedStrips);

        if (!isLoggedIn) {
            window.sessionStorage.setItem(
                GUEST_CUSTOM_STRIPS_STORAGE_KEY,
                JSON.stringify(nextSavedStrips),
            );
        }
    };

    const getStripName = (savedStrip: GuestSavedStrip, index: number) => {
        const explicitName = savedStrip.name?.trim();

        if (explicitName) {
            return explicitName;
        }

        const parsedNumber = getStripSequenceNumber(savedStrip.name);

        return parsedNumber ? `Strip${parsedNumber}` : `Strip${index + 1}`;
    };

    const handleStartNameEdit = (savedStrip: GuestSavedStrip, index: number) => {
        setEditingStripId(savedStrip.id);
        setEditingStripName(getStripName(savedStrip, index));
    };

    const handleCommitNameEdit = async (stripId: string) => {
        const previousSavedStrips = savedStrips;
        const nextName = editingStripName.trim();
        const targetIndex = savedStrips.findIndex((strip) => strip.id === stripId);
        const targetStrip = targetIndex >= 0 ? savedStrips[targetIndex] : null;
        const resolvedName = nextName || (targetStrip ? getStripName(targetStrip, targetIndex) : "Untitled Strip");
        const nextSavedStrips = savedStrips.map((strip) =>
            strip.id === stripId
                ? { ...strip, name: resolvedName }
                : strip
        );

        persistSavedStrips(nextSavedStrips);
        setEditingStripId(null);
        setEditingStripName("");

        if (isLoggedIn) {
            try {
                const response = await fetch(`/api/collection/${stripId}`, {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        name: resolvedName,
                    }),
                });
                const payload = await readJsonResponse(response);

                if (!response.ok) {
                    throw new Error(getResponseError(payload, "Could not rename strip."));
                }
            } catch (error) {
                setSavedStrips(previousSavedStrips);
                setCollectionStatus("error");
                setCollectionMessage(error instanceof Error ? error.message : "Could not rename strip.");
            }
        }
    };

    const handleDeleteStrip = async (stripId: string) => {
        const previousSavedStrips = savedStrips;
        const nextSavedStrips = savedStrips.filter((strip) => strip.id !== stripId);

        persistSavedStrips(nextSavedStrips);

        setIsTemporarySaveModalOpen(false);

        if (isLoggedIn) {
            try {
                const response = await fetch(`/api/collection/${stripId}`, {
                    method: "DELETE",
                });
                const payload = await readJsonResponse(response);

                if (!response.ok) {
                    throw new Error(getResponseError(payload, "Could not delete strip."));
                }

                onCollectionChange?.();
            } catch (error) {
                setSavedStrips(previousSavedStrips);
                setCollectionStatus("error");
                setCollectionMessage(error instanceof Error ? error.message : "Could not delete strip.");
            }
        }
    };

    useEffect(() => {
        if (!isTemporarySaveModalOpen) return;

        const previousHtmlOverflow = document.documentElement.style.overflow;
        const previousBodyOverflow = document.body.style.overflow;

        document.documentElement.style.overflow = "hidden";
        document.body.style.overflow = "hidden";

        return () => {
            document.documentElement.style.overflow = previousHtmlOverflow;
            document.body.style.overflow = previousBodyOverflow;
        };
    }, [isTemporarySaveModalOpen]);

    const handleDeleteClick = (stripId: string) => {
        setStripToDeleteId(stripId);
        setIsTemporarySaveModalOpen(true);
    };

    const handleEditStrip = (savedStrip: GuestSavedStrip) => {
        const customStrip = savedStrip.finalStripConfig.customStrip;

        if (!customStrip) return;

        setSelectedMode(savedStrip.selectedMode ?? "IG story");
        setNumberOfShots(customStrip.slots.length);
        setFinalStripConfig(savedStrip.finalStripConfig);
        setCreateDesignPhotoUrl(customStrip.stripPhotoUrl);
        setCreateDesignTransform(customStrip.stripTransform);
        window.sessionStorage.setItem(EDITING_CUSTOM_STRIP_STORAGE_KEY, savedStrip.id);
        if (isLoggedIn) {
            window.sessionStorage.setItem(EDITING_ACCOUNT_CUSTOM_STRIP_STORAGE_KEY, savedStrip.id);
        } else {
            window.sessionStorage.removeItem(EDITING_ACCOUNT_CUSTOM_STRIP_STORAGE_KEY);
        }
        window.sessionStorage.setItem(CUSTOMIZE_ORIGIN_STORAGE_KEY, "collection");
        router.push("/customize");
    };

    const handleUseStrip = (savedStrip: GuestSavedStrip, index: number) => {
        savePendingSavedStripUse(savedStrip, getStripName(savedStrip, index));
        const editorMode = savedStrip.finalStripConfig.editorMode;
        const targetEditor: IntendedEditor = editorMode === "minimalist"
            || editorMode === "premade"
            || editorMode === "collab"
            ? editorMode
            : "uploaded";
        setIntendedEditor(targetEditor);
        router.push("/use");
    };

    if (collectionStatus === "loading" || isAuthLoading) {
        return (
            <div className="flex w-[calc(360/412*100vw)] md:w-[calc(667/834*100vw)] lg:w-[calc(1142/1440*var(--dw))] items-center justify-center rounded-[calc(12/412*100vw)] md:rounded-[calc(12/834*100vw)] lg:rounded-[calc(12/1440*var(--dw))] bg-white/80 px-[calc(18/412*100vw)] md:px-[calc(18/834*100vw)] lg:px-[calc(18/1440*var(--dw))] py-[calc(28/412*100vw)] md:py-[calc(28/834*100vw)] lg:py-[calc(28/1440*var(--dw))] text-center outline outline-1 outline-[#8D8D8D]">
                <p className="font-quicksand text-[calc(13/412*100vw)] md:text-[calc(16/834*100vw)] lg:text-[calc(18/1440*var(--dw))] font-bold leading-[calc(20/412*100vw)] md:leading-[calc(20/834*100vw)] lg:leading-[calc(20/1440*var(--dw))] tracking-tight text-[#8D8D8D]">
                    Loading saved strips...
                </p>
            </div>
        );
    }

    if (savedStrips.length === 0) {
        return (
            <div className="flex w-[calc(360/412*100vw)] md:w-[calc(667/834*100vw)] lg:w-[calc(1142/1440*var(--dw))] items-center justify-center rounded-[calc(12/412*100vw)] md:rounded-[calc(12/834*100vw)] lg:rounded-[calc(12/1440*var(--dw))] bg-white/80 px-[calc(18/412*100vw)] md:px-[calc(18/834*100vw)] lg:px-[calc(18/1440*var(--dw))] py-[calc(28/412*100vw)] md:py-[calc(28/834*100vw)] lg:py-[calc(28/1440*var(--dw))] text-center outline outline-1 outline-[#8D8D8D]">
                <p className="font-quicksand text-[calc(13/412*100vw)] md:text-[calc(16/834*100vw)] lg:text-[calc(18/1440*var(--dw))] font-bold leading-[calc(20/412*100vw)] md:leading-[calc(20/834*100vw)] lg:leading-[calc(20/1440*var(--dw))] tracking-tight text-[#8D8D8D]">
                    {isLoggedIn
                        ? "Saved account strips will appear here after you save one."
                        : "Saved strips will appear here after you save one for this browser session."}
                </p>
            </div>
        );
    }

    return (
        <>
            {collectionStatus === "error" && collectionMessage && (
                <p className="w-[calc(360/412*100vw)] text-center font-quicksand text-[calc(12/412*100vw)] font-bold leading-[calc(16/412*100vw)] text-[#B3261E]">
                    {collectionMessage}
                </p>
            )}
            <div
                className="grid lg:flex lg:flex-wrap lg:justify-center w-[calc(360/412*100vw)] md:w-[calc(675/834*100vw)] lg:w-[calc(1138/1440*var(--dw))] grid-cols-2"
                style={{
                    columnGap: COLLECTION_GRID_COLUMN_GAP,
                    rowGap: COLLECTION_GRID_ROW_GAP,
                }}
            >
                {savedStrips.map((savedStrip, index) => (
                    <div
                        key={savedStrip.id}
                        className="flex flex-col justify-start items-center gap-[calc(10/412*100vw)] md:gap-[calc(10/834*100vw)] lg:gap-[calc(10/1044*100vw)]"
                    >
                        <div className="flex w-[calc(173/412*100vw)] md:w-[calc(320/834*100vw)] lg:w-[calc(250/1440*var(--dw))] h-[calc(25/412*100vw)] md:h-[calc(30/834*100vw)] lg:h-[calc(29/1440*var(--dw))] justify-between items-center">
                            <div className="flex h-full w-[calc(147/412*100vw)] md:w-[calc(280/834*100vw)] lg:w-[calc(210/1440*var(--dw))] items-center truncate bg-white px-[calc(8/412*100vw)] md:px-[calc(8/834*100vw)] lg:px-[calc(8/1440*var(--dw))] rounded-[calc(4/412*100vw)] md:rounded-[calc(4/834*100vw)] lg:rounded-[calc(4/1440*var(--dw))] border sm:border-[calc(1.5/412*100vw)] md:border lg:border border-[#3D3538] self-start">
                                {editingStripId === savedStrip.id ? (
                                    <input
                                        value={editingStripName}
                                        onChange={(event) => setEditingStripName(event.target.value)}
                                        onBlur={() => handleCommitNameEdit(savedStrip.id)}
                                        onKeyDown={(event) => {
                                            if (event.key === "Enter") {
                                                event.currentTarget.blur();
                                            }
                                            if (event.key === "Escape") {
                                                setEditingStripId(null);
                                                setEditingStripName("");
                                            }
                                        }}
                                        autoFocus
                                        className="w-full truncate bg-transparent p-0 font-quicksand text-[calc(10/412*100vw)] md:text-[calc(16/834*100vw)] lg:text-[calc(16/1440*var(--dw))] font-bold leading-[calc(16/412*100vw)] text-[#4F4448] outline-none"
                                    />
                                ) : (
                                    <p className="truncate font-quicksand text-[calc(10/412*100vw)] md:text-[calc(16/834*100vw)] lg:text-[calc(16/1440*var(--dw))] font-bold leading-[calc(16/412*100vw)] text-[#4F4448]">
                                        {getStripName(savedStrip, index)}
                                    </p>
                                )}
                            </div>
                            <button
                                type="button"
                                onClick={() => handleStartNameEdit(savedStrip, index)}
                            >
                                <SquarePen className="w-[calc(20/412*100vw)] md:w-[calc(28/834*100vw)] lg:w-[calc(32/1440*var(--dw))] h-auto" />
                            </button>
                        </div>
                        <div className="flex w-[calc(173/412*100vw)] md:w-[calc(320/834*100vw)] lg:w-[calc(250/1440*var(--dw))] h-[calc(307/412*100vw)] md:h-[calc(410/834*100vw)] lg:h-[calc(375/1440*var(--dw))] items-center justify-center overflow-hidden bg-white rounded-[calc(4/412*100vw)] md:rounded-[calc(4/834*100vw)] lg:rounded-[calc(4/1440*var(--dw))] border sm:border-[calc(1.5/412*100vw)] md:border border-[#3D3538]">
                            <SavedStripPreview savedStrip={savedStrip} />
                        </div>
                        <div className="flex w-[calc(173/412*100vw)] md:w-[calc(320/834*100vw)] lg:w-[calc(250/1440*var(--dw))] h-[calc(25/412*100vw)] md:h-[calc(25/834*100vw)] lg:h-[calc(40/1440*var(--dw))] justify-between items-center">
                            <button
                                type="button"
                                onClick={() => handleUseStrip(savedStrip, index)}
                            >
                                <DefaultButton
                                    width="w-[calc(83/412*100vw)] md:w-[calc(215/834*100vw)] lg:w-[calc(132/1440*var(--dw))]"
                                    height="h-[calc(26/412*100vw)] md:h-[calc(33/834*100vw)] lg:h-[calc(40/1440*var(--dw))]"
                                    rounded="rounded-full"
                                    outlineClassName="outline-[calc(1.5/1440*var(--dw))]"
                                >
                                    <h3 className="text-[calc(14/412*100vw)] md:text-[calc(16/834*100vw)] lg:text-[calc(20/1440*var(--dw))] font-semibold font-quicksand text-white leading-8 tracking-wide">
                                        Use
                                    </h3>
                                </DefaultButton>
                            </button>
                            <button
                                type="button"
                                onClick={() => handleEditStrip(savedStrip)}
                            >
                                <DefaultButton
                                    width="w-[calc(41/412*100vw)] md:w-[calc(41/834*100vw)] lg:w-[calc(50/1440*var(--dw))]"
                                    height="h-[calc(26/412*100vw)] md:h-[calc(33/834*100vw)] lg:h-[calc(40/1440*var(--dw))]"
                                    rounded="rounded-[calc(4/412*100vw)] md:rounded-[calc(4/834*100vw)]"
                                    outlineClassName="outline-[calc(1.5/1440*var(--dw))]"
                                >
                                    <SquarePen className="w-[calc(16/412*100vw)] md:w-[calc(16/834*100vw)] lg:w-[calc(20/1440*var(--dw))] h-auto" />
                                </DefaultButton>
                            </button>
                            <button
                                type="button"
                                onClick={() => handleDeleteClick(savedStrip.id)}
                            >
                                <DefaultButton
                                    width="w-[calc(41/412*100vw)] md:w-[calc(41/834*100vw)] lg:w-[calc(50/1440*var(--dw))]"
                                    height="h-[calc(26/412*100vw)] md:h-[calc(33/834*100vw)] lg:h-[calc(40/1440*var(--dw))]"
                                    rounded="rounded-[calc(4/412*100vw)] md:rounded-[calc(4/834*100vw)]"
                                    bg="bg-[#8F493D]"
                                    outlineClassName="outline-[calc(1.5/1440*var(--dw))]"
                                >
                                    <Trash2 className="w-[calc(16/412*100vw)] md:w-[calc(16/834*100vw)] lg:w-[calc(22/1440*var(--dw))] h-auto" />
                                </DefaultButton>
                            </button>
                        </div>
                    </div>
                ))}
            </div>
            {isTemporarySaveModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#3D3538]/45 px-[calc(26/412*100vw)] md:px-[calc(26/834*100vw)] lg:px-[calc(26/1440*var(--dw))]">
                    <div className="flex flex-col w-[calc(360/412*100vw)] md:w-[calc(600/834*100vw)] lg:w-[calc(600/1440*var(--dw))] h-auto rounded-[calc(8/412*100vw)] md:rounded-[calc(8/834*100vw)] lg:rounded-[calc(8/1440*var(--dw))] bg-[#FDFDF5] p-[calc(24/412*100vw)] md:p-[calc(32/834*100vw)] lg:p-[calc(32/1440*var(--dw))] border sm:border-[calc(1.5/412*100vw)] md:border lg:border border-[#3D3538] shadow-[0px_0px_4px_0px_rgba(0,0,0,0.50)] sm:shadow-[0px_0px_8px_0px_rgba(0,0,0,0.50)] md:shadow-[0px_0px_4px_0px_rgba(0,0,0,0.50)]">
                        <div className="flex flex-col items-center gap-[calc(12/412*100vw)] md:gap-[calc(12/834*100vw)] lg:gap-[calc(12/1440*var(--dw))] text-center">
                            <Image
                                src="/ui/snappy-sad.webp"
                                alt="Delete"
                                width={500}
                                height={40}
                                className="w-[calc(93/412*100vw)] md:w-[calc(126/834*100vw)] lg:w-[calc(126/1440*var(--dw))]"
                            />
                            <div className="flex flex-col items-center gap-[calc(0/412*100vw)] md:gap-[calc(0/834*100vw)] lg:gap-[calc(0/1440*var(--dw))] text-center">
                                <h2 className="font-happy text-[calc(16/412*100vw)] md:text-[calc(24/834*100vw)] lg:text-[calc(30/1440*var(--dw))] font-normal self-stretch text-[#8F493D]">
                                    Delete this strip?
                                </h2>
                                <p className="font-quicksand text-[calc(14/412*100vw)] md:text-[calc(18/834*100vw)] lg:text-[calc(24/1440*var(--dw))] font-semibold text-[#3D3538]">
                                    This action can&apos;t be undone. Chosen strip will be permanently removed.
                                </p>
                            </div>
                            <div className="flex justify-center w-[calc(296/412*100vw)] md:w-[calc(296/834*100vw)] lg:w-[calc(296/1440*var(--dw))] h-[calc(35/412*100vw)] md:h-[calc(59/834*100vw)] lg:h-[calc(60/1440*var(--dw))] gap-[calc(12/412*100vw)] md:gap-[calc(12/834*100vw)] lg:gap-[calc(12/1440*var(--dw))] md:mt-[calc(20/834*100vw)] lg:mt-[calc(20/1440*var(--dw))]">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setIsTemporarySaveModalOpen(false);
                                        setStripToDeleteId(null);
                                    }}
                                    className=""
                                >
                                    <div className="w-[calc(144/412*100vw)] md:w-[calc(257/834*100vw)] lg:w-[calc(263/1440*var(--dw))] h-full bg-[#FDFDF5] rounded-full flex items-center justify-center border sm:border-[calc(1.5/412*100vw)] md:border lg:border border-[#30292C]">

                                        <p className="text-[calc(14/412*100vw)] md:text-[calc(24/834*100vw)] lg:text-[calc(24/1440*var(--dw))] font-quicksand font-bold leading-[calc(16/412*100vw)] md:leading-[calc(16/834*100vw)] lg:leading-[calc(16/1440*var(--dw))] tracking-tight text-[#334878]">
                                            Cancel
                                        </p>
                                    </div>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (stripToDeleteId) {
                                            void handleDeleteStrip(stripToDeleteId);
                                            setStripToDeleteId(null);
                                        }
                                    }}
                                >
                                    <DefaultButton
                                        width="w-[calc(144/412*100vw)] md:w-[calc(257/834*100vw)] lg:w-[calc(263/1440*var(--dw))]"
                                        height="h-full"
                                        bg="bg-[#8F493D]"
                                        outlineClassName="outline-none"
                                    >
                                        <p className="text-[calc(14/412*100vw)] md:text-[calc(24/834*100vw)] lg:text-[calc(24/1440*var(--dw))] font-quicksand font-bold leading-[calc(16/412*100vw)] md:leading-[calc(16/834*100vw)] lg:leading-[calc(16/1440*var(--dw))] tracking-tight text-white">
                                            Delete
                                        </p>
                                    </DefaultButton>
                                </button>

                            </div>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
