"use client";

import Image from "next/image";
import Retake from "@/components/ui/retake";
import { usePhotoboothSessionStore } from "@/stores/photobooth-session-store";
import ActionButton from "@/components/ui/action-button";
import { useRouter } from "next/navigation";
import { getIntendedEditorRoute } from "@/lib/intended-editor";
import { useEffect } from "react";
import ResponsiveNavbar from "@/components/ui/responsive-navbar";
import PageBackground from "@/components/ui/page-background";

const PHOTOBOOTH_BACK_ROUTE_STORAGE_KEY = "snapstrip:photobooth-back-route";

// =============================================================
// MOBILE SUBVIEW
// =============================================================
function MobileRetake() {
    const router = useRouter();

    const {
        originalPhotos,
        selectedMode,
        setRetakePhotoIndex,
    } = usePhotoboothSessionStore();
    const frameAspectRatio = selectedMode === "IG story" ? 16 / 9 : 14 / 9;

    useEffect(() => {
        window.scrollTo(0, 0);
    });

    return (
        <section className="w-full flex relative h-auto pb-[calc(80/412*100vw)] justify-center overflow-hidden">
            <div className="flex flex-col justify-start items-center gap-[calc(40/412*100vw)]">
                <div className="flex flex-col justify-center items-center -mt-[calc(16/412*100vw)] gap-[calc(12/412*100vw)]">
                    <Image
                        src="/ui/retake-title.webp"
                        alt="Retake Title"
                        width={462}
                        height={99}
                        priority
                        className="w-[calc(156/412*100vw)] h-auto object-contain mt-[calc(76/412*100vw)]"
                    />
                    <h2 className="text-[#4F4448] font-quicksand font-bold text-[calc(14/412*100vw)] leading-[calc(16/412*100vw)] text-center">
                        Not feeling it? Snap another.
                    </h2>
                </div>
                <div className="flex flex-col gap-[calc(12/412*100vw)] mt-[calc(-8/412*100vw)]">
                    {originalPhotos.map((photoUrl, index) => (
                        <Retake
                            key={`${photoUrl}-${index}`}
                            photoUrl={photoUrl}
                            aspectRatio={frameAspectRatio}
                            onRetake={() => {
                                setRetakePhotoIndex(index);
                                window.sessionStorage.setItem(PHOTOBOOTH_BACK_ROUTE_STORAGE_KEY, "/retake");
                                router.push("/photobooth");
                            }}
                        />
                    ))}
                </div>
                <div className="flex flex-col justify-center items-center w-full gap-[calc(20/412*100vw)] sm:gap-[calc(30/412*100vw)]">
                    <button
                        type="button"
                        onClick={() => router.push(getIntendedEditorRoute())}
                    >
                        <ActionButton
                            width="w-[calc(350/412*100vw)]"
                            height="h-[calc(40/412*100vw)]"
                            color="bg-[#3D568F]"
                            shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_rgba(61,86,143,1),inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)]"
                        >
                            <h3 className="font-happy text-white text-[calc(18/412*100vw)] font-normal leading-8 [-webkit-text-stroke:calc(1/412*100vw)_#4F4448]">
                                Next
                            </h3>
                        </ActionButton>
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setRetakePhotoIndex(null);
                            window.sessionStorage.setItem(PHOTOBOOTH_BACK_ROUTE_STORAGE_KEY, "/retake");
                            router.push("/photobooth");
                        }}
                    >
                        <ActionButton
                            width="w-[calc(350/412*100vw)]"
                            height="h-[calc(40/412*100vw)]"
                            color="bg-[#FABAC8]"
                            className="-mt-[calc(20/412*100vw)]"
                            shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_rgba(61,86,143,1),inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)]"
                        >
                            <h3 className="font-happy text-white text-[calc(18/412*100vw)] font-normal leading-8 [-webkit-text-stroke:calc(1/412*100vw)_#4F4448]">
                                Retake All
                            </h3>
                        </ActionButton>
                    </button>
                </div>
            </div>
        </section>
    );
}

// =============================================================
// TABLET SUBVIEW
// =============================================================
function TabletRetake() {
    const router = useRouter();

    const {
        originalPhotos,
        selectedMode,
        setRetakePhotoIndex,
    } = usePhotoboothSessionStore();
    const frameAspectRatio = selectedMode === "IG story" ? 16 / 9 : 14 / 9;

    useEffect(() => {
        window.scrollTo(0, 0);
    });

    return (
        <section className="w-full flex relative h-auto pb-[calc(80/834*100vw)] justify-center overflow-hidden">
            <div className="flex flex-col justify-start items-center gap-[calc(40/834*100vw)]">
                <div className="flex flex-col justify-center items-center -mt-[calc(16/834*100vw)] gap-[calc(12/834*100vw)]">
                    <Image
                        src="/ui/retake-title.webp"
                        alt="Retake Title"
                        width={462}
                        height={99}
                        priority
                        className="w-[calc(176/834*100vw)] h-auto object-contain mt-[calc(76/834*100vw)]"
                    />
                    <h2 className="text-[#4F4448] font-quicksand font-bold text-[calc(18/834*100vw)] leading-[calc(16/834*100vw)] text-center">
                        Not feeling it? Snap another.
                    </h2>
                </div>
                <div className="flex flex-col gap-[calc(12/834*100vw)] mt-[calc(-8/834*100vw)]">
                    {originalPhotos.map((photoUrl, index) => (
                        <Retake
                            key={`${photoUrl}-${index}`}
                            photoUrl={photoUrl}
                            aspectRatio={frameAspectRatio}
                            onRetake={() => {
                                setRetakePhotoIndex(index);
                                window.sessionStorage.setItem(PHOTOBOOTH_BACK_ROUTE_STORAGE_KEY, "/retake");
                                router.push("/photobooth");
                            }}
                        />
                    ))}
                </div>
                <div className="flex flex-col justify-center items-center w-full gap-[calc(20/834*100vw)]">
                    <button
                        type="button"
                        onClick={() => router.push(getIntendedEditorRoute())}
                    >
                        <ActionButton
                            width="w-[calc(565/834*100vw)]"
                            height="h-[calc(53/834*100vw)]"
                            color="bg-[#3D568F]"
                            shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                        >
                            <h3 className="font-happy text-white text-[calc(24/834*100vw)] font-normal leading-8 [-webkit-text-stroke:calc(1/834*100vw)_#4F4448]">
                                Next
                            </h3>
                        </ActionButton>
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setRetakePhotoIndex(null);
                            window.sessionStorage.setItem(PHOTOBOOTH_BACK_ROUTE_STORAGE_KEY, "/retake");
                            router.push("/photobooth");
                        }}
                    >
                        <ActionButton
                            width="w-[calc(565/834*100vw)]"
                            height="h-[calc(53/834*100vw)]"
                            color="bg-[#FABAC8]"
                            className="-mt-[calc(8/834*100vw)]"
                            shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                        >
                            <h3 className="font-happy text-white text-[calc(24/834*100vw)] font-normal leading-8 [-webkit-text-stroke:calc(1/834*100vw)_#4F4448]">
                                Retake All
                            </h3>
                        </ActionButton>
                    </button>
                </div>
            </div>
        </section>
    );
}

