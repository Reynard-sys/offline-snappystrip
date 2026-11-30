"use client";

import { useEffect, useRef, useState } from "react";
import {
    getGuestSavedStrips,
    type GuestSavedStrip,
} from "@/components/ui/collection-container";
import { useAuthUser } from "@/hooks/use-auth-user";
import { getResponseError, readJsonResponse } from "@/lib/http-client";
import { usePhotoboothSessionStore, type CustomStripConfig } from "@/stores/photobooth-session-store";

export const GUEST_CUSTOM_STRIPS_STORAGE_KEY = "snapstrip:guest-custom-strips";
export const COLLECTION_LOGIN_IMPORT_PENDING_KEY = "snapstrip:collection-login-import-pending";
export const MAX_ACCOUNT_CUSTOM_STRIPS = 4;
const AUTH_READY_RETRY_COUNT = 8;
const AUTH_READY_RETRY_DELAY_MS = 350;

export const readCollectionImportPending = () =>
    window.sessionStorage.getItem(COLLECTION_LOGIN_IMPORT_PENDING_KEY) === "1"
    || window.localStorage.getItem(COLLECTION_LOGIN_IMPORT_PENDING_KEY) === "1";

export const setCollectionImportPending = () => {
    window.sessionStorage.setItem(COLLECTION_LOGIN_IMPORT_PENDING_KEY, "1");
    window.localStorage.setItem(COLLECTION_LOGIN_IMPORT_PENDING_KEY, "1");
};

export const clearCollectionImportPending = () => {
    window.sessionStorage.removeItem(COLLECTION_LOGIN_IMPORT_PENDING_KEY);
    window.localStorage.removeItem(COLLECTION_LOGIN_IMPORT_PENDING_KEY);
};

const fetchBlobFromUrl = async (url: string) => {
    const response = await fetch(url);

    if (!response.ok) {
        throw new Error("Could not read custom design image.");
    }

    return response.blob();
};

const waitForDelay = (delayMs: number) =>
    new Promise((resolve) => window.setTimeout(resolve, delayMs));

const isAuthSyncStatus = (status: number) => status === 401 || status === 403;

const fetchWithAuthRetry = async (
    input: RequestInfo | URL,
    init?: RequestInit,
) => {
    let lastResponse: Response | null = null;

    for (let attempt = 0; attempt < AUTH_READY_RETRY_COUNT; attempt += 1) {
        const response = await fetch(input, init);

        if (!isAuthSyncStatus(response.status)) {
            return response;
        }

        lastResponse = response;

        if (attempt < AUTH_READY_RETRY_COUNT - 1) {
            await waitForDelay(AUTH_READY_RETRY_DELAY_MS);
        }
    }

    return lastResponse ?? fetch(input, init);
};

const uploadCustomDesignAsset = async (customStrip: CustomStripConfig) => {
    if (customStrip.stripAssetId) return customStrip.stripAssetId;
    if (!customStrip.stripPhotoUrl) {
        throw new Error("Custom design image is missing.");
    }

    const blob = await fetchBlobFromUrl(customStrip.stripPhotoUrl);
    const mimeType = blob.type || "image/png";
    const formData = new FormData();

    formData.append("mediaType", "custom_design");
    formData.append("mimeType", mimeType);
    formData.append("source", "custom_design");
    formData.append("file", blob, "custom-design");

    const response = await fetchWithAuthRetry("/api/media/upload", {
        method: "POST",
        body: formData,
    });
    const payload = await readJsonResponse(response);

    if (!response.ok) {
        throw new Error(getResponseError(payload, "Could not upload custom design."));
    }

    if (typeof payload.assetId !== "string") {
        throw new Error("Custom design upload response was incomplete.");
    }

    return payload.assetId;
};

export type ImportStatus = "idle" | "importing" | "success" | "error" | "waiting";

