"use client";

import Image from "next/image";
import { useEffect } from "react";
import ActionButton from "@/components/ui/action-button";
import Link from "next/link";
import { usePhotoboothSessionStore } from "@/stores/photobooth-session-store";
import { savePendingSavedStripUse } from "@/lib/saved-strip-use-flow";
import { setIntendedEditor, type IntendedEditor } from "@/lib/intended-editor";

function resolveTargetEditor(editorMode: string | undefined): IntendedEditor {
    if (editorMode === "minimalist" || editorMode === "premade" || editorMode === "collab") {
        return editorMode;
    }

    return "uploaded";
}
import ResponsiveNavbar from "@/components/ui/responsive-navbar";
import PageBackground from "@/components/ui/page-background";
import CustomStripUploadRouteGuard from "@/components/ui/custom-strip-upload-route-guard";

// =============================================================
// MOBILE SUBVIEW
// =============================================================
function MobileFinal() {
    const {
        finalStripConfig,
        selectedMode: stripSelectedMode,
    } = usePhotoboothSessionStore();

    useEffect(() => {
        window.scrollTo(0, 0);
    }, []);

    const handleUseStrip = () => {
        const lastSavedStripId = window.sessionStorage.getItem("LAST_SAVED_STRIP_ID") || "current-final-strip";
        const lastSavedStripName = window.sessionStorage.getItem("LAST_SAVED_STRIP_NAME") || "Current Strip";

        savePendingSavedStripUse(
            {
                id: lastSavedStripId,
                name: lastSavedStripName,
                selectedMode: stripSelectedMode,
                finalStripConfig,
            },
            lastSavedStripName,
        );
        setIntendedEditor(resolveTargetEditor(finalStripConfig.editorMode));
    };

    return (
        <section className="w-full flex relative h-auto pb-[calc(60/412*100vw)] justify-center overflow-hidden">
            <div className="flex flex-col justify-start items-center mt-[calc(76/412*100vw)] gap-[calc(12/412*100vw)]">
                <Image
                    src="/ui/perfect.webp"
                    alt="Final Title"
                    width={500}
                    height={500}
                    priority
                    className="w-[calc(186/412*100vw)] h-auto object-contain"
                />
                <h2 className="text-[#4F4448] font-quicksand font-bold text-[calc(15/412*100vw)] leading-[calc(16/412*100vw)] tracking-tight text-center mt-[calc(-12/412*100vw)]">
                    Ready to bring this strip to life?
                </h2>
                <Image
                    src="/ui/final-snappy.webp"
                    alt="Snappy Mascot"
                    width={335}
                    height={415}
                    priority
                    className="w-[calc(334/412*100vw)] h-auto object-contain mt-[calc(28/412*100vw)]"
                />
                <Link
                    href="/use"
                    onClick={handleUseStrip}>
                    <button
                        type="button"
                        className="mt-[calc(32/412*100vw)] z-2 w-[calc(360/412*100vw)]"
                    >
                        <ActionButton
                            width="w-full"
                            height="h-[calc(40/412*100vw)]"
                            color="bg-[#3D568F]"
                            shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_rgba(61,86,143,1),inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)]"
                        >
                            <h3 className="text-[calc(18/412*100vw)] font-normal font-happy text-white [-webkit-text-stroke:calc(1/412*100vw)_#4F4448] leading-8">
                                Use Strip
                            </h3>
                        </ActionButton>
                    </button>
                </Link>
                <Link
                    href="/collection">
                    <button
                        type="button"
                        className="z-2 w-[calc(360/412*100vw)]"
                    >
                        <ActionButton
                            width="w-full"
                            height="h-[calc(40/412*100vw)]"
                            color="bg-[#3D568F]"
                            shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_rgba(61,86,143,1),inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)]"
                        >
                            <h3 className="text-[calc(18/412*100vw)] font-normal font-happy text-white [-webkit-text-stroke:calc(1/412*100vw)_#4F4448] leading-8">
                                View Collection
                            </h3>
                        </ActionButton>
                    </button>
                </Link>
                <Link
                    href="/">
                    <button
                        type="button"
                        className="z-2 w-[calc(360/412*100vw)]"
                    >
                        <ActionButton
                            width="w-full"
                            height="h-[calc(40/412*100vw)]"
                            color="bg-[#3D568F]"
                            shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_rgba(61,86,143,1),inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)]"
                        >
                            <h3 className="text-[calc(18/412*100vw)] font-normal font-happy text-white [-webkit-text-stroke:calc(1/412*100vw)_#4F4448] leading-8">
                                Back to Home
                            </h3>
                        </ActionButton>
                    </button>
                </Link>
            </div>
        </section>
    );
}

