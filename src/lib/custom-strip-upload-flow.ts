const CUSTOM_STRIP_UPLOAD_FLOW_STORAGE_KEY = "snapstrip:custom-strip-upload-flow";
export const EDITING_CUSTOM_STRIP_STORAGE_KEY = "snapstrip:editing-custom-strip-id";
export const EDITING_ACCOUNT_CUSTOM_STRIP_STORAGE_KEY = "snapstrip:editing-account-custom-strip-id";

const CUSTOM_STRIP_UPLOAD_FLOW_MAX_AGE_MS = 4 * 60 * 60 * 1000;

type CustomStripUploadFlow = {
    ownerId: string | null;
    startedAt: number;
};

const readCustomStripUploadFlow = (): CustomStripUploadFlow | null => {
    try {
        const rawFlow = window.sessionStorage.getItem(CUSTOM_STRIP_UPLOAD_FLOW_STORAGE_KEY);

        if (!rawFlow) return null;

        const flow = JSON.parse(rawFlow) as Partial<CustomStripUploadFlow>;
        const isValid = (flow.ownerId === null || typeof flow.ownerId === "string")
            && typeof flow.startedAt === "number"
            && Date.now() - flow.startedAt <= CUSTOM_STRIP_UPLOAD_FLOW_MAX_AGE_MS;

        if (!isValid) {
            clearCustomStripUploadFlow();
            return null;
        }

        return flow as CustomStripUploadFlow;
    } catch {
        clearCustomStripUploadFlow();
        return null;
    }
};

export const hasActiveCustomStripUploadFlow = (
    ownerId: string | null,
): boolean => {
    const flow = readCustomStripUploadFlow();

    return flow?.ownerId === ownerId;
};

export const startCustomStripUploadFlow = (ownerId: string | null) => {
    const flow: CustomStripUploadFlow = {
        ownerId,
        startedAt: Date.now(),
    };

    window.sessionStorage.setItem(
        CUSTOM_STRIP_UPLOAD_FLOW_STORAGE_KEY,
        JSON.stringify(flow),
    );
};

export const clearCustomStripUploadFlow = () => {
    window.sessionStorage.removeItem(CUSTOM_STRIP_UPLOAD_FLOW_STORAGE_KEY);
};

export const resetCustomStripUploadAccess = () => {
    clearCustomStripUploadFlow();
    window.sessionStorage.removeItem(EDITING_CUSTOM_STRIP_STORAGE_KEY);
    window.sessionStorage.removeItem(EDITING_ACCOUNT_CUSTOM_STRIP_STORAGE_KEY);
};