// =============================================================
// DESKTOP SUBVIEW
// =============================================================
function DesktopRetake() {
    const router = useRouter();

    const {
        originalPhotos,
        selectedMode,
        setRetakePhotoIndex,
    } = usePhotoboothSessionStore();
    const frameAspectRatio = selectedMode === "IG story" ? 16 / 9 : 14 / 9;

    useEffect(() => {
        window.scrollTo(0, 0);
    });

    return (
        <section className="w-full flex relative h-auto pb-[calc(80/1440*var(--dw))] justify-center overflow-hidden">
            <div className="flex flex-col justify-start items-center gap-[calc(40/1440*var(--dw))]">
                <div className="flex flex-col justify-center items-center -mt-[calc(16/1440*var(--dw))] gap-[calc(12/1440*var(--dw))]">
                    <Image
                        src="/ui/retake-title.webp"
                        alt="Retake Title"
                        width={462}
                        height={99}
                        priority
                        className="w-[calc(182/1440*var(--dw))] h-auto object-contain mt-[calc(84/1440*var(--dw))]"
                    />
                    <h2 className="text-[#4F4448] font-quicksand font-bold text-[calc(20/1440*var(--dw))] leading-[calc(21/1440*var(--dw))] tracking-tight text-center">
                        Not feeling it? Snap another.
                    </h2>
                </div>
                <div className="flex flex-col gap-[calc(12/1440*var(--dw))] mt-[calc(-8/1440*var(--dw))]">
                    {originalPhotos.map((photoUrl, index) => (
                        <Retake
                            key={`${photoUrl}-${index}`}
                            photoUrl={photoUrl}
                            aspectRatio={frameAspectRatio}
                            onRetake={() => {
                                setRetakePhotoIndex(index);
                                window.sessionStorage.setItem(PHOTOBOOTH_BACK_ROUTE_STORAGE_KEY, "/retake");
                                router.push("/photobooth");
                            }}
                        />
                    ))}
                </div>
                <div className="flex flex-col justify-center items-center w-full gap-[calc(20/1440*var(--dw))]">
                    <button
                        type="button"
                        onClick={() => router.push(getIntendedEditorRoute())}
                    >
                        <ActionButton
                            width="w-[calc(727/1440*var(--dw))]"
                            height="h-[calc(53/1440*var(--dw))]"
                            color="bg-[#3D568F]"
                            shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                        >
                            <h3 className="font-happy text-white text-[calc(24/1440*var(--dw))] font-normal leading-8 [-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448]">
                                Next
                            </h3>
                        </ActionButton>
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setRetakePhotoIndex(null);
                            window.sessionStorage.setItem(PHOTOBOOTH_BACK_ROUTE_STORAGE_KEY, "/retake");
                            router.push("/photobooth");
                        }}
                    >
                        <ActionButton
                            width="w-[calc(727/1440*var(--dw))]"
                            height="h-[calc(53/1440*var(--dw))]"
                            color="bg-[#FABAC8]"
                            className="-mt-[calc(8/1440*var(--dw))]"
                            shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                        >
                            <h3 className="font-happy text-white text-[calc(24/1440*var(--dw))] font-normal leading-8 [-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448]">
                                Retake All
                            </h3>
                        </ActionButton>
                    </button>
                </div>
            </div>
        </section>
    );
}

// =============================================================
// MAIN CONSOLIDATED EXPORT
// =============================================================
export default function RetakeView() {
    return (
        <div className="w-full lg:max-w-[1920px] mx-auto relative">
            {/* Desktop Page Background */}
            <div className="hidden lg:block">
                <PageBackground variant="blue" />
            </div>

            {/* Viewport-responsive Sticky Navbars */}
            <ResponsiveNavbar />

            {/* Main responsive retake container */}
            <main id="home" className="blue-striped-main flex min-h-screen flex-col items-center bg-[#e7ebff]">
                <div className="block md:hidden w-full">
                    <MobileRetake />
                </div>
                <div className="hidden md:block lg:hidden w-full">
                    <TabletRetake />
                </div>
                <div className="hidden lg:block w-full">
                    <DesktopRetake />
                </div>
            </main>
        </div>
    );
}
