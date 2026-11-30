"use client";

import Hero from "./hero";
import About from "./about";
import CreateYourWay from "./create-your-way";
import Upload from "./upload";
import Download from "./download";
import Gallery from "./gallery";
import FAQ from "./faq";
import Contacts from "./contacts";
import ResponsiveNavbar from "@/components/ui/responsive-navbar";
import Footer from "@/components/ui/footer";
import DesktopFooter from "@/components/ui/footer-desktop";
import PageBackground from "@/components/ui/page-background";
import ScrollReset from "@/components/ui/scroll-reset";
import SessionReset from "@/components/ui/session-reset";

export default function LandingView() {
    return (
        <div className="w-full lg:max-w-[1920px] mx-auto relative">

            <ScrollReset />
            <SessionReset />

            {/* Desktop Page Background */}
            <div className="hidden lg:block">
                <PageBackground variant="blue" />
            </div>

            {/* Viewport-responsive Sticky Navbars */}
            <ResponsiveNavbar />

            {/* Main responsive landing content */}
            <main
                id="home"
                className="landing-striped-main flex min-h-screen flex-col items-center bg-[#e7ebff]"
            >
                <Hero />
                <About />
                <CreateYourWay />
                <Upload />
                <Download />
                <Gallery />
                <FAQ />
                <Contacts />

                {/* Viewport-responsive Footers */}
                <Footer className="lg:hidden z-0" />
                <DesktopFooter className="hidden lg:block z-0" />
            </main>
        </div>
    );
}
