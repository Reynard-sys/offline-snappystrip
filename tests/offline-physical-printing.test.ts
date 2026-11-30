import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { usePhysicalPrintAccess } from "@/hooks/use-physical-print-access";
import {
    canAccessPhysicalPrintJob,
    canCurrentUserUsePhysicalPrint,
} from "@/lib/backend/physical-print-access";
import { composePhysicalPrintSheet } from "@/lib/physical-print/compose-sheet";
import {
    createPhysicalPrintJobId,
    isValidPhysicalPrintJobId,
} from "@/lib/physical-print/job-id";
import {
    PHYSICAL_PRINT_BROADCAST_CHANNEL,
    deletePhysicalPrintJob,
    getPhysicalPrintJob,
    notifyPhysicalPrintJob,
    savePhysicalPrintJob,
    subscribePhysicalPrintJobs,
    type PhysicalPrintJobBroadcastMessage,
} from "@/lib/physical-print/job-store";
import {
    DEFAULT_PHYSICAL_PRINT_PAPER_SIZE,
    PHYSICAL_PRINT_SHEETS,
    getPhysicalPrintLayout,
    getPhysicalPrintMargin,
    isPhysicalPrintMode,
    isPhysicalPrintPaperSize,
    type PhysicalPrintMode,
    type PhysicalPrintPaperSize,
} from "@/lib/physical-print/layout";
import {
    buildPhysicalPrintCss,
    getPhysicalPrintPaperDimensions,
    getPhysicalPrintPaperLabel,
} from "@/lib/physical-print/print-css";
import { startPhysicalPrintJob } from "@/lib/physical-print/start-print-job";

const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const CLOUD_ENV_KEYS = [
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
    "R2_ACCOUNT_ID",
    "R2_ACCESS_KEY_ID",
    "R2_SECRET_ACCESS_KEY",
    "R2_BUCKET_NAME",
];

async function withNoCloudEnv<T>(run: () => Promise<T> | T): Promise<T> {
    const previous = new Map<string, string | undefined>();
    for (const key of CLOUD_ENV_KEYS) {
        previous.set(key, process.env[key]);
        delete process.env[key];
    }

    try {
        return await run();
    } finally {
        for (const [key, value] of previous.entries()) {
            if (value === undefined) {
                delete process.env[key];
            } else {
                process.env[key] = value;
            }
        }
    }
}

type MockIdbHarness = {
    indexedDB: IDBFactory;
    records: Map<string, unknown>;
    transactionModes: Array<IDBTransactionMode>;
    failNextPut: Error | null;
};

