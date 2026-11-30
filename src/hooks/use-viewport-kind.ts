"use client";

import { useSyncExternalStore } from "react";

export type ViewportKind = "mobile" | "tablet" | "desktop";

const TABLET_QUERY = "(min-width: 768px)";
const DESKTOP_QUERY = "(min-width: 1024px)";

const getViewportKind = (): ViewportKind => {
    if (window.matchMedia(DESKTOP_QUERY).matches) return "desktop";
    if (window.matchMedia(TABLET_QUERY).matches) return "tablet";

    return "mobile";
};

const subscribe = (onStoreChange: () => void) => {
    const tabletQuery = window.matchMedia(TABLET_QUERY);
    const desktopQuery = window.matchMedia(DESKTOP_QUERY);

    tabletQuery.addEventListener("change", onStoreChange);
    desktopQuery.addEventListener("change", onStoreChange);

    return () => {
        tabletQuery.removeEventListener("change", onStoreChange);
        desktopQuery.removeEventListener("change", onStoreChange);
    };
};

export function useViewportKind() {
    return useSyncExternalStore(subscribe, getViewportKind, () => "mobile");
}
