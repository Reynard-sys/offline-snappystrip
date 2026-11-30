import Link from "next/link";
import Image from "next/image";
import { Download } from "lucide-react";
import CopyLinkButton from "@/app/d/[token]/copy-link-button";
import ExpirationCountdown from "@/app/d/[token]/expiration-countdown";
import ModeSizedPreview from "./mode-sized-preview";
import type { DownloadPreviewViewProps } from "../types";

const tabletPreviewWidths = {
    "IG story": 248,
    "Standard 3": 180,
    "Standard 4": 145,
} as const;

export default function TabletDownloadPreview({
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
        <section className="flex min-h-dvh w-[calc(700/834*100vw)] flex-col items-center justify-center py-[calc(80/834*100vw)] text-center">
            <div className="flex w-full flex-col">
                <div className="flex w-full flex-col items-center rounded-[calc(8/834*100vw)] bg-[#FDFDF5] p-[calc(32/834*100vw)] pb-[calc(64/834*100vw)]">
                    <Image
                        src="/ui/snappy-logo.webp"
                        alt="Snapstrip"
                        width={500}
                        height={37}
                        className="h-auto w-[calc(99/834*100vw)]"
                    />
                    <h1 className="mt-[calc(16/834*100vw)] font-happy text-[calc(24/834*100vw)] leading-[calc(40/834*100vw)] text-[#3D568F]">
                        Your Snappystrip
                    </h1>
                    <p className="mt-[calc(0/834*100vw)] font-quicksand text-[calc(16/834*100vw)] font-bold leading-[calc(24/834*100vw)] text-[#7A5365]">
                        The attached content/s will expire in{" "}
                        <ExpirationCountdown
                            expiresAt={expiresAt}
                            initialRemainingSeconds={initialRemainingSeconds}
                        />
                    </p>

                    <ModeSizedPreview
                        kind={isPrimaryVideo ? "video" : "image"}
                        src={previewUrl}
                        alt="Snapstrip picture preview"
                        viewportBase={834}
                        previewWidths={tabletPreviewWidths}
                        frameClassName="mt-[calc(28/834*100vw)] flex w-[calc(448/834*100vw)] h-[calc(485/834*100vw)] items-center justify-center overflow-hidden rounded-[calc(8/834*100vw)] bg-transparent outline outline-1 outline-[#3D3538]"
                        mediaClassName="max-h-[calc(680/834*100vw)] h-auto max-w-full object-contain"
                    />
                    <Link
                        href={`/d/${encodeURIComponent(token)}/file`}
                        prefetch={false}
                        className="mt-[calc(28/834*100vw)] flex h-[calc(52/834*100vw)] w-[calc(448/834*100vw)] items-center justify-center gap-[calc(10/834*100vw)] rounded-[calc(10/834*100vw)] bg-[#3D568F] font-happy text-[calc(24/834*100vw)] font-normal leading-[calc(32/834*100vw)] text-white shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] [-webkit-text-stroke:calc(1/834*100vw)_#4F4448]"
                    >
                        <Download className="w-[calc(24/834*100vw)] text-white" />
                        {hasPictureAndVideo
                            ? "Download Picture"
                            : isPrimaryVideo
                                ? "Download Video"
                                : "Download Picture"}
                    </Link>

                    {hasPictureAndVideo && videoPreviewUrl && requestedVideoToken && (
                        <>
                            <ModeSizedPreview
                                kind="video"
                                src={videoPreviewUrl}
                                viewportBase={834}
                                previewWidths={tabletPreviewWidths}
                                frameClassName="mt-[calc(28/834*100vw)] flex w-[calc(448/834*100vw)] h-[calc(485/834*100vw)] items-center justify-center overflow-hidden rounded-[calc(8/834*100vw)] bg-transparent outline outline-1 outline-[#3D3538]"
                                mediaClassName="max-h-[calc(680/834*100vw)] h-auto max-w-full object-contain"
                            />
                            <Link
                                href={`/d/${encodeURIComponent(requestedVideoToken)}/file`}
                                prefetch={false}
                                className="mt-[calc(28/834*100vw)] flex h-[calc(52/834*100vw)] w-[calc(448/834*100vw)] items-center justify-center gap-[calc(10/834*100vw)] rounded-[calc(10/834*100vw)] bg-[#3D568F] font-happy text-[calc(24/834*100vw)] font-normal leading-[calc(32/834*100vw)] text-white shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] [-webkit-text-stroke:calc(1/834*100vw)_#4F4448]"
                            >
                                <Download className="w-[calc(24/834*100vw)] text-white" />
                                Download Video
                            </Link>
                        </>
                    )}

                    <div className="flex w-[calc(448/834*100vw)] items-center gap-[calc(12/834*100vw)] mt-[calc(32/834*100vw)]">
                        <div className="h-px flex-1 bg-[#49454F]" />
                        <span className="font-quicksand text-[calc(18/834*100vw)] font-medium text-[#6B7280]">
                            OR
                        </span>
                        <div className="h-px flex-1 bg-[#49454F]" />
                    </div>
                    <CopyLinkButton
                        href={previewPath}
                        className="mt-[calc(28/834*100vw)] flex h-[calc(52/834*100vw)] w-[calc(448/834*100vw)] items-center justify-center gap-[calc(10/834*100vw)] rounded-[calc(10/834*100vw)] bg-[#FABAC8] font-happy text-[calc(24/834*100vw)] font-normal leading-[calc(32/834*100vw)] text-white shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] [-webkit-text-stroke:calc(1/834*100vw)_#4F4448]"
                    />
                    <Link
                        href="/"
                        className="mt-[calc(28/834*100vw)] flex h-[calc(52/834*100vw)] w-[calc(448/834*100vw)] items-center justify-center rounded-[calc(10/834*100vw)] bg-[#FABAC8] font-happy text-[calc(24/834*100vw)] font-normal leading-[calc(32/834*100vw)] text-white shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] [-webkit-text-stroke:calc(1/834*100vw)_#4F4448]"
                    >
                        Snap Another Strip
                    </Link>
                </div>
            </div>
        </section>
    );
}
