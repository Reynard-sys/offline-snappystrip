"use client";

import { useEffect, useRef, useState } from "react";
import { usePhysicalPrintAccess } from "@/hooks/use-physical-print-access";
import { isAcceptedImageFile } from "@/lib/accepted-image-file";
import { startPhysicalPrintJob } from "@/lib/physical-print/start-print-job";
import {
    DEFAULT_PHYSICAL_PRINT_PAPER_SIZE,
    type PhysicalPrintMode,
    type PhysicalPrintPaperSize,
} from "@/lib/physical-print/layout";
import { Printer, X, Upload, ChevronRight } from "lucide-react";

type PrintStatus = "idle" | "preparing" | "error";

const isPrintableImageFile = (file: File) =>
    file.type.startsWith("image/") || isAcceptedImageFile(file);

export default function AdminPrintUploadButton() {
    const canUsePhysicalPrint = usePhysicalPrintAccess();

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [selectedMode, setSelectedMode] = useState<PhysicalPrintMode | null>(null);
    const [selectedPaperSize, setSelectedPaperSize] = useState<PhysicalPrintPaperSize>(DEFAULT_PHYSICAL_PRINT_PAPER_SIZE);
    const [uploadedFile, setUploadedFile] = useState<File | null>(null);
    const [printStatus, setPrintStatus] = useState<PrintStatus>("idle");
    const [isDragging, setIsDragging] = useState(false);

    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (!isModalOpen) return;

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape" && printStatus !== "preparing") {
                setIsModalOpen(false);
                setSelectedMode(null);
                setSelectedPaperSize(DEFAULT_PHYSICAL_PRINT_PAPER_SIZE);
                setUploadedFile(null);
                setPrintStatus("idle");
                setIsDragging(false);
                if (fileInputRef.current) {
                    fileInputRef.current.value = "";
                }
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [isModalOpen, printStatus]);

    if (!canUsePhysicalPrint) return null;

    const resetModal = () => {
        setSelectedMode(null);
        setSelectedPaperSize(DEFAULT_PHYSICAL_PRINT_PAPER_SIZE);
        setUploadedFile(null);
        setPrintStatus("idle");
        setIsDragging(false);
        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
    };

    const openModal = () => {
        resetModal();
        setIsModalOpen(true);
    };

    const closeModal = () => {
        setIsModalOpen(false);
        resetModal();
    };

    const handleFileChange = (file: File | null) => {
        if (!file) return;
        if (!isPrintableImageFile(file)) {
            setPrintStatus("error");
            return;
        }
        setUploadedFile(file);
        setPrintStatus("idle");
    };

    const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0] ?? null;
        handleFileChange(file);
        event.target.value = "";
    };

    const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        setIsDragging(false);
        const file = event.dataTransfer.files?.[0] ?? null;
        if (file) {
            handleFileChange(file);
        }
    };

    const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        setIsDragging(true);
    };

    const handleDragLeave = () => {
        setIsDragging(false);
    };

    const handlePrint = async () => {
        if (!uploadedFile || !selectedMode || printStatus === "preparing") return;

        setPrintStatus("preparing");

        try {
            // Preserve synchronous user gesture so window.open inside startPhysicalPrintJob
            // is never blocked by macOS Safari / Chromium popup blockers.
            const sourceBlob = uploadedFile.type
                ? uploadedFile
                : uploadedFile.slice(0, uploadedFile.size, "image/png");

            await startPhysicalPrintJob({ sourceBlob, mode: selectedMode, paperSize: selectedPaperSize });
            setPrintStatus("idle");
            closeModal();
        } catch (error) {
            console.error("Admin print upload failed:", error);
            setPrintStatus("error");
        }
    };

    const canPrint = !!uploadedFile && !!selectedMode && printStatus !== "preparing";

    return (
        <>
            {/* Print Strip trigger button — styled to match CollabButton */}
            <button
                id="admin-print-strip-button"
                type="button"
                onClick={openModal}
                aria-label="Open print strip upload"
                className="z-2 w-[calc(344/412*100vw)] md:w-[calc(481/834*100vw)] lg:w-[calc(481/1440*var(--dw))] h-[calc(67/412*100vw)] md:h-[calc(67/834*100vw)] lg:h-[calc(80/1440*var(--dw))] px-[calc(24/412*100vw)] md:px-[calc(20/834*100vw)] lg:px-[calc(24/1440*var(--dw))] py-[calc(12/412*100vw)] md:py-[calc(12/834*100vw)] lg:py-[calc(12/1440*var(--dw))] rounded-[calc(8/412*100vw)] md:rounded-[calc(8/834*100vw)] lg:rounded-[calc(8/1440*var(--dw))] bg-[#2D4A7A] shadow-[4px_4px_0px_0px_rgba(45,74,122,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_rgba(45,74,122,1),inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)] md:shadow-[4px_4px_0px_0px_rgba(45,74,122,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] outline outline-[calc(1/412*100vw)] sm:outline-[calc(1.5/412*100vw)] md:outline-[calc(1/834*100vw)] lg:outline-[calc(1/1440*var(--dw))] outline-offset-[-1px] outline-stone-700 inline-flex justify-center items-center gap-[calc(8/412*100vw)] md:gap-[calc(8/834*100vw)] lg:gap-[calc(8/1440*var(--dw))] hover:brightness-110 transition-[filter] duration-150 cursor-pointer"
            >
                <Printer
                    className="text-white shrink-0"
                    style={{
                        width: "calc(18/412*100vw)",
                        height: "calc(18/412*100vw)",
                    }}
                    aria-hidden="true"
                />
                <h3 className="font-happy text-[calc(20/412*100vw)] md:text-[calc(24/834*100vw)] lg:text-[calc(24/1440*var(--dw))] font-normal leading-8 text-white [-webkit-text-stroke:calc(1/412*100vw)_#4F4448] md:[-webkit-text-stroke:calc(1/834*100vw)_#4F4448] lg:[-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448]">
                    Print Strip
                </h3>
            </button>

            {/* Modal */}
            {isModalOpen && (
                <div
                    id="admin-print-upload-modal"
                    className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) closeModal();
                    }}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-label="Print Strip Upload"
                        className="w-[calc(370/412*100vw)] md:w-[calc(560/834*100vw)] lg:w-[calc(520/1440*var(--dw))] bg-slate-100 border border-[#3b3538] rounded-[calc(8/412*100vw)] md:rounded-[calc(8/834*100vw)] lg:rounded-[calc(8/1440*var(--dw))] overflow-hidden relative flex flex-col shadow-[0px_0px_4px_0px_rgba(0,0,0,0.50)]"
                    >
                        {/* Header */}
                        <div className="flex items-center justify-between px-[calc(20/412*100vw)] md:px-[calc(28/834*100vw)] lg:px-[calc(28/1440*var(--dw))] pt-[calc(20/412*100vw)] md:pt-[calc(24/834*100vw)] lg:pt-[calc(24/1440*var(--dw))] pb-[calc(12/412*100vw)] md:pb-[calc(16/834*100vw)] lg:pb-[calc(16/1440*var(--dw))]">
                            <div className="flex items-center gap-[calc(8/412*100vw)] md:gap-[calc(10/834*100vw)] lg:gap-[calc(10/1440*var(--dw))]">
                                <Printer
                                    className="text-[#2D4A7A] shrink-0"
                                    style={{ width: "calc(20/412*100vw)", height: "calc(20/412*100vw)" }}
                                    aria-hidden="true"
                                />
                                <h2 className="font-quicksand font-bold text-[calc(16/412*100vw)] md:text-[calc(18/834*100vw)] lg:text-[calc(18/1440*var(--dw))] text-[#2D4A7A] leading-tight">
                                    Print Strip
                                </h2>
                            </div>
                            <button
                                id="admin-print-modal-close"
                                type="button"
                                onClick={closeModal}
                                aria-label="Close modal"
                                className="text-[#4F4448] hover:text-black transition-colors cursor-pointer"
                            >
                                <X
                                    style={{ width: "calc(20/412*100vw)", height: "calc(20/412*100vw)" }}
                                    aria-hidden="true"
                                />
                            </button>
                        </div>

                        {/* Divider */}
                        <div className="w-full h-px bg-[#3b3538]/20" />

                        {/* Body */}
                        <div className="flex flex-col gap-[calc(16/412*100vw)] md:gap-[calc(20/834*100vw)] lg:gap-[calc(20/1440*var(--dw))] px-[calc(20/412*100vw)] md:px-[calc(28/834*100vw)] lg:px-[calc(28/1440*var(--dw))] py-[calc(20/412*100vw)] md:py-[calc(24/834*100vw)] lg:py-[calc(24/1440*var(--dw))]">

                            {/* Step 1: Mode selector */}
                            <div className="flex flex-col gap-[calc(8/412*100vw)] md:gap-[calc(10/834*100vw)] lg:gap-[calc(10/1440*var(--dw))]">
                                <p className="font-quicksand font-semibold text-[calc(12/412*100vw)] md:text-[calc(13/834*100vw)] lg:text-[calc(13/1440*var(--dw))] text-[#4F4448] uppercase tracking-wider">
                                    1. Select Format
                                </p>
                                <div className="flex gap-[calc(10/412*100vw)] md:gap-[calc(12/834*100vw)] lg:gap-[calc(12/1440*var(--dw))]">
                                    {(["Standard 3", "Standard 4", "IG story"] as PhysicalPrintMode[]).map((mode) => (
                                        <button
                                            key={mode}
                                            id={`admin-print-mode-${mode.replace(" ", "-").toLowerCase()}`}
                                            type="button"
                                            onClick={() => {
                                                setSelectedMode(mode);
                                                if (printStatus === "error") {
                                                    setPrintStatus("idle");
                                                }
                                            }}
                                            aria-pressed={selectedMode === mode}
                                            className={`flex-1 py-[calc(10/412*100vw)] md:py-[calc(12/834*100vw)] lg:py-[calc(12/1440*var(--dw))] rounded-[calc(6/412*100vw)] md:rounded-[calc(6/834*100vw)] lg:rounded-[calc(6/1440*var(--dw))] border font-quicksand font-bold text-[calc(13/412*100vw)] md:text-[calc(14/834*100vw)] lg:text-[calc(14/1440*var(--dw))] transition-colors cursor-pointer ${
                                                selectedMode === mode
                                                    ? "bg-[#2D4A7A] border-[#2D4A7A] text-white shadow-[2px_2px_0px_0px_rgba(45,74,122,1)]"
                                                    : "bg-white border-[#3b3538]/30 text-[#4F4448] hover:border-[#2D4A7A]/60 hover:text-[#2D4A7A]"
                                            }`}
                                        >
                                            {mode === "IG story" ? "IG Story" : mode}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Step 2: File upload */}
                            <div className="flex flex-col gap-[calc(8/412*100vw)] md:gap-[calc(10/834*100vw)] lg:gap-[calc(10/1440*var(--dw))]">
                                <p className="font-quicksand font-semibold text-[calc(12/412*100vw)] md:text-[calc(13/834*100vw)] lg:text-[calc(13/1440*var(--dw))] text-[#4F4448] uppercase tracking-wider">
                                    2. Upload Strip Image
                                </p>

                                <div
                                    id="admin-print-drop-zone"
                                    role="button"
                                    tabIndex={0}
                                    aria-label="Upload strip image"
                                    onClick={() => fileInputRef.current?.click()}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter" || e.key === " ") fileInputRef.current?.click();
                                    }}
                                    onDrop={handleDrop}
                                    onDragOver={handleDragOver}
                                    onDragLeave={handleDragLeave}
                                    className={`w-full flex flex-col items-center justify-center gap-[calc(8/412*100vw)] md:gap-[calc(10/834*100vw)] lg:gap-[calc(10/1440*var(--dw))] py-[calc(20/412*100vw)] md:py-[calc(24/834*100vw)] lg:py-[calc(24/1440*var(--dw))] border-2 border-dashed rounded-[calc(6/412*100vw)] md:rounded-[calc(6/834*100vw)] lg:rounded-[calc(6/1440*var(--dw))] cursor-pointer transition-colors ${
                                        isDragging
                                            ? "border-[#2D4A7A] bg-[#2D4A7A]/10"
                                            : uploadedFile
                                                ? "border-[#2D4A7A]/60 bg-[#2D4A7A]/5"
                                                : "border-[#3b3538]/30 bg-white hover:border-[#2D4A7A]/50 hover:bg-[#2D4A7A]/5"
                                    }`}
                                >
                                    {uploadedFile ? (
                                        <>
                                            <div className="w-[calc(32/412*100vw)] md:w-[calc(36/834*100vw)] lg:w-[calc(36/1440*var(--dw))] h-[calc(32/412*100vw)] md:h-[calc(36/834*100vw)] lg:h-[calc(36/1440*var(--dw))] rounded-full bg-[#2D4A7A]/10 flex items-center justify-center">
                                                <ChevronRight
                                                    className="text-[#2D4A7A]"
                                                    style={{ width: "calc(18/412*100vw)", height: "calc(18/412*100vw)" }}
                                                    aria-hidden="true"
                                                />
                                            </div>
                                            <p className="font-quicksand font-semibold text-[calc(12/412*100vw)] md:text-[calc(13/834*100vw)] lg:text-[calc(13/1440*var(--dw))] text-[#2D4A7A] text-center px-2 break-all">
                                                {uploadedFile.name}
                                            </p>
                                            <p className="font-quicksand text-[calc(11/412*100vw)] md:text-[calc(12/834*100vw)] lg:text-[calc(12/1440*var(--dw))] text-[#4F4448]/60">
                                                Tap to change
                                            </p>
                                        </>
                                    ) : (
                                        <>
                                            <Upload
                                                className="text-[#4F4448]/50"
                                                style={{ width: "calc(28/412*100vw)", height: "calc(28/412*100vw)" }}
                                                aria-hidden="true"
                                            />
                                            <p className="font-quicksand font-semibold text-[calc(12/412*100vw)] md:text-[calc(13/834*100vw)] lg:text-[calc(13/1440*var(--dw))] text-[#4F4448]/70 text-center">
                                                Tap to upload or drag &amp; drop
                                            </p>
                                            <p className="font-quicksand text-[calc(11/412*100vw)] md:text-[calc(12/834*100vw)] lg:text-[calc(12/1440*var(--dw))] text-[#4F4448]/50">
                                                PNG, JPG, WEBP &mdash; 1 image
                                            </p>
                                        </>
                                    )}
                                </div>

                                <input
                                    ref={fileInputRef}
                                    id="admin-print-file-input"
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={handleInputChange}
                                />
                            </div>

                            {/* Error message */}
                            {printStatus === "error" && (
                                <p
                                    role="alert"
                                    className="font-quicksand text-[calc(12/412*100vw)] md:text-[calc(13/834*100vw)] lg:text-[calc(13/1440*var(--dw))] text-red-600 text-center"
                                >
                                    Print failed. Allow popups and try again, or check that the image is valid.
                                </p>
                            )}
                        </div>

                        {/* Footer actions */}
                        <div className="flex gap-[calc(10/412*100vw)] md:gap-[calc(12/834*100vw)] lg:gap-[calc(12/1440*var(--dw))] px-[calc(20/412*100vw)] md:px-[calc(28/834*100vw)] lg:px-[calc(28/1440*var(--dw))] pb-[calc(20/412*100vw)] md:pb-[calc(24/834*100vw)] lg:pb-[calc(24/1440*var(--dw))]">
                            <button
                                id="admin-print-cancel-button"
                                type="button"
                                onClick={closeModal}
                                className="flex-1 py-[calc(10/412*100vw)] md:py-[calc(12/834*100vw)] lg:py-[calc(12/1440*var(--dw))] rounded-[calc(6/412*100vw)] md:rounded-[calc(6/834*100vw)] lg:rounded-[calc(6/1440*var(--dw))] border border-[#3b3538]/30 bg-white font-quicksand font-semibold text-[calc(13/412*100vw)] md:text-[calc(14/834*100vw)] lg:text-[calc(14/1440*var(--dw))] text-[#4F4448] hover:border-[#3b3538]/60 transition-colors cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                id="admin-print-submit-button"
                                type="button"
                                onClick={handlePrint}
                                disabled={!canPrint}
                                aria-disabled={!canPrint}
                                className={`flex-[2] py-[calc(10/412*100vw)] md:py-[calc(12/834*100vw)] lg:py-[calc(12/1440*var(--dw))] rounded-[calc(6/412*100vw)] md:rounded-[calc(6/834*100vw)] lg:rounded-[calc(6/1440*var(--dw))] font-quicksand font-bold text-[calc(13/412*100vw)] md:text-[calc(14/834*100vw)] lg:text-[calc(14/1440*var(--dw))] transition-colors flex items-center justify-center gap-[calc(6/412*100vw)] ${
                                    canPrint
                                        ? "bg-[#2D4A7A] text-white shadow-[2px_2px_0px_0px_rgba(45,74,122,1)] hover:brightness-110 cursor-pointer"
                                        : "bg-[#2D4A7A]/30 text-white/60 cursor-not-allowed"
                                }`}
                            >
                                <Printer
                                    style={{ width: "calc(14/412*100vw)", height: "calc(14/412*100vw)" }}
                                    aria-hidden="true"
                                />
                                {printStatus === "preparing"
                                    ? "Preparing\u2026"
                                    : "Print 4R"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
