import { findCollabStrip } from "@/data/collab-strips";
import { findPremadeStrip } from "@/data/premade-strips";
import type { FinalStripConfig } from "@/stores/photobooth-session-store";

export function resolveOverlayStrip(finalStripConfig: FinalStripConfig) {
    if (finalStripConfig.editorMode === "premade" && finalStripConfig.premadeStrip) {
        return findPremadeStrip(
            finalStripConfig.premadeStrip.mode,
            finalStripConfig.premadeStrip.stripId,
        );
    }

    if (finalStripConfig.editorMode === "collab" && finalStripConfig.collabStrip) {
        return findCollabStrip(
            finalStripConfig.collabStrip.collabId,
            finalStripConfig.collabStrip.mode,
            finalStripConfig.collabStrip.stripId,
        );
    }

    return null;
}
