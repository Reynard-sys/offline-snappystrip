import Image from "next/image";
import { Info } from "lucide-react";
import ActionButton from "@/components/ui/action-button";
import MinimalistEditor from "@/components/ui/minimalistEditor";
import PremadeStripPreview from "@/components/ui/premade-strip-preview";
import { resolveOverlayStrip } from "@/lib/resolve-overlay-strip";
import { usePhotoboothSessionStore, type QrDownloadState } from "@/stores/photobooth-session-store";

const PRINT_PREVIEW_WIDTH = 212;
const MACHINE_ARTWORK_TOP_OFFSET = 75;
const MACHINE_TOP_Y = 273 - MACHINE_ARTWORK_TOP_OFFSET;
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

interface TabletQrProps {
    qrDownload: QrDownloadState;
    onBackToDownload: () => void;
}

export default function TabletQr({ qrDownload, onBackToDownload }: TabletQrProps) {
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
        <section className="pt-[calc(40/834*100vw)] min-h-screen flex flex-col gap-[calc(4/834*100vw)] items-center justify-start">
            <Image
                src="/ui/qr-title.webp"
                alt="QR Page Title"
                width={411}
                height={138}
                priority
                className="w-[calc(136/834*100vw)] h-auto"
            />
            <h2 className="text-[#4F4448] font-quicksand font-bold text-[calc(16/834*100vw)] leading-[calc(16/834*100vw)] tracking-tight text-center">
                Share your photo strip instantly.
            </h2>
            <div className="flex items-start justify-center gap-[calc(52/834*100vw)] mt-[calc(60/834*100vw)]">
                <div
                    className="relative w-[calc(292/834*100vw)] shrink-0"
                    style={{
                        height: `calc(${printStageHeight}/834*100vw)`,
                    }}
                >
                    <Image
                        src="/ui/machine.webp"
                        alt="Photobooth machine"
                        width={292}
                        height={636}
                        loading="eager"
                        className="absolute left-1/2 z-0 h-auto w-[calc(292/834*100vw)] -translate-x-1/2 object-contain"
                        style={{
                            top: `calc(${MACHINE_Y}/834*100vw)`,
                        }}
                    />
                    <div
                        className="absolute left-1/2 z-10 flex w-[calc(242/834*100vw)] -translate-x-1/2 justify-center overflow-hidden"
                        style={{
                            top: `calc(${printStartY}/834*100vw)`,
                            height: `calc(${printPreviewHeight}/834*100vw)`,
                        }}
                    >
                        <div>
                            {selectedPremadeStrip ? (
                                <PremadeStripPreview
                                    strip={selectedPremadeStrip}
                                    photos={filteredPhotos}
                                    uploadedPhotoSlots={photoSource === "upload" ? uploadedPhotoSlots : undefined}
                                    previewWidth={PRINT_PREVIEW_WIDTH}
                                />
                            ) : (
                                <MinimalistEditor
                                    backgroundColor={finalStripConfig.backgroundColor}
                                    borderColor={finalStripConfig.borderColor}
                                    borderThickness={finalStripConfig.borderThickness}
                                    slotShapes={finalStripConfig.slotShapes}
                                    customStrip={finalStripConfig.customStrip}
                                    previewWidth={PRINT_PREVIEW_WIDTH}
                                />
                            )}
                        </div>
                    </div>
                    <Image
                        src="/ui/machine-top.webp"
                        alt="Photobooth print slot"
                        width={1420}
                        height={38}
                        loading="eager"
                        className="absolute left-1/2 z-20 h-auto w-[calc(242/834*100vw)] -translate-x-1/2 object-contain"
                        style={{
                            top: `calc(${MACHINE_TOP_Y}/834*100vw)`,
                        }}
                    />
                    <div className="absolute left-[calc(251/834*100vw)] z-0 h-[calc(10/834*100vw)] w-[calc(40/834*100vw)] top-[calc(507/834*100vw)] object-contain bg-[#F2AEBD]" />
                </div>
                <div className="flex flex-col gap-[calc(24/834*100vw)] items-center justify-center">
                    <div className="relative w-[calc(372/834*100vw)] h-auto">
                        <Image
                            src="/ui/qr-bg.webp"
                            alt="QR Bg"
                            width={500}
                            height={100}
                            className="w-full h-auto"
                        />
                        <div className="absolute left-1/2 top-1/2 flex h-[calc(320/834*100vw)] w-[calc(320/834*100vw)] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-[calc(8/834*100vw)] bg-white">
                            <img
                                src={qrDownload.qrImageUrl}
                                alt="Snapstrip download QR code"
                                className="h-auto w-[calc(280/834*100vw)]"
                            />
                        </div>
                    </div>
                    <div className="flex w-[calc(316/834*100vw)] h-[calc(142/834*100vw)] rounded-[calc(8/834*100vw)] bg-white border border-[#7A5365] items-center justify-center p-[calc(16/834*100vw)] gap-[calc(8/834*100vw)]">
                        <Info
                            strokeWidth={2}
                            className="w-[calc(18/834*100vw)] h-auto text-[#8D8D8D]"
                        />
                        <h2 className="text-[#8D8D8D] font-quicksand font-normal text-[calc(16/834*100vw)] leading-[calc(20/834*100vw)] tracking-tight text-start">
                            {qrDownload.mediaType === "video" ? (
                                <>Scan this QR code with a phone<br />camera to view and download both<br />the picture and video.</>
                            ) : (
                                <>Let others scan this QR code with<br />their phone cameras to view,<br />download, and share the<br />high-quality digital prints.</>
                            )}
                        </h2>
                    </div>
                    <button
                        type="button"
                        onClick={onBackToDownload}
                    >
                        <ActionButton
                            width="w-[calc(316/834*100vw)]"
                            height="h-[calc(40/834*100vw)]"
                            color="bg-[#3D568F]"
                            shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                            className="mt-[calc(20/834*100vw)]"
                        >
                            <h3 className="text-[calc(18/834*100vw)] font-normal font-happy text-white [-webkit-text-stroke:calc(1/834*100vw)_#4F4448] leading-8">
                                Go Back
                            </h3>
                        </ActionButton>
                    </button>
                </div>
            </div>
        </section>
    );
}
