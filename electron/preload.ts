import { contextBridge, ipcRenderer, type IpcRendererEvent } from "electron";
import type {
    DesktopActionResult,
    DesktopNetworkState,
    DesktopRuntimeInfo,
    SnappyStripDesktopBridge,
} from "./types";

// Keep preload 100% self-contained (no local runtime requires) so Electron sandbox: true
// executes cleanly without bundler overhead.
const IPC_CHANNELS = {
    getRuntimeInfo: "snappystrip:get-runtime-info",
    refreshNetwork: "snappystrip:refresh-network",
    setPreferredLanInterface: "snappystrip:set-preferred-lan-interface",
    triggerOutboxFlush: "snappystrip:trigger-outbox-flush",
    triggerCleanup: "snappystrip:trigger-cleanup",
    networkChanged: "snappystrip:network-changed",
} as const;

const desktopBridge: SnappyStripDesktopBridge = {
    isElectron: true,
    platform: process.platform,
    getRuntimeInfo: () =>
        ipcRenderer.invoke(IPC_CHANNELS.getRuntimeInfo) as Promise<
            DesktopActionResult<DesktopRuntimeInfo>
        >,
    refreshNetwork: () =>
        ipcRenderer.invoke(IPC_CHANNELS.refreshNetwork) as Promise<
            DesktopActionResult<DesktopNetworkState>
        >,
    setPreferredLanInterface: (interfaceName: string | null) =>
        ipcRenderer.invoke(
            IPC_CHANNELS.setPreferredLanInterface,
            interfaceName,
        ) as Promise<DesktopActionResult<DesktopNetworkState>>,
    onNetworkChanged: (listener: (state: DesktopNetworkState) => void) => {
        if (typeof listener !== "function") {
            return () => {};
        }
        const handler = (_event: IpcRendererEvent, state: DesktopNetworkState) => {
            listener(state);
        };
        ipcRenderer.on(IPC_CHANNELS.networkChanged, handler);
        return () => {
            ipcRenderer.removeListener(IPC_CHANNELS.networkChanged, handler);
        };
    },
    triggerOutboxFlush: (force = false) =>
        ipcRenderer.invoke(
            IPC_CHANNELS.triggerOutboxFlush,
            Boolean(force),
        ) as Promise<DesktopActionResult<unknown>>,
    triggerCleanup: () =>
        ipcRenderer.invoke(IPC_CHANNELS.triggerCleanup) as Promise<
            DesktopActionResult<unknown>
        >,
};

contextBridge.exposeInMainWorld("snappystripDesktop", desktopBridge);
