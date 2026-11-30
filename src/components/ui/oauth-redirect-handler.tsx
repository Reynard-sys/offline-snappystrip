"use client";

export const OAUTH_REDIRECT_NEXT_KEY = "snapstrip:oauth-redirect-next";

export function stripAuthQueryParams(path: string) {
    return path;
}

/**
 * Disabled in offline-snappystrip (cloud OAuth is not used).
 */
export function saveOAuthReturnPath() {
    // No-op in offline mode.
}

/**
 * Disabled in offline-snappystrip (cloud OAuth redirect handling removed).
 */
export default function OAuthRedirectHandler() {
    return null;
}
