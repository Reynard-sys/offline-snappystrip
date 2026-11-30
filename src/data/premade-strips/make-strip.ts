import type { PremadeFolder, PremadeSlot, PremadeStrip, StripMode } from "./types";

export const makeStrip = (
    mode: StripMode,
    folder: PremadeFolder,
    assetName: string,
    name: string,
    width: number,
    height: number,
    slots: PremadeSlot[],
): PremadeStrip => ({
    id: `${folder}-${assetName.toLowerCase()}`,
    mode,
    name,
    previewSrc: `/premade/${folder}/previews/${assetName}.webp`,
    exportSrc: `/premade/${folder}/exports/${assetName}.png`,
    width,
    height,
    slots,
});