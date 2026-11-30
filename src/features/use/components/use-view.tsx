"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import ResponsiveNavbar from "@/components/ui/responsive-navbar";
import PageBackground from "@/components/ui/page-background";
import { usePhotoboothSessionStore } from "@/stores/photobooth-session-store";
import { readPendingSavedStripUse } from "@/lib/saved-strip-use-flow";
import { setIntendedEditor, type IntendedEditor } from "@/lib/intended-editor";
import MobileUse from "./mobile-use";
import TabletUse from "./tablet-use";
import DesktopUse from "./desktop-use";

const UPLOAD_MODES_BACK_ROUTE_STORAGE_KEY = "snapstrip:upload-modes-back-route";
const PHOTOBOOTH_BACK_ROUTE_STORAGE_KEY = "snapstrip:photobooth-back-route";

export default function UseView() {
    const router = useRouter();
    const {
        clearCapturedPhotos,
        setFinalStripConfig,
        setRetakePhotoIndex,
        setSelectedFilter,
        setSessionSettings,
    } = usePhotoboothSessionStore();

    useEffect(() => {
        window.scrollTo(0, 0);
        clearCapturedPhotos();
        setRetakePhotoIndex(null);
    }, [clearCapturedPhotos, setRetakePhotoIndex]);

    const startSavedStripUseFlow = (photoSource: "photobooth" | "upload") => {
        const pendingSavedStripUse = readPendingSavedStripUse();

        if (!pendingSavedStripUse) return false;

        clearCapturedPhotos();
        setRetakePhotoIndex(null);
        setSessionSettings({
            timer: 3,
            numberOfShots: pendingSavedStripUse.numberOfShots,
            selectedMode: pendingSavedStripUse.selectedMode,
            videoEnabled: false,
        });

        const savedConfig = pendingSavedStripUse.finalStripConfig;
        const editorMode = savedConfig?.editorMode;
        const targetEditor: IntendedEditor = editorMode === "minimalist"
            || editorMode === "premade"
            || editorMode === "collab"
            ? editorMode
            : "uploaded";

        if (savedConfig) {
            setFinalStripConfig(savedConfig);
            if (typeof savedConfig.selectedFilter === "string") {
                setSelectedFilter(savedConfig.selectedFilter);
            }
        }

        setIntendedEditor(targetEditor);

        if (photoSource === "photobooth") {
            window.sessionStorage.setItem(PHOTOBOOTH_BACK_ROUTE_STORAGE_KEY, "/use");
            router.push("/photobooth");
            return true;
        }

        router.push("/upload");
        return true;
    };

    const handleTakePhoto = () => {
        if (startSavedStripUseFlow("photobooth")) return;

        router.push("/modes");
    };

    const handleUploadImages = () => {
        if (startSavedStripUseFlow("upload")) return;

        window.sessionStorage.setItem(UPLOAD_MODES_BACK_ROUTE_STORAGE_KEY, "/use");
        router.push("/upload-modes");
    };

    return (
        <div className="w-full lg:max-w-[1920px] mx-auto relative">
            {/* Desktop Page Background */}
            <div className="hidden lg:block">
                <PageBackground variant="blue" />
            </div>

            {/* Viewport-responsive Sticky Navbars */}
            <ResponsiveNavbar />

            {/* Main responsive use container */}
            <main id="home" className="blue-striped-main flex min-h-screen flex-col items-center bg-[#e7ebff]">
                <div className="block md:hidden w-full">
                    <MobileUse onTakePhoto={handleTakePhoto} onUploadImages={handleUploadImages} />
                </div>
                <div className="hidden md:block lg:hidden w-full">
                    <TabletUse onTakePhoto={handleTakePhoto} onUploadImages={handleUploadImages} />
                </div>
                <div className="hidden lg:block w-full">
                    <DesktopUse onTakePhoto={handleTakePhoto} onUploadImages={handleUploadImages} />
                </div>
            </main>
        </div>
    );
}
