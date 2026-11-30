import fs from "node:fs";
import path from "node:path";
import {
    app,
    clipboard,
    dialog,
    ipcMain,
    net,
    powerMonitor,
    safeStorage,
    session,
    shell,
    systemPreferences,
    type IpcMainInvokeEvent,
} from "electron";
import {
    createInternalApiInvoker,
    DEFAULT_ELECTRON_CLEANUP_INTERVAL_MS,
    DEFAULT_ELECTRON_OUTBOX_POLL_INTERVAL_MS,
    ElectronBackgroundServices,
    type InternalApiInvoker,
} from "./background-services";
import { checkLocalConnectivity } from "./connectivity";
import { LanNetworkMonitor, normalizePreferredInterface } from "./network-monitor";
import {
    configureSessionSecurity,
    isAllowedAppOrigin,
    isAuthorizedSettingsSender,
} from "./security";
import {
    DEFAULT_SERVER_BIND_HOST,
    DEFAULT_SERVER_PORT,
    EmbeddedNextServerManager,
    resolveStandaloneDir,
    type EmbeddedServerStartResult,
} from "./server-manager";
import { resolveSmtpTestBody, SmtpVault } from "./smtp-vault";
import type {
    BoothBackupStatus,
    BoothConnectivityCheckResult,
    BoothKioskState,
    BoothOutboxJob,
    BoothOutboxStatus,
    BoothSettingsState,
    BoothSmtpConfigInput,
    BoothSmtpSummary,
    BoothWifiPlacardData,
    BoothWifiPlacardInput,
    DesktopActionResult,
    DesktopNetworkState,
    DesktopRuntimeInfo,
} from "./types";
import {
    buildPrintablePlacardHtml,
    buildWifiQrPayload,
    generateWifiQrDataUrl,
    WifiPlacardStore,
    type WifiSecurityType,
} from "./wifi-placard";
import { DesktopWindowManager } from "./window-manager";

app.setName("SnappyStrip");

let serverManager: EmbeddedNextServerManager | null = null;
let serverInfo: EmbeddedServerStartResult | null = null;
let serverOrigin = "";
let internalApi: InternalApiInvoker | null = null;
let networkMonitor: LanNetworkMonitor | null = null;
let backgroundServices: ElectronBackgroundServices | null = null;
let windowManager: DesktopWindowManager | null = null;
let smtpVault: SmtpVault | null = null;
let wifiPlacardStore: WifiPlacardStore | null = null;
let isShuttingDown = false;
let shutdownCompleted = false;

function parseEnvPositiveMs(value: string | undefined, fallback: number): number {
    const parsed = Number(value);
    if (Number.isFinite(parsed) && parsed >= 1_000) {
        return parsed;
    }
    return fallback;
}

function getErrorMessage(error: unknown, fallback: string): string {
    return error instanceof Error ? error.message : fallback;
}

function assertAuthorizedIpcSender(event: IpcMainInvokeEvent): void {
    const senderUrl = event.senderFrame?.url || event.sender.getURL();
    if (!serverOrigin || !isAllowedAppOrigin(senderUrl, serverOrigin)) {
        throw new Error("Unauthorized IPC sender origin.");
    }
}

function assertAuthorizedSettingsIpcSender(event: IpcMainInvokeEvent): void {
    const settingsWin = windowManager?.getSettingsWindow();
    const expectedSettingsUrl = windowManager?.getSettingsPageUrl() ?? "";
    const senderUrl = event.senderFrame?.url || event.sender.getURL();

    if (
        !settingsWin
        || settingsWin.isDestroyed()
        || event.sender !== settingsWin.webContents
        || !isAuthorizedSettingsSender({
            senderWebContentsId: event.sender.id,
            settingsWebContentsId: settingsWin.webContents.id,
            senderUrl,
            expectedSettingsUrl,
        })
    ) {
        throw new Error("Unauthorized Booth Settings IPC sender.");
    }
}

function buildRuntimeInfo(): DesktopRuntimeInfo {
    if (!serverInfo) {
        throw new Error("Embedded Next.js server is not running.");
    }

    const netState = networkMonitor?.getState() ?? null;
    return {
        serverUrl: serverInfo.localUrl,
        serverPort: serverInfo.port,
        bindHost: serverInfo.bindHost,
        lanIp: netState?.lanIp ?? null,
        lanInterface: netState?.interfaceName ?? null,
        lanBaseUrl: netState?.lanBaseUrl ?? null,
        interfaces: netState?.interfaces ?? [],
        preferredInterface: netState?.preferredInterface ?? null,
        online: netState?.online ?? net.isOnline(),
        platform: process.platform,
        arch: process.arch,
        isPackaged: app.isPackaged,
        appVersion: app.getVersion(),
    };
}

