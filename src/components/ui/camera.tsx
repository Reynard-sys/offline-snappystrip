"use client";

import {
    forwardRef,
    useCallback,
    useEffect,
    useImperativeHandle,
    useRef,
    useState,
} from "react";
import {
    getAvailableSnappyCameras,
    readSavedSnappyCameraKey,
    saveSnappyCameraPreference,
} from "@/lib/camera/camera-service";
import {
    getSnappyCameraKey,
    parseSnappyCameraKey,
    type SnappyCamera,
} from "@/lib/camera/snappy-camera";
import {
    captureNativeUsbPhoto,
    startNativeUsbCamera,
    stopNativeUsbCamera,
    updateNativeUsbPreviewBounds,
    updateNativeUsbCountdown,
} from "@/lib/camera/usb-camera-provider";
import { createObjectUrl } from "@/lib/object-url";

export type CameraCaptureRef = {
    takePhoto: () => Promise<string | null>;
    switchCamera: () => void;
    getStream: () => MediaStream | null;
    isReady: () => boolean;
    shouldMirrorCapture: () => boolean;
    isNativeUsbActive: () => boolean;
};

type CameraProps = {
    width?: string;
    aspectRatio?: number;
    rounded?: string;
    countdown?: number | null;
    selectedDeviceId?: string;
    onCamerasChange?: (cameras: SnappyCamera[]) => void;
    onCameraChange?: (deviceId: string) => void;
    onFacingModeChange?: (isBackCamera: boolean) => void;
    onReadyChange?: (isReady: boolean) => void;
};

const CAMERA_CAPTURE_WIDTH = 1280;
const CAMERA_CAPTURE_HEIGHT = 720;
const CAMERA_CAPTURE_FRAME_RATE = 30;
const CAMERA_START_RETRY_DELAYS_MS = [0, 300, 700];

