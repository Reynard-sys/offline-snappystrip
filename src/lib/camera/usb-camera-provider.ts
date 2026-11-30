import { createObjectUrl } from "@/lib/object-url";
import type { SnappyCamera } from "@/lib/camera/snappy-camera";

type BridgePrimitive = boolean | string | number | null | undefined;
type BridgeReturn<T> = T | string | Promise<T | string>;

type UsbBridgeCamera = {
    id?: unknown;
    deviceId?: unknown;
    label?: unknown;
    name?: unknown;
    type?: unknown;
    connected?: unknown;
};

type UsbCaptureResult = {
    dataUrl?: unknown;
    base64?: unknown;
    mimeType?: unknown;
    url?: unknown;
};

type PreviewBounds = {
    x: number;
    y: number;
    width: number;
    height: number;
    devicePixelRatio: number;
};

type SnappyUsbBridge = {
    isAvailable?: () => BridgeReturn<BridgePrimitive>;
    getCameras?: () => BridgeReturn<UsbBridgeCamera[]>;
    startCamera?: (cameraId: string) => BridgeReturn<BridgePrimitive>;
    capture?: () => BridgeReturn<UsbCaptureResult | string>;
    stopCamera?: () => BridgeReturn<BridgePrimitive>;
    setPreviewBounds?: (boundsJson: string) => BridgeReturn<BridgePrimitive>;
    setCountdown?: (countdown: number) => BridgeReturn<BridgePrimitive>;
    print?: (dataUrl: string) => BridgeReturn<BridgePrimitive>;
};

declare global {
    interface Window {
        SnappyUSB?: SnappyUsbBridge;
    }
}

const parseBridgeJson = <T>(value: T | string): T | string => {
    if (typeof value !== "string") return value;

    try {
        return JSON.parse(value) as T;
    } catch {
        return value;
    }
};

const bridgeValueToBoolean = (value: BridgePrimitive | string) => {
    if (typeof value === "boolean") return value;
    if (typeof value === "number") return value !== 0;
    if (typeof value !== "string") return Boolean(value);

    const normalized = value.trim().toLowerCase();

    return normalized === "true" || normalized === "1" || normalized === "available";
};

const getBridge = () => {
    if (typeof window === "undefined") return null;

    return window.SnappyUSB ?? null;
};

export const hasNativeUsbCameraBridge = async () => {
    const bridge = getBridge();
    if (!bridge) return false;

    if (!bridge.isAvailable) return true;

    try {
        const value = parseBridgeJson(await bridge.isAvailable());
        return bridgeValueToBoolean(value as BridgePrimitive | string);
    } catch (error) {
        console.error("USB camera bridge availability check failed", error);
        return false;
    }
};

export const getNativeUsbCameras = async (): Promise<SnappyCamera[]> => {
    const bridge = getBridge();
    if (!bridge || !(await hasNativeUsbCameraBridge())) return [];

    try {
        const rawValue = parseBridgeJson(await bridge.getCameras!());
        const cameras = Array.isArray(rawValue) ? rawValue : [];

        return cameras
            .map((camera, index): SnappyCamera | null => {
                const id = typeof camera.id === "string"
                    ? camera.id
                    : typeof camera.deviceId === "string"
                        ? camera.deviceId
                        : "";

                if (!id || camera.connected === false) return null;

                const label = typeof camera.label === "string" && camera.label.trim()
                    ? camera.label.trim()
                    : typeof camera.name === "string" && camera.name.trim()
                        ? camera.name.trim()
                        : `USB Camera ${index + 1}`;

                return {
                    id,
                    label,
                    source: "usb",
                };
            })
            .filter((camera): camera is SnappyCamera => camera !== null);
    } catch (error) {
        console.error("USB camera enumeration failed", error);
        return [];
    }
};

export const startNativeUsbCamera = async (
    cameraId: string,
    previewElement?: HTMLElement | null,
) => {
    const bridge = getBridge();
    if (!bridge) return false;

    try {
        const startedValue = parseBridgeJson(await bridge.startCamera!(cameraId));
        const didStart = startedValue === undefined || bridgeValueToBoolean(
            startedValue as BridgePrimitive | string,
        );

        if (didStart && previewElement) {
            await updateNativeUsbPreviewBounds(previewElement);
        }

        return didStart;
    } catch (error) {
        console.error("USB camera start failed", error);
        return false;
    }
};

export const stopNativeUsbCamera = () => {
    const bridge = getBridge();
    if (!bridge) return;

    try {
        void Promise.resolve(bridge.stopCamera!()).catch((error) => {
            console.error("USB camera stop failed", error);
        });
    } catch (error) {
        console.error("USB camera stop failed", error);
    }
};

export const updateNativeUsbPreviewBounds = async (previewElement: HTMLElement) => {
    const bridge = getBridge();
    if (!bridge) return;

    const rect = previewElement.getBoundingClientRect();
    const bounds: PreviewBounds = {
        x: rect.left,
        y: rect.top,
        width: rect.width,
        height: rect.height,
        devicePixelRatio: window.devicePixelRatio || 1,
    };

    try {
        await bridge.setPreviewBounds!(JSON.stringify(bounds));
    } catch (error) {
        console.error("USB camera preview bounds update failed", error);
    }
};

export const updateNativeUsbCountdown = async (countdown: number) => {
    const bridge = getBridge();
    if (!bridge || !bridge.setCountdown) return;

    try {
        await bridge.setCountdown(countdown);
    } catch (error) {
        console.error("USB camera countdown update failed", error);
    }
};

export const nativeUsbPrint = async (dataUrl: string) => {
    const bridge = getBridge();
    if (!bridge || !bridge.print) return false;

    try {
        await bridge.print(dataUrl);
        return true;
    } catch (error) {
        console.error("USB camera native print failed", error);
        return false;
    }
};

const base64ToBlob = (base64: string, mimeType: string) => {
    const binary = window.atob(base64);
    const bytes = new Uint8Array(binary.length);

    for (let index = 0; index < binary.length; index += 1) {
        bytes[index] = binary.charCodeAt(index);
    }

    return new Blob([bytes], { type: mimeType });
};

const captureResultToBlob = async (captureResult: UsbCaptureResult | string) => {
    if (typeof captureResult === "string") {
        if (captureResult.startsWith("data:")) {
            return fetch(captureResult).then((response) => response.blob());
        }

        if (/^[A-Za-z0-9+/]+=*$/.test(captureResult.trim())) {
            return base64ToBlob(captureResult.trim(), "image/jpeg");
        }

        return fetch(captureResult).then((response) => response.blob());
    }

    const mimeType = typeof captureResult.mimeType === "string"
        ? captureResult.mimeType
        : "image/jpeg";

    if (typeof captureResult.dataUrl === "string") {
        return fetch(captureResult.dataUrl).then((response) => response.blob());
    }

    if (typeof captureResult.base64 === "string") {
        return base64ToBlob(captureResult.base64, mimeType);
    }

    if (typeof captureResult.url === "string") {
        return fetch(captureResult.url).then((response) => response.blob());
    }

    return null;
};

export const captureNativeUsbPhoto = async () => {
    const bridge = getBridge();
    if (!bridge) return null;

    try {
        const rawValue = parseBridgeJson(await bridge.capture!());
        const blob = await captureResultToBlob(rawValue as UsbCaptureResult | string);

        return blob ? createObjectUrl(blob) : null;
    } catch (error) {
        console.error("USB camera capture failed", error);
        return null;
    }
};
