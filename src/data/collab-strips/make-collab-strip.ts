import type {
    PremadeFolder,
    PremadeSlot,
    StripMode,
} from "@/data/premade-strips/types";
import type { CollabStrip } from "./types";

const MODE_SUFFIX: Record<StripMode, string> = {
    "IG story": "IG",
    "Standard 3": "3",
    "Standard 4": "4",
};

export function parseCollabAssetName(assetName: string) {
    const match = /^(\d+)C(\d+)(IG|3|4)$/i.exec(assetName);

    if (!match) return null;

    return {
        collabId: match[1],
        designNumber: Number.parseInt(match[2], 10),
        modeSuffix: match[3].toUpperCase(),
    };
}

export const makeCollabStrip = (
    collabId: string,
    mode: StripMode,
    folder: PremadeFolder,
    assetName: string,
    name: string,
    width: number,
    height: number,
    slots: PremadeSlot[],
): CollabStrip => {
    const parsedName = parseCollabAssetName(assetName);

    if (
        !parsedName
        || parsedName.collabId !== collabId
        || parsedName.modeSuffix !== MODE_SUFFIX[mode]
    ) {
        throw new Error(
            `Collab asset "${assetName}" does not match campaign ${collabId} and mode ${mode}.`,
        );
    }

    return {
        id: `collab-${collabId}-${assetName.toLowerCase()}`,
        collabId,
        mode,
        name,
        previewSrc: `/collab/${collabId}/${folder}/previews/${assetName}.webp`,
        exportSrc: `/collab/${collabId}/${folder}/exports/${assetName}.png`,
        width,
        height,
        slots,
    };
};
