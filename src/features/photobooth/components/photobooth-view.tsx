"use client";

import CameraCapture, { CameraCaptureRef } from "@/components/ui/camera";
import Image from "next/image";
import Link from "next/link";
import DefaultButton from "@/components/ui/default-button";
import { Clock, Video, VideoOff, CircleQuestionMark } from "lucide-react";
import SelectButton from "@/components/ui/select-button";
import { useCallback, useEffect, useRef, useState } from "react";
import ActionButton from "@/components/ui/action-button";
import { usePhotoboothSessionStore } from "@/stores/photobooth-session-store";
import type { CapturedVideoClip } from "@/stores/photobooth-session-store";
import FlashOption from "@/components/ui/flash-option";
import CameraOption from "@/components/ui/camera-option";
import { useRouter } from "next/navigation";
import { createObjectUrl, revokeObjectUrl } from "@/lib/object-url";
import PhotoboothKnowMoreModal from "@/components/ui/photobooth-know-more-modal";
import type { SnappyCamera } from "@/lib/camera/snappy-camera";
import ResponsiveNavbar from "@/components/ui/responsive-navbar";
import PageBackground from "@/components/ui/page-background";

const PHOTOBOOTH_BACK_ROUTE_STORAGE_KEY = "snapstrip:photobooth-back-route";
const PHOTOBOOTH_BACK_ROUTES = new Set(["/modes", "/retake", "/custom", "/use"]);

const getPhotoboothBackRoute = () => {
    if (typeof window === "undefined") return "/modes";

    const storedBackRoute = window.sessionStorage.getItem(PHOTOBOOTH_BACK_ROUTE_STORAGE_KEY);

    return storedBackRoute && PHOTOBOOTH_BACK_ROUTES.has(storedBackRoute)
        ? storedBackRoute
        : "/modes";
};

const TORCH_CONSTRAINT_TIMEOUT_MS = 500;
const VIDEO_CAPTURE_BITS_PER_SECOND = 3_500_000;
const VIDEO_RECORDING_PREROLL_MS = 700;
const VIDEO_RECORDER_CHUNK_INTERVAL_MS = 100;
const VIDEO_RECORDER_FINAL_CHUNK_WAIT_MS = 350;
const VIDEO_RECORDER_STOP_TIMEOUT_MS = 2000;
const VIDEO_RECORDER_MIME_TYPES = [
    'video/mp4;codecs="avc1.42E01E"',
    "video/mp4;codecs=avc1.42E01E",
    'video/mp4;codecs="avc1"',
    "video/mp4;codecs=avc1",
    'video/mp4;codecs="h264"',
    "video/mp4;codecs=h264",
    "video/mp4",
    "video/webm;codecs=vp8",
    "video/webm;codecs=vp9",
    "video/webm",
];

const getSupportedVideoMimeType = () => {
    if (typeof MediaRecorder === "undefined") return "";

    return VIDEO_RECORDER_MIME_TYPES.find((mimeType) => MediaRecorder.isTypeSupported(mimeType)) ?? "";
};

const createVideoRecorder = (stream: MediaStream) => {
    const mimeType = getSupportedVideoMimeType();
    const explicitMimeTypeOptions: MediaRecorderOptions[] = [
        ...(mimeType
            ? [
                {
                    mimeType,
                    videoBitsPerSecond: VIDEO_CAPTURE_BITS_PER_SECOND,
                },
                { mimeType },
            ]
            : []),
    ];
    const browserDefaultOptions: MediaRecorderOptions[] = [
        { videoBitsPerSecond: VIDEO_CAPTURE_BITS_PER_SECOND },
        {},
    ];
    const isAndroid = typeof navigator !== "undefined" && /Android/i.test(navigator.userAgent);
    const recorderOptions = isAndroid
        ? [...browserDefaultOptions, ...explicitMimeTypeOptions]
        : [...explicitMimeTypeOptions, ...browserDefaultOptions];
    let lastError: unknown = null;

    for (const options of recorderOptions) {
        try {
            return new MediaRecorder(stream, options);
        } catch (error) {
            lastError = error;
        }
    }

    throw lastError instanceof Error
        ? lastError
        : new Error("Video recording is not supported on this browser.");
};

const applyTorchConstraint = async (track: MediaStreamTrack, enabled: boolean) => {
    try {
        await Promise.race([
            track.applyConstraints({ advanced: [{ torch: enabled } as MediaTrackConstraintSet] }),
            new Promise((_, reject) => {
                window.setTimeout(() => reject(new Error("Torch constraint timed out")), TORCH_CONSTRAINT_TIMEOUT_MS);
            }),
        ]);
        return true;
    } catch {
        return false;
    }
};

const wait = (delayMs: number) =>
    new Promise((resolve) => {
        window.setTimeout(resolve, delayMs);
    });

