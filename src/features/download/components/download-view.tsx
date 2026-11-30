"use client";

import ResponsiveNavbar from "@/components/ui/responsive-navbar";
import PageBackground from "@/components/ui/page-background";
import { usePhysicalPrintAccess } from "@/hooks/use-physical-print-access";
import MobileDownload from "./mobile-download";
import TabletDownload from "./tablet-download";
import DesktopDownload from "./desktop-download";

interface DownloadViewProps {
    canUsePhysicalPrint?: boolean;
}

export default function DownloadView({ canUsePhysicalPrint: canUsePhysicalPrintProp }: DownloadViewProps = {}) {
    const hasPhysicalPrintAccess = usePhysicalPrintAccess();
    const canUsePhysicalPrint = canUsePhysicalPrintProp ?? hasPhysicalPrintAccess;

    return (
        <div className="w-full lg:max-w-[1920px] mx-auto relative">
            {/* Desktop Page Background */}
            <div className="hidden lg:block">
                <PageBackground variant="pink" />
            </div>

            {/* Viewport-responsive Sticky Navbars */}
            <ResponsiveNavbar />

            {/* Main responsive download container */}
            <main id="home" className="create-striped-main flex min-h-screen flex-col items-center bg-[#fbe6ee]">
                <div className="block md:hidden w-full">
                    <MobileDownload canUsePhysicalPrint={canUsePhysicalPrint} />
                </div>
                <div className="hidden md:block lg:hidden w-full">
                    <TabletDownload canUsePhysicalPrint={canUsePhysicalPrint} />
                </div>
                <div className="hidden lg:block w-full">
                    <DesktopDownload canUsePhysicalPrint={canUsePhysicalPrint} />
                </div>
            </main>
        </div>
    );
}
