"use client";
import Image from "next/image";
import DefaultButton from "@/components/ui/default-button";
import { useEffect, useMemo, useRef, useState } from "react";
import ActionButton from "@/components/ui/action-button";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
    usePhotoboothSessionStore,
    type CustomStripConfig,
    type FinalStripConfig,
} from "@/stores/photobooth-session-store";
import MinimalistEditor from "@/components/ui/minimalistEditor";
import NotLoggedInModal from "@/components/ui/not-logged-in-modal";
import { useAuthUser } from "@/hooks/use-auth-user";
import { getResponseError, readJsonResponse } from "@/lib/http-client";
import { getNextStripName } from "@/lib/strip-name";
import {
    EDITING_ACCOUNT_CUSTOM_STRIP_STORAGE_KEY,
    EDITING_CUSTOM_STRIP_STORAGE_KEY,
} from "@/lib/custom-strip-upload-flow";

const GUEST_CUSTOM_STRIPS_STORAGE_KEY = "snapstrip:guest-custom-strips";
const ACCOUNT_SAVE_AUTH_SNAPSHOT_KEY = "snapstrip:account-save-auth-snapshot";
const ACCOUNT_SAVE_AUTH_SNAPSHOT_MAX_AGE_MS = 60 * 60 * 1000;
const MAX_GUEST_CUSTOM_STRIPS = 2;
const BASE_FRAME_WIDTH_VALUE = 5;
const FRAME_WIDTH_SCALE_STEP = 0.05;

const stripFrameByMode: Record<
    string,
    {
        width: number;
        height: number;
        frameWidth: number;
        previewWidth: number;
    }
> = {
    "IG story": {
        width: 1080,
        height: 1920,
        frameWidth: 924.44,
        previewWidth: 400,
    },
    "Standard 3": {
        width: 600,
        height: 1400,
        frameWidth: 518,
        previewWidth: 312,
    },
    "Standard 4": {
        width: 600,
        height: 1800,
        frameWidth: 518,
        previewWidth: 238,
    },
};

const loadImage = (src: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new window.Image();

        image.onload = () => resolve(image);
        image.onerror = reject;
        image.src = src;
    });

const compactStripImage = async (
    stripPhotoUrl: string | null,
    naturalWidth: number,
    naturalHeight: number,
) => {
    if (!stripPhotoUrl || naturalWidth <= 0 || naturalHeight <= 0) {
        return {
            stripPhotoUrl,
            stripNaturalWidth: naturalWidth,
            stripNaturalHeight: naturalHeight,
        };
    }

    const image = await loadImage(stripPhotoUrl);
    const maxDimension = 1600;
    const resizeScale = Math.min(1, maxDimension / Math.max(naturalWidth, naturalHeight));
    const canvas = document.createElement("canvas");
    const width = Math.max(1, Math.round(naturalWidth * resizeScale));
    const height = Math.max(1, Math.round(naturalHeight * resizeScale));
    const ctx = canvas.getContext("2d");

    if (!ctx) {
        return {
            stripPhotoUrl,
            stripNaturalWidth: naturalWidth,
            stripNaturalHeight: naturalHeight,
        };
    }

    canvas.width = width;
    canvas.height = height;
    ctx.drawImage(image, 0, 0, width, height);

    return {
        stripPhotoUrl: canvas.toDataURL("image/webp", 0.82),
        stripNaturalWidth: width,
        stripNaturalHeight: height,
    };
};

const compactSavedStripImage = async (savedCustomStrip: CustomStripConfig | null) => {
    if (!savedCustomStrip) return savedCustomStrip;

    if (savedCustomStrip.stripPhotoUrl?.startsWith("data:image/webp")) {
        return savedCustomStrip;
    }

    try {
        return {
            ...savedCustomStrip,
            ...(await compactStripImage(
                savedCustomStrip.stripPhotoUrl,
                savedCustomStrip.stripNaturalWidth,
                savedCustomStrip.stripNaturalHeight,
            )),
        };
    } catch {
        return savedCustomStrip;
    }
};

const fetchBlobFromUrl = async (url: string) => {
    const response = await fetch(url);

    if (!response.ok) {
        throw new Error("Could not read custom design image.");
    }

    return response.blob();
};

