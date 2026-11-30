export type StripMode = "IG story" | "Standard 3" | "Standard 4";
export type PremadeFolder = "ig" | "3strip" | "4strip";

export type PremadeSlot = {
    x: number;
    y: number;
    width: number;
    height: number;
    rotation?: number;
    radius?: number;
};

export type PremadeStrip = {
    id: string;
    mode: StripMode;
    name: string;
    previewSrc: string;
    exportSrc: string;
    width: number;
    height: number;
    slots: PremadeSlot[];
}

export const stripModes: StripMode[] = ["IG story", "Standard 3", "Standard 4"];

export function isStripMode(value: string | null | undefined): value is
    StripMode {
    return value === "IG story" || value === "Standard 3" ||
        value === "Standard 4";
}