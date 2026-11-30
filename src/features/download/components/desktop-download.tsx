"use client";
import ActionButton from "@/components/ui/action-button";
import DefaultButton from "@/components/ui/default-button";
import MinimalistEditor from "@/components/ui/minimalistEditor";
import { usePhotoboothSessionStore } from "@/stores/photobooth-session-store";
import Image from "next/image";
import { Download, House, ScanQrCode, Mail, Printer } from "lucide-react";
import { useCallback, useMemo, useState, useEffect, useLayoutEffect } from "react";
import { curtainStripes } from "@/features/landing";
import { motion } from "framer-motion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toCanvas as createQrCanvas } from "qrcode";
import { createObjectUrl, revokeObjectUrl } from "@/lib/object-url";
import PremadeStripPreview from "@/components/ui/premade-strip-preview";
import { resolveOverlayStrip } from "@/lib/resolve-overlay-strip";
import { renderPremadeStrip } from "@/lib/render-premade-strip";
import { renderStripVideo } from "@/lib/render-strip-video";
import {
    createCombinedQrDownloadUrl,
    createQrDownloadLink,
    getEarliestQrExpiration,
} from "@/lib/qr-download-link";
import { getResponseError, readJsonResponse } from "@/lib/http-client";
import { X } from "lucide-react";
import {
    DEFAULT_PHYSICAL_PRINT_PAPER_SIZE,
    isPhysicalPrintMode,
    type PhysicalPrintPaperSize,
} from "@/lib/physical-print/layout";
import { startPhysicalPrintJob } from "@/lib/physical-print/start-print-job";
import { triggerLocalEventBackup } from "@/lib/event-backup-client";

const PRINT_DURATION_SECONDS = 2.5;
const PRINT_PREVIEW_WIDTH = 212;
const MACHINE_TOP_Y = 242;
const MACHINE_TOP_HEIGHT = 37;
const MACHINE_Y = 0;
const MACHINE_HEIGHT = 636;
const VIDEO_OUTPUT_SIGNATURE_VERSION = "direct-canvas-frames-mp4-v21";
const QR_IMAGE_VERSION = "embedded-snappy-logo-v2";
const MAX_VIDEO_SERVER_FALLBACK_BYTES = 3.75 * 1024 * 1024;
const LOCAL_DOWNLOAD_OBJECT_URL_REVOKE_DELAY_MS = 120_000;
type BackendOutputKind = "image" | "video";

const STRIP_SIZES: Record<string, { width: number; height: number }> = {
    "IG story": {
        width: 1080,
        height: 1920,
    },
    "Standard 3": {
        width: 600,
        height: 1400,
    },
    "Standard 4": {
        width: 600,
        height: 1800,
    },
};

const hashString = (value: string) => {
    let hash = 0x811c9dc5;

    for (let index = 0; index < value.length; index += 1) {
        hash ^= value.charCodeAt(index);
        hash = Math.imul(hash, 0x01000193);
    }

    return (hash >>> 0).toString(36);
};

