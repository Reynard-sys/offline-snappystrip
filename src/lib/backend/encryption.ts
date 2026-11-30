import {
    createCipheriv,
    createDecipheriv,
    createHash,
    randomBytes,
} from "node:crypto";
import { getOrCreateLocalSecret } from "@/lib/local/repositories";

const ENCRYPTED_JSON_MARKER = "snapstrip.encrypted-json.v1";
const STRIP_CONFIG_SECRET_SETTING_KEY = "secret.strip_config_encryption";

type EncryptedJsonEnvelope = {
    __snapstripEncrypted: typeof ENCRYPTED_JSON_MARKER;
    iv: string;
    tag: string;
    data: string;
};

function getEncryptionKey() {
    const secret =
        process.env.STRIP_CONFIG_ENCRYPTION_SECRET?.trim()
        || process.env.DOWNLOAD_TOKEN_SECRET?.trim()
        || getOrCreateLocalSecret(STRIP_CONFIG_SECRET_SETTING_KEY);

    return createHash("sha256").update(secret).digest();
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function isEncryptedJsonEnvelope(value: unknown): value is EncryptedJsonEnvelope {
    return (
        isRecord(value)
        && value.__snapstripEncrypted === ENCRYPTED_JSON_MARKER
        && typeof value.iv === "string"
        && typeof value.tag === "string"
        && typeof value.data === "string"
    );
}

export function encryptJsonValue(value: unknown): EncryptedJsonEnvelope {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
    const encrypted = Buffer.concat([
        cipher.update(JSON.stringify(value), "utf8"),
        cipher.final(),
    ]);

    return {
        __snapstripEncrypted: ENCRYPTED_JSON_MARKER,
        iv: iv.toString("base64"),
        tag: cipher.getAuthTag().toString("base64"),
        data: encrypted.toString("base64"),
    };
}

export function decryptJsonValue(value: unknown): unknown {
    if (!isEncryptedJsonEnvelope(value)) {
        return value;
    }

    const decipher = createDecipheriv(
        "aes-256-gcm",
        getEncryptionKey(),
        Buffer.from(value.iv, "base64"),
    );
    decipher.setAuthTag(Buffer.from(value.tag, "base64"));

    const decrypted = Buffer.concat([
        decipher.update(Buffer.from(value.data, "base64")),
        decipher.final(),
    ]);

    return JSON.parse(decrypted.toString("utf8")) as unknown;
}
