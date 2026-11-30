"use client";

import {
    DEFAULT_PHYSICAL_PRINT_PAPER_SIZE,
    PHYSICAL_PRINT_SHEETS,
    isPhysicalPrintMode,
    isPhysicalPrintPaperSize,
    type PhysicalPrintMode,
    type PhysicalPrintPaperSize,
} from "@/lib/physical-print/layout";

const DB_NAME = "snapstrip-physical-print";
const DB_VERSION = 2;
const STORE_NAME = "print-jobs";
const JOB_TTL_MS = 30 * 60 * 1000;

export const PHYSICAL_PRINT_BROADCAST_CHANNEL = "snapstrip-physical-print";

export type PhysicalPrintJob = {
    jobId: string;
    mode: PhysicalPrintMode;
    paperSize: PhysicalPrintPaperSize;
    blob: Blob;
    width: number;
    height: number;
    createdAt: number;
    expiresAt: number;
};

export type PhysicalPrintJobBroadcastMessage = {
    type: "job-ready" | "job-failed";
    jobId: string;
};

const getIndexedDbFactory = (): IDBFactory | null => {
    if (typeof globalThis === "undefined" || !("indexedDB" in globalThis)) {
        return null;
    }

    return globalThis.indexedDB ?? null;
};

const requestToPromise = <T>(request: IDBRequest<T>) =>
    new Promise<T>((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed."));
    });

const transactionToPromise = (transaction: IDBTransaction) =>
    new Promise<void>((resolve, reject) => {
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error ?? new Error("IndexedDB transaction failed."));
        transaction.onabort = () => reject(transaction.error ?? new Error("IndexedDB transaction aborted."));
    });

const openDatabase = async () =>
    new Promise<IDBDatabase>((resolve, reject) => {
        const idb = getIndexedDbFactory();

        if (!idb) {
            reject(new Error("Browser storage is not available."));
            return;
        }

        const request = idb.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = () => {
            const database = request.result;

            if (!database.objectStoreNames.contains(STORE_NAME)) {
                database.createObjectStore(STORE_NAME, { keyPath: "jobId" });
            }
        };
        request.onblocked = () => {
            reject(new Error("Print storage is temporarily blocked by another tab."));
        };
        request.onsuccess = () => {
            const database = request.result;
            database.onversionchange = () => {
                database.close();
            };
            resolve(database);
        };
        request.onerror = () => reject(request.error ?? new Error("Could not open print storage."));
    });

const cleanupExpiredJobs = async (database: IDBDatabase) => {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);
    const now = Date.now();
    const completion = transactionToPromise(transaction);

    if (typeof store.openCursor === "function") {
        const cursorRequest = store.openCursor();

        cursorRequest.onsuccess = () => {
            const cursor = cursorRequest.result;
            if (!cursor) return;

            const value = cursor.value as Partial<PhysicalPrintJob> | undefined;
            if (!value || typeof value.expiresAt !== "number" || value.expiresAt <= now) {
                cursor.delete();
            }

            cursor.continue();
        };

        await completion;
        return;
    }

    const fallbackCleanup = requestToPromise<PhysicalPrintJob[]>(store.getAll()).then((jobs) => {
        for (const job of jobs) {
            if (typeof job.expiresAt !== "number" || job.expiresAt <= now) {
                store.delete(job.jobId);
            }
        }
    });

    await Promise.all([fallbackCleanup, completion]);
};

