import type { User } from "@supabase/supabase-js";

export const OFFLINE_OPERATOR_ID = "00000000-0000-4000-8000-000000000001";
export const OFFLINE_OPERATOR_EMAIL = "operator@snappystrip.local";
export const OFFLINE_OPERATOR_NAME = "SnappyStrip Booth";
export const OFFLINE_OPERATOR_ROLES = ["print_operator"] as const;

export type OfflineOperatorRole = (typeof OFFLINE_OPERATOR_ROLES)[number];

export const OFFLINE_OPERATOR_USER: User = Object.freeze({
    id: OFFLINE_OPERATOR_ID,
    aud: "authenticated",
    role: "authenticated",
    email: OFFLINE_OPERATOR_EMAIL,
    email_confirmed_at: "2026-01-01T00:00:00.000Z",
    phone: "",
    confirmed_at: "2026-01-01T00:00:00.000Z",
    last_sign_in_at: "2026-01-01T00:00:00.000Z",
    app_metadata: Object.freeze({
        provider: "local",
        providers: ["local"],
        roles: [...OFFLINE_OPERATOR_ROLES],
    }),
    user_metadata: Object.freeze({
        full_name: OFFLINE_OPERATOR_NAME,
        name: OFFLINE_OPERATOR_NAME,
        email: OFFLINE_OPERATOR_EMAIL,
        offline_operator: true,
    }),
    identities: [],
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
    is_anonymous: false,
});

export function getOfflineOperatorUser(): User {
    return OFFLINE_OPERATOR_USER;
}

export function hasOfflineOperatorRole(requestedRole: string): boolean {
    return (OFFLINE_OPERATOR_ROLES as readonly string[]).includes(requestedRole);
}
