import type { ReadStream } from "node:fs";
import type { LocalEnv, LocalMediaBucket } from "./paths";
import { createMediaReadStream, type MediaFileStat } from "./storage";

export type ByteRange = {
    start: number;
    end: number;
};

export type ParsedRangeResult =
    | { kind: "none" }
    | { kind: "ignore" }
    | { kind: "unsatisfiable" }
    | { kind: "range"; range: ByteRange };

/**
 * Parses an HTTP Range header (RFC 9110 Section 14.1.2) for single byte-range requests.
 * Supports:
 * - `bytes=<start>-<end>` (clamping end to totalSize - 1)
 * - `bytes=<start>-` (open-ended)
 * - `bytes=-<suffixLength>` (suffix)
 *
 * Non-byte units or multi-range specs return `{ kind: "ignore" }` so the server falls back to 200 OK.
 * Invalid or out-of-bounds single byte ranges return `{ kind: "unsatisfiable" }` (HTTP 416).
 */
export function parseByteRangeHeader(
    rangeHeader: string | null | undefined,
    totalSize: number,
): ParsedRangeResult {
    if (!rangeHeader) {
        return { kind: "none" };
    }

    const trimmed = rangeHeader.trim();
    if (!trimmed) {
        return { kind: "none" };
    }

    const equalsIndex = trimmed.indexOf("=");
    if (equalsIndex <= 0) {
        return { kind: "ignore" };
    }

    const unit = trimmed.slice(0, equalsIndex).trim().toLowerCase();
    if (unit !== "bytes") {
        return { kind: "ignore" };
    }

    const rangeSet = trimmed.slice(equalsIndex + 1).trim();
    if (!rangeSet) {
        return { kind: "unsatisfiable" };
    }

    // Multi-range requests (comma-separated): per RFC 9110, server MAY ignore Range and send full 200 OK.
    if (rangeSet.includes(",")) {
        return { kind: "ignore" };
    }

    if (totalSize <= 0) {
        return { kind: "unsatisfiable" };
    }

    const dashIndex = rangeSet.indexOf("-");
    if (dashIndex < 0) {
        return { kind: "unsatisfiable" };
    }

    const startPart = rangeSet.slice(0, dashIndex).trim();
    const endPart = rangeSet.slice(dashIndex + 1).trim();

    if (!startPart && !endPart) {
        return { kind: "unsatisfiable" };
    }

    // Suffix byte-range: bytes=-<suffixLength>
    if (!startPart) {
        if (!/^\d+$/.test(endPart)) {
            return { kind: "unsatisfiable" };
        }

        const suffixLength = Number(endPart);
        if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0) {
            return { kind: "unsatisfiable" };
        }

        const start = Math.max(0, totalSize - suffixLength);
        return {
            kind: "range",
            range: {
                start,
                end: totalSize - 1,
            },
        };
    }

    if (!/^\d+$/.test(startPart)) {
        return { kind: "unsatisfiable" };
    }

    const start = Number(startPart);
    if (!Number.isSafeInteger(start) || start < 0 || start >= totalSize) {
        return { kind: "unsatisfiable" };
    }

    // Open-ended byte-range: bytes=<start>-
    if (!endPart) {
        return {
            kind: "range",
            range: {
                start,
                end: totalSize - 1,
            },
        };
    }

    if (!/^\d+$/.test(endPart)) {
        return { kind: "unsatisfiable" };
    }

    const requestedEnd = Number(endPart);
    if (!Number.isSafeInteger(requestedEnd) || requestedEnd < start) {
        return { kind: "unsatisfiable" };
    }

    return {
        kind: "range",
        range: {
            start,
            end: Math.min(requestedEnd, totalSize - 1),
        },
    };
}

export function createMediaEtag(stat: Pick<MediaFileStat, "sizeBytes" | "mtimeMs">): string {
    return `"${stat.sizeBytes.toString(16)}-${Math.trunc(stat.mtimeMs).toString(16)}"`;
}

export function formatContentDisposition(
    disposition: "inline" | "attachment",
    filename?: string,
): string {
    if (!filename) {
        return disposition;
    }

    const sanitizedAscii = filename.replace(/[^a-zA-Z0-9._-]/g, "_");
    const encodedUtf8 = encodeURIComponent(filename);

    return `${disposition}; filename="${sanitizedAscii}"; filename*=UTF-8''${encodedUtf8}`;
}

function matchesIfRange(
    ifRangeHeader: string | null,
    etag: string,
    lastModified: string,
): boolean {
    if (!ifRangeHeader) return true;

    const trimmed = ifRangeHeader.trim();
    if (!trimmed) return true;

    // Entity-tag comparison (RFC 9110 requires strong comparison for If-Range).
    if (trimmed.startsWith('"') || trimmed.startsWith('W/"')) {
        return !trimmed.startsWith('W/') && trimmed === etag;
    }

    // HTTP-date comparison.
    const requestedTime = Date.parse(trimmed);
    const actualTime = Date.parse(lastModified);

    if (Number.isNaN(requestedTime) || Number.isNaN(actualTime)) {
        return false;
    }

    return requestedTime === actualTime;
}

function matchesIfNoneMatch(ifNoneMatchHeader: string | null, etag: string): boolean {
    if (!ifNoneMatchHeader) return false;

    const trimmed = ifNoneMatchHeader.trim();
    if (trimmed === "*") return true;

    return trimmed
        .split(",")
        .map((candidate) => candidate.trim())
        .some((candidate) => candidate === etag || candidate === `W/${etag}`);
}

/**
 * Bridges a Node.js fs.ReadStream into a Web ReadableStream with backpressure
 * and deterministic fd cleanup when the client cancels or aborts mid-playback
 * (critical for iOS Safari AVFoundation range probes and video scrubbing).
 */