export default function PhotoboothView() {
    const cameraRef = useRef<CameraCaptureRef>(null);
    const router = useRouter();

    const {
        selectedMode,
        timer,
        numberOfShots,
        videoEnabled,
        setCapturedPhotos,
        setCapturedVideoClips,
        setPhotoSource,
        retakePhotoIndex,
        setRetakePhotoIndex,
        replaceCapturedPhoto,
        replaceCapturedVideoClip,
        clearCapturedVideoClips,
    } = usePhotoboothSessionStore();

    const isIgStory = selectedMode === "IG story";
    const frameAspectRatio = isIgStory ? 16 / 9 : 14 / 9;
    const cameraFrameHeightUnits = isIgStory ? 248 : 276;

    const isSingleRetake = retakePhotoIndex !== null;
    const totalShots = isSingleRetake ? 1 : numberOfShots;

    const [captureMode, setCaptureMode] = useState<string>("Automatic");
    const [flash, setFlash] = useState<boolean>(false);
    const [isBackCamera, setIsBackCamera] = useState(false);
    const [backRoute] = useState(getPhotoboothBackRoute);

    const [isSessionStarted, setIsSessionStarted] = useState(false);
    const [countdown, setCountdown] = useState<number | null>(null);
    const [currentShot, setCurrentShot] = useState(1);
    const photosRef = useRef<string[]>([]);
    const [showFlash, setShowFlash] = useState(false);
    const [captureError, setCaptureError] = useState<string | null>(null);
    const countdownIntervalRef = useRef<number | null>(null);
    const nextShotTimeoutRef = useRef<number | null>(null);
    const videoClipsRef = useRef<CapturedVideoClip[]>([]);
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const videoChunksRef = useRef<Blob[]>([]);
    const recordingStartedAtRef = useRef(0);
    const recordingStartOffsetMsRef = useRef(0);
    const shotRunIdRef = useRef(0);

    const [availableCameras, setAvailableCameras] = useState<SnappyCamera[]>([]);
    const [selectedDeviceId, setSelectedDeviceId] = useState<string>("");
    const [isCameraReady, setIsCameraReady] = useState(false);

    const [isCapturing, setIsCapturing] = useState(false);
    const [isSessionFinished] = useState(false);
    const [isKnowMoreOpen, setIsKnowMoreOpen] = useState(false);

    const clearCountdownTimer = () => {
        if (countdownIntervalRef.current === null) return;

        window.clearInterval(countdownIntervalRef.current);
        countdownIntervalRef.current = null;
    };

    const clearNextShotTimer = () => {
        if (nextShotTimeoutRef.current === null) return;

        window.clearTimeout(nextShotTimeoutRef.current);
        nextShotTimeoutRef.current = null;
    };

    const discardActiveRecording = useCallback(() => {
        const recorder = mediaRecorderRef.current;

        if (!recorder) return;

        recorder.ondataavailable = null;
        recorder.onstop = null;

        if (recorder.state !== "inactive") {
            recorder.stop();
        }

        recorder.onerror = null;
        mediaRecorderRef.current = null;
        videoChunksRef.current = [];
    }, []);

    useEffect(() => {
        return () => {
            if (countdownIntervalRef.current !== null) {
                window.clearInterval(countdownIntervalRef.current);
            }

            if (nextShotTimeoutRef.current !== null) {
                window.clearTimeout(nextShotTimeoutRef.current);
            }

            discardActiveRecording();
            shotRunIdRef.current += 1;
        };
    }, [discardActiveRecording]);

    useEffect(() => {
        if (!isCapturing) return;

        const previousScrollbarGutter = document.documentElement.style.scrollbarGutter;

        document.documentElement.style.scrollbarGutter = "stable";
        document.documentElement.style.overflow = "hidden";
        document.body.style.overflow = "hidden";

        return () => {
            document.documentElement.style.scrollbarGutter = previousScrollbarGutter;
            document.documentElement.style.overflow = "";
            document.body.style.overflow = "";
        };
    }, [isCapturing]);

    const triggerFlash = async () => {
        if (!flash) return;

        if (isBackCamera) {
            const stream = cameraRef.current?.getStream();
            const track = stream?.getVideoTracks()[0];
            if (track) {
                const didApplyTorch = await applyTorchConstraint(track, true);
                if (!didApplyTorch) {
                    setShowFlash(true);
                }
            }
            return;
        }

        setShowFlash(true);
    };

    const stopFlash = async () => {
        if (!flash) return;

        if (isBackCamera) {
            const stream = cameraRef.current?.getStream();
            const track = stream?.getVideoTracks()[0];
            if (track) {
                await applyTorchConstraint(track, false);
            }
        }

        setShowFlash(false);
    };

    const startVideoRecording = () => {
        if (!videoEnabled || typeof MediaRecorder === "undefined") return false;

        const stream = cameraRef.current?.getStream();
        const hasLiveVideoTrack = stream?.getVideoTracks().some(
            (track) => track.readyState === "live",
        );

        if (!cameraRef.current?.isReady() || !stream?.active || !hasLiveVideoTrack) {
            return false;
        }

        try {
            const recorder = createVideoRecorder(stream);

            videoChunksRef.current = [];
            recordingStartedAtRef.current = performance.now();
            recordingStartOffsetMsRef.current = 0;
            recorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    videoChunksRef.current.push(event.data);
                }
            };
            recorder.onerror = (event) => {
                console.error("Video recorder error", event);
            };
            recorder.start(VIDEO_RECORDER_CHUNK_INTERVAL_MS);
            mediaRecorderRef.current = recorder;
            return true;
        } catch (error) {
            console.error(error);
            return false;
        }
    };

    const stopVideoRecording = async (targetDurationMs?: number) => {
        const recorder = mediaRecorderRef.current;

        if (!recorder) return null;

        return new Promise<CapturedVideoClip | null>((resolve) => {
            const startedAt = recordingStartedAtRef.current || performance.now();
            const stoppedAt = performance.now();
            let didFinish = false;
            let stopTimeoutId: number | null = null;

            const finishRecording = () => {
                if (didFinish) return;
                didFinish = true;

                if (stopTimeoutId !== null) {
                    window.clearTimeout(stopTimeoutId);
                }

                const chunks = videoChunksRef.current;
                const mimeType = recorder.mimeType || getSupportedVideoMimeType() || "video/webm";

                recorder.ondataavailable = null;
                recorder.onstop = null;
                recorder.onerror = null;
                mediaRecorderRef.current = null;
                videoChunksRef.current = [];

                const blob = new Blob(chunks, { type: mimeType });

                if (blob.size === 0) {
                    resolve(null);
                    return;
                }

                resolve({
                    src: createObjectUrl(blob),
                    durationMs: Math.max(1000, stoppedAt - startedAt, targetDurationMs ?? 0),
                    startOffsetMs: recordingStartOffsetMsRef.current,
                    mirrorHorizontal: cameraRef.current?.shouldMirrorCapture() ?? false,
                    mimeType,
                });
            };

            const finishAfterFinalChunk = () => {
                window.setTimeout(finishRecording, VIDEO_RECORDER_FINAL_CHUNK_WAIT_MS);
            };

            recorder.onstop = finishAfterFinalChunk;
            recorder.onerror = finishAfterFinalChunk;
            stopTimeoutId = window.setTimeout(
                finishRecording,
                VIDEO_RECORDER_STOP_TIMEOUT_MS,
            );

            if (recorder.state === "inactive") {
                finishAfterFinalChunk();
                return;
            }

            try {
                recorder.stop();
            } catch (error) {
                console.error("Could not stop video recorder", error);
                finishAfterFinalChunk();
            }
        });
    };

    const runShot = (shotNumber: number) => {
        const shotRunId = shotRunIdRef.current + 1;

        shotRunIdRef.current = shotRunId;
        clearCountdownTimer();
        clearNextShotTimer();
        setCurrentShot(shotNumber);
        setIsCapturing(true);
        setCaptureError(null);
        setCountdown(null);

        if (!cameraRef.current?.isReady()) {
            setCaptureError("Camera is still starting. Please wait a moment and try again.");
            setIsCapturing(false);
            return;
        }

        const didStartVideoRecording = startVideoRecording();

        if (videoEnabled && !didStartVideoRecording) {
            setCaptureError(
                cameraRef.current?.isNativeUsbActive()
                    ? "Video capture is not available for USB webcams yet. Turn video off to use this camera."
                    : typeof MediaRecorder === "undefined"
                        ? "Video recording is not supported on this browser. Turn video off or try another browser."
                        : "Video recording could not start. Please wait a moment and try again.",
            );
            setIsCapturing(false);
            return;
        }

        const startCountdown = async () => {
            if (didStartVideoRecording) {
                await wait(VIDEO_RECORDING_PREROLL_MS);
            }

            if (shotRunIdRef.current !== shotRunId) return;

            recordingStartOffsetMsRef.current = didStartVideoRecording
                ? Math.max(0, performance.now() - recordingStartedAtRef.current)
                : 0;
            setCountdown(timer);
            triggerFlash();

            let value = timer;

            countdownIntervalRef.current = window.setInterval(async () => {
                value -= 1;

                if (value <= 0) {
                    clearCountdownTimer();
                    setCountdown(null);

                    const photo = await cameraRef.current?.takePhoto();
                    const videoClip = await stopVideoRecording(
                        timer * 1000 + recordingStartOffsetMsRef.current,
                    );

                    await stopFlash();

                    if (videoEnabled && !videoClip) {
                        if (photo) {
                            revokeObjectUrl(photo);
                        }
                        setCaptureError("Video recording failed. Please try again or turn video off.");
                        setIsCapturing(false);
                        return;
                    }

                    if (!photo) {
                        if (videoClip) {
                            revokeObjectUrl(videoClip.src);
                        }
                        setCaptureError("Shot failed. Check camera access and try again.");
                        setIsCapturing(false);
                        return;
                    }

                    if (retakePhotoIndex !== null) {
                        replaceCapturedPhoto(retakePhotoIndex, photo);
                        if (videoClip) {
                            replaceCapturedVideoClip(retakePhotoIndex, videoClip);
                        }
                        setPhotoSource("photobooth");

                        setIsCapturing(false);
                        setRetakePhotoIndex(null);
                        router.push("/retake");
                        return;
                    }

                    const updatedPhotos = [...photosRef.current, photo];
                    const updatedVideoClips = videoClip
                        ? [...videoClipsRef.current, videoClip]
                        : videoClipsRef.current;

                    photosRef.current = updatedPhotos;
                    videoClipsRef.current = updatedVideoClips;

                    const isLastShot = shotNumber >= totalShots;

                    if (isLastShot) {
                        setIsCapturing(false);
                        setCapturedPhotos(updatedPhotos);
                        setCapturedVideoClips(updatedVideoClips);
                        setPhotoSource("photobooth");
                        router.push("/retake");
                        return;
                    }

                    if (captureMode === "Automatic") {
                        nextShotTimeoutRef.current = window.setTimeout(() => {
                            nextShotTimeoutRef.current = null;
                            runShot(shotNumber + 1);
                        }, 700);

                        return;
                    }

                    setIsCapturing(false);
                    return;
                }

                setCountdown(value);
            }, 1000);
        };

        void startCountdown();
    };

    const handleSessionButton = () => {
        if (isCapturing || !isCameraReady) return;

        if (captureError) {
            runShot(currentShot);
            return;
        }

        if (!isSessionStarted) {
            window.scrollTo({ top: 0, behavior: "instant" });
            setIsSessionStarted(true);
            photosRef.current = [];
            videoClipsRef.current = [];
            if (!isSingleRetake) {
                setCapturedPhotos([]);
                clearCapturedVideoClips();
                setPhotoSource(null);
            }
            runShot(1);
            return;
        }

        if (captureMode === "Manual" && !isSessionFinished) {
            window.scrollTo({ top: 0, behavior: "instant" });
            runShot(currentShot + 1);
            return;
        }
    };

    const getButtonText = () => {
        if (!isCameraReady) return "Starting Camera...";
        if (isCapturing) return "Capturing...";
        if (captureError) return "Retry Shot";
        if (!isSessionStarted) return isSingleRetake ? "Start Retake" : "Start Session";
        if (captureMode === "Manual" && !isSessionFinished) return "Continue";

        return "Capturing";
    };

    useEffect(() => {
        window.scrollTo(0, 0);
    }, []);

    return (
        <div className="w-full lg:max-w-[1920px] mx-auto relative">
            {/* Desktop Page Background */}
            <div className="hidden lg:block">
                <PageBackground variant="blue" />
            </div>

            {/* Viewport-responsive Sticky Navbars */}
            <ResponsiveNavbar />

            {/* Main responsive photobooth container */}
            <main id="home" className="blue-striped-main flex min-h-screen flex-col items-center bg-[#e7ebff]">
                <section className="w-full flex relative pb-[calc(80/412*100vw)] md:pb-[calc(100/834*100vw)] lg:pb-[calc(120/1440*var(--dw))] justify-center overflow-hidden">
                    {showFlash && (
                        <>
                            <div
                                className="absolute inset-x-0 top-0 z-[40] h-[25%] pointer-events-none"
                                style={{ background: "linear-gradient(to bottom, white 20%, transparent 100%)" }}
                            />
                            <div
                                className="absolute inset-x-0 bottom-0 z-[40] h-[80%] pointer-events-none"
                                style={{ background: "linear-gradient(to top, white 20%, transparent 100%)" }}
                            />
                            <div
                                className="absolute inset-y-0 left-0 z-[40] w-[18%] pointer-events-none"
                                style={{ background: "linear-gradient(to right, white 10%, transparent 100%)" }}
                            />
                            <div
                                className="absolute inset-y-0 right-0 z-[40] w-[18%] pointer-events-none"
                                style={{ background: "linear-gradient(to left, white 10%, transparent 100%)" }}
                            />
                        </>
                    )}

                    <div className="flex flex-col justify-start items-center mt-[calc(32/412*100vw)] md:mt-[calc(60/834*100vw)] lg:mt-[calc(44/1440*var(--dw))] gap-[calc(24/412*100vw)] md:gap-[calc(24/834*100vw)] lg:gap-[calc(24/1440*var(--dw))]">
                        {/* Back Buttons per viewport */}
                        {!isSessionStarted && (
                            <>
                                <div className="block md:hidden">
                                    <DefaultButton
                                        width={"w-[calc(82/412*100vw)]"}
                                        height={"h-[calc(35/412*100vw)]"}
                                        className="absolute left-[calc(28/412*100vw)]"
                                    >
                                        <Link
                                            href={backRoute}
                                            className="flex gap-[calc(4/412*100vw)] justify-center items-center"
                                        >
                                            <p className="text-[#FEF7FF] font-quicksand font-bold text-[calc(10/412*100vw)] leading-[calc(16/412*100vw)] tracking-tight">
                                                ←
                                            </p>
                                            <p className="text-[#FEF7FF] font-quicksand font-bold text-[calc(14/412*100vw)] leading-[calc(16/412*100vw)] tracking-wide">
                                                Back
                                            </p>
                                        </Link>
                                    </DefaultButton>
                                </div>
                                <div className="hidden md:block lg:hidden">
                                    <DefaultButton
                                        width={"w-[calc(100/834*100vw)]"}
                                        height={"h-[calc(40/834*100vw)]"}
                                        className="absolute left-[calc(36/834*100vw)]"
                                    >
                                        <Link
                                            href={backRoute}
                                            className="flex gap-[calc(4/834*100vw)] justify-center items-center"
                                        >
                                            <p className="text-[#FEF7FF] font-quicksand font-bold text-[calc(12/834*100vw)] leading-[calc(16/834*100vw)] tracking-tight">
                                                ←
                                            </p>
                                            <p className="text-[#FEF7FF] font-quicksand font-semibold text-[calc(16/834*100vw)] leading-[calc(16/834*100vw)] tracking-wide">
                                                Back
                                            </p>
                                        </Link>
                                    </DefaultButton>
                                </div>
                                <div className="hidden lg:block">
                                    <DefaultButton
                                        width={"w-[calc(85/1440*var(--dw))]"}
                                        height={"h-[calc(36/1440*var(--dw))]"}
                                        className="absolute left-[calc(132/1440*var(--dw))]"
                                    >
                                        <Link
                                            href={backRoute}
                                            className="flex gap-[calc(4/1440*var(--dw))] justify-center items-center"
                                        >
                                            <p className="text-[#FEF7FF] font-quicksand font-bold text-[calc(12/1440*var(--dw))] leading-[calc(16/1440*var(--dw))] tracking-tight">
                                                ←
                                            </p>
                                            <p className="text-[#FEF7FF] font-quicksand font-bold text-[calc(18/1440*var(--dw))] leading-[calc(16/1440*var(--dw))] tracking-wide">
                                                Back
                                            </p>
                                        </Link>
                                    </DefaultButton>
                                </div>
                            </>
                        )}

                        {/* Title Headers */}
                        <div className="flex flex-col justify-center items-center">
                            {/* Mobile Title */}
                            <div className="block md:hidden text-center">
                                <Image
                                    src="/ui/photobooth-title.webp"
                                    alt="Photobooth Title"
                                    width={393}
                                    height={186}
                                    priority
                                    className="w-[calc(131/412*100vw)] h-auto object-contain mt-[calc(52/412*100vw)] mx-auto"
                                />
                                <h2 className="text-[#4F4448] font-quicksand font-bold text-[calc(12/412*100vw)] leading-[calc(16/412*100vw)] tracking-tight text-center">
                                    Show your smile and best poses ^^
                                </h2>
                            </div>

                            {/* Tablet Title */}
                            <div className="hidden md:block lg:hidden text-center">
                                <Image
                                    src="/ui/photobooth-title.webp"
                                    alt="Photobooth Title"
                                    width={393}
                                    height={186}
                                    priority
                                    className="w-[calc(176/834*100vw)] h-auto object-contain mt-[calc(-8/834*100vw)] mx-auto"
                                />
                                <h2 className="text-[#4F4448] font-quicksand font-bold text-[calc(18/834*100vw)] leading-[calc(16/834*100vw)] tracking-tight text-center">
                                    Show your smile and best poses ^^
                                </h2>
                            </div>

                            {/* Desktop Title */}
                            {!isSessionStarted && (
                                <div className="hidden lg:block text-center">
                                    <Image
                                        src="/ui/photobooth-title.webp"
                                        alt="Photobooth Title"
                                        width={393}
                                        height={186}
                                        priority
                                        className="w-[calc(182/1440*var(--dw))] h-auto object-contain mt-[calc(16/1440*var(--dw))] mx-auto"
                                    />
                                    <h2 className="text-[#4F4448] font-quicksand font-bold text-[calc(18/1440*var(--dw))] leading-[calc(21/1440*var(--dw))] tracking-tight text-center">
                                        Show your smile and best poses ^^
                                    </h2>
                                </div>
                            )}

                            {/* UNIFIED SINGLE CAMERA CONTAINER */}
                            <div
                                className={`relative w-[calc(384/412*100vw)] md:w-[calc(620/834*100vw)] lg:w-[calc(916/1440*var(--dw))] flex justify-center ${isSessionStarted
                                    ? "mt-[calc(28/412*100vw)] md:mt-[calc(28/834*100vw)] lg:mt-0"
                                    : "mt-[calc(28/412*100vw)] md:mt-[calc(28/834*100vw)] lg:mt-[calc(28/1440*var(--dw))]"
                                    } ${showFlash ? "z-[50]" : ""}`}
                                style={{ aspectRatio: `384 / ${cameraFrameHeightUnits}` }}
                            >
                                <Image
                                    src="/ui/camera-bg.webp"
                                    alt="Photobooth Background"
                                    width={1420}
                                    height={1020}
                                    priority
                                    className="absolute inset-0 w-full h-full"
                                />
                                <div
                                    className={`absolute flex justify-center w-full ${showFlash ? "z-[50]" : "z-10"
                                        }`}
                                    style={{ top: `${(26 / cameraFrameHeightUnits) * 100}%` }}
                                >
                                    <CameraCapture
                                        ref={cameraRef}
                                        width="w-[calc(350/412*100vw)] md:w-[calc(565/834*100vw)] lg:w-[calc(350/384*100%)]"
                                        aspectRatio={frameAspectRatio}
                                        countdown={countdown}
                                        selectedDeviceId={selectedDeviceId}
                                        onCameraChange={setSelectedDeviceId}
                                        onFacingModeChange={setIsBackCamera}
                                        onReadyChange={setIsCameraReady}
                                        onCamerasChange={(cameras) => {
                                            setAvailableCameras(cameras);
                                        }}
                                    />
                                </div>
                            </div>
                        </div>

                        {/* STATS PILLS (Mobile, Tablet, Desktop) */}
                        {/* Mobile Stats Pills */}
                        <div className="flex md:hidden justify-center items-center gap-[calc(8/412*100vw)]">
                            <div className="w-[calc(95/412*100vw)] h-[calc(42/412*100vw)] rounded-[calc(8/412*100vw)] bg-white outline-1 sm:outline-[calc(1.5/412*100vw)] outline-[#3D3538] flex items-center justify-center">
                                <p className="text-[#8D8D8D] font-quicksand font-bold text-[calc(12/412*100vw)] leading-[calc(16/412*100vw)] tracking-tight text-center">
                                    Shot {currentShot} of {totalShots}
                                </p>
                            </div>
                            <div className="w-[calc(70/412*100vw)] h-[calc(42/412*100vw)] rounded-[calc(8/412*100vw)] bg-white outline-1 sm:outline-[calc(1.5/412*100vw)] outline-[#3D3538] flex items-center justify-evenly">
                                <Clock className="w-[calc(14/412*100vw)] h-[calc(14/412*100vw)] text-[#8D8D8D]" />
                                <p className="text-[#8D8D8D] font-quicksand font-bold text-[calc(12/412*100vw)] leading-[calc(16/412*100vw)] tracking-tight text-center">
                                    {timer}s
                                </p>
                            </div>
                            <div className="w-[calc(173/412*100vw)] h-[calc(42/412*100vw)] rounded-[calc(8/412*100vw)] bg-white outline-1 sm:outline-[calc(1.5/412*100vw)] outline-[#3D3538] flex items-center justify-evenly">
                                {videoEnabled ? (
                                    <Video className="w-[calc(15/412*100vw)] h-auto text-[#8D8D8D]" />
                                ) : (
                                    <VideoOff className="w-[calc(15/412*100vw)] h-auto text-[#8D8D8D]" />
                                )}
                                <p className="text-[#8D8D8D] font-quicksand font-bold text-[calc(12/412*100vw)] leading-[calc(16/412*100vw)] tracking-tight text-center">
                                    Video Capture: {videoEnabled ? "On" : "Off"}
                                </p>
                            </div>
                        </div>

                        {/* Tablet Stats Pills */}
                        <div className="hidden md:flex lg:hidden justify-center items-center gap-[calc(8/834*100vw)] mt-[calc(0/834*100vw)]">
                            <div className="w-[calc(183/834*100vw)] h-[calc(47/834*100vw)] rounded-[calc(8/834*100vw)] bg-white outline-1 outline-[#3D3538] flex items-center justify-center">
                                <p className="text-[#8D8D8D] font-quicksand font-bold text-[calc(18/834*100vw)] leading-[calc(16/834*100vw)] tracking-tight text-center">
                                    Shot {currentShot} of {totalShots}
                                </p>
                            </div>
                            <div className="w-[calc(163/834*100vw)] h-[calc(47/834*100vw)] rounded-[calc(8/834*100vw)] bg-white outline-1 outline-[#3D3538] flex items-center justify-start gap-[calc(15/834*100vw)] p-[calc(12/834*100vw)]">
                                <Clock className="w-[calc(20/834*100vw)] h-auto text-[#8D8D8D]" />
                                <p className="text-[#8D8D8D] font-quicksand font-bold text-[calc(18/834*100vw)] leading-[calc(16/834*100vw)] tracking-tight text-center">
                                    {timer}s
                                </p>
                            </div>
                            <div className="w-[calc(206/834*100vw)] h-[calc(47/834*100vw)] rounded-[calc(8/834*100vw)] bg-white outline-1 outline-[#3D3538] flex items-center justify-evenly">
                                {videoEnabled ? (
                                    <Video className="w-[calc(20/834*100vw)] h-auto text-[#8D8D8D]" />
                                ) : (
                                    <VideoOff className="w-[calc(20/834*100vw)] h-auto text-[#8D8D8D]" />
                                )}
                                <p className="text-[#8D8D8D] font-quicksand font-bold text-[calc(18/834*100vw)] leading-[calc(16/834*100vw)] tracking-tight text-center">
                                    Video Capture: {videoEnabled ? "On" : "Off"}
                                </p>
                            </div>
                        </div>

                        {/* Desktop Stats Pills */}
                        <div className="hidden lg:flex justify-center items-center gap-[calc(12/1440*var(--dw))] mt-[calc(0/1440*var(--dw))]">
                            <div className="w-[calc(304/1440*var(--dw))] h-[calc(47/1440*var(--dw))] rounded-[calc(8/1440*var(--dw))] bg-white outline-1 outline-[#3D3538] flex items-center justify-center">
                                <p className="text-[#8D8D8D] font-quicksand font-bold text-[calc(18/1440*var(--dw))] leading-[calc(16/1440*var(--dw))] tracking-tight text-center">
                                    Shot {currentShot} of {totalShots}
                                </p>
                            </div>
                            <div className="w-[calc(209/1440*var(--dw))] h-[calc(47/1440*var(--dw))] rounded-[calc(8/1440*var(--dw))] bg-white outline-1 outline-[#3D3538] flex items-center justify-center gap-[calc(14/1440*var(--dw))] p-[calc(12/1440*var(--dw))]">
                                <Clock className="w-[calc(20/1440*var(--dw))] h-auto text-[#8D8D8D]" />
                                <p className="text-[#8D8D8D] font-quicksand font-bold text-[calc(18/1440*var(--dw))] leading-[calc(16/1440*var(--dw))] tracking-tight text-center">
                                    {timer}s
                                </p>
                            </div>
                            <div className="w-[calc(303/1440*var(--dw))] h-[calc(47/1440*var(--dw))] rounded-[calc(8/1440*var(--dw))] bg-white outline-1 outline-[#3D3538] flex items-center justify-center gap-[calc(14/1440*var(--dw))]">
                                {videoEnabled ? (
                                    <Video className="w-[calc(20/1440*var(--dw))] h-auto text-[#8D8D8D]" />
                                ) : (
                                    <VideoOff className="w-[calc(20/1440*var(--dw))] h-auto text-[#8D8D8D]" />
                                )}
                                <p className="text-[#8D8D8D] font-quicksand font-bold text-[calc(18/1440*var(--dw))] leading-[calc(16/1440*var(--dw))] tracking-tight text-center">
                                    Video Capture: {videoEnabled ? "On" : "Off"}
                                </p>
                            </div>
                        </div>

                        {/* CONTROLS SECTION */}
                        {/* Mobile Controls */}
                        <div className="flex md:hidden flex-col w-[calc(354/412*100vw)] items-center justify-center gap-[calc(12/412*100vw)]">
                            {!isSessionStarted && (
                                <>
                                    {!isSingleRetake && (
                                        <>
                                            <div className="flex gap-[calc(10/412*100vw)] self-end">
                                                <button
                                                    type="button"
                                                    onClick={() => setIsKnowMoreOpen(true)}
                                                    className="flex items-center gap-[calc(6/412*100vw)]"
                                                >
                                                    <p className="text-[calc(14/412*100vw)] font-quicksand font-semibold text-[#3D568F]">
                                                        Know More
                                                    </p>
                                                    <CircleQuestionMark
                                                        strokeWidth={1.5}
                                                        className="w-[calc(20/412*100vw)] h-[calc(20/412*100vw)] text-[#3D568F]"
                                                    />
                                                </button>
                                            </div>

                                            <SelectButton
                                                value={captureMode}
                                                onChange={setCaptureMode}
                                                choices={["Automatic", "Manual"]}
                                                rounded="rounded-[calc(40/412*100vw)]"
                                                className="flex-1"
                                            />
                                        </>
                                    )}

                                    <div className="flex gap-[calc(5/412*100vw)]">
                                        <FlashOption flash={flash} onFlashChange={setFlash} />
                                        <CameraOption
                                            availableCameras={availableCameras}
                                            selectedDeviceId={selectedDeviceId}
                                            onCameraChange={setSelectedDeviceId}
                                        />
                                    </div>
                                </>
                            )}

                            <button
                                type="button"
                                onClick={handleSessionButton}
                                disabled={!isCameraReady || isCapturing}
                                className={`w-full ${showFlash ? "relative z-[50]" : ""}`}
                            >
                                <ActionButton
                                    width="w-full"
                                    height="h-[calc(40/412*100vw)]"
                                    color={isCapturing || !isCameraReady ? "bg-[#F6F6F6]" : "bg-[#3D568F]"}
                                    shadow={`shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_rgba(61,86,143,1),inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)] ${isSessionStarted
                                        ? "mt-[calc(4/412*100vw)]"
                                        : "mt-[calc(28/412*100vw)]"
                                        }`}
                                >
                                    <h3 className="font-happy text-white text-[calc(18/412*100vw)] font-normal leading-8 [-webkit-text-stroke:calc(1/412*100vw)_#4F4448]">
                                        {getButtonText()}
                                    </h3>
                                </ActionButton>
                            </button>
                            {captureError && (
                                <p className="text-center text-[#B3261E] font-quicksand font-bold text-[calc(11/412*100vw)] leading-[calc(16/412*100vw)]">
                                    {captureError}
                                </p>
                            )}
                        </div>

                        {/* Tablet Controls */}
                        <div className="hidden md:flex lg:hidden flex-col w-[calc(564/834*100vw)] items-center justify-center gap-[calc(12/834*100vw)] mt-[calc(0/834*100vw)]">
                            {!isSessionStarted && (
                                <>
                                    {!isSingleRetake && (
                                        <>
                                            <div className="flex gap-[calc(10/834*100vw)] self-end">
                                                <button
                                                    type="button"
                                                    onClick={() => setIsKnowMoreOpen(true)}
                                                    className="flex items-center gap-[calc(6/834*100vw)]"
                                                >
                                                    <p className="text-[calc(14/834*100vw)] font-quicksand font-semibold text-[#3D568F]">
                                                        Know More
                                                    </p>
                                                    <CircleQuestionMark
                                                        strokeWidth={1.5}
                                                        className="w-[calc(20/834*100vw)] h-[calc(20/834*100vw)] text-[#3D568F]"
                                                    />
                                                </button>
                                            </div>

                                            <SelectButton
                                                value={captureMode}
                                                onChange={setCaptureMode}
                                                choices={["Automatic", "Manual"]}
                                                rounded="rounded-[calc(40/834*100vw)]"
                                                className="flex-1"
                                            />
                                        </>
                                    )}

                                    <div className="flex gap-[calc(5/834*100vw)]">
                                        <FlashOption flash={flash} onFlashChange={setFlash} />
                                        <CameraOption
                                            availableCameras={availableCameras}
                                            selectedDeviceId={selectedDeviceId}
                                            onCameraChange={setSelectedDeviceId}
                                        />
                                    </div>
                                </>
                            )}
                            <button
                                type="button"
                                onClick={handleSessionButton}
                                disabled={!isCameraReady || isCapturing}
                                className={`w-full ${showFlash ? "relative z-[50]" : ""}`}
                            >
                                <ActionButton
                                    width="w-full"
                                    height="h-[calc(53/834*100vw)]"
                                    color={isCapturing || !isCameraReady ? "bg-[#F6F6F6]" : "bg-[#3D568F]"}
                                    shadow={`shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] ${isSessionStarted
                                        ? "mt-[calc(4/834*100vw)]"
                                        : "mt-[calc(28/834*100vw)]"
                                        }`}
                                >
                                    <h3 className="font-happy text-white text-[calc(18/834*100vw)] font-normal leading-8 [-webkit-text-stroke:calc(1/834*100vw)_#4F4448]">
                                        {getButtonText()}
                                    </h3>
                                </ActionButton>
                            </button>
                            {captureError && (
                                <p className="text-center text-[#B3261E] font-quicksand font-bold text-[calc(14/834*100vw)] leading-[calc(18/834*100vw)]">
                                    {captureError}
                                </p>
                            )}
                        </div>

                        {/* Desktop Controls */}
                        <div className="hidden lg:flex flex-col w-[calc(840/1440*var(--dw))] items-center justify-center gap-[calc(12/1440*var(--dw))] mt-[calc(0/1440*var(--dw))]">
                            {!isSessionStarted && (
                                <>
                                    {!isSingleRetake && (
                                        <>
                                            <div className="flex gap-[calc(10/1440*var(--dw))] self-end">
                                                <button
                                                    type="button"
                                                    onClick={() => setIsKnowMoreOpen(true)}
                                                    className="flex items-center gap-[calc(6/1440*var(--dw))]"
                                                >
                                                    <p className="text-[calc(16/1440*var(--dw))] font-quicksand font-semibold text-[#3D568F]">
                                                        Know More
                                                    </p>
                                                    <CircleQuestionMark
                                                        strokeWidth={2}
                                                        className="w-[calc(20/1440*var(--dw))] h-[calc(20/1440*var(--dw))] text-[#3D568F]"
                                                    />
                                                </button>
                                            </div>

                                            <SelectButton
                                                width="w-[calc(840/1440*var(--dw))]"
                                                value={captureMode}
                                                onChange={setCaptureMode}
                                                choices={["Automatic", "Manual"]}
                                                rounded="rounded-[calc(40/1440*var(--dw))]"
                                                className="flex-1"
                                            />
                                        </>
                                    )}

                                    <div className="flex gap-[calc(5/1440*var(--dw))]">
                                        <FlashOption flash={flash} onFlashChange={setFlash} />
                                        <CameraOption
                                            availableCameras={availableCameras}
                                            selectedDeviceId={selectedDeviceId}
                                            onCameraChange={setSelectedDeviceId}
                                        />
                                    </div>
                                </>
                            )}
                            <button
                                type="button"
                                onClick={handleSessionButton}
                                disabled={!isCameraReady || isCapturing}
                                className={`w-full ${showFlash ? "relative z-[50]" : ""}`}
                            >
                                <ActionButton
                                    width="w-full"
                                    height="h-[calc(64/1440*var(--dw))]"
                                    color={isCapturing || !isCameraReady ? "bg-[#F6F6F6]" : "bg-[#3D568F]"}
                                    shadow={`shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] ${isSessionStarted
                                        ? "mt-[calc(4/1440*var(--dw))]"
                                        : "mt-[calc(28/1440*var(--dw))]"
                                        }`}
                                >
                                    <h3 className="font-happy text-white text-[calc(24/1440*var(--dw))] font-normal leading-8 [-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448]">
                                        {getButtonText()}
                                    </h3>
                                </ActionButton>
                            </button>
                            {captureError && (
                                <p className="text-center text-[#B3261E] font-quicksand font-bold text-[calc(14/1440*var(--dw))] leading-[calc(18/1440*var(--dw))]">
                                    {captureError}
                                </p>
                            )}
                        </div>
                    </div>
                </section>
            </main>

            {isKnowMoreOpen && (
                <PhotoboothKnowMoreModal onClose={() => setIsKnowMoreOpen(false)} />
            )}
        </div>
    );
}