// =============================================================
// TABLET SUBVIEW
// =============================================================
function TabletFinal() {
    const {
        finalStripConfig,
        selectedMode: stripSelectedMode,
    } = usePhotoboothSessionStore();

    useEffect(() => {
        window.scrollTo(0, 0);
    }, []);

    const handleUseStrip = () => {
        const lastSavedStripId = window.sessionStorage.getItem("LAST_SAVED_STRIP_ID") || "current-final-strip";
        const lastSavedStripName = window.sessionStorage.getItem("LAST_SAVED_STRIP_NAME") || "Current Strip";

        savePendingSavedStripUse(
            {
                id: lastSavedStripId,
                name: lastSavedStripName,
                selectedMode: stripSelectedMode,
                finalStripConfig,
            },
            lastSavedStripName,
        );
        setIntendedEditor(resolveTargetEditor(finalStripConfig.editorMode));
    };

    return (
        <section className="w-full flex relative h-auto pb-[calc(60/834*100vw)] justify-center overflow-hidden">
            <div className="flex flex-col justify-start items-center mt-[calc(76/834*100vw)] gap-[calc(12/834*100vw)]">
                <Image
                    src="/ui/perfect.webp"
                    alt="Perfect"
                    width={500}
                    height={500}
                    priority
                    className="w-[calc(237/834*100vw)] h-auto object-contain"
                />
                <h2 className="text-[#4F4448] font-quicksand font-bold text-[calc(18/834*100vw)] leading-[calc(21/834*100vw)] tracking-tight text-center mt-[calc(-12/834*100vw)]">
                    Ready to bring this strip to life?
                </h2>
                <Image
                    src="/ui/final-snappy.webp"
                    alt="Snappy Mascot"
                    width={335}
                    height={415}
                    priority
                    className="w-[calc(450/834*100vw)] h-auto object-contain mt-[calc(24/834*100vw)]"
                />
                <Link
                    href="/use"
                    onClick={handleUseStrip}>
                    <button
                        type="button"
                        className="mt-[calc(32/834*100vw)] z-2 w-[calc(559/834*100vw)]"
                    >
                        <ActionButton
                            width="w-full"
                            height="h-[calc(56/834*100vw)]"
                            color="bg-[#3D568F]"
                            shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                        >
                            <h3 className="text-[calc(18/834*100vw)] font-normal font-happy text-white [-webkit-text-stroke:calc(1/834*100vw)_#4F4448] leading-8">
                                Use Strip
                            </h3>
                        </ActionButton>
                    </button>
                </Link>
                <Link
                    href="/collection">
                    <button
                        type="button"
                        className="z-2 w-[calc(559/834*100vw)]"
                    >
                        <ActionButton
                            width="w-full"
                            height="h-[calc(56/834*100vw)]"
                            color="bg-[#3D568F]"
                            shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                        >
                            <h3 className="text-[calc(18/834*100vw)] font-normal font-happy text-white [-webkit-text-stroke:calc(1/834*100vw)_#4F4448] leading-8">
                                View Collection
                            </h3>
                        </ActionButton>
                    </button>
                </Link>
                <Link
                    href="/">
                    <button
                        type="button"
                        className="z-2 w-[calc(559/834*100vw)]"
                    >
                        <ActionButton
                            width="w-full"
                            height="h-[calc(56/834*100vw)]"
                            color="bg-[#3D568F]"
                            shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                        >
                            <h3 className="text-[calc(18/834*100vw)] font-normal font-happy text-white [-webkit-text-stroke:calc(1/834*100vw)_#4F4448] leading-8">
                                Back to Home
                            </h3>
                        </ActionButton>
                    </button>
                </Link>
            </div>
        </section>
    );
}