function createMockIndexedDb(): MockIdbHarness {
    const records = new Map<string, unknown>();
    const transactionModes: Array<IDBTransactionMode> = [];
    const harness: MockIdbHarness = {
        records,
        transactionModes,
        failNextPut: null,
        indexedDB: null as unknown as IDBFactory,
    };
    const storeNames = new Set<string>();

    const makeRequest = <T>(executor: () => T): IDBRequest<T> => {
        const request: {
            result?: T;
            error: DOMException | null;
            onsuccess: ((ev: Event) => void) | null;
            onerror: ((ev: Event) => void) | null;
        } = {
            error: null,
            onsuccess: null,
            onerror: null,
        };

        queueMicrotask(() => {
            try {
                request.result = executor();
                request.onsuccess?.({ target: request } as unknown as Event);
            } catch (error) {
                request.error = error as DOMException;
                request.onerror?.({ target: request } as unknown as Event);
            }
        });

        return request as unknown as IDBRequest<T>;
    };

    const indexedDB = {
        open() {
            const openReq: {
                result?: IDBDatabase;
                error: DOMException | null;
                onupgradeneeded: ((ev: Event) => void) | null;
                onblocked: ((ev: Event) => void) | null;
                onsuccess: ((ev: Event) => void) | null;
                onerror: ((ev: Event) => void) | null;
            } = {
                error: null,
                onupgradeneeded: null,
                onblocked: null,
                onsuccess: null,
                onerror: null,
            };

            const database = {
                objectStoreNames: {
                    contains: (name: string) => storeNames.has(name),
                },
                createObjectStore(name: string) {
                    storeNames.add(name);
                    return {};
                },
                onversionchange: null as (() => void) | null,
                close() {
                    // no-op
                },
                transaction(_storeName: string, mode: IDBTransactionMode = "readonly") {
                    transactionModes.push(mode);
                    const tx: {
                        error: DOMException | null;
                        oncomplete: (() => void) | null;
                        onerror: (() => void) | null;
                        onabort: (() => void) | null;
                        pending: number;
                        failed: boolean;
                        scheduleFinish: () => void;
                        objectStore: () => Record<string, unknown>;
                    } = {
                        error: null,
                        oncomplete: null,
                        onerror: null,
                        onabort: null,
                        pending: 0,
                        failed: false,
                        scheduleFinish() {
                            if (tx.pending === 0 && !tx.failed) {
                                queueMicrotask(() => {
                                    if (tx.pending === 0 && !tx.failed) {
                                        tx.oncomplete?.();
                                    }
                                });
                            }
                        },
                        objectStore() {
                            const track = <T>(fn: () => T) => {
                                tx.pending += 1;
                                const req = makeRequest(() => {
                                    try {
                                        return fn();
                                    } finally {
                                        tx.pending -= 1;
                                        tx.scheduleFinish();
                                    }
                                });
                                const originalOnError = req.onerror;
                                queueMicrotask(() => {
                                    if (req.error) {
                                        tx.failed = true;
                                        tx.error = req.error;
                                        tx.onerror?.();
                                        originalOnError?.call(req, {} as Event);
                                    }
                                });
                                return req;
                            };

                            return {
                                put(value: { jobId: string }) {
                                    return track(() => {
                                        if (harness.failNextPut) {
                                            const err = harness.failNextPut;
                                            harness.failNextPut = null;
                                            throw err;
                                        }
                                        records.set(value.jobId, value);
                                        return value.jobId;
                                    });
                                },
                                get(key: string) {
                                    return track(() => records.get(key));
                                },
                                getAll() {
                                    return track(() => Array.from(records.values()));
                                },
                                delete(key: string) {
                                    return track(() => {
                                        records.delete(key);
                                        return undefined;
                                    });
                                },
                                openCursor() {
                                    const entries = Array.from(records.entries());
                                    let index = 0;
                                    tx.pending += 1;

                                    const cursorReq: {
                                        result: {
                                            key: string;
                                            value: unknown;
                                            delete: () => void;
                                            continue: () => void;
                                        } | null;
                                        onsuccess: ((ev: Event) => void) | null;
                                        onerror: ((ev: Event) => void) | null;
                                    } = {
                                        result: null,
                                        onsuccess: null,
                                        onerror: null,
                                    };

                                    const emitNext = () => {
                                        queueMicrotask(() => {
                                            if (index >= entries.length) {
                                                cursorReq.result = null;
                                                cursorReq.onsuccess?.({} as Event);
                                                tx.pending -= 1;
                                                tx.scheduleFinish();
                                                return;
                                            }

                                            const [key, value] = entries[index];
                                            index += 1;
                                            cursorReq.result = {
                                                key,
                                                value,
                                                delete() {
                                                    records.delete(key);
                                                },
                                                continue() {
                                                    emitNext();
                                                },
                                            };
                                            cursorReq.onsuccess?.({} as Event);
                                        });
                                    };

                                    emitNext();
                                    return cursorReq;
                                },
                            };
                        },
                    };

                    return tx;
                },
            } as unknown as IDBDatabase;

            queueMicrotask(() => {
                openReq.result = database;
                if (!storeNames.has("print-jobs")) {
                    openReq.onupgradeneeded?.({} as Event);
                }
                openReq.onsuccess?.({} as Event);
            });

            return openReq as unknown as IDBOpenDBRequest;
        },
    } as unknown as IDBFactory;

    harness.indexedDB = indexedDB;
    return harness;
}

class MockBroadcastChannel {
    static registry = new Map<string, Set<MockBroadcastChannel>>();
    name: string;
    onmessage: ((event: MessageEvent<unknown>) => void) | null = null;
    closed = false;

    constructor(name: string) {
        this.name = name;
        let set = MockBroadcastChannel.registry.get(name);
        if (!set) {
            set = new Set();
            MockBroadcastChannel.registry.set(name, set);
        }
        set.add(this);
    }

    postMessage(data: unknown) {
        if (this.closed) return;
        const peers = MockBroadcastChannel.registry.get(this.name);
        if (!peers) return;
        for (const peer of peers) {
            if (peer !== this && !peer.closed) {
                peer.onmessage?.({ data } as MessageEvent<unknown>);
            }
        }
    }

    close() {
        this.closed = true;
        MockBroadcastChannel.registry.get(this.name)?.delete(this);
    }
}

type DrawCall =
    | { op: "fillRect"; fillStyle: string; x: number; y: number; w: number; h: number }
    | { op: "drawImage"; x: number; y: number; w: number; h: number }
    | { op: "save" }
    | { op: "restore" }
    | { op: "translate"; x: number; y: number }
    | { op: "rotate"; angle: number };

