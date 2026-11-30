import type { IntendedEditor } from "@/lib/intended-editor";
import { setIntendedEditor } from "@/lib/intended-editor";
import { clearPendingSavedStripUse } from "@/lib/saved-strip-use-flow";
import { usePhotoboothSessionStore } from "@/stores/photobooth-session-store";

export function startNewEditorFlow(editor: IntendedEditor) {
    clearPendingSavedStripUse();
    usePhotoboothSessionStore.getState().clearCollabFlow();
    setIntendedEditor(editor);
}

export function startCollabEditorFlow(collabId: string) {
    clearPendingSavedStripUse();
    setIntendedEditor("collab");
    usePhotoboothSessionStore.getState().startCollabFlow(collabId);
}
