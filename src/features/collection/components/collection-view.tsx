"use client";

import ResponsiveNavbar from "@/components/ui/responsive-navbar";
import PageBackground from "@/components/ui/page-background";
import NotLoggedInModal from "@/components/ui/not-logged-in-modal";
import {
    setCollectionImportPending,
    useCollection,
} from "../hooks/use-collection";
import MobileCollection from "./mobile-collection";
import TabletCollection from "./tablet-collection";
import DesktopCollection from "./desktop-collection";

export default function CollectionView() {
    const {
        collectionRefreshKey,
        handleCollectionChange,
        handleDiscardGuestStrips,
        importMessage,
        importStatus,
        isLoggedIn,
        isNotLoggedInModalOpen,
        pendingGuestStripCount,
        setIsNotLoggedInModalOpen,
    } = useCollection();

    const sharedProps = {
        collectionRefreshKey,
        handleCollectionChange,
        handleDiscardGuestStrips,
        importMessage,
        importStatus,
        isLoggedIn,
        pendingGuestStripCount,
        onOpenNotLoggedInModal: () => setIsNotLoggedInModalOpen(true),
    };

    return (
        <div className="w-full lg:max-w-[1920px] mx-auto relative">
            {/* Desktop Page Background */}
            <div className="hidden lg:block">
                <PageBackground variant="blue" />
            </div>

            {/* Viewport-responsive Sticky Navbars */}
            <ResponsiveNavbar />

            {/* Main responsive collection container */}
            <main id="home" className="blue-striped-main flex min-h-screen flex-col items-center bg-[#e7ebff]">
                <div className="block md:hidden w-full">
                    <MobileCollection {...sharedProps} />
                </div>
                <div className="hidden md:block lg:hidden w-full">
                    <TabletCollection {...sharedProps} />
                </div>
                <div className="hidden lg:block w-full">
                    <DesktopCollection {...sharedProps} />
                </div>
            </main>

            {/* Single login modal instance */}
            {isNotLoggedInModalOpen && !isLoggedIn && (
                <NotLoggedInModal
                    onClose={() => setIsNotLoggedInModalOpen(false)}
                    onBeforeAuthRedirect={() => setCollectionImportPending()}
                />
            )}
        </div>
    );
}