function createMockBrowserEnvironment(options?: {
    bitmapFails?: boolean;
    drawThrows?: boolean;
    composeDelayMs?: number;
    openWindowResult?: { opener: unknown; closed: boolean; close: () => void } | null;
    onEvent?: (name: string) => void;
    snappyUsb?: Record<string, unknown>;
}) {
    const drawCalls: DrawCall[] = [];
    const createdCanvases: Array<{ width: number; height: number; initialWidth: number; initialHeight: number; smoothingEnabled?: boolean; smoothingQuality?: string }> = [];
    const openedUrls: Array<{ url: string; target: string }> = [];
    let bitmapClosedCount = 0;
    const revokedObjectUrls: string[] = [];

    const mockContext = {
        fillStyle: "",
        imageSmoothingEnabled: false,
        imageSmoothingQuality: "low",
        fillRect(x: number, y: number, w: number, h: number) {
            drawCalls.push({ op: "fillRect", fillStyle: this.fillStyle, x, y, w, h });
        },
        drawImage(_image: unknown, x: number, y: number, w: number, h: number) {
            if (options?.drawThrows) {
                throw new Error("Simulated drawImage failure");
            }
            drawCalls.push({ op: "drawImage", x, y, w, h });
        },
        save() {
            drawCalls.push({ op: "save" });
        },
        restore() {
            drawCalls.push({ op: "restore" });
        },
        translate(x: number, y: number) {
            drawCalls.push({ op: "translate", x, y });
        },
        rotate(angle: number) {
            drawCalls.push({ op: "rotate", angle });
        },
    };

    const mockDocument = {
        createElement(tag: string) {
            assert.equal(tag, "canvas");
            const canvasState = {
                width: 0,
                height: 0,
                initialWidth: 0,
                initialHeight: 0,
                smoothingEnabled: undefined as boolean | undefined,
                smoothingQuality: undefined as string | undefined,
                getContext(kind: string) {
                    assert.equal(kind, "2d");
                    return mockContext;
                },
                toBlob(callback: (blob: Blob | null) => void, mimeType?: string) {
                    canvasState.initialWidth = canvasState.width;
                    canvasState.initialHeight = canvasState.height;
                    canvasState.smoothingEnabled = mockContext.imageSmoothingEnabled;
                    canvasState.smoothingQuality = mockContext.imageSmoothingQuality;
                    options?.onEvent?.("canvas:toBlob");

                    const finish = () => {
                        callback(new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: mimeType ?? "image/png" }));
                    };

                    if (options?.composeDelayMs) {
                        setTimeout(finish, options.composeDelayMs);
                    } else {
                        queueMicrotask(finish);
                    }
                },
            };
            createdCanvases.push(canvasState);
            return canvasState;
        },
    };

    class MockImage {
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        set src(_value: string) {
            queueMicrotask(() => {
                this.onload?.();
            });
        }
    }

    const defaultPrintWindow = {
        opener: "parent-window" as unknown,
        closed: false,
        close() {
            this.closed = true;
            options?.onEvent?.("window:close");
        },
    };

    const mockWindow = {
        Image: MockImage,
        SnappyUSB: options?.snappyUsb,
        createImageBitmap: async () => {
            options?.onEvent?.("bitmap:decode");
            if (options?.bitmapFails) {
                throw new Error("Simulated createImageBitmap rejection");
            }
            return {
                width: 600,
                height: 1400,
                close() {
                    bitmapClosedCount += 1;
                },
            };
        },
        open(url: string, target: string) {
            options?.onEvent?.(`window:open:${url}`);
            openedUrls.push({ url, target });
            if (options && "openWindowResult" in options) {
                return options.openWindowResult;
            }
            return defaultPrintWindow;
        },
    };

    return {
        drawCalls,
        createdCanvases,
        openedUrls,
        defaultPrintWindow,
        getBitmapClosedCount: () => bitmapClosedCount,
        revokedObjectUrls,
        install: () => {
            const origWindow = (globalThis as Record<string, unknown>).window;
            const origDocument = (globalThis as Record<string, unknown>).document;
            const origBroadcastChannel = (globalThis as Record<string, unknown>).BroadcastChannel;
            const origCreateObjectURL = URL.createObjectURL;
            const origRevokeObjectURL = URL.revokeObjectURL;

            (globalThis as Record<string, unknown>).window = mockWindow;
            (globalThis as Record<string, unknown>).document = mockDocument;
            (globalThis as Record<string, unknown>).BroadcastChannel = MockBroadcastChannel;
            URL.createObjectURL = () => "blob:mock-strip-url";
            URL.revokeObjectURL = (url: string) => {
                revokedObjectUrls.push(url);
            };

            return () => {
                if (origWindow === undefined) {
                    delete (globalThis as Record<string, unknown>).window;
                } else {
                    (globalThis as Record<string, unknown>).window = origWindow;
                }
                if (origDocument === undefined) {
                    delete (globalThis as Record<string, unknown>).document;
                } else {
                    (globalThis as Record<string, unknown>).document = origDocument;
                }
                if (origBroadcastChannel === undefined) {
                    delete (globalThis as Record<string, unknown>).BroadcastChannel;
                } else {
                    (globalThis as Record<string, unknown>).BroadcastChannel = origBroadcastChannel;
                }
                URL.createObjectURL = origCreateObjectURL;
                URL.revokeObjectURL = origRevokeObjectURL;
                MockBroadcastChannel.registry.clear();
            };
        },
    };
}

