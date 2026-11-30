"use client";

import { useCallback, useState } from "react";
import ResponsiveNavbar from "@/components/ui/responsive-navbar";
import PageBackground from "@/components/ui/page-background";
import Footer from "@/components/ui/footer";
import DesktopFooter from "@/components/ui/footer-desktop";
import DonateModal from "@/components/ui/donate";
import MobileTeam from "./mobile-team";
import TabletTeam from "./tablet-team";
import DesktopTeam from "./desktop-team";

export default function TeamView() {
    const [isDonateModalOpen, setIsDonateModalOpen] = useState(false);
    const closeDonateModal = useCallback(() => {
        setIsDonateModalOpen(false);
    }, []);

    return (
        <div className="w-full lg:max-w-[1920px] mx-auto relative">
            {/* Desktop Page Background */}
            <div className="hidden lg:block">
                <PageBackground variant="blue" />
            </div>

            {/* Viewport-responsive Sticky Navbars */}
            <ResponsiveNavbar />

            {/* Main responsive team container */}
            <main
                id="home"
                className="blue-striped-main flex min-h-screen flex-col items-center bg-[#e7ebff] overflow-x-hidden"
            >
                <div className="block md:hidden w-full">
                    <MobileTeam
                        onOpenDonateModal={() => setIsDonateModalOpen(true)}
                        isDonateModalOpen={isDonateModalOpen}
                    />
                </div>
                <div className="hidden md:block lg:hidden w-full">
                    <TabletTeam
                        onOpenDonateModal={() => setIsDonateModalOpen(true)}
                        isDonateModalOpen={isDonateModalOpen}
                    />
                </div>
                <div className="hidden lg:block w-full">
                    <DesktopTeam
                        onOpenDonateModal={() => setIsDonateModalOpen(true)}
                        isDonateModalOpen={isDonateModalOpen}
                    />
                </div>

                {/* Viewport-responsive Footers */}
                <Footer className="lg:hidden z-0" />
                <DesktopFooter className="hidden lg:block z-0" />
            </main>

            {/* Single DonateModal instance */}
            {isDonateModalOpen && (
                <DonateModal onClose={closeDonateModal} />
            )}
        </div>
    );
}
