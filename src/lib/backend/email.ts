import nodemailer from "nodemailer";
import type Mail from "nodemailer/lib/mailer";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

let transport: nodemailer.Transporter | null = null;
let headerAttachmentPromise: Promise<Mail.Attachment> | null = null;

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

function getEmailTransport() {
    if (!transport) {
        const host = process.env.SMTP_HOST;
        const port = Number(process.env.SMTP_PORT ?? 587);
        const user = process.env.SMTP_USER;
        const pass = process.env.SMTP_PASS;

        if (!host || !user || !pass) {
            throw new Error("Missing SMTP environment variables.");
        }

        transport = nodemailer.createTransport({
            host,
            port,
            secure: port === 465,
            pool: true,
            maxConnections: 2,
            maxMessages: 20,
            auth: {
                user,
                pass,
            },
        });
    }

    return transport;
}

function getSender() {
    const from = process.env.SMTP_FROM;

    if (!from) {
        throw new Error("Missing SMTP_FROM.");
    }

    return from;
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

function buildEmailHtml({
    attachmentFilename,
    imageDownloadUrl,
    videoDownloadUrl,
    stripMode,
}: {
    homeUrl: string;
    attachmentFilename?: string;
    imageDownloadUrl?: string;
    videoDownloadUrl?: string;
    formattedVideoExpiry?: string;
    stripMode?: EmailStripMode;
}) {
    const safeHomeUrl = escapeHtml(SNAP_AGAIN_URL);
    const safeImageUrl = imageDownloadUrl
        ? escapeHtml(imageDownloadUrl)
        : `cid:${ATTACHMENT_CID}`;
    const safeVideoUrl = videoDownloadUrl ? escapeHtml(videoDownloadUrl) : "";
    const safeFilename = attachmentFilename ? escapeHtml(attachmentFilename) : "";
    const hasAttachment = Boolean(attachmentFilename);
    const hasVideo = Boolean(videoDownloadUrl);
    const stripWidth = EMAIL_STRIP_WIDTHS[stripMode ?? "Standard 4"];

    const attachmentCard = hasAttachment
        ? `
            <table role="presentation" width="300" align="center" cellspacing="0" cellpadding="0" border="0" style="width:300px;max-width:100%;margin:0 auto 24px;border-collapse:separate;">
                <tr>
                    <td height="595" valign="middle" align="center" style="height:595px;padding:0 23px;border:1px solid #3d3538;border-radius:8px;text-align:center;">
                        <img src="cid:${ATTACHMENT_CID}" alt="Your attached SnappyStrip photo strip" width="${stripWidth}" style="display:block;width:${stripWidth}px;max-width:100%;height:auto;margin:0 auto 24px;">
                        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;border-collapse:separate;">
                            <tr>
                                <td height="40" align="center" bgcolor="#3d568f" style="height:40px;background:#3d568f;border:1px solid #3d3538;border-radius:8px;box-shadow:4px 4px 0 #3d568f,inset -2px -2px 4px rgba(0,0,0,.25);">
                                    <a href="${safeImageUrl}" target="_blank" style="display:block;padding:4px 8px;color:#ffffff;font-family:'Happy School','Comic Sans MS','Arial Rounded MT Bold',Arial,sans-serif;font-size:16px;font-weight:400;line-height:30px;text-align:center;text-decoration:none;-webkit-text-stroke:1px #4f4448;">Download Image</a>
                                </td>
                            </tr>
                        </table>
                        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;margin-top:24px;border-collapse:separate;">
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

    const videoCard = hasVideo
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

    const attachmentNotice = hasAttachment
        ? `
            <table role="presentation" width="300" align="center" cellspacing="0" cellpadding="0" border="0" style="width:300px;max-width:100%;margin:0 auto 24px;border-collapse:separate;">
                <tr>
                    <td height="72" valign="middle" bgcolor="#ffffff" style="height:72px;padding:0 13px;background:#ffffff;border:1px solid #3d3538;border-radius:8px;">
                        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                            <tr>
                                <td width="30" valign="middle" style="width:30px;color:#3d568f;font-family:Arial,sans-serif;font-size:24px;line-height:24px;">&#9432;</td>
                                <td valign="middle" style="color:#3d568f;font-family:'Quicksand','Trebuchet MS',Arial,sans-serif;font-size:12px;font-weight:700;line-height:16px;text-align:left;">
                                    Your attached photo strip does not expire.<br>Once it reaches your inbox, it&rsquo;s yours to<br>keep.
                                </td>
                            </tr>
                        </table>
                    </td>
                </tr>
            </table>`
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
                <table role="presentation" width="352" cellspacing="0" cellpadding="0" border="0" class="email-shell" style="width:352px;max-width:352px;border-collapse:separate;">
                    <tr>
                        <td>
                            <img src="cid:${HEADER_CID}" alt="" width="352" style="display:block;width:100%;height:auto;margin:0;">
                        </td>
                    </tr>
                    <tr>
                        <td align="center" bgcolor="#fdfdf5" class="email-body" style="padding:35px 24px 44px;background:#fdfdf5;border-radius:0 0 8px 8px;">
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
    videoDownloadUrl,
    formattedVideoExpiry,
}: {
    homeUrl: string;
    attachmentFilename?: string;
    videoDownloadUrl?: string;
    formattedVideoExpiry?: string;
}) {
    const attachmentText = attachmentFilename
        ? `Your photo strip is attached as ${attachmentFilename}. The attachment does not expire.\n\n`
        : "";
    const videoText = videoDownloadUrl && formattedVideoExpiry
        ? `Download your video: ${videoDownloadUrl}\nVideo link expires: ${formattedVideoExpiry}\n\n`
        : "";

    return `${BRAND_NAME}\n\nYour photo booth moment is ready!\n\n${attachmentText}${videoText}Snap another strip: ${SNAP_AGAIN_URL}`;
}

async function getHeaderAttachment() {
    headerAttachmentPromise ??= readFile(join(process.cwd(), "public", "ui", "email-asset.png")).then((content) => ({
        filename: "snappystrip-email-header.png",
        content,
        contentType: "image/png",
        cid: HEADER_CID,
        contentDisposition: "inline" as const,
    }));

    return headerAttachmentPromise;
}

export async function sendImageAttachmentEmail({
    to,
    image,
    filename,
    mimeType,
    deviceTimeZone,
    imageDownloadUrl,
    videoDownloadUrl,
    videoExpiresAt,
    stripMode,
}: {
    to: string;
    image: Buffer;
    filename: string;
    mimeType: string;
    homeUrl: string;
    deviceTimeZone?: string;
    imageDownloadUrl: string;
    videoDownloadUrl?: string;
    videoExpiresAt?: string;
    stripMode?: EmailStripMode;
}) {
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
    };
    const message = await getEmailTransport().sendMail({
        from: getSender(),
        to,
        subject: hasVideoLink
            ? `Your ${BRAND_NAME} photo + video are ready!`
            : `Your ${BRAND_NAME} photo is ready!`,
        text: buildEmailText(content),
        html: buildEmailHtml(content),
        attachments: [
            await getHeaderAttachment(),
            {
                filename,
                content: image,
                contentType: mimeType,
                cid: ATTACHMENT_CID,
                contentDisposition: "attachment",
            },
        ],
    } satisfies Mail.Options);

    return message.messageId;
}

export async function sendVideoLinkEmail({
    to,
    downloadUrl,
    expiresAt,
    deviceTimeZone,
}: {
    to: string;
    downloadUrl: string;
    expiresAt: string;
    homeUrl: string;
    deviceTimeZone?: string;
}) {
    const content = {
        homeUrl: SNAP_AGAIN_URL,
        videoDownloadUrl: downloadUrl,
        formattedVideoExpiry: formatExpiry(expiresAt, deviceTimeZone),
    };
    const message = await getEmailTransport().sendMail({
        from: getSender(),
        to,
        subject: `Your ${BRAND_NAME} video is ready!`,
        text: buildEmailText(content),
        html: buildEmailHtml(content),
        attachments: [await getHeaderAttachment()],
    } satisfies Mail.Options);

    return message.messageId;
}
