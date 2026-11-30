import os, { type NetworkInterfaceInfo } from "node:os";
import type { LocalEnv } from "./paths";
import { deleteAppSetting, getAppSetting, setAppSetting } from "./repositories";

export class NoLocalLanNetworkError extends Error {
    constructor(
        message = "No active local Wi-Fi or LAN network detected. Connect this MacBook to Wi-Fi to generate a scannable QR link.",
    ) {
        super(message);
        this.name = "NoLocalLanNetworkError";
    }
}

export type NetworkInterfacesMap = NodeJS.Dict<NetworkInterfaceInfo[]>;

export type LanInterfaceKind = "wifi" | "ethernet" | "bridge" | "other";

export type LanInterfaceCandidate = {
    interfaceName: string;
    address: string;
    kind: LanInterfaceKind;
    score: number;
    isPrivate: boolean;
};

export type ActiveLanResolutionSource =
    | "env_override"
    | "preferred_interface"
    | "auto"
    | "none";

export type ActiveLanState = {
    lanIp: string | null;
    interfaceName: string | null;
    kind: LanInterfaceKind | null;
    port: string;
    baseUrl: string | null;
    preferredInterface: string | null;
    interfaces: LanInterfaceCandidate[];
    source: ActiveLanResolutionSource;
};

export type LanDetectionOptions = {
    env?: LocalEnv;
    interfaces?: NetworkInterfacesMap;
    preferredHost?: string | null;
    preferredInterface?: string | null;
};

export const LAN_PREFERRED_INTERFACE_SETTING_KEY = "lan_preferred_interface";
const VALID_INTERFACE_NAME_PATTERN = /^[a-zA-Z0-9._-]{1,64}$/;

const globalForLan = globalThis as typeof globalThis & {
    __snappystripRuntimePreferredInterface?: string | null;
};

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

function parseIpv4Octets(value: string): [number, number, number, number] | null {
    const trimmed = value.trim();
    const parts = trimmed.split(".");

    if (parts.length !== 4) return null;

    const octets: number[] = [];

    for (const part of parts) {
        if (!/^(0|[1-9]\d{0,2})$/.test(part)) {
            return null;
        }

        const parsed = Number(part);
        if (!Number.isInteger(parsed) || parsed < 0 || parsed > 255) {
            return null;
        }

        octets.push(parsed);
    }

    return [octets[0], octets[1], octets[2], octets[3]];
}

export function isValidIpv4(value: string): boolean {
    return parseIpv4Octets(value) !== null;
}

export function isLoopbackIpv4(value: string): boolean {
    const octets = parseIpv4Octets(value);
    return octets !== null && octets[0] === 127;
}

export function isLinkLocalIpv4(value: string): boolean {
    const octets = parseIpv4Octets(value);
    return octets !== null && octets[0] === 169 && octets[1] === 254;
}

export function isCgnatIpv4(value: string): boolean {
    const octets = parseIpv4Octets(value);
    return octets !== null && octets[0] === 100 && octets[1] >= 64 && octets[1] <= 127;
}

export function isPrivateLanIpv4(value: string): boolean {
    const octets = parseIpv4Octets(value);

    if (!octets) return false;

    const [a, b] = octets;

    if (a === 192 && b === 168) return true;
    if (a === 10) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;

    return false;
}

export function isUsableLanIpv4(value: string): boolean {
    const octets = parseIpv4Octets(value);

    if (!octets) return false;
    if (octets[0] === 0 || octets[0] === 127) return false;
    if (octets[0] >= 224) return false; // multicast / reserved
    if (isLinkLocalIpv4(value)) return false;

    return true;
}

export function isIgnoredInterfaceName(name: string): boolean {
    return IGNORED_INTERFACE_PATTERNS.some((pattern) => pattern.test(name));
}

