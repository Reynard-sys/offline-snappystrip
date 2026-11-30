"use client";

import { useAuthUser } from "@/hooks/use-auth-user";
import { hasOfflineOperatorRole } from "@/lib/offline-operator";

export function usePhysicalPrintAccess() {
    const { user, isLoading } = useAuthUser();

    return Boolean(!isLoading && user && hasOfflineOperatorRole("print_operator"));
}
