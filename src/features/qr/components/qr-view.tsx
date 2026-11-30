"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { usePhotoboothSessionStore } from "@/stores/photobooth-session-store";
import ResponsiveNavbar from "@/components/ui/responsive-navbar";
import PageBackground from "@/components/ui/page-background";
import MobileQr from "./mobile-qr";
import TabletQr from "./tablet-qr";
import DesktopQr from "./desktop-qr";

export default function QrView() {
    const router = useRouter();
    const {
        qrDownload,
        setSkipDownloadIntro,
    } = usePhotoboothSessionStore();

    useEffect(() => {
        if (!qrDownload) {
            router.replace("/download");
        }
    }, [qrDownload, router]);

    if (!qrDownload) return null;

    const handleBackToDownload = () => {
        setSkipDownloadIntro(true);
        router.push("/download");
    };

    return (
        <div className="w-full lg:max-w-[1920px] mx-auto relative">
            {/* Desktop Page Background */}
            <div className="hidden lg:block">
                <PageBackground variant="pink" />
            </div>

            {/* Viewport-responsive Sticky Navbars */}
            <ResponsiveNavbar />

            {/* Main responsive qr container */}
            <main id="home" className="create-striped-main flex min-h-screen flex-col items-center bg-[#fbe6ee]">
                <div className="flex md:hidden w-full flex-col items-center">
                    <MobileQr qrDownload={qrDownload} onBackToDownload={handleBackToDownload} />
                </div>
                <div className="hidden md:flex lg:hidden w-full flex-col items-center">
                    <TabletQr qrDownload={qrDownload} onBackToDownload={handleBackToDownload} />
                </div>
                <div className="hidden lg:flex w-full flex-col items-center">
                    <DesktopQr qrDownload={qrDownload} onBackToDownload={handleBackToDownload} />
                </div>
            </main>
        </div>
    );
}