test("unlocks physical printing offline on server and client with zero Supabase dependencies or env vars", async () => {
    await withNoCloudEnv(async () => {
        assert.equal(await canCurrentUserUsePhysicalPrint(), true);
        assert.equal(usePhysicalPrintAccess(), true);

        const serverAccessSource = fs.readFileSync(
            path.join(PROJECT_ROOT, "src/lib/backend/physical-print-access.ts"),
            "utf8",
        );
        const clientHookSource = fs.readFileSync(
            path.join(PROJECT_ROOT, "src/hooks/use-physical-print-access.ts"),
            "utf8",
        );

        assert.doesNotMatch(serverAccessSource, /supabase/i);
        assert.doesNotMatch(serverAccessSource, /has_app_role/);
        assert.doesNotMatch(clientHookSource, /supabase/i);
        assert.doesNotMatch(clientHookSource, /has_app_role/);
    });
});

test("direct /print/[jobId] navigation passes offline access checks for valid IDs and rejects invalid IDs", async () => {
    await withNoCloudEnv(async () => {
        const uuidJobId = createPhysicalPrintJobId();
        assert.equal(isValidPhysicalPrintJobId(uuidJobId), true);
        assert.equal(await canAccessPhysicalPrintJob(uuidJobId), true);

        const fallbackJobId = "m1a2b3-x9y8z7";
        assert.equal(isValidPhysicalPrintJobId(fallbackJobId), true);
        assert.equal(await canAccessPhysicalPrintJob(fallbackJobId), true);

        for (const invalidId of ["", "../secret", "invalid_id!", "job with spaces", "abc-", "-abc"]) {
            assert.equal(isValidPhysicalPrintJobId(invalidId), false);
            assert.equal(await canAccessPhysicalPrintJob(invalidId), false);
        }

        const routeSource = fs.readFileSync(
            path.join(PROJECT_ROOT, "src/app/print/[jobId]/page.tsx"),
            "utf8",
        );
        assert.match(routeSource, /canAccessPhysicalPrintJob\(jobId\)/);
        assert.match(routeSource, /notFound\(\)/);
        assert.match(routeSource, /<PrintJobPage jobId=\{jobId\}/);
        assert.doesNotMatch(routeSource, /supabase/i);
    });
});