// =============================================================
// DESKTOP SUBVIEW
// =============================================================
function DesktopFinal() {
    const {
        finalStripConfig,
        selectedMode: stripSelectedMode,
    } = usePhotoboothSessionStore();

    useEffect(() => {
        window.scrollTo(0, 0);
    }, []);

    const handleUseStrip = () => {
        const lastSavedStripId = window.sessionStorage.getItem("LAST_SAVED_STRIP_ID") || "current-final-strip";
        const lastSavedStripName = window.sessionStorage.getItem("LAST_SAVED_STRIP_NAME") || "Current Strip";

        savePendingSavedStripUse(
            {
                id: lastSavedStripId,
                name: lastSavedStripName,
                selectedMode: stripSelectedMode,
                finalStripConfig,
            },
            lastSavedStripName,
        );
        setIntendedEditor(resolveTargetEditor(finalStripConfig.editorMode));
    };

    return (
        <section className="w-full flex relative h-auto pb-[calc(100/1440*var(--dw))] justify-center overflow-hidden">
            <div className="flex flex-col justify-start items-center mt-[calc(44/1440*var(--dw))] gap-[calc(0/1440*var(--dw))]">
                <Image
                    src="/ui/perfect.webp"
                    alt="Perfect"
                    width={500}
                    height={500}
                    priority
                    className="w-[calc(288/1440*var(--dw))] h-auto object-contain mt-[calc(40/1440*var(--dw))]"
                />
                <h2 className="text-[#4F4448] font-quicksand font-bold text-[calc(24/1440*var(--dw))] leading-[calc(21/1440*var(--dw))] tracking-tight text-center">
                    Ready to bring this strip to life?
                </h2>
                <Image
                    src="/ui/final-snappy.webp"
                    alt="Snappy Mascot"
                    width={335}
                    height={415}
                    priority
                    className="w-[calc(342/1440*var(--dw))] h-auto object-contain mt-[calc(48/1440*var(--dw))]"
                />
                <Link
                    href="/use"
                    onClick={handleUseStrip}>
                    <button
                        type="button"
                        className="mt-[calc(48/1440*var(--dw))] z-2 w-[calc(932/1440*var(--dw))]"
                    >
                        <ActionButton
                            width="w-full"
                            height="h-[calc(55/1440*var(--dw))]"
                            color="bg-[#3D568F]"
                            shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                        >
                            <h3 className="text-[calc(24/1440*var(--dw))] font-normal font-happy text-white [-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448] leading-8">
                                Use Strip
                            </h3>
                        </ActionButton>
                    </button>
                </Link>
                <Link
                    href="/collection">
                    <button
                        type="button"
                        className="z-2 w-[calc(932/1440*var(--dw))] mt-[calc(12/1440*var(--dw))]"
                    >
                        <ActionButton
                            width="w-full"
                            height="h-[calc(55/1440*var(--dw))]"
                            color="bg-[#3D568F]"
                            shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                        >
                            <h3 className="text-[calc(24/1440*var(--dw))] font-normal font-happy text-white [-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448] leading-8">
                                View Collection
                            </h3>
                        </ActionButton>
                    </button>
                </Link>
                <Link
                    href="/">
                    <button
                        type="button"
                        className="z-2 w-[calc(932/1440*var(--dw))] mt-[calc(12/1440*var(--dw))]"
                    >
                        <ActionButton
                            width="w-full"
                            height="h-[calc(55/1440*var(--dw))]"
                            color="bg-[#3D568F]"
                            shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                        >
                            <h3 className="text-[calc(24/1440*var(--dw))] font-normal font-happy text-white [-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448] leading-8">
                                Back to Home
                            </h3>
                        </ActionButton>
                    </button>
                </Link>
            </div>
        </section>
    );
}

// =============================================================
// MAIN CONSOLIDATED EXPORT
// =============================================================
export default function FinalView() {
    return (
        <CustomStripUploadRouteGuard>
            <div className="w-full lg:max-w-[1920px] mx-auto relative">
                {/* Desktop Page Background */}
                <div className="hidden lg:block">
                    <PageBackground variant="blue" />
                </div>

                {/* Viewport-responsive Sticky Navbars */}
                <ResponsiveNavbar />

                {/* Main responsive final container */}
                <main id="home" className="blue-striped-main flex min-h-screen flex-col items-center bg-[#e7ebff]">
                    <div className="block md:hidden w-full">
                        <MobileFinal />
                    </div>
                    <div className="hidden md:block lg:hidden w-full">
                        <TabletFinal />
                    </div>
                    <div className="hidden lg:block w-full">
                        <DesktopFinal />
                    </div>
                </main>
            </div>
        </CustomStripUploadRouteGuard>
    );
}
