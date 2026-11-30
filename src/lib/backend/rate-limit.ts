import type { SupabaseClient } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";
import { hashSecurityIdentifier } from "@/lib/backend/tokens";
import { consumeLocalRateLimit } from "@/lib/local/repositories";

export type RateLimitRule = {
    dimension: "ip" | "recipient" | "asset" | "creator_session" | "download_session";
    value: string | null | undefined;
    limit: number;
    windowSeconds: number;
};

export function getClientIp(request: NextRequest) {
    const candidate = request.headers.get("cf-connecting-ip")
        || request.headers.get("x-vercel-forwarded-for")
        || request.headers.get("x-real-ip")
        || request.headers.get("x-forwarded-for")?.split(",")[0];

    return candidate?.trim().slice(0, 128) || "unknown";
}

export function hashRateLimitValue(value: string) {
    return hashSecurityIdentifier(`rate-limit:${value}`);
}

export async function enforceSecurityRateLimits(
    supabase: SupabaseClient,
    rules: RateLimitRule[],
) {
    for (const rule of rules) {
        if (!rule.value) continue;

        const { data, error } = await supabase.rpc("consume_security_rate_limit", {
            p_dimension: rule.dimension,
            p_key_hash: hashRateLimitValue(rule.value),
            p_limit: rule.limit,
            p_window_seconds: rule.windowSeconds,
        });

        if (error) {
            throw new Error(`Rate limit check failed for ${rule.dimension}: ${error.message}`);
        }

        if (data !== true) {
            return {
                limited: true,
                dimension: rule.dimension,
                retryAfter: rule.windowSeconds,
            };
        }
    }

    return { limited: false, dimension: null, retryAfter: 0 };
}

export function enforceLocalSecurityRateLimits(rules: RateLimitRule[]) {
    for (const rule of rules) {
        if (!rule.value) continue;

        const allowed = consumeLocalRateLimit({
            dimension: rule.dimension,
            keyHash: hashRateLimitValue(rule.value),
            limit: rule.limit,
            windowSeconds: rule.windowSeconds,
        });

        if (!allowed) {
            return {
                limited: true,
                dimension: rule.dimension,
                retryAfter: rule.windowSeconds,
            };
        }
    }

    return { limited: false, dimension: null, retryAfter: 0 };
}
