export const HERO_INTRO_SKIP_STORAGE_KEY = "snapstrip:skip-next-hero-intro";

export function skipNextHeroIntro() {
    if (typeof window === "undefined") return;

    document.documentElement.dataset.heroIntroSkipped = "true";
    document.documentElement.dataset.heroIntroActive = "false";

    try {
        window.sessionStorage.setItem(HERO_INTRO_SKIP_STORAGE_KEY, "1");
    } catch {
        // The DOM marker still covers client-side navigation when storage is unavailable.
    }
}

export function allowNextHeroIntro() {
    if (typeof window === "undefined") return;

    delete document.documentElement.dataset.heroIntroSkipped;
    delete document.documentElement.dataset.heroIntroActive;

    try {
        window.sessionStorage.removeItem(HERO_INTRO_SKIP_STORAGE_KEY);
    } catch {
        // Storage can be unavailable in privacy-restricted browsing contexts.
    }
}

export function shouldSkipHeroIntro() {
    if (typeof window === "undefined") return false;
    if (document.documentElement.dataset.heroIntroSkipped === "true") return true;

    try {
        return window.sessionStorage.getItem(HERO_INTRO_SKIP_STORAGE_KEY) === "1";
    } catch {
        return false;
    }
}

export function consumeHeroIntroSkipRequest() {
    if (typeof window === "undefined") return;

    try {
        window.sessionStorage.removeItem(HERO_INTRO_SKIP_STORAGE_KEY);
    } catch {
        // The DOM marker is cleared when the landing heroes unmount.
    }
}
