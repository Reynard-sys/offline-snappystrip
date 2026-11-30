"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export const OAUTH_REDIRECT_NEXT_KEY = "snapstrip:oauth-redirect-next";
const AUTH_QUERY_PARAMS = [
    "authError",
    "code",
    "error",
    "error_code",
    "error_description",
    "state",
    "type",
];

export function stripAuthQueryParams(path: string) {
    const url = new URL(path, window.location.origin);

    AUTH_QUERY_PARAMS.forEach((param) => url.searchParams.delete(param));

    return `${url.pathname}${url.search}${url.hash}`;
}

/**
 * Saves the current page path to localStorage before a Google OAuth redirect.
 * Call this right before `supabase.auth.signInWithOAuth()`.
 */
export function saveOAuthReturnPath() {
    try {
        const path = stripAuthQueryParams(
            window.location.pathname + window.location.search + window.location.hash,
        );
        window.localStorage.setItem(OAUTH_REDIRECT_NEXT_KEY, path);
    } catch {
        // localStorage may be unavailable; silently ignore.
    }
}

/**
 * Invisible client component placed in the root layout.
 * After Google OAuth, Supabase may redirect to a different page than intended
 * (e.g. "/" instead of "/collection"). This component listens for SIGNED_IN,
 * reads the saved return path, and navigates there if needed.
 */
export default function OAuthRedirectHandler() {
    const router = useRouter();

    useEffect(() => {
        let supabase: ReturnType<typeof createSupabaseBrowserClient> | null = null;

        try {
            supabase = createSupabaseBrowserClient();
        } catch {
            return;
        }

        const handleRedirect = () => {
            let nextPath: string | null = null;

            try {
                nextPath = window.localStorage.getItem(OAUTH_REDIRECT_NEXT_KEY);
                if (nextPath) {
                    window.localStorage.removeItem(OAUTH_REDIRECT_NEXT_KEY);
                    nextPath = stripAuthQueryParams(nextPath);
                }
            } catch {
                return;
            }

            if (!nextPath) return;

            const currentPath = window.location.pathname + window.location.search;

            if (nextPath !== currentPath) {
                router.push(nextPath);
                return;
            }

            const cleanPath = stripAuthQueryParams(
                window.location.pathname + window.location.search + window.location.hash,
            );

            if (cleanPath !== window.location.pathname + window.location.search + window.location.hash) {
                window.history.replaceState(window.history.state, "", cleanPath);
            }
        };

        // Check immediately on mount in case the session was established server-side
        // (which means SIGNED_IN event won't fire, only INITIAL_SESSION).
        supabase.auth.getSession().then(({ data: { session } }) => {
            if (session) {
                handleRedirect();
            }
        });

        // Also listen for SIGNED_IN in case it happens client-side.
        const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
            if (event === "SIGNED_IN") {
                handleRedirect();
            }
        });

        return () => {
            subscription.unsubscribe();
        };
    }, [router]);

    return null;
}
