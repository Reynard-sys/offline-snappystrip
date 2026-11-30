"use client";

import { useEffect, useState } from "react";
import { useAuthUser } from "@/hooks/use-auth-user";

export function usePhysicalPrintAccess() {
    const { user, isLoading: isAuthLoading, supabase } = useAuthUser();
    const userId = user?.id ?? null;
    const [access, setAccess] = useState<{
        userId: string;
        canUsePhysicalPrint: boolean;
    } | null>(null);

    useEffect(() => {
        if (isAuthLoading || !userId || !supabase) return;

        let cancelled = false;

        const loadAccess = async () => {
            try {
                const { data, error } = await supabase.rpc("has_app_role", {
                    requested_role: "print_operator",
                });

                if (cancelled) return;
                setAccess({
                    userId,
                    canUsePhysicalPrint: !error && data === true,
                });
            } catch {
                if (!cancelled) {
                    setAccess({ userId, canUsePhysicalPrint: false });
                }
            }
        };

        void loadAccess();

        return () => {
            cancelled = true;
        };
    }, [isAuthLoading, supabase, userId]);

    return Boolean(
        !isAuthLoading &&
            userId &&
            access?.userId === userId &&
            access.canUsePhysicalPrint,
    );
}