export default function DesktopDownload({
    canUsePhysicalPrint = false,
}: {
    canUsePhysicalPrint?: boolean;
}) {
    const router = useRouter();
    const {
        clearCapturedPhotos,
        downloadSessionId,
        backendImageAsset,
        backendVideoAsset,
        capturedVideoClips,
        finalStripConfig,
        filteredPhotos,
        photoSource,
        selectedFilter,
        selectedMode,
        timer,
        uploadedPhotoSlots,
        videoEnabled,
        renderedVideo,
        qrDownload,
        setBackendAsset,
        setRenderedVideo,
        setQrDownload,
        setSkipDownloadIntro,
        setRetakePhotoIndex,
    } = usePhotoboothSessionStore();
    const selectedPremadeStrip = resolveOverlayStrip(finalStripConfig);
    const [focused, setFocused] = useState(false);
    const shouldSkipDownloadIntro = usePhotoboothSessionStore((state) => state.skipDownloadIntro);
    const [isIntroDone, setIsIntroDone] = useState(shouldSkipDownloadIntro);
    const [isPrintingDone, setIsPrintingDone] = useState(shouldSkipDownloadIntro);

    useLayoutEffect(() => {
        if (window.innerWidth > 1920) {
            // Existing wide-screen shortcut needs to run before paint.
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setIsIntroDone(true);
            setIsPrintingDone(true);
        }
    }, []);

    const [isDownloadChoiceOpen, setIsDownloadChoiceOpen] = useState(false);
    const [isEmailLimitModalOpen, setIsEmailLimitModalOpen] = useState(false);
    const [isVideoRendering, setIsVideoRendering] = useState(false);
    const [isGeneratingQr, setIsGeneratingQr] = useState(false);
    const [imageDownloadError, setImageDownloadError] = useState(false);
    const [videoDownloadError, setVideoDownloadError] = useState(false);
    const [qrButtonError, setQrButtonError] = useState(false);
    const [downloadUrl, setDownloadUrl] = useState("");
    const [downloadBlob, setDownloadBlob] = useState<Blob | null>(null);
    const [backendStatus, setBackendStatus] = useState<"idle" | "uploading" | "ready" | "error">("idle");
    const [emailButtonStatus, setEmailButtonStatus] = useState<"idle" | "sending" | "sent" | "missing" | "error" | "limit">("idle");
    const [physicalPrintStatus, setPhysicalPrintStatus] = useState<"idle" | "preparing" | "error">("idle");
    const [recipientEmail, setRecipientEmail] = useState("");
    const [emailSendCounts, setEmailSendCounts] = useState<Record<string, number>>({});

    useLayoutEffect(() => {
        if (window.innerWidth > 2133) {
            // Existing wide-screen shortcut needs to run before paint.
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setIsIntroDone(true);
            setIsPrintingDone(true);
        }
    }, []);

    const isVideoOutputAvailable =
        videoEnabled
        && photoSource === "photobooth"
        && capturedVideoClips.length > 0;
    const activeSelectedFilter = finalStripConfig.selectedFilter !== "None"
        ? finalStripConfig.selectedFilter
        : selectedFilter;
    const imageOutputSignature = useMemo(() => JSON.stringify({
        imageOutputVersion: "jpeg-v1",
        selectedMode,
        photoSource,
        finalStripConfig,
        premadeStripId: selectedPremadeStrip?.id ?? null,
        filteredPhotos,
        selectedFilter: activeSelectedFilter,
        uploadedPhotoSlots: photoSource === "upload"
            ? uploadedPhotoSlots.map((slot) => (
                slot
                    ? {
                        id: slot.id,
                        src: slot.src,
                        naturalWidth: slot.naturalWidth,
                        naturalHeight: slot.naturalHeight,
                        frameWidth: slot.frameWidth,
                        frameHeight: slot.frameHeight,
                        transform: slot.transform,
                    }
                    : null
            ))
            : null,
    }), [
        filteredPhotos,
        activeSelectedFilter,
        finalStripConfig,
        photoSource,
        selectedMode,
        selectedPremadeStrip?.id,
        uploadedPhotoSlots,
    ]);
    const videoOutputSignature = useMemo(() => JSON.stringify({
        imageOutputSignature,
        videoOutputVersion: VIDEO_OUTPUT_SIGNATURE_VERSION,
        videoClips: capturedVideoClips.map((clip) => ({
            src: clip.src,
            durationMs: clip.durationMs,
            startOffsetMs: clip.startOffsetMs ?? 0,
            mirrorHorizontal: clip.mirrorHorizontal ?? false,
            mimeType: clip.mimeType,
        })),
    }), [capturedVideoClips, imageOutputSignature]);
    const emailLimitSessionId = useMemo(
        () => `email-${hashString(isVideoOutputAvailable ? videoOutputSignature : imageOutputSignature)}`,
        [imageOutputSignature, isVideoOutputAvailable, videoOutputSignature],
    );
    const emailSendCount = emailSendCounts[emailLimitSessionId] ?? 0;
    const isEmailButtonError =
        emailButtonStatus === "missing"
        || emailButtonStatus === "error"
        || emailButtonStatus === "limit";
    const emailButtonLabel =
        emailButtonStatus === "sending"
            ? "Sending Email ..."
            : emailButtonStatus === "sent"
                ? "Email Sent! Check you spam ^^"
                : emailButtonStatus === "missing"
                    ? "Enter email"
                    : emailButtonStatus === "limit"
                        ? "Limit reached"
                        : emailButtonStatus === "error"
                            ? "Email failed"
                            : "Email";
    const physicalPrintMode = isPhysicalPrintMode(selectedMode) ? selectedMode : null;
    const canShowPhysicalPrint = canUsePhysicalPrint && Boolean(physicalPrintMode);
    const physicalPrintLabel =
        physicalPrintStatus === "preparing"
            ? "Preparing Print ..."
            : physicalPrintStatus === "error"
                ? "Print failed"
                : "Print Strip";

    const getBackendAssetState = (kind: BackendOutputKind) => (
        kind === "video" ? backendVideoAsset : backendImageAsset
    );

    const getOutputSignature = (kind: BackendOutputKind) => (
        kind === "video" ? videoOutputSignature : imageOutputSignature
    );

    const createQrImageUrl = async (downloadLink: string) => {
        const canvas = document.createElement("canvas");

        await createQrCanvas(canvas, downloadLink, {
            errorCorrectionLevel: "H",
            margin: 0,
            width: 1024,
            color: {
                dark: "#000000",
                light: "#FFFFFF",
            },
        });

        const context = canvas.getContext("2d");

        if (!context) return canvas.toDataURL("image/png");

        try {
            const logo = await new Promise<HTMLImageElement>((resolve, reject) => {
                const image = new window.Image();

                image.onload = () => resolve(image);
                image.onerror = () => reject(new Error("Could not load QR logo."));
                image.src = "/ui/snappy-logo.webp";
            });
            const logoSize = Math.round(canvas.width * 0.27);
            const logoPadding = Math.round(canvas.width * 0);
            const boxSize = logoSize + logoPadding * 0;
            const boxX = (canvas.width - boxSize) / 2;
            const boxY = (canvas.height - boxSize) / 2;
            const radius = Math.round(canvas.width * 0.035);

            context.fillStyle = "#FFFFFF";
            context.beginPath();
            context.roundRect(boxX, boxY, boxSize, boxSize, radius);
            context.fill();
            context.drawImage(
                logo,
                boxX + logoPadding,
                boxY + logoPadding,
                logoSize,
                logoSize,
            );
        } catch {
        }

        return canvas.toDataURL("image/png");
    };

    const canReuseQrDownload = (kind: BackendOutputKind) => {
        if (!qrDownload) return false;
        if (qrDownload.mediaType !== kind) return false;
        if (qrDownload.signature !== getOutputSignature(kind)) return false;
        if (!qrDownload.qrImageUrl || !qrDownload.downloadUrl) return false;

        if (qrDownload.expiresAt && new Date(qrDownload.expiresAt).getTime() <= Date.now()) {
            return false;
        }

        const backendAsset = getBackendAssetState(kind);

        if (backendAsset.assetId && backendAsset.assetId !== qrDownload.assetId) {
            return false;
        }

        if (kind === "video") {
            if (!qrDownload.imageAssetId) return false;

            return !backendImageAsset.assetId
                || backendImageAsset.assetId === qrDownload.imageAssetId;
        }

        return true;
    };

    const handleRender = useCallback((nextDownloadUrl: string, nextDownloadBlob: Blob) => {
        setBackendStatus("idle");
        setImageDownloadError(false);
        setVideoDownloadError(false);
        setQrButtonError(false);
        setEmailButtonStatus("idle");
        setPhysicalPrintStatus("idle");
        setIsDownloadChoiceOpen(false);
        setDownloadBlob(nextDownloadBlob);
        setDownloadUrl((currentDownloadUrl) => {
            if (currentDownloadUrl) {
                revokeObjectUrl(currentDownloadUrl);
            }

            return nextDownloadUrl;
        });
    }, []);

    const stripSize = selectedPremadeStrip
        ? { width: selectedPremadeStrip.width, height: selectedPremadeStrip.height }
        : STRIP_SIZES[selectedMode] ?? STRIP_SIZES["IG story"];
    const printPreviewHeight = (PRINT_PREVIEW_WIDTH / stripSize.width) * stripSize.height;
    const printStartY = MACHINE_TOP_Y + MACHINE_TOP_HEIGHT;
    const machineBottomY = MACHINE_Y + MACHINE_HEIGHT;
    const printedStripBottomY = printStartY + printPreviewHeight;
    const printStageHeight = Math.max(machineBottomY, printedStripBottomY);
    const editRouteByMode: Record<string, string> = {
        minimalist: "/edit-minimalist",
        premade: "/edit-premade",
        uploaded: "/edit-uploaded",
        custom: "/edit-uploaded",
        collab: "/collab",
    };
    const editRoute = editRouteByMode[finalStripConfig.editorMode] ?? "/edit-minimalist";
    const photoChangeRoute = photoSource === "upload" ? "/upload" : "/retake";
    const photoChangeLabel = photoSource === "upload" ? "Replace" : "Retake";

    useEffect(() => {
        if (!selectedPremadeStrip) return;

        let cancelled = false;

        renderPremadeStrip({
            strip: selectedPremadeStrip,
            photos: filteredPhotos,
            uploadedPhotoSlots: photoSource === "upload" ? uploadedPhotoSlots : undefined,
            mimeType: "image/jpeg",
            quality: 0.98,
        }).then((nextDownload) => {
            if (cancelled) {
                revokeObjectUrl(nextDownload.url);
                return;
            }

            handleRender(nextDownload.url, nextDownload.blob);
        });

        return () => {
            cancelled = true;
        };
    }, [filteredPhotos, finalStripConfig.editorMode, handleRender, photoSource, selectedPremadeStrip, uploadedPhotoSlots]);

    const ensureVideoDownload = async () => {
        if (!isVideoOutputAvailable) return null;
        if (renderedVideo && renderedVideo.signature === videoOutputSignature) {
            return renderedVideo;
        }

        const nextVideoDownload = await renderStripVideo({
            finalStripConfig,
            selectedMode,
            selectedFilter: activeSelectedFilter,
            premadeStrip: selectedPremadeStrip,
            photos: filteredPhotos,
            videoClips: capturedVideoClips,
            targetDurationMs: timer * 1000,
        });

        setRenderedVideo({
            ...nextVideoDownload,
            signature: videoOutputSignature,
        });

        return nextVideoDownload;
    };

    const ensureOutput = async (kind: BackendOutputKind) => {
        if (kind === "video") {
            const nextVideoDownload = await ensureVideoDownload();

            return nextVideoDownload
                ? {
                    url: nextVideoDownload.url,
                    blob: nextVideoDownload.blob,
                    mimeType: nextVideoDownload.mimeType,
                }
                : null;
        }

        return downloadUrl && downloadBlob
            ? {
                url: downloadUrl,
                blob: downloadBlob,
                mimeType: downloadBlob.type || "image/jpeg",
            }
            : null;
    };

    const downloadLocalFile = async ({
        blob,
        filename,
        mimeType,
    }: {
        blob: Blob;
        filename: string;
        mimeType: string;
    }) => {
        const resolvedBlob = blob.type ? blob : new Blob([blob], { type: mimeType });
        const downloadObjectUrl = createObjectUrl(resolvedBlob);
        const link = document.createElement("a");

        link.href = downloadObjectUrl;
        link.download = filename;
        link.style.display = "none";
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(
            () => revokeObjectUrl(downloadObjectUrl),
            LOCAL_DOWNLOAD_OBJECT_URL_REVOKE_DELAY_MS,
        );
    };

    const handleDownloadImage = async () => {
        if (!downloadUrl || !downloadBlob) return;

        try {
            await downloadLocalFile({
                blob: downloadBlob,
                filename: "snapstrip.jpg",
                mimeType: downloadBlob.type || "image/jpeg",
            });
            void triggerLocalEventBackup({
                kind: "image",
                blob: downloadBlob,
                mimeType: downloadBlob.type || "image/jpeg",
                downloadSessionId,
                outputSignature: imageOutputSignature,
                assetId: backendImageAsset.signature === imageOutputSignature
                    ? backendImageAsset.assetId
                    : null,
            });
            setIsDownloadChoiceOpen(false);
            setBackendStatus("idle");
        } catch {
            setBackendStatus("error");
            setImageDownloadError(true);
        }
    };

    const handleDownloadVideo = async () => {
        if (isVideoRendering) return;

        setIsVideoRendering(true);
        setVideoDownloadError(false);

        try {
            const output = await ensureVideoDownload();

            if (!output) return;

            await downloadLocalFile({
                blob: output.blob,
                filename: output.filename,
                mimeType: output.mimeType,
            });
            void triggerLocalEventBackup({
                kind: "video",
                blob: output.blob,
                mimeType: output.mimeType,
                downloadSessionId,
                outputSignature: videoOutputSignature,
                assetId: backendVideoAsset.signature === videoOutputSignature
                    ? backendVideoAsset.assetId
                    : null,
            });
            setIsDownloadChoiceOpen(false);
            setBackendStatus("idle");
        } catch {
            setBackendStatus("error");
            setVideoDownloadError(true);
        } finally {
            setIsVideoRendering(false);
        }
    };

    const readOutputBlob = async (kind: BackendOutputKind) => {
        const output = await ensureOutput(kind);

        if (!output) {
            throw new Error("Final strip is not ready yet.");
        }

        const fallbackMimeType = output.mimeType || (kind === "video" ? "video/mp4" : "image/jpeg");
        const blob = output.blob.type ? output.blob : new Blob([output.blob], { type: fallbackMimeType });

        return {
            blob,
            mimeType: blob.type || fallbackMimeType,
        };
    };

    const handleDownload = async () => {
        if (!downloadUrl) return;

        if (isVideoOutputAvailable) {
            setIsDownloadChoiceOpen(true);
            return;
        }

        await handleDownloadImage();
    };

    const handleOpenPhysicalPrintChoice = () => {
        if (!downloadBlob || !physicalPrintMode || physicalPrintStatus === "preparing") return;
        void handlePhysicalPrint(DEFAULT_PHYSICAL_PRINT_PAPER_SIZE);
    };

    const handlePhysicalPrint = async (paperSize: PhysicalPrintPaperSize = DEFAULT_PHYSICAL_PRINT_PAPER_SIZE) => {
        if (!downloadBlob || !physicalPrintMode || physicalPrintStatus === "preparing") return;

        setPhysicalPrintStatus("preparing");

        try {
            await startPhysicalPrintJob({
                sourceBlob: downloadBlob,
                mode: physicalPrintMode,
                paperSize,
            });
            void triggerLocalEventBackup({
                kind: "image",
                blob: downloadBlob,
                mimeType: downloadBlob.type || "image/jpeg",
                downloadSessionId,
                outputSignature: imageOutputSignature,
                assetId: backendImageAsset.signature === imageOutputSignature
                    ? backendImageAsset.assetId
                    : null,
            });
            setPhysicalPrintStatus("idle");
        } catch {
            setPhysicalPrintStatus("error");
        }
    };

    const ensureBackendAsset = async (kind: BackendOutputKind) => {
        const currentBackendAsset = getBackendAssetState(kind);
        const outputSignature = getOutputSignature(kind);
        const currentAssetId = currentBackendAsset.assetId;
        const currentAssetSignature = currentBackendAsset.signature;

        if (
            currentAssetId
            && currentAssetSignature === outputSignature
            && currentBackendAsset.sessionToken
        ) return currentAssetId;

        setBackendStatus("uploading");

        const { blob, mimeType } = await readOutputBlob(kind);
        const isVideoOutput = kind === "video";
        const uploadFilename = isVideoOutput ? "snapstrip-video.mp4" : "snapstrip.jpg";
        const directVideoUploadErrorPrefix = "Could not upload the video directly to R2.";
        const getDirectVideoUploadError = (details?: string) => (
            [
                directVideoUploadErrorPrefix,
                "Check that your R2 CORS rule allows this deployed domain to PUT files.",
                blob.size <= MAX_VIDEO_SERVER_FALLBACK_BYTES
                    ? "The backup upload path also failed."
                    : "The video is too large for the backup upload path.",
                details,
            ].filter(Boolean).join(" ")
        );
        const commitUploadedAsset = (assetId: string, sessionToken: string) => {
            setBackendAsset(kind, assetId, outputSignature, sessionToken);
            setBackendStatus("ready");

            return assetId;
        };
        const requestUploadUrl = async (replaceAssetId?: string | null) => {
            const response = await fetch("/api/media/upload-url", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    mediaType: isVideoOutput ? "video" : "final_image",
                    mimeType,
                    sizeBytes: blob.size,
                    source: isVideoOutput ? "video" : "render",
                    ...(replaceAssetId ? { replaceAssetId } : {}),
                }),
            });

            return {
                response,
                payload: await readJsonResponse(response),
            };
        };
        const uploadThroughServer = async (replaceAssetId?: string | null): Promise<string> => {

            const formData = new FormData();

            formData.append("mediaType", isVideoOutput ? "video" : "final_image");
            formData.append("mimeType", mimeType);
            formData.append("source", isVideoOutput ? "video" : "render");
            formData.append("file", blob, uploadFilename);
            if (replaceAssetId) {
                formData.append("replaceAssetId", replaceAssetId);
            }

            const response = await fetch("/api/media/upload", {
                method: "POST",
                body: formData,
            });
            const payload = await readJsonResponse(response);

            if (!response.ok && replaceAssetId && response.status === 404) {
                return uploadThroughServer();
            }

            if (!response.ok) {
                throw new Error(getResponseError(payload, "Could not upload final strip."));
            }

            if (
                typeof payload.assetId !== "string"
                || typeof payload.assetSessionToken !== "string"
            ) {
                throw new Error("Upload response was incomplete.");
            }

            return commitUploadedAsset(payload.assetId, payload.assetSessionToken);
        };
        const uploadThroughServerIfAllowed = (replaceAssetId?: string | null) => {
            if (!isVideoOutput || blob.size <= MAX_VIDEO_SERVER_FALLBACK_BYTES) {
                return uploadThroughServer(replaceAssetId);
            }

            throw new Error(getDirectVideoUploadError(
                `Video size was ${(blob.size / (1024 * 1024)).toFixed(1)} MB.`,
            ));
        };

        let uploadUrlResponse: Response;
        let uploadUrlPayload: Record<string, unknown>;

        try {
            ({ response: uploadUrlResponse, payload: uploadUrlPayload } = await requestUploadUrl(currentAssetId));
        } catch {
            return uploadThroughServerIfAllowed(currentAssetId);
        }

        if (!uploadUrlResponse.ok && currentAssetId && uploadUrlResponse.status === 404) {
            ({ response: uploadUrlResponse, payload: uploadUrlPayload } = await requestUploadUrl());
        }

        if (!uploadUrlResponse.ok) {
            throw new Error(getResponseError(uploadUrlPayload, "Could not prepare final strip upload."));
        }

        if (
            typeof uploadUrlPayload.assetId !== "string"
            || typeof uploadUrlPayload.uploadUrl !== "string"
            || typeof uploadUrlPayload.assetSessionToken !== "string"
        ) {
            throw new Error("Upload URL response was incomplete.");
        }

        try {
            const uploadResponse = await fetch(uploadUrlPayload.uploadUrl, {
                method: "PUT",
                headers: {
                    "Content-Type": mimeType,
                },
                body: blob,
            });

            if (!uploadResponse.ok) {
                return uploadThroughServerIfAllowed(uploadUrlPayload.assetId);
            }
        } catch {
            if (isVideoOutput) {
                return uploadThroughServerIfAllowed(uploadUrlPayload.assetId);
            }

            return uploadThroughServer(uploadUrlPayload.assetId);
        }

        return commitUploadedAsset(
            uploadUrlPayload.assetId,
            uploadUrlPayload.assetSessionToken,
        );
    };

    const handleCreateQr = async () => {
        if (!downloadUrl || backendStatus === "uploading" || isGeneratingQr || qrButtonError) return;

        setIsGeneratingQr(true);
        setQrButtonError(false);
        try {
            setBackendStatus("uploading");

            const qrMediaType: BackendOutputKind = isVideoOutputAvailable ? "video" : "image";

            if (canReuseQrDownload(qrMediaType)) {
                if (qrDownload && qrDownload.qrImageVersion !== QR_IMAGE_VERSION) {
                    const qrImageUrl = await createQrImageUrl(qrDownload.downloadUrl);

                    setQrDownload({
                        ...qrDownload,
                        qrImageUrl,
                        qrImageVersion: QR_IMAGE_VERSION,
                    });
                }

                setBackendStatus("ready");
                router.push("/qr");
                return;
            }
            let assetId: string;
            let imageAssetId: string | undefined;
            let qrDownloadUrl: string;
            let qrExpiresAt: string | null;

            if (qrMediaType === "video") {
                imageAssetId = await ensureBackendAsset("image");
                assetId = await ensureBackendAsset("video");

                const [imageLink, videoLink] = await Promise.all([
                    createQrDownloadLink(imageAssetId),
                    createQrDownloadLink(assetId),
                ]);

                qrDownloadUrl = createCombinedQrDownloadUrl(imageLink.url, videoLink.url);
                qrExpiresAt = getEarliestQrExpiration(
                    imageLink.expiresAt,
                    videoLink.expiresAt,
                );
            } else {
                assetId = await ensureBackendAsset("image");
                const imageLink = await createQrDownloadLink(assetId);

                qrDownloadUrl = imageLink.url;
                qrExpiresAt = imageLink.expiresAt;
            }

            const qrImageUrl = await createQrImageUrl(qrDownloadUrl);

            setQrDownload({
                qrImageUrl,
                qrImageVersion: QR_IMAGE_VERSION,
                downloadUrl: qrDownloadUrl,
                expiresAt: qrExpiresAt,
                assetId,
                imageAssetId,
                signature: getOutputSignature(qrMediaType),
                mediaType: qrMediaType,
            });
            setBackendStatus("ready");
            router.push("/qr");
        } catch (error) {
            console.error("Could not generate QR download:", error);
            setBackendStatus("error");
            setQrButtonError(true);
        } finally {
            setIsGeneratingQr(false);
        }
    };

    const handleSendEmail = async () => {
        if (!recipientEmail.trim()) {
            setEmailButtonStatus("missing");
            setBackendStatus("error");
            return;
        }

        if (emailSendCount >= 2) {
            setEmailButtonStatus("limit");
            setBackendStatus("idle");
            setIsEmailLimitModalOpen(true);
            return;
        }

        try {
            setEmailButtonStatus("sending");
            const deviceTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

            const assetId = await ensureBackendAsset("image");
            const videoAssetId = isVideoOutputAvailable
                ? await ensureBackendAsset("video")
                : undefined;

            if (!assetId) {
                throw new Error("Could not prepare email.");
            }

            const assetSessionToken = usePhotoboothSessionStore
                .getState()
                .backendImageAsset.sessionToken;

            if (!assetSessionToken) {
                throw new Error("Could not prepare secure email session.");
            }

            const response = await fetch("/api/email/send", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    assetId,
                    assetSessionToken,
                    videoAssetId,
                    recipientEmail,
                    deviceTimeZone,
                    stripMode: selectedMode,
                }),
            });
            const payload = await readJsonResponse(response);

            if (!response.ok) {
                if (response.status === 429) {
                    setEmailButtonStatus("limit");
                    setBackendStatus("idle");
                    setIsEmailLimitModalOpen(true);
                    return;
                }

                throw new Error(getResponseError(payload, "Could not send email."));
            }

            setEmailSendCounts((currentCounts) => ({
                ...currentCounts,
                [emailLimitSessionId]: (currentCounts[emailLimitSessionId] ?? 0) + 1,
            }));
            setIsDownloadChoiceOpen(false);
            setIsEmailLimitModalOpen(false);
            setEmailButtonStatus("sent");
            setBackendStatus("ready");
        } catch (error) {
            console.error("Could not send email:", error);
            setEmailButtonStatus("error");
            setBackendStatus("error");
        }
    };

    const handleReset = () => {
        clearCapturedPhotos();
        setRetakePhotoIndex(null);
    };

    useEffect(() => {
        window.scrollTo(0, 0);
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
    }, []);

    useEffect(() => {
        if (shouldSkipDownloadIntro) {
            setSkipDownloadIntro(false);
        }
    }, [setSkipDownloadIntro, shouldSkipDownloadIntro]);

    useEffect(() => {
        if (isIntroDone) return;
        
        const timer = setTimeout(() => {
            setIsIntroDone(true);
        }, 3100);
        
        return () => clearTimeout(timer);
    }, [isIntroDone]);

    useEffect(() => {
        if (!isIntroDone || isPrintingDone) return;

        const timer = setTimeout(() => {
            setIsPrintingDone(true);
        }, PRINT_DURATION_SECONDS * 1000 + 100);
        
        return () => clearTimeout(timer);
    }, [isIntroDone, isPrintingDone]);

    useEffect(() => {
        if (!isPrintingDone || isDownloadChoiceOpen || isEmailLimitModalOpen) {
            document.documentElement.style.overflow = "hidden";
            document.body.style.overflow = "hidden";
        } else {
            document.documentElement.style.overflow = "";
            document.body.style.overflow = "";
        }

        return () => {
            document.documentElement.style.overflow = "";
            document.body.style.overflow = "";
        };
    }, [isPrintingDone, isDownloadChoiceOpen, isEmailLimitModalOpen]);

    useEffect(() => {
        return () => {
            if (downloadUrl) {
                revokeObjectUrl(downloadUrl);
            }
        };
    }, [downloadUrl]);

    return (
        <>
            <section className="relative flex h-auto w-full justify-center overflow-hidden pb-[calc(60/1440*var(--dw))]">
                {!isIntroDone && (
                    <div
                        className="fixed inset-0 z-40 h-screen w-screen [--curtain-initial-x:calc(1112/1440*var(--dw))] [--curtain-stage-scale-y:calc(140vw/1440px)] [--curtain-end-x:calc(-448/1440*var(--dw))] min-[1921px]:hidden"
                    >
                        <div
                            className="absolute inset-0 animate-[curtain-slide_3s_ease-in-out_forwards]"
                            onAnimationEnd={() => setIsIntroDone(true)}
                        >
                            <div
                                className="absolute inset-0 origin-top-left"
                                style={{
                                    scale: "1 var(--curtain-stage-scale-y)",
                                }}
                            >
                                {curtainStripes.map((stripe, index) => (
                                    <div
                                        key={index}
                                        className={`absolute left-0 top-0 h-full w-24 ${stripe}`}>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                )}
                <div className="flex justify-start items-start gap-[calc(104/1440*var(--dw))] mt-[calc(60/1440*var(--dw))]">
                    <div
                        className="relative w-[calc(373/1440*var(--dw))]"
                        style={{
                            height: `calc(${printStageHeight}/1440*var(--dw))`,
                        }}
                    >
                        <Image
                            src="/ui/machine.webp"
                            alt="Photobooth machine"
                            width={1420}
                            height={636}
                            priority
                            className="absolute left-1/2 z-0 h-auto w-[calc(356/1440*var(--dw))] -translate-x-1/2 object-contain"
                            style={{
                                top: `calc(${MACHINE_Y}/1440*var(--dw))`,
                            }}
                        />
                        <div className="absolute left-[calc(323/1440*var(--dw))] z-20 h-[calc(12.4/1440*var(--dw))] w-[calc(40/1440*var(--dw))] top-[calc(617.5/1440*var(--dw))] object-contain bg-[#F2AEBD]">
                        </div>
                        <div
                            className="absolute left-1/2 z-10 flex w-[calc(242/1440*var(--dw))] -translate-x-1/2 justify-center overflow-hidden"
                            style={{
                                top: `calc(${printStartY}/1440*var(--dw))`,
                                height: `calc(${printPreviewHeight}/1440*var(--dw))`,
                            }}
                        >
                            <motion.div
                                initial={isIntroDone ? { y: 0 } : { y: "-100%" }}
                                animate={isIntroDone ? { y: 0 } : { y: "-100%" }}
                                transition={{
                                    duration: PRINT_DURATION_SECONDS,
                                    ease: "easeInOut",
                                }}
                                onAnimationComplete={() => {
                                    if (isIntroDone) setIsPrintingDone(true);
                                }}
                            >
                                {selectedPremadeStrip ? (
                                    <PremadeStripPreview
                                        strip={selectedPremadeStrip}
                                        photos={filteredPhotos}
                                        uploadedPhotoSlots={photoSource === "upload" ? uploadedPhotoSlots : undefined}
                                        previewWidth={PRINT_PREVIEW_WIDTH}
                                        lgPreviewWidth={PRINT_PREVIEW_WIDTH}
                                    />
                                ) : (
                                    <MinimalistEditor
                                        backgroundColor={finalStripConfig.backgroundColor}
                                        borderColor={finalStripConfig.borderColor}
                                        borderThickness={finalStripConfig.borderThickness}
                                        slotShapes={finalStripConfig.slotShapes}
                                        customStrip={finalStripConfig.customStrip}
                                        previewWidth={PRINT_PREVIEW_WIDTH}
                                        lgPreviewWidth={PRINT_PREVIEW_WIDTH}
                                        renderMimeType="image/jpeg"
                                        renderQuality={0.98}
                                        onRender={handleRender}
                                    />
                                )}
                            </motion.div>
                        </div>
                        <Image
                            src="/ui/machine-top.webp"
                            alt="Photobooth print slot"
                            width={1420}
                            height={38}
                            priority
                            className="absolute left-1/2 z-20 h-auto w-[calc(295/1440*var(--dw))] -translate-x-1/2 object-contain"
                            style={{
                                top: `calc(${MACHINE_TOP_Y}/1440*var(--dw))`,
                            }}
                        />
                    </div>
                    {isPrintingDone && (
                        <div className="flex flex-col gap-[calc(16/1440*var(--dw))] items-center justify-center">
                            <Image
                                src="/ui/desktop-download-snappy.webp"
                                alt="Snappy"
                                width={528}
                                height={374}
                                sizes="36vw"
                                className="h-auto w-[calc(518/1440*var(--dw))] object-contain"
                            />
                            <button
                                type="button"
                                onClick={handleDownload}
                                disabled={!downloadUrl || (!isVideoOutputAvailable && imageDownloadError)}
                                className="disabled:opacity-70"
                            >
                                <ActionButton
                                    width="w-[calc(518/1440*var(--dw))]"
                                    height="h-[calc(55/1440*var(--dw))]"
                                    color={!isVideoOutputAvailable && imageDownloadError ? "bg-[#8F3D3D]" : "bg-[#3D568F]"}
                                    shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                                    px="px-[calc(2/1440*var(--dw))]">
                                    <div className="flex justify-center items-center gap-[calc(8/1440*var(--dw))]">
                                        <Download
                                            strokeWidth={2}
                                            className="w-[calc(20/1440*var(--dw))] h-auto text-white" />
                                        <h3
                                            className="text-[calc(24/1440*var(--dw))] font-normal font-happy text-white [-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448] leading-8">
                                            {!isVideoOutputAvailable && imageDownloadError ? "Download failed" : "Download"}
                                        </h3>
                                    </div>
                                </ActionButton>
                            </button>
                            {canShowPhysicalPrint && (
                                <button
                                    type="button"
                                    onClick={handleOpenPhysicalPrintChoice}
                                    disabled={!downloadBlob || physicalPrintStatus === "preparing"}
                                    className="disabled:opacity-70"
                                >
                                    <ActionButton
                                        width="w-[calc(518/1440*var(--dw))]"
                                        height="h-[calc(55/1440*var(--dw))]"
                                        color={physicalPrintStatus === "error" ? "bg-[#8F3D3D]" : physicalPrintStatus === "preparing" ? "bg-[#F6F6F6]" : "bg-[#3D568F]"}
                                        shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                                        px="px-[calc(2/1440*var(--dw))]">
                                        <div className="flex justify-center items-center gap-[calc(8/1440*var(--dw))]">
                                            <Printer
                                                strokeWidth={2}
                                                className="w-[calc(20/1440*var(--dw))] h-auto text-white" />
                                            <h3
                                                className="text-[calc(24/1440*var(--dw))] font-normal font-happy text-white [-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448] leading-8">
                                                {physicalPrintLabel}
                                            </h3>
                                        </div>
                                    </ActionButton>
                                </button>
                            )}
                            <div className="flex flex-col gap-[calc(8/1440*var(--dw))] items-center justify-center">

                                <div className="flex items-center justify-center w-[calc(518/1440*var(--dw))] h-[calc(48/1440*var(--dw))] border-1 border-[#3D3538] rounded-[calc(8/1440*var(--dw))] bg-white px-[calc(12/1440*var(--dw))]">
                                    <input
                                        value={recipientEmail}
                                        onChange={(event) => {
                                            setRecipientEmail(event.target.value);
                                            setEmailButtonStatus((currentStatus) => (
                                                currentStatus === "sending" || currentStatus === "limit"
                                                    ? currentStatus
                                                    : "idle"
                                            ));
                                        }}
                                        onFocus={() => setFocused(true)}
                                        onBlur={(e) => setFocused(!!e.target.value)}
                                        placeholder={focused ? "" : "Enter your active email"}
                                        className="w-full text-center bg-transparent font-quicksand text-[calc(16/1440*var(--dw))] font-bold text-[#3D3538] outline-none placeholder:font-normal placeholder:text-[#8D8D8D]"
                                    />
                                </div>
                                <button
                                    type="button"
                                    onClick={handleSendEmail}
                                    disabled={emailButtonStatus === "sending" || isEmailButtonError || backendStatus === "uploading" || !downloadUrl}
                                    className="disabled:opacity-70"
                                >
                                    <ActionButton
                                        width="w-[calc(518/1440*var(--dw))]"
                                        height="h-[calc(55/1440*var(--dw))]"
                                        color={isEmailButtonError ? "bg-[#8F3D3D]" : "bg-[#3D568F]"}
                                        shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                                        px="px-[calc(2/1440*var(--dw))]">
                                        <div className="flex justify-center items-center gap-[calc(8/1440*var(--dw))]">
                                            <Mail
                                                strokeWidth={2}
                                                className="w-[calc(20/1440*var(--dw))] h-auto text-white" />
                                            <h3
                                                className="text-[calc(24/1440*var(--dw))] font-normal font-happy text-white [-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448] leading-8">
                                                {emailButtonLabel}
                                            </h3>
                                        </div>
                                    </ActionButton>
                                </button>
                            </div>
                            <div className="flex flex-col gap-[calc(32/1440*var(--dw))] items-center justify-center">
                                <button
                                    type="button"
                                    onClick={handleCreateQr}
                                    disabled={isGeneratingQr || qrButtonError || backendStatus === "uploading" || !downloadUrl}
                                    className="disabled:opacity-70"
                                >
                                    <ActionButton
                                        width="w-[calc(518/1440*var(--dw))]"
                                        height="h-[calc(55/1440*var(--dw))]"
                                        color={qrButtonError ? "bg-[#8F3D3D]" : isGeneratingQr ? "bg-[#F6F6F6]" : "bg-[#3D568F]"}
                                        shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                                        px="px-[calc(2/1440*var(--dw))]">
                                        <div className="flex justify-center items-center gap-[calc(8/1440*var(--dw))]">
                                            <ScanQrCode
                                                strokeWidth={2}
                                                className="w-[calc(20/1440*var(--dw))] h-auto text-white" />
                                            <h3
                                                className="text-[calc(24/1440*var(--dw))] font-normal font-happy text-white [-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448] leading-8">
                                                {qrButtonError ? "QR failed" : isGeneratingQr ? "Generating QR ..." : "Scan QR"}
                                            </h3>
                                        </div>
                                    </ActionButton>
                                </button>
                                <div className="flex items-center justify-center gap-[calc(8/1440*var(--dw))]">
                                    <Link
                                        href={editRoute}
                                        className="w-[calc(255/1440*var(--dw))]"
                                    >
                                        <DefaultButton
                                            width="w-full"
                                            height="h-[calc(35/1440*var(--dw))]"
                                            bg="bg-[#FABAC8]"
                                            outlineClassName="outline-1 outline-[#3D3538]">
                                            <div className="flex justify-center items-center gap-[calc(5/1440*var(--dw))]">
                                                <h3
                                                    className="text-[calc(16/1440*var(--dw))] font-bold font-quicksand text-[#3D3538] leading-8">
                                                    Edit
                                                </h3>
                                            </div>
                                        </DefaultButton>
                                    </Link>

                                    <Link
                                        href={photoChangeRoute}
                                        className="w-[calc(255/1440*var(--dw))]"
                                    >
                                        <DefaultButton
                                            width="w-full"
                                            height="h-[calc(35/1440*var(--dw))]"
                                            bg="bg-[#FABAC8]"
                                            outlineClassName="outline-1 outline-[#3D3538]">
                                            <div className="flex justify-center items-center gap-[calc(5/1440*var(--dw))]">
                                                <h3
                                                    className="text-[calc(16/1440*var(--dw))] font-bold font-quicksand text-[#3D3538] leading-8">
                                                    {photoChangeLabel}
                                                </h3>
                                            </div>
                                        </DefaultButton>
                                    </Link>
                                </div>
                            </div>
                            <Link
                                href="/options"
                                onClick={handleReset}
                            >
                                <ActionButton
                                    width="w-[calc(518/1440*var(--dw))]"
                                    height="h-[calc(55/1440*var(--dw))]"
                                    color="bg-[#3D568F]"
                                    shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                                    px="px-[calc(2/1440*var(--dw))]">
                                    <div className="flex justify-center items-center gap-[calc(8/1440*var(--dw))]">
                                        <House
                                            strokeWidth={2}
                                            className="w-[calc(20/1440*var(--dw))] h-auto text-white" />
                                        <h3
                                            className="text-[calc(24/1440*var(--dw))] font-normal font-happy text-white [-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448] leading-8">
                                            Reset
                                        </h3>
                                    </div>
                                </ActionButton>
                            </Link>
                        </div>
                    )}
                </div>
            </section>
            {isDownloadChoiceOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#3D3538]/45 px-[calc(26/1440*var(--dw))]">
                    <div className="flex h-auto w-[calc(600/1440*var(--dw))] flex-col items-center gap-[calc(12/1440*var(--dw))] rounded-[calc(8/1440*var(--dw))] border border-[#3D3538] bg-[#FDFDF5] p-[calc(24/1440*var(--dw))] py-[calc(32/1440*var(--dw))] shadow-[0px_0px_4px_0px_rgba(0,0,0,0.50)]">
                        <div className="flex w-full justify-end">
                            <button
                                type="button"
                                onClick={() => setIsDownloadChoiceOpen(false)}
                                className="flex items-center justify-center"
                            >
                                <DefaultButton
                                    width="w-[calc(76/1440*var(--dw))]"
                                    height="h-[calc(35/1440*var(--dw))]"
                                    bg="bg-[#8F3D3D]"
                                    outlineClassName="outline-none"
                                    className="flex items-center justify-center"
                                >
                                    <span className="flex h-[calc(16/1440*var(--dw))] w-[calc(16/1440*var(--dw))] items-center justify-center rounded-full bg-white">
                                        <X
                                            className="h-[calc(10/1440*var(--dw))] w-[calc(10/1440*var(--dw))] text-[#8F3D3D]"
                                            strokeWidth={5}
                                        />
                                    </span>
                                </DefaultButton>
                            </button>
                        </div>
                        <div className="flex flex-col items-center gap-[calc(12/1440*var(--dw))] text-center">
                            <Image
                                src="/ui/snappy-logo.webp"
                                alt="Download options"
                                width={500}
                                height={40}
                                className="w-[calc(126/1440*var(--dw))]"
                            />
                            <h2 className="self-stretch font-happy text-[calc(30/1440*var(--dw))] font-normal text-[#3D568F]">
                                What would you like to<br />download?
                            </h2>
                        </div>
                        <div className="mt-[calc(12/1440*var(--dw))] flex w-[calc(535/1440*var(--dw))] flex-col items-center justify-center gap-[calc(12/1440*var(--dw))]">
                            <button
                                type="button"
                                onClick={handleDownloadImage}
                                disabled={isVideoRendering || imageDownloadError}
                                className="w-full disabled:cursor-not-allowed"
                            >
                                <ActionButton
                                    width="w-full"
                                    height="h-[calc(55/1440*var(--dw))]"
                                    color={imageDownloadError ? "bg-[#8F3D3D]" : isVideoRendering ? "bg-[#F6F6F6]" : "bg-[#3D568F]"}
                                    shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                                    px="px-[calc(2/1440*var(--dw))]"
                                >
                                    <h3 className="font-happy text-[calc(20/1440*var(--dw))] font-normal leading-8 text-white [-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448]">
                                        {imageDownloadError ? "Download failed" : "Download Image"}
                                    </h3>
                                </ActionButton>
                            </button>
                            <button
                                type="button"
                                onClick={handleDownloadVideo}
                                disabled={isVideoRendering || videoDownloadError}
                                className="w-full disabled:cursor-not-allowed"
                            >
                                <ActionButton
                                    width="w-full"
                                    height="h-[calc(55/1440*var(--dw))]"
                                    color={videoDownloadError ? "bg-[#8F3D3D]" : isVideoRendering ? "bg-[#F6F6F6]" : "bg-[#3D568F]"}
                                    shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                                    px="px-[calc(2/1440*var(--dw))]"
                                >
                                    <h3 className="font-happy text-[calc(20/1440*var(--dw))] font-normal leading-8 text-white [-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448]">
                                        {videoDownloadError ? "Video failed" : isVideoRendering ? "Video Rendering ..." : "Download Video"}
                                    </h3>
                                </ActionButton>
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {isEmailLimitModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#3D3538]/45 px-[calc(26/1440*var(--dw))]">
                    <div className="flex h-auto w-[calc(600/1440*var(--dw))] flex-col rounded-[calc(8/1440*var(--dw))] border border-[#3D3538] bg-[#FDFDF5] p-[calc(32/1440*var(--dw))] shadow-[0px_0px_4px_0px_rgba(0,0,0,0.50)]">
                        <div className="flex flex-col items-center gap-[calc(12/1440*var(--dw))] text-center">
                            <Image
                                src="/ui/snappy-sad.webp"
                                alt="Email limit"
                                width={500}
                                height={40}
                                className="w-[calc(126/1440*var(--dw))]"
                            />
                            <div className="flex flex-col items-center text-center">
                                <h2 className="self-stretch font-happy text-[calc(30/1440*var(--dw))] font-normal text-[#8F493D]">
                                    Email limit reached
                                </h2>
                                <p className="font-quicksand text-[calc(24/1440*var(--dw))] font-semibold text-[#3D3538] mt-[calc(8/1440*var(--dw))]">
                                    You can only email this strip up to 2 times. Forward the email to your friends!
                                </p>
                            </div>
                            <div className="flex h-[calc(55/1440*var(--dw))] w-[calc(360/1440*var(--dw))] justify-center mt-[calc(18/1440*var(--dw))]">
                                <button
                                    type="button"
                                    onClick={() => setIsEmailLimitModalOpen(false)}
                                >
                                    <DefaultButton
                                        width="w-[calc(160/1440*var(--dw))]"
                                        height="h-full"
                                        bg="bg-[#8F493D]"
                                        outlineClassName="outline-none"
                                    >
                                        <p className="font-quicksand text-[calc(18/1440*var(--dw))] font-bold leading-[calc(18/1440*var(--dw))] tracking-tight text-white">
                                            OK
                                        </p>
                                    </DefaultButton>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
