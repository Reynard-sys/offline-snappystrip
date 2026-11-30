import type { NextRequest, NextResponse } from "next/server";
import { createSignedCreatorToken, hashSecurityIdentifier, verifySignedToken } from "@/lib/backend/tokens";

const CREATOR_SESSION_COOKIE = "snapstrip_creator_session";
const CREATOR_SESSION_TTL_SECONDS = 60 * 60 * 24;

export type CreatorSession = {
    token: string;
    sessionHash: string;
    isNew: boolean;
};

export function getCreatorSession(request: NextRequest): CreatorSession | null {
    const token = request.cookies.get(CREATOR_SESSION_COOKIE)?.value;

    if (!token || !verifySignedToken(token, "creator")) return null;

    return {
        token,
        sessionHash: hashSecurityIdentifier(token),
        isNew: false,
    };
}

export function getOrCreateCreatorSession(request: NextRequest): CreatorSession {
    const current = getCreatorSession(request);

    if (current) return current;

    const token = createSignedCreatorToken(CREATOR_SESSION_TTL_SECONDS);

    return {
        token,
        sessionHash: hashSecurityIdentifier(token),
        isNew: true,
    };
}

function isSecureRequest(request?: NextRequest): boolean {
    if (!request) {
        return false;
    }

    const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
    if (forwardedProto) {
        return forwardedProto === "https";
    }

    return request.nextUrl.protocol === "https:";
}

export function attachCreatorSession(
    response: NextResponse,
    session: CreatorSession,
    request?: NextRequest,
) {
    if (!session.isNew) return response;

    response.cookies.set(CREATOR_SESSION_COOKIE, session.token, {
        httpOnly: true,
        secure: isSecureRequest(request),
        sameSite: "lax",
        path: "/",
        maxAge: CREATOR_SESSION_TTL_SECONDS,
    });

    return response;
}
