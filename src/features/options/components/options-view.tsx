"use client";

import { useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import DefaultButton from "@/components/ui/default-button";
import ActionButton from "@/components/ui/action-button";
import ResponsiveNavbar from "@/components/ui/responsive-navbar";
import PageBackground from "@/components/ui/page-background";
import { usePhotoboothSessionStore } from "@/stores/photobooth-session-store";
import { startNewEditorFlow } from "@/lib/editor-flow";
import ActiveCollabButtons from "./active-collab-buttons";
import AdminPrintUploadButton from "./admin-print-upload-button";

const UPLOAD_MODES_BACK_ROUTE_STORAGE_KEY = "snapstrip:upload-modes-back-route";

export default function OptionsView() {
    const {
        clearCapturedPhotos,
        setRetakePhotoIndex,
    } = usePhotoboothSessionStore();

    useEffect(() => {
        window.scrollTo(0, 0);
        clearCapturedPhotos();
        setRetakePhotoIndex(null);
    }, [clearCapturedPhotos, setRetakePhotoIndex]);

    return (
        <div className="w-full lg:max-w-[1920px] mx-auto relative">
            {/* Responsive Page Background */}
            <PageBackground variant="blue" />


            {/* Viewport-responsive Sticky Navbars */}
            <ResponsiveNavbar />

            {/* Main responsive options container */}
            <main id="home" className="blue-striped-main flex min-h-screen flex-col items-center bg-[#e7ebff]">
                {/* Mobile Options Layout */}
                <section
                    data-options-content
                    className="block md:hidden w-full relative h-[calc(810/412*100vw)] justify-center"
                >
                    <div className="flex flex-col justify-start items-center mt-[calc(40/412*100vw)] gap-[calc(24/412*100vw)]">
                        <DefaultButton
                            width={"w-[calc(82/412*100vw)]"}
                            height={"h-[calc(35/412*100vw)]"}
                            className="absolute left-[calc(28/412*100vw)]"
                        >
                            <Link href="/" className="flex gap-[calc(4/412*100vw)] justify-center items-center">
                                <p className="text-[#FEF7FF] font-quicksand font-bold text-[calc(10/412*100vw)] leading-[calc(16/412*100vw)] tracking-tight">
                                    ←
                                </p>
                                <p className="text-[#FEF7FF] font-quicksand font-bold text-[calc(14/412*100vw)] leading-[calc(16/412*100vw)] tracking-wide">
                                    Back
                                </p>
                            </Link>
                        </DefaultButton>
                        <Image
                            src="/ui/about-photobooth.webp"
                            alt="Photobooth Image"
                            width={500}
                            height={500}
                            priority
                            className="w-[calc(328/412*100vw)] h-auto object-contain mt-[calc(75/412*100vw)]"
                        />
                        <div className="flex flex-col gap-[calc(20/412*100vw)] items-center justify-center absolute mt-[calc(508/412*100vw)]">
                            <Link
                                href="/modes"
                                onClick={() => startNewEditorFlow("minimalist")}
                                className="z-2"
                            >
                                <ActionButton
                                    width="w-[calc(344/412*100vw)]"
                                    height="h-[calc(67/412*100vw)]"
                                    color="bg-[#3D568F]"
                                    shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_rgba(61,86,143,1),inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)]"
                                >
                                    <h3 className="text-[calc(20/412*100vw)] font-normal font-happy text-white [-webkit-text-stroke:calc(1/412*100vw)_#4F4448] leading-8">
                                        Take a Photo
                                    </h3>
                                </ActionButton>
                            </Link>
                            <div className="flex gap-[calc(20/412*100vw)] items-center justify-center">
                                <Link
                                    href="/upload-modes"
                                    onClick={() => {
                                        startNewEditorFlow("minimalist");
                                        window.sessionStorage.setItem(UPLOAD_MODES_BACK_ROUTE_STORAGE_KEY, "/options");
                                    }}
                                    className="z-2"
                                >
                                    <ActionButton
                                        width="w-[calc(162/412*100vw)]"
                                        height="h-[calc(67/412*100vw)]"
                                        color="bg-[#3D568F]"
                                        px="px-[calc(2/412*100vw)]"
                                        shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_rgba(61,86,143,1),inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)]"
                                    >
                                        <h3 className="text-[calc(16/412*100vw)] font-normal font-happy text-white [-webkit-text-stroke:calc(1/412*100vw)_#4F4448] leading-8">
                                            Upload Images
                                        </h3>
                                    </ActionButton>
                                </Link>
                                <Link
                                    href="/custom"
                                    onClick={() => startNewEditorFlow("uploaded")}
                                    className="z-2"
                                >
                                    <ActionButton
                                        width="w-[calc(162/412*100vw)]"
                                        height="h-[calc(67/412*100vw)]"
                                        color="bg-[#3D568F]"
                                        px="px-[calc(2/412*100vw)]"
                                        shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_rgba(61,86,143,1),inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)]"
                                    >
                                        <h3 className="text-[calc(16/412*100vw)] font-normal font-happy text-white [-webkit-text-stroke:calc(1/412*100vw)_#4F4448] leading-8">
                                            Custom Layout
                                        </h3>
                                    </ActionButton>
                                </Link>
                            </div>
                            <AdminPrintUploadButton />
                            <ActiveCollabButtons />
                        </div>
                    </div>
                </section>

                {/* Tablet Options Layout */}
                <section
                    data-options-content
                    className="hidden md:flex lg:hidden w-full relative min-h-[calc(995/834*100vw)] pb-[calc(60/834*100vw)] justify-center"
                >
                    <div className="flex flex-col justify-start items-center mt-[calc(60/834*100vw)] gap-[calc(24/834*100vw)]">
                        <DefaultButton
                            width={"w-[calc(100/834*100vw)]"}
                            height={"h-[calc(40/834*100vw)]"}
                            className="absolute left-[calc(36/834*100vw)]"
                        >
                            <Link href="/" className="flex gap-[calc(4/834*100vw)] justify-center items-center">
                                <p className="text-[#FEF7FF] font-quicksand font-bold text-[calc(12/834*100vw)] leading-[calc(16/834*100vw)] tracking-tight">
                                    ←
                                </p>
                                <p className="text-[#FEF7FF] font-quicksand font-semibold text-[calc(16/834*100vw)] leading-[calc(16/834*100vw)] tracking-wide">
                                    Back
                                </p>
                            </Link>
                        </DefaultButton>
                        <Image
                            src="/ui/about-photobooth.webp"
                            alt="Photobooth Image"
                            width={500}
                            height={500}
                            priority
                            className="w-[calc(488/834*100vw)] h-auto object-contain mt-[calc(75/834*100vw)]"
                        />
                        <div className="flex flex-col gap-[calc(20/834*100vw)] items-center justify-center absolute mt-[calc(720/834*100vw)]">
                            <Link
                                href="/modes"
                                onClick={() => startNewEditorFlow("minimalist")}
                                className="z-2"
                            >
                                <ActionButton
                                    width="w-[calc(481/834*100vw)]"
                                    height="h-[calc(67/834*100vw)]"
                                    color="bg-[#3D568F]"
                                    shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                                >
                                    <h3 className="text-[calc(24/834*100vw)] font-normal font-happy text-white [-webkit-text-stroke:calc(1/834*100vw)_#4F4448] leading-8">
                                        Take a Photo
                                    </h3>
                                </ActionButton>
                            </Link>
                            <div className="flex gap-[calc(20/834*100vw)] items-center justify-center">
                                <Link
                                    href="/upload-modes"
                                    onClick={() => {
                                        startNewEditorFlow("minimalist");
                                        window.sessionStorage.setItem(UPLOAD_MODES_BACK_ROUTE_STORAGE_KEY, "/options");
                                    }}
                                >
                                    <ActionButton
                                        width="w-[calc(229/834*100vw)]"
                                        height="h-[calc(67/834*100vw)]"
                                        color="bg-[#3D568F]"
                                        shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                                    >
                                        <h3 className="text-[calc(24/834*100vw)] font-normal font-happy text-white [-webkit-text-stroke:calc(1/834*100vw)_#4F4448] leading-8">
                                            Upload Images
                                        </h3>
                                    </ActionButton>
                                </Link>
                                <Link
                                    href="/custom"
                                    onClick={() => startNewEditorFlow("uploaded")}
                                >
                                    <ActionButton
                                        width="w-[calc(229/834*100vw)]"
                                        height="h-[calc(67/834*100vw)]"
                                        color="bg-[#3D568F]"
                                        shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                                    >
                                        <h3 className="text-[calc(24/834*100vw)] font-normal font-happy text-white [-webkit-text-stroke:calc(1/834*100vw)_#4F4448] leading-8">
                                            Custom Layout
                                        </h3>
                                    </ActionButton>
                                </Link>
                            </div>
                            <AdminPrintUploadButton />
                            <ActiveCollabButtons />
                        </div>
                    </div>
                </section>

                {/* Desktop Options Layout */}
                <section className="hidden lg:flex w-full relative h-[calc(995/1440*var(--dw))] justify-center overflow-hidden">
                    <div className="flex flex-col justify-start items-center mt-[calc(44/1440*var(--dw))] gap-[calc(24/1440*var(--dw))]">
                        <DefaultButton
                            width={"w-[calc(85/1440*var(--dw))]"}
                            height={"h-[calc(36/1440*var(--dw))]"}
                            className="absolute left-[calc(132/1440*var(--dw))]"
                        >
                            <Link href="/" className="flex gap-[calc(4/1440*var(--dw))] justify-center items-center">
                                <p className="text-[#FEF7FF] font-quicksand font-bold text-[calc(12/1440*var(--dw))] leading-[calc(16/1440*var(--dw))] tracking-tight">
                                    ←
                                </p>
                                <p className="text-[#FEF7FF] font-quicksand font-bold text-[calc(18/1440*var(--dw))] leading-[calc(16/1440*var(--dw))] tracking-wide">
                                    Back
                                </p>
                            </Link>
                        </DefaultButton>
                        <div className="flex gap-[calc(80/1440*var(--dw))] items-center justify-center lef">
                            <Image
                                src="/ui/about-photobooth.webp"
                                alt="Photobooth Image"
                                width={1440}
                                height={1026}
                                priority
                                className="w-[calc(612/1440*var(--dw))] h-auto object-contain mt-[calc(96/1440*var(--dw))]"
                            />
                            <div className="flex flex-col gap-[calc(20/1440*var(--dw))] items-center justify-center">
                                <Link
                                    href="/modes"
                                    onClick={() => startNewEditorFlow("minimalist")}
                                    className="z-2"
                                >
                                    <ActionButton
                                        width="w-[calc(481/1440*var(--dw))]"
                                        height="h-[calc(80/1440*var(--dw))]"
                                        color="bg-[#3D568F]"
                                        shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                                    >
                                        <h3 className="text-[calc(24/1440*var(--dw))] font-normal font-happy text-white [-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448] leading-8">
                                            Take a Photo
                                        </h3>
                                    </ActionButton>
                                </Link>
                                <div className="flex gap-[calc(20/1440*var(--dw))] items-center justify-center">
                                    <Link
                                        href="/upload-modes"
                                        onClick={() => {
                                            startNewEditorFlow("minimalist");
                                            window.sessionStorage.setItem(UPLOAD_MODES_BACK_ROUTE_STORAGE_KEY, "/options");
                                        }}
                                    >
                                        <ActionButton
                                            width="w-[calc(230/1440*var(--dw))]"
                                            height="h-[calc(80/1440*var(--dw))]"
                                            color="bg-[#3D568F]"
                                            shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                                        >
                                            <h3 className="text-[calc(24/1440*var(--dw))] tracking-tight font-normal font-happy text-white [-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448] leading-8">
                                                Upload Images
                                            </h3>
                                        </ActionButton>
                                    </Link>
                                    <Link
                                        href="/custom"
                                        onClick={() => startNewEditorFlow("uploaded")}
                                    >
                                        <ActionButton
                                            width="w-[calc(230/1440*var(--dw))]"
                                            height="h-[calc(80/1440*var(--dw))]"
                                            color="bg-[#3D568F]"
                                            shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                                        >
                                            <h3 className="text-[calc(24/1440*var(--dw))] font-normal font-happy text-white [-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448] leading-[calc(24/1440*var(--dw))]">
                                                Custom Layout
                                            </h3>
                                        </ActionButton>
                                    </Link>
                                </div>
                                <AdminPrintUploadButton />
                                <ActiveCollabButtons />
                            </div>
                        </div>
                    </div>
                </section>
            </main>
        </div>
    );
}
