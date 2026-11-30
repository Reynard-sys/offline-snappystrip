"use client";

import { PHYSICAL_PRINT_SHEETS, type PhysicalPrintMode, type PhysicalPrintPaperSize } from "@/lib/physical-print/layout";

const DB_NAME = "snapstrip-physical-print";
const DB_VERSION = 2;
const STORE_NAME = "print-jobs";
const JOB_TTL_MS = 30 * 60 * 1000;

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

const requestToPromise = <T>(request: IDBRequest<T>) =>
    new Promise<T>((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed."));
    });

const openDatabase = async () =>
    new Promise<IDBDatabase>((resolve, reject) => {
        if (!("indexedDB" in window)) {
            reject(new Error("Browser storage is not available."));
            return;
        }

        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = () => {
            const database = request.result;

            if (!database.objectStoreNames.contains(STORE_NAME)) {
                database.createObjectStore(STORE_NAME, { keyPath: "jobId" });
            }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error ?? new Error("Could not open print storage."));
    });

const cleanupExpiredJobs = async (database: IDBDatabase) => {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);
    const jobs = await requestToPromise<PhysicalPrintJob[]>(store.getAll());
    const now = Date.now();

    await Promise.all(
        jobs
            .filter((job) => job.expiresAt <= now)
            .map((job) => requestToPromise(store.delete(job.jobId))),
    );
};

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

        await requestToPromise(transaction.objectStore(STORE_NAME).put(job));

        return job;
    } finally {
        database.close();
    }
}

export async function getPhysicalPrintJob(jobId: string) {
    const database = await openDatabase();

    try {
        await cleanupExpiredJobs(database);

        const transaction = database.transaction(STORE_NAME, "readonly");
        const job = await requestToPromise<PhysicalPrintJob | undefined>(
            transaction.objectStore(STORE_NAME).get(jobId),
        );

        if (!job || job.expiresAt <= Date.now()) return null;

        return job;
    } finally {
        database.close();
    }
}

export async function deletePhysicalPrintJob(jobId: string) {
    const database = await openDatabase();

    try {
        const transaction = database.transaction(STORE_NAME, "readwrite");

        await requestToPromise(transaction.objectStore(STORE_NAME).delete(jobId));
    } finally {
        database.close();
    }
}
