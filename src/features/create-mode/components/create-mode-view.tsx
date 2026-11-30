"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Info } from "lucide-react";
import DefaultButton from "@/components/ui/default-button";
import SelectButton from "@/components/ui/select-button";
import ActionButton from "@/components/ui/action-button";
import ModePreview from "@/components/ui/mode-preview";
import ModePreviewTablet from "@/components/ui/mode-preview-tablet";
import ModePreviewDesktop from "@/components/ui/mode-preview-desktop";
import ResponsiveNavbar from "@/components/ui/responsive-navbar";
import PageBackground from "@/components/ui/page-background";
import CustomStripUploadRouteGuard from "@/components/ui/custom-strip-upload-route-guard";
import { usePhotoboothSessionStore } from "@/stores/photobooth-session-store";

const CUSTOMIZE_ORIGIN_STORAGE_KEY = "snapstrip:customize-origin";

const shotsByMode: Record<string, number> = {
    "IG story": 3,
    "Standard 3": 3,
    "Standard 4": 4,
};

const instructionsByMode: Record<string, string> = {
    "IG story": "pixel: 1080 × 1920, inch: 3.6 × 6.4",
    "Standard 3": "pixel: 600 × 1400, inch: 2 × 4.67",
    "Standard 4": "pixel: 600 × 1800, inch: 2 × 6",
};

