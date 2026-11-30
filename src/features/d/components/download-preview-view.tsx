import MobileDownloadPreview from "./mobile-download-preview";
import TabletDownloadPreview from "./tablet-download-preview";
import DesktopDownloadPreview from "./desktop-download-preview";
import type { DownloadPreviewViewProps } from "../types";

export default function DownloadPreviewView(props: DownloadPreviewViewProps) {
    return (
        <>
            <div className="block md:hidden">
                <main className="create-striped-main flex min-h-screen flex-col items-center bg-[#fbe6ee]">
                    <MobileDownloadPreview {...props} />
                </main>
            </div>
            <div className="hidden md:block lg:hidden">
                <main className="create-striped-main flex min-h-screen flex-col items-center bg-[#fbe6ee]">
                    <TabletDownloadPreview {...props} />
                </main>
            </div>
            <div className="hidden lg:block max-w-[1920px] mx-auto relative">
                <main className="create-striped-main flex min-h-screen flex-col items-center bg-[#fbe6ee]">
                    <DesktopDownloadPreview {...props} />
                </main>
            </div>
        </>
    );
}