async function updatePreferredLanInterface(rawInterfaceName: unknown): Promise<DesktopNetworkState> {
    if (!networkMonitor) {
        throw new Error("Network monitor is not initialized.");
    }
    if (rawInterfaceName !== null && typeof rawInterfaceName !== "string") {
        throw new Error("interfaceName must be a string or null.");
    }
    if (typeof rawInterfaceName === "string" && rawInterfaceName.length > 64) {
        throw new Error("interfaceName is too long.");
    }

    const normalized = rawInterfaceName === null
        || rawInterfaceName.trim() === ""
        || rawInterfaceName.trim().toLowerCase() === "auto"
        ? null
        : normalizePreferredInterface(rawInterfaceName);

    if (
        rawInterfaceName !== null
        && rawInterfaceName.trim() !== ""
        && rawInterfaceName.trim().toLowerCase() !== "auto"
        && !normalized
    ) {
        throw new Error(`Invalid network interface: "${rawInterfaceName}".`);
    }

    const state = networkMonitor.setPreferredInterface(normalized, {
        skipServerSync: true,
    });
    if (internalApi) {
        const syncRes = await internalApi("POST", "/api/system/network", {
            preferredInterface: normalized,
        });
        if (!syncRes.ok) {
            throw new Error(syncRes.error ?? `Failed to persist LAN interface (HTTP ${syncRes.status}).`);
        }
    }
    return state;
}

function buildBoothSmtpSummary(serverSummary?: Record<string, unknown> | null): BoothSmtpSummary {
    const vaultSummary = smtpVault?.getSummary();
    const keychainAvailable = vaultSummary?.encryptionAvailable ?? safeStorage.isEncryptionAvailable();

    return {
        configured: Boolean(serverSummary?.configured),
        source:
            serverSummary?.source === "keychain"
            || serverSummary?.source === "settings"
            || serverSummary?.source === "env"
                ? serverSummary.source
                : "none",
        host: typeof serverSummary?.host === "string" ? serverSummary.host : vaultSummary?.host ?? null,
        port: typeof serverSummary?.port === "number" ? serverSummary.port : vaultSummary?.port ?? null,
        secure:
            typeof serverSummary?.secure === "boolean"
                ? serverSummary.secure
                : (vaultSummary?.secure ?? false),
        user: typeof serverSummary?.user === "string" ? serverSummary.user : vaultSummary?.user ?? null,
        from: typeof serverSummary?.from === "string" ? serverSummary.from : vaultSummary?.from ?? null,
        rejectUnauthorized:
            typeof serverSummary?.rejectUnauthorized === "boolean"
                ? serverSummary.rejectUnauthorized
                : (vaultSummary?.rejectUnauthorized ?? true),
        hasCredentials: Boolean(serverSummary?.hasCredentials || vaultSummary?.hasPassword),
        keychainAvailable,
        updatedAt: vaultSummary?.updatedAt ?? null,
    };
}

async function fetchOutboxStatus(): Promise<BoothOutboxStatus> {
    if (!internalApi) {
        throw new Error("Internal API is not initialized.");
    }

    const res = await internalApi("GET", "/api/email/outbox");
    if (!res.ok || !res.data || typeof res.data !== "object") {
        throw new Error(res.error ?? "Failed to read email outbox status.");
    }

    const data = res.data as Record<string, unknown>;
    const rawSummary = (data.summary && typeof data.summary === "object"
        ? data.summary
        : {}) as Record<string, unknown>;
    const rawSmtp = (data.smtp && typeof data.smtp === "object"
        ? data.smtp
        : null) as Record<string, unknown> | null;
    const jobs = Array.isArray(data.jobs) ? (data.jobs as BoothOutboxJob[]) : [];

    return {
        summary: {
            queued: Number(rawSummary.queued) || 0,
            sending: Number(rawSummary.sending) || 0,
            sent: Number(rawSummary.sent) || 0,
            failed: Number(rawSummary.failed) || 0,
            total: Number(rawSummary.total) || 0,
        },
        smtp: buildBoothSmtpSummary(rawSmtp),
        jobs,
    };
}

function normalizeBackupStatus(data: unknown): BoothBackupStatus {
    if (!data || typeof data !== "object") {
        throw new Error("Invalid event backup status response.");
    }
    const record = data as Record<string, unknown>;
    const settings = (record.settings ?? {}) as BoothBackupStatus["settings"];
    const today = (record.today ?? {}) as BoothBackupStatus["today"];
    const total = (record.total ?? {}) as BoothBackupStatus["total"];

    return {
        settings: {
            enabled: Boolean(settings.enabled),
            destinationDir: String(settings.destinationDir ?? ""),
            customDestinationDir:
                typeof settings.customDestinationDir === "string" ? settings.customDestinationDir : null,
            defaultDestinationDir: String(settings.defaultDestinationDir ?? ""),
            todayFolderDir: String(settings.todayFolderDir ?? ""),
            eventDate: String(settings.eventDate ?? ""),
        },
        today: {
            photos: Number(today.photos) || 0,
            videos: Number(today.videos) || 0,
            totalFiles: Number(today.totalFiles) || 0,
            totalBytes: Number(today.totalBytes) || 0,
        },
        total: {
            photos: Number(total.photos) || 0,
            videos: Number(total.videos) || 0,
            totalFiles: Number(total.totalFiles) || 0,
            totalBytes: Number(total.totalBytes) || 0,
        },
        lastBackupAt: typeof record.lastBackupAt === "string" ? record.lastBackupAt : null,
        lastError:
            record.lastError && typeof record.lastError === "object"
                ? (record.lastError as BoothBackupStatus["lastError"])
                : null,
    };
}

