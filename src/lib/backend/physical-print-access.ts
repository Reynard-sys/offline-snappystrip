import "server-only";

import { getCurrentUser } from "@/lib/supabase/server";

export async function canCurrentUserUsePhysicalPrint() {
    try {
        const { supabase, user, error } = await getCurrentUser();

        if (error || !user) return false;

        const { data, error: roleError } = await supabase.rpc("has_app_role", {
            requested_role: "print_operator",
        });

        if (roleError) return false;

        return data === true;
    } catch {
        return false;
    }
}
