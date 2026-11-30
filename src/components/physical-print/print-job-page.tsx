"use client";

/* eslint-disable @next/next/no-img-element */

import { useEffect, useRef, useState } from "react";
import {
    deletePhysicalPrintJob,
    getPhysicalPrintJob,
    subscribePhysicalPrintJobs,
    type PhysicalPrintJob,
} from "@/lib/physical-print/job-store";
import {
    buildPhysicalPrintCss,
    getPhysicalPrintPaperDimensions,
    getPhysicalPrintPaperLabel,
} from "@/lib/physical-print/print-css";
import { createObjectUrl, revokeObjectUrl } from "@/lib/object-url";
import styles from "./print-job-page.module.css";

type LoadState = "preparing" | "ready" | "missing" | "error";

const POLL_INTERVAL_MS = 250;
const POLL_TIMEOUT_MS = 15_000;

export default function PrintJobPage({ jobId }: { jobId: string }) {
    const [loadState, setLoadState] = useState<LoadState>("preparing");
    const [job, setJob] = useState<PhysicalPrintJob | null>(null);
    const [previewUrl, setPreviewUrl] = useState("");
    const [isImageReady, setIsImageReady] = useState(false);
    const styleRef = useRef<HTMLStyleElement | null>(null);
    const previewImgRef = useRef<HTMLImageElement | null>(null);

    // Inject dynamic print styles when the job loads so @page matches paper size & hardware bleed
    useEffect(() => {
        if (!job) return;

        const css = buildPhysicalPrintCss({
            mode: job.mode,
            paperSize: job.paperSize,
            classNames: {
                page: styles.page,
                shell: styles.shell,
                printOnly: styles.printOnly,
            },
        });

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
        let failedBySender = false;
        let objectUrl = "";
        let wakeSleep: (() => void) | null = null;
        let sleepTimer: number | null = null;

        const clearWake = () => {
            if (sleepTimer !== null) {
                window.clearTimeout(sleepTimer);
                sleepTimer = null;
            }
            wakeSleep = null;
        };

        const waitForNextAttempt = () =>
            new Promise<void>((resolve) => {
                wakeSleep = () => {
                    clearWake();
                    resolve();
                };
                sleepTimer = window.setTimeout(() => {
                    clearWake();
                    resolve();
                }, POLL_INTERVAL_MS);
            });

        const unsubscribe = subscribePhysicalPrintJobs(jobId, (message) => {
            if (message.type === "job-failed") {
                failedBySender = true;
            }
            wakeSleep?.();
        });

        const loadJob = async () => {
            const startedAt = Date.now();
            let hadStorageError = false;

            while (!cancelled && Date.now() - startedAt < POLL_TIMEOUT_MS) {
                if (failedBySender) {
                    setLoadState("error");
                    return;
                }

                let nextJob: PhysicalPrintJob | null = null;
                try {
                    nextJob = await getPhysicalPrintJob(jobId);
                    hadStorageError = false;
                } catch {
                    hadStorageError = true;
                }

                if (nextJob) {
                    objectUrl = createObjectUrl(nextJob.blob);
                    if (cancelled) {
                        revokeObjectUrl(objectUrl);
                        return;
                    }

                    setIsImageReady(false);
                    setJob(nextJob);
                    setPreviewUrl(objectUrl);
                    setLoadState("ready");
                    return;
                }

                if (failedBySender) {
                    setLoadState("error");
                    return;
                }

                await waitForNextAttempt();
            }

            if (!cancelled) {
                setLoadState(failedBySender || hadStorageError ? "error" : "missing");
            }
        };

        loadJob().catch(() => {
            if (!cancelled) setLoadState("error");
        });

        return () => {
            cancelled = true;
            unsubscribe();
            clearWake();
            if (objectUrl) revokeObjectUrl(objectUrl);
        };
    }, [jobId]);

    useEffect(() => {
        if (!previewUrl) return;

        const img = previewImgRef.current;
        if (!img || !img.complete || img.naturalWidth === 0) return;

        let cancelled = false;
        const markReady = () => {
            if (!cancelled) setIsImageReady(true);
        };

        if (typeof img.decode === "function") {
            img.decode().then(markReady, markReady);
        } else {
            queueMicrotask(markReady);
        }

        return () => {
            cancelled = true;
        };
    }, [previewUrl]);

    const handlePrint = () => {
        if (!previewUrl || !isImageReady) return;
        window.print();
    };

    const handleClose = async () => {
        await deletePhysicalPrintJob(jobId).catch(() => undefined);
        window.close();
    };

    const paperLabel = job ? getPhysicalPrintPaperLabel(job.paperSize) : "4R";
    const paperNote = job ? getPhysicalPrintPaperDimensions(job.paperSize) : "";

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
                            ref={previewImgRef}
                            src={previewUrl}
                            alt={`${job?.mode ?? "Snapstrip"} ${paperLabel} print sheet`}
                            className={styles.previewImage}
                            onLoad={() => setIsImageReady(true)}
                            onError={() => {
                                setIsImageReady(false);
                                setLoadState("error");
                            }}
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
                    <img src={previewUrl} alt="" decoding="sync" />
                </div>
            ) : null}
        </main>
    );
}