async function fetchBackupStatus(): Promise<BoothBackupStatus> {
    if (!internalApi) {
        throw new Error("Internal API is not initialized.");
    }
    const res = await internalApi("GET", "/api/event-backup");
    if (!res.ok) {
        throw new Error(res.error ?? "Failed to read event backup status.");
    }
    return normalizeBackupStatus(res.data);
}

async function updateBackupSettings(updates: {
    enabled?: boolean;
    destinationDir?: string | null;
}): Promise<BoothBackupStatus> {
    if (!internalApi) {
        throw new Error("Internal API is not initialized.");
    }
    const res = await internalApi("PATCH", "/api/event-backup", updates);
    if (!res.ok) {
        const msg =
            res.data && typeof res.data === "object" && "error" in res.data
                ? String((res.data as { error?: unknown }).error ?? res.error)
                : res.error;
        throw new Error(msg ?? "Failed to update event backup settings.");
    }
    return normalizeBackupStatus(res.data);
}

function parseWifiInput(raw: unknown): BoothWifiPlacardInput {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        throw new Error("Invalid Wi-Fi placard payload.");
    }
    const input = raw as Record<string, unknown>;
    const security: WifiSecurityType =
        input.security === "WEP" || input.security === "nopass" || input.security === "WPA"
            ? input.security
            : "WPA";

    return {
        ssid: typeof input.ssid === "string" ? input.ssid : "",
        password: typeof input.password === "string" ? input.password : undefined,
        security,
        hidden: Boolean(input.hidden),
        showPassword: input.showPassword !== false,
        title: typeof input.title === "string" ? input.title : "",
        subtitle: typeof input.subtitle === "string" ? input.subtitle : "",
    };
}

async function buildWifiPlacardDataFromStored(): Promise<BoothWifiPlacardData | null> {
    if (!wifiPlacardStore) return null;
    try {
        const saved = wifiPlacardStore.loadConfig();
        if (!saved) return null;

        const payload = buildWifiQrPayload({
            ssid: saved.ssid,
            password: saved.password,
            security: saved.security,
            hidden: saved.hidden,
        });
        const qrDataUrl = await generateWifiQrDataUrl(payload);
        return {
            ...saved,
            payload,
            qrDataUrl,
        };
    } catch {
        return null;
    }
}

async function syncKeychainSmtpToServer(): Promise<void> {
    if (!smtpVault || !internalApi) return;

    try {
        const stored = smtpVault.loadDecryptedConfig();
        if (!stored) return;

        const res = await internalApi("PUT", "/api/email/smtp", {
            host: stored.host,
            port: stored.port,
            secure: stored.secure,
            user: stored.user,
            pass: stored.pass,
            from: stored.from,
            rejectUnauthorized: stored.rejectUnauthorized,
        });
        if (!res.ok) {
            console.warn(
                `[snappystrip:electron:smtp] Startup Keychain sync returned status ${res.status}`,
            );
        }
    } catch (error) {
        console.warn(
            "[snappystrip:electron:smtp] Could not sync Keychain SMTP credentials on startup:",
            getErrorMessage(error, "unknown error"),
        );
    }
}

