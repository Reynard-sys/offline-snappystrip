import crypto from "node:crypto";
import { getOrCreateLocalSecret } from "@/lib/local/repositories";

const DOWNLOAD_TOKEN_SECRET_SETTING_KEY = "secret.download_token";
const EMAIL_HASH_SECRET_SETTING_KEY = "secret.email_hash";

type SignedTokenClaims = {
    v: 1;
    typ: "download" | "creator" | "asset_session" | "media_upload";
    sid: string;
    jti: string;
    aid?: string;
    iat: number;
    exp: number;
};

function getTokenSecret() {
    const secret = process.env.DOWNLOAD_TOKEN_SECRET?.trim();

    if (secret) {
        return secret;
    }

    return getOrCreateLocalSecret(DOWNLOAD_TOKEN_SECRET_SETTING_KEY);
}

function signPayload(payload: string) {
    return crypto.createHmac("sha256", getTokenSecret()).update(payload).digest("base64url");
}

function createSignedToken(
    claims: Omit<SignedTokenClaims, "v" | "jti" | "iat" | "exp">,
    ttlSeconds: number,
) {
    const now = Math.floor(Date.now() / 1000);
    const payload = Buffer.from(JSON.stringify({
        v: 1,
        ...claims,
        jti: crypto.randomUUID(),
        iat: now,
        exp: now + ttlSeconds,
    } satisfies SignedTokenClaims)).toString("base64url");

    return `${payload}.${signPayload(payload)}`;
}

export function createRawDownloadToken() {
    return crypto.randomBytes(32).toString("base64url");
}

export function createSignedDownloadToken(assetId: string, ttlSeconds: number) {
    return createSignedToken({
        typ: "download",
        sid: crypto.randomUUID(),
        aid: assetId,
    }, ttlSeconds);
}

export function createSignedCreatorToken(ttlSeconds: number) {
    return createSignedToken({
        typ: "creator",
        sid: crypto.randomUUID(),
    }, ttlSeconds);
}

export function createSignedAssetSessionToken(assetId: string, ttlSeconds: number) {
    return createSignedToken({
        typ: "asset_session",
        sid: crypto.randomUUID(),
        aid: assetId,
    }, ttlSeconds);
}

export function createSignedMediaUploadToken(assetId: string, ttlSeconds: number) {
    return createSignedToken({
        typ: "media_upload",
        sid: crypto.randomUUID(),
        aid: assetId,
    }, ttlSeconds);
}

export function verifySignedToken(
    token: string,
    expectedType: SignedTokenClaims["typ"],
): SignedTokenClaims | null {
    const [payload, signature, extra] = token.split(".");

    if (!payload || !signature || extra) return null;

    const expectedSignature = signPayload(payload);
    const providedBuffer = Buffer.from(signature);
    const expectedBuffer = Buffer.from(expectedSignature);

    if (
        providedBuffer.length !== expectedBuffer.length
        || !crypto.timingSafeEqual(providedBuffer, expectedBuffer)
    ) {
        return null;
    }

    try {
        const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as SignedTokenClaims;
        const now = Math.floor(Date.now() / 1000);

        if (
            claims.v !== 1
            || claims.typ !== expectedType
            || !claims.sid
            || !claims.jti
            || !Number.isInteger(claims.iat)
            || !Number.isInteger(claims.exp)
            || claims.iat > now + 60
            || claims.exp <= now
        ) {
            return null;
        }

        return claims;
    } catch {
        return null;
    }
}

export function hashDownloadToken(token: string) {
    return hashSecurityIdentifier(token);
}

export function hashSecurityIdentifier(value: string) {
    return crypto.createHmac("sha256", getTokenSecret()).update(value).digest("hex");
}

export function hashEmailAddress(email: string) {
    const secret = process.env.EMAIL_HASH_SECRET?.trim()
        || getOrCreateLocalSecret(EMAIL_HASH_SECRET_SETTING_KEY);

    return crypto
        .createHmac("sha256", secret)
        .update(email.trim().toLowerCase())
        .digest("hex");
}

export function createPrivateObjectKey(parts: string[]) {
    return parts
        .map((part) => part.replace(/[^a-zA-Z0-9._=-]/g, "-"))
        .join("/");
}
