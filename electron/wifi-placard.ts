import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { toDataURL } from "qrcode";
import type { SafeStorageAdapter } from "./smtp-vault";

export const WIFI_PLACARD_FILENAME = "wifi-placard.json";
export const DEFAULT_WIFI_PLACARD_TITLE = "Join Booth Wi-Fi";
export const DEFAULT_WIFI_PLACARD_SUBTITLE =
    "Scan this QR code with your phone camera to connect and download your SnappyStrip photos.";

export type WifiSecurityType = "WPA" | "WEP" | "nopass";

export type WifiQrPayloadInput = {
    ssid: string;
    password?: string;
    security?: WifiSecurityType;
    hidden?: boolean;
};

export type WifiPlacardConfig = {
    ssid: string;
    password: string;
    security: WifiSecurityType;
    hidden: boolean;
    showPassword: boolean;
    title: string;
    subtitle: string;
    updatedAt: string | null;
};

export type WifiPlacardSaveInput = {
    ssid: string;
    password?: string;
    security?: WifiSecurityType;
    hidden?: boolean;
    showPassword?: boolean;
    title?: string;
    subtitle?: string;
};

export type PrintableWifiPlacardOptions = {
    ssid: string;
    password?: string;
    security?: WifiSecurityType;
    hidden?: boolean;
    showPassword?: boolean;
    title?: string;
    subtitle?: string;
    qrDataUrl: string;
    lanUrl?: string | null;
};

type PersistedWifiPlacardRecord = {
    version: 1;
    ssid: string;
    security: WifiSecurityType;
    hidden: boolean;
    showPassword: boolean;
    title: string;
    subtitle: string;
    encryption: "safeStorage" | "none";
    encryptedPasswordBase64: string | null;
    updatedAt: string;
};

