export type SnappyCameraSource = "browser" | "usb";

export type SnappyCamera = {
    id: string;
    label: string;
    source: SnappyCameraSource;
    browserDevice?: MediaDeviceInfo;
};

export const SNAPPY_CAMERA_PREFERENCE_KEY = "snapstrip:camera";

export const getSnappyCameraKey = (camera: Pick<SnappyCamera, "id" | "source">) =>
    `${camera.source}:${camera.id}`;

export const parseSnappyCameraKey = (cameraKey?: string) => {
    if (!cameraKey) return null;

    const separatorIndex = cameraKey.indexOf(":");
    if (separatorIndex <= 0) return null;

    const source = cameraKey.slice(0, separatorIndex);
    const id = cameraKey.slice(separatorIndex + 1);

    if ((source !== "browser" && source !== "usb") || !id) return null;

    return { source, id } satisfies Pick<SnappyCamera, "id" | "source">;
};

export const browserDeviceToSnappyCamera = (
    device: MediaDeviceInfo,
    index: number,
): SnappyCamera => ({
    id: device.deviceId,
    label: device.label || `Camera ${index + 1}`,
    source: "browser",
    browserDevice: device,
});