export default function CreateModeView() {
    const [selectedMode, setSelectedMode] = useState("IG story");

    const router = useRouter();
    const {
        clearCapturedPhotos,
        clearCreateDesign,
        setNumberOfShots,
        setRetakePhotoIndex,
        setSelectedMode: setStoreSelectedMode,
    } = usePhotoboothSessionStore();

    useEffect(() => {
        window.scrollTo(0, 0);
        window.sessionStorage.removeItem(CUSTOMIZE_ORIGIN_STORAGE_KEY);
        clearCapturedPhotos();
        clearCreateDesign();
        setRetakePhotoIndex(null);
    }, [clearCapturedPhotos, clearCreateDesign, setRetakePhotoIndex]);

    const handleNext = () => {
        const numberOfShots = shotsByMode[selectedMode];

        setStoreSelectedMode(selectedMode);
        setNumberOfShots(numberOfShots);

        router.push("/create");
    };

    return (
        <CustomStripUploadRouteGuard>
            <div className="w-full lg:max-w-[1920px] mx-auto relative">
                {/* Desktop Page Background */}
                <div className="hidden lg:block">
                    <PageBackground variant="blue" />
                </div>

                {/* Viewport-responsive Sticky Navbars */}
                <ResponsiveNavbar />

                {/* Main responsive create-mode container */}
                <main id="home" className="blue-striped-main flex min-h-screen flex-col items-center bg-[#e7ebff]">
                    {/* Mobile Create Mode Layout */}
                    <section className="block md:hidden w-full relative h-auto pb-[calc(60/412*100vw)] overflow-hidden">
                        <div className="flex flex-col justify-start items-center mt-[calc(32/412*100vw)] gap-[calc(24/412*100vw)]">
                            <DefaultButton
                                width={"w-[calc(82/412*100vw)]"}
                                height={"h-[calc(35/412*100vw)]"}
                                className="absolute left-[calc(28/412*100vw)]"
                            >
                                <Link href="/custom" className="flex gap-1 justify-center items-center">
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
                                    src="/ui/modes-title.png"
                                    alt="Modes Title"
                                    width={500}
                                    height={500}
                                    priority
                                    className="w-[calc(120/412*100vw)] h-auto object-contain mt-[calc(76/412*100vw)]"
                                />
                                <h2 className="text-[#4F4448] font-quicksand font-bold text-[calc(16/412*100vw)] leading-[calc(16/412*100vw)] tracking-tight text-center">
                                    Choose the perfect layout for<br />your own photo strip design.
                                </h2>
                            </div>
                            <ModePreview selectedMode={selectedMode} />
                            <SelectButton
                                choices={["IG story", "Standard 3", "Standard 4"]}
                                title="Shots and Dimension"
                                width="w-[calc(360/412*100vw)]"
                                height="h-[calc(52/412*100vw)]"
                                rounded="rounded-[calc(40/412*100vw)]"
                                value={selectedMode}
                                onChange={setSelectedMode}
                            />
                            <div className="w-[calc(360/412*100vw)] h-[calc(57/412*100vw)] bg-white outline sm:outline-[calc(1.5/412*100vw)] outline-[#8D8D8D] rounded-[calc(8/412*100vw)] flex p-[calc(12/412*100vw)] justify-start items-center gap-[calc(8/412*100vw)] -mt-[calc(12/412*100vw)]">
                                <Info
                                    strokeWidth={2}
                                    className="w-[calc(18/412*100vw)] h-auto text-[#3D568F]"
                                />
                                <h2 className="text-[#3D568F] font-quicksand font-bold text-[calc(12/412*100vw)] leading-[calc(16/412*100vw)] tracking-tight text-center">
                                    {instructionsByMode[selectedMode]}
                                </h2>
                            </div>
                            <button
                                type="button"
                                onClick={handleNext}
                                className="z-2 w-[calc(360/412*100vw)]"
                            >
                                <ActionButton
                                    width="w-full"
                                    height="h-[calc(40/412*100vw)]"
                                    color="bg-[#3D568F]"
                                    shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_rgba(61,86,143,1),inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)]"
                                >
                                    <h3 className="text-[calc(18/412*100vw)] font-normal font-happy text-white [-webkit-text-stroke:calc(1/412*100vw)_#4F4448] leading-8">
                                        Next
                                    </h3>
                                </ActionButton>
                            </button>
                        </div>
                    </section>

                    {/* Tablet Create Mode Layout */}
                    <section className="hidden md:flex lg:hidden w-full relative h-auto pb-[calc(60/834*100vw)] justify-center overflow-hidden">
                        <div className="flex flex-col justify-start items-center mt-[calc(32/834*100vw)]">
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
                                    src="/ui/modes-title.png"
                                    alt="Modes Title"
                                    width={500}
                                    height={500}
                                    priority
                                    className="w-[calc(176/834*100vw)] h-auto object-contain mt-[calc(76/834*100vw)]"
                                />
                                <h2 className="text-[#4F4448] font-quicksand font-bold text-[calc(18/834*100vw)] leading-[calc(21/834*100vw)] tracking-tight text-center pb-[calc(24/834*100vw)]">
                                    Choose the perfect layout for<br />your own photo strip design.
                                </h2>
                            </div>
                            <ModePreviewTablet selectedMode={selectedMode} />
                            <SelectButton
                                choices={["IG story", "Standard 3", "Standard 4"]}
                                title="Shots and Dimension"
                                rounded="rounded-[calc(40/834*100vw)]"
                                value={selectedMode}
                                onChange={setSelectedMode}
                            />
                            <div className="w-[calc(559/834*100vw)] h-[calc(57/834*100vw)] bg-white outline sm:outline-[calc(1.5/834*100vw)] outline-[#8D8D8D] rounded-[calc(8/834*100vw)] flex p-[calc(12/834*100vw)] justify-start items-center gap-[calc(8/834*100vw)] mt-[calc(12/834*100vw)]">
                                <Info
                                    strokeWidth={2}
                                    className="w-[calc(18/834*100vw)] h-auto text-[#3D568F]"
                                />
                                <h2 className="text-[#3D568F] font-quicksand font-bold text-[calc(12/834*100vw)] leading-[calc(16/834*100vw)] tracking-tight text-center">
                                    {instructionsByMode[selectedMode]}
                                </h2>
                            </div>
                            <button
                                type="button"
                                onClick={handleNext}
                                className="w-[calc(559/834*100vw)] mt-[calc(40/834*100vw)]"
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

                    {/* Desktop Create Mode Layout */}
                    <section className="hidden lg:flex w-full relative h-[calc(900/1440*var(--dw))] justify-center overflow-hidden">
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
                                    src="/ui/modes-title.png"
                                    alt="Modes Title"
                                    width={500}
                                    height={500}
                                    priority
                                    className="w-[calc(182/1440*var(--dw))] h-auto object-contain mt-[calc(84/1440*var(--dw))]"
                                />
                                <h2 className="text-[#4F4448] font-quicksand font-bold text-[calc(18/1440*var(--dw))] leading-[calc(21/1440*var(--dw))] tracking-tight text-center">
                                    Choose the perfect layout for your own photo strip design.
                                </h2>
                            </div>
                            <div className="flex gap-[calc(120/1440*var(--dw))] items-start justify-start mt-[calc(44/1440*var(--dw))]">
                                <ModePreviewDesktop selectedMode={selectedMode} />
                                <div className="flex flex-col items-center justify-center gap-[calc(28/1440*var(--dw))] mt-[calc(-36/1440*var(--dw))]">
                                    <SelectButton
                                        choices={["IG story", "Standard 3", "Standard 4"]}
                                        title="Shots and Dimension"
                                        rounded="rounded-[calc(40/1440*var(--dw))]"
                                        value={selectedMode}
                                        onChange={setSelectedMode}
                                    />
                                    <div className="w-[calc(559/1440*var(--dw))] h-[calc(57/1440*var(--dw))] bg-white outline sm:outline-[calc(1.5/1440*var(--dw))] outline-[#8D8D8D] rounded-[calc(8/1440*var(--dw))] flex p-[calc(12/1440*var(--dw))] justify-start items-center gap-[calc(8/1440*var(--dw))] -mt-[calc(12/1440*var(--dw))]">
                                        <Info
                                            strokeWidth={2}
                                            className="w-[calc(20/1440*var(--dw))] h-auto text-[#3D568F]"
                                        />
                                        <h2 className="text-[#3D568F] font-quicksand font-bold text-[calc(14/1440*var(--dw))] leading-[calc(16/1440*var(--dw))] tracking-tight text-center">
                                            {instructionsByMode[selectedMode]}
                                        </h2>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={handleNext}
                                        className="w-[calc(559/1440*var(--dw))]"
                                    >
                                        <ActionButton
                                            width="w-full"
                                            height="h-[calc(55/1440*var(--dw))]"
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