type AccountSaveAuthSnapshot = {
    version: 1;
    createdAt: number;
    selectedMode: string;
    finalStripConfig: FinalStripConfig;
};

const clearAccountSaveAuthSnapshot = () => {
    window.sessionStorage.removeItem(ACCOUNT_SAVE_AUTH_SNAPSHOT_KEY);
    window.localStorage.removeItem(ACCOUNT_SAVE_AUTH_SNAPSHOT_KEY);
};

const readAccountSaveAuthSnapshot = () => {
    const rawSnapshot =
        window.sessionStorage.getItem(ACCOUNT_SAVE_AUTH_SNAPSHOT_KEY)
        ?? window.localStorage.getItem(ACCOUNT_SAVE_AUTH_SNAPSHOT_KEY);

    if (!rawSnapshot) return null;

    const snapshot = JSON.parse(rawSnapshot) as Partial<AccountSaveAuthSnapshot>;
    const isFreshSnapshot = typeof snapshot.createdAt === "number"
        && Date.now() - snapshot.createdAt <= ACCOUNT_SAVE_AUTH_SNAPSHOT_MAX_AGE_MS;
    const canRestoreSnapshot = snapshot.version === 1
        && isFreshSnapshot
        && typeof snapshot.selectedMode === "string"
        && Boolean(snapshot.finalStripConfig?.customStrip);

    if (!canRestoreSnapshot || !snapshot.finalStripConfig || !snapshot.selectedMode) {
        clearAccountSaveAuthSnapshot();
        return null;
    }

    return {
        selectedMode: snapshot.selectedMode,
        finalStripConfig: snapshot.finalStripConfig,
    };
};

const saveAccountSaveAuthSnapshot = async (
    finalStripConfig: FinalStripConfig,
    selectedMode: string,
) => {
    if (!finalStripConfig.customStrip) return;

    const compactCustomStrip = await compactSavedStripImage(finalStripConfig.customStrip);

    if (compactCustomStrip?.stripPhotoUrl?.startsWith("blob:")) {
        throw new Error("Could not prepare this strip for login. Please try again.");
    }

    const snapshot: AccountSaveAuthSnapshot = {
        version: 1,
        createdAt: Date.now(),
        selectedMode,
        finalStripConfig: {
            ...finalStripConfig,
            customStrip: compactCustomStrip,
        },
    };
    const serializedSnapshot = JSON.stringify(snapshot);
    let didWriteSnapshot = false;
    let writeError: unknown = null;

    try {
        window.sessionStorage.setItem(ACCOUNT_SAVE_AUTH_SNAPSHOT_KEY, serializedSnapshot);
        didWriteSnapshot = true;
    } catch (error) {
        writeError = error;
    }

    try {
        window.localStorage.setItem(ACCOUNT_SAVE_AUTH_SNAPSHOT_KEY, serializedSnapshot);
        didWriteSnapshot = true;
    } catch (error) {
        writeError = error;
    }

    if (!didWriteSnapshot) {
        throw writeError instanceof Error
            ? writeError
            : new Error("Could not prepare this strip for login. Please try again.");
    }
};

