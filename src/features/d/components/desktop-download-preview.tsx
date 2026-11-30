import Link from "next/link";
import Image from "next/image";
import { Download } from "lucide-react";
import CopyLinkButton from "@/app/d/[token]/copy-link-button";
import ExpirationCountdown from "@/app/d/[token]/expiration-countdown";
import ModeSizedPreview from "./mode-sized-preview";
import type { DownloadPreviewViewProps } from "../types";

const desktopPreviewWidths = {
    "IG story": 313,
    "Standard 3": 231,
    "Standard 4": 190,
} as const;

export default function DesktopDownloadPreview({
    token,
    requestedVideoToken,
    previewUrl,
    videoPreviewUrl,
    isPrimaryVideo,
    hasPictureAndVideo,
    expiresAt,
    initialRemainingSeconds,
    previewPath,
}: DownloadPreviewViewProps) {
    return (
        <section className="flex min-h-dvh w-[calc(720/1440*var(--dw))] flex-col items-center justify-center py-[calc(64/1440*var(--dw))] text-center">
            <div className="mt-[calc(32/1440*var(--dw))] flex w-full flex-col gap-[calc(24/1440*var(--dw))] items-center">
                <div className="flex w-[calc(1288/1440*var(--dw))] flex-col items-center rounded-[calc(12/1440*var(--dw))] bg-[#FDFDF5] p-[calc(40/1440*var(--dw))] pb-[calc(64/1440*var(--dw))] outline outline-1 outline-[#3D3538]">
                    <Image
                        src="/ui/snappy-logo.webp"
                        alt="Snapstrip"
                        width={500}
                        height={37}
                        className="h-auto w-[calc(140/1440*var(--dw))]"
                    />
                    <h1 className="mt-[calc(16/1440*var(--dw))] font-happy text-[calc(38/1440*var(--dw))] leading-[calc(44/1440*var(--dw))] text-[#3D568F]">
                        Your Snappystrip
                    </h1>
                    <p className="mt-[calc(8/1440*var(--dw))] font-quicksand text-[calc(18/1440*var(--dw))] font-bold leading-[calc(24/1440*var(--dw))] text-[#7A5365]">
                        The attached content/s will expire in{" "}
                        <ExpirationCountdown
                            expiresAt={expiresAt}
                            initialRemainingSeconds={initialRemainingSeconds}
                        />
                    </p>

                    {hasPictureAndVideo && videoPreviewUrl && requestedVideoToken ? (
                        <div className="mt-[calc(32/1440*var(--dw))] flex w-[calc(1053/1440*var(--dw))] items-start justify-between">
                            <div className="flex w-[calc(510/1440*var(--dw))] flex-col items-center">
                                <ModeSizedPreview
                                    kind="image"
                                    src={previewUrl}
                                    alt="Snapstrip picture preview"
                                    viewportBase={1440}
                                    previewWidths={desktopPreviewWidths}
                                    frameClassName="flex h-[calc(633/1440*var(--dw))] w-[calc(510/1440*var(--dw))] items-center justify-center overflow-hidden rounded-[calc(8/1440*var(--dw))] bg-transparent outline-[calc(1/1440*var(--dw))] outline-[#3D3538]"
                                    mediaClassName="max-h-full h-auto max-w-full object-contain"
                                />
                                <Link
                                    href={`/d/${encodeURIComponent(token)}/file`}
                                    prefetch={false}
                                    className="mt-[calc(32/1440*var(--dw))] flex h-[calc(56/1440*var(--dw))] w-[calc(510/1440*var(--dw))] items-center justify-center gap-[calc(12/1440*var(--dw))] rounded-[calc(10/1440*var(--dw))] bg-[#3D568F] font-happy text-[calc(26/1440*var(--dw))] font-normal leading-[calc(32/1440*var(--dw))] text-white shadow-[8px_8px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] [-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448]"
                                >
                                    <Download className="w-[calc(26/1440*var(--dw))] text-white" />
                                    Download Picture
                                </Link>
                            </div>

                            <div className="flex w-[calc(510/1440*var(--dw))] flex-col items-center">
                                <ModeSizedPreview
                                    kind="video"
                                    src={videoPreviewUrl}
                                    viewportBase={1440}
                                    previewWidths={desktopPreviewWidths}
                                    frameClassName="flex h-[calc(633/1440*var(--dw))] w-[calc(510/1440*var(--dw))] items-center justify-center overflow-hidden rounded-[calc(8/1440*var(--dw))] bg-transparent outline-[calc(1/1440*var(--dw))] outline-[#3D3538]"
                                    mediaClassName="max-h-full h-auto max-w-full object-contain"
                                />
                                <Link
                                    href={`/d/${encodeURIComponent(requestedVideoToken)}/file`}
                                    prefetch={false}
                                    className="mt-[calc(32/1440*var(--dw))] flex h-[calc(56/1440*var(--dw))] w-[calc(510/1440*var(--dw))] items-center justify-center gap-[calc(12/1440*var(--dw))] rounded-[calc(10/1440*var(--dw))] bg-[#3D568F] font-happy text-[calc(26/1440*var(--dw))] font-normal leading-[calc(32/1440*var(--dw))] text-white shadow-[8px_8px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] [-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448]"
                                >
                                    <Download className="w-[calc(26/1440*var(--dw))] text-white" />
                                    Download Video
                                </Link>
                            </div>
                        </div>
                    ) : (
                        <div className="mt-[calc(32/1440*var(--dw))] flex w-[calc(1053/1440*var(--dw))] flex-col items-center">
                            <ModeSizedPreview
                                kind={isPrimaryVideo ? "video" : "image"}
                                src={previewUrl}
                                alt="Snapstrip picture preview"
                                viewportBase={1440}
                                previewWidths={desktopPreviewWidths}
                                frameClassName="flex h-[calc(633/1440*var(--dw))] w-[calc(1053/1440*var(--dw))] items-center justify-center overflow-hidden rounded-[calc(8/1440*var(--dw))] bg-transparent outline-[calc(1/1440*var(--dw))] outline-[#3D3538]"
                                mediaClassName="max-h-full h-auto max-w-full object-contain"
                            />
                            <Link
                                href={`/d/${encodeURIComponent(token)}/file`}
                                prefetch={false}
                                className="mt-[calc(32/1440*var(--dw))] flex h-[calc(56/1440*var(--dw))] w-[calc(1053/1440*var(--dw))] items-center justify-center gap-[calc(12/1440*var(--dw))] rounded-[calc(10/1440*var(--dw))] bg-[#3D568F] font-happy text-[calc(26/1440*var(--dw))] font-normal leading-[calc(32/1440*var(--dw))] text-white shadow-[8px_8px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] [-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448]"
                            >
                                <Download className="w-[calc(26/1440*var(--dw))] text-black" />
                                {isPrimaryVideo ? "Download Video" : "Download Picture"}
                            </Link>
                        </div>
                    )}

                    <div className="flex w-[calc(1053/1440*var(--dw))] items-center gap-[calc(12/1440*var(--dw))] mt-[calc(32/1440*var(--dw))] py-[calc(20/1440*var(--dw))]">
                        <div className="h-px flex-1 bg-[#49454F]" />
                        <span className="font-quicksand text-[calc(18/1440*var(--dw))] font-medium text-[#6B7280]">
                            OR
                        </span>
                        <div className="h-px flex-1 bg-[#49454F]" />
                    </div>
                    <CopyLinkButton
                        href={previewPath}
                        className="mt-[calc(32/1440*var(--dw))] flex h-[calc(56/1440*var(--dw))] w-[calc(1053/1440*var(--dw))] items-center justify-center gap-[calc(12/1440*var(--dw))] rounded-[calc(10/1440*var(--dw))] bg-[#FABAC8] font-happy text-[calc(26/1440*var(--dw))] font-normal leading-[calc(32/1440*var(--dw))] text-white shadow-[8px_8px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] [-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448]"
                        iconClassName="w-[calc(36/1440*var(--dw))] h-[calc(28/1440*var(--dw))]  text-black"
                    />
                    <Link
                        href="/"
                        className="mt-[calc(24/1440*var(--dw))] flex h-[calc(56/1440*var(--dw))] w-[calc(1053/1440*var(--dw))] items-center justify-center rounded-[calc(10/1440*var(--dw))] bg-[#FABAC8] font-happy text-[calc(26/1440*var(--dw))] font-normal leading-[calc(32/1440*var(--dw))] text-white shadow-[8px_8px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] [-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448]"
                    >
                        Go back to SnappyStrip
                    </Link>
                </div>
            </div>
        </section>
    );
}
