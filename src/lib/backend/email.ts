import nodemailer from "nodemailer";
import type Mail from "nodemailer/lib/mailer";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { decryptJsonValue } from "@/lib/backend/encryption";
import type { LocalEnv } from "@/lib/local/paths";
import { getAppSetting } from "@/lib/local/repositories";

export const SMTP_CONFIG_SETTING_KEY = "smtp.config";

export type ResolvedSmtpConfig = {
    host: string;
    port: number;
    secure: boolean;
    user: string;
    pass: string;
    from: string;
    rejectUnauthorized: boolean;
    source: "keychain" | "settings" | "env";
};

export type SmtpConfigSummary = {
    configured: boolean;
    source: "keychain" | "settings" | "env" | "none";
    host: string | null;
    port: number | null;
    secure: boolean;
    user: string | null;
    from: string | null;
    rejectUnauthorized: boolean;
    hasCredentials: boolean;
};

export type RuntimeSmtpConfigInput = Omit<ResolvedSmtpConfig, "source">;

type GlobalSmtpState = typeof globalThis & {
    __snappystripRuntimeSmtpConfig?: ResolvedSmtpConfig | null;
};

const globalForSmtp = globalThis as GlobalSmtpState;

type CachedTransport = {
    fingerprint: string;
    transporter: nodemailer.Transporter;
};

let cachedTransport: CachedTransport | null = null;
let cachedHeaderAttachment: Mail.Attachment | null = null;
let headerAttachmentInFlight: Promise<Mail.Attachment | null> | null = null;

const BRAND_NAME = "SnappyStrip";
const ATTACHMENT_CID = "snappystrip-photo";
const HEADER_CID = "snappystrip-email-header";
const SNAP_AGAIN_URL = "https://www.snappystrip.app/";

// Edit these pixel values to change the photo-strip preview width in the email.
export const EMAIL_STRIP_WIDTHS = {
    "IG story": 220,
    "Standard 3": 143,
    "Standard 4": 145,
} as const;

export type EmailStripMode = keyof typeof EMAIL_STRIP_WIDTHS;

export function isEmailStripMode(value: unknown): value is EmailStripMode {
    return typeof value === "string" && value in EMAIL_STRIP_WIDTHS;
}

function parseBooleanValue(value: unknown, fallback: boolean): boolean {
    if (typeof value === "boolean") return value;
    if (typeof value === "string") {
        const normalized = value.trim().toLowerCase();
        if (normalized === "true" || normalized === "1") return true;
        if (normalized === "false" || normalized === "0") return false;
    }
    return fallback;
}

function parsePortValue(value: unknown, fallback = 587): number | null {
    if (value === undefined || value === null || value === "") {
        return fallback;
    }

    const parsed = typeof value === "number" ? value : Number(String(value).trim());
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65535) {
        return null;
    }

    return parsed;
}

function parseSmtpConfigFromSettings(env: LocalEnv): ResolvedSmtpConfig | null {
    let raw: string | null = null;
    try {
        raw = getAppSetting(SMTP_CONFIG_SETTING_KEY, env);
    } catch {
        return null;
    }

    if (!raw) return null;

    try {
        const parsedJson = JSON.parse(raw) as unknown;
        const decrypted = decryptJsonValue(parsedJson);
        if (!decrypted || typeof decrypted !== "object" || Array.isArray(decrypted)) {
            return null;
        }

        const record = decrypted as Record<string, unknown>;
        const host = typeof record.host === "string" ? record.host.trim() : "";
        const port = parsePortValue(record.port, 587);
        const user = typeof record.user === "string" ? record.user.trim() : "";
        const pass = typeof record.pass === "string" ? record.pass : "";
        const from = typeof record.from === "string" ? record.from.trim() : "";

        if (!host || !port || !user || !pass || !from) {
            return null;
        }

        const secure = parseBooleanValue(record.secure, port === 465);
        const rejectUnauthorized = parseBooleanValue(record.rejectUnauthorized, true);

        return {
            host,
            port,
            secure,
            user,
            pass,
            from,
            rejectUnauthorized,
            source: "settings",
        };
    } catch {
        return null;
    }
}