const uploadCustomDesignAsset = async (customStrip: CustomStripConfig) => {
    if (customStrip.stripAssetId) return customStrip.stripAssetId;
    if (!customStrip.stripPhotoUrl) {
        throw new Error("Custom design image is missing.");
    }

    const blob = await fetchBlobFromUrl(customStrip.stripPhotoUrl);
    const mimeType = blob.type || "image/png";
    const uploadThroughServer = async (replaceAssetId?: string | null) => {
        const formData = new FormData();

        formData.append("mediaType", "custom_design");
        formData.append("mimeType", mimeType);
        formData.append("source", "custom_design");
        formData.append("file", blob, "custom-design");
        if (replaceAssetId) {
            formData.append("replaceAssetId", replaceAssetId);
        }

        const response = await fetch("/api/media/upload", {
            method: "POST",
            body: formData,
        });
        const payload = await readJsonResponse(response);

        if (!response.ok && replaceAssetId && response.status === 404) {
            return uploadThroughServer();
        }

        if (!response.ok) {
            throw new Error(getResponseError(payload, "Could not upload custom design."));
        }

        if (typeof payload.assetId !== "string") {
            throw new Error("Custom design upload response was incomplete.");
        }

        return payload.assetId;
    };
    const uploadUrlResponse = await fetch("/api/media/upload-url", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            mediaType: "custom_design",
            mimeType,
            sizeBytes: blob.size,
            source: "custom_design",
        }),
    });
    const uploadUrlPayload = await readJsonResponse(uploadUrlResponse);

    if (!uploadUrlResponse.ok) {
        try {
            return await uploadThroughServer();
        } catch (error) {
            throw new Error(
                error instanceof Error
                    ? error.message
                    : getResponseError(uploadUrlPayload, "Could not prepare custom design upload."),
            );
        }
    }

    if (typeof uploadUrlPayload.assetId !== "string" || typeof uploadUrlPayload.uploadUrl !== "string") {
        throw new Error("Custom design upload response was incomplete.");
    }

    try {
        const uploadResponse = await fetch(uploadUrlPayload.uploadUrl, {
            method: "PUT",
            headers: {
                "Content-Type": mimeType,
            },
            body: blob,
        });

        if (uploadResponse.ok) {
            return uploadUrlPayload.assetId;
        }
    } catch {
    }

    try {
        return uploadThroughServer(uploadUrlPayload.assetId);
    } catch (error) {
        throw new Error(error instanceof Error ? error.message : "Could not upload custom design.");
    }
};

