export type LanInterfaceKind = "wifi" | "ethernet" | "bridge" | "other";

export type LanInterfaceCandidate = {
    interfaceName: string;
    address: string;
    kind: LanInterfaceKind;
    score: number;
    isPrivate: boolean;
};

export type DesktopNetworkState = {
    lanIp: string | null;
    interfaceName: string | null;
    kind: LanInterfaceKind | null;
    port: number;
    lanBaseUrl: string | null;
    preferredInterface: string | null;
    interfaces: LanInterfaceCandidate[];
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
    interfaces: LanInterfaceCandidate[];
    preferredInterface: string | null;
    online: boolean;
    platform: NodeJS.Platform;
    arch: string;
    isPackaged: boolean;
    appVersion: string;
};

export type DesktopActionResult<T = unknown> =
    | { ok: true; data: T }
    | { ok: false; error: string };

export type SnappyStripDesktopBridge = {
    readonly isElectron: true;
    readonly platform: NodeJS.Platform;
    getRuntimeInfo: () => Promise<DesktopActionResult<DesktopRuntimeInfo>>;
    refreshNetwork: () => Promise<DesktopActionResult<DesktopNetworkState>>;
    setPreferredLanInterface: (
        interfaceName: string | null,
    ) => Promise<DesktopActionResult<DesktopNetworkState>>;
    onNetworkChanged: (listener: (state: DesktopNetworkState) => void) => () => void;
    triggerOutboxFlush: (force?: boolean) => Promise<DesktopActionResult<unknown>>;
    triggerCleanup: () => Promise<DesktopActionResult<unknown>>;
};
