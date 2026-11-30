import { NextRequest, NextResponse } from "next/server";
import { getAppBaseUrl, getSafeApplicationPath } from "@/lib/backend/http";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

type AuthExchangeDataWithRedirectType = {
    redirectType?: string | null;
};

const isRecoverableFlowStateError = (codeOrMessage?: string | null) =>
    codeOrMessage === "flow_state_already_used"
    || codeOrMessage === "flow_state_not_found"
    || Boolean(codeOrMessage?.includes("flow_state_already_used"))
    || Boolean(codeOrMessage?.includes("flow_state_not_found"));

export async function GET(request: NextRequest) {
    const requestUrl = new URL(request.url);
    const applicationOrigin = getAppBaseUrl();
    const code = requestUrl.searchParams.get("code");
    const next = requestUrl.searchParams.get("next");
    const authType = requestUrl.searchParams.get("type");
    const authErrorCode = requestUrl.searchParams.get("error_code");
    const authErrorDescription = requestUrl.searchParams.get("error_description");
    const redirectPath = authType === "recovery"
        ? "/reset-password?recovery=1"
        : getSafeApplicationPath(next, applicationOrigin, "/");

    if (isRecoverableFlowStateError(authErrorCode) || isRecoverableFlowStateError(authErrorDescription)) {
        return NextResponse.redirect(new URL(redirectPath, applicationOrigin));
    }

    if (authErrorCode || authErrorDescription) {
        const redirectUrl = new URL(redirectPath, applicationOrigin);
        redirectUrl.searchParams.set(
            "authError",
            authErrorDescription || authErrorCode || "auth_link_failed",
        );

        return NextResponse.redirect(redirectUrl);
    }

    if (code) {
        try {
            const supabase = await createSupabaseServerClient();
            const { data, error } = await supabase.auth.exchangeCodeForSession(code);

            if (error && !isRecoverableFlowStateError(error.code)) {
                const redirectUrl = new URL(redirectPath, applicationOrigin);
                redirectUrl.searchParams.set("authError", error.code ?? "oauth_callback_failed");

                return NextResponse.redirect(redirectUrl);
            }

            const redirectType = (data as AuthExchangeDataWithRedirectType).redirectType;

            if (redirectType === "recovery") {
                return NextResponse.redirect(new URL("/reset-password?recovery=1", applicationOrigin));
            }
        } catch (error) {
            const message = error instanceof Error ? error.message : "";

            if (!isRecoverableFlowStateError(message)) {
                const redirectUrl = new URL(redirectPath, applicationOrigin);
                redirectUrl.searchParams.set("authError", "oauth_callback_failed");

                return NextResponse.redirect(redirectUrl);
            }
        }
    }

    return NextResponse.redirect(new URL(redirectPath, applicationOrigin));
}
