import path from "node:path";
import {
    app,
    dialog,
    ipcMain,
    net,
    powerMonitor,
    session,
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
import { LanNetworkMonitor, normalizePreferredInterface } from "./network-monitor";
import { configureSessionSecurity, isAllowedAppOrigin } from "./security";
import {
    DEFAULT_SERVER_BIND_HOST,
    DEFAULT_SERVER_PORT,
    EmbeddedNextServerManager,
    resolveStandaloneDir,
    type EmbeddedServerStartResult,
} from "./server-manager";
import type { DesktopActionResult, DesktopNetworkState, DesktopRuntimeInfo } from "./types";
import { DesktopWindowManager } from "./window-manager";

app.setName("SnappyStrip");

let serverManager: EmbeddedNextServerManager | null = null;
let serverInfo: EmbeddedServerStartResult | null = null;
let serverOrigin = "";
let internalApi: InternalApiInvoker | null = null;
let networkMonitor: LanNetworkMonitor | null = null;
let backgroundServices: ElectronBackgroundServices | null = null;
let windowManager: DesktopWindowManager | null = null;
let isShuttingDown = false;
let shutdownCompleted = false;

function parseEnvPositiveMs(value: string | undefined, fallback: number): number {
    const parsed = Number(value);
    if (Number.isFinite(parsed) && parsed >= 1_000) {
        return parsed;
    }
    return fallback;
}

function assertAuthorizedIpcSender(event: IpcMainInvokeEvent): void {
    const senderUrl = event.senderFrame?.url || event.sender.getURL();
    if (!serverOrigin || !isAllowedAppOrigin(senderUrl, serverOrigin)) {
        throw new Error("Unauthorized IPC sender origin.");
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
                    error: error instanceof Error ? error.message : "Failed to read runtime info.",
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
                    error: error instanceof Error ? error.message : "Failed to refresh network state.",
                };
            }
        },
    );

    ipcMain.handle(
        "snappystrip:set-preferred-lan-interface",
        async (event, rawInterfaceName: unknown): Promise<DesktopActionResult<DesktopNetworkState>> => {
            try {
                assertAuthorizedIpcSender(event);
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
                return { ok: true, data: state };
            } catch (error) {
                return {
                    ok: false,
                    error: error instanceof Error ? error.message : "Failed to update LAN interface.",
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
                    error: error instanceof Error ? error.message : "Failed to flush email outbox.",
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
                    error: error instanceof Error ? error.message : "Failed to run cleanup.",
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
