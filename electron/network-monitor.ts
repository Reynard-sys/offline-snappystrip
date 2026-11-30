import { EventEmitter } from "node:events";
import os, { type NetworkInterfaceInfo } from "node:os";
import type { DesktopNetworkState, LanInterfaceCandidate, LanInterfaceKind } from "./types";

export const DEFAULT_NETWORK_POLL_INTERVAL_MS = 3_000;

export type NetworkInterfacesProvider = () => NodeJS.Dict<NetworkInterfaceInfo[]>;
export type OnlineStatusProvider = () => boolean;

const IGNORED_INTERFACE_PATTERNS: readonly RegExp[] = [
    /^lo\d*$/i,
    /^utun\d*$/i,
    /^tun\d*$/i,
    /^tap\d*$/i,
    /^ppp\d*$/i,
    /^ipsec\d*$/i,
    /^awdl\d*$/i,
    /^llw\d*$/i,
    /^anpi\d*$/i,
    /^gif\d*$/i,
    /^stf\d*$/i,
    /^docker\d*$/i,
    /^veth/i,
    /^vmnet\d*$/i,
    /^vboxnet\d*$/i,
    /^br-/i,
    /^tailscale\d*$/i,
    /^wg\d*$/i,
    /^zt/i,
    /^feth\d*$/i,
    /^ap\d*$/i,
];

const VALID_INTERFACE_NAME_PATTERN = /^[a-zA-Z0-9._-]{1,64}$/;

function parseIpv4Octets(value: string): [number, number, number, number] | null {
    const parts = value.trim().split(".");
    if (parts.length !== 4) return null;

    const octets: number[] = [];
    for (const part of parts) {
        if (!/^(0|[1-9]\d{0,2})$/.test(part)) return null;
        const parsed = Number(part);
        if (!Number.isInteger(parsed) || parsed < 0 || parsed > 255) return null;
        octets.push(parsed);
    }

    return [octets[0], octets[1], octets[2], octets[3]];
}

function isLinkLocalIpv4(ip: string): boolean {
    const octets = parseIpv4Octets(ip);
    return octets !== null && octets[0] === 169 && octets[1] === 254;
}

function isCgnatIpv4(ip: string): boolean {
    const octets = parseIpv4Octets(ip);
    return octets !== null && octets[0] === 100 && octets[1] >= 64 && octets[1] <= 127;
}

function isPrivateLanIpv4(ip: string): boolean {
    const octets = parseIpv4Octets(ip);
    if (!octets) return false;
    const [a, b] = octets;
    return (a === 192 && b === 168) || a === 10 || (a === 172 && b >= 16 && b <= 31);
}

export function isUsableLanIpv4(ip: string): boolean {
    const octets = parseIpv4Octets(ip);
    if (!octets) return false;
    if (octets[0] === 0 || octets[0] === 127 || octets[0] >= 224) return false;
    if (isLinkLocalIpv4(ip)) return false;
    return true;
}

function isIgnoredInterfaceName(name: string): boolean {
    return IGNORED_INTERFACE_PATTERNS.some((pattern) => pattern.test(name));
}

function classifyLanInterfaceKind(name: string): LanInterfaceKind {
    const normalized = name.trim();
    if (normalized === "en0" || /^(wl|wlan|wi-?fi)/i.test(normalized)) return "wifi";
    if (/^en\d+$/.test(normalized) || /^(eth|eno|enp|ens)/i.test(normalized)) return "ethernet";
    if (/^bridge\d*$/i.test(normalized)) return "bridge";
    return "other";
}

function scoreInterfaceName(name: string): number {
    const normalized = name.trim();
    if (normalized === "en0") return 100;
    if (/^en\d+$/.test(normalized)) return 85;
    if (/^(wl|wlan|wi-?fi)/i.test(normalized)) return 80;
    if (/^(eth|eno|enp|ens)/i.test(normalized)) return 75;
    if (/^bridge100$/i.test(normalized)) return 70;
    if (/^bridge\d*$/i.test(normalized)) return 60;
    return 40;
}

