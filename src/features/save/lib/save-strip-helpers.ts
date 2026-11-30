import { getResponseError, readJsonResponse } from "@/lib/http-client";
import type { CustomStripConfig, FinalStripConfig } from "@/stores/photobooth-session-store";

const fetchBlobFromUrl = async (url: string) => {
    const response = await fetch(url);

    if (!response.ok) {
        throw new Error("Could not read custom design image.");
    }

    return response.blob();
};

export function hasSaveableStripConfig(finalStripConfig: FinalStripConfig): boolean {
    if (finalStripConfig.customStrip) return true;
    if (finalStripConfig.editorMode === "premade" && Boolean(finalStripConfig.premadeStrip)) return true;
    if (finalStripConfig.editorMode === "collab" && Boolean(finalStripConfig.collabStrip)) return true;

    if (finalStripConfig.editorMode === "minimalist") {
        return (
            finalStripConfig.backgroundColor !== "#FFFFFF"
            || finalStripConfig.borderColor !== "#FFFFFF"
            || finalStripConfig.borderThickness > 0
            || Object.keys(finalStripConfig.slotShapes ?? {}).length > 0
            || (finalStripConfig.selectedFilter !== "None" && Boolean(finalStripConfig.selectedFilter))
        );
    }

    return false;
}

export async function uploadCustomDesignAsset(customStrip: CustomStripConfig): Promise<string> {
    if (
        customStrip.stripAssetId
        && (!customStrip.stripPhotoUrl || customStrip.stripPhotoUrl.startsWith("/api/collection/assets/"))
    ) {
        return customStrip.stripAssetId;
    }

    if (!customStrip.stripPhotoUrl) {
        throw new Error("Custom design image is missing.");
    }

    const blob = await fetchBlobFromUrl(customStrip.stripPhotoUrl);
    const mimeType = blob.type || "image/png";

    const uploadThroughServer = async (replaceAssetId?: string | null): Promise<string> => {
        const formData = new FormData();

        formData.append("mediaType", "custom_design");
        formData.append("mimeType", mimeType);
        formData.append("source", "custom_design");
        formData.append("file", blob, "custom-design");
        if (replaceAssetId) {
            formData.append("replaceAssetId", replaceAssetId);
        }

        const response = await fetch("/api/media/upload", {
            method: "POST",
            body: formData,
        });
        const payload = await readJsonResponse(response);

        if (!response.ok && replaceAssetId && response.status === 404) {
            return uploadThroughServer();
        }

        if (!response.ok) {
            throw new Error(getResponseError(payload, "Could not upload custom design."));
        }

        if (typeof payload.assetId !== "string") {
            throw new Error("Custom design upload response was incomplete.");
        }

        return payload.assetId;
    };

    const uploadUrlResponse = await fetch("/api/media/upload-url", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            mediaType: "custom_design",
            mimeType,
            sizeBytes: blob.size,
            source: "custom_design",
        }),
    });
    const uploadUrlPayload = await readJsonResponse(uploadUrlResponse);

    if (!uploadUrlResponse.ok) {
        try {
            return await uploadThroughServer();
        } catch (error) {
            throw new Error(
                error instanceof Error
                    ? error.message
                    : getResponseError(uploadUrlPayload, "Could not prepare custom design upload."),
            );
        }
    }

    if (typeof uploadUrlPayload.assetId !== "string" || typeof uploadUrlPayload.uploadUrl !== "string") {
        throw new Error("Custom design upload response was incomplete.");
    }

    try {
        const uploadResponse = await fetch(uploadUrlPayload.uploadUrl, {
            method: "PUT",
            headers: {
                "Content-Type": mimeType,
            },
            body: blob,
        });

        if (uploadResponse.ok) {
            return uploadUrlPayload.assetId;
        }
    } catch {
        // Fallback to multipart upload below.
    }

    return uploadThroughServer(uploadUrlPayload.assetId);
}

export async function saveStripToLocalCollection({
    editingAccountStripId,
    finalStripConfig,
    selectedMode,
}: {
    editingAccountStripId: string | null;
    finalStripConfig: FinalStripConfig;
    selectedMode: string;
}): Promise<{ id: string; name: string }> {
    const customStrip = finalStripConfig.customStrip;
    const customDesignAssetId = customStrip
        ? await uploadCustomDesignAsset(customStrip)
        : null;
    const accountFinalStripConfig: FinalStripConfig = customStrip
        ? {
            ...finalStripConfig,
            customStrip: {
                ...customStrip,
                stripPhotoUrl: null,
                stripAssetId: customDesignAssetId,
            },
        }
        : finalStripConfig;

    const sendSaveRequest = async (targetStripId: string | null) => {
        const response = await fetch(
            targetStripId
                ? `/api/collection/${encodeURIComponent(targetStripId)}`
                : "/api/collection/save",
            {
                method: targetStripId ? "PUT" : "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    name: "Strip1",
                    selectedMode,
                    editorMode: finalStripConfig.editorMode,
                    finalStripConfig: accountFinalStripConfig,
                    customDesignAssetId,
                }),
            },
        );
        const payload = await readJsonResponse(response);

        return { response, payload };
    };

    let { response, payload } = await sendSaveRequest(editingAccountStripId);

    // If the strip being edited was deleted elsewhere, create a fresh saved strip instead of failing.
    if (!response.ok && editingAccountStripId && response.status === 404) {
        ({ response, payload } = await sendSaveRequest(null));
    }

    if (!response.ok) {
        throw new Error(getResponseError(
            payload,
            editingAccountStripId
                ? "Could not update saved strip."
                : "Could not save strip to collection.",
        ));
    }

    return {
        id: typeof payload.id === "string" ? payload.id : (editingAccountStripId || ""),
        name: typeof payload.name === "string" ? payload.name : "",
    };
}
