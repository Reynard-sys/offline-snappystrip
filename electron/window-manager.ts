import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
    app,
    BrowserWindow,
    Menu,
    shell,
    type MenuItemConstructorOptions,
    type WebContents,
} from "electron";
import {
    createHardenedWebPreferences,
    isAllowedAppOrigin,
    isAllowedExternalUrl,
    isAllowedPrintWindowUrl,
} from "./security";
import type { BoothKioskState, DesktopNetworkState } from "./types";

export const NETWORK_CHANGED_IPC_CHANNEL = "snappystrip:network-changed";
export const SETTINGS_NETWORK_CHANGED_IPC_CHANNEL = "snappystrip-settings:network-changed";
export const SETTINGS_KIOSK_CHANGED_IPC_CHANNEL = "snappystrip-settings:kiosk-changed";

const BOOTH_KIOSK_MENU_ITEM_ID = "booth-kiosk-mode";

export type WindowManagerOptions = {
    serverUrl: string;
    preloadPath?: string;
    settingsPreloadPath?: string;
    settingsHtmlPath?: string;
    isPackaged?: boolean;
    onOpenSettings?: () => void;
    onToggleKiosk?: (enabled: boolean) => void;
    logger?: Pick<Console, "log" | "warn" | "error">;
};

export class DesktopWindowManager {
    private readonly serverUrl: string;
    private readonly serverOrigin: string;
    private readonly preloadPath: string;
    private readonly settingsPreloadPath: string;
    private readonly settingsHtmlPath: string;
    private readonly isPackaged: boolean;
    private readonly onOpenSettings?: () => void;
    private readonly onToggleKiosk?: (enabled: boolean) => void;
    private readonly logger: Pick<Console, "log" | "warn" | "error">;

    private mainWindow: BrowserWindow | null = null;
    private settingsWindow: BrowserWindow | null = null;
    private readonly childWindows = new Set<BrowserWindow>();
    private kioskMode = false;

    constructor(options: WindowManagerOptions) {
        this.serverUrl = options.serverUrl;
        this.serverOrigin = new URL(options.serverUrl).origin;
        this.preloadPath = options.preloadPath ?? path.join(__dirname, "preload.js");
        this.settingsPreloadPath =
            options.settingsPreloadPath ?? path.join(__dirname, "settings-preload.js");
        this.settingsHtmlPath =
            options.settingsHtmlPath ?? path.join(__dirname, "settings-ui", "index.html");
        this.isPackaged = options.isPackaged ?? app.isPackaged;
        this.onOpenSettings = options.onOpenSettings;
        this.onToggleKiosk = options.onToggleKiosk;
        this.logger = options.logger ?? console;
    }

    getMainWindow(): BrowserWindow | null {
        if (this.mainWindow && !this.mainWindow.isDestroyed()) {
            return this.mainWindow;
        }
        return null;
    }

    getSettingsWindow(): BrowserWindow | null {
        if (this.settingsWindow && !this.settingsWindow.isDestroyed()) {
            return this.settingsWindow;
        }
        return null;
    }

    getSettingsPageUrl(): string {
        return pathToFileURL(path.resolve(this.settingsHtmlPath)).toString();
    }

    getChildWindows(): BrowserWindow[] {
        return Array.from(this.childWindows).filter((win) => !win.isDestroyed());
    }

    isKioskMode(): boolean {
        return this.kioskMode;
    }

    getKioskState(): BoothKioskState {
        const win = this.getMainWindow();
        return {
            kioskMode: this.kioskMode,
            isFullScreen: Boolean(win && !win.isDestroyed() && (win.isFullScreen() || win.isKiosk())),
        };
    }

    private triggerOpenSettings(): void {
        if (this.onOpenSettings) {
            this.onOpenSettings();
            return;
        }
        void this.openSettingsWindow().catch((error) => {
            this.logger.error("[snappystrip:window] Failed to open Booth Settings:", error);
        });
    }

