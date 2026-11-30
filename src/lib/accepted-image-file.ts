export const ACCEPTED_IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const ACCEPTED_IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp"] as const;
export const ACCEPTED_IMAGE_LABEL = "JPG, PNG, or WebP images";

const acceptedImageExtensionSet = new Set(ACCEPTED_IMAGE_EXTENSIONS);

export function isAcceptedImageFile(file: File) {
    const mimeType = file.type.toLowerCase();

    if (ACCEPTED_IMAGE_MIME_TYPES.some((acceptedType) => acceptedType === mimeType)) {
        return true;
    }

    if (mimeType) {
        return false;
    }

    const fileName = file.name.toLowerCase();
    const extension = fileName.includes(".")
        ? fileName.slice(fileName.lastIndexOf("."))
        : "";

    return acceptedImageExtensionSet.has(extension as typeof ACCEPTED_IMAGE_EXTENSIONS[number]);
}
