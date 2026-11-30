import type { FinalStripConfig } from "@/stores/photobooth-session-store";

type SavedStripUseSeed = {
    id: string;
    name?: string;
    selectedMode?: string;
    finalStripConfig?: FinalStripConfig;
};

export type PendingSavedStripUse = {
    version: 1;
    stripId: string;
    stripName: string;
    selectedMode: string;
    numberOfShots: number;
    createdAt: number;
    finalStripConfig?: FinalStripConfig;
};

const SAVED_STRIP_USE_FLOW_STORAGE_KEY = "snapstrip:saved-strip-use-flow";

const shotsByMode: Record<string, number> = {
    "IG story": 3,
    "Standard 3": 3,
    "Standard 4": 4,
};

const normalizeName = (name: string) => name.trim().toLocaleLowerCase();

export const getSavedStripUseShotCount = (savedStrip: SavedStripUseSeed) => {
    const customSlotCount = savedStrip.finalStripConfig?.customStrip?.slots?.length ?? 0;

    if (customSlotCount > 0) return customSlotCount;

    return shotsByMode[savedStrip.selectedMode ?? "IG story"] ?? 3;
};

export const savePendingSavedStripUse = (savedStrip: SavedStripUseSeed, stripName: string) => {
    const pendingUse: PendingSavedStripUse = {
        version: 1,
        stripId: savedStrip.id,
        stripName,
        selectedMode: savedStrip.selectedMode ?? "IG story",
        numberOfShots: getSavedStripUseShotCount(savedStrip),
        createdAt: Date.now(),
        finalStripConfig: savedStrip.finalStripConfig,
    };

    window.sessionStorage.setItem(SAVED_STRIP_USE_FLOW_STORAGE_KEY, JSON.stringify(pendingUse));

    return pendingUse;
};

export const readPendingSavedStripUse = () => {
    if (typeof window === "undefined") return null;

    try {
        const rawPendingUse = window.sessionStorage.getItem(SAVED_STRIP_USE_FLOW_STORAGE_KEY);

        if (!rawPendingUse) return null;

        const pendingUse = JSON.parse(rawPendingUse) as Partial<PendingSavedStripUse>;
        const isValid = pendingUse.version === 1
            && typeof pendingUse.stripId === "string"
            && typeof pendingUse.stripName === "string"
            && typeof pendingUse.selectedMode === "string"
            && typeof pendingUse.numberOfShots === "number"
            && pendingUse.numberOfShots > 0
            && typeof pendingUse.createdAt === "number"
            && (
                pendingUse.finalStripConfig === undefined
                || (
                    pendingUse.finalStripConfig !== null
                    && typeof pendingUse.finalStripConfig === "object"
                )
            );

        return isValid ? pendingUse as PendingSavedStripUse : null;
    } catch {
        return null;
    }
};

export const clearPendingSavedStripUse = () => {
    window.sessionStorage.removeItem(SAVED_STRIP_USE_FLOW_STORAGE_KEY);
};

export const isPendingSavedStripMatch = (
    savedStrip: SavedStripUseSeed,
    stripName: string,
    pendingUse: PendingSavedStripUse,
) => {
    if (savedStrip.id === pendingUse.stripId) return true;

    return normalizeName(stripName) === normalizeName(pendingUse.stripName);
};
