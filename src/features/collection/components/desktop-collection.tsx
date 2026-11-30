"use client";

import Image from "next/image";
import Link from "next/link";
import DefaultButton from "@/components/ui/default-button";
import CollectionContainer from "@/components/ui/collection-container";
import { Info } from "lucide-react";
import type { ImportStatus } from "../hooks/use-collection";

export interface DesktopCollectionProps {
    collectionRefreshKey: number;
    handleCollectionChange: () => void;
    handleDiscardGuestStrips: () => void;
    importMessage: string;
    importStatus: ImportStatus;
    isLoggedIn: boolean;
    pendingGuestStripCount: number;
    onOpenNotLoggedInModal: () => void;
}

export default function DesktopCollection({
    collectionRefreshKey,
    handleCollectionChange,
    handleDiscardGuestStrips,
    importMessage,
    importStatus,
    isLoggedIn,
    pendingGuestStripCount,
    onOpenNotLoggedInModal,
}: DesktopCollectionProps) {
    return (
        <section className="w-full flex relative h-auto pb-[calc(60/1440*var(--dw))] justify-center overflow-hidden">
            <div className="flex flex-col justify-start items-center mt-[calc(44/1440*var(--dw))] gap-[calc(24/1440*var(--dw))]">
                <DefaultButton
                    width={"w-[calc(85/1440*var(--dw))]"}
                    height={"h-[calc(36/1440*var(--dw))]"}
                    className="absolute left-[calc(132/1440*var(--dw))]"
                >
                    <Link href="/custom" className="flex gap-[calc(4/1440*var(--dw))] justify-center items-center">
                        <p className="text-[#FEF7FF] font-quicksand font-bold text-[calc(12/1440*var(--dw))] leading-[calc(16/1440*var(--dw))] tracking-tight">
                            ←
                        </p>
                        <p className="text-[#FEF7FF] font-quicksand font-bold text-[calc(18/1440*var(--dw))] leading-[calc(16/1440*var(--dw))] tracking-wide">
                            Back
                        </p>
                    </Link>
                </DefaultButton>
                <div className="flex flex-col justify-center items-center gap-[calc(12/1440*var(--dw))]">
                    <Image
                        src="/ui/collection-title.webp"
                        alt="Customize Title"
                        width={1420}
                        height={500}
                        priority
                        className="w-[calc(182/1440*var(--dw))] h-auto object-contain mt-[calc(84/1440*var(--dw))]"
                    />
                    <h2 className="text-[#4F4448] font-quicksand font-bold text-[calc(18/1440*var(--dw))] leading-[calc(21/1440*var(--dw))] tracking-tight text-center pb-[calc(20/1440*var(--dw))]">
                        View and edit your saved strips!
                    </h2>
                    {importMessage && (
                        <div className="w-[calc(667/1440*var(--dw))] h-[calc(57/1440*var(--dw))] bg-white outline-1 outline-[#8D8D8D] rounded-[calc(8/1440*var(--dw))] flex p-[calc(12/1440*var(--dw))] justify-start items-center gap-[calc(8/1440*var(--dw))] -mt-[calc(12/1440*var(--dw))]">
                            <Info
                                strokeWidth={2}
                                className="w-[calc(18/1440*var(--dw))] h-auto text-[#8D8D8D]"
                            />
                            <p className={`w-[calc(360/1440*var(--dw))] text-start font-quicksand text-[calc(12/1440*var(--dw))] font-bold leading-[calc(16/1440*var(--dw))] ${importStatus === "error" ? "text-[#B3261E]" : "text-[#8D8D8D]"}`}>
                                {importMessage}
                            </p>
                        </div>
                    )}
                    {isLoggedIn && pendingGuestStripCount > 0 && (importStatus === "waiting" || importStatus === "error") && (
                        <div className="flex w-[calc(667/1440*var(--dw))] flex-col items-center gap-[calc(12/1440*var(--dw))] rounded-[calc(8/1440*var(--dw))] border sm:border-[calc(1.5/1440*var(--dw))] border-[#3D3538] bg-[#FDFDF5] p-[calc(16/1440*var(--dw))]">
                            <p className="text-center font-quicksand text-[calc(13/1440*var(--dw))] font-bold leading-[calc(16/1440*var(--dw))] text-[#4F4448]">
                                {pendingGuestStripCount} new strip{pendingGuestStripCount === 1 ? "" : "s"} is still waiting to move into this account.
                            </p>
                            <div className="flex w-full items-center justify-center gap-[calc(12/1440*var(--dw))]">
                                <button
                                    type="button"
                                    onClick={handleDiscardGuestStrips}
                                >
                                    <DefaultButton
                                        width="w-[calc(150/1440*var(--dw))]"
                                        height="h-[calc(36/1440*var(--dw))]"
                                        bg="bg-[#8F493D]"
                                    >
                                        <p className="font-quicksand text-[calc(13/1440*var(--dw))] font-bold leading-[calc(16/1440*var(--dw))] text-white">
                                            Remove Strip
                                        </p>
                                    </DefaultButton>
                                </button>
                                <button
                                    type="button"
                                    onClick={handleCollectionChange}
                                >
                                    <DefaultButton
                                        width="w-[calc(150/1440*var(--dw))]"
                                        height="h-[calc(36/1440*var(--dw))]"
                                    >
                                        <p className="font-quicksand text-[calc(13/1440*var(--dw))] font-bold leading-[calc(16/1440*var(--dw))] text-white">
                                            Try Again
                                        </p>
                                    </DefaultButton>
                                </button>
                            </div>
                        </div>
                    )}
                    {!isLoggedIn && (
                        <div className="w-[calc(1142/1440*var(--dw))] h-[calc(116/1440*var(--dw))] bg-white outline outline-[#3D3538] rounded-[calc(8/1440*var(--dw))] flex p-[calc(24/1440*var(--dw))] px-[calc(40/1440*var(--dw))] justify-between">
                            <div className="flex gap-[calc(24/1440*var(--dw))] justify-center items-center">
                                <Image
                                    src="/ui/snappy-logo.webp"
                                    alt="Snappy Logo"
                                    width={500}
                                    height={500}
                                    priority
                                    className="w-[calc(83/1440*var(--dw))] h-auto object-contain"
                                />
                                <div className="w-[calc(400/1440*var(--dw))] text-[#4F4448] text-[calc(16/1440*var(--dw))] font-quicksand font-bold leading-[calc(16/1440*var(--dw))] tracking-wide">
                                    <h4>Save strip collection to your device</h4>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={onOpenNotLoggedInModal}
                            >
                                <DefaultButton
                                    width="w-[calc(153/1440*var(--dw))]"
                                    height="h-[calc(64/1440*var(--dw))]"
                                    bg="bg-[#3D568F]"
                                    rounded="rounded-[calc(12/1440*var(--dw))]"
                                >
                                    <p className="font-quicksand text-[calc(14/1440*var(--dw))] font-bold leading-[calc(16/1440*var(--dw))] text-[#FDFDF5]">
                                        Log in
                                    </p>
                                </DefaultButton>
                            </button>
                        </div>
                    )}
                    <CollectionContainer
                        refreshKey={collectionRefreshKey}
                        onCollectionChange={handleCollectionChange}
                    />
                </div>
            </div>
        </section>
    );
}
