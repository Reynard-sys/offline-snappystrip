"use client";

import { composePhysicalPrintSheet } from "@/lib/physical-print/compose-sheet";
import { createPhysicalPrintJobId } from "@/lib/physical-print/job-id";
import { savePhysicalPrintJob } from "@/lib/physical-print/job-store";
import {
    DEFAULT_PHYSICAL_PRINT_PAPER_SIZE,
    type PhysicalPrintMode,
    type PhysicalPrintPaperSize,
} from "@/lib/physical-print/layout";
import { hasNativeUsbCameraBridge, nativeUsbPrint } from "@/lib/camera/usb-camera-provider";

export async function startPhysicalPrintJob({
    sourceBlob,
    mode,
    paperSize = DEFAULT_PHYSICAL_PRINT_PAPER_SIZE,
}: {
    sourceBlob: Blob;
    mode: PhysicalPrintMode;
    paperSize?: PhysicalPrintPaperSize;
}) {
    const sheet = await composePhysicalPrintSheet({ sourceBlob, mode, paperSize });

    if (await hasNativeUsbCameraBridge()) {
        const reader = new FileReader();
        reader.readAsDataURL(sheet.blob);
        const dataUrl = await new Promise<string>((resolve) => {
            reader.onloadend = () => resolve(reader.result as string);
        });

        const didNativePrint = await nativeUsbPrint(dataUrl);
        if (didNativePrint) return;
    }

    const jobId = createPhysicalPrintJobId();
    const printWindow = window.open(`/print/${jobId}`, "_blank");

    if (!printWindow) {
        throw new Error("The print tab was blocked. Allow popups and try again.");
    }

    await savePhysicalPrintJob({
        jobId,
        mode,
        paperSize,
        blob: sheet.blob,
    });
}
