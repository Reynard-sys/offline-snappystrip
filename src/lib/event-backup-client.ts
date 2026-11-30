export type ClientEventBackupKind = "image" | "video";

export type TriggerLocalEventBackupInput = {
    kind: ClientEventBackupKind;
    blob: Blob;
    mimeType?: string;
    downloadSessionId: string;
    outputSignature: string;
    assetId?: string | null;
    fetchImpl?: typeof fetch;
};

export type ClientEventBackupOutcome =
    | "queued"
    | "archived"
    | "duplicate"
    | "disabled"
    | "skipped_cached"
    | "failed";

const MAX_CACHED_DEDUPE_KEYS = 200;

const completedDedupeKeys = new Set<string>();
const inFlightDedupeKeys = new Set<string>();

function fnv1aHash32(value: string, seed: number): string {
    let hash = seed >>> 0;
    for (let index = 0; index < value.length; index += 1) {
        hash ^= value.charCodeAt(index);
        hash = Math.imul(hash, 0x01000193) >>> 0;
    }
    return hash.toString(16).padStart(8, "0");
}

function sanitizeKeySegment(value: string): string {
    return value.replace(/[^a-zA-Z0-9._-]/g, "").slice(0, 64) || "session";
}

function rememberCompletedDedupeKey(key: string): void {
    if (completedDedupeKeys.has(key)) {
        return;
    }
    if (completedDedupeKeys.size >= MAX_CACHED_DEDUPE_KEYS) {
        const oldest = completedDedupeKeys.values().next().value;
        if (typeof oldest === "string") {
            completedDedupeKeys.delete(oldest);
        }
    }
    completedDedupeKeys.add(key);
}

export function buildEventBackupDedupeKey({
    downloadSessionId,
    kind,
    outputSignature,
}: {
    downloadSessionId: string;
    kind: ClientEventBackupKind;
    outputSignature: string;
}): string {
    const safeSession = sanitizeKeySegment(downloadSessionId);
    const hashA = fnv1aHash32(outputSignature, 0x811c9dc5);
    const hashB = fnv1aHash32(`${kind}:${outputSignature}`, 0x9e3779b9);
    return `${safeSession}:${kind}:${hashA}${hashB}`;
}

export function resetClientEventBackupCache(): void {
    completedDedupeKeys.clear();
    inFlightDedupeKeys.clear();
}

async function sendMultipartBackup({
    fetchFn,
    blob,
    mediaType,
    mimeType,
    dedupeKey,
}: {
    fetchFn: typeof fetch;
    blob: Blob;
    mediaType: "final_image" | "video";
    mimeType: string;
    dedupeKey: string;
}): Promise<Response> {
    const formData = new FormData();
    const filename = mediaType === "video" ? "snapstrip-video.mp4" : "snapstrip.jpg";

    formData.append("mediaType", mediaType);
    formData.append("mimeType", mimeType);
    formData.append("dedupeKey", dedupeKey);
    formData.append("file", blob, filename);

    return fetchFn("/api/event-backup", {
        method: "POST",
        headers: {
            "X-Backup-Dedupe-Key": dedupeKey,
            "X-Backup-Media-Type": mediaType,
        },
        body: formData,
    });
}

/**
 * Fires a silent, non-blocking local event backup request for finalized photo/video outputs.
 * Never throws and never affects guest download, print, or QR flows.
 */
export async function triggerLocalEventBackup(
    input: TriggerLocalEventBackupInput,
): Promise<ClientEventBackupOutcome> {
    const fetchFn = input.fetchImpl ?? (typeof fetch === "function" ? fetch : null);
    if (!fetchFn || !input.blob || input.blob.size <= 0) {
        return "failed";
    }

    const dedupeKey = buildEventBackupDedupeKey({
        downloadSessionId: input.downloadSessionId,
        kind: input.kind,
        outputSignature: input.outputSignature,
    });

    if (completedDedupeKeys.has(dedupeKey) || inFlightDedupeKeys.has(dedupeKey)) {
        return "skipped_cached";
    }

    const mediaType = input.kind === "video" ? "video" : "final_image";
    const resolvedMimeType = (input.mimeType || input.blob.type || (input.kind === "video" ? "video/mp4" : "image/jpeg"))
        .split(";")[0]
        ?.trim()
        .toLowerCase() || (input.kind === "video" ? "video/mp4" : "image/jpeg");

    inFlightDedupeKeys.add(dedupeKey);

    try {
        let response: Response;

        if (input.assetId) {
            response = await fetchFn("/api/event-backup", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "X-Backup-Dedupe-Key": dedupeKey,
                    "X-Backup-Media-Type": mediaType,
                },
                body: JSON.stringify({
                    assetId: input.assetId,
                    dedupeKey,
                }),
                keepalive: true,
            });

            // If the temporary backend asset expired before download, fall back to the local blob.
            if (response.status === 404) {
                response = await sendMultipartBackup({
                    fetchFn,
                    blob: input.blob,
                    mediaType,
                    mimeType: resolvedMimeType,
                    dedupeKey,
                });
            }
        } else {
            response = await sendMultipartBackup({
                fetchFn,
                blob: input.blob,
                mediaType,
                mimeType: resolvedMimeType,
                dedupeKey,
            });
        }

        if (!response.ok) {
            return "failed";
        }

        const payload = (await response.json().catch(() => ({}))) as { status?: unknown };
        const status = typeof payload.status === "string" ? payload.status : "queued";

        if (status === "disabled") {
            return "disabled";
        }

        if (status === "queued" || status === "archived" || status === "duplicate") {
            rememberCompletedDedupeKey(dedupeKey);
            return status;
        }

        return "queued";
    } catch {
        return "failed";
    } finally {
        inFlightDedupeKeys.delete(dedupeKey);
    }
}