function registerIpcHandlers(): void {
    ipcMain.handle(
        "snappystrip:get-runtime-info",
        async (event): Promise<DesktopActionResult<DesktopRuntimeInfo>> => {
            try {
                assertAuthorizedIpcSender(event);
                return { ok: true, data: buildRuntimeInfo() };
            } catch (error) {
                return {
                    ok: false,
                    error: getErrorMessage(error, "Failed to read runtime info."),
                };
            }
        },
    );

    ipcMain.handle(
        "snappystrip:refresh-network",
        async (event): Promise<DesktopActionResult<DesktopNetworkState>> => {
            try {
                assertAuthorizedIpcSender(event);
                if (!networkMonitor) {
                    throw new Error("Network monitor is not initialized.");
                }
                const state = networkMonitor.refreshNow(true);
                return { ok: true, data: state };
            } catch (error) {
                return {
                    ok: false,
                    error: getErrorMessage(error, "Failed to refresh network state."),
                };
            }
        },
    );

    ipcMain.handle(
        "snappystrip:set-preferred-lan-interface",
        async (event, rawInterfaceName: unknown): Promise<DesktopActionResult<DesktopNetworkState>> => {
            try {
                assertAuthorizedIpcSender(event);
                const state = await updatePreferredLanInterface(rawInterfaceName);
                return { ok: true, data: state };
            } catch (error) {
                return {
                    ok: false,
                    error: getErrorMessage(error, "Failed to update LAN interface."),
                };
            }
        },
    );

    ipcMain.handle(
        "snappystrip:trigger-outbox-flush",
        async (event, rawForce: unknown): Promise<DesktopActionResult<unknown>> => {
            try {
                assertAuthorizedIpcSender(event);
                if (!backgroundServices) {
                    throw new Error("Background services are not initialized.");
                }
                const force = typeof rawForce === "boolean" ? rawForce : false;
                const result = await backgroundServices.runOutboxFlush(force, "ipc");
                if (!result.ok) {
                    return { ok: false, error: result.error ?? `HTTP ${result.status}` };
                }
                return { ok: true, data: result.data };
            } catch (error) {
                return {
                    ok: false,
                    error: getErrorMessage(error, "Failed to flush email outbox."),
                };
            }
        },
    );

    ipcMain.handle(
        "snappystrip:trigger-cleanup",
        async (event): Promise<DesktopActionResult<unknown>> => {
            try {
                assertAuthorizedIpcSender(event);
                if (!backgroundServices) {
                    throw new Error("Background services are not initialized.");
                }
                const result = await backgroundServices.runCleanup("ipc");
                if (!result.ok) {
                    return { ok: false, error: result.error ?? `HTTP ${result.status}` };
                }
                return { ok: true, data: result.data };
            } catch (error) {
                return {
                    ok: false,
                    error: getErrorMessage(error, "Failed to run cleanup."),
                };
            }
        },
    );

    // =========================================================================
    // Booth Settings IPC handlers (restricted strictly to Settings BrowserWindow)
    // =========================================================================

    ipcMain.handle(
        "snappystrip-settings:get-state",
        async (event): Promise<DesktopActionResult<BoothSettingsState>> => {
            try {
                assertAuthorizedSettingsIpcSender(event);
                if (!networkMonitor || !windowManager) {
                    throw new Error("Desktop services are not initialized.");
                }

                const [wifi, outbox, backup] = await Promise.all([
                    buildWifiPlacardDataFromStored(),
                    fetchOutboxStatus().catch(() => null),
                    fetchBackupStatus().catch(() => null),
                ]);

                return {
                    ok: true,
                    data: {
                        runtime: buildRuntimeInfo(),
                        network: networkMonitor.getState(),
                        wifi,
                        outbox,
                        backup,
                        kiosk: windowManager.getKioskState(),
                    },
                };
            } catch (error) {
                return {
                    ok: false,
                    error: getErrorMessage(error, "Failed to load Booth Settings."),
                };
            }
        },
    );

    ipcMain.handle(
        "snappystrip-settings:refresh-network",
        async (event): Promise<DesktopActionResult<DesktopNetworkState>> => {
            try {
                assertAuthorizedSettingsIpcSender(event);
                if (!networkMonitor) {
                    throw new Error("Network monitor is not initialized.");
                }
                return { ok: true, data: networkMonitor.refreshNow(true) };
            } catch (error) {
                return {
                    ok: false,
                    error: getErrorMessage(error, "Failed to refresh network state."),
                };
            }
        },
    );

    ipcMain.handle(
        "snappystrip-settings:set-preferred-lan-interface",
        async (event, rawInterfaceName: unknown): Promise<DesktopActionResult<DesktopNetworkState>> => {
            try {
                assertAuthorizedSettingsIpcSender(event);
                const state = await updatePreferredLanInterface(rawInterfaceName);
                return { ok: true, data: state };
            } catch (error) {
                return {
                    ok: false,
                    error: getErrorMessage(error, "Failed to update LAN interface."),
                };
            }
        },
    );

    ipcMain.handle(
        "snappystrip-settings:check-connectivity",
        async (event): Promise<DesktopActionResult<BoothConnectivityCheckResult>> => {
            try {
                assertAuthorizedSettingsIpcSender(event);
                if (!serverInfo || !networkMonitor) {
                    throw new Error("Server is not initialized.");
                }
                const lanIp = networkMonitor.getState().lanIp;
                const result = await checkLocalConnectivity(serverInfo.port, lanIp);
                return { ok: true, data: result };
            } catch (error) {
                return {
                    ok: false,
                    error: getErrorMessage(error, "Failed to run connectivity check."),
                };
            }
        },
    );

    ipcMain.handle(
        "snappystrip-settings:save-wifi-placard",
        async (event, rawInput: unknown): Promise<DesktopActionResult<BoothWifiPlacardData>> => {
            try {
                assertAuthorizedSettingsIpcSender(event);
                if (!wifiPlacardStore) {
                    throw new Error("Wi-Fi placard store is not initialized.");
                }

                const parsed = parseWifiInput(rawInput);
                const saved = wifiPlacardStore.saveConfig(parsed);
                const payload = buildWifiQrPayload({
                    ssid: saved.ssid,
                    password: saved.password,
                    security: saved.security,
                    hidden: saved.hidden,
                });
                const qrDataUrl = await generateWifiQrDataUrl(payload);

                return {
                    ok: true,
                    data: {
                        ...saved,
                        payload,
                        qrDataUrl,
                    },
                };
            } catch (error) {
                return {
                    ok: false,
                    error: getErrorMessage(error, "Failed to save Wi-Fi placard."),
                };
            }
        },
    );

    ipcMain.handle(
        "snappystrip-settings:print-wifi-placard",
        async (
            event,
            rawInput: unknown,
        ): Promise<DesktopActionResult<{ printed: boolean; placard: BoothWifiPlacardData }>> => {
            try {
                assertAuthorizedSettingsIpcSender(event);
                if (!wifiPlacardStore || !windowManager) {
                    throw new Error("Print services are not initialized.");
                }

                const parsed = parseWifiInput(rawInput);
                const saved = wifiPlacardStore.saveConfig(parsed);
                const payload = buildWifiQrPayload({
                    ssid: saved.ssid,
                    password: saved.password,
                    security: saved.security,
                    hidden: saved.hidden,
                });
                const qrDataUrl = await generateWifiQrDataUrl(payload);
                const placard: BoothWifiPlacardData = {
                    ...saved,
                    payload,
                    qrDataUrl,
                };
                const html = buildPrintablePlacardHtml({
                    ssid: saved.ssid,
                    password: saved.password,
                    security: saved.security,
                    hidden: saved.hidden,
                    showPassword: saved.showPassword,
                    title: saved.title,
                    subtitle: saved.subtitle,
                    qrDataUrl,
                    lanUrl: networkMonitor?.getState().lanBaseUrl ?? null,
                });

                const printResult = await windowManager.printHtmlViaSystemDialog(
                    html,
                    `SnappyStrip — ${saved.title}`,
                );
                return { ok: true, data: { printed: printResult.printed, placard } };
            } catch (error) {
                return {
                    ok: false,
                    error: getErrorMessage(error, "Failed to print Wi-Fi placard."),
                };
            }
        },
    );

    ipcMain.handle(
        "snappystrip-settings:copy-text",
        async (event, rawText: unknown): Promise<DesktopActionResult<{ copied: boolean }>> => {
            try {
                assertAuthorizedSettingsIpcSender(event);
                if (typeof rawText !== "string" || rawText.length === 0 || rawText.length > 2048) {
                    throw new Error("Clipboard text must be between 1 and 2048 characters.");
                }
                clipboard.writeText(rawText);
                return { ok: true, data: { copied: true } };
            } catch (error) {
                return {
                    ok: false,
                    error: getErrorMessage(error, "Failed to copy text to clipboard."),
                };
            }
        },
    );

    ipcMain.handle(
        "snappystrip-settings:get-outbox-status",
        async (event): Promise<DesktopActionResult<BoothOutboxStatus>> => {
            try {
                assertAuthorizedSettingsIpcSender(event);
                const status = await fetchOutboxStatus();
                return { ok: true, data: status };
            } catch (error) {
                return {
                    ok: false,
                    error: getErrorMessage(error, "Failed to read outbox status."),
                };
            }
        },
    );

    ipcMain.handle(
        "snappystrip-settings:flush-outbox",
        async (event, rawForce: unknown): Promise<DesktopActionResult<unknown>> => {
            try {
                assertAuthorizedSettingsIpcSender(event);
                if (!backgroundServices) {
                    throw new Error("Background services are not initialized.");
                }
                const force = typeof rawForce === "boolean" ? rawForce : true;
                const result = await backgroundServices.runOutboxFlush(force, "settings");
                if (!result.ok) {
                    return { ok: false, error: result.error ?? `HTTP ${result.status}` };
                }
                return { ok: true, data: result.data };
            } catch (error) {
                return {
                    ok: false,
                    error: getErrorMessage(error, "Failed to flush email outbox."),
                };
            }
        },
    );

    ipcMain.handle(
        "snappystrip-settings:save-smtp-config",
        async (event, rawInput: unknown): Promise<DesktopActionResult<BoothSmtpSummary>> => {
            try {
                assertAuthorizedSettingsIpcSender(event);
                if (!smtpVault || !internalApi) {
                    throw new Error("SMTP services are not initialized.");
                }
                if (!rawInput || typeof rawInput !== "object" || Array.isArray(rawInput)) {
                    throw new Error("Invalid SMTP configuration payload.");
                }

                const input = rawInput as Partial<BoothSmtpConfigInput>;
                smtpVault.saveConfig({
                    host: String(input.host ?? ""),
                    port: Number(input.port),
                    secure: Boolean(input.secure),
                    user: String(input.user ?? ""),
                    pass: typeof input.pass === "string" ? input.pass : undefined,
                    from: String(input.from ?? ""),
                    rejectUnauthorized: input.rejectUnauthorized !== false,
                });

                const decrypted = smtpVault.loadDecryptedConfig();
                if (!decrypted) {
                    throw new Error("Failed to load saved SMTP credentials from Keychain.");
                }

                const syncRes = await internalApi("PUT", "/api/email/smtp", {
                    host: decrypted.host,
                    port: decrypted.port,
                    secure: decrypted.secure,
                    user: decrypted.user,
                    pass: decrypted.pass,
                    from: decrypted.from,
                    rejectUnauthorized: decrypted.rejectUnauthorized,
                });
                if (!syncRes.ok || !syncRes.data || typeof syncRes.data !== "object") {
                    const errText =
                        syncRes.data && typeof syncRes.data === "object" && "error" in syncRes.data
                            ? String((syncRes.data as { error?: unknown }).error ?? syncRes.error)
                            : syncRes.error;
                    throw new Error(errText ?? "Failed to activate SMTP configuration.");
                }

                const serverSmtp = (syncRes.data as { smtp?: Record<string, unknown> }).smtp ?? null;
                return { ok: true, data: buildBoothSmtpSummary(serverSmtp) };
            } catch (error) {
                return {
                    ok: false,
                    error: getErrorMessage(error, "Failed to save SMTP configuration."),
                };
            }
        },
    );

    ipcMain.handle(
        "snappystrip-settings:test-smtp-config",
        async (event, rawInput: unknown): Promise<DesktopActionResult<{ message: string }>> => {
            try {
                assertAuthorizedSettingsIpcSender(event);
                if (!internalApi) {
                    throw new Error("Internal API is not initialized.");
                }

                const inputObj = rawInput && typeof rawInput === "object" && !Array.isArray(rawInput)
                    ? (rawInput as Partial<BoothSmtpConfigInput>)
                    : null;

                let vaultConfig = null;
                if (smtpVault) {
                    try {
                        vaultConfig = smtpVault.loadDecryptedConfig();
                    } catch {
                        vaultConfig = null;
                    }
                }

                let activeSummary: {
                    configured: boolean;
                    host: string | null;
                    user: string | null;
                    from: string | null;
                } | null = null;
                if (inputObj && !inputObj.pass) {
                    const summaryRes = await internalApi("GET", "/api/email/smtp");
                    if (summaryRes.ok && summaryRes.data && typeof summaryRes.data === "object") {
                        const s = summaryRes.data as Record<string, unknown>;
                        activeSummary = {
                            configured: Boolean(s.configured),
                            host: typeof s.host === "string" ? s.host : null,
                            user: typeof s.user === "string" ? s.user : null,
                            from: typeof s.from === "string" ? s.from : null,
                        };
                    }
                }

                const body = resolveSmtpTestBody({
                    input: inputObj,
                    vaultConfig,
                    activeSummary,
                });

                const res = await internalApi("POST", "/api/email/smtp", body);
                if (!res.ok) {
                    const errMsg =
                        res.data && typeof res.data === "object" && "error" in res.data
                            ? String((res.data as { error?: unknown }).error ?? res.error)
                            : res.error;
                    return { ok: false, error: errMsg ?? "SMTP connection test failed." };
                }

                const message =
                    res.data && typeof res.data === "object" && "message" in res.data
                        ? String((res.data as { message?: unknown }).message ?? "SMTP connection verified.")
                        : "SMTP connection verified.";
                return { ok: true, data: { message } };
            } catch (error) {
                return {
                    ok: false,
                    error: getErrorMessage(error, "SMTP connection test failed."),
                };
            }
        },
    );

    ipcMain.handle(
        "snappystrip-settings:clear-smtp-config",
        async (event): Promise<DesktopActionResult<BoothSmtpSummary>> => {
            try {
                assertAuthorizedSettingsIpcSender(event);
                if (!internalApi) {
                    throw new Error("Internal API is not initialized.");
                }

                smtpVault?.clearConfig();
                const res = await internalApi("DELETE", "/api/email/smtp");
                if (!res.ok) {
                    throw new Error(res.error ?? "Failed to clear server SMTP configuration.");
                }

                const serverSmtp =
                    res.data && typeof res.data === "object" && "smtp" in res.data
                        ? ((res.data as { smtp?: Record<string, unknown> }).smtp ?? null)
                        : null;
                return { ok: true, data: buildBoothSmtpSummary(serverSmtp) };
            } catch (error) {
                return {
                    ok: false,
                    error: getErrorMessage(error, "Failed to clear SMTP configuration."),
                };
            }
        },
    );

    ipcMain.handle(
        "snappystrip-settings:get-backup-status",
        async (event): Promise<DesktopActionResult<BoothBackupStatus>> => {
            try {
                assertAuthorizedSettingsIpcSender(event);
                const status = await fetchBackupStatus();
                return { ok: true, data: status };
            } catch (error) {
                return {
                    ok: false,
                    error: getErrorMessage(error, "Failed to read backup status."),
                };
            }
        },
    );

    ipcMain.handle(
        "snappystrip-settings:set-backup-enabled",
        async (event, rawEnabled: unknown): Promise<DesktopActionResult<BoothBackupStatus>> => {
            try {
                assertAuthorizedSettingsIpcSender(event);
                const status = await updateBackupSettings({ enabled: Boolean(rawEnabled) });
                return { ok: true, data: status };
            } catch (error) {
                return {
                    ok: false,
                    error: getErrorMessage(error, "Failed to toggle event backup."),
                };
            }
        },
    );

    ipcMain.handle(
        "snappystrip-settings:pick-backup-folder",
        async (
            event,
        ): Promise<DesktopActionResult<{ canceled: boolean; status: BoothBackupStatus }>> => {
            try {
                assertAuthorizedSettingsIpcSender(event);
                const settingsWin = windowManager?.getSettingsWindow();
                const currentStatus = await fetchBackupStatus();

                const dialogOptions: Electron.OpenDialogOptions = {
                    title: "Choose Event Backup Destination Folder",
                    defaultPath: currentStatus.settings.destinationDir,
                    properties: ["openDirectory", "createDirectory"],
                };

                const selection = settingsWin
                    ? await dialog.showOpenDialog(settingsWin, dialogOptions)
                    : await dialog.showOpenDialog(dialogOptions);

                if (selection.canceled || selection.filePaths.length === 0) {
                    return {
                        ok: true,
                        data: {
                            canceled: true,
                            status: currentStatus,
                        },
                    };
                }

                const chosenDir = selection.filePaths[0];
                const updatedStatus = await updateBackupSettings({ destinationDir: chosenDir });
                return {
                    ok: true,
                    data: {
                        canceled: false,
                        status: updatedStatus,
                    },
                };
            } catch (error) {
                return {
                    ok: false,
                    error: getErrorMessage(error, "Failed to choose backup folder."),
                };
            }
        },
    );

    ipcMain.handle(
        "snappystrip-settings:reset-backup-folder",
        async (event): Promise<DesktopActionResult<BoothBackupStatus>> => {
            try {
                assertAuthorizedSettingsIpcSender(event);
                const status = await updateBackupSettings({ destinationDir: null });
                return { ok: true, data: status };
            } catch (error) {
                return {
                    ok: false,
                    error: getErrorMessage(error, "Failed to reset backup folder."),
                };
            }
        },
    );

    ipcMain.handle(
        "snappystrip-settings:open-today-backup-folder",
        async (event): Promise<DesktopActionResult<{ path: string }>> => {
            try {
                assertAuthorizedSettingsIpcSender(event);
                const status = await fetchBackupStatus();
                const todayDir = status.settings.todayFolderDir;
                if (!todayDir) {
                    throw new Error("Today's backup folder path is unavailable.");
                }

                fs.mkdirSync(todayDir, { recursive: true, mode: 0o755 });
                const openError = await shell.openPath(todayDir);
                if (openError) {
                    throw new Error(openError);
                }

                return { ok: true, data: { path: todayDir } };
            } catch (error) {
                return {
                    ok: false,
                    error: getErrorMessage(error, "Failed to open today's backup folder."),
                };
            }
        },
    );

    ipcMain.handle(
        "snappystrip-settings:toggle-kiosk-mode",
        async (event, rawEnable: unknown): Promise<DesktopActionResult<BoothKioskState>> => {
            try {
                assertAuthorizedSettingsIpcSender(event);
                if (!windowManager) {
                    throw new Error("Window manager is not initialized.");
                }
                const enable = typeof rawEnable === "boolean" ? rawEnable : undefined;
                const state = windowManager.toggleKioskMode(enable);
                return { ok: true, data: state };
            } catch (error) {
                return {
                    ok: false,
                    error: getErrorMessage(error, "Failed to toggle kiosk mode."),
                };
            }
        },
    );
}