const CameraCapture = forwardRef<CameraCaptureRef, CameraProps>(
    (
        {
            width = "w-[calc(350/412*100vw)] md:w-[calc(565/834*100vw)] lg:w-[calc(835/1440*var(--dw))]",
            aspectRatio = 16 / 9,
            rounded = "rounded-[calc(8/412*100vw)] md:rounded-[calc(8/834*100vw)] lg:rounded-[calc(8/1440*var(--dw))]",
            countdown = null,
            selectedDeviceId,
            onCamerasChange,
            onCameraChange,
            onFacingModeChange,
            onReadyChange,
        },
        ref,
    ) => {
        const previewRef = useRef<HTMLDivElement | null>(null);
        const videoRef = useRef<HTMLVideoElement | null>(null);
        const streamRef = useRef<MediaStream | null>(null);
        const cameraReadyRef = useRef(false);
        const mountedRef = useRef(false);
        const startRequestIdRef = useRef(0);
        const availableCamerasRef = useRef<SnappyCamera[]>([]);
        const activeCameraRef = useRef<SnappyCamera | null>(null);
        const activeDeviceIdRef = useRef<string | undefined>(undefined);
        const pendingDeviceIdRef = useRef<string | undefined>(undefined);
        const selectedDeviceIdRef = useRef<string | undefined>(selectedDeviceId);
        const onCamerasChangeRef = useRef(onCamerasChange);
        const onCameraChangeRef = useRef(onCameraChange);
        const onFacingModeChangeRef = useRef(onFacingModeChange);
        const onReadyChangeRef = useRef(onReadyChange);
        const shouldMirrorCaptureRef = useRef(true);

        const [shouldMirrorPreview, setShouldMirrorPreview] = useState(true);
        const [activeCamera, setActiveCameraState] = useState<SnappyCamera | null>(null);

        const [error, setError] = useState<string | null>(null);

        useEffect(() => {
            selectedDeviceIdRef.current = selectedDeviceId;
        }, [selectedDeviceId]);

        useEffect(() => {
            onCamerasChangeRef.current = onCamerasChange;
        }, [onCamerasChange]);

        useEffect(() => {
            onCameraChangeRef.current = onCameraChange;
        }, [onCameraChange]);

        useEffect(() => {
            onFacingModeChangeRef.current = onFacingModeChange;
        }, [onFacingModeChange]);

        useEffect(() => {
            onReadyChangeRef.current = onReadyChange;
            onReadyChange?.(cameraReadyRef.current);
        }, [onReadyChange]);

        const setCameraReady = useCallback((isReady: boolean) => {
            cameraReadyRef.current = isReady;

            if (mountedRef.current) {
                onReadyChangeRef.current?.(isReady);
            }
        }, []);

        const stopCurrentStream = useCallback(() => {
            const video = videoRef.current;
            const stream = streamRef.current;
            const activeCamera = activeCameraRef.current;

            setCameraReady(false);

            if (video) {
                video.pause();
                video.srcObject = null;
            }

            stream?.getTracks().forEach((track) => track.stop());
            streamRef.current = null;

            if (activeCamera?.source === "usb") {
                stopNativeUsbCamera();
            }
        }, [setCameraReady]);

        const getCameraShouldMirror = useCallback((
            device?: MediaDeviceInfo,
            facingMode?: string,
        ) => {
            if (facingMode) {
                return facingMode !== "environment";
            }

            const label = device?.label.toLowerCase() ?? "";

            if (
                label.includes("back") ||
                label.includes("rear") ||
                label.includes("environment")
            ) {
                return false;
            }

            return true;
        }, []);

        const setMirrorMode = useCallback((shouldMirror: boolean) => {
            shouldMirrorCaptureRef.current = shouldMirror;
            if (mountedRef.current) {
                setShouldMirrorPreview(shouldMirror);
                onFacingModeChangeRef.current?.(!shouldMirror);
            }
        }, []);

        const setActiveDeviceId = useCallback((deviceId?: string) => {
            activeDeviceIdRef.current = deviceId;
        }, []);

        const setActiveCamera = useCallback((camera: SnappyCamera | null) => {
            activeCameraRef.current = camera;

            if (mountedRef.current) {
                setActiveCameraState(camera);
            }
        }, []);

        const setCameraDevices = useCallback((cameras: SnappyCamera[]) => {
            availableCamerasRef.current = cameras;

            if (!mountedRef.current) return;

            onCamerasChangeRef.current?.(cameras);
        }, []);

        const getCameras = useCallback(async () => {
            const cameras = await getAvailableSnappyCameras();

            setCameraDevices(cameras);

            return cameras;
        }, [setCameraDevices]);

        const startCamera = useCallback(async (
            deviceId?: string,
            cameraDevices = availableCamerasRef.current,
        ) => {
            const requestId = ++startRequestIdRef.current;
            pendingDeviceIdRef.current = deviceId;

            try {
                if (mountedRef.current) {
                    setError(null);
                }

                stopCurrentStream();

                const parsedCameraKey = parseSnappyCameraKey(deviceId);
                const selectedCamera = parsedCameraKey
                    ? cameraDevices.find(
                        (camera) =>
                            camera.id === parsedCameraKey.id &&
                            camera.source === parsedCameraKey.source,
                    )
                    : cameraDevices.find((camera) => camera.id === deviceId);

                if (selectedCamera?.source === "usb") {
                    const didStart = await startNativeUsbCamera(
                        selectedCamera.id,
                        previewRef.current,
                    );

                    if (
                        !mountedRef.current ||
                        requestId !== startRequestIdRef.current
                    ) {
                        stopNativeUsbCamera();
                        return;
                    }

                    if (!didStart) {
                        throw new Error("USB camera could not start. Select another camera and try again.");
                    }

                    const activeCameraKey = getSnappyCameraKey(selectedCamera);

                    setMirrorMode(false);
                    streamRef.current = null;
                    setActiveCamera(selectedCamera);
                    setActiveDeviceId(activeCameraKey);
                    pendingDeviceIdRef.current = undefined;
                    saveSnappyCameraPreference(selectedCamera);
                    onCameraChangeRef.current?.(activeCameraKey);
                    setCameraReady(true);

                    return true;
                }

                const browserDeviceId = selectedCamera?.source === "browser"
                    ? selectedCamera.id
                    : deviceId;

                const videoConstraints: MediaTrackConstraints = browserDeviceId
                    ? {
                        deviceId: { exact: browserDeviceId },
                        width: { ideal: CAMERA_CAPTURE_WIDTH },
                        height: { ideal: CAMERA_CAPTURE_HEIGHT },
                        aspectRatio: { ideal: 16 / 9 },
                        frameRate: { min: 24, ideal: CAMERA_CAPTURE_FRAME_RATE, max: CAMERA_CAPTURE_FRAME_RATE },
                    }
                    : {
                        facingMode: "user",
                        width: { ideal: CAMERA_CAPTURE_WIDTH },
                        height: { ideal: CAMERA_CAPTURE_HEIGHT },
                        aspectRatio: { ideal: 16 / 9 },
                        frameRate: { min: 24, ideal: CAMERA_CAPTURE_FRAME_RATE, max: CAMERA_CAPTURE_FRAME_RATE },
                    };
                const fallbackVideoConstraints: MediaTrackConstraints = {
                    ...videoConstraints,
                    frameRate: { ideal: CAMERA_CAPTURE_FRAME_RATE, max: CAMERA_CAPTURE_FRAME_RATE },
                };
                const requestStream = async (constraints: MediaTrackConstraints) => {
                    let lastError: unknown = null;

                    for (
                        let attempt = 0;
                        attempt < CAMERA_START_RETRY_DELAYS_MS.length;
                        attempt += 1
                    ) {
                        const delayMs = CAMERA_START_RETRY_DELAYS_MS[attempt];

                        if (delayMs > 0) {
                            await new Promise((resolve) => window.setTimeout(resolve, delayMs));
                        }

                        if (!mountedRef.current || requestId !== startRequestIdRef.current) {
                            return null;
                        }

                        try {
                            return await navigator.mediaDevices.getUserMedia({
                                video: constraints,
                                audio: false,
                            });
                        } catch (error) {
                            lastError = error;
                            const isTransientCameraReleaseError =
                                error instanceof DOMException
                                && (error.name === "NotReadableError" || error.name === "AbortError");

                            if (
                                !isTransientCameraReleaseError
                                || attempt === CAMERA_START_RETRY_DELAYS_MS.length - 1
                            ) {
                                throw error;
                            }
                        }
                    }

                    throw lastError;
                };

                let stream: MediaStream | null;

                try {
                    stream = await requestStream(videoConstraints);
                } catch (err) {
                    if (!(err instanceof DOMException) || err.name !== "OverconstrainedError") {
                        throw err;
                    }

                    stream = await requestStream(fallbackVideoConstraints);
                }

                if (!stream) return false;

                if (
                    !mountedRef.current ||
                    requestId !== startRequestIdRef.current
                ) {
                    stream.getTracks().forEach((track) => track.stop());
                    return;
                }

                const activeTrack = stream.getVideoTracks()[0];
                if (!activeTrack) {
                    stream.getTracks().forEach((track) => track.stop());
                    throw new Error("The camera did not provide a video track.");
                }

                const activeSettings = activeTrack.getSettings();
                const activeDeviceId = activeSettings.deviceId || browserDeviceId;
                const activeDevice = cameraDevices.find(
                    (camera) => camera.source === "browser" && camera.id === activeDeviceId,
                );

                setMirrorMode(
                    getCameraShouldMirror(activeDevice?.browserDevice, activeSettings.facingMode),
                );

                streamRef.current = stream;

                const activeBrowserCamera = activeDevice ?? (
                    activeDeviceId
                        ? {
                            id: activeDeviceId,
                            label: "Camera",
                            source: "browser" as const,
                        }
                        : null
                );
                const activeCameraKey = activeBrowserCamera
                    ? getSnappyCameraKey(activeBrowserCamera)
                    : activeDeviceId;

                setActiveCamera(activeBrowserCamera);
                setActiveDeviceId(activeCameraKey);
                pendingDeviceIdRef.current = undefined;
                if (activeBrowserCamera) {
                    saveSnappyCameraPreference(activeBrowserCamera);
                    onCameraChangeRef.current?.(getSnappyCameraKey(activeBrowserCamera));
                }

                if (videoRef.current) {
                    videoRef.current.srcObject = stream;
                    await videoRef.current.play().catch(() => { });
                }

                const isReady = stream.active && activeTrack.readyState === "live";
                setCameraReady(isReady);

                activeTrack.addEventListener("ended", () => {
                    if (streamRef.current !== stream) return;

                    setCameraReady(false);
                    if (mountedRef.current) {
                        setError("Camera connection ended. Please return and open the photobooth again.");
                    }
                }, { once: true });

                return isReady;
            } catch (err) {
                if (
                    !mountedRef.current ||
                    requestId !== startRequestIdRef.current
                ) {
                    return;
                }

                pendingDeviceIdRef.current = undefined;
                setActiveDeviceId(undefined);
                setActiveCamera(null);
                setCameraReady(false);

                const message =
                    err instanceof DOMException && err.name === "NotAllowedError"
                        ? "Camera permission denied. Please allow camera access in your browser settings."
                        : err instanceof Error
                            ? `Camera error: ${err.message}`
                            : "Camera error: Something went wrong.";

                setError(message);
                console.error(message);
                return false;
            }
        }, [
            getCameraShouldMirror,
            setActiveDeviceId,
            setActiveCamera,
            setCameraReady,
            setMirrorMode,
            stopCurrentStream,
        ]);

        const switchCamera = useCallback(() => {
            const cameras = availableCamerasRef.current;
            if (cameras.length <= 1) return;

            const currentIndex = cameras.findIndex(
                (camera) => getSnappyCameraKey(camera) === activeDeviceIdRef.current,
            );

            const nextIndex =
                currentIndex === -1
                    ? 0
                    : (currentIndex + 1) % cameras.length;
            const nextDeviceId = getSnappyCameraKey(cameras[nextIndex]);

            if (onCameraChangeRef.current) {
                onCameraChangeRef.current(nextDeviceId);
                return;
            }

            void startCamera(nextDeviceId, cameras);
        }, [startCamera]);

        const takePhoto = useCallback(async () => {
            if (activeCameraRef.current?.source === "usb") {
                return captureNativeUsbPhoto();
            }

            const video = videoRef.current;
            if (!video) return null;

            const videoWidth = video.videoWidth;
            const videoHeight = video.videoHeight;

            if (!videoWidth || !videoHeight) return null;

            const targetAspect = aspectRatio;
            const currentAspect = videoWidth / videoHeight;

            let sourceX = 0;
            let sourceY = 0;
            let sourceWidth = videoWidth;
            let sourceHeight = videoHeight;

            if (currentAspect < targetAspect) {
                sourceHeight = videoWidth / targetAspect;
                sourceY = (videoHeight - sourceHeight) / 2;
            } else if (currentAspect > targetAspect) {
                sourceWidth = videoHeight * targetAspect;
                sourceX = (videoWidth - sourceWidth) / 2;
            }

            const canvasWidth = Math.round(sourceWidth);
            const canvasHeight = Math.round(sourceHeight);

            const canvas = document.createElement("canvas");
            canvas.width = canvasWidth;
            canvas.height = canvasHeight;

            const ctx = canvas.getContext("2d");
            if (!ctx) return null;

            if (shouldMirrorCaptureRef.current) {
                ctx.translate(canvasWidth, 0);
                ctx.scale(-1, 1);
            }

            ctx.drawImage(
                video,
                sourceX,
                sourceY,
                sourceWidth,
                sourceHeight,
                0,
                0,
                canvasWidth,
                canvasHeight,
            );

            return new Promise<string | null>((resolve) => {
                canvas.toBlob(
                    (blob) => {
                        resolve(blob ? createObjectUrl(blob) : null);
                    },
                    "image/jpeg",
                    0.95,
                );
            });
        }, [aspectRatio]);

        useImperativeHandle(ref, () => ({
            takePhoto,
            switchCamera,
            getStream: () => streamRef.current,
            isReady: () => cameraReadyRef.current,
            shouldMirrorCapture: () => shouldMirrorCaptureRef.current,
            isNativeUsbActive: () => activeCameraRef.current?.source === "usb",
        }), [switchCamera, takePhoto]);

        useEffect(() => {
            mountedRef.current = true;
            let cancelled = false;

            const initializeCamera = async () => {
                try {
                    const cameras = await getCameras();
                    const savedCameraKey = readSavedSnappyCameraKey(cameras);
                    const didStartCamera = await startCamera(
                        selectedDeviceIdRef.current || savedCameraKey || undefined,
                        cameras,
                    );
                    if (cancelled || !mountedRef.current || !didStartCamera) {
                        return;
                    }

                    await getCameras();
                } catch (err) {
                    if (cancelled || !mountedRef.current) {
                        return;
                    }

                    const message =
                        err instanceof DOMException && err.name === "NotAllowedError"
                            ? "Camera permission denied. Please allow camera access."
                            : err instanceof Error
                                ? `Camera error: ${err.message}`
                                : "Camera error: Something went wrong.";

                    console.error(message);
                    setError(message);
                }
            };

            initializeCamera();

            return () => {
                cancelled = true;
                mountedRef.current = false;
                startRequestIdRef.current += 1;
                stopCurrentStream();
            };
        }, [getCameras, startCamera, stopCurrentStream]);

        useEffect(() => {
            if (
                selectedDeviceId &&
                selectedDeviceId !== activeDeviceIdRef.current &&
                selectedDeviceId !== pendingDeviceIdRef.current
            ) {
                void startCamera(selectedDeviceId);
            }
        }, [selectedDeviceId, startCamera]);

        useEffect(() => {
            if (activeCamera?.source !== "usb") return;

            const refreshUsbPreviewBounds = () => {
                if (!previewRef.current) return;

                void updateNativeUsbPreviewBounds(previewRef.current);
            };

            refreshUsbPreviewBounds();
            window.addEventListener("resize", refreshUsbPreviewBounds);
            window.addEventListener("orientationchange", refreshUsbPreviewBounds);
            window.addEventListener("scroll", refreshUsbPreviewBounds, true);

            return () => {
                window.removeEventListener("resize", refreshUsbPreviewBounds);
                window.removeEventListener("orientationchange", refreshUsbPreviewBounds);
                window.removeEventListener("scroll", refreshUsbPreviewBounds, true);
            };
        }, [activeCamera, aspectRatio]);

        useEffect(() => {
            const refreshCameras = async () => {
                const cameras = await getCameras();
                const currentCamera = activeCameraRef.current;

                if (
                    currentCamera?.source === "usb" &&
                    !cameras.some(
                        (camera) =>
                            camera.source === "usb" && camera.id === currentCamera.id,
                    )
                ) {
                    setCameraReady(false);
                    setActiveCamera(null);
                    setActiveDeviceId(undefined);
                    setError("USB camera disconnected. Select another camera.");
                }
            };

            window.addEventListener("snappyusbchange", refreshCameras);
            window.addEventListener("snappyusbdisconnect", refreshCameras);

            return () => {
                window.removeEventListener("snappyusbchange", refreshCameras);
                window.removeEventListener("snappyusbdisconnect", refreshCameras);
            };
        }, [getCameras, setActiveCamera, setActiveDeviceId, setCameraReady]);

        useEffect(() => {
            if (activeCamera?.source === "usb") {
                void updateNativeUsbCountdown(countdown ?? -1);
            }
        }, [activeCamera, countdown]);

        return (
            <div
                ref={previewRef}
                data-snappy-usb-preview={activeCamera?.source === "usb" ? "active" : undefined}
                style={{ aspectRatio: String(aspectRatio) }}
                className={`
                    ${width}
                    ${rounded}
                    relative
                    overflow-hidden
                    bg-white
                    outline-2
                    sm:outline-[calc(2.5/412*100vw)]
                    md:outline-[calc(3/834*100vw)]
                    lg:outline-[calc(5/1440*var(--dw))]
                    outline-[#4F4448]
                `}
            >
                <video
                    ref={videoRef}
                    className="absolute inset-0 h-full w-full object-cover"
                    style={
                        shouldMirrorPreview ? { transform: "scaleX(-1)" } : {}
                    }
                    autoPlay
                    playsInline
                    muted
                />
                {error && (
                    <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/60 px-[calc(16/412*100vw)] md:px-[calc(16/834*100vw)] lg:px-[calc(16/1440*var(--dw))]">
                        <p className="text-center font-quicksand text-[calc(14/412*100vw)] md:text-[calc(16/834*100vw)] lg:text-[calc(18/1440*var(--dw))] font-bold text-white">
                            {error}
                        </p>
                    </div>
                )}

                {countdown !== null && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                        <div className="text-7xl font-extrabold text-white">
                            {countdown}
                        </div>
                    </div>
                )}
            </div>
        );
    },
);

CameraCapture.displayName = "CameraCapture";

export default CameraCapture;