test("preserves 100% identical calibrated Canon SELPHY CP1500 4R and Photo L layouts, margins, and @page print CSS", () => {
    assert.equal(DEFAULT_PHYSICAL_PRINT_PAPER_SIZE, "4r");
    assert.equal(isPhysicalPrintPaperSize("4r"), true);
    assert.equal(isPhysicalPrintPaperSize("photo-l"), true);
    assert.equal(isPhysicalPrintPaperSize("a4"), false);

    assert.equal(isPhysicalPrintMode("Standard 3"), true);
    assert.equal(isPhysicalPrintMode("Standard 4"), true);
    assert.equal(isPhysicalPrintMode("IG story"), true);
    assert.equal(isPhysicalPrintMode("Unknown"), false);

    // Exact 300 DPI sheet definitions
    assert.deepEqual(PHYSICAL_PRINT_SHEETS["4r"], {
        width: 1181,
        height: 1748,
        physicalWidth: "100mm",
        physicalHeight: "148mm",
        label: "4R (100×148 mm)",
    });
    assert.deepEqual(PHYSICAL_PRINT_SHEETS["photo-l"], {
        width: 1051,
        height: 1406,
        physicalWidth: "89mm",
        physicalHeight: "119mm",
        label: "Photo L (89×119 mm)",
    });

    assert.equal(getPhysicalPrintPaperLabel("4r"), "4R");
    assert.equal(getPhysicalPrintPaperLabel("photo-l"), "Photo L");
    assert.equal(getPhysicalPrintPaperDimensions("4r"), "100mm x 148mm");
    assert.equal(getPhysicalPrintPaperDimensions("photo-l"), "89mm x 119mm");

    // Exact calibrated 4R placements
    assert.deepEqual(getPhysicalPrintLayout("Standard 3", "4r").placements, [
        { x: 28, y: 50, width: 562, height: 1311 },
        { x: 590, y: 50, width: 562, height: 1311 },
    ]);
    assert.deepEqual(getPhysicalPrintLayout("Standard 4", "4r").placements, [
        { x: 28, y: 50, width: 547, height: 1641 },
        { x: 575, y: 50, width: 547, height: 1641 },
    ]);
    assert.deepEqual(getPhysicalPrintLayout("IG story", "4r").placements, [
        { x: 28, y: 50, width: 972, height: 547, rotation: 90 },
        { x: 28, y: 597, width: 972, height: 547, rotation: 90 },
        { x: 28, y: 1144, width: 972, height: 547, rotation: 90 },
    ]);

    // Exact calibrated Photo L placements
    assert.deepEqual(getPhysicalPrintLayout("Standard 3", "photo-l").placements, [
        { x: 0, y: 90, width: 525, height: 1225 },
        { x: 525, y: 90, width: 525, height: 1225 },
    ]);
    assert.deepEqual(getPhysicalPrintLayout("Standard 4", "photo-l").placements, [
        { x: 72, y: 24, width: 453, height: 1358 },
        { x: 525, y: 24, width: 453, height: 1358 },
    ]);
    assert.deepEqual(getPhysicalPrintLayout("IG story", "photo-l").placements, [
        { x: 0, y: 112, width: 1051, height: 591, rotation: 90 },
        { x: 0, y: 703, width: 1051, height: 591, rotation: 90 },
    ]);

    // Every placement stays strictly inside its sheet canvas bounds
    const paperSizes: PhysicalPrintPaperSize[] = ["4r", "photo-l"];
    const modes: PhysicalPrintMode[] = ["Standard 3", "Standard 4", "IG story"];
    for (const paperSize of paperSizes) {
        for (const mode of modes) {
            const layout = getPhysicalPrintLayout(mode, paperSize);
            for (const p of layout.placements) {
                assert.ok(p.x >= 0 && p.y >= 0);
                assert.ok(p.x + p.width <= layout.sheet.width);
                assert.ok(p.y + p.height <= layout.sheet.height);
            }
        }
    }

    // Exact calibrated hardware bleed margins
    assert.equal(getPhysicalPrintMargin("Standard 3", "4r"), "0");
    assert.equal(getPhysicalPrintMargin("Standard 4", "4r"), "0");
    assert.equal(getPhysicalPrintMargin("IG story", "4r"), "0");
    assert.equal(getPhysicalPrintMargin("Standard 3", "photo-l"), "0 0.14in");
    assert.equal(getPhysicalPrintMargin("Standard 4", "photo-l"), "0.14in");
    assert.equal(getPhysicalPrintMargin("standard4", "photo-l"), "0.14in");
    assert.equal(getPhysicalPrintMargin("IG story", "photo-l"), "0 0.14in");

    // Exact @page & @media print CSS for 4R and Photo L
    const css4r = buildPhysicalPrintCss({
        mode: "Standard 4",
        paperSize: "4r",
        classNames: { page: "p_page", shell: "p_shell", printOnly: "p_printOnly" },
    });
    assert.ok(css4r.includes("size: 100mm 148mm; /* Enforces exact paper size */"));
    assert.ok(css4r.includes("margin: 0; /* Injects the perfect hardware bleed */"));
    assert.ok(css4r.includes("object-position: top left; print-color-adjust: exact; -webkit-print-color-adjust: exact;"));
    assert.ok(css4r.includes(".p_shell { display: none; }"));
    assert.ok(css4r.includes(".p_printOnly, .p_printOnly * { visibility: visible; }"));

    const cssPhotoLStd4 = buildPhysicalPrintCss({
        mode: "Standard 4",
        paperSize: "photo-l",
        classNames: { page: "p_page", shell: "p_shell", printOnly: "p_printOnly" },
    });
    assert.ok(cssPhotoLStd4.includes("size: 89mm 119mm; /* Enforces exact paper size */"));
    assert.ok(cssPhotoLStd4.includes("margin: 0.14in; /* Injects the perfect hardware bleed */"));
    assert.ok(cssPhotoLStd4.includes("object-position: center; print-color-adjust: exact; -webkit-print-color-adjust: exact;"));

    const cssPhotoLIg = buildPhysicalPrintCss({
        mode: "IG story",
        paperSize: "photo-l",
        classNames: { page: "p_page", shell: "p_shell", printOnly: "p_printOnly" },
    });
    assert.ok(cssPhotoLIg.includes("size: 89mm 119mm; /* Enforces exact paper size */"));
    assert.ok(cssPhotoLIg.includes("margin: 0 0.14in; /* Injects the perfect hardware bleed */"));
    assert.ok(cssPhotoLIg.includes("object-position: center;"));
});