function parseSmtpConfigFromEnv(env: LocalEnv): ResolvedSmtpConfig | null {
    const host = env.SMTP_HOST?.trim() ?? "";
    const port = parsePortValue(env.SMTP_PORT, 587);
    const user = env.SMTP_USER?.trim() ?? "";
    const pass = env.SMTP_PASS ?? "";
    const from = env.SMTP_FROM?.trim() ?? "";

    if (!host || !port || !user || !pass || !from) {
        return null;
    }

    const secure = parseBooleanValue(env.SMTP_SECURE, port === 465);
    const rejectUnauthorized = parseBooleanValue(env.SMTP_TLS_REJECT_UNAUTHORIZED, true);

    return {
        host,
        port,
        secure,
        user,
        pass,
        from,
        rejectUnauthorized,
        source: "env",
    };
}

export function setRuntimeSmtpConfigOverride(
    config: RuntimeSmtpConfigInput | null,
): ResolvedSmtpConfig | null {
    if (!config) {
        globalForSmtp.__snappystripRuntimeSmtpConfig = null;
        resetEmailTransport();
        return null;
    }

    const host = config.host.trim();
    const port = parsePortValue(config.port, 587);
    const user = config.user.trim();
    const pass = config.pass;
    const from = config.from.trim();

    if (!host || !port || !user || !pass || !from) {
        throw new Error("Incomplete SMTP configuration.");
    }

    const normalized: ResolvedSmtpConfig = {
        host,
        port,
        secure: Boolean(config.secure),
        user,
        pass,
        from,
        rejectUnauthorized: config.rejectUnauthorized !== false,
        source: "keychain",
    };

    globalForSmtp.__snappystripRuntimeSmtpConfig = normalized;
    resetEmailTransport();
    return { ...normalized };
}

export function getRuntimeSmtpConfigOverride(): ResolvedSmtpConfig | null {
    const stored = globalForSmtp.__snappystripRuntimeSmtpConfig;
    return stored ? { ...stored } : null;
}

export function resolveSmtpConfig(env: LocalEnv = process.env): ResolvedSmtpConfig | null {
    return (
        getRuntimeSmtpConfigOverride()
        ?? parseSmtpConfigFromSettings(env)
        ?? parseSmtpConfigFromEnv(env)
    );
}

export function isSmtpConfigured(env: LocalEnv = process.env): boolean {
    return resolveSmtpConfig(env) !== null;
}

export function getSmtpConfigSummary(env: LocalEnv = process.env): SmtpConfigSummary {
    const config = resolveSmtpConfig(env);

    if (!config) {
        return {
            configured: false,
            source: "none",
            host: null,
            port: null,
            secure: false,
            user: null,
            from: null,
            rejectUnauthorized: true,
            hasCredentials: false,
        };
    }

    return {
        configured: true,
        source: config.source,
        host: config.host,
        port: config.port,
        secure: config.secure,
        user: config.user,
        from: config.from,
        rejectUnauthorized: config.rejectUnauthorized,
        hasCredentials: Boolean(config.user && config.pass),
    };
}

export async function verifySmtpConnection(
    config?: RuntimeSmtpConfigInput | ResolvedSmtpConfig | null,
    env: LocalEnv = process.env,
): Promise<void> {
    const resolved = config ?? resolveSmtpConfig(env);

    if (!resolved) {
        throw new Error("Missing SMTP configuration.");
    }

    const transporter = nodemailer.createTransport({
        host: resolved.host,
        port: resolved.port,
        secure: resolved.secure,
        connectionTimeout: 8_000,
        greetingTimeout: 8_000,
        socketTimeout: 10_000,
        auth: {
            user: resolved.user,
            pass: resolved.pass,
        },
        tls: {
            rejectUnauthorized: resolved.rejectUnauthorized,
        },
    });

    try {
        await transporter.verify();
    } finally {
        try {
            transporter.close();
        } catch {
            // Ignore transport close errors after verification.
        }
    }
}

function getTransportFingerprint(config: ResolvedSmtpConfig): string {
    return JSON.stringify([
        config.host,
        config.port,
        config.secure,
        config.user,
        config.pass,
        config.rejectUnauthorized,
    ]);
}

export function resetEmailTransport(): void {
    if (!cachedTransport) return;
    const previous = cachedTransport.transporter;
    cachedTransport = null;
    try {
        previous.close();
    } catch {
        // Ignore transport close errors during reset.
    }
}

