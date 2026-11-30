"use client";

import { useEffect } from "react";
import {
    renderBrandedQrImageDataUrl,
    rewriteQrDownloadUrlBase,
} from "@/lib/qr-download-link";
import { usePhotoboothSessionStore } from "@/stores/photobooth-session-store";

export default function DesktopNetworkSync() {
    useEffect(() => {
        const desktop = typeof window !== "undefined" ? window.snappystripDesktop : undefined;
        if (!desktop?.isElectron) {
            return;
        }

        let cancelled = false;
        let updateToken = 0;

        const syncQrForLanBaseUrl = async (lanBaseUrl: string | null) => {
            if (!lanBaseUrl || cancelled) return;

            const currentQr = usePhotoboothSessionStore.getState().qrDownload;
            if (!currentQr?.downloadUrl) return;

            const rewrittenUrl = rewriteQrDownloadUrlBase(currentQr.downloadUrl, lanBaseUrl);
            if (rewrittenUrl === currentQr.downloadUrl) {
                return;
            }

            const token = ++updateToken;
            try {
                const nextQrImageUrl = await renderBrandedQrImageDataUrl(rewrittenUrl);
                if (cancelled || token !== updateToken) return;

                const latestQr = usePhotoboothSessionStore.getState().qrDownload;
                if (!latestQr || latestQr.assetId !== currentQr.assetId) return;

                usePhotoboothSessionStore.getState().setQrDownload({
                    ...latestQr,
                    downloadUrl: rewrittenUrl,
                    qrImageUrl: nextQrImageUrl,
                });
            } catch {
                // Keep previous QR image if canvas regeneration fails.
            }
        };

        const unsubscribe = desktop.onNetworkChanged((state) => {
            void syncQrForLanBaseUrl(state.lanBaseUrl);
        });

        // Sync any already-cached QR download with the current active LAN base URL on mount.
        void desktop.getRuntimeInfo().then((result) => {
            if (!cancelled && result.ok) {
                void syncQrForLanBaseUrl(result.data.lanBaseUrl);
            }
        }).catch(() => {});

        const handleBrowserOnline = () => {
            void desktop.refreshNetwork();
            void desktop.triggerOutboxFlush(true);
        };

        window.addEventListener("online", handleBrowserOnline);

        return () => {
            cancelled = true;
            unsubscribe();
            window.removeEventListener("online", handleBrowserOnline);
        };
    }, []);

    return null;
}
