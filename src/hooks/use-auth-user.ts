"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import { OFFLINE_OPERATOR_USER } from "@/lib/offline-operator";

export function useAuthUser() {
    return {
        user: OFFLINE_OPERATOR_USER,
        isLoading: false,
        isAuthConfigured: true,
        supabase: null as SupabaseClient | null,
    };
}
