import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export const SMTP_VAULT_FILENAME = "smtp-vault.json";

export type SafeStorageAdapter = {
    isEncryptionAvailable(): boolean;
    encryptString(plainText: string): Buffer;
    decryptString(encrypted: Buffer): string;
};

export type SmtpVaultConfigInput = {
    host: string;
    port: number;
    secure: boolean;
    user: string;
    pass?: string;
    from: string;
    rejectUnauthorized: boolean;
};

export type SmtpVaultDecryptedConfig = {
    host: string;
    port: number;
    secure: boolean;
    user: string;
    pass: string;
    from: string;
    rejectUnauthorized: boolean;
    updatedAt: string;
};

export type SmtpVaultSummary = {
    configured: boolean;
    encryptionAvailable: boolean;
    host: string | null;
    port: number | null;
    secure: boolean;
    user: string | null;
    from: string | null;
    rejectUnauthorized: boolean;
    hasPassword: boolean;
    updatedAt: string | null;
};

type PersistedSmtpVaultRecord = {
    version: 1;
    encryption: "safeStorage";
    host: string;
    port: number;
    secure: boolean;
    user: string;
    from: string;
    rejectUnauthorized: boolean;
    encryptedPassBase64: string;
    updatedAt: string;
};

export type SmtpVaultOptions = {
    dataDir: string;
    safeStorage: SafeStorageAdapter;
    fileName?: string;
};

function parseValidPort(port: unknown): number {
    const num = typeof port === "number" ? port : Number(port);
    if (!Number.isInteger(num) || num < 1 || num > 65535) {
        throw new Error("SMTP port must be an integer between 1 and 65535.");
    }
    return num;
}

function writeJsonAtomic(filePath: string, payload: unknown): void {
    const dir = path.dirname(filePath);
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });

    const tempPath = path.join(
        dir,
        `.${path.basename(filePath)}.${process.pid}.${crypto.randomUUID()}.tmp`,
    );
    const json = `${JSON.stringify(payload, null, 2)}\n`;

    try {
        fs.writeFileSync(tempPath, json, { encoding: "utf8", mode: 0o600 });
        fs.chmodSync(tempPath, 0o600);
        fs.renameSync(tempPath, filePath);
        fs.chmodSync(filePath, 0o600);
    } catch (error) {
        try {
            fs.rmSync(tempPath, { force: true });
        } catch {
            // Ignore cleanup failure.
        }
        throw error;
    }
}

export class SmtpVault {
    readonly filePath: string;
    private readonly safeStorage: SafeStorageAdapter;

    constructor(options: SmtpVaultOptions) {
        this.filePath = path.join(options.dataDir, options.fileName ?? SMTP_VAULT_FILENAME);
        this.safeStorage = options.safeStorage;
    }

    isEncryptionAvailable(): boolean {
        try {
            return Boolean(this.safeStorage.isEncryptionAvailable());
        } catch {
            return false;
        }
    }

    private readPersistedRecord(): PersistedSmtpVaultRecord | null {
        if (!fs.existsSync(this.filePath)) {
            return null;
        }

        const raw = fs.readFileSync(this.filePath, "utf8");
        const parsed = JSON.parse(raw) as Partial<PersistedSmtpVaultRecord>;

        if (
            !parsed
            || typeof parsed !== "object"
            || parsed.encryption !== "safeStorage"
            || typeof parsed.host !== "string"
            || typeof parsed.port !== "number"
            || typeof parsed.user !== "string"
            || typeof parsed.from !== "string"
            || typeof parsed.encryptedPassBase64 !== "string"
            || !parsed.encryptedPassBase64
        ) {
            return null;
        }

        return {
            version: 1,
            encryption: "safeStorage",
            host: parsed.host,
            port: parsed.port,
            secure: Boolean(parsed.secure),
            user: parsed.user,
            from: parsed.from,
            rejectUnauthorized: parsed.rejectUnauthorized !== false,
            encryptedPassBase64: parsed.encryptedPassBase64,
            updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : new Date(0).toISOString(),
        };
    }

    getSummary(): SmtpVaultSummary {
        const encryptionAvailable = this.isEncryptionAvailable();

        try {
            const record = this.readPersistedRecord();
            if (!record) {
                return {
                    configured: false,
                    encryptionAvailable,
                    host: null,
                    port: null,
                    secure: false,
                    user: null,
                    from: null,
                    rejectUnauthorized: true,
                    hasPassword: false,
                    updatedAt: null,
                };
            }

            return {
                configured: true,
                encryptionAvailable,
                host: record.host,
                port: record.port,
                secure: record.secure,
                user: record.user,
                from: record.from,
                rejectUnauthorized: record.rejectUnauthorized,
                hasPassword: Boolean(record.encryptedPassBase64),
                updatedAt: record.updatedAt,
            };
        } catch {
            return {
                configured: false,
                encryptionAvailable,
                host: null,
                port: null,
                secure: false,
                user: null,
                from: null,
                rejectUnauthorized: true,
                hasPassword: false,
                updatedAt: null,
            };
        }
    }