export function classifyLanInterfaceKind(name: string): LanInterfaceKind {
    const normalized = name.trim();

    if (normalized === "en0" || /^(wl|wlan|wi-?fi)/i.test(normalized)) {
        return "wifi";
    }

    if (/^en\d+$/.test(normalized) || /^(eth|eno|enp|ens)/i.test(normalized)) {
        return "ethernet";
    }

    if (/^bridge\d*$/i.test(normalized)) {
        return "bridge";
    }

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

function extractHostWithoutPort(hostHeader: string | null | undefined): string | null {
    if (!hostHeader) return null;

    const first = hostHeader.split(",")[0]?.trim();
    if (!first) return null;

    // IPv6 literal like [::1]:3000 is not an IPv4 address.
    if (first.startsWith("[")) return null;

    const colonIndex = first.indexOf(":");
    const hostname = colonIndex >= 0 ? first.slice(0, colonIndex) : first;

    return hostname.trim() || null;
}

function extractPortFromHostHeader(hostHeader: string | null | undefined): string | null {
    if (!hostHeader) return null;

    const first = hostHeader.split(",")[0]?.trim();
    if (!first) return null;

    if (first.startsWith("[")) {
        const closingBracket = first.indexOf("]");
        if (closingBracket < 0) return null;
        const remainder = first.slice(closingBracket + 1);
        if (!remainder.startsWith(":")) return null;
        const port = remainder.slice(1).trim();
        return isValidPort(port) ? port : null;
    }

    const colonIndex = first.lastIndexOf(":");
    if (colonIndex < 0) return null;

    const port = first.slice(colonIndex + 1).trim();
    return isValidPort(port) ? port : null;
}

function isValidPort(value: string | null | undefined): value is string {
    if (!value || !/^\d{1,5}$/.test(value)) return false;

    const numeric = Number(value);
    return Number.isInteger(numeric) && numeric >= 1 && numeric <= 65535;
}

function isIpv4Family(family: string | number): boolean {
    return family === "IPv4" || family === 4;
}

export function normalizePreferredLanInterface(value: string | null | undefined): string | null {
    if (typeof value !== "string") return null;
    const trimmed = value.trim();
    if (!trimmed || trimmed.toLowerCase() === "auto") return null;
    if (!VALID_INTERFACE_NAME_PATTERN.test(trimmed)) return null;
    if (isIgnoredInterfaceName(trimmed)) return null;
    return trimmed;
}

export function getPreferredLanInterface(env: LocalEnv = process.env): string | null {
    const envPreferred = normalizePreferredLanInterface(env.SNAPPYSTRIP_LAN_INTERFACE);
    if (envPreferred) {
        return envPreferred;
    }

    if (globalForLan.__snappystripRuntimePreferredInterface !== undefined) {
        return globalForLan.__snappystripRuntimePreferredInterface;
    }

    try {
        return normalizePreferredLanInterface(getAppSetting(LAN_PREFERRED_INTERFACE_SETTING_KEY, env));
    } catch {
        return null;
    }
}

export function setPreferredLanInterface(
    interfaceName: string | null,
    env: LocalEnv = process.env,
): string | null {
    if (interfaceName === null || interfaceName.trim() === "" || interfaceName.trim().toLowerCase() === "auto") {
        globalForLan.__snappystripRuntimePreferredInterface = null;
        deleteAppSetting(LAN_PREFERRED_INTERFACE_SETTING_KEY, env);
        return null;
    }

    const normalized = normalizePreferredLanInterface(interfaceName);
    if (!normalized) {
        throw new Error(`Invalid preferred LAN interface name: "${interfaceName}".`);
    }

    setAppSetting(LAN_PREFERRED_INTERFACE_SETTING_KEY, normalized, env);
    globalForLan.__snappystripRuntimePreferredInterface = normalized;
    return normalized;
}

export function clearRuntimePreferredLanInterfaceCache(): void {
    delete globalForLan.__snappystripRuntimePreferredInterface;
}

export function listLocalLanInterfaces(options: LanDetectionOptions = {}): LanInterfaceCandidate[] {
    const interfaces = options.interfaces ?? os.networkInterfaces();
    const preferredHost = extractHostWithoutPort(options.preferredHost);
    const preferredIp = preferredHost && isUsableLanIpv4(preferredHost) ? preferredHost : null;

    const candidates: LanInterfaceCandidate[] = [];

    for (const [interfaceName, entries] of Object.entries(interfaces)) {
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

            let score = scoreIpv4Address(address) + scoreInterfaceName(interfaceName);

            // If the incoming request already arrived on this active LAN NIC IPv4, prefer it.
            if (preferredIp && address === preferredIp) {
                score += 500;
            }

            candidates.push({
                interfaceName,
                address,
                kind: classifyLanInterfaceKind(interfaceName),
                score,
                isPrivate: isPrivateLanIpv4(address),
            });
        }
    }

    candidates.sort((left, right) => {
        if (right.score !== left.score) {
            return right.score - left.score;
        }

        const nameDiff = left.interfaceName.localeCompare(right.interfaceName);
        if (nameDiff !== 0) return nameDiff;

        return left.address.localeCompare(right.address);
    });

    return candidates;
}

