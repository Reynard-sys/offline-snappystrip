"use client";

import { composePhysicalPrintSheet } from "@/lib/physical-print/compose-sheet";
import { createPhysicalPrintJobId } from "@/lib/physical-print/job-id";
import {
    notifyPhysicalPrintJob,
    savePhysicalPrintJob,
} from "@/lib/physical-print/job-store";
import {
    DEFAULT_PHYSICAL_PRINT_PAPER_SIZE,
    type PhysicalPrintMode,
    type PhysicalPrintPaperSize,
} from "@/lib/physical-print/layout";
import { hasNativeUsbCameraBridge, nativeUsbPrint } from "@/lib/camera/usb-camera-provider";

const blobToDataUrl = (blob: Blob) =>
    new Promise<string>((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = () => {
            if (typeof reader.result === "string") {
                resolve(reader.result);
                return;
            }

            reject(new Error("Could not encode print sheet for native printing."));
        };
        reader.onerror = () => reject(reader.error ?? new Error("Could not read print sheet."));
        reader.onabort = () => reject(new Error("Print sheet encoding was aborted."));
        reader.readAsDataURL(blob);
    });

const openPrintJobWindow = (jobId: string) => {
    const printWindow = window.open(`/print/${jobId}`, "_blank");

    if (!printWindow) {
        throw new Error("The print tab was blocked. Allow popups and try again.");
    }

    try {
        printWindow.opener = null;
    } catch {
        // Some embedded WebViews expose opener as read-only; ignore cleanly.
    }

    return printWindow;
};

export async function startPhysicalPrintJob({
    sourceBlob,
    mode,
    paperSize = DEFAULT_PHYSICAL_PRINT_PAPER_SIZE,
}: {
    sourceBlob: Blob;
    mode: PhysicalPrintMode;
    paperSize?: PhysicalPrintPaperSize;
}) {
    const hasUsbBridgeCandidate = typeof window !== "undefined" && Boolean(window.SnappyUSB);

    if (hasUsbBridgeCandidate) {
        const sheet = await composePhysicalPrintSheet({ sourceBlob, mode, paperSize });

        if (await hasNativeUsbCameraBridge()) {
            const dataUrl = await blobToDataUrl(sheet.blob);
            const didNativePrint = await nativeUsbPrint(dataUrl);

            if (didNativePrint) {
                return {
                    jobId: null,
                    mode,
                    paperSize,
                    width: sheet.width,
                    height: sheet.height,
                };
            }
        }

        const jobId = createPhysicalPrintJobId();
        const printWindow = openPrintJobWindow(jobId);

        try {
            await savePhysicalPrintJob({
                jobId,
                mode,
                paperSize,
                blob: sheet.blob,
            });
            notifyPhysicalPrintJob({ type: "job-ready", jobId });
        } catch (error) {
            notifyPhysicalPrintJob({ type: "job-failed", jobId });
            try {
                printWindow.close();
            } catch {
            }
            throw error;
        }

        return {
            jobId,
            mode,
            paperSize,
            width: sheet.width,
            height: sheet.height,
        };
    }

    // Open the /print/[jobId] tab synchronously inside the user gesture so macOS Safari,
    // Chromium, and Electron never block it as an unsolicited popup while the 300 DPI PNG composes.
    const jobId = createPhysicalPrintJobId();
    const printWindow = openPrintJobWindow(jobId);

    try {
        const sheet = await composePhysicalPrintSheet({ sourceBlob, mode, paperSize });

        await savePhysicalPrintJob({
            jobId,
            mode,
            paperSize,
            blob: sheet.blob,
        });
        notifyPhysicalPrintJob({ type: "job-ready", jobId });

        return {
            jobId,
            mode,
            paperSize,
            width: sheet.width,
            height: sheet.height,
        };
    } catch (error) {
        notifyPhysicalPrintJob({ type: "job-failed", jobId });
        try {
            printWindow.close();
        } catch {
        }
        throw error;
    }
}
