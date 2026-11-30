"use client";

import Image from "next/image";
import DefaultButton from "@/components/ui/default-button";
import { useState, useEffect } from "react";
import { Info, ArrowRight, Upload } from "lucide-react";
import Link from "next/link";
import { usePhotoboothSessionStore } from "@/stores/photobooth-session-store";
import {
    getAccountSavedStrips,
    getGuestSavedStrips,
    SavedStripPreview,
    type GuestSavedStrip,
} from "@/components/ui/collection-container";
import { useAuthUser } from "@/hooks/use-auth-user";
import NotLoggedInModal from "@/components/ui/not-logged-in-modal";
import StripUploadLimitModal from "@/components/ui/strip-upload-limit-modal";
import {
    resetCustomStripUploadAccess,
    startCustomStripUploadFlow,
} from "@/lib/custom-strip-upload-flow";
import ResponsiveNavbar from "@/components/ui/responsive-navbar";
import PageBackground from "@/components/ui/page-background";

const customPreviewWidthByMode: Record<string, number> = {
    "IG story": 98,
    "Standard 3": 75,
    "Standard 4": 58,
};

const customMdPreviewWidthByMode: Record<string, number> = {
    "IG story": 198,
    "Standard 3": 152,
    "Standard 4": 118,
};

const customLgPreviewWidthByMode: Record<string, number> = {
    "IG story": 180,
    "Standard 3": 143,
    "Standard 4": 112,
};

