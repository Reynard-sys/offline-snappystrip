import "server-only";

import { hasOfflineOperatorRole } from "@/lib/offline-operator";
import { getCurrentUser } from "@/lib/supabase/server";

export async function canCurrentUserUsePhysicalPrint() {
    const { user, error } = await getCurrentUser();

    if (error || !user) return false;

    return hasOfflineOperatorRole("print_operator");
}
