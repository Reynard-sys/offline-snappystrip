import Image from "next/image";
import { Info } from "lucide-react";
import ActionButton from "@/components/ui/action-button";
import type { QrDownloadState } from "@/stores/photobooth-session-store";

interface MobileQrProps {
    qrDownload: QrDownloadState;
    onBackToDownload: () => void;
}

export default function MobileQr({ qrDownload, onBackToDownload }: MobileQrProps) {
    return (
        <section className="pt-[calc(40/412*100vw)] flex flex-col gap-[calc(4/412*100vw)] items-center justify-start">
            <Image
                src="/ui/qr-title.webp"
                alt="QR Page Title"
                width={411}
                height={138}
                priority
                className="w-[calc(136/412*100vw)] h-auto"
            />
            <h2 className="text-[#4F4448] font-quicksand font-bold text-[calc(14/412*100vw)] leading-[calc(16/412*100vw)] tracking-tight text-center">
                Share your photo strip instantly.
            </h2>
            <div className="relative w-[calc(372/412*100vw)] h-auto mt-[calc(28/412*100vw)]">
                <Image
                    src="/ui/qr-bg.webp"
                    alt="QR Bg"
                    width={500}
                    height={100}
                    className="w-full h-auto"
                />
                <div className="absolute left-1/2 top-1/2 flex h-[calc(320/412*100vw)] w-[calc(320/412*100vw)] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-[calc(8/412*100vw)] bg-white">
                    <img
                        src={qrDownload.qrImageUrl}
                        alt="Snapstrip download QR code"
                        className="h-auto w-[calc(280/412*100vw)]"
                    />
                </div>
            </div>
            <div className="flex w-[calc(316/412*100vw)] h-[calc(70/412*100vw)] rounded-[calc(8/412*100vw)] bg-white border sm:border-[calc(1.5/412*100vw)] border-[#7A5365] items-center justify-center mt-[calc(12/412*100vw)] p-[calc(16/412*100vw)] gap-[calc(8/412*100vw)]">
                <Info
                    strokeWidth={2}
                    className="w-[calc(18/412*100vw)] h-auto text-[#8D8D8D]"
                />
                <h2 className="text-[#8D8D8D] font-quicksand font-bold text-[calc(12/412*100vw)] leading-[calc(16/412*100vw)] tracking-tight text-center text-start">
                    {qrDownload.mediaType === "video" ? (
                        <>Scan this QR code with a phone camera to<br />view and download both the picture and video.</>
                    ) : (
                        <>Let others scan this QR code with their phone<br />cameras to view, download, and share the<br />high-quality digital prints.</>
                    )}
                </h2>
            </div>
            <button
                type="button"
                onClick={onBackToDownload}
            >
                <ActionButton
                    width="w-[calc(316/412*100vw)]"
                    height="h-[calc(40/412*100vw)]"
                    color="bg-[#3D568F]"
                    shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_rgba(61,86,143,1),inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)]"
                    className="mt-[calc(20/412*100vw)]"
                >
                    <h3 className="text-[calc(18/412*100vw)] font-normal font-happy text-white [-webkit-text-stroke:calc(1/412*100vw)_#4F4448] leading-8">
                        Go Back
                    </h3>
                </ActionButton>
            </button>
        </section>
    );
}
