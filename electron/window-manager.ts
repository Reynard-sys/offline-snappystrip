import path from "node:path";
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
import type { DesktopNetworkState } from "./types";

export const NETWORK_CHANGED_IPC_CHANNEL = "snappystrip:network-changed";

export type WindowManagerOptions = {
    serverUrl: string;
    preloadPath?: string;
    isPackaged?: boolean;
    logger?: Pick<Console, "log" | "warn" | "error">;
};

export class DesktopWindowManager {
    private readonly serverUrl: string;
    private readonly serverOrigin: string;
    private readonly preloadPath: string;
    private readonly isPackaged: boolean;
    private readonly logger: Pick<Console, "log" | "warn" | "error">;

    private mainWindow: BrowserWindow | null = null;
    private readonly childWindows = new Set<BrowserWindow>();

    constructor(options: WindowManagerOptions) {
        this.serverUrl = options.serverUrl;
        this.serverOrigin = new URL(options.serverUrl).origin;
        this.preloadPath = options.preloadPath ?? path.join(__dirname, "preload.js");
        this.isPackaged = options.isPackaged ?? app.isPackaged;
        this.logger = options.logger ?? console;
    }

    getMainWindow(): BrowserWindow | null {
        if (this.mainWindow && !this.mainWindow.isDestroyed()) {
            return this.mainWindow;
        }
        return null;
    }

    getChildWindows(): BrowserWindow[] {
        return Array.from(this.childWindows).filter((win) => !win.isDestroyed());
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

        const template: MenuItemConstructorOptions[] = [
            ...(isMac
                ? [
                    {
                        label: app.name,
                        submenu: [
                            { role: "about" as const },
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
                submenu: [
                    isMac ? { role: "close" as const } : { role: "quit" as const },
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

        win.on("closed", () => {
            if (this.mainWindow === win) {
                this.mainWindow = null;
            }
            this.closeAllChildWindows();
        });

        await win.loadURL(this.serverUrl);
        return win;
    }

    focusMainWindow(): void {
        const win = this.getMainWindow();
        if (!win) return;
        if (win.isMinimized()) win.restore();
        win.show();
        win.focus();
    }

    closeAllChildWindows(): void {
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
    }
}