    installApplicationMenu(): void {
        const isMac = process.platform === "darwin";

        const viewSubmenu: MenuItemConstructorOptions[] = [
            { role: "reload" },
            { role: "forceReload" },
            ...(!this.isPackaged ? [{ role: "toggleDevTools" as const }] : []),
            { type: "separator" },
            { role: "resetZoom" },
            { role: "zoomIn" },
            { role: "zoomOut" },
            { type: "separator" },
            { role: "togglefullscreen" },
        ];

        const boothSubmenu: MenuItemConstructorOptions[] = [
            {
                label: "Booth Settings...",
                click: () => {
                    this.triggerOpenSettings();
                },
            },
            { type: "separator" },
            {
                id: BOOTH_KIOSK_MENU_ITEM_ID,
                label: "Fullscreen / Kiosk Mode",
                type: "checkbox",
                checked: this.kioskMode,
                accelerator: isMac ? "Ctrl+Cmd+K" : "F11",
                click: (menuItem) => {
                    this.toggleKioskMode(menuItem.checked);
                },
            },
        ];

        const template: MenuItemConstructorOptions[] = [
            ...(isMac
                ? [
                    {
                        label: app.name,
                        submenu: [
                            { role: "about" as const },
                            { type: "separator" as const },
                            {
                                label: "Booth Settings...",
                                accelerator: "CmdOrCtrl+,",
                                click: () => {
                                    this.triggerOpenSettings();
                                },
                            },
                            { type: "separator" as const },
                            { role: "services" as const },
                            { type: "separator" as const },
                            { role: "hide" as const },
                            { role: "hideOthers" as const },
                            { role: "unhide" as const },
                            { type: "separator" as const },
                            { role: "quit" as const },
                        ],
                    },
                ]
                : []),
            {
                label: "File",
                submenu: isMac
                    ? [{ role: "close" as const }]
                    : [
                        {
                            label: "Booth Settings...",
                            accelerator: "CmdOrCtrl+,",
                            click: () => {
                                this.triggerOpenSettings();
                            },
                        },
                        { type: "separator" as const },
                        { role: "quit" as const },
                    ],
            },
            {
                label: "Edit",
                submenu: [
                    { role: "undo" },
                    { role: "redo" },
                    { type: "separator" },
                    { role: "cut" },
                    { role: "copy" },
                    { role: "paste" },
                    { role: "selectAll" },
                ],
            },
            {
                label: "Booth",
                submenu: boothSubmenu,
            },
            {
                label: "View",
                submenu: viewSubmenu,
            },
            {
                label: "Window",
                submenu: [
                    { role: "minimize" },
                    { role: "zoom" },
                    ...(isMac
                        ? [
                            { type: "separator" as const },
                            { role: "front" as const },
                        ]
                        : [{ role: "close" as const }]),
                ],
            },
        ];

        const menu = Menu.buildFromTemplate(template);
        Menu.setApplicationMenu(menu);
    }

