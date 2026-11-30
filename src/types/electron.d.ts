export type DesktopLanInterfaceKind = "wifi" | "ethernet" | "bridge" | "other";

export type DesktopLanInterfaceCandidate = {
    interfaceName: string;
    address: string;
    kind: DesktopLanInterfaceKind;
    score: number;
    isPrivate: boolean;
};

export type DesktopNetworkState = {
    lanIp: string | null;
    interfaceName: string | null;
    kind: DesktopLanInterfaceKind | null;
    port: number;
    lanBaseUrl: string | null;
    preferredInterface: string | null;
    interfaces: DesktopLanInterfaceCandidate[];
    online: boolean;
    updatedAt: string;
};

export type DesktopRuntimeInfo = {
    serverUrl: string;
    serverPort: number;
    bindHost: string;
    lanIp: string | null;
    lanInterface: string | null;
    lanBaseUrl: string | null;
    interfaces: DesktopLanInterfaceCandidate[];
    preferredInterface: string | null;
    online: boolean;
    platform: string;
    arch: string;
    isPackaged: boolean;
    appVersion: string;
};

export type DesktopActionResult<T = unknown> =
    | { ok: true; data: T }
    | { ok: false; error: string };

export type SnappyStripDesktopBridge = {
    readonly isElectron: true;
    readonly platform: string;
    getRuntimeInfo: () => Promise<DesktopActionResult<DesktopRuntimeInfo>>;
    refreshNetwork: () => Promise<DesktopActionResult<DesktopNetworkState>>;
    setPreferredLanInterface: (
        interfaceName: string | null,
    ) => Promise<DesktopActionResult<DesktopNetworkState>>;
    onNetworkChanged: (listener: (state: DesktopNetworkState) => void) => () => void;
    triggerOutboxFlush: (force?: boolean) => Promise<DesktopActionResult<unknown>>;
    triggerCleanup: () => Promise<DesktopActionResult<unknown>>;
};

declare global {
    interface Window {
        snappystripDesktop?: SnappyStripDesktopBridge;
    }
}

export {};