export default function DesktopSave() {
    const router = useRouter();
    const finalStripConfig = usePhotoboothSessionStore((state) => state.finalStripConfig);
    const selectedMode = usePhotoboothSessionStore((state) => state.selectedMode);
    const setFinalStripConfig = usePhotoboothSessionStore((state) => state.setFinalStripConfig);
    const setSelectedMode = usePhotoboothSessionStore((state) => state.setSelectedMode);
    const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
    const [saveMessage, setSaveMessage] = useState("");
    const [shouldAutoSaveToAccount, setShouldAutoSaveToAccount] = useState(false);
    const [isRestoringAccountSnapshot, setIsRestoringAccountSnapshot] = useState(true);
    const [isTemporarySaveModalOpen, setIsTemporarySaveModalOpen] = useState(false);
    const [isNotLoggedInModalOpen, setIsNotLoggedInModalOpen] = useState(false);
    const [stripPreviewSize, setStripPreviewSize] = useState({ width: 0, height: 0 });
    const stripPreviewRef = useRef<HTMLDivElement>(null);
    const { user, isLoading: isAuthLoading, isAuthConfigured } = useAuthUser();
    const isLoggedIn = Boolean(user);
    const customStrip = finalStripConfig.customStrip;
    const selectedStripFrame = stripFrameByMode[selectedMode] ?? stripFrameByMode["IG story"];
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

    useEffect(() => {
        try {
            if (finalStripConfig.customStrip) {
                return;
            }

            const snapshot = readAccountSaveAuthSnapshot();
            if (!snapshot) return;

            Promise.resolve().then(() => {
                setSelectedMode(snapshot.selectedMode);
                setFinalStripConfig(snapshot.finalStripConfig);
                setSaveStatus("saving");
                setSaveMessage("Saving to your account...");
                setShouldAutoSaveToAccount(true);
            });
        } catch {
            clearAccountSaveAuthSnapshot();
        } finally {
            setIsRestoringAccountSnapshot(false);
        }
    }, [finalStripConfig.customStrip, setFinalStripConfig, setSelectedMode]);

    const handleSaveStripClick = () => {
        if (!finalStripConfig.customStrip) {
            setSaveStatus("error");
            setSaveMessage("Finalize a custom strip first.");
            return;
        }

        setIsTemporarySaveModalOpen(true);
    };

    const handleSaveToAccount = async () => {
        const customStrip = finalStripConfig.customStrip;

        if (!customStrip) {
            setSaveStatus("error");
            setSaveMessage("Finalize a custom strip first.");
            return;
        }

        setSaveStatus("saving");
        setSaveMessage("Saving this strip to your account...");

        try {
            const editingAccountStripId = window.sessionStorage.getItem(
                EDITING_ACCOUNT_CUSTOM_STRIP_STORAGE_KEY,
            );
            const customDesignAssetId = await uploadCustomDesignAsset(customStrip);
            const accountFinalStripConfig = {
                ...finalStripConfig,
                customStrip: {
                    ...customStrip,
                    stripPhotoUrl: null,
                    stripAssetId: customDesignAssetId,
                },
            };
            const response = await fetch(
                editingAccountStripId
                    ? `/api/collection/${editingAccountStripId}`
                    : "/api/collection/save",
                {
                    method: editingAccountStripId ? "PUT" : "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        name: "Strip1",
                        selectedMode,
                        editorMode: finalStripConfig.editorMode,
                        finalStripConfig: accountFinalStripConfig,
                        customDesignAssetId,
                    }),
                },
            );
            const payload = await readJsonResponse(response);

            if (!response.ok) {
                throw new Error(getResponseError(
                    payload,
                    editingAccountStripId
                        ? "Could not update account strip."
                        : "Could not save to account.",
                ));
            }

            setSaveStatus("saved");
            setSaveMessage(editingAccountStripId ? "Updated in your account." : "Saved to your account.");
            clearAccountSaveAuthSnapshot();
            window.sessionStorage.removeItem(EDITING_CUSTOM_STRIP_STORAGE_KEY);
            window.sessionStorage.removeItem(EDITING_ACCOUNT_CUSTOM_STRIP_STORAGE_KEY);
            const savedStripId = typeof payload.id === "string" ? payload.id : (editingAccountStripId || "");
            window.sessionStorage.setItem("LAST_SAVED_STRIP_ID", savedStripId);
            window.sessionStorage.setItem("LAST_SAVED_STRIP_NAME", "");
            router.push("/final");
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "Could not save to account.";
            const isCollectionFull = /collection is full/i.test(errorMessage);

            if (isCollectionFull) {
                void handleSaveStrip(true);
                return;
            }

            setSaveStatus("error");
            setSaveMessage(errorMessage);
        }
    };

    const handleSaveToAccountClick = async () => {
        if (!finalStripConfig.customStrip) {
            setSaveStatus("error");
            setSaveMessage("Finalize a custom strip first.");
            return;
        }

        if (!isAuthConfigured) {
            setSaveStatus("error");
            setSaveMessage("Account saving is not configured yet.");
            return;
        }

        if (isAuthLoading) {
            setSaveStatus("saving");
            setSaveMessage("Checking your account...");
            return;
        }

        if (!isLoggedIn) {
            setSaveStatus("saving");
            setSaveMessage("Preparing your strip for login...");

            try {
                await saveAccountSaveAuthSnapshot(finalStripConfig, selectedMode);
                setSaveStatus("idle");
                setSaveMessage("");
                setIsNotLoggedInModalOpen(true);
            } catch (error) {
                setSaveStatus("error");
                setSaveMessage(error instanceof Error ? error.message : "Could not prepare this strip for login.");
            }
            return;
        }

        void handleSaveToAccount();
    };

    const handleSaveStrip = async (isFallbackToCollection = false) => {
        const customStrip = finalStripConfig.customStrip;

        if (!customStrip) {
            setSaveStatus("error");
            setSaveMessage("Finalize a custom strip first.");
            return;
        }

        setIsTemporarySaveModalOpen(false);
        setSaveStatus("saving");
        setSaveMessage("Saving this strip for this browser session...");

        try {
            const compactCustomStrip = await compactSavedStripImage(customStrip);
            const currentSavedStrips = JSON.parse(
                window.sessionStorage.getItem(GUEST_CUSTOM_STRIPS_STORAGE_KEY) ?? "[]",
            );
            const savedStrips = Array.isArray(currentSavedStrips)
                ? await Promise.all(currentSavedStrips.map(async (strip) => {
                    const savedCustomStrip = strip?.finalStripConfig?.customStrip;

                    if (!savedCustomStrip) return strip;

                    return {
                        ...strip,
                        finalStripConfig: {
                            ...strip.finalStripConfig,
                            customStrip: await compactSavedStripImage(savedCustomStrip),
                        },
                    };
                }))
                : [];
            const editingStripId = window.sessionStorage.getItem(EDITING_CUSTOM_STRIP_STORAGE_KEY);
            const editedStrip = savedStrips.find((strip) => strip?.id === editingStripId);
            const nextStripName = editedStrip?.name?.trim()
                || getNextStripName(
                    savedStrips,
                    editingStripId,
                    (strip) => typeof strip?.id === "string" ? strip.id : null,
                );

            if (!editedStrip && savedStrips.length >= MAX_GUEST_CUSTOM_STRIPS) {
                setSaveStatus("error");
                setSaveMessage(`Guest users can save up to ${MAX_GUEST_CUSTOM_STRIPS} custom strips. Delete one from collection or use Save to Account.`);
                return;
            }

            const savedStrip = {
                id: `guest-custom-strip-${Date.now()}`,
                name: nextStripName,
                createdAt: Date.now(),
                selectedMode,
                finalStripConfig: {
                    ...finalStripConfig,
                    customStrip: compactCustomStrip,
                },
            };

            const nextSavedStrips = editedStrip
                ? savedStrips.map((strip) =>
                    strip?.id === editingStripId
                        ? {
                            ...strip,
                            selectedMode,
                            finalStripConfig: savedStrip.finalStripConfig,
                            updatedAt: Date.now(),
                        }
                        : strip
                )
                : [...savedStrips, savedStrip];

            window.sessionStorage.setItem(
                GUEST_CUSTOM_STRIPS_STORAGE_KEY,
                JSON.stringify(nextSavedStrips),
            );
            window.sessionStorage.removeItem(EDITING_CUSTOM_STRIP_STORAGE_KEY);

            if (isFallbackToCollection === true) {
                window.sessionStorage.setItem("snapstrip:collection-login-import-pending", "1");
                window.localStorage.setItem("snapstrip:collection-login-import-pending", "1");
                router.push("/collection");
                return;
            }

            setSaveStatus("saved");
            setSaveMessage(editedStrip ? "Updated for this browser session." : "Saved for this browser session.");
            window.sessionStorage.setItem("LAST_SAVED_STRIP_ID", savedStrip.id);
            window.sessionStorage.setItem("LAST_SAVED_STRIP_NAME", savedStrip.name);
            router.push("/final");
        } catch (error) {
            const isStorageQuotaError = error instanceof DOMException
                && (error.name === "QuotaExceededError" || error.name === "NS_ERROR_DOM_QUOTA_REACHED");

            setSaveStatus("error");
            setSaveMessage(
                isStorageQuotaError
                    ? "Storage is full for this browser session. Delete an older saved strip and try again."
                    : "We could not save this strip. Please try again.",
            );
        }
    };

    useEffect(() => {
        window.scrollTo(0, 0);
    });

    const handleSaveToAccountRef = useRef(handleSaveToAccount);
    useEffect(() => {
        handleSaveToAccountRef.current = handleSaveToAccount;
    }, [handleSaveToAccount]);

    useEffect(() => {
        if (shouldAutoSaveToAccount && finalStripConfig.customStrip && !isAuthLoading) {
            if (isLoggedIn) {
                // eslint-disable-next-line
                setShouldAutoSaveToAccount(false);
                const win = window as unknown as { __snapstrip_autosave_handled?: boolean };
                if (win.__snapstrip_autosave_handled) return;
                win.__snapstrip_autosave_handled = true;
                void handleSaveToAccountRef.current();
            } else {
                // eslint-disable-next-line
                setShouldAutoSaveToAccount(false);
                setSaveStatus("idle");
                setSaveMessage("Please log in to save to your account.");
            }
        }
    }, [shouldAutoSaveToAccount, finalStripConfig.customStrip, isAuthLoading, isLoggedIn]);

    return (
        <>
            <section className="w-full flex relative h-[calc(900/1440*var(--dw))] justify-center overflow-hidden">
                <div className="flex flex-col justify-start items-center mt-[calc(44/1440*var(--dw))] gap-[calc(24/1440*var(--dw))]">
                    <DefaultButton
                        width={"w-[calc(85/1440*var(--dw))]"}
                        height={"h-[calc(36/1440*var(--dw))]"}
                        className="absolute left-[calc(132/1440*var(--dw))]"
                    >
                        <Link href="/customize" className="flex gap-[calc(4/1440*var(--dw))] justify-center items-center">
                            <p className="text-[#FEF7FF] font-quicksand font-bold text-[calc(12/1440*var(--dw))] leading-[calc(16/1440*var(--dw))] tracking-tight">
                                â†
                            </p>
                            <p className="text-[#FEF7FF] font-quicksand font-bold text-[calc(18/1440*var(--dw))] leading-[calc(16/1440*var(--dw))] tracking-wide">
                                Back
                            </p>
                        </Link>
                    </DefaultButton>
                    <div className="flex justify-center items-center mt-[calc(92/1440*var(--dw))]">
                        <div className="flex w-[calc(554/1440*var(--dw))] flex-col items-start gap-[calc(12/1440*var(--dw))]">
                            {customStrip?.stripPhotoUrl && transformedStripPreview ? (
                                <div
                                    ref={stripPreviewRef}
                                    className="relative self-center overflow-hidden bg-transparent"
                                    style={{
                                        width: `calc(${selectedStripFrame.previewWidth}/1440*var(--dw))`,
                                        height: `calc(${selectedStripFrame.previewWidth * selectedStripFrame.height / selectedStripFrame.width}/1440*var(--dw))`,
                                    }}
                                >
                                    <img
                                        src={customStrip.stripPhotoUrl}
                                        alt="Final custom strip preview"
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
                                        borderColor={finalStripConfig.borderColor}
                                        borderThickness={finalStripConfig.borderThickness}
                                        slotShapes={savedSlotPreview.slotShapes}
                                        slotFramePositions={savedSlotPreview.slotFramePositions}
                                        slotFrameWidths={savedSlotPreview.slotFrameWidths}
                                        slotFrameRotations={savedSlotPreview.slotFrameRotations}
                                        previewWidth={selectedStripFrame.previewWidth}
                                        mdPreviewWidth={selectedStripFrame.previewWidth}
                                        lgPreviewWidth={selectedStripFrame.previewWidth}
                                        className="relative z-10"
                                    />
                                </div>
                            ) : (
                                <div className="flex min-h-[calc(300/1440*var(--dw))] w-full items-center justify-center rounded-[calc(12/1440*var(--dw))] bg-white/80 px-[calc(18/1440*var(--dw))] text-center outline outline-1 outline-[#8D8D8D]">
                                    <p className="font-quicksand text-[calc(14/1440*var(--dw))] font-bold leading-[calc(16/1440*var(--dw))] tracking-tight text-[#8D8D8D]">
                                        {isRestoringAccountSnapshot
                                            ? "Restoring your strip..."
                                            : "Finalize a custom strip first to preview it here."}
                                    </p>
                                </div>
                            )}
                        </div>
                        <div className="flex flex-col gap-[calc(28/1440*var(--dw))]">
                            <div className="flex flex-col justify-center items-center">
                                <Image
                                    src="/ui/perfect.webp"
                                    alt="Purr-fect"
                                    width={500}
                                    height={500}
                                    priority
                                    className="w-[calc(288/1440*var(--dw))] h-auto object-contain"
                                />
                                <h2 className="text-[#4F4448] font-quicksand font-bold text-[calc(24/1440*var(--dw))] leading-[calc(12/1440*var(--dw))] tracking-tight text-center">
                                    Ready to bring this strip to life?
                                </h2>
                                <Image
                                    src="/ui/snappy-with-camera.webp"
                                    alt="Snappy with camera"
                                    width={500}
                                    height={500}
                                    priority
                                    className="w-[calc(340/1440*var(--dw))] h-auto object-contain mt-[calc(40/1440*var(--dw))]"
                                />
                            </div>
                            {!isLoggedIn && (
                                <button
                                    type="button"
                                    onClick={handleSaveStripClick}
                                    disabled={saveStatus === "saving" || isRestoringAccountSnapshot}
                                    className="z-2 w-[calc(554/1440*var(--dw))] disabled:opacity-70"
                                >
                                    <ActionButton
                                        width="w-full"
                                        height="h-[calc(56/1440*var(--dw))]"
                                        color="bg-[#3D568F]"
                                        shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                                    >
                                        <h3 className="text-[calc(20/1440*var(--dw))] font-normal font-happy text-white [-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448] leading-8">
                                            {saveStatus === "saving" ? "Saving..." : "Save Temporarily"}
                                        </h3>
                                    </ActionButton>
                                </button>
                            )}
                            {saveMessage && (
                                <p
                                    className={`-mt-[calc(12/1440*var(--dw))] w-[calc(554/1440*var(--dw))] text-center font-quicksand text-[calc(12/1440*var(--dw))] font-bold leading-[calc(16/1440*var(--dw))] tracking-tight ${saveStatus === "error" ? "text-[#B3261E]" : "text-[#3D568F]"
                                        }`}
                                >
                                    {saveMessage}
                                </p>
                            )}
                            <button
                                type="button"
                                onClick={handleSaveToAccountClick}
                                disabled={saveStatus === "saving" || isRestoringAccountSnapshot}
                                className="z-2 w-[calc(554/1440*var(--dw))] -mt-[calc(12/1440*var(--dw))] disabled:opacity-70"
                            >
                                <ActionButton
                                    width="w-full"
                                    height="h-[calc(54/1440*var(--dw))]"
                                    color="bg-[#3D568F]"
                                    shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                                >
                                    <h3 className="text-[calc(20/1440*var(--dw))] font-normal font-happy text-white [-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448] leading-8">
                                        Save to Account
                                    </h3>
                                </ActionButton>
                            </button>
                        </div>
                    </div>
                </div>
            </section>
            {isTemporarySaveModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#3D3538]/45 px-[calc(26/1440*var(--dw))]">
                    <div className="w-[calc(554/1440*var(--dw))] h-auto flex flex-col items-center justify-center gap-[calc(12/1440*var(--dw))] p-[calc(24/1440*var(--dw))] bg-[#FDFDF5] border border-[#3D3538] rounded-[calc(8/1440*var(--dw))] shadow-[0px_0px_4px_0px_rgba(0,0,0,0.50)]">
                        <Image
                            src="/ui/snappy-logo.webp"
                            alt="Snappy Logo"
                            width={500}
                            height={100}
                            className="w-[calc(93/1440*var(--dw))]"
                        />
                        <div className="flex flex-col items-center justify-center gap-[calc(8/1440*var(--dw))]">
                            <h3 className="font-happy text-[calc(16/1440*var(--dw))] font-normal text-[#3D568F]">
                                Save Temporarily?
                            </h3>
                            <p className="font-quicksand text-[calc(14/1440*var(--dw))] font-semibold text-[#4F4448] text-center">
                                This strip will only be saved to this browser<br />and disappear once you close it.
                            </p>
                        </div>
                        <div className="w-[calc(296/1440*var(--dw))] h-[calc(35/1440*var(--dw))] flex justify-center items-center gap-[calc(8/1440*var(--dw))] mt-[calc(20/1440*var(--dw))]">
                            <button
                                type="button"
                                onClick={() => setIsTemporarySaveModalOpen(false)}
                                className="w-[calc(138/1440*var(--dw))] h-full">
                                <div className="w-full h-full bg-[#FDFDF5] rounded-full flex items-center justify-center border sm:border-[calc(1.5/1440*var(--dw))] border-[#30292C]">

                                    <p className="text-[calc(14/1440*var(--dw))] font-quicksand font-bold leading-[calc(16/1440*var(--dw))] tracking-tight text-[#334878]">
                                        Go back
                                    </p>
                                </div>
                            </button>
                            <button
                                type="button"
                                onClick={() => handleSaveStrip()}
                                disabled={saveStatus === "saving"}>
                                <DefaultButton
                                    width="w-[calc(150/1440*var(--dw))]"
                                    height="h-[calc(35/1440*var(--dw))]"
                                    bg="bg-[#3D568F]"
                                    outlineClassName="outline-none"
                                >
                                    <h4 className="font-quicksand text-[calc(14/1440*var(--dw))] font-semibold text-[#FDFDF5]">
                                        Save Temporarily
                                    </h4>
                                </DefaultButton>
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {isNotLoggedInModalOpen && (
                <NotLoggedInModal
                    onClose={() => setIsNotLoggedInModalOpen(false)}
                    onBeforeAuthRedirect={() => saveAccountSaveAuthSnapshot(finalStripConfig, selectedMode)}
                    onAuthSuccess={() => {
                        setSaveStatus("idle");
                        setSaveMessage("Logged in. Tap Save to Account again.");
                    }}
                    mobileOnly={false}
                />
            )}
        </>
    );
}
