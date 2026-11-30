import { igStrips } from "./ig";
import { standard3Strips } from "./standard-3";
import { standard4Strips } from "./standard-4";
import type { PremadeStrip, StripMode } from "./types";

export type { PremadeSlot, PremadeStrip, StripMode } from "./types";
export { isStripMode, stripModes } from "./types";

export const PREMADE_STRIPS_BY_MODE: Record<StripMode, PremadeStrip[]> = {
    "IG story": igStrips,
    "Standard 3": standard3Strips,
    "Standard 4": standard4Strips,
};

export function findPremadeStrip(mode: StripMode, stripId: string | null | undefined) {
    const strips = PREMADE_STRIPS_BY_MODE[mode];
    return strips.find((strip) => strip.id === stripId) ?? strips[0] ?? null;
}