    private attachCommonWebContentsGuards(contents: WebContents, allowPrintPopups: boolean): void {
        contents.on("will-attach-webview", (event) => {
            event.preventDefault();
            this.logger.warn("[snappystrip:security] Blocked webview attachment.");
        });

        contents.on("will-navigate", (event, navigationUrl) => {
            if (!isAllowedAppOrigin(navigationUrl, this.serverOrigin)) {
                event.preventDefault();
                this.logger.warn(
                    `[snappystrip:security] Blocked top-level navigation to non-app URL: ${navigationUrl}`,
                );
            }
        });

        contents.on("before-input-event", (event, input) => {
            if (this.isPackaged) {
                const isDevToolsShortcut = input.key === "F12"
                    || (input.meta && input.alt && input.key.toLowerCase() === "i")
                    || (input.control && input.shift && input.key.toLowerCase() === "i");

                if (isDevToolsShortcut) {
                    event.preventDefault();
                    return;
                }
            }

            if (input.type !== "keyDown" || input.isAutoRepeat) {
                return;
            }

            const isSettingsShortcut = input.key === ","
                && (process.platform === "darwin"
                    ? input.meta && !input.control && !input.alt
                    : input.control && !input.meta && !input.alt);
            if (isSettingsShortcut) {
                event.preventDefault();
                this.triggerOpenSettings();
                return;
            }

            const isKioskShortcut = process.platform === "darwin"
                ? input.control && input.meta && !input.alt && input.key.toLowerCase() === "k"
                : input.key === "F11" && !input.meta && !input.control && !input.alt;
            if (isKioskShortcut) {
                event.preventDefault();
                this.toggleKioskMode();
            }
        });

        if (!allowPrintPopups) {
            contents.setWindowOpenHandler(() => ({ action: "deny" }));
            return;
        }

        contents.setWindowOpenHandler(({ url }) => {
            if (isAllowedPrintWindowUrl(url, this.serverOrigin)) {
                return {
                    action: "allow",
                    overrideBrowserWindowOptions: {
                        title: "SnappyStrip — Print",
                        width: 980,
                        height: 760,
                        minWidth: 640,
                        minHeight: 520,
                        show: true,
                        backgroundColor: "#ffffff",
                        webPreferences: createHardenedWebPreferences(this.preloadPath, {
                            session: contents.session,
                        }),
                    },
                };
            }

            if (isAllowedExternalUrl(url)) {
                void shell.openExternal(url).catch((error) => {
                    this.logger.warn("[snappystrip:window] Failed to open external HTTPS URL:", error);
                });
            } else {
                this.logger.warn(`[snappystrip:security] Denied window.open for URL: ${url}`);
            }

            return { action: "deny" };
        });

        contents.on("did-create-window", (childWindow) => {
            this.childWindows.add(childWindow);
            this.attachCommonWebContentsGuards(childWindow.webContents, false);

            childWindow.on("closed", () => {
                this.childWindows.delete(childWindow);
            });
        });
    }

    private attachSettingsWebContentsGuards(contents: WebContents, allowedUrl: string): void {
        const expectedBase = allowedUrl.split("#")[0]?.split("?")[0] ?? allowedUrl;

        contents.on("will-attach-webview", (event) => {
            event.preventDefault();
            this.logger.warn("[snappystrip:security] Blocked webview attachment in Settings window.");
        });

        contents.on("will-navigate", (event, navigationUrl) => {
            const targetBase = navigationUrl.split("#")[0]?.split("?")[0] ?? navigationUrl;
            if (targetBase !== expectedBase) {
                event.preventDefault();
                this.logger.warn(
                    `[snappystrip:security] Blocked Settings window navigation to: ${navigationUrl}`,
                );
            }
        });

        contents.setWindowOpenHandler(() => ({ action: "deny" }));

        if (this.isPackaged) {
            contents.on("before-input-event", (event, input) => {
                const isDevToolsShortcut = input.key === "F12"
                    || (input.meta && input.alt && input.key.toLowerCase() === "i")
                    || (input.control && input.shift && input.key.toLowerCase() === "i");
                if (isDevToolsShortcut) {
                    event.preventDefault();
                }
            });
        }
    }

    async createMainWindow(): Promise<BrowserWindow> {
        const existing = this.getMainWindow();
        if (existing) {
            if (existing.isMinimized()) existing.restore();
            existing.focus();
            return existing;
        }

        const win = new BrowserWindow({
            title: "SnappyStrip",
            width: 1440,
            height: 900,
            minWidth: 1024,
            minHeight: 700,
            show: false,
            backgroundColor: "#fbe6ee",
            webPreferences: createHardenedWebPreferences(this.preloadPath),
        });

        this.mainWindow = win;
        this.attachCommonWebContentsGuards(win.webContents, true);

        win.once("ready-to-show", () => {
            if (!win.isDestroyed()) {
                win.show();
            }
        });

        win.on("enter-full-screen", () => {
            if (win.isKiosk()) {
                this.kioskMode = true;
            }
            this.syncKioskMenuAndBroadcast();
        });

        win.on("leave-full-screen", () => {
            if (!win.isKiosk()) {
                this.kioskMode = false;
            }
            this.syncKioskMenuAndBroadcast();
        });

        win.on("closed", () => {
            if (this.mainWindow === win) {
                this.mainWindow = null;
            }
            this.closeAllChildWindows();
        });

        await win.loadURL(this.serverUrl);
        return win;
    }