test("composes 300 DPI PNG sheets with exact transforms, high-quality smoothing, bitmap cleanup, and HTMLImageElement fallback", async () => {
    const sourceBlob = new Blob([new Uint8Array([1, 2, 3])], { type: "image/jpeg" });

    // 1) 4R IG story (rotated 90° x 3)
    {
        const env = createMockBrowserEnvironment();
        const restore = env.install();
        try {
            const result = await composePhysicalPrintSheet({
                sourceBlob,
                mode: "IG story",
                paperSize: "4r",
            });

            assert.equal(result.width, 1181);
            assert.equal(result.height, 1748);
            assert.equal(result.blob.type, "image/png");
            assert.equal(env.getBitmapClosedCount(), 1);
            assert.equal(env.createdCanvases[0].initialWidth, 1181);
            assert.equal(env.createdCanvases[0].initialHeight, 1748);
            assert.equal(env.createdCanvases[0].smoothingEnabled, true);
            assert.equal(env.createdCanvases[0].smoothingQuality, "high");
            // Canvas backing store released after PNG creation
            assert.equal(env.createdCanvases[0].width, 0);
            assert.equal(env.createdCanvases[0].height, 0);

            assert.deepEqual(env.drawCalls, [
                { op: "fillRect", fillStyle: "#FFFFFF", x: 0, y: 0, w: 1181, h: 1748 },
                { op: "save" },
                { op: "translate", x: 1000, y: 50 },
                { op: "rotate", angle: Math.PI / 2 },
                { op: "drawImage", x: 0, y: 0, w: 547, h: 972 },
                { op: "restore" },
                { op: "save" },
                { op: "translate", x: 1000, y: 597 },
                { op: "rotate", angle: Math.PI / 2 },
                { op: "drawImage", x: 0, y: 0, w: 547, h: 972 },
                { op: "restore" },
                { op: "save" },
                { op: "translate", x: 1000, y: 1144 },
                { op: "rotate", angle: Math.PI / 2 },
                { op: "drawImage", x: 0, y: 0, w: 547, h: 972 },
                { op: "restore" },
            ]);
        } finally {
            restore();
        }
    }

    // 2) Photo L Standard 4 (upright x 2) + fallback when createImageBitmap rejects
    {
        const env = createMockBrowserEnvironment({ bitmapFails: true });
        const restore = env.install();
        try {
            const result = await composePhysicalPrintSheet({
                sourceBlob,
                mode: "Standard 4",
                paperSize: "photo-l",
            });

            assert.equal(result.width, 1051);
            assert.equal(result.height, 1406);
            assert.deepEqual(env.revokedObjectUrls, ["blob:mock-strip-url"]);
            assert.deepEqual(env.drawCalls, [
                { op: "fillRect", fillStyle: "#FFFFFF", x: 0, y: 0, w: 1051, h: 1406 },
                { op: "drawImage", x: 72, y: 24, w: 453, h: 1358 },
                { op: "drawImage", x: 525, y: 24, w: 453, h: 1358 },
            ]);
        } finally {
            restore();
        }
    }

    // 3) ImageBitmap is still closed even if drawImage throws
    {
        const env = createMockBrowserEnvironment({ drawThrows: true });
        const restore = env.install();
        try {
            await assert.rejects(
                () => composePhysicalPrintSheet({ sourceBlob, mode: "Standard 3", paperSize: "4r" }),
                /Simulated drawImage failure/,
            );
            assert.equal(env.getBitmapClosedCount(), 1);
        } finally {
            restore();
        }
    }

    // 4) Empty 0-byte blob fails fast before allocating canvas
    {
        const env = createMockBrowserEnvironment();
        const restore = env.install();
        try {
            await assert.rejects(
                () => composePhysicalPrintSheet({
                    sourceBlob: new Blob([], { type: "image/png" }),
                    mode: "Standard 3",
                    paperSize: "4r",
                }),
                /Could not decode the strip image/,
            );
            assert.equal(env.createdCanvases.length, 0);
        } finally {
            restore();
        }
    }
});

test("IndexedDB print job store handles 4R & Photo L roundtrips, readonly polling, TTL expiry, and legacy normalization", async () => {
    const idb = createMockIndexedDb();
    const origIdb = (globalThis as Record<string, unknown>).indexedDB;
    const origBroadcast = (globalThis as Record<string, unknown>).BroadcastChannel;
    (globalThis as Record<string, unknown>).indexedDB = idb.indexedDB;
    (globalThis as Record<string, unknown>).BroadcastChannel = MockBroadcastChannel;

    try {
        const pngBlob = new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: "image/png" });

        // Seed an expired record and a legacy record without paperSize
        idb.records.set("expired-job", {
            jobId: "expired-job",
            mode: "Standard 3",
            paperSize: "4r",
            blob: pngBlob,
            width: 1181,
            height: 1748,
            createdAt: Date.now() - 60 * 60 * 1000,
            expiresAt: Date.now() - 1000,
        });
        idb.records.set("legacy-v1-job", {
            jobId: "legacy-v1-job",
            mode: "Standard 4",
            blob: pngBlob,
            createdAt: Date.now(),
            expiresAt: Date.now() + 60_000,
        });

        // Save 4R and Photo L jobs; expired record is purged via cursor cleanup
        const saved4r = await savePhysicalPrintJob({
            jobId: "job-4r",
            mode: "Standard 3",
            paperSize: "4r",
            blob: pngBlob,
        });
        assert.equal(saved4r.width, 1181);
        assert.equal(saved4r.height, 1748);
        assert.equal(idb.records.has("expired-job"), false);

        const savedPhotoL = await savePhysicalPrintJob({
            jobId: "job-photol",
            mode: "IG story",
            paperSize: "photo-l",
            blob: pngBlob,
        });
        assert.equal(savedPhotoL.width, 1051);
        assert.equal(savedPhotoL.height, 1406);

        // Polling reads use readonly transactions (zero readwrite lock contention)
        idb.transactionModes.length = 0;
        const loaded4r = await getPhysicalPrintJob("job-4r");
        const loadedPhotoL = await getPhysicalPrintJob("job-photol");
        const loadedLegacy = await getPhysicalPrintJob("legacy-v1-job");
        const missing = await getPhysicalPrintJob("nonexistent-job");

        assert.deepEqual(idb.transactionModes, ["readonly", "readonly", "readonly", "readonly"]);
        assert.equal(loaded4r?.paperSize, "4r");
        assert.equal(loaded4r?.mode, "Standard 3");
        assert.equal(loaded4r?.width, 1181);
        assert.equal(loadedPhotoL?.paperSize, "photo-l");
        assert.equal(loadedPhotoL?.mode, "IG story");
        assert.equal(loadedPhotoL?.width, 1051);
        assert.equal(loadedLegacy?.paperSize, "4r");
        assert.equal(loadedLegacy?.width, 1181);
        assert.equal(missing, null);

        // Delete removes cleanly
        await deletePhysicalPrintJob("job-4r");
        assert.equal(await getPhysicalPrintJob("job-4r"), null);

        // BroadcastChannel notifies only matching jobId
        const received: PhysicalPrintJobBroadcastMessage[] = [];
        const unsubscribe = subscribePhysicalPrintJobs("job-photol", (msg) => received.push(msg));
        notifyPhysicalPrintJob({ type: "job-ready", jobId: "other-job" });
        notifyPhysicalPrintJob({ type: "job-ready", jobId: "job-photol" });
        notifyPhysicalPrintJob({ type: "job-failed", jobId: "job-photol" });
        unsubscribe();
        notifyPhysicalPrintJob({ type: "job-ready", jobId: "job-photol" });

        assert.deepEqual(received, [
            { type: "job-ready", jobId: "job-photol" },
            { type: "job-failed", jobId: "job-photol" },
        ]);
        assert.equal(PHYSICAL_PRINT_BROADCAST_CHANNEL, "snapstrip-physical-print");
    } finally {
        if (origIdb === undefined) {
            delete (globalThis as Record<string, unknown>).indexedDB;
        } else {
            (globalThis as Record<string, unknown>).indexedDB = origIdb;
        }
        if (origBroadcast === undefined) {
            delete (globalThis as Record<string, unknown>).BroadcastChannel;
        } else {
            (globalThis as Record<string, unknown>).BroadcastChannel = origBroadcast;
        }
        MockBroadcastChannel.registry.clear();
    }
});

