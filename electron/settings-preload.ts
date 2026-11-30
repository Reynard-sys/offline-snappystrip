import { contextBridge, ipcRenderer, type IpcRendererEvent } from "electron";
import type {
    BoothBackupStatus,
    BoothConnectivityCheckResult,
    BoothKioskState,
    BoothOutboxStatus,
    BoothSettingsState,
    BoothSmtpConfigInput,
    BoothSmtpSummary,
    BoothWifiPlacardData,
    BoothWifiPlacardInput,
    DesktopActionResult,
    DesktopNetworkState,
    SnappyStripSettingsBridge,
} from "./types";

// Keep preload 100% self-contained (no local runtime requires) so Electron sandbox: true
// executes cleanly without bundler overhead.
const SETTINGS_IPC_CHANNELS = {
    getState: "snappystrip-settings:get-state",
    refreshNetwork: "snappystrip-settings:refresh-network",
    setPreferredLanInterface: "snappystrip-settings:set-preferred-lan-interface",
    checkConnectivity: "snappystrip-settings:check-connectivity",
    saveWifiPlacard: "snappystrip-settings:save-wifi-placard",
    printWifiPlacard: "snappystrip-settings:print-wifi-placard",
    copyText: "snappystrip-settings:copy-text",
    getOutboxStatus: "snappystrip-settings:get-outbox-status",
    flushOutbox: "snappystrip-settings:flush-outbox",
    saveSmtpConfig: "snappystrip-settings:save-smtp-config",
    testSmtpConfig: "snappystrip-settings:test-smtp-config",
    clearSmtpConfig: "snappystrip-settings:clear-smtp-config",
    getBackupStatus: "snappystrip-settings:get-backup-status",
    setBackupEnabled: "snappystrip-settings:set-backup-enabled",
    pickBackupFolder: "snappystrip-settings:pick-backup-folder",
    resetBackupFolder: "snappystrip-settings:reset-backup-folder",
    openTodayBackupFolder: "snappystrip-settings:open-today-backup-folder",
    toggleKioskMode: "snappystrip-settings:toggle-kiosk-mode",
    networkChanged: "snappystrip-settings:network-changed",
    kioskChanged: "snappystrip-settings:kiosk-changed",
} as const;

const settingsBridge: SnappyStripSettingsBridge = {
    isElectron: true,
    platform: process.platform,
    getState: () =>
        ipcRenderer.invoke(SETTINGS_IPC_CHANNELS.getState) as Promise<
            DesktopActionResult<BoothSettingsState>
        >,
    refreshNetwork: () =>
        ipcRenderer.invoke(SETTINGS_IPC_CHANNELS.refreshNetwork) as Promise<
            DesktopActionResult<DesktopNetworkState>
        >,
    setPreferredLanInterface: (interfaceName: string | null) =>
        ipcRenderer.invoke(
            SETTINGS_IPC_CHANNELS.setPreferredLanInterface,
            interfaceName,
        ) as Promise<DesktopActionResult<DesktopNetworkState>>,
    checkConnectivity: () =>
        ipcRenderer.invoke(SETTINGS_IPC_CHANNELS.checkConnectivity) as Promise<
            DesktopActionResult<BoothConnectivityCheckResult>
        >,
    saveWifiPlacard: (input: BoothWifiPlacardInput) =>
        ipcRenderer.invoke(SETTINGS_IPC_CHANNELS.saveWifiPlacard, input) as Promise<
            DesktopActionResult<BoothWifiPlacardData>
        >,
    printWifiPlacard: (input: BoothWifiPlacardInput) =>
        ipcRenderer.invoke(SETTINGS_IPC_CHANNELS.printWifiPlacard, input) as Promise<
            DesktopActionResult<{ printed: boolean; placard: BoothWifiPlacardData }>
        >,
    copyText: (text: string) =>
        ipcRenderer.invoke(SETTINGS_IPC_CHANNELS.copyText, text) as Promise<
            DesktopActionResult<{ copied: boolean }>
        >,
    getOutboxStatus: () =>
        ipcRenderer.invoke(SETTINGS_IPC_CHANNELS.getOutboxStatus) as Promise<
            DesktopActionResult<BoothOutboxStatus>
        >,
    flushOutbox: (force = true) =>
        ipcRenderer.invoke(
            SETTINGS_IPC_CHANNELS.flushOutbox,
            Boolean(force),
        ) as Promise<DesktopActionResult<unknown>>,
    saveSmtpConfig: (input: BoothSmtpConfigInput) =>
        ipcRenderer.invoke(SETTINGS_IPC_CHANNELS.saveSmtpConfig, input) as Promise<
            DesktopActionResult<BoothSmtpSummary>
        >,
    testSmtpConfig: (input?: BoothSmtpConfigInput) =>
        ipcRenderer.invoke(SETTINGS_IPC_CHANNELS.testSmtpConfig, input) as Promise<
            DesktopActionResult<{ message: string }>
        >,
    clearSmtpConfig: () =>
        ipcRenderer.invoke(SETTINGS_IPC_CHANNELS.clearSmtpConfig) as Promise<
            DesktopActionResult<BoothSmtpSummary>
        >,
    getBackupStatus: () =>
        ipcRenderer.invoke(SETTINGS_IPC_CHANNELS.getBackupStatus) as Promise<
            DesktopActionResult<BoothBackupStatus>
        >,
    setBackupEnabled: (enabled: boolean) =>
        ipcRenderer.invoke(
            SETTINGS_IPC_CHANNELS.setBackupEnabled,
            Boolean(enabled),
        ) as Promise<DesktopActionResult<BoothBackupStatus>>,
    pickBackupFolder: () =>
        ipcRenderer.invoke(SETTINGS_IPC_CHANNELS.pickBackupFolder) as Promise<
            DesktopActionResult<{ canceled: boolean; status: BoothBackupStatus }>
        >,
    resetBackupFolder: () =>
        ipcRenderer.invoke(SETTINGS_IPC_CHANNELS.resetBackupFolder) as Promise<
            DesktopActionResult<BoothBackupStatus>
        >,
    openTodayBackupFolder: () =>
        ipcRenderer.invoke(SETTINGS_IPC_CHANNELS.openTodayBackupFolder) as Promise<
            DesktopActionResult<{ path: string }>
        >,
    toggleKioskMode: (enable?: boolean) =>
        ipcRenderer.invoke(
            SETTINGS_IPC_CHANNELS.toggleKioskMode,
            typeof enable === "boolean" ? enable : undefined,
        ) as Promise<DesktopActionResult<BoothKioskState>>,
    onNetworkChanged: (listener: (state: DesktopNetworkState) => void) => {
        if (typeof listener !== "function") {
            return () => {};
        }
        const handler = (_event: IpcRendererEvent, state: DesktopNetworkState) => {
            listener(state);
        };
        ipcRenderer.on(SETTINGS_IPC_CHANNELS.networkChanged, handler);
        return () => {
            ipcRenderer.removeListener(SETTINGS_IPC_CHANNELS.networkChanged, handler);
        };
    },
    onKioskChanged: (listener: (state: BoothKioskState) => void) => {
        if (typeof listener !== "function") {
            return () => {};
        }
        const handler = (_event: IpcRendererEvent, state: BoothKioskState) => {
            listener(state);
        };
        ipcRenderer.on(SETTINGS_IPC_CHANNELS.kioskChanged, handler);
        return () => {
            ipcRenderer.removeListener(SETTINGS_IPC_CHANNELS.kioskChanged, handler);
        };
    },
};

contextBridge.exposeInMainWorld("snappystripSettings", settingsBridge);