    async openSettingsWindow(): Promise<BrowserWindow> {
        const existing = this.getSettingsWindow();
        if (existing) {
            if (existing.isMinimized()) existing.restore();
            this.syncSettingsWindowKioskLayer(existing);
            existing.show();
            existing.focus();
            return existing;
        }

        const win = new BrowserWindow({
            title: "SnappyStrip Booth Settings",
            width: 980,
            height: 700,
            minWidth: 820,
            minHeight: 580,
            show: false,
            backgroundColor: "#f5f5f7",
            webPreferences: createHardenedWebPreferences(this.settingsPreloadPath),
        });

        this.settingsWindow = win;
        this.attachSettingsWebContentsGuards(win.webContents, this.getSettingsPageUrl());
        this.syncSettingsWindowKioskLayer(win);

        win.once("ready-to-show", () => {
            if (!win.isDestroyed()) {
                this.syncSettingsWindowKioskLayer(win);
                win.show();
                win.focus();
            }
        });

        win.on("closed", () => {
            if (this.settingsWindow === win) {
                this.settingsWindow = null;
            }
        });

        await win.loadFile(this.settingsHtmlPath);
        return win;
    }

    closeSettingsWindow(): void {
        const settingsWin = this.getSettingsWindow();
        if (settingsWin && !settingsWin.isDestroyed()) {
            settingsWin.close();
        }
        this.settingsWindow = null;
    }

    toggleKioskMode(enable?: boolean): BoothKioskState {
        const target = typeof enable === "boolean" ? enable : !this.kioskMode;
        this.kioskMode = target;

        const win = this.getMainWindow();
        if (win && !win.isDestroyed()) {
            win.setKiosk(target);
            if (!target && win.isFullScreen()) {
                win.setFullScreen(false);
            }
        }

        const state = this.getKioskState();
        this.syncKioskMenuAndBroadcast(state);
        if (this.onToggleKiosk) {
            this.onToggleKiosk(state.kioskMode);
        }
        return state;
    }

    private syncSettingsWindowKioskLayer(
        win: BrowserWindow | null = this.getSettingsWindow(),
    ): void {
        if (!win || win.isDestroyed()) {
            return;
        }
        if (this.kioskMode) {
            win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
            win.setAlwaysOnTop(true, "floating");
        } else {
            win.setVisibleOnAllWorkspaces(false, { visibleOnFullScreen: false });
            win.setAlwaysOnTop(false);
        }
    }

    private syncKioskMenuAndBroadcast(state: BoothKioskState = this.getKioskState()): void {
        const menuItem = Menu.getApplicationMenu()?.getMenuItemById(BOOTH_KIOSK_MENU_ITEM_ID);
        if (menuItem) {
            menuItem.checked = state.kioskMode;
        }
        this.syncSettingsWindowKioskLayer();
        this.broadcastKioskState(state);
    }

    broadcastKioskState(state: BoothKioskState): void {
        const settingsWin = this.getSettingsWindow();
        if (settingsWin && !settingsWin.isDestroyed() && !settingsWin.webContents.isDestroyed()) {
            settingsWin.webContents.send(SETTINGS_KIOSK_CHANGED_IPC_CHANNEL, state);
        }
    }