async function shutdownServicesAndServer(): Promise<void> {
    if (shutdownCompleted) {
        return;
    }

    backgroundServices?.stop();
    networkMonitor?.stop();

    const settingsWin = windowManager?.getSettingsWindow();
    if (settingsWin && !settingsWin.isDestroyed()) {
        settingsWin.destroy();
    }

    windowManager?.closeAllChildWindows();

    const mainWin = windowManager?.getMainWindow();
    if (mainWin && !mainWin.isDestroyed()) {
        mainWin.destroy();
    }

    if (serverManager) {
        await serverManager.stop();
    }

    shutdownCompleted = true;
}

async function bootstrap(): Promise<void> {
    const standaloneDir = resolveStandaloneDir({
        isPackaged: app.isPackaged,
        resourcesPath: process.resourcesPath,
        appPath: app.getAppPath(),
        cwd: process.cwd(),
        env: process.env,
    });

    const dataDir = process.env.SNAPPYSTRIP_DATA_DIR?.trim()
        || path.join(app.getPath("appData"), "SnappyStrip");
    const preferredPort = Number(process.env.PORT) || DEFAULT_SERVER_PORT;

    smtpVault = new SmtpVault({
        dataDir,
        safeStorage,
    });
    wifiPlacardStore = new WifiPlacardStore({
        dataDir,
        safeStorage,
    });

    serverManager = new EmbeddedNextServerManager({
        standaloneDir,
        runnerScriptPath: path.join(__dirname, "standalone-runner.js"),
        bindHost: DEFAULT_SERVER_BIND_HOST,
        preferredPort,
        dataDir,
        env: process.env,
        onUnexpectedExit: (code, signal) => {
            if (isShuttingDown) return;
            console.error(
                `[snappystrip:electron] Local server stopped unexpectedly (code=${String(code)}, signal=${String(signal)}).`,
            );
        },
    });

    serverInfo = await serverManager.start();
    serverOrigin = new URL(serverInfo.localUrl).origin;
    internalApi = createInternalApiInvoker(serverInfo.port, serverInfo.internalAuthToken);

    configureSessionSecurity({
        session: session.defaultSession,
        allowedOrigin: serverOrigin,
        platform: process.platform,
        getMediaAccessStatus: (mediaType) => systemPreferences.getMediaAccessStatus(mediaType),
        askForMediaAccess: (mediaType) => systemPreferences.askForMediaAccess(mediaType),
    });

    await syncKeychainSmtpToServer();

    // Read any operator-persisted preferred LAN interface from SQLite via the embedded server.
    let initialPreferredInterface: string | null = null;
    const initialNetworkRes = await internalApi("GET", "/api/system/network");
    if (
        initialNetworkRes.ok
        && initialNetworkRes.data
        && typeof initialNetworkRes.data === "object"
        && "preferredInterface" in initialNetworkRes.data
    ) {
        const rawPref = (initialNetworkRes.data as { preferredInterface?: unknown }).preferredInterface;
        if (typeof rawPref === "string") {
            initialPreferredInterface = normalizePreferredInterface(rawPref);
        }
    }

    windowManager = new DesktopWindowManager({
        serverUrl: serverInfo.localUrl,
        preloadPath: path.join(__dirname, "preload.js"),
        settingsPreloadPath: path.join(__dirname, "settings-preload.js"),
        settingsHtmlPath: path.join(__dirname, "settings-ui", "index.html"),
        isPackaged: app.isPackaged,
    });
    windowManager.installApplicationMenu();

    networkMonitor = new LanNetworkMonitor({
        port: serverInfo.port,
        preferredInterface: initialPreferredInterface,
        onlineProvider: () => net.isOnline(),
        onSyncToServer: async (state) => {
            if (!internalApi) return;
            await internalApi("POST", "/api/system/network", {
                preferredInterface: state.preferredInterface,
                refresh: true,
            });
        },
    });

    backgroundServices = new ElectronBackgroundServices({
        serverPort: serverInfo.port,
        internalAuthToken: serverInfo.internalAuthToken,
        cleanupIntervalMs: parseEnvPositiveMs(
            process.env.SNAPPYSTRIP_CLEANUP_INTERVAL_MS,
            DEFAULT_ELECTRON_CLEANUP_INTERVAL_MS,
        ),
        outboxPollIntervalMs: parseEnvPositiveMs(
            process.env.SNAPPYSTRIP_OUTBOX_FLUSH_INTERVAL_MS,
            DEFAULT_ELECTRON_OUTBOX_POLL_INTERVAL_MS,
        ),
        isOnline: () => net.isOnline(),
        apiInvoker: internalApi,
    });

    networkMonitor.on("change", (state: DesktopNetworkState) => {
        windowManager?.broadcastNetworkState(state);
    });

    networkMonitor.on("connectivity-restored", () => {
        backgroundServices?.notifyConnectivityRestored("network-monitor");
    });

    powerMonitor.on("resume", () => {
        networkMonitor?.refreshNow(true);
        backgroundServices?.notifyConnectivityRestored("power-resume");
    });

    powerMonitor.on("unlock-screen", () => {
        networkMonitor?.refreshNow(false);
    });

    registerIpcHandlers();
    networkMonitor.start();
    backgroundServices.start();

    if (isShuttingDown) {
        return;
    }

    await windowManager.createMainWindow();
}