export default function CustomView() {
    const [savedStrips, setSavedStrips] = useState<GuestSavedStrip[]>([]);
    const [savedStripsStatus, setSavedStripsStatus] = useState<"idle" | "loading" | "error">("loading");
    const [isNotLoggedInModalOpen, setIsNotLoggedInModalOpen] = useState(false);
    const [isUploadLimitModalOpen, setIsUploadLimitModalOpen] = useState(false);

    const { user, isLoading: isAuthLoading } = useAuthUser();
    const isLoggedIn = Boolean(user);

    const {
        clearCapturedPhotos,
        setRetakePhotoIndex,
    } = usePhotoboothSessionStore();

    useEffect(() => {
        window.scrollTo(0, 0);
        resetCustomStripUploadAccess();
        clearCapturedPhotos();
        setRetakePhotoIndex(null);
    }, [clearCapturedPhotos, setRetakePhotoIndex]);

    useEffect(() => {
        if (isAuthLoading) return;

        let cancelled = false;

        if (!isLoggedIn) {
            Promise.resolve().then(() => {
                if (cancelled) return;

                setSavedStrips(getGuestSavedStrips());
                setSavedStripsStatus("idle");
            });

            return () => {
                cancelled = true;
            };
        }

        Promise.resolve().then(() => {
            if (cancelled) return;

            setSavedStripsStatus("loading");
        });
        getAccountSavedStrips()
            .then((strips) => {
                if (cancelled) return;
                setSavedStrips(strips);
                setSavedStripsStatus("idle");
            })
            .catch(() => {
                if (cancelled) return;
                setSavedStrips([]);
                setSavedStripsStatus("error");
            });

        return () => {
            cancelled = true;
        };
    }, [isAuthLoading, isLoggedIn]);

    const mobileCollectionPreviewScale = savedStrips.length === 4
        ? 0.66
        : savedStrips.length === 3
            ? 0.85
            : 1;
    const mobileHasFourSavedStrips = savedStrips.length === 4;

    const tabletCollectionPreviewScale = savedStrips.length === 4
        ? 0.5
        : savedStrips.length === 3
            ? 0.94
            : 1;
    const tabletHasFourSavedStrips = savedStrips.length === 4;

    const desktopCollectionPreviewScale = savedStrips.length === 3 ? 0.94 : 1;

    const uploadLimit = isLoggedIn ? 4 : 2;
    const isUploadLimitReached = savedStrips.length >= uploadLimit;

    const handleUploadClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
        if (isUploadLimitReached) {
            event.preventDefault();
            setIsUploadLimitModalOpen(true);
            return;
        }

        startCustomStripUploadFlow(user?.id ?? null);
    };

    return (
        <div className="w-full lg:max-w-[1920px] mx-auto relative">
            {/* Desktop Page Background */}
            <div className="hidden lg:block">
                <PageBackground variant="blue" />
            </div>

            {/* Viewport-responsive Sticky Navbars */}
            <ResponsiveNavbar />

            {/* Main responsive custom container */}
            <main id="home" className="blue-striped-main flex min-h-screen flex-col items-center bg-[#e7ebff]">
                {/* Mobile Custom Layout */}
                <section className="block md:hidden w-full flex relative h-auto pb-[calc(60/412*100vw)] justify-center overflow-hidden">
                    <div className="flex flex-col justify-start items-center mt-[calc(32/412*100vw)] gap-[calc(24/412*100vw)]">
                        <DefaultButton
                            width={"w-[calc(82/412*100vw)]"}
                            height={"h-[calc(35/412*100vw)]"}
                            className="absolute left-[calc(28/412*100vw)]"
                        >
                            <Link href="/options" className="flex gap-1 justify-center items-center">
                                <p className="text-[#FEF7FF] font-quicksand font-bold text-[calc(10/412*100vw)] leading-[calc(16/412*100vw)] tracking-tight">
                                    ←
                                </p>
                                <p className="text-[#FEF7FF] font-quicksand font-bold text-[calc(14/412*100vw)] leading-[calc(16/412*100vw)] tracking-wide">
                                    Back
                                </p>
                            </Link>
                        </DefaultButton>
                        <div className="flex flex-col justify-center items-center gap-[calc(12/412*100vw)]">
                            <Image
                                src="/ui/customize-title.webp"
                                alt="Customize Title"
                                width={500}
                                height={500}
                                priority
                                className="w-[calc(206/412*100vw)] h-auto object-contain mt-[calc(76/412*100vw)]"
                            />
                            <h2 className="text-[#4F4448] font-quicksand font-bold text-[calc(15/412*100vw)] leading-[calc(16/412*100vw)] tracking-tight text-center">
                                Upload your designs and perfect your custom<br />photo strip layout in seconds.
                            </h2>
                        </div>
                        {savedStripsStatus === "loading" ? (
                            <div className="flex h-[calc(223/412*100vw)] w-[calc(360/412*100vw)] items-center justify-center rounded-[calc(8/412*100vw)] bg-stone-50 p-[calc(18/412*100vw)] text-center outline outline-1 outline-stone-500">
                                <p className="font-quicksand text-[calc(14/412*100vw)] font-bold leading-[calc(16/412*100vw)] text-[#8D8D8D]">
                                    Loading your collection...
                                </p>
                            </div>
                        ) : savedStripsStatus === "error" ? (
                            <div className="flex h-[calc(223/412*100vw)] w-[calc(360/412*100vw)] items-center justify-center rounded-[calc(8/412*100vw)] bg-stone-50 p-[calc(18/412*100vw)] text-center outline outline-1 outline-stone-500">
                                <p className="font-quicksand text-[calc(14/412*100vw)] font-bold leading-[calc(20/412*100vw)] text-[#8F3D3D]">
                                    Could not check your strip uploads. Refresh the page and try again.
                                </p>
                            </div>
                        ) : savedStrips.length > 0 ? (
                            <>
                                <div className="w-[calc(360/412*100vw)] h-[calc(118/412*100vw)] bg-white outline sm:outline-[calc(1.5/412*100vw)] outline-[#3D3538] rounded-[calc(8/412*100vw)] flex p-[calc(18/412*100vw)] justify-between">
                                    <Image
                                        src="/ui/snappy-logo.webp"
                                        alt="Snappy Logo"
                                        width={500}
                                        height={500}
                                        priority
                                        className="w-[calc(93/412*100vw)] h-auto object-contain"
                                    />
                                    <div className="w-[calc(97/412*100vw)] h-[calc(51/412*100vw)] text-[#4F4448] text-[calc(14/412*100vw)] font-quicksand font-bold leading-[calc(16/412*100vw)] tracking-wide self-center">
                                        <h4>Upload another strip design!</h4>
                                    </div>
                                    <Link
                                        href="/create-mode"
                                        onClick={handleUploadClick}
                                        className="self-center"
                                    >
                                        <DefaultButton
                                            width={"w-[calc(107/412*100vw)]"}
                                            height={"h-[calc(64/412*100vw)]"}
                                            rounded="rounded-[calc(8/412*100vw)]"
                                            className="self-center"
                                        >
                                            <div className="flex justify-center items-center gap-[calc(8/412*100vw)]">
                                                <Upload
                                                    strokeWidth={2}
                                                    className="w-[calc(18/412*100vw)] h-auto text-[#FEF7FF]"
                                                />
                                                <h3 className="text-[calc(14/412*100vw)] font-bold font-quicksand text-[#FEF7FF] leading-8">
                                                    Upload
                                                </h3>
                                            </div>
                                        </DefaultButton>
                                    </Link>
                                </div>
                                <div className="w-[calc(360/412*100vw)] h-[calc(57/412*100vw)] bg-white outline sm:outline-[calc(1.5/412*100vw)] outline-[#8D8D8D] rounded-[calc(8/412*100vw)] flex p-[calc(12/412*100vw)] justify-start items-center gap-[calc(8/412*100vw)] -mt-[calc(12/412*100vw)]">
                                    <Info
                                        strokeWidth={2}
                                        className="w-[calc(18/412*100vw)] h-auto text-[#8D8D8D]"
                                    />
                                    <h2 className="text-[#8D8D8D] font-quicksand font-bold text-[calc(12/412*100vw)] leading-[calc(16/412*100vw)] tracking-tight text-center">
                                        {isLoggedIn ? "Maximum upload: 4" : "Maximum upload: 2"}
                                    </h2>
                                </div>
                                <div className="flex flex-col gap-[calc(12/412*100vw)] justify-start items-start w-[calc(360/412*100vw)]">
                                    <h3 className="font-quicksand text-[calc(14/412*100vw)] font-bold text-[#4F4448] translate-x-[calc(12/412*100vw)] leading-[calc(16/412*100vw)] tracking-wide">
                                        Collection
                                    </h3>
                                    <div className={`flex flex-col w-[calc(360/412*100vw)] h-[calc(360/412*100vw)] p-[calc(24/412*100vw)] bg-white outline sm:outline-[calc(1.5/412*100vw)] outline-[#3D3538] rounded-[calc(8/412*100vw)] ${mobileHasFourSavedStrips ? "gap-[calc(28/412*100vw)]" : ""}`}>
                                        <div
                                            className={mobileHasFourSavedStrips
                                                ? "grid min-h-0 w-full flex-1 grid-cols-[repeat(2,max-content)] grid-rows-2 items-center justify-center justify-items-center gap-x-[calc(60/412*100vw)] gap-y-[calc(12/412*100vw)] overflow-hidden"
                                                : "flex min-h-0 w-full flex-1 items-center justify-center gap-[calc(24/412*100vw)] overflow-hidden"
                                            }
                                        >
                                            {savedStrips.map((savedStrip) => (
                                                <SavedStripPreview
                                                    key={savedStrip.id}
                                                    savedStrip={savedStrip}
                                                    previewWidthOverride={customPreviewWidthByMode[savedStrip.selectedMode ?? "IG story"] * mobileCollectionPreviewScale}
                                                />
                                            ))}
                                        </div>
                                        <Link href="/collection">
                                            <DefaultButton
                                                width={"w-[calc(305/412*100vw)]"}
                                                height={"h-[calc(35/412*100vw)]"}
                                                rounded="rounded-full"
                                                className="self-center"
                                            >
                                                <div className="flex justify-center items-center gap-[calc(8/412*100vw)]">
                                                    <h3 className="text-[calc(14/412*100vw)] font-semibold font-quicksand text-[#FEF7FF] leading-[calc(16/412*100vw)] tracking-wide">
                                                        View More
                                                    </h3>
                                                    <ArrowRight
                                                        strokeWidth={2}
                                                        className="w-[calc(16/412*100vw)] h-auto text-[#FEF7FF]"
                                                    />
                                                </div>
                                            </DefaultButton>
                                        </Link>
                                    </div>
                                </div>
                            </>
                        ) : (
                            <>
                                {!isLoggedIn && (
                                    <div className="flex items-center justify-between w-[calc(360/412*100vw)] h-[calc(118/412*100vw)] rounded-[calc(8/412*100vw)] p-[calc(17/412*100vw)] bg-white border sm:border-[calc(1.5/412*100vw)] border-[#3D3538] shadow-[0px_0px_4px_0px_rgba(0,0,0,0.25)]">
                                        <Image
                                            src="/ui/snappy-logo.webp"
                                            alt="No Saved Strips"
                                            width={500}
                                            height={500}
                                            priority
                                            className="w-[calc(93/412*100vw)] h-auto object-contain"
                                        />
                                        <p className="font-quicksand text-[calc(14/412*100vw)] font-bold leading-[calc(16/412*100vw)] text-[#4F4448]">
                                            Save strip<br />collection to<br />your device
                                        </p>
                                        <button
                                            type="button"
                                            onClick={() => setIsNotLoggedInModalOpen(true)}
                                        >
                                            <DefaultButton
                                                width="w-[calc(107/412*100vw)]"
                                                height="h-[calc(64/412*100vw)]"
                                                bg="bg-[#3D568F]"
                                                rounded="rounded-[calc(12/412*100vw)]"
                                            >
                                                <p className="font-quicksand text-[calc(14/412*100vw)] font-bold leading-[calc(16/412*100vw)] text-[#FDFDF5]">
                                                    Log in
                                                </p>
                                            </DefaultButton>
                                        </button>
                                    </div>
                                )}
                                <div className="flex flex-col h-[calc(223/412*100vw)] w-[calc(360/412*100vw)] items-center justify-start rounded-[calc(8/412*100vw)] bg-white p-[calc(18/412*100vw)] text-center outline sm:outline-[calc(1.5/412*100vw)] outline-stone-500 gap-[calc(12/412*100vw)]">
                                    <Image
                                        src="/ui/snappy-logo.webp"
                                        alt="No Saved Strips"
                                        width={500}
                                        height={500}
                                        priority
                                        className="w-[calc(93/412*100vw)] h-auto object-contain"
                                    />
                                    <p className="font-quicksand text-[calc(14/412*100vw)] font-bold leading-[calc(16/412*100vw)] text-[#4F4448]">
                                        Start uploading your own<br />strip designs!
                                    </p>
                                    <Link
                                        href="/create-mode"
                                        onClick={handleUploadClick}
                                    >
                                        <DefaultButton
                                            width="w-[calc(136/412*100vw)]"
                                            height="h-[calc(35/412*100vw)]"
                                            className="mt-[calc(12/412*100vw)]"
                                        >
                                            <div className="flex gap-[calc(8/412*100vw)] items-center">
                                                <Upload strokeWidth={2} className="w-[calc(17/412*100vw)] h-auto text-[#FEF7FF]" />
                                                <h3 className="font-quicksand text-white text-[calc(14/412*100vw)] font-semibold leading-8">
                                                    Upload
                                                </h3>
                                            </div>
                                        </DefaultButton>
                                    </Link>
                                </div>
                            </>
                        )}
                    </div>
                </section>

                {/* Tablet Custom Layout */}
                <section className="hidden md:flex lg:hidden w-full relative h-auto pb-[calc(60/834*100vw)] justify-center overflow-hidden">
                    <div className="flex flex-col justify-start items-center mt-[calc(32/834*100vw)] gap-[calc(24/834*100vw)]">
                        <DefaultButton
                            width={"w-[calc(100/834*100vw)]"}
                            height={"h-[calc(40/834*100vw)]"}
                            className="absolute left-[calc(36/834*100vw)]"
                        >
                            <Link href="/options" className="flex gap-[calc(4/834*100vw)] justify-center items-center">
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
                                src="/ui/customize-title.webp"
                                alt="Customize Title"
                                width={500}
                                height={500}
                                priority
                                className="w-[calc(255/834*100vw)] h-auto object-contain mt-[calc(76/834*100vw)]"
                            />
                            <h2 className="text-[#4F4448] font-quicksand font-bold text-[calc(18/834*100vw)] leading-[calc(16/834*100vw)] tracking-tight text-center pb-[calc(20/834*100vw)]">
                                Upload your designs and perfect your custom photo strip layout in seconds.
                            </h2>
                        </div>
                        {savedStripsStatus === "loading" ? (
                            <div className="flex h-[calc(223/834*100vw)] w-[calc(360/834*100vw)] items-center justify-center rounded-[calc(8/834*100vw)] bg-stone-50 p-[calc(18/834*100vw)] text-center outline outline-1 outline-stone-500">
                                <p className="font-quicksand text-[calc(16/834*100vw)] font-bold leading-[calc(16/834*100vw)] text-[#8D8D8D]">
                                    Loading your collection...
                                </p>
                            </div>
                        ) : savedStripsStatus === "error" ? (
                            <div className="flex h-[calc(223/834*100vw)] w-[calc(675/834*100vw)] items-center justify-center rounded-[calc(8/834*100vw)] bg-stone-50 p-[calc(18/834*100vw)] text-center outline outline-1 outline-stone-500">
                                <p className="font-quicksand text-[calc(16/834*100vw)] font-bold leading-[calc(24/834*100vw)] text-[#8F3D3D]">
                                    Could not check your strip uploads. Refresh the page and try again.
                                </p>
                            </div>
                        ) : savedStrips.length > 0 ? (
                            <>
                                <div className="w-[calc(675/834*100vw)] h-[calc(118/834*100vw)] bg-white outline sm:outline-[calc(1.5/834*100vw)] outline-[#3D3538] rounded-[calc(8/834*100vw)] flex p-[calc(18/834*100vw)] justify-between">
                                    <div className="flex gap-[calc(24/834*100vw)] justify-center items-center">
                                        <Image
                                            src="/ui/snappy-logo.webp"
                                            alt="Snappy Logo"
                                            width={500}
                                            height={500}
                                            priority
                                            className="w-[calc(93/834*100vw)] h-auto object-contain"
                                        />
                                        <div className="w-[calc(200/834*100vw)] text-[#4F4448] text-[calc(16/834*100vw)] font-quicksand font-bold leading-[calc(16/834*100vw)] tracking-wide">
                                            <h4>Upload another strip design!</h4>
                                        </div>
                                    </div>
                                    <Link
                                        href="/create-mode"
                                        onClick={handleUploadClick}
                                        className="self-center"
                                    >
                                        <DefaultButton
                                            width={"w-[calc(153/834*100vw)]"}
                                            height={"h-[calc(64/834*100vw)]"}
                                            rounded="rounded-[calc(8/834*100vw)]"
                                            className="self-center"
                                        >
                                            <div className="flex justify-center items-center gap-[calc(8/834*100vw)]">
                                                <Upload
                                                    strokeWidth={2}
                                                    className="w-[calc(18/834*100vw)] h-auto text-[#FEF7FF]"
                                                />
                                                <h3 className="text-[calc(16/834*100vw)] font-bold font-quicksand text-[#FEF7FF] leading-8">
                                                    Upload
                                                </h3>
                                            </div>
                                        </DefaultButton>
                                    </Link>
                                </div>
                                <div className="w-[calc(675/834*100vw)] h-[calc(57/834*100vw)] bg-white outline sm:outline-[calc(1.5/834*100vw)] outline-[#8D8D8D] rounded-[calc(8/834*100vw)] flex p-[calc(12/834*100vw)] justify-start items-center gap-[calc(8/834*100vw)] -mt-[calc(12/834*100vw)]">
                                    <Info
                                        strokeWidth={2}
                                        className="w-[calc(18/834*100vw)] h-auto text-[#8D8D8D]"
                                    />
                                    <h2 className="text-[#8D8D8D] font-quicksand font-bold text-[calc(12/834*100vw)] leading-[calc(16/834*100vw)] tracking-tight text-center">
                                        {isLoggedIn ? "Maximum upload: 4" : "Maximum upload: 2"}
                                    </h2>
                                </div>
                                <div className="flex flex-col gap-[calc(12/834*100vw)] justify-start items-start w-[calc(675/834*100vw)]">
                                    <h3 className="font-quicksand text-[calc(16/834*100vw)] font-bold text-[#4F4448] translate-x-[calc(12/834*100vw)] leading-[calc(16/834*100vw)] tracking-wide">
                                        Collection
                                    </h3>
                                    <div className={`flex flex-col items-center w-[calc(675/834*100vw)] h-[calc(509/834*100vw)] p-[calc(24/834*100vw)] bg-white outline outline-[#3D3538] rounded-[calc(8/834*100vw)] ${tabletHasFourSavedStrips ? "gap-[calc(28/834*100vw)]" : ""}`}>
                                        <div
                                            className={tabletHasFourSavedStrips
                                                ? "grid min-h-0 w-full flex-1 grid-cols-[repeat(2,max-content)] grid-rows-2 items-center justify-center justify-items-center gap-x-[calc(80/834*100vw)] gap-y-[calc(24/834*100vw)] overflow-hidden"
                                                : "flex min-h-0 w-full flex-1 items-center justify-center gap-[calc(24/834*100vw)] overflow-hidden"
                                            }
                                        >
                                            {savedStrips.map((savedStrip) => (
                                                <SavedStripPreview
                                                    key={savedStrip.id}
                                                    savedStrip={savedStrip}
                                                    previewWidthOverride={customPreviewWidthByMode[savedStrip.selectedMode ?? "IG story"] * tabletCollectionPreviewScale}
                                                    mdPreviewWidthOverride={customMdPreviewWidthByMode[savedStrip.selectedMode ?? "IG story"] * tabletCollectionPreviewScale}
                                                />
                                            ))}
                                        </div>
                                        <Link href="/collection">
                                            <DefaultButton
                                                width={"w-[calc(574/834*100vw)]"}
                                                height={"h-[calc(39/834*100vw)]"}
                                                rounded="rounded-full"
                                                className="self-center"
                                            >
                                                <div className="flex justify-center items-center gap-[calc(8/834*100vw)]">
                                                    <h3 className="text-[calc(16/834*100vw)] font-semibold font-quicksand text-[#FEF7FF] leading-[calc(16/834*100vw)] tracking-wide">
                                                        View More
                                                    </h3>
                                                    <ArrowRight
                                                        strokeWidth={2}
                                                        className="w-[calc(16/834*100vw)] h-auto text-[#FEF7FF]"
                                                    />
                                                </div>
                                            </DefaultButton>
                                        </Link>
                                    </div>
                                </div>
                            </>
                        ) : (
                            <>
                                {!isLoggedIn && (
                                    <div className="flex items-center justify-between w-[calc(675/834*100vw)] h-[calc(118/834*100vw)] rounded-[calc(8/834*100vw)] p-[calc(17/834*100vw)] bg-white border border-[#3D3538] shadow-[0px_0px_4px_0px_rgba(0,0,0,0.25)]">
                                        <div className="flex gap-[calc(24/834*100vw)] items-center ">
                                            <Image
                                                src="/ui/snappy-logo.webp"
                                                alt="No Saved Strips"
                                                width={500}
                                                height={500}
                                                priority
                                                className="w-[calc(93/834*100vw)] h-auto object-contain"
                                            />
                                            <p className="font-quicksand text-[calc(16/834*100vw)] font-bold leading-[calc(16/834*100vw)] text-[#4F4448]">
                                                Save strip collection to<br />your device
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setIsNotLoggedInModalOpen(true)}
                                        >
                                            <DefaultButton
                                                width="w-[calc(153/834*100vw)]"
                                                height="h-[calc(64/834*100vw)]"
                                                bg="bg-[#3D568F]"
                                                rounded="rounded-[calc(12/834*100vw)]"
                                            >
                                                <p className="font-quicksand text-[calc(16/834*100vw)] font-bold leading-[calc(16/834*100vw)] text-[#FDFDF5]">
                                                    Log in
                                                </p>
                                            </DefaultButton>
                                        </button>
                                    </div>
                                )}
                                <div className="flex flex-col h-[calc(269/834*100vw)] w-[calc(675/834*100vw)] items-center justify-start rounded-[calc(8/834*100vw)] bg-white p-[calc(18/834*100vw)] text-center outline outline-stone-500 gap-[calc(12/834*100vw)]">
                                    <Image
                                        src="/ui/snappy-logo.webp"
                                        alt="No Saved Strips"
                                        width={500}
                                        height={500}
                                        priority
                                        className="w-[calc(93/834*100vw)] h-auto object-contain mt-[calc(16/834*100vw)]"
                                    />
                                    <p className="font-quicksand text-[calc(16/834*100vw)] font-bold leading-[calc(16/834*100vw)] text-[#4F4448]">
                                        Start uploading your own<br />strip designs!
                                    </p>
                                    <Link
                                        href="/create-mode"
                                        onClick={handleUploadClick}
                                    >
                                        <DefaultButton
                                            width="w-[calc(136/834*100vw)]"
                                            height="h-[calc(35/834*100vw)]"
                                            className="mt-[calc(12/834*100vw)]"
                                        >
                                            <div className="flex gap-[calc(8/834*100vw)] items-center">
                                                <Upload strokeWidth={2} className="w-[calc(17/834*100vw)] h-auto text-[#FEF7FF]" />
                                                <h3 className="font-quicksand text-white text-[calc(16/834*100vw)] font-semibold leading-8">
                                                    Upload
                                                </h3>
                                            </div>
                                        </DefaultButton>
                                    </Link>
                                </div>
                            </>
                        )}
                    </div>
                </section>

                {/* Desktop Custom Layout */}
                <section className="hidden lg:flex w-full relative h-auto pb-[calc(60/1440*var(--dw))] justify-center overflow-hidden">
                    <div className="flex flex-col justify-start items-center mt-[calc(44/1440*var(--dw))] gap-[calc(24/1440*var(--dw))]">
                        <DefaultButton
                            width={"w-[calc(85/1440*var(--dw))]"}
                            height={"h-[calc(36/1440*var(--dw))]"}
                            className="absolute left-[calc(132/1440*var(--dw))]"
                        >
                            <Link href="/options" className="flex gap-[calc(4/1440*var(--dw))] justify-center items-center">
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
                                src="/ui/customize-title.webp"
                                alt="Customize Title"
                                width={500}
                                height={500}
                                priority
                                className="w-[calc(182/1440*var(--dw))] h-auto object-contain mt-[calc(84/1440*var(--dw))]"
                            />
                            <h2 className="text-[#4F4448] font-quicksand font-bold text-[calc(18/1440*var(--dw))] leading-[calc(21/1440*var(--dw))] tracking-tight text-center">
                                Upload your designs and perfect your custom photo strip layout in seconds.
                            </h2>
                        </div>
                        {savedStripsStatus === "loading" ? (
                            <div className="flex h-[calc(223/1440*var(--dw))] w-[calc(1142/1440*var(--dw))] items-center justify-center rounded-[calc(8/1440*var(--dw))] bg-stone-50 p-[calc(18/1440*var(--dw))] text-center outline outline-1 outline-stone-500">
                                <p className="font-quicksand text-[calc(16/1440*var(--dw))] font-bold leading-[calc(16/1440*var(--dw))] text-[#8D8D8D]">
                                    Loading your collection...
                                </p>
                            </div>
                        ) : savedStripsStatus === "error" ? (
                            <div className="flex h-[calc(223/1440*var(--dw))] w-[calc(1142/1440*var(--dw))] items-center justify-center rounded-[calc(8/1440*var(--dw))] bg-stone-50 p-[calc(18/1440*var(--dw))] text-center outline outline-1 outline-stone-500">
                                <p className="font-quicksand text-[calc(16/1440*var(--dw))] font-bold leading-[calc(24/1440*var(--dw))] text-[#8F3D3D]">
                                    Could not check your strip uploads. Refresh the page and try again.
                                </p>
                            </div>
                        ) : savedStrips.length > 0 ? (
                            <>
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
                                            <h4>Upload another strip design!</h4>
                                        </div>
                                    </div>
                                    <Link
                                        href="/create-mode"
                                        onClick={handleUploadClick}
                                        className="self-center"
                                    >
                                        <DefaultButton
                                            width={"w-[calc(153/1440*var(--dw))]"}
                                            height={"h-[calc(64/1440*var(--dw))]"}
                                            rounded="rounded-[calc(8/1440*var(--dw))]"
                                            className="self-center"
                                        >
                                            <div className="flex justify-center items-center gap-[calc(8/1440*var(--dw))]">
                                                <Upload
                                                    strokeWidth={2}
                                                    className="w-[calc(18/1440*var(--dw))] h-auto text-[#FEF7FF]"
                                                />
                                                <h3 className="text-[calc(16/1440*var(--dw))] font-bold font-quicksand text-[#FEF7FF] leading-8">
                                                    Upload
                                                </h3>
                                            </div>
                                        </DefaultButton>
                                    </Link>
                                </div>
                                <div className="w-[calc(1142/1440*var(--dw))] h-[calc(57/1440*var(--dw))] bg-white outline outline-[#8D8D8D] rounded-[calc(8/1440*var(--dw))] flex p-[calc(12/1440*var(--dw))] justify-start items-center gap-[calc(8/1440*var(--dw))] -mt-[calc(12/1440*var(--dw))]">
                                    <Info
                                        strokeWidth={2}
                                        className="w-[calc(18/1440*var(--dw))] h-auto text-[#8D8D8D]"
                                    />
                                    <h2 className="text-[#8D8D8D] font-quicksand font-bold text-[calc(16/1440*var(--dw))] leading-[calc(16/1440*var(--dw))] tracking-tight text-center">
                                        {isLoggedIn ? "Maximum upload: 4" : "Maximum upload: 2"}
                                    </h2>
                                </div>
                                <div className="flex flex-col gap-[calc(12/1440*var(--dw))] justify-start items-start w-[calc(1142/1440*var(--dw))] mt-[calc(14/1440*var(--dw))]">
                                    <h3 className="font-quicksand text-[calc(16/1440*var(--dw))] font-bold text-[#4F4448] translate-x-[calc(12/1440*var(--dw))] leading-[calc(16/1440*var(--dw))] tracking-wide">
                                        Collection
                                    </h3>
                                    <div className="flex h-[calc(509/1440*var(--dw))] w-[calc(1142/1440*var(--dw))] flex-col items-center rounded-[calc(8/1440*var(--dw))] bg-white p-[calc(52/1440*var(--dw))] outline outline-[#3D3538]">
                                        <div className="flex min-h-0 w-full flex-1 items-start justify-center gap-[calc(80/1440*var(--dw))] overflow-hidden">
                                            {savedStrips.map((savedStrip) => (
                                                <SavedStripPreview
                                                    key={savedStrip.id}
                                                    savedStrip={savedStrip}
                                                    previewWidthOverride={customPreviewWidthByMode[savedStrip.selectedMode ?? "IG story"] * desktopCollectionPreviewScale}
                                                    mdPreviewWidthOverride={customMdPreviewWidthByMode[savedStrip.selectedMode ?? "IG story"] * desktopCollectionPreviewScale}
                                                    lgPreviewWidthOverride={customLgPreviewWidthByMode[savedStrip.selectedMode ?? "IG story"] * desktopCollectionPreviewScale}
                                                />
                                            ))}
                                        </div>
                                        <Link href="/collection">
                                            <DefaultButton
                                                width={"w-[calc(574/1440*var(--dw))]"}
                                                height={"h-[calc(39/1440*var(--dw))]"}
                                                rounded="rounded-full"
                                                className="self-center"
                                            >
                                                <div className="flex justify-center items-center gap-[calc(8/1440*var(--dw))]">
                                                    <h3 className="text-[calc(16/1440*var(--dw))] font-semibold font-quicksand text-[#FEF7FF] leading-[calc(16/1440*var(--dw))] tracking-wide">
                                                        View More
                                                    </h3>
                                                    <ArrowRight
                                                        strokeWidth={2}
                                                        className="w-[calc(16/1440*var(--dw))] h-auto text-[#FEF7FF]"
                                                    />
                                                </div>
                                            </DefaultButton>
                                        </Link>
                                    </div>
                                </div>
                            </>
                        ) : (
                            <>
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
                                            <p className="font-quicksand text-[calc(16/1440*var(--dw))] font-bold leading-[calc(16/1440*var(--dw))] text-[#4F4448]">
                                                Save strip collection to your device
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setIsNotLoggedInModalOpen(true)}
                                        >
                                            <DefaultButton
                                                width="w-[calc(153/1440*var(--dw))]"
                                                height="h-[calc(64/1440*var(--dw))]"
                                                bg="bg-[#3D568F]"
                                                rounded="rounded-[calc(12/1440*var(--dw))]"
                                            >
                                                <p className="font-quicksand text-[calc(16/1440*var(--dw))] font-bold leading-[calc(16/1440*var(--dw))] text-[#FDFDF5]">
                                                    Log in
                                                </p>
                                            </DefaultButton>
                                        </button>
                                    </div>
                                )}
                                <div className="flex flex-col h-[calc(360/1440*var(--dw))] w-[calc(1142/1440*var(--dw))] items-center justify-evenly rounded-[calc(8/1440*var(--dw))] bg-white p-[calc(24/1440*var(--dw))] pb-[calc(54/1440*var(--dw))] text-center outline outline-stone-500 gap-[calc(12/1440*var(--dw))]">
                                    <Image
                                        src="/ui/snappy-logo.webp"
                                        alt="No Saved Strips"
                                        width={500}
                                        height={500}
                                        priority
                                        className="w-[calc(126/1440*var(--dw))] h-auto object-contain mt-[calc(28/1440*var(--dw))]"
                                    />
                                    <p className="font-quicksand text-[calc(16/1440*var(--dw))] font-bold leading-[calc(16/1440*var(--dw))] text-[#4F4448]">
                                        Start uploading your own<br />strip designs!
                                    </p>
                                    <Link
                                        href="/create-mode"
                                        onClick={handleUploadClick}
                                    >
                                        <DefaultButton
                                            width="w-[calc(217/1440*var(--dw))]"
                                            height="h-[calc(48/1440*var(--dw))]"
                                            className="mt-[calc(12/1440*var(--dw))]"
                                        >
                                            <div className="flex gap-[calc(8/1440*var(--dw))] items-center">
                                                <Upload strokeWidth={2} className="w-[calc(17/1440*var(--dw))] h-auto text-[#FEF7FF]" />
                                                <h3 className="font-quicksand text-white text-[calc(16/1440*var(--dw))] font-semibold leading-8">
                                                    Upload
                                                </h3>
                                            </div>
                                        </DefaultButton>
                                    </Link>
                                </div>
                            </>
                        )}
                    </div>
                </section>
            </main>

            {isUploadLimitModalOpen && (
                <StripUploadLimitModal
                    isLoggedIn={isLoggedIn}
                    onClose={() => setIsUploadLimitModalOpen(false)}
                    onLogIn={() => {
                        setIsUploadLimitModalOpen(false);
                        setIsNotLoggedInModalOpen(true);
                    }}
                />
            )}
            {isNotLoggedInModalOpen && !isLoggedIn && (
                <NotLoggedInModal
                    mobileOnly={false}
                    onClose={() => setIsNotLoggedInModalOpen(false)}
                />
            )}
        </div>
    );
}
