import Image from "next/image";
import { useState } from "react";
import { getSnappyCameraKey, type SnappyCamera } from "@/lib/camera/snappy-camera";

type CameraOptionProps = {
    availableCameras: SnappyCamera[];
    selectedDeviceId: string;
    onCameraChange: (deviceId: string) => void;
};

export default function CameraOption({
    availableCameras,
    selectedDeviceId,
    onCameraChange,
}: CameraOptionProps) {
    const [isCameraDropdownOpen, setIsCameraDropdownOpen] = useState(false);

    const selectedCamera = availableCameras.find(
        (camera) => getSnappyCameraKey(camera) === selectedDeviceId,
    );

    return (
        <div className="relative w-[calc(222/412*100vw)] md:h-[calc(47/834*100vw)] lg:h-[calc(47/1440*var(--dw))] md:w-[calc(279.5/834*100vw)] lg:w-[calc(415/1440*var(--dw))]">
            <button
                type="button"
                onClick={() => {
                    if (availableCameras.length > 1) {
                        setIsCameraDropdownOpen((prev) => !prev);
                    }
                }}
                disabled={availableCameras.length <= 1}
                className="w-full h-[calc(47/412*100vw)] md:h-full rounded-[calc(8/412*100vw)] md:rounded-[calc(8/834*100vw)] lg:rounded-[calc(8/1440*var(--dw))] bg-white outline-1 sm:outline-[calc(1.5/412*100vw)] md:outline outline-[#3D3538] flex items-center justify-between p-[calc(12/412*100vw)] md:px-[calc(12/834*100vw)] lg:px-[calc(12/1440*var(--dw))] md:py-0"
            >
                <p className="text-[#8D8D8D] font-quicksand font-bold text-[calc(14/412*100vw)] md:text-[calc(16/834*100vw)] lg:text-[calc(18/1440*var(--dw))] leading-[calc(16/412*100vw)] md:leading-[calc(16/834*100vw)] lg:leading-[calc(16/1440*var(--dw))] tracking-tight text-center truncate">
                    {selectedCamera?.label || "Front Camera"}
                </p>

                {availableCameras.length > 1 && (
                    <Image
                        src="/ui/camera-switch.svg"
                        alt="Camera Switch"
                        width={500}
                        height={500}
                        priority
                        className={`w-[calc(10/412*100vw)] md:w-[calc(16/834*100vw)] lg:w-[calc(16/1440*var(--dw))] h-[calc(5/412*100vw)] md:h-[calc(8/834*100vw)] lg:h-[calc(8/1440*var(--dw))] object-contain transition-transform duration-200 ${isCameraDropdownOpen ? "rotate-180" : "rotate-0"
                            }`}
                    />
                )}
            </button>

            {isCameraDropdownOpen && (
                <div className="absolute left-0 top-[calc(52/412*100vw)] md:top-[calc(52/834*100vw)] lg:top-[calc(52/1440*var(--dw))] z-50 w-full overflow-hidden rounded-[calc(8/412*100vw)] md:rounded-[calc(8/834*100vw)] lg:rounded-[calc(8/1440*var(--dw))] bg-white outline-1 outline-[#3D3538]">
                    {availableCameras.map((camera, index) => (
                        <button
                            key={getSnappyCameraKey(camera)}
                            type="button"
                            onClick={() => {
                                onCameraChange(getSnappyCameraKey(camera));
                                setIsCameraDropdownOpen(false);
                            }}
                            className="w-full px-[calc(12/412*100vw)] md:px-[calc(12/834*100vw)] lg:px-[calc(12/1440*var(--dw))] py-[calc(10/412*100vw)] md:py-[calc(10/834*100vw)] lg:py-[calc(10/1440*var(--dw))] text-left text-[#8D8D8D] font-quicksand font-bold text-[calc(12/412*100vw)] md:text-[calc(16/834*100vw)] lg:text-[calc(18/1440*var(--dw))] leading-[calc(16/412*100vw)] md:leading-[calc(16/834*100vw)] lg:leading-[calc(16/1440*var(--dw))] hover:bg-[#F6F6F6] truncate"
                        >
                            {camera.label || `Camera ${index + 1}`}
                            {camera.source === "usb" ? " · USB" : ""}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}