export function escapeWifiQrField(value: string): string {
    return value.replace(/([\\;,:"])/g, "\\$1");
}

function normalizeWifiSecurity(value: unknown): WifiSecurityType {
    if (value === "WEP" || value === "nopass" || value === "WPA") {
        return value;
    }
    return "WPA";
}

function validateWifiSsid(rawSsid: unknown): string {
    if (typeof rawSsid !== "string") {
        throw new Error("Wi-Fi network name (SSID) must be a string.");
    }
    const ssid = rawSsid.trim();
    if (!ssid) {
        throw new Error("Wi-Fi network name (SSID) is required.");
    }
    if (ssid.length > 64) {
        throw new Error("Wi-Fi network name (SSID) must be 64 characters or fewer.");
    }
    if (/[\0\r\n]/.test(ssid)) {
        throw new Error("Wi-Fi network name (SSID) contains invalid control characters.");
    }
    return ssid;
}

function validateWifiPassword(rawPassword: unknown, security: WifiSecurityType): string {
    if (security === "nopass") {
        return "";
    }
    if (typeof rawPassword !== "string" || rawPassword.length === 0) {
        throw new Error("Wi-Fi password is required for protected networks.");
    }
    if (rawPassword.length > 128) {
        throw new Error("Wi-Fi password must be 128 characters or fewer.");
    }
    if (/[\0\r\n]/.test(rawPassword)) {
        throw new Error("Wi-Fi password contains invalid control characters.");
    }
    return rawPassword;
}

export function buildWifiQrPayload(input: WifiQrPayloadInput): string {
    const ssid = validateWifiSsid(input.ssid);
    const security = normalizeWifiSecurity(input.security);
    const hidden = Boolean(input.hidden);
    const escapedSsid = escapeWifiQrField(ssid);

    if (security === "nopass") {
        return `WIFI:T:nopass;S:${escapedSsid};${hidden ? "H:true;" : ""};`;
    }

    const password = validateWifiPassword(input.password, security);
    const escapedPass = escapeWifiQrField(password);
    return `WIFI:T:${security};S:${escapedSsid};P:${escapedPass};${hidden ? "H:true;" : ""};`;
}

export async function generateWifiQrDataUrl(payload: string): Promise<string> {
    if (!payload || !payload.startsWith("WIFI:")) {
        throw new Error("Invalid Wi-Fi QR payload.");
    }

    return toDataURL(payload, {
        errorCorrectionLevel: "M",
        margin: 2,
        width: 512,
        color: {
            dark: "#1f2937",
            light: "#ffffff",
        },
    });
}

export function escapeHtml(value: string): string {
    return value
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

function getSecurityLabel(security: WifiSecurityType): string {
    switch (security) {
        case "nopass":
            return "Open Network (No Password)";
        case "WEP":
            return "WEP";
        case "WPA":
        default:
            return "WPA / WPA2 / WPA3";
    }
}

export function buildPrintablePlacardHtml(options: PrintableWifiPlacardOptions): string {
    const ssid = validateWifiSsid(options.ssid);
    const security = normalizeWifiSecurity(options.security);
    const hidden = Boolean(options.hidden);
    const showPassword = options.showPassword !== false;
    const title = (options.title ?? "").trim() || DEFAULT_WIFI_PLACARD_TITLE;
    const subtitle = (options.subtitle ?? "").trim() || DEFAULT_WIFI_PLACARD_SUBTITLE;
    const password = security === "nopass" ? "" : (options.password ?? "");
    const qrDataUrl = options.qrDataUrl.trim();
    const lanUrl = options.lanUrl?.trim() || null;

    if (!qrDataUrl.startsWith("data:image/")) {
        throw new Error("Wi-Fi placard QR image must be a data URL.");
    }

    const passwordBlock = showPassword && security !== "nopass" && password
        ? `
            <div class="cred-row">
                <span class="cred-label">Password</span>
                <span class="cred-value mono">${escapeHtml(password)}</span>
            </div>`
        : "";

    const hiddenBadge = hidden
        ? `<span class="badge badge-muted">Hidden SSID</span>`
        : "";

    const lanBlock = lanUrl
        ? `
            <div class="lan-banner">
                <span class="lan-label">Booth Download Portal</span>
                <span class="lan-url mono">${escapeHtml(lanUrl)}</span>
            </div>`
        : "";

    return `<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:;">
    <title>${escapeHtml(title)} — SnappyStrip</title>
    <style>
        @page {
            margin: 12mm;
        }
        * {
            box-sizing: border-box;
        }
        html, body {
            margin: 0;
            padding: 0;
            background: #ffffff;
            color: #111827;
            font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", Arial, sans-serif;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
        }
        .sheet {
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 16px;
        }
        .placard {
            width: 100%;
            max-width: 560px;
            border: 3px solid #1f2937;
            border-radius: 24px;
            padding: 36px 32px 30px;
            background: #ffffff;
            text-align: center;
        }
        .brand {
            display: inline-block;
            padding: 5px 14px;
            border-radius: 999px;
            background: #fce7f3;
            color: #831843;
            border: 1.5px solid #1f2937;
            font-size: 12px;
            font-weight: 700;
            letter-spacing: 0.08em;
            text-transform: uppercase;
            margin-bottom: 14px;
        }
        h1 {
            margin: 0 0 10px;
            font-size: 32px;
            line-height: 1.15;
            font-weight: 800;
            color: #111827;
        }
        .subtitle {
            margin: 0 auto 24px;
            max-width: 440px;
            font-size: 15px;
            line-height: 1.45;
            color: #4b5563;
        }
        .qr-frame {
            display: inline-block;
            padding: 16px;
            border: 2px solid #1f2937;
            border-radius: 20px;
            background: #ffffff;
            margin-bottom: 22px;
        }
        .qr-frame img {
            display: block;
            width: 260px;
            height: 260px;
        }
        .credentials {
            text-align: left;
            border: 1.5px solid #d1d5db;
            border-radius: 14px;
            padding: 14px 18px;
            margin-bottom: 18px;
            background: #f9fafb;
        }
        .cred-row {
            display: flex;
            align-items: baseline;
            justify-content: space-between;
            gap: 12px;
            padding: 6px 0;
        }
        .cred-row + .cred-row {
            border-top: 1px solid #e5e7eb;
        }
        .cred-label {
            font-size: 12px;
            font-weight: 700;
            letter-spacing: 0.05em;
            text-transform: uppercase;
            color: #6b7280;
            flex-shrink: 0;
        }
        .cred-value {
            font-size: 16px;
            font-weight: 700;
            color: #111827;
            word-break: break-word;
            text-align: right;
        }
        .mono {
            font-family: ui-monospace, "SF Mono", Menlo, Monaco, Consolas, monospace;
        }
        .badges {
            display: flex;
            justify-content: center;
            flex-wrap: wrap;
            gap: 8px;
            margin-bottom: 18px;
        }
        .badge {
            font-size: 12px;
            font-weight: 600;
            padding: 4px 10px;
            border-radius: 999px;
            background: #eef2ff;
            color: #312e81;
            border: 1px solid #c7d2fe;
        }
        .badge-muted {
            background: #f3f4f6;
            color: #374151;
            border-color: #d1d5db;
        }
        .steps {
            text-align: left;
            margin: 0;
            padding: 14px 18px 14px 34px;
            border-radius: 14px;
            background: #f3f4f6;
            color: #1f2937;
            font-size: 13px;
            line-height: 1.55;
        }
        .steps li + li {
            margin-top: 4px;
        }
        .lan-banner {
            margin-top: 16px;
            padding: 10px 14px;
            border-radius: 10px;
            border: 1px dashed #9ca3af;
            display: flex;
            flex-direction: column;
            gap: 3px;
            background: #ffffff;
        }
        .lan-label {
            font-size: 11px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.05em;
            color: #6b7280;
        }
        .lan-url {
            font-size: 13px;
            font-weight: 600;
            color: #1f2937;
        }
        @media print {
            .sheet {
                min-height: auto;
                padding: 0;
            }
        }
    </style>
</head>
<body>
    <main class="sheet">
        <section class="placard">
            <div class="brand">SnappyStrip Photo Booth</div>
            <h1>${escapeHtml(title)}</h1>
            <p class="subtitle">${escapeHtml(subtitle)}</p>
            <div class="qr-frame">
                <img src="${escapeHtml(qrDataUrl)}" alt="Wi-Fi Join QR Code for ${escapeHtml(ssid)}">
            </div>
            <div class="credentials">
                <div class="cred-row">
                    <span class="cred-label">Wi-Fi Network</span>
                    <span class="cred-value">${escapeHtml(ssid)}</span>
                </div>
                ${passwordBlock}
            </div>
            <div class="badges">
                <span class="badge">${escapeHtml(getSecurityLabel(security))}</span>
                ${hiddenBadge}
            </div>
            <ol class="steps">
                <li>Open your phone&rsquo;s <strong>Camera</strong> app and point it at the QR code above.</li>
                <li>Tap the notification banner to join <strong>${escapeHtml(ssid)}</strong> automatically.</li>
                <li>After your booth session, scan the photo QR code on the booth screen to save your strip.</li>
            </ol>
            ${lanBlock}
        </section>
    </main>
</body>
</html>`;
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

export class WifiPlacardStore {
    readonly filePath: string;
    private readonly safeStorage: SafeStorageAdapter;

    constructor(options: {
        dataDir: string;
        safeStorage: SafeStorageAdapter;
        fileName?: string;
    }) {
        this.filePath = path.join(options.dataDir, options.fileName ?? WIFI_PLACARD_FILENAME);
        this.safeStorage = options.safeStorage;
    }

    isEncryptionAvailable(): boolean {
        try {
            return Boolean(this.safeStorage.isEncryptionAvailable());
        } catch {
            return false;
        }
    }

    loadConfig(): WifiPlacardConfig | null {
        if (!fs.existsSync(this.filePath)) {
            return null;
        }

        const raw = fs.readFileSync(this.filePath, "utf8");
        const parsed = JSON.parse(raw) as Partial<PersistedWifiPlacardRecord>;
        if (!parsed || typeof parsed !== "object" || typeof parsed.ssid !== "string") {
            return null;
        }

        const security = normalizeWifiSecurity(parsed.security);
        let password = "";

        if (security !== "nopass" && parsed.encryptedPasswordBase64) {
            if (parsed.encryption !== "safeStorage" || !this.isEncryptionAvailable()) {
                throw new Error(
                    "macOS Keychain encryption (safeStorage) is unavailable to decrypt stored Wi-Fi password.",
                );
            }
            const encryptedBuf = Buffer.from(parsed.encryptedPasswordBase64, "base64");
            password = this.safeStorage.decryptString(encryptedBuf);
        }

        return {
            ssid: parsed.ssid,
            password,
            security,
            hidden: Boolean(parsed.hidden),
            showPassword: parsed.showPassword !== false,
            title: (typeof parsed.title === "string" && parsed.title.trim()) || DEFAULT_WIFI_PLACARD_TITLE,
            subtitle:
                (typeof parsed.subtitle === "string" && parsed.subtitle.trim())
                || DEFAULT_WIFI_PLACARD_SUBTITLE,
            updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : null,
        };
    }

    saveConfig(input: WifiPlacardSaveInput): WifiPlacardConfig {
        const ssid = validateWifiSsid(input.ssid);
        const security = normalizeWifiSecurity(input.security);
        const hidden = Boolean(input.hidden);
        const showPassword = input.showPassword !== false;
        const title = (typeof input.title === "string" ? input.title.trim() : "") || DEFAULT_WIFI_PLACARD_TITLE;
        const subtitle =
            (typeof input.subtitle === "string" ? input.subtitle.trim() : "")
            || DEFAULT_WIFI_PLACARD_SUBTITLE;

        let password = "";
        let encryption: "safeStorage" | "none" = "none";
        let encryptedPasswordBase64: string | null = null;

        if (security !== "nopass") {
            let candidatePassword = typeof input.password === "string" ? input.password : "";
            if (!candidatePassword) {
                const existing = this.loadConfig();
                if (existing?.password) {
                    candidatePassword = existing.password;
                }
            }
            password = validateWifiPassword(candidatePassword, security);
            if (!this.isEncryptionAvailable()) {
                throw new Error(
                    "macOS Keychain encryption (safeStorage) is unavailable; refusing to persist Wi-Fi password in plaintext.",
                );
            }
            encryptedPasswordBase64 = this.safeStorage.encryptString(password).toString("base64");
            encryption = "safeStorage";
        }

        const updatedAt = new Date().toISOString();
        const record: PersistedWifiPlacardRecord = {
            version: 1,
            ssid,
            security,
            hidden,
            showPassword,
            title,
            subtitle,
            encryption,
            encryptedPasswordBase64,
            updatedAt,
        };

        writeJsonAtomic(this.filePath, record);

        return {
            ssid,
            password,
            security,
            hidden,
            showPassword,
            title,
            subtitle,
            updatedAt,
        };
    }

    clearConfig(): void {
        try {
            fs.rmSync(this.filePath, { force: true });
        } catch {
            // Ignore missing file.
        }
    }
}
