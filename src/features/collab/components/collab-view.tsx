"use client";

import ResponsiveNavbar from "@/components/ui/responsive-navbar";
import PageBackground from "@/components/ui/page-background";
import { useCollabEditor } from "../hooks/use-collab-editor";
import MobileCollab from "./mobile-collab";
import TabletCollab from "./tablet-collab";
import DesktopCollab from "./desktop-collab";

export default function CollabView() {
    const editor = useCollabEditor();

    return (
        <div className="w-full lg:max-w-[1920px] mx-auto relative">
            {/* Desktop Page Background */}
            <div className="hidden lg:block">
                <PageBackground variant="pink" />
            </div>

            {/* Viewport-responsive Sticky Navbars */}
            <ResponsiveNavbar />

            {/* Main responsive collab container */}
            <main id="home" className="create-striped-main flex min-h-screen flex-col items-center bg-[#fbe6ee]">
                <div className="block md:hidden w-full">
                    <MobileCollab editor={editor} />
                </div>
                <div className="hidden md:block lg:hidden w-full">
                    <TabletCollab editor={editor} />
                </div>
                <div className="hidden lg:block w-full">
                    <DesktopCollab editor={editor} />
                </div>
            </main>
        </div>
    );
}
