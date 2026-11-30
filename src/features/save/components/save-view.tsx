"use client";

import ResponsiveNavbar from "@/components/ui/responsive-navbar";
import PageBackground from "@/components/ui/page-background";
import CustomStripUploadRouteGuard from "@/components/ui/custom-strip-upload-route-guard";
import MobileSave from "./mobile-save";
import TabletSave from "./tablet-save";
import DesktopSave from "./desktop-save";

export default function SaveView() {
    return (
        <CustomStripUploadRouteGuard>
            <div className="w-full lg:max-w-[1920px] mx-auto relative">
                {/* Desktop Page Background */}
                <div className="hidden lg:block">
                    <PageBackground variant="pink" />
                </div>

                {/* Viewport-responsive Sticky Navbars */}
                <ResponsiveNavbar />

                {/* Main responsive save container */}
                <main id="home" className="create-striped-main flex min-h-screen flex-col items-center bg-[#fbe6ee]">
                    <div className="block md:hidden w-full">
                        <MobileSave />
                    </div>
                    <div className="hidden md:block lg:hidden w-full">
                        <TabletSave />
                    </div>
                    <div className="hidden lg:block w-full">
                        <DesktopSave />
                    </div>
                </main>
            </div>
        </CustomStripUploadRouteGuard>
    );
}
