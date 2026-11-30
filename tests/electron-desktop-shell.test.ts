import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, it } from "node:test";
import { NextRequest } from "next/server";

import {
    ElectronBackgroundServices,
    type HttpJsonResult,
} from "../electron/background-services";
import {
    LanNetworkMonitor,
    resolveDesktopNetworkState,
} from "../electron/network-monitor";
import {
    buildDesktopCspHeader,
    createHardenedWebPreferences,
    isAllowedAppOrigin,
    isAllowedExternalUrl,
    isAllowedPrintWindowUrl,
    resolveMediaPermissionGrant,
} from "../electron/security";
import {
    EmbeddedNextServerManager,
    findAvailablePort,
    resolveStandaloneDir,
} from "../electron/server-manager";
import {
    clearRuntimePreferredLanInterfaceCache,
    closeLocalDatabase,
    createMediaAsset,
    getPreferredLanInterface,
    resolveActiveLanState,
    setPreferredLanInterface,
    writeMediaFile,
} from "@/lib/local";
import { rewriteQrDownloadUrlBase } from "@/lib/qr-download-link";
import {
    GET as getNetworkRoute,
    POST as postNetworkRoute,
} from "@/app/api/system/network/route";
import { GET as getHealthRoute } from "@/app/api/health/route";
import { POST as postCleanupRoute } from "@/app/api/cleanup/expired/route";
import { GET as getOutboxRoute } from "@/app/api/email/outbox/route";

const projectRoot = process.cwd();
const tempDirs: string[] = [];

function createTempDir(prefix: string): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
    tempDirs.push(dir);
    return dir;
}

function makeNic(
    address: string,
    internal = false,
): os.NetworkInterfaceInfo {
    return {
        address,
        netmask: "255.255.255.0",
        family: "IPv4",
        mac: "00:11:22:33:44:55",
        internal,
        cidr: `${address}/24`,
    };
}

function isProcessAlive(pid: number): boolean {
    try {
        process.kill(pid, 0);
        return true;
    } catch (error) {
        return (error as NodeJS.ErrnoException)?.code === "EPERM";
    }
}

async function httpRequestJson(
    url: string,
    options: { method?: string; headers?: Record<string, string>; body?: unknown } = {},
): Promise<{ status: number; body: Record<string, unknown> | null; raw: string }> {
    return new Promise((resolve, reject) => {
        const parsed = new URL(url);
        const payload = options.body !== undefined ? JSON.stringify(options.body) : undefined;
        const headers: Record<string, string> = { ...(options.headers ?? {}) };
        if (payload !== undefined) {
            headers["Content-Type"] = "application/json";
            headers["Content-Length"] = String(Buffer.byteLength(payload));
        }

        const req = http.request(
            {
                hostname: parsed.hostname,
                port: parsed.port,
                path: `${parsed.pathname}${parsed.search}`,
                method: options.method ?? "GET",
                headers,
                timeout: 10_000,
            },
            (res) => {
                const chunks: Buffer[] = [];
                res.on("data", (chunk: Buffer) => chunks.push(chunk));
                res.on("end", () => {
                    const raw = Buffer.concat(chunks).toString("utf8");
                    let body: Record<string, unknown> | null = null;
                    try {
                        body = raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
                    } catch {
                        body = null;
                    }
                    resolve({ status: res.statusCode ?? 0, body, raw });
                });
            },
        );
        req.on("error", reject);
        if (payload !== undefined) req.write(payload);
        req.end();
    });
}

afterEach(() => {
    closeLocalDatabase();
    clearRuntimePreferredLanInterfaceCache();
    delete process.env.SNAPPYSTRIP_DATA_DIR;
    delete process.env.SNAPPYSTRIP_INTERNAL_AUTH_TOKEN;
    delete process.env.CRON_SECRET;

    while (tempDirs.length > 0) {
        const dir = tempDirs.pop();
        if (dir) {
            fs.rmSync(dir, { recursive: true, force: true });
        }
    }
});