export function resolveActiveLanState(
    request?: Pick<Request, "headers" | "url"> | null,
    options: Omit<LanDetectionOptions, "preferredHost"> = {},
): ActiveLanState {
    const env = options.env ?? process.env;
    const port = resolveLocalServerPort(request, env);
    const portSuffix = port === "80" ? "" : `:${port}`;
    const preferredHost = request?.headers.get("x-forwarded-host")
        || request?.headers.get("host")
        || null;

    const interfaces = listLocalLanInterfaces({
        env,
        interfaces: options.interfaces,
        preferredHost,
    });

    const configuredOverride = env.SNAPPYSTRIP_LAN_IP?.trim() || env.LAN_IP?.trim();
    const preferredInterface = options.preferredInterface !== undefined
        ? normalizePreferredLanInterface(options.preferredInterface)
        : (options.interfaces ? normalizePreferredLanInterface(env.SNAPPYSTRIP_LAN_INTERFACE) : getPreferredLanInterface(env));

    if (configuredOverride && isUsableLanIpv4(configuredOverride)) {
        const matched = interfaces.find((candidate) => candidate.address === configuredOverride) ?? null;
        return {
            lanIp: configuredOverride,
            interfaceName: matched?.interfaceName ?? null,
            kind: matched?.kind ?? null,
            port,
            baseUrl: `http://${configuredOverride}${portSuffix}`,
            preferredInterface,
            interfaces,
            source: "env_override",
        };
    }

    if (preferredInterface) {
        const preferredCandidate = interfaces.find(
            (candidate) => candidate.interfaceName === preferredInterface,
        );
        if (preferredCandidate) {
            return {
                lanIp: preferredCandidate.address,
                interfaceName: preferredCandidate.interfaceName,
                kind: preferredCandidate.kind,
                port,
                baseUrl: `http://${preferredCandidate.address}${portSuffix}`,
                preferredInterface,
                interfaces,
                source: "preferred_interface",
            };
        }
    }

    const best = interfaces[0] ?? null;
    if (!best) {
        return {
            lanIp: null,
            interfaceName: null,
            kind: null,
            port,
            baseUrl: null,
            preferredInterface,
            interfaces,
            source: "none",
        };
    }

    return {
        lanIp: best.address,
        interfaceName: best.interfaceName,
        kind: best.kind,
        port,
        baseUrl: `http://${best.address}${portSuffix}`,
        preferredInterface,
        interfaces,
        source: "auto",
    };
}

export function detectLocalLanIpv4(options: LanDetectionOptions = {}): string | null {
    const env = options.env ?? process.env;
    const configuredOverride = env.SNAPPYSTRIP_LAN_IP?.trim() || env.LAN_IP?.trim();

    if (configuredOverride && isUsableLanIpv4(configuredOverride)) {
        return configuredOverride;
    }

    const candidates = listLocalLanInterfaces(options);
    if (candidates.length === 0) {
        return null;
    }

    const preferredInterface = options.preferredInterface !== undefined
        ? normalizePreferredLanInterface(options.preferredInterface)
        : (options.interfaces ? normalizePreferredLanInterface(env.SNAPPYSTRIP_LAN_INTERFACE) : getPreferredLanInterface(env));

    if (preferredInterface) {
        const preferredCandidate = candidates.find(
            (candidate) => candidate.interfaceName === preferredInterface,
        );
        if (preferredCandidate) {
            return preferredCandidate.address;
        }
    }

    return candidates[0].address;
}

export function resolveLocalServerPort(
    request?: Pick<Request, "headers" | "url"> | null,
    env: LocalEnv = process.env,
): string {
    if (request) {
        const forwardedHost = request.headers.get("x-forwarded-host");
        const hostHeader = request.headers.get("host");
        const headerPort = extractPortFromHostHeader(forwardedHost)
            ?? extractPortFromHostHeader(hostHeader);

        if (headerPort) {
            return headerPort;
        }

        // If a Host header was explicitly provided without a port, HTTP defaults to port 80.
        if (forwardedHost || hostHeader) {
            const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
            return proto === "https" ? "443" : "80";
        }

        try {
            const parsedUrl = new URL(request.url);
            if (isValidPort(parsedUrl.port)) {
                return parsedUrl.port;
            }
            if (parsedUrl.protocol === "http:") return "80";
            if (parsedUrl.protocol === "https:") return "443";
        } catch {
            // Fall through to env port resolution.
        }
    }

    const envPort = env.PORT?.trim();
    if (isValidPort(envPort)) {
        return envPort;
    }

    const configuredAppUrl = env.NEXT_PUBLIC_APP_URL?.trim();
    if (configuredAppUrl) {
        try {
            const parsed = new URL(configuredAppUrl);
            if (isValidPort(parsed.port)) {
                return parsed.port;
            }
        } catch {
            // Ignore invalid NEXT_PUBLIC_APP_URL.
        }
    }

    return "3000";
}

export function getLocalLanBaseUrl(
    request?: Pick<Request, "headers" | "url"> | null,
    options: Omit<LanDetectionOptions, "preferredHost"> = {},
): string {
    const state = resolveActiveLanState(request, options);

    if (!state.baseUrl) {
        throw new NoLocalLanNetworkError();
    }

    return state.baseUrl;
}
