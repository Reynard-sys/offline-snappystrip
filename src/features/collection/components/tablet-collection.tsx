"use client";

import Image from "next/image";
import Link from "next/link";
import DefaultButton from "@/components/ui/default-button";
import CollectionContainer from "@/components/ui/collection-container";
import { Info } from "lucide-react";
import type { ImportStatus } from "../hooks/use-collection";

export interface TabletCollectionProps {
    collectionRefreshKey: number;
    handleCollectionChange: () => void;
    handleDiscardGuestStrips: () => void;
    importMessage: string;
    importStatus: ImportStatus;
    isLoggedIn: boolean;
    pendingGuestStripCount: number;
    onOpenNotLoggedInModal: () => void;
}

export default function TabletCollection({
    collectionRefreshKey,
    handleCollectionChange,
    handleDiscardGuestStrips,
    importMessage,
    importStatus,
    isLoggedIn,
    pendingGuestStripCount,
    onOpenNotLoggedInModal,
}: TabletCollectionProps) {
    return (
        <section className="w-full flex relative h-auto pb-[calc(60/834*100vw)] justify-center overflow-hidden">
            <div className="flex flex-col justify-start items-center mt-[calc(32/834*100vw)] gap-[calc(24/834*100vw)]">
                <DefaultButton
                    width={"w-[calc(100/834*100vw)]"}
                    height={"h-[calc(40/834*100vw)]"}
                    className="absolute left-[calc(36/834*100vw)]"
                >
                    <Link href="/custom" className="flex gap-[calc(4/834*100vw)] justify-center items-center">
                        <p className="text-[#FEF7FF] font-quicksand font-bold text-[calc(12/834*100vw)] leading-[calc(16/834*100vw)] tracking-tight">
                            ←
                        </p>
                        <p className="text-[#FEF7FF] font-quicksand font-semibold text-[calc(16/834*100vw)] leading-[calc(16/834*100vw)] tracking-wide">
                            Back
                        </p>
                    </Link>
                </DefaultButton>
                <div className="flex flex-col justify-center items-center gap-[calc(12/834*100vw)]">
                    <Image
                        src="/ui/collection-title.webp"
                        alt="Customize Title"
                        width={1420}
                        height={500}
                        priority
                        className="w-[calc(206/834*100vw)] h-auto object-contain mt-[calc(76/834*100vw)]"
                    />
                    <h2 className="text-[#4F4448] font-quicksand font-bold text-[calc(15/834*100vw)] leading-[calc(16/834*100vw)] tracking-tight text-center mb-[calc(20/834*100vw)]">
                        View and edit your saved strips!
                    </h2>
                    {importMessage && (
                        <div className="w-[calc(667/834*100vw)] h-[calc(57/834*100vw)] bg-white outline-1 outline-[#8D8D8D] rounded-[calc(8/834*100vw)] flex p-[calc(12/834*100vw)] justify-start items-center gap-[calc(8/834*100vw)] -mt-[calc(12/834*100vw)]">
                            <Info
                                strokeWidth={2}
                                className="w-[calc(18/834*100vw)] h-auto text-[#8D8D8D]"
                            />
                            <p className={`w-[calc(360/834*100vw)] text-start font-quicksand text-[calc(12/834*100vw)] font-bold leading-[calc(16/834*100vw)] ${importStatus === "error" ? "text-[#B3261E]" : "text-[#8D8D8D]"}`}>
                                {importMessage}
                            </p>
                        </div>
                    )}
                    {isLoggedIn && pendingGuestStripCount > 0 && (importStatus === "waiting" || importStatus === "error") && (
                        <div className="flex w-[calc(667/834*100vw)] flex-col items-center gap-[calc(12/834*100vw)] rounded-[calc(8/834*100vw)] border sm:border-[calc(1.5/834*100vw)] border-[#3D3538] bg-[#FDFDF5] p-[calc(16/834*100vw)]">
                            <p className="text-center font-quicksand text-[calc(13/834*100vw)] font-bold leading-[calc(16/834*100vw)] text-[#4F4448]">
                                {pendingGuestStripCount} new strip{pendingGuestStripCount === 1 ? "" : "s"} is still waiting to move into this account.
                            </p>
                            <div className="flex w-full items-center justify-center gap-[calc(12/834*100vw)]">
                                <button
                                    type="button"
                                    onClick={handleDiscardGuestStrips}
                                >
                                    <DefaultButton
                                        width="w-[calc(150/834*100vw)]"
                                        height="h-[calc(36/834*100vw)]"
                                        bg="bg-[#8F493D]"
                                    >
                                        <p className="font-quicksand text-[calc(13/834*100vw)] font-bold leading-[calc(16/834*100vw)] text-white">
                                            Remove Strip
                                        </p>
                                    </DefaultButton>
                                </button>
                                <button
                                    type="button"
                                    onClick={handleCollectionChange}
                                >
                                    <DefaultButton
                                        width="w-[calc(150/834*100vw)]"
                                        height="h-[calc(36/834*100vw)]"
                                    >
                                        <p className="font-quicksand text-[calc(13/834*100vw)] font-bold leading-[calc(16/834*100vw)] text-white">
                                            Try Again
                                        </p>
                                    </DefaultButton>
                                </button>
                            </div>
                        </div>
                    )}
                    {!isLoggedIn && (
                        <div className="flex items-center justify-between w-[calc(675/834*100vw)] h-[calc(118/834*100vw)] rounded-[calc(8/834*100vw)] p-[calc(17/834*100vw)] bg-white border sm:border-[calc(1.5/834*100vw)] border-[#3D3538] shadow-[0px_0px_4px_0px_rgba(0,0,0,0.25)] mb-[calc(32/834*100vw)]">
                            <div className="flex items-center gap-[calc(24/834*100vw)]">
                                <Image
                                    src="/ui/snappy-logo.webp"
                                    alt="No Saved Strips"
                                    width={500}
                                    height={500}
                                    priority
                                    className="w-[calc(93/834*100vw)] h-auto object-contain"
                                />
                                <p className="font-quicksand text-[calc(14/834*100vw)] font-bold leading-[calc(16/834*100vw)] text-[#4F4448]">
                                    Save strip<br />collection to<br />your account
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={onOpenNotLoggedInModal}
                            >
                                <DefaultButton
                                    width="w-[calc(153/834*100vw)]"
                                    height="h-[calc(64/834*100vw)]"
                                    bg="bg-[#3D568F]"
                                    rounded="rounded-[calc(12/834*100vw)]"
                                >
                                    <p className="font-quicksand text-[calc(14/834*100vw)] font-bold leading-[calc(16/834*100vw)] text-[#FDFDF5]">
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