export function useCollection() {
    const [isNotLoggedInModalOpen, setIsNotLoggedInModalOpen] = useState(false);
    const [importStatus, setImportStatus] = useState<ImportStatus>("idle");
    const [importMessage, setImportMessage] = useState("");
    const [pendingGuestStripCount, setPendingGuestStripCount] = useState(0);
    const [collectionRefreshKey, setCollectionRefreshKey] = useState(0);
    const hasStartedImportRef = useRef(false);
    const { user, isLoading: isAuthLoading } = useAuthUser();
    const isLoggedIn = Boolean(user);
    const {
        clearCapturedPhotos,
        setRetakePhotoIndex,
    } = usePhotoboothSessionStore();

    const handleCollectionChange = () => {
        if (importStatus !== "importing") {
            hasStartedImportRef.current = false;
        }
        setCollectionRefreshKey((currentValue) => currentValue + 1);
    };

    const handleDiscardGuestStrips = () => {
        window.sessionStorage.setItem(GUEST_CUSTOM_STRIPS_STORAGE_KEY, "[]");
        clearCollectionImportPending();
        hasStartedImportRef.current = false;
        setPendingGuestStripCount(0);
        setImportStatus("idle");
        setImportMessage("");
    };

    useEffect(() => {
        if (isAuthLoading || !isLoggedIn) return;

        Promise.resolve().then(() => {
            setPendingGuestStripCount(getGuestSavedStrips().length);
        });
    }, [collectionRefreshKey, isAuthLoading, isLoggedIn]);

    useEffect(() => {
        const shouldImport = !isAuthLoading && isLoggedIn && readCollectionImportPending();

        if (!shouldImport) {
            hasStartedImportRef.current = false;
            return;
        }

        if (hasStartedImportRef.current) return;

        hasStartedImportRef.current = true;

        let cancelled = false;

        const importGuestStrips = async () => {
            setImportStatus("importing");
            setImportMessage("Importing your strip/s...");

            try {
                const guestSavedStrips = getGuestSavedStrips();
                setPendingGuestStripCount(guestSavedStrips.length);

                if (guestSavedStrips.length === 0) {
                    clearCollectionImportPending();
                    if (cancelled) return;
                    setImportStatus("idle");
                    setImportMessage("");
                    return;
                }

                const collectionResponse = await fetchWithAuthRetry("/api/collection", {
                    headers: { "Cache-Control": "no-cache, no-store, must-revalidate" },
                });
                const collectionPayload = await readJsonResponse(collectionResponse);

                if (!collectionResponse.ok) {
                    throw new Error(getResponseError(collectionPayload, "Could not load your collection."));
                }

                const accountSavedStrips = Array.isArray(collectionPayload.strips)
                    ? collectionPayload.strips as GuestSavedStrip[]
                    : [];
                const remainingCapacity = Math.max(0, MAX_ACCOUNT_CUSTOM_STRIPS - accountSavedStrips.length);

                if (remainingCapacity === 0) {
                    if (cancelled) return;
                    hasStartedImportRef.current = false;
                    setImportStatus("waiting");
                    setImportMessage("Your account collection is full. Delete existing strip below to import your new strip.");
                    return;
                }

                const stripsToImport = guestSavedStrips.slice(0, remainingCapacity);
                const importedGuestIds = new Set<string>();
                let importedCount = 0;

                for (const guestStrip of stripsToImport) {
                    if (cancelled) break;

                    const customStrip = guestStrip?.finalStripConfig?.customStrip;

                    if (!customStrip) {
                        continue;
                    }

                    const customDesignAssetId = await uploadCustomDesignAsset(customStrip);
                    const response = await fetchWithAuthRetry("/api/collection/save", {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                        },
                        body: JSON.stringify({
                            preferredName: guestStrip.name?.trim() || undefined,
                            name: guestStrip.name?.trim() || "Strip1",
                            selectedMode: guestStrip.selectedMode ?? "IG story",
                            editorMode: guestStrip.finalStripConfig.editorMode,
                            finalStripConfig: {
                                ...guestStrip.finalStripConfig,
                                customStrip: {
                                    ...customStrip,
                                    stripPhotoUrl: null,
                                    stripAssetId: customDesignAssetId,
                                },
                            },
                            customDesignAssetId,
                        }),
                    });
                    const payload = await readJsonResponse(response);

                    if (!response.ok) {
                        throw new Error(getResponseError(payload, "Could not import new strip into your account."));
                    }

                    importedGuestIds.add(String(guestStrip.id));
                    importedCount += 1;
                }

                const remainingGuestStrips = guestSavedStrips.filter(
                    (guestStrip) => !importedGuestIds.has(String(guestStrip.id)),
                );

                window.sessionStorage.setItem(
                    GUEST_CUSTOM_STRIPS_STORAGE_KEY,
                    JSON.stringify(remainingGuestStrips),
                );
                clearCollectionImportPending();

                if (cancelled) return;

                setPendingGuestStripCount(remainingGuestStrips.length);
                handleCollectionChange();

                if (remainingGuestStrips.length > 0) {
                    setImportStatus("waiting");
                    setImportMessage(
                        `${importedCount} strip${importedCount === 1 ? "" : "s"} moved to your account. `
                        + `${remainingGuestStrips.length} new strip${remainingGuestStrips.length === 1 ? " is" : "s are"} still waiting. Delete an existing strip below.`,
                    );
                    return;
                }

                setImportStatus(importedCount > 0 ? "success" : "idle");
                setImportMessage(
                    importedCount > 0
                        ? `${importedCount} strip${importedCount === 1 ? "" : "s"} moved to your account.`
                        : "",
                );
            } catch (error) {
                const errorMessage = error instanceof Error ? error.message : "";
                const isCollectionFull = /collection is full/i.test(errorMessage);

                if (isCollectionFull) {
                    clearCollectionImportPending();
                }

                if (cancelled) return;

                hasStartedImportRef.current = false;
                setPendingGuestStripCount(getGuestSavedStrips().length);

                if (isCollectionFull) {
                    setImportStatus("waiting");
                    setImportMessage("Your account collection is full. Delete existing strip below to import your new strip.");
                } else {
                    setImportStatus("error");
                    setImportMessage(
                        errorMessage || "Could not import new strips into your account.",
                    );
                }
            }
        };

        void importGuestStrips();

        return () => {
            cancelled = true;
        };
    }, [collectionRefreshKey, isAuthLoading, isLoggedIn]);

    useEffect(() => {
        window.scrollTo(0, 0);
        clearCapturedPhotos();
        setRetakePhotoIndex(null);
    }, [clearCapturedPhotos, setRetakePhotoIndex]);

    return {
        collectionRefreshKey,
        handleCollectionChange,
        handleDiscardGuestStrips,
        importMessage,
        importStatus,
        isLoggedIn,
        isNotLoggedInModalOpen,
        pendingGuestStripCount,
        setIsNotLoggedInModalOpen,
    };
}