export function nodeStreamToWebReadableStream(
    nodeStream: ReadStream,
    signal?: AbortSignal | null,
): ReadableStream<Uint8Array> {
    let closed = false;
    let streamController: ReadableStreamDefaultController<Uint8Array> | null = null;

    const cleanup = () => {
        if (!nodeStream.destroyed) {
            nodeStream.destroy();
        }
    };

    const onAbort = () => {
        if (closed) return;
        closed = true;
        cleanup();
        if (streamController) {
            try {
                streamController.close();
            } catch {
                // Ignore already-closed controller.
            }
        }
    };

    if (signal) {
        if (signal.aborted) {
            onAbort();
        } else {
            signal.addEventListener("abort", onAbort, { once: true });
        }
    }

    return new ReadableStream<Uint8Array>({
        start(controller) {
            streamController = controller;

            if (closed) {
                try {
                    controller.close();
                } catch {
                    // Ignore already-closed controller.
                }
                return;
            }

            const safeClose = () => {
                if (closed) return;
                closed = true;
                signal?.removeEventListener("abort", onAbort);
                try {
                    controller.close();
                } catch {
                    // Ignore already-closed controller.
                }
            };

            const safeError = (error: unknown) => {
                if (closed) return;
                closed = true;
                signal?.removeEventListener("abort", onAbort);
                cleanup();
                try {
                    controller.error(error);
                } catch {
                    // Ignore already-errored/closed controller.
                }
            };

            nodeStream.on("data", (chunk: string | Buffer) => {
                if (closed) return;

                const bytes = typeof chunk === "string"
                    ? new TextEncoder().encode(chunk)
                    : new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength);

                try {
                    controller.enqueue(bytes);
                } catch {
                    closed = true;
                    signal?.removeEventListener("abort", onAbort);
                    cleanup();
                    return;
                }

                if (controller.desiredSize !== null && controller.desiredSize <= 0) {
                    nodeStream.pause();
                }
            });

            nodeStream.once("end", safeClose);
            nodeStream.once("close", safeClose);
            nodeStream.once("error", safeError);
        },
        pull() {
            if (!closed && nodeStream.isPaused()) {
                nodeStream.resume();
            }
        },
        cancel() {
            closed = true;
            signal?.removeEventListener("abort", onAbort);
            cleanup();
        },
    });
}

export async function createLocalMediaResponse({
    request,
    bucket,
    objectKey,
    mimeType,
    fileStat,
    disposition,
    filename,
    method = "GET",
    env = process.env,
}: {
    request: Pick<Request, "headers" | "signal">;
    bucket: LocalMediaBucket;
    objectKey: string;
    mimeType: string;
    fileStat: MediaFileStat;
    disposition: "inline" | "attachment";
    filename?: string;
    method?: "GET" | "HEAD";
    env?: LocalEnv;
}): Promise<Response> {
    const totalSize = fileStat.sizeBytes;
    const etag = createMediaEtag(fileStat);
    const lastModified = new Date(Math.trunc(fileStat.mtimeMs / 1000) * 1000).toUTCString();
    const cacheControl = disposition === "attachment"
        ? "private, no-store"
        : "private, no-cache";

    const baseHeaders = new Headers({
        "Content-Type": mimeType,
        "Accept-Ranges": "bytes",
        "Cache-Control": cacheControl,
        "ETag": etag,
        "Last-Modified": lastModified,
        "X-Content-Type-Options": "nosniff",
    });

    if (disposition === "attachment" || filename) {
        baseHeaders.set(
            "Content-Disposition",
            formatContentDisposition(disposition, filename),
        );
    }

    const rangeHeader = request.headers.get("range");
    const ifRangeHeader = request.headers.get("if-range");
    const shouldEvaluateRange = Boolean(rangeHeader)
        && matchesIfRange(ifRangeHeader, etag, lastModified);
    const parsedRange = shouldEvaluateRange
        ? parseByteRangeHeader(rangeHeader, totalSize)
        : ({ kind: "none" } as const);

    if (parsedRange.kind === "unsatisfiable") {
        baseHeaders.set("Content-Range", `bytes */${totalSize}`);
        baseHeaders.set("Content-Length", "0");
        return new Response(null, {
            status: 416,
            headers: baseHeaders,
        });
    }

    // Handle conditional 304 only for non-range inline requests.
    if (
        disposition === "inline"
        && parsedRange.kind === "none"
        && matchesIfNoneMatch(request.headers.get("if-none-match"), etag)
    ) {
        return new Response(null, {
            status: 304,
            headers: baseHeaders,
        });
    }

    if (parsedRange.kind === "range") {
        const { start, end } = parsedRange.range;
        const contentLength = end - start + 1;

        baseHeaders.set("Content-Range", `bytes ${start}-${end}/${totalSize}`);
        baseHeaders.set("Content-Length", String(contentLength));

        if (method === "HEAD") {
            return new Response(null, {
                status: 206,
                headers: baseHeaders,
            });
        }

        const { stream } = await createMediaReadStream({
            bucket,
            objectKey,
            start,
            end,
            env,
        });

        return new Response(nodeStreamToWebReadableStream(stream, request.signal), {
            status: 206,
            headers: baseHeaders,
        });
    }

    baseHeaders.set("Content-Length", String(totalSize));

    if (method === "HEAD" || totalSize === 0) {
        return new Response(null, {
            status: 200,
            headers: baseHeaders,
        });
    }

    const { stream } = await createMediaReadStream({
        bucket,
        objectKey,
        env,
    });

    return new Response(nodeStreamToWebReadableStream(stream, request.signal), {
        status: 200,
        headers: baseHeaders,
    });
}
