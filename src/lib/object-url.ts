export function createObjectUrl(blob: Blob | MediaSource) {
    return URL.createObjectURL(blob);
}

export function revokeObjectUrl(url?: string | null) {
    if (!url?.startsWith("blob:")) return;

    URL.revokeObjectURL(url);
}
