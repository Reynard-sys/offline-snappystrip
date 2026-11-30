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

export type ConnectivityEndpointCheck = {
    url: string;
    ok: boolean;
    status: number | null;
    latencyMs: number | null;
    journalMode: string | null;
    error: string | null;
};

export type BoothConnectivityCheckResult = {
    checkedAt: string;
    loopback: ConnectivityEndpointCheck;
    lan: ConnectivityEndpointCheck | null;
    firewallHint: string | null;
};

export type BoothWifiSecurityType = "WPA" | "WEP" | "nopass";

export type BoothWifiPlacardInput = {
    ssid: string;
    password?: string;
    security: BoothWifiSecurityType;
    hidden: boolean;
    showPassword: boolean;
    title: string;
    subtitle: string;
};

export type BoothWifiPlacardData = {
    ssid: string;
    password: string;
    security: BoothWifiSecurityType;
    hidden: boolean;
    showPassword: boolean;
    title: string;
    subtitle: string;
    updatedAt: string | null;
    payload: string;
    qrDataUrl: string;
};

export type BoothSmtpSummary = {
    configured: boolean;
    source: "keychain" | "settings" | "env" | "none";
    host: string | null;
    port: number | null;
    secure: boolean;
    user: string | null;
    from: string | null;
    rejectUnauthorized: boolean;
    hasCredentials: boolean;
    keychainAvailable: boolean;
    updatedAt: string | null;
};

export type BoothOutboxJob = {
    id: string;
    recipientEmail: string;
    subject: string;
    deliveryMode: string;
    status: string;
    attemptCount: number;
    lastAttemptAt: string | null;
    nextAttemptAt: string | null;
    errorMessage: string | null;
    createdAt: string;
    updatedAt: string;
    sentAt: string | null;
};

export type BoothOutboxStatus = {
    summary: {
        queued: number;
        sending: number;
        sent: number;
        failed: number;
        total: number;
    };
    smtp: BoothSmtpSummary;
    jobs: BoothOutboxJob[];
};

export type BoothSmtpConfigInput = {
    host: string;
    port: number;
    secure: boolean;
    user: string;
    pass?: string;
    from: string;
    rejectUnauthorized: boolean;
};

export type BoothBackupStatus = {
    settings: {
        enabled: boolean;
        destinationDir: string;
        customDestinationDir: string | null;
        defaultDestinationDir: string;
        todayFolderDir: string;
        eventDate: string;
    };
    today: {
        photos: number;
        videos: number;
        totalFiles: number;
        totalBytes: number;
    };
    total: {
        photos: number;
        videos: number;
        totalFiles: number;
        totalBytes: number;
    };
    lastBackupAt: string | null;
    lastError: {
        message: string;
        code: string | null;
        occurredAt: string;
        mediaType: string | null;
    } | null;
};

export type BoothKioskState = {
    kioskMode: boolean;
    isFullScreen: boolean;
};

export type BoothSettingsState = {
    runtime: DesktopRuntimeInfo;
    network: DesktopNetworkState;
    wifi: BoothWifiPlacardData | null;
    outbox: BoothOutboxStatus | null;
    backup: BoothBackupStatus | null;
    kiosk: BoothKioskState;
};

export type SnappyStripSettingsBridge = {
    readonly isElectron: true;
    readonly platform: NodeJS.Platform;
    getState: () => Promise<DesktopActionResult<BoothSettingsState>>;
    refreshNetwork: () => Promise<DesktopActionResult<DesktopNetworkState>>;
    setPreferredLanInterface: (
        interfaceName: string | null,
    ) => Promise<DesktopActionResult<DesktopNetworkState>>;
    checkConnectivity: () => Promise<DesktopActionResult<BoothConnectivityCheckResult>>;
    saveWifiPlacard: (
        input: BoothWifiPlacardInput,
    ) => Promise<DesktopActionResult<BoothWifiPlacardData>>;
    printWifiPlacard: (
        input: BoothWifiPlacardInput,
    ) => Promise<DesktopActionResult<{ printed: boolean; placard: BoothWifiPlacardData }>>;
    copyText: (text: string) => Promise<DesktopActionResult<{ copied: boolean }>>;
    getOutboxStatus: () => Promise<DesktopActionResult<BoothOutboxStatus>>;
    flushOutbox: (force?: boolean) => Promise<DesktopActionResult<unknown>>;
    saveSmtpConfig: (
        input: BoothSmtpConfigInput,
    ) => Promise<DesktopActionResult<BoothSmtpSummary>>;
    testSmtpConfig: (
        input?: BoothSmtpConfigInput,
    ) => Promise<DesktopActionResult<{ message: string }>>;
    clearSmtpConfig: () => Promise<DesktopActionResult<BoothSmtpSummary>>;
    getBackupStatus: () => Promise<DesktopActionResult<BoothBackupStatus>>;
    setBackupEnabled: (enabled: boolean) => Promise<DesktopActionResult<BoothBackupStatus>>;
    pickBackupFolder: () => Promise<
        DesktopActionResult<{ canceled: boolean; status: BoothBackupStatus }>
    >;
    resetBackupFolder: () => Promise<DesktopActionResult<BoothBackupStatus>>;
    openTodayBackupFolder: () => Promise<DesktopActionResult<{ path: string }>>;
    toggleKioskMode: (enable?: boolean) => Promise<DesktopActionResult<BoothKioskState>>;
    onNetworkChanged: (listener: (state: DesktopNetworkState) => void) => () => void;
    onKioskChanged: (listener: (state: BoothKioskState) => void) => () => void;
};