test("startPhysicalPrintJob opens /print/[jobId] synchronously inside user gesture, hands off via IndexedDB, and cleans up on failure", async () => {
    const idb = createMockIndexedDb();
    const origIdb = (globalThis as Record<string, unknown>).indexedDB;
    (globalThis as Record<string, unknown>).indexedDB = idb.indexedDB;

    const sourceBlob = new Blob([new Uint8Array([1, 2, 3])], { type: "image/jpeg" });

    try {
        // 1) Happy path: window.open runs synchronously BEFORE async compose/toBlob completes
        {
            const events: string[] = [];
            const env = createMockBrowserEnvironment({
                composeDelayMs: 15,
                onEvent: (name) => events.push(name),
            });
            const restore = env.install();
            try {
                const receivedMessages: PhysicalPrintJobBroadcastMessage[] = [];
                const channel = new MockBroadcastChannel(PHYSICAL_PRINT_BROADCAST_CHANNEL);
                channel.onmessage = (e) => {
                    receivedMessages.push(e.data as PhysicalPrintJobBroadcastMessage);
                };

                const result = await startPhysicalPrintJob({
                    sourceBlob,
                    mode: "Standard 4",
                    paperSize: "4r",
                });
                channel.close();

                assert.ok(result.jobId);
                assert.equal(isValidPhysicalPrintJobId(result.jobId), true);
                assert.equal(result.width, 1181);
                assert.equal(result.height, 1748);
                assert.equal(env.openedUrls.length, 1);
                assert.equal(env.openedUrls[0].url, `/print/${result.jobId}`);
                assert.equal(env.openedUrls[0].target, "_blank");
                assert.equal(env.defaultPrintWindow.opener, null);
                assert.equal(env.defaultPrintWindow.closed, false);

                // Verify synchronous ordering: window.open happened FIRST before async bitmap decode / canvas toBlob
                assert.equal(events[0], `window:open:/print/${result.jobId}`);
                assert.equal(events[1], "bitmap:decode");
                assert.equal(events[2], "canvas:toBlob");

                // Job is persisted in IndexedDB and BroadcastChannel notified ready
                const storedJob = await getPhysicalPrintJob(result.jobId);
                assert.ok(storedJob);
                assert.equal(storedJob.mode, "Standard 4");
                assert.equal(storedJob.paperSize, "4r");
                assert.equal(storedJob.blob.type, "image/png");
                assert.deepEqual(receivedMessages, [{ type: "job-ready", jobId: result.jobId }]);
            } finally {
                restore();
            }
        }

        // 2) Popup blocked: throws immediately without wasting canvas composition
        {
            const events: string[] = [];
            const env = createMockBrowserEnvironment({
                openWindowResult: null,
                onEvent: (name) => events.push(name),
            });
            const restore = env.install();
            try {
                await assert.rejects(
                    () => startPhysicalPrintJob({ sourceBlob, mode: "Standard 3", paperSize: "4r" }),
                    /print tab was blocked/i,
                );
                assert.equal(env.createdCanvases.length, 0);
                assert.equal(events.length, 1);
                assert.ok(events[0].startsWith("window:open:/print/"));
            } finally {
                restore();
            }
        }

        // 3) Compose error: closes opened print tab, broadcasts job-failed, and rethrows
        {
            const env = createMockBrowserEnvironment({ drawThrows: true });
            const restore = env.install();
            try {
                const receivedMessages: PhysicalPrintJobBroadcastMessage[] = [];
                const channel = new MockBroadcastChannel(PHYSICAL_PRINT_BROADCAST_CHANNEL);
                channel.onmessage = (e) => {
                    receivedMessages.push(e.data as PhysicalPrintJobBroadcastMessage);
                };

                await assert.rejects(
                    () => startPhysicalPrintJob({ sourceBlob, mode: "IG story", paperSize: "photo-l" }),
                    /Simulated drawImage failure/,
                );
                channel.close();

                assert.equal(env.defaultPrintWindow.closed, true);
                assert.equal(receivedMessages.length, 1);
                assert.equal(receivedMessages[0].type, "job-failed");
            } finally {
                restore();
            }
        }

        // 4) IndexedDB write error: closes opened print tab, broadcasts job-failed, and rethrows
        {
            const env = createMockBrowserEnvironment();
            const restore = env.install();
            idb.failNextPut = new Error("Simulated IndexedDB QuotaExceededError");
            try {
                const receivedMessages: PhysicalPrintJobBroadcastMessage[] = [];
                const channel = new MockBroadcastChannel(PHYSICAL_PRINT_BROADCAST_CHANNEL);
                channel.onmessage = (e) => {
                    receivedMessages.push(e.data as PhysicalPrintJobBroadcastMessage);
                };

                await assert.rejects(
                    () => startPhysicalPrintJob({ sourceBlob, mode: "Standard 3", paperSize: "4r" }),
                    /QuotaExceededError/,
                );
                channel.close();

                assert.equal(env.defaultPrintWindow.closed, true);
                assert.equal(receivedMessages.length, 1);
                assert.equal(receivedMessages[0].type, "job-failed");
            } finally {
                restore();
            }
        }
    } finally {
        if (origIdb === undefined) {
            delete (globalThis as Record<string, unknown>).indexedDB;
        } else {
            (globalThis as Record<string, unknown>).indexedDB = origIdb;
        }
    }
});