function scoreIpv4Address(ip: string): number {
    const octets = parseIpv4Octets(ip);
    if (!octets) return -1;
    const [a, b] = octets;
    if (a === 192 && b === 168) return 302;
    if (a === 10) return 301;
    if (a === 172 && b >= 16 && b <= 31) return 300;
    if (isCgnatIpv4(ip)) return 50;
    return 150;
}

function isIpv4Family(family: string | number): boolean {
    return family === "IPv4" || family === 4;
}

export function normalizePreferredInterface(value: string | null | undefined): string | null {
    if (typeof value !== "string") return null;
    const trimmed = value.trim();
    if (!trimmed || trimmed.toLowerCase() === "auto") return null;
    if (!VALID_INTERFACE_NAME_PATTERN.test(trimmed)) return null;
    if (isIgnoredInterfaceName(trimmed)) return null;
    return trimmed;
}

export function resolveDesktopNetworkState(options: {
    port: number;
    interfaces?: NodeJS.Dict<NetworkInterfaceInfo[]>;
    preferredInterface?: string | null;
    online?: boolean;
    env?: Record<string, string | undefined>;
    now?: Date;
}): DesktopNetworkState {
    const env = options.env ?? process.env;
    const rawInterfaces = options.interfaces ?? os.networkInterfaces();
    const portSuffix = options.port === 80 ? "" : `:${options.port}`;
    const preferredInterface = normalizePreferredInterface(
        options.preferredInterface ?? env.SNAPPYSTRIP_LAN_INTERFACE ?? null,
    );

    const candidates: LanInterfaceCandidate[] = [];
    for (const [interfaceName, entries] of Object.entries(rawInterfaces)) {
        if (!entries || isIgnoredInterfaceName(interfaceName)) {
            continue;
        }

        for (const entry of entries) {
            if (!entry || entry.internal || !isIpv4Family(entry.family)) {
                continue;
            }
            const address = entry.address.trim();
            if (!isUsableLanIpv4(address)) {
                continue;
            }
            candidates.push({
                interfaceName,
                address,
                kind: classifyLanInterfaceKind(interfaceName),
                score: scoreIpv4Address(address) + scoreInterfaceName(interfaceName),
                isPrivate: isPrivateLanIpv4(address),
            });
        }
    }

    candidates.sort((left, right) => {
        if (right.score !== left.score) return right.score - left.score;
        const nameDiff = left.interfaceName.localeCompare(right.interfaceName);
        if (nameDiff !== 0) return nameDiff;
        return left.address.localeCompare(right.address);
    });

    const envOverride = env.SNAPPYSTRIP_LAN_IP?.trim() || env.LAN_IP?.trim();
    let selected: LanInterfaceCandidate | null = null;
    let lanIp: string | null = null;

    if (envOverride && isUsableLanIpv4(envOverride)) {
        lanIp = envOverride;
        selected = candidates.find((item) => item.address === envOverride) ?? null;
    } else if (preferredInterface) {
        selected = candidates.find((item) => item.interfaceName === preferredInterface) ?? candidates[0] ?? null;
        lanIp = selected?.address ?? null;
    } else {
        selected = candidates[0] ?? null;
        lanIp = selected?.address ?? null;
    }

    return {
        lanIp,
        interfaceName: selected?.interfaceName ?? null,
        kind: selected?.kind ?? null,
        port: options.port,
        lanBaseUrl: lanIp ? `http://${lanIp}${portSuffix}` : null,
        preferredInterface,
        interfaces: candidates,
        online: options.online ?? Boolean(lanIp),
        updatedAt: (options.now ?? new Date()).toISOString(),
    };
}

function getNetworkFingerprint(state: DesktopNetworkState): string {
    return JSON.stringify({
        lanIp: state.lanIp,
        interfaceName: state.interfaceName,
        lanBaseUrl: state.lanBaseUrl,
        preferredInterface: state.preferredInterface,
        online: state.online,
        interfaces: state.interfaces.map((item) => `${item.interfaceName}:${item.address}`),
    });
}