    async printHtmlViaSystemDialog(
        html: string,
        jobTitle = "SnappyStrip — Wi-Fi Join QR Placard",
    ): Promise<{ printed: boolean }> {
        const tempFilePath = path.join(
            os.tmpdir(),
            `snappystrip-print-${process.pid}-${crypto.randomUUID()}.html`,
        );

        fs.writeFileSync(tempFilePath, html, { encoding: "utf8", mode: 0o600 });
        fs.chmodSync(tempFilePath, 0o600);

        const tempFileUrl = pathToFileURL(tempFilePath).toString();
        const webPreferences = createHardenedWebPreferences(this.settingsPreloadPath);
        delete webPreferences.preload;

        const settingsWin = this.getSettingsWindow();
        const printWindow = new BrowserWindow({
            title: jobTitle,
            width: 780,
            height: 920,
            show: false,
            backgroundColor: "#ffffff",
            ...(settingsWin && !settingsWin.isDestroyed() ? { parent: settingsWin } : {}),
            webPreferences,
        });

        try {
            printWindow.webContents.on("will-attach-webview", (event) => {
                event.preventDefault();
            });
            printWindow.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
            printWindow.webContents.on("will-navigate", (event, navigationUrl) => {
                if (navigationUrl !== tempFileUrl) {
                    event.preventDefault();
                }
            });

            await new Promise<void>((resolve, reject) => {
                const timeout = setTimeout(() => {
                    reject(new Error("Timed out rendering Wi-Fi placard for print."));
                }, 15_000);

                printWindow.webContents.once("did-finish-load", () => {
                    clearTimeout(timeout);
                    resolve();
                });

                printWindow.webContents.once("did-fail-load", (_event, errorCode, errorDesc) => {
                    clearTimeout(timeout);
                    reject(new Error(`Failed to load printable placard (${errorCode}): ${errorDesc}`));
                });

                void printWindow.loadFile(tempFilePath).catch((error) => {
                    clearTimeout(timeout);
                    reject(error);
                });
            });

            // Wait for embedded base64 QR PNG to finish decoding before opening macOS Print Preview.
            await printWindow.webContents.executeJavaScript(
                `Promise.all(Array.from(document.images).map((img) => {
                    if (img.complete) {
                        return typeof img.decode === "function" ? img.decode().catch(() => {}) : Promise.resolve();
                    }
                    return new Promise((resolve) => {
                        img.addEventListener("load", () => {
                            if (typeof img.decode === "function") {
                                img.decode().catch(() => {}).finally(resolve);
                            } else {
                                resolve();
                            }
                        }, { once: true });
                        img.addEventListener("error", resolve, { once: true });
                    });
                }))`,
            );

            const printed = await new Promise<boolean>((resolve, reject) => {
                printWindow.webContents.print(
                    {
                        silent: false,
                        printBackground: true,
                    },
                    (success, failureReason) => {
                        if (success) {
                            resolve(true);
                            return;
                        }
                        if (failureReason && /cancel/i.test(failureReason)) {
                            resolve(false);
                            return;
                        }
                        reject(new Error(failureReason || "System print dialog failed."));
                    },
                );
            });

            return { printed };
        } finally {
            if (!printWindow.isDestroyed()) {
                printWindow.destroy();
            }
            await fs.promises.rm(tempFilePath, { force: true }).catch(() => {});
        }
    }

    focusMainWindow(): void {
        const win = this.getMainWindow();
        if (!win) return;
        if (win.isMinimized()) win.restore();
        win.show();
        win.focus();
    }

    closeAllChildWindows(): void {
        this.closeSettingsWindow();
        for (const child of Array.from(this.childWindows)) {
            if (!child.isDestroyed()) {
                child.close();
            }
        }
        this.childWindows.clear();
    }

    broadcastNetworkState(state: DesktopNetworkState): void {
        const targets: BrowserWindow[] = [];
        const main = this.getMainWindow();
        if (main) targets.push(main);
        targets.push(...this.getChildWindows());

        for (const win of targets) {
            if (!win.isDestroyed() && !win.webContents.isDestroyed()) {
                win.webContents.send(NETWORK_CHANGED_IPC_CHANNEL, state);
            }
        }

        const settingsWin = this.getSettingsWindow();
        if (settingsWin && !settingsWin.isDestroyed() && !settingsWin.webContents.isDestroyed()) {
            settingsWin.webContents.send(SETTINGS_NETWORK_CHANGED_IPC_CHANNEL, state);
        }
    }
}
