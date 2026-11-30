import {
    browserDeviceToSnappyCamera,
    getSnappyCameraKey,
    SNAPPY_CAMERA_PREFERENCE_KEY,
    type SnappyCamera,
} from "@/lib/camera/snappy-camera";
import { getNativeUsbCameras } from "@/lib/camera/usb-camera-provider";

export const getAvailableSnappyCameras = async (): Promise<SnappyCamera[]> => {
    const browserCameras = await navigator.mediaDevices
        .enumerateDevices()
        .then((devices) => devices
            .filter((device) => device.kind === "videoinput")
            .map(browserDeviceToSnappyCamera));
    const usbCameras = await getNativeUsbCameras();

    return [...browserCameras, ...usbCameras];
};

export const readSavedSnappyCameraKey = (cameras: SnappyCamera[]) => {
    if (typeof window === "undefined") return "";

    try {
        const savedValue = window.localStorage.getItem(SNAPPY_CAMERA_PREFERENCE_KEY);
        if (!savedValue) return "";

        const savedCamera = JSON.parse(savedValue) as Partial<SnappyCamera>;
        if (!savedCamera.id || !savedCamera.source) return "";

        const matchingCamera = cameras.find(
            (camera) => camera.id === savedCamera.id && camera.source === savedCamera.source,
        );

        return matchingCamera ? getSnappyCameraKey(matchingCamera) : "";
    } catch {
        return "";
    }
};

export const saveSnappyCameraPreference = (camera: SnappyCamera) => {
    if (typeof window === "undefined") return;

    try {
        window.localStorage.setItem(
            SNAPPY_CAMERA_PREFERENCE_KEY,
            JSON.stringify({
                id: camera.id,
                source: camera.source,
            }),
        );
    } catch {
    }
};
