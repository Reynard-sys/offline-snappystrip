"use client";

import { useEffect } from "react";
import { stripAuthQueryParams } from "@/components/ui/oauth-redirect-handler";

const getFirstSearchParam = (params: URLSearchParams, key: string) =>
    params.getAll(key)[0] ?? null;

export default function HomeAuthQueryRedirect() {
    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const authCode = getFirstSearchParam(params, "code");
        const authError = getFirstSearchParam(params, "error");
        const authErrorCode = getFirstSearchParam(params, "error_code");
        const authErrorDescription = getFirstSearchParam(params, "error_description");

        if (authCode) {
            const callbackParams = new URLSearchParams({
                code: authCode,
                next: getFirstSearchParam(params, "next") || "/",
            });

            window.location.replace(`/auth/callback?${callbackParams.toString()}`);
            return;
        }

        if (
            authErrorCode === "flow_state_already_used"
            || authErrorCode === "flow_state_not_found"
            || getFirstSearchParam(params, "authError") === "flow_state_not_found"
        ) {
            window.location.replace(stripAuthQueryParams(window.location.pathname + window.location.search));
            return;
        }

        if (authError === "access_denied" && authErrorCode === "otp_expired") {
            const resetParams = new URLSearchParams({
                recovery: "1",
                authError: authErrorDescription || "Email link is invalid or has expired",
            });

            window.location.replace(`/reset-password?${resetParams.toString()}`);
        }
    }, []);

    return null;
}