export type LanNetworkMonitorOptions = {
    port: number;
    pollIntervalMs?: number;
    preferredInterface?: string | null;
    interfacesProvider?: NetworkInterfacesProvider;
    onlineProvider?: OnlineStatusProvider;
    env?: Record<string, string | undefined>;
    onSyncToServer?: (state: DesktopNetworkState) => Promise<void> | void;
};

export class LanNetworkMonitor extends EventEmitter {
    private readonly port: number;
    private readonly pollIntervalMs: number;
    private readonly interfacesProvider: NetworkInterfacesProvider;
    private readonly onlineProvider: OnlineStatusProvider;
    private readonly env: Record<string, string | undefined>;
    private readonly onSyncToServer?: (state: DesktopNetworkState) => Promise<void> | void;
    private preferredInterface: string | null;
    private currentState: DesktopNetworkState;
    private lastFingerprint: string;
    private timer: ReturnType<typeof setInterval> | null = null;

    constructor(options: LanNetworkMonitorOptions) {
        super();
        this.port = options.port;
        this.pollIntervalMs = Math.max(500, options.pollIntervalMs ?? DEFAULT_NETWORK_POLL_INTERVAL_MS);
        this.interfacesProvider = options.interfacesProvider ?? (() => os.networkInterfaces());
        this.onlineProvider = options.onlineProvider ?? (() => true);
        this.env = options.env ?? process.env;
        this.onSyncToServer = options.onSyncToServer;
        this.preferredInterface = normalizePreferredInterface(options.preferredInterface ?? null);

        this.currentState = this.computeSnapshot();
        this.lastFingerprint = getNetworkFingerprint(this.currentState);
    }

    private computeSnapshot(): DesktopNetworkState {
        return resolveDesktopNetworkState({
            port: this.port,
            interfaces: this.interfacesProvider(),
            preferredInterface: this.preferredInterface,
            online: this.onlineProvider(),
            env: this.env,
        });
    }

    getState(): DesktopNetworkState {
        return this.currentState;
    }

    setPreferredInterface(
        interfaceName: string | null,
        options: { skipServerSync?: boolean } = {},
    ): DesktopNetworkState {
        if (interfaceName !== null && interfaceName.trim() !== "" && interfaceName.trim().toLowerCase() !== "auto") {
            const normalized = normalizePreferredInterface(interfaceName);
            if (!normalized) {
                throw new Error(`Invalid preferred LAN interface name: "${interfaceName}".`);
            }
            this.preferredInterface = normalized;
        } else {
            this.preferredInterface = null;
        }

        return this.refreshNow(true, options);
    }

    start(): DesktopNetworkState {
        if (this.timer) {
            return this.currentState;
        }

        this.refreshNow(false);

        this.timer = setInterval(() => {
            this.refreshNow(false);
        }, this.pollIntervalMs);

        if (typeof this.timer.unref === "function") {
            this.timer.unref();
        }

        return this.currentState;
    }

    stop(): void {
        if (!this.timer) return;
        clearInterval(this.timer);
        this.timer = null;
    }

    refreshNow(
        forceNotify = false,
        options: { skipServerSync?: boolean } = {},
    ): DesktopNetworkState {
        const previous = this.currentState;
        const next = this.computeSnapshot();
        const nextFingerprint = getNetworkFingerprint(next);
        const changed = nextFingerprint !== this.lastFingerprint;

        this.currentState = next;
        this.lastFingerprint = nextFingerprint;

        if (changed || forceNotify) {
            if (this.onSyncToServer && !options.skipServerSync) {
                void Promise.resolve(this.onSyncToServer(next)).catch(() => {});
            }

            this.emit("change", next, previous);

            const becameOnline = !previous.online && next.online;
            const lanAppearedOrChanged = Boolean(next.lanIp)
                && (previous.lanIp !== next.lanIp || previous.interfaceName !== next.interfaceName);

            if (becameOnline || (next.online && lanAppearedOrChanged)) {
                this.emit("connectivity-restored", next, previous);
            }
        }

        return next;
    }
}
