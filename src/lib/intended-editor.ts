export type IntendedEditor = "minimalist" | "premade" | "uploaded" | "collab";

export const INTENDED_EDITOR_STORAGE_KEY = "snapstrip:intended-editor";

export const editorRoutes: Record<IntendedEditor, string> = {
    minimalist: "/edit-minimalist",
    premade: "/edit-premade",
    uploaded: "/edit-uploaded",
    collab: "/collab",
};

export const defaultEditor: IntendedEditor = "minimalist";

export function isIntendedEditor(value: string | null): value is IntendedEditor {
    return value === "minimalist"
        || value === "premade"
        || value === "uploaded"
        || value === "collab";
}

export function getIntendedEditor(): IntendedEditor {
    if (typeof window === "undefined") return defaultEditor;

    const value = window.sessionStorage.getItem(INTENDED_EDITOR_STORAGE_KEY);

    return isIntendedEditor(value) ? value : defaultEditor;
}

export function getIntendedEditorRoute() {
    return editorRoutes[getIntendedEditor()];
}

export function setIntendedEditor(editor: IntendedEditor) {
    window.sessionStorage.setItem(INTENDED_EDITOR_STORAGE_KEY, editor);
}

export function clearIntendedEditor() {
    window.sessionStorage.removeItem(INTENDED_EDITOR_STORAGE_KEY);
}