function getEmailTransport(config: ResolvedSmtpConfig): nodemailer.Transporter {
    const fingerprint = getTransportFingerprint(config);

    if (cachedTransport && cachedTransport.fingerprint === fingerprint) {
        return cachedTransport.transporter;
    }

    resetEmailTransport();

    const transporter = nodemailer.createTransport({
        host: config.host,
        port: config.port,
        secure: config.secure,
        pool: true,
        maxConnections: 2,
        maxMessages: 20,
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 60_000,
        auth: {
            user: config.user,
            pass: config.pass,
        },
        tls: {
            rejectUnauthorized: config.rejectUnauthorized,
        },
    });

    cachedTransport = { fingerprint, transporter };
    return transporter;
}

function escapeHtml(value: string) {
    return value
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

function formatExpiry(expiresAt: string, deviceTimeZone?: string) {
    const date = new Date(expiresAt);
    const options: Intl.DateTimeFormatOptions = {
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        timeZoneName: "short",
        ...(deviceTimeZone ? { timeZone: deviceTimeZone } : {}),
    };

    try {
        return new Intl.DateTimeFormat("en-US", options).format(date);
    } catch {
        return new Intl.DateTimeFormat("en-US", {
            ...options,
            timeZone: "UTC",
        }).format(date);
    }
}

export function getEmailSubject({
    hasImage,
    hasVideo,
}: {
    hasImage: boolean;
    hasVideo: boolean;
}): string {
    if (hasImage && hasVideo) {
        return `Your ${BRAND_NAME} photo + video are ready!`;
    }

    if (hasVideo) {
        return `Your ${BRAND_NAME} video is ready!`;
    }

    return `Your ${BRAND_NAME} photo is ready!`;
}

function buildEmailHtml({
    attachmentFilename,
    videoAttachmentFilename,
    imageDownloadUrl,
    videoDownloadUrl,
    stripMode,
    includeHeaderCid = true,
}: {
    homeUrl: string;
    attachmentFilename?: string;
    videoAttachmentFilename?: string;
    imageDownloadUrl?: string;
    videoDownloadUrl?: string;
    formattedVideoExpiry?: string;
    stripMode?: EmailStripMode;
    includeHeaderCid?: boolean;
}) {
    const safeHomeUrl = escapeHtml(SNAP_AGAIN_URL);
    const safeImageUrl = imageDownloadUrl ? escapeHtml(imageDownloadUrl) : "";
    const safeVideoUrl = videoDownloadUrl ? escapeHtml(videoDownloadUrl) : "";
    const safeFilename = attachmentFilename ? escapeHtml(attachmentFilename) : "";
    const safeVideoFilename = videoAttachmentFilename ? escapeHtml(videoAttachmentFilename) : "";
    const hasImageAttachment = Boolean(attachmentFilename);
    const hasVideoAttachment = Boolean(videoAttachmentFilename);
    const hasVideoLink = Boolean(videoDownloadUrl) && !hasVideoAttachment;
    const stripWidth = EMAIL_STRIP_WIDTHS[stripMode ?? "Standard 4"];

    const imageDownloadButton = safeImageUrl
        ? `
                        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;border-collapse:separate;">
                            <tr>
                                <td height="40" align="center" bgcolor="#3d568f" style="height:40px;background:#3d568f;border:1px solid #3d3538;border-radius:8px;box-shadow:4px 4px 0 #3d568f,inset -2px -2px 4px rgba(0,0,0,.25);">
                                    <a href="${safeImageUrl}" target="_blank" style="display:block;padding:4px 8px;color:#ffffff;font-family:'Happy School','Comic Sans MS','Arial Rounded MT Bold',Arial,sans-serif;font-size:16px;font-weight:400;line-height:30px;text-align:center;text-decoration:none;-webkit-text-stroke:1px #4f4448;">Download Image</a>
                                </td>
                            </tr>
                        </table>`
        : "";

    const attachmentCard = hasImageAttachment
        ? `
            <table role="presentation" width="300" align="center" cellspacing="0" cellpadding="0" border="0" style="width:300px;max-width:100%;margin:0 auto 24px;border-collapse:separate;">
                <tr>
                    <td valign="middle" align="center" style="padding:28px 23px;border:1px solid #3d3538;border-radius:8px;text-align:center;">
                        <img src="cid:${ATTACHMENT_CID}" alt="Your attached SnappyStrip photo strip" width="${stripWidth}" style="display:block;width:${stripWidth}px;max-width:100%;height:auto;margin:0 auto 24px;">
                        ${imageDownloadButton}
                        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;margin-top:${safeImageUrl ? "24px" : "0"};border-collapse:separate;">
                            <tr>
                                <td height="23" align="center" bgcolor="#f2dddc" style="height:23px;background:#f2dddc;border-radius:8px;color:#3d3538;font-family:'Quicksand','Trebuchet MS',Arial,sans-serif;font-size:12px;font-weight:400;line-height:23px;text-align:center;">
                                    Attached: ${safeFilename}
                                </td>
                            </tr>
                        </table>
                    </td>
                </tr>
            </table>`
        : "";

    const videoCard = hasVideoAttachment
        ? `
            <table role="presentation" width="300" align="center" cellspacing="0" cellpadding="0" border="0" style="width:300px;max-width:100%;margin:0 auto 24px;border-collapse:separate;">
                <tr>
                    <td valign="top" align="center" style="padding:28px 23px;border:1px solid #3d3538;border-radius:8px;text-align:center;">
                        <p style="margin:0;color:#3d568f;font-family:'Quicksand','Trebuchet MS',Arial,sans-serif;font-size:16px;font-weight:700;line-height:20px;">Your video is ready too!</p>
                        <p style="margin:12px 0 0;color:#3d3538;font-family:'Quicksand','Trebuchet MS',Arial,sans-serif;font-size:12px;font-weight:700;line-height:16px;">Your captured video is attached directly<br>to this email so you can save and watch<br>it anytime.</p>
                        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;margin-top:16px;border-collapse:separate;">
                            <tr>
                                <td height="23" align="center" bgcolor="#f2dddc" style="height:23px;background:#f2dddc;border-radius:8px;color:#3d3538;font-family:'Quicksand','Trebuchet MS',Arial,sans-serif;font-size:12px;font-weight:400;line-height:23px;text-align:center;">
                                    Attached: ${safeVideoFilename}
                                </td>
                            </tr>
                        </table>
                    </td>
                </tr>
            </table>`
        : hasVideoLink
            ? `
            <table role="presentation" width="300" align="center" cellspacing="0" cellpadding="0" border="0" style="width:300px;max-width:100%;margin:0 auto 24px;border-collapse:separate;">
                <tr>
                    <td height="221" valign="top" align="center" style="height:221px;padding:34px 23px 0;border:1px solid #3d3538;border-radius:8px;text-align:center;">
                        <p style="margin:0;color:#3d3538;font-family:'Quicksand','Trebuchet MS',Arial,sans-serif;font-size:16px;font-weight:700;line-height:20px;">Your video is ready too!</p>
                        <p style="margin:12px 0 0;color:#3d3538;font-family:'Quicksand','Trebuchet MS',Arial,sans-serif;font-size:12px;font-weight:700;line-height:16px;">Click below to download your captured<br>video.</p>
                        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;margin-top:12px;border-collapse:separate;">
                            <tr>
                                <td height="40" align="center" bgcolor="#3d568f" style="height:40px;background:#3d568f;border:1px solid #3d3538;border-radius:8px;box-shadow:4px 4px 0 #3d568f,inset -2px -2px 4px rgba(0,0,0,.25);">
                                    <a href="${safeVideoUrl}" target="_blank" style="display:block;padding:4px 8px;color:#ffffff;font-family:'Happy School','Comic Sans MS','Arial Rounded MT Bold',Arial,sans-serif;font-size:16px;font-weight:400;line-height:30px;text-align:center;text-decoration:none;-webkit-text-stroke:1px #4f4448;">Download Video</a>
                                </td>
                            </tr>
                        </table>
                        <p style="margin:12px 0 0;color:#3d3538;font-family:'Quicksand','Trebuchet MS',Arial,sans-serif;font-size:12px;font-weight:700;line-height:16px;">
                            Not working? <a href="${safeVideoUrl}" target="_blank" style="color:#3d3538;text-decoration:underline;">Open video link</a>
                        </p>
                    </td>
                </tr>
            </table>`
            : "";

    const noticeCopy = hasImageAttachment && hasVideoAttachment
        ? "Your attached photo strip and video do not expire.<br>Once they reach your inbox, they&rsquo;re yours to<br>keep."
        : hasVideoAttachment
            ? "Your attached video does not expire.<br>Once it reaches your inbox, it&rsquo;s yours to<br>keep."
            : "Your attached photo strip does not expire.<br>Once it reaches your inbox, it&rsquo;s yours to<br>keep.";

    const attachmentNotice = hasImageAttachment || hasVideoAttachment
        ? `
            <table role="presentation" width="300" align="center" cellspacing="0" cellpadding="0" border="0" style="width:300px;max-width:100%;margin:0 auto 24px;border-collapse:separate;">
                <tr>
                    <td height="72" valign="middle" bgcolor="#ffffff" style="height:72px;padding:0 13px;background:#ffffff;border:1px solid #3d3538;border-radius:8px;">
                        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                            <tr>
                                <td width="30" valign="middle" style="width:30px;color:#3d568f;font-family:Arial,sans-serif;font-size:24px;line-height:24px;">&#9432;</td>
                                <td valign="middle" style="color:#3d568f;font-family:'Quicksand','Trebuchet MS',Arial,sans-serif;font-size:12px;font-weight:700;line-height:16px;text-align:left;">
                                    ${noticeCopy}
                                </td>
                            </tr>
                        </table>
                    </td>
                </tr>
            </table>`
        : "";

    const headerRow = includeHeaderCid
        ? `
                    <tr>
                        <td>
                            <img src="cid:${HEADER_CID}" alt="" width="352" style="display:block;width:100%;height:auto;margin:0;">
                        </td>
                    </tr>`
        : "";

    return `<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <meta name="x-apple-disable-message-reformatting">
    <title>${BRAND_NAME}</title>
    <style>
        @import url('https://fonts.googleapis.com/css2?family=Quicksand:wght@400;700&display=swap');
        @font-face {
            font-family:'Happy School';
            font-style:normal;
            font-weight:400;
            src:url('https://www.snappystrip.app/fonts/HappySchool.ttf') format('truetype');
        }
        html, body, table, td, p, a { -webkit-text-size-adjust:100%; -ms-text-size-adjust:100%; }
        table, td { mso-table-lspace:0pt; mso-table-rspace:0pt; }
        img { border:0; outline:none; text-decoration:none; -ms-interpolation-mode:bicubic; }
        @media only screen and (max-width:411px) {
            .email-shell { width:85.44% !important; }
            .email-body { padding-left:6.82% !important; padding-right:6.82% !important; }
        }
    </style>
</head>
<body style="margin:0;padding:0;background:#fbe6ee;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">Your ${BRAND_NAME} is ready!</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;background-color:#fbe6ee;background-image:repeating-linear-gradient(90deg,#f9dde5 0,#f9dde5 33px,#fbe6ee 33px,#fbe6ee 49px);">
        <tr>
            <td align="center" style="padding:32px 0;">
                <table role="presentation" width="352" cellspacing="0" cellpadding="0" border="0" class="email-shell" style="width:352px;max-width:352px;border-collapse:separate;">${headerRow}
                    <tr>
                        <td align="center" bgcolor="#fdfdf5" class="email-body" style="padding:35px 24px 44px;background:#fdfdf5;border-radius:${includeHeaderCid ? "0 0 8px 8px" : "8px"};">
                            <h1 style="margin:0;color:#3d568f;font-family:'Happy School','Comic Sans MS','Arial Rounded MT Bold',Arial,sans-serif;font-size:24px;font-weight:400;line-height:32px;">Your Snappystrip</h1>
                            <p style="margin:28px 0 40px;color:#7a5365;font-family:'Quicksand','Trebuchet MS',Arial,sans-serif;font-size:14px;font-weight:700;line-height:20px;text-align:center;">Say hello to your new favorite moment!<br>Save it, share it, and keep the fun going!</p>

                            ${attachmentCard}
                            ${videoCard}
                            ${attachmentNotice}

                            <p style="margin:0 0 24px;color:#3d568f;font-family:'Quicksand','Trebuchet MS',Arial,sans-serif;font-size:12px;font-weight:700;line-height:16px;text-align:center;">Ready for another round?</p>
                            <table role="presentation" width="300" align="center" cellspacing="0" cellpadding="0" border="0" style="width:300px;max-width:100%;margin:0 auto;border-collapse:separate;">
                                <tr>
                                    <td height="40" align="center" bgcolor="#FABAC8" style="height:40px;background:#FABAC8;border:1px solid #3d3538;border-radius:8px;box-shadow:4px 4px 0 #3d568f,inset -2px -2px 4px rgba(0,0,0,.25);">
                                        <a href="${safeHomeUrl}" target="_blank" style="display:block;padding:4px 8px;color:#ffffff;font-family:'Happy School','Comic Sans MS','Arial Rounded MT Bold',Arial,sans-serif;font-size:16px;font-weight:400;line-height:30px;text-align:center;text-decoration:none;-webkit-text-stroke:1px #4f4448;">Snap Another Strip</a>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>`;
}

function buildEmailText({
    attachmentFilename,
    videoAttachmentFilename,
    videoDownloadUrl,
    formattedVideoExpiry,
}: {
    homeUrl: string;
    attachmentFilename?: string;
    videoAttachmentFilename?: string;
    videoDownloadUrl?: string;
    formattedVideoExpiry?: string;
}) {
    const parts: string[] = [];

    if (attachmentFilename && videoAttachmentFilename) {
        parts.push(
            `Your photo strip is attached as ${attachmentFilename} and your video is attached as ${videoAttachmentFilename}. The attachments do not expire.`,
        );
    } else if (attachmentFilename) {
        parts.push(
            `Your photo strip is attached as ${attachmentFilename}. The attachment does not expire.`,
        );
    } else if (videoAttachmentFilename) {
        parts.push(
            `Your video is attached as ${videoAttachmentFilename}. The attachment does not expire.`,
        );
    }

    if (!videoAttachmentFilename && videoDownloadUrl && formattedVideoExpiry) {
        parts.push(
            `Download your video: ${videoDownloadUrl}\nVideo link expires: ${formattedVideoExpiry}`,
        );
    }

    const bodySection = parts.length > 0 ? `${parts.join("\n\n")}\n\n` : "";

    return `${BRAND_NAME}\n\nYour photo booth moment is ready!\n\n${bodySection}Snap another strip: ${SNAP_AGAIN_URL}`;
}

async function getHeaderAttachment(): Promise<Mail.Attachment | null> {
    if (cachedHeaderAttachment) {
        return cachedHeaderAttachment;
    }

    if (!headerAttachmentInFlight) {
        headerAttachmentInFlight = readFile(join(process.cwd(), "public", "ui", "email-asset.png"))
            .then((content): Mail.Attachment => {
                const attachment: Mail.Attachment = {
                    filename: "snappystrip-email-header.png",
                    content,
                    contentType: "image/png",
                    cid: HEADER_CID,
                    contentDisposition: "inline",
                };
                cachedHeaderAttachment = attachment;
                return attachment;
            })
            .catch(() => null)
            .finally(() => {
                headerAttachmentInFlight = null;
            });
    }

    return headerAttachmentInFlight;
}

export type DirectMediaEmailAttachment = {
    content: Buffer;
    filename: string;
    mimeType: string;
};

export type SendDirectMediaEmailInput = {
    to: string;
    subject?: string;
    image?: DirectMediaEmailAttachment | null;
    video?: DirectMediaEmailAttachment | null;
    stripMode?: EmailStripMode;
    env?: LocalEnv;
    smtpConfig?: ResolvedSmtpConfig;
};

export async function buildDirectMediaMailOptions({
    to,
    from,
    subject,
    image,
    video,
    stripMode,
}: {
    to: string;
    from: string;
    subject?: string;
    image?: DirectMediaEmailAttachment | null;
    video?: DirectMediaEmailAttachment | null;
    stripMode?: EmailStripMode;
}): Promise<Mail.Options> {
    if (!image && !video) {
        throw new Error("At least one media attachment is required.");
    }

    const headerAttachment = await getHeaderAttachment();
    const attachments: Mail.Attachment[] = [];

    if (headerAttachment) {
        attachments.push(headerAttachment);
    }

    if (image) {
        attachments.push({
            filename: image.filename,
            content: image.content,
            contentType: image.mimeType,
            cid: ATTACHMENT_CID,
            contentDisposition: "attachment",
        });
    }

    if (video) {
        attachments.push({
            filename: video.filename,
            content: video.content,
            contentType: video.mimeType,
            contentDisposition: "attachment",
        });
    }

    const resolvedSubject = subject?.trim()
        || getEmailSubject({
            hasImage: Boolean(image),
            hasVideo: Boolean(video),
        });
    const content = {
        homeUrl: SNAP_AGAIN_URL,
        attachmentFilename: image?.filename,
        videoAttachmentFilename: video?.filename,
        stripMode,
        includeHeaderCid: Boolean(headerAttachment),
    };

    return {
        from,
        to,
        subject: resolvedSubject,
        text: buildEmailText(content),
        html: buildEmailHtml(content),
        attachments,
    } satisfies Mail.Options;
}

export async function sendDirectMediaAttachmentsEmail(
    input: SendDirectMediaEmailInput,
): Promise<string> {
    const config = input.smtpConfig ?? resolveSmtpConfig(input.env ?? process.env);

    if (!config) {
        throw new Error("Missing SMTP configuration.");
    }

    const mailOptions = await buildDirectMediaMailOptions({
        to: input.to,
        from: config.from,
        subject: input.subject,
        image: input.image,
        video: input.video,
        stripMode: input.stripMode,
    });

    try {
        const message = await getEmailTransport(config).sendMail(mailOptions);
        return message.messageId;
    } catch (error) {
        // Reset pooled transport on delivery error so stale offline/broken sockets are never reused.
        resetEmailTransport();
        throw error;
    }
}

export async function sendImageAttachmentEmail({
    to,
    image,
    filename,
    mimeType,
    video,
    deviceTimeZone,
    imageDownloadUrl,
    videoDownloadUrl,
    videoExpiresAt,
    stripMode,
    env = process.env,
}: {
    to: string;
    image: Buffer;
    filename: string;
    mimeType: string;
    video?: DirectMediaEmailAttachment | null;
    homeUrl?: string;
    deviceTimeZone?: string;
    imageDownloadUrl?: string;
    videoDownloadUrl?: string;
    videoExpiresAt?: string;
    stripMode?: EmailStripMode;
    env?: LocalEnv;
}) {
    const config = resolveSmtpConfig(env);

    if (!config) {
        throw new Error("Missing SMTP configuration.");
    }

    if (video || (!imageDownloadUrl && !videoDownloadUrl)) {
        return sendDirectMediaAttachmentsEmail({
            to,
            image: { content: image, filename, mimeType },
            video,
            stripMode,
            smtpConfig: config,
        });
    }

    const headerAttachment = await getHeaderAttachment();
    const hasVideoLink = Boolean(videoDownloadUrl && videoExpiresAt);
    const formattedVideoExpiry = videoExpiresAt
        ? formatExpiry(videoExpiresAt, deviceTimeZone)
        : undefined;
    const content = {
        homeUrl: SNAP_AGAIN_URL,
        attachmentFilename: filename,
        imageDownloadUrl,
        videoDownloadUrl: hasVideoLink ? videoDownloadUrl : undefined,
        formattedVideoExpiry: hasVideoLink ? formattedVideoExpiry : undefined,
        stripMode,
        includeHeaderCid: Boolean(headerAttachment),
    };
    const attachments: Mail.Attachment[] = [
        ...(headerAttachment ? [headerAttachment] : []),
        {
            filename,
            content: image,
            contentType: mimeType,
            cid: ATTACHMENT_CID,
            contentDisposition: "attachment",
        },
    ];

    try {
        const message = await getEmailTransport(config).sendMail({
            from: config.from,
            to,
            subject: getEmailSubject({ hasImage: true, hasVideo: hasVideoLink }),
            text: buildEmailText(content),
            html: buildEmailHtml(content),
            attachments,
        } satisfies Mail.Options);

        return message.messageId;
    } catch (error) {
        resetEmailTransport();
        throw error;
    }
}

export async function sendVideoLinkEmail({
    to,
    downloadUrl,
    expiresAt,
    deviceTimeZone,
    env = process.env,
}: {
    to: string;
    downloadUrl: string;
    expiresAt: string;
    homeUrl?: string;
    deviceTimeZone?: string;
    env?: LocalEnv;
}) {
    const config = resolveSmtpConfig(env);

    if (!config) {
        throw new Error("Missing SMTP configuration.");
    }

    const headerAttachment = await getHeaderAttachment();
    const content = {
        homeUrl: SNAP_AGAIN_URL,
        videoDownloadUrl: downloadUrl,
        formattedVideoExpiry: formatExpiry(expiresAt, deviceTimeZone),
        includeHeaderCid: Boolean(headerAttachment),
    };

    try {
        const message = await getEmailTransport(config).sendMail({
            from: config.from,
            to,
            subject: getEmailSubject({ hasImage: false, hasVideo: true }),
            text: buildEmailText(content),
            html: buildEmailHtml(content),
            attachments: headerAttachment ? [headerAttachment] : [],
        } satisfies Mail.Options);

        return message.messageId;
    } catch (error) {
        resetEmailTransport();
        throw error;
    }
}