test("Download page, Options admin print modal, and PrintJobPage preserve offline printing & independent QR interactivity", () => {
    const downloadView = fs.readFileSync(
        path.join(PROJECT_ROOT, "src/features/download/components/download-view.tsx"),
        "utf8",
    );
    assert.match(downloadView, /usePhysicalPrintAccess/);
    assert.match(downloadView, /<MobileDownload canUsePhysicalPrint=\{canUsePhysicalPrint\}/);
    assert.match(downloadView, /<TabletDownload canUsePhysicalPrint=\{canUsePhysicalPrint\}/);
    assert.match(downloadView, /<DesktopDownload canUsePhysicalPrint=\{canUsePhysicalPrint\}/);

    for (const file of [
        "src/features/download/components/desktop-download.tsx",
        "src/features/download/components/tablet-download.tsx",
        "src/features/download/components/mobile-download.tsx",
    ]) {
        const source = fs.readFileSync(path.join(PROJECT_ROOT, file), "utf8");
        assert.match(source, /isPhysicalPrintMode\(selectedMode\)/);
        assert.match(source, /startPhysicalPrintJob/);
        assert.match(source, /"Print Strip"/);
        // QR generation must remain completely independent of physicalPrintStatus
        const qrHandlerMatch = source.match(/const handleCreateQr = async \(\) => \{[\s\S]*?\n    \};/);
        assert.ok(qrHandlerMatch, `Expected handleCreateQr in ${file}`);
        assert.doesNotMatch(qrHandlerMatch[0], /physicalPrintStatus/);
    }

    const adminModal = fs.readFileSync(
        path.join(PROJECT_ROOT, "src/features/options/components/admin-print-upload-button.tsx"),
        "utf8",
    );
    assert.match(adminModal, /usePhysicalPrintAccess/);
    assert.match(adminModal, /Print Strip/);
    assert.match(adminModal, /"Standard 3", "Standard 4", "IG story"/);
    assert.match(adminModal, /startPhysicalPrintJob/);
    // Must not await arrayBuffer() before calling startPhysicalPrintJob (breaks Safari user gesture)
    assert.doesNotMatch(adminModal, /await uploadedFile\.arrayBuffer\(\)/);

    const printJobPage = fs.readFileSync(
        path.join(PROJECT_ROOT, "src/components/physical-print/print-job-page.tsx"),
        "utf8",
    );
    assert.match(printJobPage, /window\.print\(\)/);
    assert.match(printJobPage, /buildPhysicalPrintCss/);
    assert.match(printJobPage, /subscribePhysicalPrintJobs/);
    assert.match(printJobPage, /decoding="sync"/);
});
