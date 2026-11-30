"use client";

/* eslint-disable @next/next/no-img-element */

import { useEffect, useRef, useState } from "react";
import {
    deletePhysicalPrintJob,
    getPhysicalPrintJob,
    type PhysicalPrintJob,
} from "@/lib/physical-print/job-store";
import { PHYSICAL_PRINT_SHEETS, getPhysicalPrintMargin } from "@/lib/physical-print/layout";
import { createObjectUrl, revokeObjectUrl } from "@/lib/object-url";
import styles from "./print-job-page.module.css";

type LoadState = "preparing" | "ready" | "missing" | "error";

const POLL_INTERVAL_MS = 250;
const POLL_TIMEOUT_MS = 15_000;

const PAPER_LABELS: Record<string, string> = {
    "4r": "4R",
    "photo-l": "Photo L",
};

export default function PrintJobPage({ jobId }: { jobId: string }) {
    const [loadState, setLoadState] = useState<LoadState>("preparing");
    const [job, setJob] = useState<PhysicalPrintJob | null>(null);
    const [previewUrl, setPreviewUrl] = useState("");
    const [isImageReady, setIsImageReady] = useState(false);
    const styleRef = useRef<HTMLStyleElement | null>(null);

    // Inject dynamic print styles when the job loads so @page matches paper size & hardware bleed
    useEffect(() => {
        if (!job) return;

        const sheet = PHYSICAL_PRINT_SHEETS[job.paperSize];
        const w = sheet.physicalWidth;
        const h = sheet.physicalHeight;
        const margin = getPhysicalPrintMargin(job.mode, job.paperSize);
        const objectPosition = job.paperSize === "4r" ? "top left" : "center";

        const css = [
            `@page {`,
            `  size: ${w} ${h}; /* Enforces exact paper size */`,
            `  margin: ${margin}; /* Injects the perfect hardware bleed */`,
            `}`,
            `@media print {`,
            `  @page {`,
            `    size: ${w} ${h}; /* Enforces exact paper size */`,
            `    margin: ${margin}; /* Injects the perfect hardware bleed */`,
            `  }`,
            `  html, body { width: 100%; height: 100%; margin: 0; padding: 0; background: #fff; }`,
            `  body * { visibility: hidden; }`,
            `  .${styles.page} { min-height: 0; width: 100%; height: 100%; margin: 0; padding: 0; background: #fff; display: block; overflow: hidden; }`,
            `  .${styles.shell} { display: none; }`,
            `  .${styles.printOnly}, .${styles.printOnly} * { visibility: visible; }`,
            `  .${styles.printOnly} { display: block; position: fixed; inset: 0; width: 100%; height: 100%; background: #fff; }`,
            `  .${styles.printOnly} img { display: block; width: 100%; height: 100%; object-fit: contain; object-position: ${objectPosition}; print-color-adjust: exact; -webkit-print-color-adjust: exact; }`,
            `}`,
        ].join("\n");

        const el = document.createElement("style");
        el.textContent = css;
        document.head.appendChild(el);
        styleRef.current = el;

        return () => {
            el.remove();
            styleRef.current = null;
        };
    }, [job]);

    useEffect(() => {
        let cancelled = false;
        let objectUrl = "";

        const loadJob = async () => {
            const startedAt = Date.now();

            while (!cancelled && Date.now() - startedAt < POLL_TIMEOUT_MS) {
                const nextJob = await getPhysicalPrintJob(jobId);

                if (nextJob) {
                    objectUrl = createObjectUrl(nextJob.blob);
                    if (cancelled) {
                        revokeObjectUrl(objectUrl);
                        return;
                    }

                    setJob(nextJob);
                    setPreviewUrl(objectUrl);
                    setLoadState("ready");
                    return;
                }

                await new Promise((resolve) => window.setTimeout(resolve, POLL_INTERVAL_MS));
            }

            if (!cancelled) {
                setLoadState("missing");
            }
        };

        loadJob().catch(() => {
            if (!cancelled) setLoadState("error");
        });

        return () => {
            cancelled = true;
            if (objectUrl) revokeObjectUrl(objectUrl);
        };
    }, [jobId]);

    const handlePrint = () => {
        if (!previewUrl || !isImageReady) return;
        window.print();
    };

    const handleClose = async () => {
        await deletePhysicalPrintJob(jobId).catch(() => undefined);
        window.close();
    };

    const paperLabel = job ? (PAPER_LABELS[job.paperSize] ?? job.paperSize) : "4R";
    const paperNote = job
        ? `${PHYSICAL_PRINT_SHEETS[job.paperSize].physicalWidth} x ${PHYSICAL_PRINT_SHEETS[job.paperSize].physicalHeight}`
        : "";

    const title =
        loadState === "ready"
            ? `Print ${paperLabel}`
            : loadState === "preparing"
                ? `Preparing your ${paperLabel}`
                : "Print job unavailable";
    const copy =
        loadState === "ready"
            ? `Select ${paperLabel} (${paperNote}) paper, use 100% or actual size, turn off headers and footers, and choose borderless printing when your printer supports it.`
            : loadState === "preparing"
                ? "Keep this tab open. The download tab is preparing the print sheet."
                : "This print job is missing or expired. Return to the download page and try again.";

    return (
        <main className={styles.page}>
            <div className={styles.shell}>
                <div className={styles.previewWrap}>
                    {previewUrl ? (
                        <img
                            src={previewUrl}
                            alt={`${job?.mode ?? "Snapstrip"} ${paperLabel} print sheet`}
                            className={styles.previewImage}
                            onLoad={() => setIsImageReady(true)}
                        />
                    ) : null}
                </div>
                <section className={styles.panel}>
                    <h1 className={styles.title}>{title}</h1>
                    <p className={styles.copy}>{copy}</p>
                    <div className={styles.actions}>
                        <button
                            type="button"
                            onClick={handlePrint}
                            disabled={loadState !== "ready" || !isImageReady}
                            className={styles.button}
                        >
                            Print {paperLabel}
                        </button>
                        <button
                            type="button"
                            onClick={handleClose}
                            className={styles.secondaryButton}
                        >
                            Close Tab
                        </button>
                    </div>
                </section>
            </div>
            {previewUrl ? (
                <div className={styles.printOnly} aria-hidden="true">
                    <img src={previewUrl} alt="" />
                </div>
            ) : null}
        </main>
    );
}