const normalizeStoredJob = (rawJob: unknown): PhysicalPrintJob | null => {
    if (!rawJob || typeof rawJob !== "object") return null;

    const candidate = rawJob as Partial<PhysicalPrintJob>;
    const blob = candidate.blob;
    const isBlobLike = Boolean(
        blob
        && typeof blob === "object"
        && (blob instanceof Blob || (typeof (blob as Blob).size === "number" && typeof (blob as Blob).type === "string")),
    );

    if (
        typeof candidate.jobId !== "string"
        || typeof candidate.mode !== "string"
        || !isPhysicalPrintMode(candidate.mode)
        || !isBlobLike
        || typeof candidate.expiresAt !== "number"
    ) {
        return null;
    }

    const paperSize = typeof candidate.paperSize === "string" && isPhysicalPrintPaperSize(candidate.paperSize)
        ? candidate.paperSize
        : DEFAULT_PHYSICAL_PRINT_PAPER_SIZE;
    const sheet = PHYSICAL_PRINT_SHEETS[paperSize];

    return {
        jobId: candidate.jobId,
        mode: candidate.mode,
        paperSize,
        blob: blob as Blob,
        width: typeof candidate.width === "number" && candidate.width > 0 ? candidate.width : sheet.width,
        height: typeof candidate.height === "number" && candidate.height > 0 ? candidate.height : sheet.height,
        createdAt: typeof candidate.createdAt === "number" ? candidate.createdAt : Date.now(),
        expiresAt: candidate.expiresAt,
    };
};

export function notifyPhysicalPrintJob(message: PhysicalPrintJobBroadcastMessage) {
    if (typeof globalThis === "undefined" || typeof globalThis.BroadcastChannel !== "function") {
        return;
    }

    try {
        const channel = new globalThis.BroadcastChannel(PHYSICAL_PRINT_BROADCAST_CHANNEL);
        channel.postMessage(message);
        channel.close();
    } catch {
        // Ignore broadcast failures; IndexedDB polling handles cross-tab handoff.
    }
}

export function subscribePhysicalPrintJobs(
    jobId: string,
    listener: (message: PhysicalPrintJobBroadcastMessage) => void,
): () => void {
    if (typeof globalThis === "undefined" || typeof globalThis.BroadcastChannel !== "function") {
        return () => undefined;
    }

    try {
        const channel = new globalThis.BroadcastChannel(PHYSICAL_PRINT_BROADCAST_CHANNEL);
        channel.onmessage = (event: MessageEvent<unknown>) => {
            const data = event.data as Partial<PhysicalPrintJobBroadcastMessage> | null;
            if (
                !data
                || data.jobId !== jobId
                || (data.type !== "job-ready" && data.type !== "job-failed")
            ) {
                return;
            }

            listener({ type: data.type, jobId: data.jobId });
        };

        return () => {
            channel.onmessage = null;
            channel.close();
        };
    } catch {
        return () => undefined;
    }
}

export async function savePhysicalPrintJob({
    jobId,
    mode,
    paperSize,
    blob,
}: {
    jobId: string;
    mode: PhysicalPrintMode;
    paperSize: PhysicalPrintPaperSize;
    blob: Blob;
}) {
    const database = await openDatabase();
    const sheet = PHYSICAL_PRINT_SHEETS[paperSize];

    try {
        await cleanupExpiredJobs(database);

        const now = Date.now();
        const job: PhysicalPrintJob = {
            jobId,
            mode,
            paperSize,
            blob,
            width: sheet.width,
            height: sheet.height,
            createdAt: now,
            expiresAt: now + JOB_TTL_MS,
        };
        const transaction = database.transaction(STORE_NAME, "readwrite");
        const completion = transactionToPromise(transaction);
        const writeRequest = requestToPromise(transaction.objectStore(STORE_NAME).put(job));

        await Promise.all([writeRequest, completion]);

        return job;
    } finally {
        database.close();
    }
}

export async function getPhysicalPrintJob(jobId: string) {
    const database = await openDatabase();

    try {
        const transaction = database.transaction(STORE_NAME, "readonly");
        const rawJob = await requestToPromise<unknown>(
            transaction.objectStore(STORE_NAME).get(jobId),
        );

        const job = normalizeStoredJob(rawJob);

        if (!job) return null;

        if (job.expiresAt <= Date.now()) {
            void deletePhysicalPrintJob(jobId).catch(() => undefined);
            return null;
        }

        return job;
    } finally {
        database.close();
    }
}

export async function deletePhysicalPrintJob(jobId: string) {
    const database = await openDatabase();

    try {
        const transaction = database.transaction(STORE_NAME, "readwrite");
        const completion = transactionToPromise(transaction);
        const deleteRequest = requestToPromise(transaction.objectStore(STORE_NAME).delete(jobId));

        await Promise.all([deleteRequest, completion]);
    } finally {
        database.close();
    }
}
