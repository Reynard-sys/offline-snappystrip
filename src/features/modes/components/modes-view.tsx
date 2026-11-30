"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import ResponsiveNavbar from "@/components/ui/responsive-navbar";
import PageBackground from "@/components/ui/page-background";
import { usePhotoboothSessionStore } from "@/stores/photobooth-session-store";
import MobileModes from "./mobile-modes";
import TabletModes from "./tablet-modes";
import DesktopModes from "./desktop-modes";

const PHOTOBOOTH_BACK_ROUTE_STORAGE_KEY = "snapstrip:photobooth-back-route";

const shotsByMode: Record<string, number> = {
    "IG story": 3,
    "Standard 3": 3,
    "Standard 4": 4,
};

export default function ModesView() {
    const [selectedTime, setSelectedTime] = useState("3s");
    const [selectedMode, setSelectedMode] = useState("IG story");
    const [isOn, setIsOn] = useState(false);

    const router = useRouter();
    const {
        clearCapturedPhotos,
        setRetakePhotoIndex,
        setSessionSettings,
    } = usePhotoboothSessionStore();

    useEffect(() => {
        window.scrollTo(0, 0);
        clearCapturedPhotos();
        setRetakePhotoIndex(null);
    }, [clearCapturedPhotos, setRetakePhotoIndex]);

    const handleNext = () => {
        setSessionSettings({
            timer: Number(selectedTime.replace("s", "")),
            numberOfShots: shotsByMode[selectedMode],
            selectedMode,
            videoEnabled: isOn,
        });

        window.sessionStorage.setItem(PHOTOBOOTH_BACK_ROUTE_STORAGE_KEY, "/modes");
        router.push("/photobooth");
    };

    const viewProps = {
        selectedTime,
        setSelectedTime,
        selectedMode,
        setSelectedMode,
        isOn,
        setIsOn,
        onNext: handleNext,
    };

    return (
        <div className="w-full lg:max-w-[1920px] mx-auto relative">
            {/* Desktop Page Background */}
            <div className="hidden lg:block">
                <PageBackground variant="blue" />
            </div>

            {/* Viewport-responsive Sticky Navbars */}
            <ResponsiveNavbar />

            {/* Main responsive modes container */}
            <main id="home" className="blue-striped-main flex min-h-screen flex-col items-center bg-[#e7ebff]">
                <div className="block md:hidden w-full">
                    <MobileModes {...viewProps} />
                </div>
                <div className="hidden md:block lg:hidden w-full">
                    <TabletModes {...viewProps} />
                </div>
                <div className="hidden lg:block w-full">
                    <DesktopModes {...viewProps} />
                </div>
            </main>
        </div>
    );
}