    loadDecryptedConfig(): SmtpVaultDecryptedConfig | null {
        const record = this.readPersistedRecord();
        if (!record) {
            return null;
        }

        if (!this.isEncryptionAvailable()) {
            throw new Error("macOS Keychain encryption (safeStorage) is unavailable.");
        }

        const encryptedBuffer = Buffer.from(record.encryptedPassBase64, "base64");
        const pass = this.safeStorage.decryptString(encryptedBuffer);
        if (!pass) {
            throw new Error("Stored SMTP password in Keychain could not be decrypted.");
        }

        return {
            host: record.host,
            port: record.port,
            secure: record.secure,
            user: record.user,
            pass,
            from: record.from,
            rejectUnauthorized: record.rejectUnauthorized,
            updatedAt: record.updatedAt,
        };
    }

    saveConfig(input: SmtpVaultConfigInput): SmtpVaultSummary {
        if (!this.isEncryptionAvailable()) {
            throw new Error(
                "macOS Keychain encryption (safeStorage) is unavailable; refusing to store SMTP credentials.",
            );
        }

        const host = typeof input.host === "string" ? input.host.trim() : "";
        const port = parseValidPort(input.port);
        const user = typeof input.user === "string" ? input.user.trim() : "";
        const from = typeof input.from === "string" ? input.from.trim() : "";
        const secure = Boolean(input.secure);
        const rejectUnauthorized = input.rejectUnauthorized !== false;

        if (!host) {
            throw new Error("SMTP host is required.");
        }
        if (!user) {
            throw new Error("SMTP username is required.");
        }
        if (!from) {
            throw new Error("Sender (From) address is required.");
        }

        let resolvedPass = typeof input.pass === "string" ? input.pass : "";
        if (!resolvedPass) {
            const existing = this.loadDecryptedConfig();
            if (!existing?.pass) {
                throw new Error("SMTP password is required.");
            }
            resolvedPass = existing.pass;
        }

        const encryptedBuffer = this.safeStorage.encryptString(resolvedPass);
        const updatedAt = new Date().toISOString();

        const record: PersistedSmtpVaultRecord = {
            version: 1,
            encryption: "safeStorage",
            host,
            port,
            secure,
            user,
            from,
            rejectUnauthorized,
            encryptedPassBase64: encryptedBuffer.toString("base64"),
            updatedAt,
        };

        writeJsonAtomic(this.filePath, record);
        return this.getSummary();
    }

    clearConfig(): void {
        try {
            fs.rmSync(this.filePath, { force: true });
        } catch {
            // Ignore missing file.
        }
    }
}

export function resolveSmtpTestBody(options: {
    input?: {
        host?: string;
        port?: number;
        secure?: boolean;
        user?: string;
        pass?: string;
        from?: string;
        rejectUnauthorized?: boolean;
    } | null;
    vaultConfig?: SmtpVaultDecryptedConfig | null;
    activeSummary?: {
        configured: boolean;
        host: string | null;
        user: string | null;
        from: string | null;
    } | null;
}): Record<string, unknown> | undefined {
    const input = options.input;
    if (!input) {
        return undefined;
    }

    const host = typeof input.host === "string" ? input.host.trim() : "";
    const user = typeof input.user === "string" ? input.user.trim() : "";
    const from = typeof input.from === "string" ? input.from.trim() : "";
    const port = Number(input.port);
    const secure = Boolean(input.secure);
    const rejectUnauthorized = input.rejectUnauthorized !== false;
    let pass = typeof input.pass === "string" ? input.pass : "";

    if (!pass && options.vaultConfig) {
        if (options.vaultConfig.host === host && options.vaultConfig.user === user) {
            pass = options.vaultConfig.pass;
        }
    }

    if (!pass) {
        const active = options.activeSummary;
        if (
            active?.configured
            && (!host || host === active.host)
            && (!user || user === active.user)
            && (!from || from === active.from)
        ) {
            return undefined;
        }
        if (!host && !user && !from) {
            return undefined;
        }
    }

    return {
        host,
        port,
        secure,
        user,
        pass,
        from,
        rejectUnauthorized,
    };
}
