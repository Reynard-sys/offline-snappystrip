"use client";

import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export function useAuthUser() {
    const [supabase] = useState(() => {
        try {
            return createSupabaseBrowserClient();
        } catch {
            return null;
        }
    });
    const [user, setUser] = useState<User | null>(null);
    const [isLoading, setIsLoading] = useState(() => Boolean(supabase));
    const isAuthConfigured = Boolean(supabase);

    useEffect(() => {
        if (!supabase) return;

        let isMounted = true;

        supabase.auth.getUser().then(({ data }) => {
            if (!isMounted) return;
            setUser(data.user);
            setIsLoading(false);
        });

        const { data } = supabase.auth.onAuthStateChange((_event, session) => {
            setUser(session?.user ?? null);
            setIsLoading(false);
        });

        return () => {
            isMounted = false;
            data.subscription.unsubscribe();
        };
    }, [supabase]);

    return { user, isLoading, isAuthConfigured, supabase };
}
