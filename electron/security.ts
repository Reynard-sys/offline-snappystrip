import type { Session, WebPreferences } from "electron";

export function createHardenedWebPreferences(
    preloadPath: string,
    extra: Partial<WebPreferences> = {},
): WebPreferences {
    return {
        preload: preloadPath,
        contextIsolation: true,
        sandbox: true,
        nodeIntegration: false,
        nodeIntegrationInWorker: false,
        nodeIntegrationInSubFrames: false,
        webviewTag: false,
        webSecurity: true,
        allowRunningInsecureContent: false,
        experimentalFeatures: false,
        backgroundThrottling: false,
        ...extra,
    };
}

export const ALLOWED_DESKTOP_PERMISSIONS = new Set<string>([
    "media",
    "fullscreen",
    "clipboard-sanitized-write",
]);

const PRINT_JOB_PATH_PATTERN = /^\/print\/[a-zA-Z0-9_-]{4,128}$/;

export function parseUrlSafe(rawUrl: string): URL | null {
    try {
        return new URL(rawUrl);
    } catch {
        return null;
    }
}

export function isAllowedAppOrigin(rawUrl: string, allowedOrigin: string): boolean {
    const parsed = parseUrlSafe(rawUrl);
    return parsed !== null && parsed.origin === allowedOrigin;
}

export function isAuthorizedSettingsSender(options: {
    senderWebContentsId: number;
    settingsWebContentsId: number | null | undefined;
    senderUrl: string;
    expectedSettingsUrl: string;
}): boolean {
    if (
        typeof options.settingsWebContentsId !== "number"
        || options.senderWebContentsId !== options.settingsWebContentsId
    ) {
        return false;
    }

    const senderParsed = parseUrlSafe(options.senderUrl);
    const expectedParsed = parseUrlSafe(options.expectedSettingsUrl);
    if (!senderParsed || !expectedParsed) {
        return false;
    }

    return (
        senderParsed.protocol === "file:"
        && expectedParsed.protocol === "file:"
        && senderParsed.pathname === expectedParsed.pathname
    );
}

export function isAllowedPrintWindowUrl(rawUrl: string, allowedOrigin: string): boolean {
    const parsed = parseUrlSafe(rawUrl);
    if (!parsed || parsed.origin !== allowedOrigin) {
        return false;
    }
    return PRINT_JOB_PATH_PATTERN.test(parsed.pathname);
}

export function isAllowedExternalUrl(rawUrl: string): boolean {
    const parsed = parseUrlSafe(rawUrl);
    if (!parsed) return false;
    return parsed.protocol === "https:";
}

export function buildDesktopCspHeader(): string {
    return [
        "default-src 'self'",
        // Next.js App Router emits inline RSC bootstrap scripts; keep 'unsafe-eval' strictly forbidden.
        "script-src 'self' 'unsafe-inline'",
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob:",
        "media-src 'self' data: blob:",
        "font-src 'self' data:",
        "connect-src 'self' data: blob:",
        "worker-src 'self' blob:",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "frame-ancestors 'self'",
    ].join("; ");
}

export type MediaAccessRequester = (mediaType: "camera" | "microphone") => Promise<boolean>;
export type MediaAccessStatusChecker = (mediaType: "camera" | "microphone") => string;

export type SessionSecurityOptions = {
    session: Session;
    allowedOrigin: string;
    platform?: NodeJS.Platform;
    getMediaAccessStatus?: MediaAccessStatusChecker;
    askForMediaAccess?: MediaAccessRequester;
    logger?: Pick<Console, "warn" | "error">;
};

export async function resolveMediaPermissionGrant(options: {
    mediaTypes?: readonly string[];
    platform: NodeJS.Platform;
    getMediaAccessStatus?: MediaAccessStatusChecker;
    askForMediaAccess?: MediaAccessRequester;
}): Promise<boolean> {
    if (options.platform !== "darwin" || !options.getMediaAccessStatus || !options.askForMediaAccess) {
        return true;
    }

    const requestedTypes = options.mediaTypes && options.mediaTypes.length > 0
        ? options.mediaTypes
        : ["video"];

    for (const mediaType of requestedTypes) {
        const macTarget: "camera" | "microphone" | null =
            mediaType === "video"
                ? "camera"
                : mediaType === "audio"
                    ? "microphone"
                    : null;

        if (!macTarget) continue;

        const status = options.getMediaAccessStatus(macTarget);
        if (status === "granted") {
            continue;
        }
        if (status === "denied" || status === "restricted") {
            return false;
        }
        const granted = await options.askForMediaAccess(macTarget);
        if (!granted) {
            return false;
        }
    }

    return true;
}

export function configureSessionSecurity(options: SessionSecurityOptions): void {
    const {
        session,
        allowedOrigin,
        platform = process.platform,
        getMediaAccessStatus,
        askForMediaAccess,
        logger = console,
    } = options;

    const cspHeader = buildDesktopCspHeader();

    session.webRequest.onHeadersReceived((details, callback) => {
        if (!isAllowedAppOrigin(details.url, allowedOrigin)) {
            callback({ responseHeaders: details.responseHeaders });
            return;
        }

        const responseHeaders: Record<string, string[]> = {};
        if (details.responseHeaders) {
            for (const [headerName, headerValue] of Object.entries(details.responseHeaders)) {
                if (headerName.toLowerCase() === "content-security-policy") {
                    continue;
                }
                responseHeaders[headerName] = headerValue;
            }
        }

        responseHeaders["Content-Security-Policy"] = [cspHeader];
        callback({ responseHeaders });
    });

    session.setPermissionRequestHandler((webContents, permission, callback, details) => {
        const currentUrl = webContents.getURL();
        const requestingUrl = details.requestingUrl || currentUrl;

        if (!isAllowedAppOrigin(requestingUrl, allowedOrigin)) {
            logger.warn(
                `[snappystrip:security] Denied permission "${permission}" from non-app origin: ${requestingUrl}`,
            );
            callback(false);
            return;
        }

        if (!ALLOWED_DESKTOP_PERMISSIONS.has(permission)) {
            logger.warn(`[snappystrip:security] Denied disallowed permission "${permission}"`);
            callback(false);
            return;
        }

        if (permission === "media") {
            const mediaTypes = "mediaTypes" in details && Array.isArray(details.mediaTypes)
                ? details.mediaTypes
                : undefined;

            void resolveMediaPermissionGrant({
                mediaTypes,
                platform,
                getMediaAccessStatus,
                askForMediaAccess,
            })
                .then((granted) => callback(granted))
                .catch((error) => {
                    logger.error("[snappystrip:security] Media permission check failed:", error);
                    callback(false);
                });
            return;
        }

        callback(true);
    });

    session.setPermissionCheckHandler((_webContents, permission, requestingOrigin, details) => {
        const originToCheck = requestingOrigin || details.securityOrigin || "";
        if (!isAllowedAppOrigin(originToCheck, allowedOrigin)) {
            return false;
        }

        if (!ALLOWED_DESKTOP_PERMISSIONS.has(permission)) {
            return false;
        }

        if (permission === "media" && platform === "darwin" && getMediaAccessStatus) {
            const mediaType = details.mediaType;
            if (mediaType === "video") {
                const status = getMediaAccessStatus("camera");
                return status !== "denied" && status !== "restricted";
            }
            if (mediaType === "audio") {
                const status = getMediaAccessStatus("microphone");
                return status !== "denied" && status !== "restricted";
            }
        }

        return true;
    });

    // Standard UVC webcams and Continuity Camera use AVFoundation/mediaDevices, not WebUSB/WebHID.
    session.setDevicePermissionHandler(() => false);
}
