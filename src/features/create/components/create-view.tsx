"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Info } from "lucide-react";
import DefaultButton from "@/components/ui/default-button";
import ActionButton from "@/components/ui/action-button";
import CreateUpload from "@/components/ui/create-upload";
import Zoom from "@/components/ui/zoom";
import ResponsiveNavbar from "@/components/ui/responsive-navbar";
import PageBackground from "@/components/ui/page-background";
import CustomStripUploadRouteGuard from "@/components/ui/custom-strip-upload-route-guard";
import { usePhotoboothSessionStore } from "@/stores/photobooth-session-store";
import { optimizeUploadedImage } from "@/lib/optimize-uploaded-image";

const CUSTOMIZE_ORIGIN_STORAGE_KEY = "snapstrip:customize-origin";

export default function CreateView() {
    const [isResizeModeActive, setIsResizeModeActive] = useState(false);
    const selectedMode = usePhotoboothSessionStore((state) => state.selectedMode);
    const {
        createDesign,
        setCreateDesignPhotoUrl,
        setCreateDesignTransform,
        clearCapturedPhotos,
        clearCreateDesign,
        setRetakePhotoIndex,
    } = usePhotoboothSessionStore();

    const hasUploadedPhoto = Boolean(createDesign.photoUrl);
    const zoom = Math.round(
        Math.min(100, Math.max(0, (createDesign.transform.scale - 1) * 100)),
    );

    const router = useRouter();

    useEffect(() => {
        window.scrollTo(0, 0);
        const customizeOrigin = window.sessionStorage.getItem(CUSTOMIZE_ORIGIN_STORAGE_KEY);

        clearCapturedPhotos();
        if (customizeOrigin !== "create") {
            clearCreateDesign();
        }
        setRetakePhotoIndex(null);
    }, [clearCapturedPhotos, clearCreateDesign, setRetakePhotoIndex]);

    const handleUploadPhoto = async (file: File) => {
        let uploadFile = file;

        try {
            const optimized = await optimizeUploadedImage(file);
            uploadFile = optimized.file;
        } catch {
        }

        const url = URL.createObjectURL(uploadFile);
        setCreateDesignPhotoUrl(url);
    };

    const handleNext = () => {
        window.sessionStorage.setItem(CUSTOMIZE_ORIGIN_STORAGE_KEY, "create");
        router.push("/customize");
    };

    const handleZoomChange = (nextZoom: number) => {
        const clampedZoom = Math.min(100, Math.max(0, nextZoom));

        setCreateDesignTransform({
            ...createDesign.transform,
            scale: 1 + clampedZoom / 100,
        });
    };

    return (
        <CustomStripUploadRouteGuard>
            <div className="w-full lg:max-w-[1920px] mx-auto relative">
                {/* Desktop Page Background */}
                <div className="hidden lg:block">
                    <PageBackground variant="pink" />
                </div>

                {/* Viewport-responsive Sticky Navbars */}
                <ResponsiveNavbar />

                {/* Main responsive create container */}
                <main id="home" className="create-striped-main flex min-h-screen flex-col items-center bg-[#fbe6ee]">
                    {/* Mobile Create Layout */}
                    <section className="block md:hidden w-full relative h-auto pb-[calc(60/412*100vw)] overflow-hidden">
                        <div className="flex flex-col justify-start items-center mt-[calc(32/412*100vw)] gap-[calc(24/412*100vw)]">
                            <DefaultButton
                                width={"w-[calc(82/412*100vw)]"}
                                height={"h-[calc(35/412*100vw)]"}
                                className="absolute left-[calc(28/412*100vw)]"
                            >
                                <Link href="/create-mode" className="flex gap-[calc(4/412*100vw)] justify-center items-center">
                                    <p className="text-[#FEF7FF] font-quicksand font-bold text-[calc(10/412*100vw)] leading-[calc(16/412*100vw)] tracking-tight">
                                        ←
                                    </p>
                                    <p className="text-[#FEF7FF] font-quicksand font-bold text-[calc(14/412*100vw)] leading-[calc(16/412*100vw)] tracking-wide">
                                        Back
                                    </p>
                                </Link>
                            </DefaultButton>
                            <CreateUpload
                                photoUrl={createDesign.photoUrl ?? undefined}
                                initialTransform={createDesign.transform}
                                selectedMode={selectedMode}
                                onUpload={handleUploadPhoto}
                                onTransformChange={setCreateDesignTransform}
                                className="mt-[calc(76/412*100vw)]"
                            />
                            <div className="w-[calc(360/412*100vw)] h-[calc(57/412*100vw)] bg-white outline sm:outline-[calc(1.5/412*100vw)] outline-[#8D8D8D] rounded-[calc(8/412*100vw)] flex p-[calc(12/412*100vw)] justify-start items-center gap-[calc(8/412*100vw)] -mt-[calc(4/412*100vw)]">
                                <Info
                                    strokeWidth={2}
                                    className="w-[calc(18/412*100vw)] h-auto text-[#3D568F]"
                                />
                                <h2 className="text-[#3D568F] font-quicksand font-bold text-[calc(12/412*100vw)] leading-[calc(16/412*100vw)] tracking-tight text-start">
                                    Choose your own curated designs or images<br /> from your device.
                                </h2>
                            </div>

                            <button
                                type="button"
                                disabled={!hasUploadedPhoto}
                                onClick={handleNext}
                                className="z-2 w-[calc(360/412*100vw)] mt-[calc(16/412*100vw)]"
                            >
                                <ActionButton
                                    width="w-full"
                                    height="h-[calc(40/412*100vw)]"
                                    color={hasUploadedPhoto ? "bg-[#3D568F]" : "bg-[#F6F6F6]"}
                                    shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_rgba(61,86,143,1),inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)]"
                                >
                                    <h3 className="text-[calc(18/412*100vw)] font-normal font-happy text-white [-webkit-text-stroke:calc(1/412*100vw)_#4F4448] leading-8">
                                        Next
                                    </h3>
                                </ActionButton>
                            </button>
                        </div>
                    </section>

                    {/* Tablet Create Layout */}
                    <section className="hidden md:flex lg:hidden w-full relative h-auto pb-[calc(120/834*100vw)] justify-center overflow-hidden">
                        <div className="flex flex-col justify-start items-center mt-[calc(60/834*100vw)]">
                            <DefaultButton
                                width={"w-[calc(100/834*100vw)]"}
                                height={"h-[calc(40/834*100vw)]"}
                                className="absolute left-[calc(36/834*100vw)]"
                            >
                                <Link href="/create-mode" className="flex gap-[calc(4/834*100vw)] justify-center items-center">
                                    <p className="text-[#FEF7FF] font-quicksand font-bold text-[calc(12/834*100vw)] leading-[calc(16/834*100vw)] tracking-tight">
                                        ←
                                    </p>
                                    <p className="text-[#FEF7FF] font-quicksand font-semibold text-[calc(16/834*100vw)] leading-[calc(16/834*100vw)] tracking-wide">
                                        Back
                                    </p>
                                </Link>
                            </DefaultButton>
                            <CreateUpload
                                photoUrl={createDesign.photoUrl ?? undefined}
                                initialTransform={createDesign.transform}
                                selectedMode={selectedMode}
                                onUpload={handleUploadPhoto}
                                onTransformChange={setCreateDesignTransform}
                                className="mt-[calc(96/834*100vw)]"
                            />
                            <div className="w-[calc(559/834*100vw)] h-[calc(68/834*100vw)] bg-white outline outline-[#8D8D8D] rounded-[calc(8/834*100vw)] flex p-[calc(12/834*100vw)] justify-start items-center gap-[calc(8/834*100vw)] mt-[calc(40/834*100vw)]">
                                <Info
                                    strokeWidth={2}
                                    className="w-[calc(18/834*100vw)] h-auto text-[#3D568F]"
                                />
                                <h2 className="text-[#3D568F] font-quicksand font-medium text-[calc(14/834*100vw)] leading-[calc(16/834*100vw)] tracking-tight text-start">
                                    Choose your own curated designs or images from your device.
                                </h2>
                            </div>
                            <button
                                type="button"
                                disabled={!hasUploadedPhoto}
                                onClick={handleNext}
                                className="w-[calc(559/834*100vw)] mt-[calc(24/834*100vw)]"
                            >
                                <ActionButton
                                    width="w-full"
                                    height="h-[calc(56/834*100vw)]"
                                    color="bg-[#3D568F]"
                                    shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                                >
                                    <h3 className="text-[calc(24/834*100vw)] font-normal font-happy text-white [-webkit-text-stroke:calc(1/834*100vw)_#4F4448] leading-8">
                                        Next
                                    </h3>
                                </ActionButton>
                            </button>
                        </div>
                    </section>

                    {/* Desktop Create Layout */}
                    <section className="hidden lg:flex w-full relative h-[calc(900/1440*var(--dw))] justify-center overflow-hidden">
                        <div className="flex flex-col justify-start items-center mt-[calc(44/1440*var(--dw))] gap-[calc(24/1440*var(--dw))]">
                            <DefaultButton
                                width={"w-[calc(85/1440*var(--dw))]"}
                                height={"h-[calc(36/1440*var(--dw))]"}
                                className="absolute left-[calc(132/1440*var(--dw))]"
                            >
                                <Link href="/create-mode" className="flex gap-[calc(4/1440*var(--dw))] justify-center items-center">
                                    <p className="text-[#FEF7FF] font-quicksand font-bold text-[calc(12/1440*var(--dw))] leading-[calc(16/1440*var(--dw))] tracking-tight">
                                        ←
                                    </p>
                                    <p className="text-[#FEF7FF] font-quicksand font-bold text-[calc(18/1440*var(--dw))] leading-[calc(16/1440*var(--dw))] tracking-wide">
                                        Back
                                    </p>
                                </Link>
                            </DefaultButton>
                            <div className="flex gap-[calc(45/1440*var(--dw))] items-start justify-center mt-[calc(94/1440*var(--dw))]">
                                <CreateUpload
                                    photoUrl={createDesign.photoUrl ?? undefined}
                                    initialTransform={createDesign.transform}
                                    controlledScale={createDesign.transform.scale}
                                    maxScale={2}
                                    selectedMode={selectedMode}
                                    onUpload={handleUploadPhoto}
                                    onEditingChange={setIsResizeModeActive}
                                    onTransformChange={setCreateDesignTransform}
                                    className=""
                                />
                                <div className="flex flex-col gap-[calc(24/1440*var(--dw))] items-center justify-center">
                                    <Image
                                        src="/ui/desktop-download-snappy.webp"
                                        alt="Snappy"
                                        width={528}
                                        height={374}
                                        className="w-[calc(569/1440*var(--dw))]"
                                    />
                                    <Zoom
                                        value={zoom}
                                        disabled={!hasUploadedPhoto || !isResizeModeActive}
                                        onChange={handleZoomChange}
                                    />
                                    <div className="w-[calc(569/1440*var(--dw))] h-[calc(77/1440*var(--dw))] bg-white outline outline-[#8D8D8D] rounded-[calc(8/1440*var(--dw))] flex p-[calc(18/1440*var(--dw))] justify-start items-center gap-[calc(8/1440*var(--dw))]">
                                        <Info
                                            strokeWidth={2}
                                            className="w-[calc(18/1440*var(--dw))] h-auto text-[#3D568F]"
                                        />
                                        <h2 className="text-[#3D568F] font-quicksand font-medium text-[calc(14/1440*var(--dw))] leading-[calc(16/1440*var(--dw))] tracking-tight text-start">
                                            Choose your own curated designs or images from your device.
                                        </h2>
                                    </div>
                                    <button
                                        type="button"
                                        disabled={!hasUploadedPhoto}
                                        onClick={handleNext}
                                        className="w-[calc(569/1440*var(--dw))] mt-[calc(12/1440*var(--dw))]"
                                    >
                                        <ActionButton
                                            width="w-full"
                                            height="h-[calc(56/1440*var(--dw))]"
                                            color="bg-[#3D568F]"
                                            shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                                        >
                                            <h3 className="text-[calc(24/1440*var(--dw))] font-normal font-happy text-white [-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448] leading-8">
                                                Next
                                            </h3>
                                        </ActionButton>
                                    </button>
                                </div>
                            </div>
                        </div>
                    </section>
                </main>
            </div>
        </CustomStripUploadRouteGuard>
    );
}
