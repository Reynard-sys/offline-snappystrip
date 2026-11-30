import Image from "next/image";
import { Info } from "lucide-react";
import ActionButton from "@/components/ui/action-button";
import MinimalistEditor from "@/components/ui/minimalistEditor";
import PremadeStripPreview from "@/components/ui/premade-strip-preview";
import { resolveOverlayStrip } from "@/lib/resolve-overlay-strip";
import { usePhotoboothSessionStore, type QrDownloadState } from "@/stores/photobooth-session-store";

const PRINT_PREVIEW_WIDTH = 212;
const MACHINE_ARTWORK_TOP_OFFSET = 0;
const MACHINE_TOP_Y = 242 - MACHINE_ARTWORK_TOP_OFFSET;
const MACHINE_TOP_HEIGHT = 37;
const MACHINE_Y = 0;
const MACHINE_HEIGHT = 636;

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

interface DesktopQrProps {
    qrDownload: QrDownloadState;
    onBackToDownload: () => void;
}

export default function DesktopQr({ qrDownload, onBackToDownload }: DesktopQrProps) {
    const {
        filteredPhotos,
        finalStripConfig,
        photoSource,
        selectedMode,
        uploadedPhotoSlots,
    } = usePhotoboothSessionStore();

    const selectedPremadeStrip = resolveOverlayStrip(finalStripConfig);
    const stripSize = selectedPremadeStrip
        ? { width: selectedPremadeStrip.width, height: selectedPremadeStrip.height }
        : STRIP_SIZES[selectedMode] ?? STRIP_SIZES["IG story"];
    const printPreviewHeight = (PRINT_PREVIEW_WIDTH / stripSize.width) * stripSize.height;
    const printStartY = MACHINE_TOP_Y + MACHINE_TOP_HEIGHT;
    const machineBottomY = MACHINE_Y + MACHINE_HEIGHT;
    const printedStripBottomY = printStartY + printPreviewHeight;
    const printStageHeight = Math.max(machineBottomY, printedStripBottomY);

    return (
        <section className="relative flex h-auto w-full justify-center overflow-hidden pb-[calc(60/1440*var(--dw))]">
            <div className="flex items-start justify-center gap-[calc(130/1440*var(--dw))] mt-[calc(60/1440*var(--dw))]">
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
                    <div className="absolute left-[calc(323/1440*var(--dw))] z-100 h-[calc(12.4/1440*var(--dw))] w-[calc(40/1440*var(--dw))] top-[calc(617.5/1440*var(--dw))] object-contain bg-[#F2AEBD]" />
                    <div
                        className="absolute left-1/2 z-10 flex w-[calc(242/1440*var(--dw))] -translate-x-1/2 justify-center overflow-hidden"
                        style={{
                            top: `calc(${printStartY}/1440*var(--dw))`,
                            height: `calc(${printPreviewHeight}/1440*var(--dw))`,
                        }}
                    >
                        <div>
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
                                />
                            )}
                        </div>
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
                <div className="flex flex-col gap-[calc(0/1440*var(--dw))] items-center justify-center">
                    <Image
                        src="/ui/qr-title.webp"
                        alt="QR Page Title"
                        width={411}
                        height={138}
                        priority
                        className="w-[calc(182/1440*var(--dw))] h-auto"
                    />
                    <h2 className="text-[#4F4448] font-quicksand font-bold text-[calc(16/1440*var(--dw))] leading-[calc(16/1440*var(--dw))] tracking-tight text-center">
                        Share your photo strip instantly.
                    </h2>
                    <div className="flex flex-col gap-[calc(24/1440*var(--dw))] items-center justify-center mt-[calc(24/1440*var(--dw))]">
                        <div className="relative w-[calc(438/1440*var(--dw))] h-auto">
                            <Image
                                src="/ui/qr-bg.webp"
                                alt="QR Bg"
                                width={500}
                                height={100}
                                className="w-full h-auto"
                            />
                            <div className="absolute left-1/2 top-1/2 flex h-[calc(372/1440*var(--dw))] w-[calc(372/1440*var(--dw))] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-[calc(8/1440*var(--dw))] bg-white">
                                <img
                                    src={qrDownload.qrImageUrl}
                                    alt="Snapstrip download QR code"
                                    className="h-auto w-[calc(320/1440*var(--dw))]"
                                />
                            </div>
                        </div>
                        <div className="flex w-[calc(452/1440*var(--dw))] h-[calc(120/1440*var(--dw))] rounded-[calc(8/1440*var(--dw))] bg-white border border-[#7A5365] items-center justify-start p-[calc(24/1440*var(--dw))] gap-[calc(16/1440*var(--dw))]">
                            <Info
                                strokeWidth={2}
                                className="w-[calc(18/1440*var(--dw))] h-auto text-[#8D8D8D]"
                            />
                            <h2 className="text-[#8D8D8D] font-quicksand font-normal text-[calc(16/1440*var(--dw))] leading-[calc(16/1440*var(--dw))] tracking-tight text-start">
                                {qrDownload.mediaType === "video" ? (
                                    <>Scan this QR code with a phone camera<br />to view and download both the picture and video.</>
                                ) : (
                                    <>Let others scan this QR code with their<br />phone cameras to view, download, and share<br />the high-quality digital prints.</>
                                )}
                            </h2>
                        </div>
                        <button
                            type="button"
                            onClick={onBackToDownload}
                        >
                            <ActionButton
                                width="w-[calc(452/1440*var(--dw))]"
                                height="h-[calc(55/1440*var(--dw))]"
                                color="bg-[#3D568F]"
                                shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                            >
                                <h3 className="text-[calc(24/1440*var(--dw))] font-normal font-happy text-white [-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448] leading-8">
                                    Go Back
                                </h3>
                            </ActionButton>
                        </button>
                    </div>
                </div>
            </div>
        </section>
    );
}