const hasSingleInstanceLock = app.requestSingleInstanceLock();
if (!hasSingleInstanceLock) {
    app.quit();
} else {
    app.on("second-instance", () => {
        windowManager?.focusMainWindow();
    });

    app.on("window-all-closed", () => {
        app.quit();
    });

    app.on("activate", () => {
        if (windowManager && !windowManager.getMainWindow() && serverInfo && !isShuttingDown) {
            void windowManager.createMainWindow();
        }
    });

    app.on("before-quit", (event) => {
        if (shutdownCompleted) {
            return;
        }
        event.preventDefault();
        if (isShuttingDown) {
            return;
        }
        isShuttingDown = true;

        void shutdownServicesAndServer().finally(() => {
            app.quit();
        });
    });

    const handleTerminationSignal = (signal: NodeJS.Signals) => {
        if (isShuttingDown) {
            return;
        }
        isShuttingDown = true;
        console.log(`[snappystrip:electron] Received ${signal}; shutting down cleanly.`);
        void shutdownServicesAndServer().finally(() => {
            app.exit(0);
        });
    };

    process.on("SIGINT", () => {
        handleTerminationSignal("SIGINT");
    });

    process.on("SIGTERM", () => {
        handleTerminationSignal("SIGTERM");
    });

    // Synchronous last-resort safety net to ensure zero orphaned Next.js child processes.
    process.on("exit", () => {
        serverManager?.forceKillSync();
    });

    app.whenReady()
        .then(() => bootstrap())
        .catch(async (error) => {
            if (isShuttingDown) {
                return;
            }
            const message = error instanceof Error ? error.stack || error.message : String(error);
            console.error("[snappystrip:electron] Fatal startup error:", message);
            await shutdownServicesAndServer().catch(() => {});

            if (app.isReady()) {
                dialog.showErrorBox(
                    "SnappyStrip Failed to Start",
                    error instanceof Error ? error.message : "Could not launch the local SnappyStrip server.",
                );
            }
            app.exit(1);
        });
}