describe("Electron security, CSP, permissions, and print window policy", () => {
    const origin = "http://localhost:3000";

    it("enforces strict BrowserWindow hardening defaults", () => {
        const prefs = createHardenedWebPreferences("/tmp/preload.js");
        assert.equal(prefs.contextIsolation, true);
        assert.equal(prefs.sandbox, true);
        assert.equal(prefs.nodeIntegration, false);
        assert.equal(prefs.nodeIntegrationInWorker, false);
        assert.equal(prefs.nodeIntegrationInSubFrames, false);
        assert.equal(prefs.webviewTag, false);
        assert.equal(prefs.webSecurity, true);
        assert.equal(prefs.allowRunningInsecureContent, false);
        assert.equal(prefs.experimentalFeatures, false);
        assert.equal(prefs.backgroundThrottling, false);
        assert.equal(prefs.preload, "/tmp/preload.js");
    });

    it("allows only same-origin /print/<jobId> child windows and blocks everything else", () => {
        assert.equal(
            isAllowedPrintWindowUrl(
                "http://localhost:3000/print/550e8400-e29b-41d4-a716-446655440000",
                origin,
            ),
            true,
        );
        assert.equal(
            isAllowedPrintWindowUrl("http://localhost:3000/print/m1a2b3-x9y8z7", origin),
            true,
        );

        assert.equal(isAllowedPrintWindowUrl("http://localhost:3000/download", origin), false);
        assert.equal(isAllowedPrintWindowUrl("http://localhost:3000/options", origin), false);
        assert.equal(isAllowedPrintWindowUrl("http://localhost:3000/print/", origin), false);
        assert.equal(
            isAllowedPrintWindowUrl("http://localhost:3000/print/../options", origin),
            false,
        );
        assert.equal(
            isAllowedPrintWindowUrl(
                "https://evil.example/print/550e8400-e29b-41d4-a716-446655440000",
                origin,
            ),
            false,
        );
        assert.equal(isAllowedPrintWindowUrl("javascript:alert(1)", origin), false);
        assert.equal(isAllowedPrintWindowUrl("file:///etc/passwd", origin), false);
    });

    it("validates app origins and external URLs strictly", () => {
        assert.equal(isAllowedAppOrigin("http://localhost:3000/photobooth", origin), true);
        assert.equal(isAllowedAppOrigin("http://localhost:3001/photobooth", origin), false);
        assert.equal(isAllowedAppOrigin("https://example.com", origin), false);
        assert.equal(isAllowedAppOrigin("not-a-url", origin), false);

        assert.equal(isAllowedExternalUrl("https://snappystrip.com/privacy"), true);
        assert.equal(isAllowedExternalUrl("http://snappystrip.com"), false);
        assert.equal(isAllowedExternalUrl("file:///Applications/Safari.app"), false);
        assert.equal(isAllowedExternalUrl("smb://192.168.1.1/share"), false);
    });

    it("builds a strict desktop CSP forbidding eval and external origins while supporting canvas/WebCodecs", () => {
        const csp = buildDesktopCspHeader();
        assert.match(csp, /default-src 'self'/);
        assert.match(csp, /object-src 'none'/);
        assert.match(csp, /base-uri 'self'/);
        assert.match(csp, /img-src 'self' data: blob:/);
        assert.match(csp, /media-src 'self' data: blob:/);
        assert.match(csp, /connect-src 'self' data: blob:/);
        assert.doesNotMatch(csp, /unsafe-eval/i);
        assert.doesNotMatch(csp, /\*/);
    });

    it("requests macOS camera/microphone TCC access only for requested media types", async () => {
        const asked: string[] = [];

        const grantedCamera = await resolveMediaPermissionGrant({
            mediaTypes: ["video"],
            platform: "darwin",
            getMediaAccessStatus: (target) => (target === "camera" ? "not-determined" : "denied"),
            askForMediaAccess: async (target) => {
                asked.push(target);
                return true;
            },
        });
        assert.equal(grantedCamera, true);
        assert.deepEqual(asked, ["camera"]);

        const deniedMic = await resolveMediaPermissionGrant({
            mediaTypes: ["video", "audio"],
            platform: "darwin",
            getMediaAccessStatus: (target) => (target === "camera" ? "granted" : "denied"),
            askForMediaAccess: async () => true,
        });
        assert.equal(deniedMic, false);
    });

    it("keeps preload self-contained for sandbox: true and never exposes raw ipcRenderer", () => {
        const preloadSrc = fs.readFileSync(path.join(projectRoot, "electron", "preload.ts"), "utf8");
        assert.doesNotMatch(preloadSrc, /require\s*\(/);
        assert.doesNotMatch(preloadSrc, /from\s+["']node:/);
        assert.doesNotMatch(preloadSrc, /ipcRenderer\s*,?\s*\}/);
        assert.match(preloadSrc, /contextBridge\.exposeInMainWorld\s*\(\s*["']snappystripDesktop["']/);
    });
});

describe("Active LAN IPv4 detection and dynamic QR URL updates", () => {
    it("ranks en0 > USB Ethernet (en5) > bridge100 and ignores virtual/VPN/link-local interfaces", () => {
        const allNics: NodeJS.Dict<os.NetworkInterfaceInfo[]> = {
            lo0: [makeNic("127.0.0.1", true)],
            utun3: [makeNic("10.8.0.2")],
            awdl0: [makeNic("169.254.12.34")],
            anpi0: [makeNic("169.254.99.1")],
            tailscale0: [makeNic("100.64.10.2")],
            bridge100: [makeNic("192.168.2.1")],
            en5: [makeNic("192.168.8.105")],
            en0: [makeNic("192.168.8.100")],
        };

        const withWifi = resolveDesktopNetworkState({ port: 3000, interfaces: allNics, env: {} });
        assert.equal(withWifi.interfaceName, "en0");
        assert.equal(withWifi.lanIp, "192.168.8.100");
        assert.equal(withWifi.kind, "wifi");
        assert.equal(withWifi.lanBaseUrl, "http://192.168.8.100:3000");
        assert.deepEqual(
            withWifi.interfaces.map((i) => i.interfaceName),
            ["en0", "en5", "bridge100"],
        );

        // When Wi-Fi disconnects, automatically falls back to USB Ethernet (en5).
        const { en0: _dropWifi, ...usbAndBridge } = allNics;
        void _dropWifi;
        const withUsb = resolveDesktopNetworkState({ port: 3000, interfaces: usbAndBridge, env: {} });
        assert.equal(withUsb.interfaceName, "en5");
        assert.equal(withUsb.lanIp, "192.168.8.105");
        assert.equal(withUsb.kind, "ethernet");
        assert.equal(withUsb.lanBaseUrl, "http://192.168.8.105:3000");

        // When USB Ethernet disconnects, falls back to macOS bridge100.
        const { en5: _dropUsb, ...bridgeOnly } = usbAndBridge;
        void _dropUsb;
        const withBridge = resolveDesktopNetworkState({ port: 3000, interfaces: bridgeOnly, env: {} });
        assert.equal(withBridge.interfaceName, "bridge100");
        assert.equal(withBridge.lanIp, "192.168.2.1");
        assert.equal(withBridge.kind, "bridge");
        assert.equal(withBridge.lanBaseUrl, "http://192.168.2.1:3000");

        // Operator preferred interface overrides auto when active, and falls back when unplugged.
        const preferUsb = resolveDesktopNetworkState({
            port: 3000,
            interfaces: allNics,
            preferredInterface: "en5",
            env: {},
        });
        assert.equal(preferUsb.interfaceName, "en5");
        assert.equal(preferUsb.lanIp, "192.168.8.105");

        const preferUsbUnplugged = resolveDesktopNetworkState({
            port: 3000,
            interfaces: { en0: [makeNic("192.168.8.100")] },
            preferredInterface: "en5",
            env: {},
        });
        assert.equal(preferUsbUnplugged.interfaceName, "en0");
        assert.equal(preferUsbUnplugged.lanIp, "192.168.8.100");
    });

    it("emits change and connectivity-restored events when network interfaces switch", () => {
        let currentNics: NodeJS.Dict<os.NetworkInterfaceInfo[]> = {
            en0: [makeNic("192.168.1.50")],
        };
        let online = false;
        const changes: string[] = [];
        const restores: string[] = [];
        const synced: Array<string | null> = [];

        const monitor = new LanNetworkMonitor({
            port: 3000,
            pollIntervalMs: 60_000,
            interfacesProvider: () => currentNics,
            onlineProvider: () => online,
            env: {},
            onSyncToServer: (state) => {
                synced.push(state.lanBaseUrl);
            },
        });

        monitor.on("change", (state) => changes.push(`${state.interfaceName}:${state.lanBaseUrl}`));
        monitor.on("connectivity-restored", (state) => restores.push(`${state.interfaceName}:${state.lanBaseUrl}`));

        assert.equal(monitor.getState().lanBaseUrl, "http://192.168.1.50:3000");

        // Switch to venue travel router and come online.
        currentNics = { en5: [makeNic("192.168.8.100")] };
        online = true;
        const next = monitor.refreshNow();
        assert.equal(next.lanBaseUrl, "http://192.168.8.100:3000");
        assert.equal(changes.length, 1);
        assert.equal(restores.length, 1);
        assert.deepEqual(synced, ["http://192.168.8.100:3000"]);

        // Re-running with identical state does not emit duplicate noise.
        monitor.refreshNow();
        assert.equal(changes.length, 1);

        // setPreferredInterface with skipServerSync emits change for UI without firing a duplicate server sync.
        monitor.setPreferredInterface("en5", { skipServerSync: true });
        assert.equal(changes.length, 2);
        assert.equal(synced.length, 1);
        monitor.stop();
    });

    it("rewrites QR download URL origin cleanly while preserving photo & video tokens", () => {
        const original = "http://192.168.1.40:3000/d/photoToken123?video=videoToken456";
        const updated = rewriteQrDownloadUrlBase(original, "http://192.168.8.100:3000");
        assert.equal(updated, "http://192.168.8.100:3000/d/photoToken123?video=videoToken456");

        // No-op when origin already matches or target is null.
        assert.equal(rewriteQrDownloadUrlBase(updated, "http://192.168.8.100:3000"), updated);
        assert.equal(rewriteQrDownloadUrlBase(updated, null), updated);
    });

    it("persists preferred LAN interface via SQLite app_settings and /api/system/network", async () => {
        const dataDir = createTempDir("snappystrip-net-");
        process.env.SNAPPYSTRIP_DATA_DIR = dataDir;
        process.env.SNAPPYSTRIP_INTERNAL_AUTH_TOKEN = "test-internal-token-123";
        process.env.CRON_SECRET = "external-cron-secret";

        // Rejects unauthorized requests when secret is set.
        const unauthRes = await getNetworkRoute(
            new NextRequest("http://192.168.8.100:3000/api/system/network", {
                headers: { host: "192.168.8.100:3000" },
            }),
        );
        assert.equal(unauthRes.status, 401);

        // Accepts internal Electron token cleanly on /api/system/network, /api/cleanup/expired, /api/email/outbox.
        const setRes = await postNetworkRoute(
            new NextRequest("http://127.0.0.1:3000/api/system/network", {
                method: "POST",
                headers: {
                    host: "127.0.0.1:3000",
                    "content-type": "application/json",
                    "x-snappystrip-internal-token": "test-internal-token-123",
                },
                body: JSON.stringify({ preferredInterface: "en5" }),
            }),
        );
        assert.equal(setRes.status, 200);
        const setBody = (await setRes.json()) as { preferredInterface: string | null };
        assert.equal(setBody.preferredInterface, "en5");
        assert.equal(getPreferredLanInterface(), "en5");

        const resolvedWithPref = resolveActiveLanState(null, {
            interfaces: {
                en0: [makeNic("192.168.1.10")],
                en5: [makeNic("192.168.8.55")],
            },
            preferredInterface: getPreferredLanInterface(),
            env: { PORT: "3000" },
        });
        assert.equal(resolvedWithPref.lanIp, "192.168.8.55");
        assert.equal(resolvedWithPref.source, "preferred_interface");

        // Reset back to auto.
        setPreferredLanInterface(null);
        assert.equal(getPreferredLanInterface(), null);

        // Verify /api/health, /api/cleanup/expired, and /api/email/outbox work with internal token.
        const healthRes = await getHealthRoute(
            new NextRequest("http://127.0.0.1:3000/api/health", {
                headers: { host: "127.0.0.1:3000" },
            }),
        );
        assert.equal(healthRes.status, 200);
        const healthBody = (await healthRes.json()) as { ok: boolean; journalMode: string };
        assert.equal(healthBody.ok, true);
        assert.equal(healthBody.journalMode, "wal");

        const cleanupRes = await postCleanupRoute(
            new NextRequest("http://127.0.0.1:3000/api/cleanup/expired", {
                method: "POST",
                headers: {
                    host: "127.0.0.1:3000",
                    "x-snappystrip-internal-token": "test-internal-token-123",
                },
            }),
        );
        assert.equal(cleanupRes.status, 200);

        const outboxRes = await getOutboxRoute(
            new NextRequest("http://127.0.0.1:3000/api/email/outbox", {
                headers: {
                    host: "127.0.0.1:3000",
                    "x-snappystrip-internal-token": "test-internal-token-123",
                },
            }),
        );
        assert.equal(outboxRes.status, 200);
    });
});

describe("Background Electron services (cleanup & connectivity-triggered email outbox)", () => {
    it("runs startup cleanup & outbox flush, hourly cleanup, and force-flushes on connectivity return", async () => {
        const calls: Array<{ method: string; path: string; body?: Record<string, unknown> }> = [];
        let online = false;

        const services = new ElectronBackgroundServices({
            serverPort: 3000,
            internalAuthToken: "token",
            cleanupIntervalMs: 1_000,
            outboxPollIntervalMs: 1_000,
            connectivityFlushDebounceMs: 60,
            isOnline: () => online,
            apiInvoker: async (method, apiPath, body): Promise<HttpJsonResult> => {
                calls.push({ method, path: apiPath, body });
                return { ok: true, status: 200, data: { ok: true } };
            },
        });

        services.start();
        await new Promise((r) => setTimeout(r, 30));

        // Startup runs both cleanup and non-forced outbox flush.
        assert.ok(calls.some((c) => c.path === "/api/cleanup/expired"));
        assert.ok(calls.some((c) => c.path === "/api/email/outbox" && c.body?.force === false));

        // Rapid connectivity-restored notifications debounce into a single force=true flush.
        online = true;
        services.notifyConnectivityRestored("wifi-1");
        services.notifyConnectivityRestored("wifi-2");
        await new Promise((r) => setTimeout(r, 140));

        const forcedFlushes = calls.filter(
            (c) => c.path === "/api/email/outbox" && c.body?.force === true,
        );
        assert.equal(forcedFlushes.length, 1);

        services.stop();
        assert.equal(services.isRunning, false);
        const callCountAfterStop = calls.length;
        await new Promise((r) => setTimeout(r, 150));
        assert.equal(calls.length, callCountAfterStop);
    });
});

describe("Embedded Next.js server lifecycle & zero-orphan process management", () => {
    it("resolves standalone paths for dev, packaged app, and env overrides", () => {
        assert.equal(
            resolveStandaloneDir({ isPackaged: false, appPath: "/repo", env: {} }),
            path.join("/repo", ".next", "standalone"),
        );
        assert.equal(
            resolveStandaloneDir({
                isPackaged: true,
                resourcesPath: "/Applications/SnappyStrip.app/Contents/Resources",
                env: {},
            }),
            path.join("/Applications/SnappyStrip.app/Contents/Resources", "standalone"),
        );
        assert.equal(
            resolveStandaloneDir({
                isPackaged: false,
                env: { SNAPPYSTRIP_STANDALONE_DIR: "/custom/standalone" },
            }),
            path.resolve("/custom/standalone"),
        );
    });

    it("falls back to an available port when the preferred port is busy", async () => {
        const blocker = net.createServer();
        await new Promise<void>((resolve) => blocker.listen(0, "0.0.0.0", () => resolve()));
        const busyPort = (blocker.address() as net.AddressInfo).port;

        try {
            const allocated = await findAvailablePort(busyPort, "0.0.0.0", false);
            assert.notEqual(allocated, busyPort);
            assert.ok(allocated >= 1 && allocated <= 65535);

            await assert.rejects(
                () => findAvailablePort(busyPort, "0.0.0.0", true),
                /already in use/i,
            );
        } finally {
            await new Promise<void>((resolve) => blocker.close(() => resolve()));
        }
    });

    it("self-terminates standalone-runner cleanly if parent stdin pipe closes (zero orphan guard)", async () => {
        const mockDir = createTempDir("snappystrip-orphan-guard-");
        fs.writeFileSync(
            path.join(mockDir, "server.js"),
            `const http = require("node:http");
const s = http.createServer((_req, res) => { res.end("ok"); });
s.listen(0, "127.0.0.1", () => { process.stdout.write("READY\\n"); });
`,
        );

        const runnerPath = path.join(projectRoot, "dist-electron", "standalone-runner.js");
        assert.ok(fs.existsSync(runnerPath), "dist-electron/standalone-runner.js must be built");

        const child = spawn(process.execPath, [runnerPath], {
            cwd: mockDir,
            env: {
                ...process.env,
                SNAPPYSTRIP_STANDALONE_DIR: mockDir,
                SNAPPYSTRIP_PARENT_PID: String(process.pid),
            },
            stdio: ["pipe", "pipe", "pipe"],
        });

        await new Promise<void>((resolve, reject) => {
            const timeout = setTimeout(() => reject(new Error("Mock server did not start")), 5_000);
            child.stdout?.on("data", (chunk: Buffer) => {
                if (chunk.toString("utf8").includes("READY")) {
                    clearTimeout(timeout);
                    resolve();
                }
            });
            child.once("exit", (code) => {
                clearTimeout(timeout);
                reject(new Error(`Mock server exited early with code ${code}`));
            });
        });

        assert.ok(child.pid && isProcessAlive(child.pid));

        // Simulate abrupt parent death closing stdin pipe.
        const exitPromise = new Promise<number | null>((resolve) => {
            child.once("exit", (code) => resolve(code));
        });
        child.stdin?.destroy();

        const exitCode = await Promise.race([
            exitPromise,
            new Promise<never>((_, reject) =>
                setTimeout(() => reject(new Error("Orphan guard did not terminate child")), 5_000),
            ),
        ]);

        assert.equal(exitCode, 0);
        assert.equal(isProcessAlive(child.pid), false);
    });

    it("boots the real built Next.js standalone server under ELECTRON_RUN_AS_NODE, runs cleanup/outbox, and shuts down with zero orphans", async () => {
        const standaloneDir = path.join(projectRoot, ".next", "standalone");
        assert.ok(
            fs.existsSync(path.join(standaloneDir, "server.js")),
            ".next/standalone/server.js must exist (run npm run build first)",
        );

        const dataDir = createTempDir("snappystrip-live-standalone-");
        // Seed an expired temp media file to verify ElectronBackgroundServices cleans it up via the live server.
        const seedEnv = { SNAPPYSTRIP_DATA_DIR: dataDir };
        await writeMediaFile({
            bucket: "temp",
            objectKey: "expired-test-photo.jpg",
            data: Buffer.from("fake-jpg-bytes"),
            env: seedEnv,
        });
        createMediaAsset(
            {
                bucket: "temp",
                objectKey: "expired-test-photo.jpg",
                mediaType: "final_image",
                mimeType: "image/jpeg",
                sizeBytes: 14,
                source: "render",
                expiresAt: new Date(Date.now() - 60_000).toISOString(),
            },
            seedEnv,
        );
        closeLocalDatabase();

        // Resolve the real Electron arm64 binary so we test ELECTRON_RUN_AS_NODE=1 + better-sqlite3 N-API.
        const requireFromHere = createRequire(import.meta.url);
        const electronBinaryPath = requireFromHere("electron") as string;

        const manager = new EmbeddedNextServerManager({
            standaloneDir,
            runnerScriptPath: path.join(projectRoot, "dist-electron", "standalone-runner.js"),
            execPath: electronBinaryPath,
            useElectronAsNode: true,
            bindHost: "0.0.0.0",
            preferredPort: 3491,
            dataDir,
            readinessTimeoutMs: 25_000,
            stopTimeoutMs: 4_000,
        });

        let spawnedPid = 0;

        try {
            const started = await manager.start();
            spawnedPid = started.pid;

            assert.equal(started.bindHost, "0.0.0.0");
            assert.equal(manager.isRunning, true);
            assert.equal(isProcessAlive(spawnedPid), true);

            // Verify readiness on localhost (secure context URL).
            const healthRes = await httpRequestJson(`${started.localUrl}/api/health`);
            assert.equal(healthRes.status, 200);
            assert.equal(healthRes.body?.ok, true);
            assert.equal(healthRes.body?.status, "ready");
            assert.equal(healthRes.body?.journalMode, "wal");
            assert.equal(healthRes.body?.electronShell, true);

            // Verify home page and /print/[jobId] route render cleanly from standalone server.
            const homeRes = await httpRequestJson(`${started.localUrl}/`);
            assert.equal(homeRes.status, 200);
            assert.match(homeRes.raw, /SnappyStrip/i);

            const printRes = await httpRequestJson(
                `${started.localUrl}/print/550e8400-e29b-41d4-a716-446655440000`,
            );
            assert.equal(printRes.status, 200);

            // Verify ElectronBackgroundServices cleans up the expired temp file & queries outbox.
            const bgServices = new ElectronBackgroundServices({
                serverPort: started.port,
                internalAuthToken: started.internalAuthToken,
            });
            const cleanupOutcome = await bgServices.runCleanup("test");
            assert.equal(cleanupOutcome.ok, true);
            assert.equal(
                (cleanupOutcome.data as { deletedFiles?: number })?.deletedFiles,
                1,
            );

            const outboxOutcome = await bgServices.runOutboxFlush(true, "test");
            assert.equal(outboxOutcome.ok, true);
            assert.equal(
                (outboxOutcome.data as { skippedReason?: string })?.skippedReason,
                "empty",
            );

            bgServices.stop();
        } finally {
            await manager.stop();
        }

        assert.equal(manager.isRunning, false);
        assert.ok(spawnedPid > 0);
        assert.equal(isProcessAlive(spawnedPid), false);
    });
});
