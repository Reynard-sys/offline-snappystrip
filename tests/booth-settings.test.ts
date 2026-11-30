import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { afterEach, describe, it } from "node:test";
import { NextRequest } from "next/server";

import { checkLocalConnectivity } from "../electron/connectivity";
import { isAuthorizedSettingsSender } from "../electron/security";
import { resolveSmtpTestBody, SmtpVault, type SafeStorageAdapter } from "../electron/smtp-vault";
import {
    buildPrintablePlacardHtml,
    buildWifiQrPayload,
    escapeHtml,
    escapeWifiQrField,
    generateWifiQrDataUrl,
    WifiPlacardStore,
} from "../electron/wifi-placard";
import {
    getRuntimeSmtpConfigOverride,
    getSmtpConfigSummary,
    resolveSmtpConfig,
    setRuntimeSmtpConfigOverride,
    SMTP_CONFIG_SETTING_KEY,
} from "@/lib/backend/email";
import { encryptJsonValue } from "@/lib/backend/encryption";
import { closeLocalDatabase, getAppSetting, setAppSettingJson } from "@/lib/local";
import {
    DELETE as deleteSmtpRoute,
    GET as getSmtpRoute,
    POST as postSmtpRoute,
    PUT as putSmtpRoute,
} from "@/app/api/email/smtp/route";

const projectRoot = process.cwd();
const tempDirs: string[] = [];
const openServers: Array<{ close: () => Promise<void> }> = [];

function createTempDir(prefix: string): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
    tempDirs.push(dir);
    return dir;
}

function createFakeSafeStorage(available = true): SafeStorageAdapter {
    const xorKey = 0x5a;
    return {
        isEncryptionAvailable: () => available,
        encryptString: (plainText: string) => {
            const raw = Buffer.from(plainText, "utf8");
            const out = Buffer.alloc(raw.length + 4);
            Buffer.from("ENC1", "ascii").copy(out, 0);
            for (let i = 0; i < raw.length; i += 1) {
                out[i + 4] = raw[i] ^ xorKey;
            }
            return out;
        },
        decryptString: (encrypted: Buffer) => {
            if (encrypted.subarray(0, 4).toString("ascii") !== "ENC1") {
                throw new Error("Invalid cipher payload.");
            }
            const raw = Buffer.alloc(encrypted.length - 4);
            for (let i = 0; i < raw.length; i += 1) {
                raw[i] = encrypted[i + 4] ^ xorKey;
            }
            return raw.toString("utf8");
        },
    };
}

function startMockSmtpServer(): Promise<{ port: number; close: () => Promise<void> }> {
    return new Promise((resolve, reject) => {
        const sockets = new Set<net.Socket>();
        const server = net.createServer((socket) => {
            sockets.add(socket);
            socket.on("close", () => sockets.delete(socket));
            socket.write("220 mock.smtp.local ESMTP Ready\r\n");

            let buffer = "";
            let expectingAuthUser = false;
            let expectingAuthPass = false;

            socket.on("data", (chunk) => {
                buffer += chunk.toString("utf8");
                let idx = buffer.indexOf("\r\n");
                while (idx !== -1) {
                    const line = buffer.slice(0, idx);
                    buffer = buffer.slice(idx + 2);
                    const upper = line.toUpperCase();

                    if (expectingAuthUser) {
                        expectingAuthUser = false;
                        expectingAuthPass = true;
                        socket.write("334 UGFzc3dvcmQ6\r\n");
                    } else if (expectingAuthPass) {
                        expectingAuthPass = false;
                        socket.write("235 2.7.0 Authentication successful\r\n");
                    } else if (upper.startsWith("EHLO")) {
                        socket.write("250-mock.smtp.local\r\n250 AUTH LOGIN PLAIN\r\n");
                    } else if (upper.startsWith("HELO")) {
                        socket.write("250 mock.smtp.local\r\n");
                    } else if (upper.startsWith("AUTH PLAIN")) {
                        socket.write("235 2.7.0 Authentication successful\r\n");
                    } else if (upper.startsWith("AUTH LOGIN")) {
                        expectingAuthUser = true;
                        socket.write("334 VXNlcm5hbWU6\r\n");
                    } else if (upper.startsWith("NOOP")) {
                        socket.write("250 OK\r\n");
                    } else if (upper.startsWith("QUIT")) {
                        socket.write("221 Bye\r\n");
                        socket.end();
                    } else {
                        socket.write("250 OK\r\n");
                    }

                    idx = buffer.indexOf("\r\n");
                }
            });
        });

        server.once("error", reject);
        server.listen(0, "127.0.0.1", () => {
            const addr = server.address();
            const port = typeof addr === "object" && addr ? addr.port : 0;
            const handle = {
                port,
                close: () =>
                    new Promise<void>((res) => {
                        for (const sock of sockets) sock.destroy();
                        server.close(() => res());
                    }),
            };
            openServers.push(handle);
            resolve(handle);
        });
    });
}

afterEach(async () => {
    setRuntimeSmtpConfigOverride(null);
    closeLocalDatabase();

    delete process.env.SNAPPYSTRIP_DATA_DIR;
    delete process.env.SNAPPYSTRIP_INTERNAL_AUTH_TOKEN;
    delete process.env.SMTP_HOST;
    delete process.env.SMTP_PORT;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;
    delete process.env.SMTP_FROM;

    while (openServers.length > 0) {
        const srv = openServers.pop();
        if (srv) await srv.close();
    }

    while (tempDirs.length > 0) {
        const dir = tempDirs.pop();
        if (dir) fs.rmSync(dir, { recursive: true, force: true });
    }
});

describe("SmtpVault (Electron safeStorage Keychain persistence)", () => {
    it("encrypts passwords with safeStorage, omits plaintext on disk, and sets 0o600 permissions", () => {
        const dataDir = createTempDir("snappystrip-vault-");
        const vault = new SmtpVault({
            dataDir,
            safeStorage: createFakeSafeStorage(true),
        });

        const secretPass = "super-secret-smtp-pass-!@#";
        const summary = vault.saveConfig({
            host: "smtp.example.com",
            port: 587,
            secure: false,
            user: "booth@example.com",
            pass: secretPass,
            from: "SnappyStrip <booth@example.com>",
            rejectUnauthorized: true,
        });

        assert.equal(summary.configured, true);
        assert.equal(summary.encryptionAvailable, true);
        assert.equal(summary.hasPassword, true);
        assert.equal(summary.host, "smtp.example.com");

        const rawDisk = fs.readFileSync(vault.filePath, "utf8");
        assert.equal(rawDisk.includes(secretPass), false);
        assert.match(rawDisk, /"encryption":\s*"safeStorage"/);

        const mode = fs.statSync(vault.filePath).mode & 0o777;
        assert.equal(mode, 0o600);

        const decrypted = vault.loadDecryptedConfig();
        assert.equal(decrypted?.pass, secretPass);
        assert.equal(decrypted?.port, 587);
    });

    it("preserves existing password on partial metadata update and clears cleanly", () => {
        const dataDir = createTempDir("snappystrip-vault-partial-");
        const vault = new SmtpVault({
            dataDir,
            safeStorage: createFakeSafeStorage(true),
        });

        vault.saveConfig({
            host: "smtp.initial.local",
            port: 587,
            secure: false,
            user: "initial@local",
            pass: "keep-this-password",
            from: "Initial <initial@local>",
            rejectUnauthorized: true,
        });

        // Empty/omitted password keeps stored Keychain secret.
        vault.saveConfig({
            host: "smtp.updated.local",
            port: 465,
            secure: true,
            user: "updated@local",
            pass: "",
            from: "Updated <updated@local>",
            rejectUnauthorized: false,
        });

        const decrypted = vault.loadDecryptedConfig();
        assert.equal(decrypted?.host, "smtp.updated.local");
        assert.equal(decrypted?.port, 465);
        assert.equal(decrypted?.secure, true);
        assert.equal(decrypted?.rejectUnauthorized, false);
        assert.equal(decrypted?.pass, "keep-this-password");

        vault.clearConfig();
        assert.equal(fs.existsSync(vault.filePath), false);
        assert.equal(vault.getSummary().configured, false);
        assert.equal(vault.loadDecryptedConfig(), null);
    });

    it("refuses to save credentials when safeStorage encryption is unavailable", () => {
        const dataDir = createTempDir("snappystrip-vault-unavail-");
        const vault = new SmtpVault({
            dataDir,
            safeStorage: createFakeSafeStorage(false),
        });

        assert.equal(vault.isEncryptionAvailable(), false);
        assert.throws(
            () =>
                vault.saveConfig({
                    host: "smtp.example.com",
                    port: 587,
                    secure: false,
                    user: "booth@example.com",
                    pass: "plaintext-should-fail",
                    from: "Booth <booth@example.com>",
                    rejectUnauthorized: true,
                }),
            /safeStorage/i,
        );
        assert.equal(fs.existsSync(vault.filePath), false);
    });

    it("resolves SMTP test request body cleanly for Keychain, env/settings fallback, and changed-host validation", () => {
        // 1. Env/SQLite active config with empty form password omits body so server tests active config.
        const envFallbackBody = resolveSmtpTestBody({
            input: {
                host: "smtp.env.local",
                port: 587,
                secure: false,
                user: "env@local",
                pass: "",
                from: "Env <env@local>",
                rejectUnauthorized: true,
            },
            vaultConfig: null,
            activeSummary: {
                configured: true,
                host: "smtp.env.local",
                user: "env@local",
                from: "Env <env@local>",
            },
        });
        assert.equal(envFallbackBody, undefined);

        // 2. Matching Keychain vault host+user injects decrypted password.
        const vaultFilledBody = resolveSmtpTestBody({
            input: {
                host: "smtp.keychain.local",
                port: 465,
                secure: true,
                user: "kc@local",
                pass: "",
                from: "KC <kc@local>",
                rejectUnauthorized: true,
            },
            vaultConfig: {
                host: "smtp.keychain.local",
                port: 465,
                secure: true,
                user: "kc@local",
                pass: "decrypted-pass",
                from: "KC <kc@local>",
                rejectUnauthorized: true,
                updatedAt: new Date().toISOString(),
            },
            activeSummary: null,
        });
        assert.equal(vaultFilledBody?.pass, "decrypted-pass");

        // 3. Changing host without entering password does not silently test old config.
        const changedHostBody = resolveSmtpTestBody({
            input: {
                host: "smtp.other.local",
                port: 587,
                secure: false,
                user: "env@local",
                pass: "",
                from: "Env <env@local>",
                rejectUnauthorized: true,
            },
            vaultConfig: null,
            activeSummary: {
                configured: true,
                host: "smtp.env.local",
                user: "env@local",
                from: "Env <env@local>",
            },
        });
        assert.equal(changedHostBody?.host, "smtp.other.local");
        assert.equal(changedHostBody?.pass, "");
    });
});

describe("Backend runtime Keychain SMTP override & /api/email/smtp route", () => {
    it("enforces internal admin auth (403 otherwise), prioritizes keychain override, and omits password", async () => {
        const dataDir = createTempDir("snappystrip-smtp-route-");
        process.env.SNAPPYSTRIP_DATA_DIR = dataDir;
        process.env.SNAPPYSTRIP_INTERNAL_AUTH_TOKEN = "internal-token-xyz";

        // Seed lower-priority SQLite settings & env vars.
        process.env.SMTP_HOST = "smtp.env.local";
        process.env.SMTP_PORT = "2525";
        process.env.SMTP_USER = "env@local";
        process.env.SMTP_PASS = "env-pass";
        process.env.SMTP_FROM = "Env <env@local>";

        setAppSettingJson(
            SMTP_CONFIG_SETTING_KEY,
            encryptJsonValue({
                host: "smtp.sqlite.local",
                port: 587,
                secure: false,
                user: "sqlite@local",
                pass: "sqlite-pass",
                from: "SQLite <sqlite@local>",
            }),
        );

        // Non-loopback LAN request without token MUST receive 403 on all methods.
        const forbiddenGet = await getSmtpRoute(
            new NextRequest("http://192.168.1.25:3000/api/email/smtp", {
                headers: { host: "192.168.1.25:3000" },
            }),
        );
        assert.equal(forbiddenGet.status, 403);

        const forbiddenPut = await putSmtpRoute(
            new NextRequest("http://192.168.1.25:3000/api/email/smtp", {
                method: "PUT",
                headers: { host: "192.168.1.25:3000", "content-type": "application/json" },
                body: JSON.stringify({}),
            }),
        );
        assert.equal(forbiddenPut.status, 403);

        // PUT with internal token sets runtime Keychain override taking priority over SQLite & env.
        const putRes = await putSmtpRoute(
            new NextRequest("http://127.0.0.1:3000/api/email/smtp", {
                method: "PUT",
                headers: {
                    host: "127.0.0.1:3000",
                    "x-snappystrip-internal-token": "internal-token-xyz",
                    "content-type": "application/json",
                },
                body: JSON.stringify({
                    host: "smtp.keychain.local",
                    port: 465,
                    secure: true,
                    user: "keychain@local",
                    pass: "keychain-secret-pass",
                    from: "Keychain <keychain@local>",
                    rejectUnauthorized: false,
                }),
            }),
        );
        assert.equal(putRes.status, 200);
        const putBody = (await putRes.json()) as { ok: boolean; smtp: Record<string, unknown> };
        assert.equal(putBody.ok, true);
        assert.equal(putBody.smtp.source, "keychain");
        assert.equal(putBody.smtp.user, "keychain@local");
        assert.equal(putBody.smtp.rejectUnauthorized, false);
        assert.equal("pass" in putBody.smtp, false);

        assert.equal(resolveSmtpConfig()?.source, "keychain");
        assert.equal(getRuntimeSmtpConfigOverride()?.host, "smtp.keychain.local");

        // GET summary never exposes password.
        const getRes = await getSmtpRoute(
            new NextRequest("http://127.0.0.1:3000/api/email/smtp", {
                headers: {
                    host: "127.0.0.1:3000",
                    "x-snappystrip-internal-token": "internal-token-xyz",
                },
            }),
        );
        assert.equal(getRes.status, 200);
        const summary = (await getRes.json()) as Record<string, unknown>;
        assert.equal(summary.configured, true);
        assert.equal(summary.source, "keychain");
        assert.equal(summary.user, "keychain@local");
        assert.equal("pass" in summary, false);

        // DELETE clears runtime override and SQLite setting, falling back to env.
        const delRes = await deleteSmtpRoute(
            new NextRequest("http://127.0.0.1:3000/api/email/smtp", {
                method: "DELETE",
                headers: {
                    host: "127.0.0.1:3000",
                    "x-snappystrip-internal-token": "internal-token-xyz",
                },
            }),
        );
        assert.equal(delRes.status, 200);
        assert.equal(getRuntimeSmtpConfigOverride(), null);
        assert.equal(getAppSetting(SMTP_CONFIG_SETTING_KEY), null);
        assert.equal(getSmtpConfigSummary().source, "env");
    });

    it("verifies live SMTP connections via POST /api/email/smtp and returns 400/502 on errors", async () => {
        const dataDir = createTempDir("snappystrip-smtp-verify-");
        process.env.SNAPPYSTRIP_DATA_DIR = dataDir;
        process.env.SNAPPYSTRIP_INTERNAL_AUTH_TOKEN = "verify-token";

        // Unconfigured POST returns 400.
        const unconfiguredRes = await postSmtpRoute(
            new NextRequest("http://127.0.0.1:3000/api/email/smtp", {
                method: "POST",
                headers: {
                    host: "127.0.0.1:3000",
                    "x-snappystrip-internal-token": "verify-token",
                },
            }),
        );
        assert.equal(unconfiguredRes.status, 400);

        const mockSmtp = await startMockSmtpServer();
        const okRes = await postSmtpRoute(
            new NextRequest("http://127.0.0.1:3000/api/email/smtp", {
                method: "POST",
                headers: {
                    host: "127.0.0.1:3000",
                    "x-snappystrip-internal-token": "verify-token",
                    "content-type": "application/json",
                },
                body: JSON.stringify({
                    host: "127.0.0.1",
                    port: mockSmtp.port,
                    secure: false,
                    user: "booth@local",
                    pass: "secret",
                    from: "Booth <booth@local>",
                    rejectUnauthorized: false,
                }),
            }),
        );
        assert.equal(okRes.status, 200);
        const okBody = (await okRes.json()) as { ok: boolean; message: string };
        assert.equal(okBody.ok, true);
        assert.match(okBody.message, /verified/i);

        // Unreachable port returns 502.
        const deadPort = await new Promise<number>((res) => {
            const s = net.createServer();
            s.listen(0, "127.0.0.1", () => {
                const port = (s.address() as net.AddressInfo).port;
                s.close(() => res(port));
            });
        });
        const failRes = await postSmtpRoute(
            new NextRequest("http://127.0.0.1:3000/api/email/smtp", {
                method: "POST",
                headers: {
                    host: "127.0.0.1:3000",
                    "x-snappystrip-internal-token": "verify-token",
                    "content-type": "application/json",
                },
                body: JSON.stringify({
                    host: "127.0.0.1",
                    port: deadPort,
                    secure: false,
                    user: "booth@local",
                    pass: "secret",
                    from: "Booth <booth@local>",
                    rejectUnauthorized: false,
                }),
            }),
        );
        assert.equal(failRes.status, 502);
        const failBody = (await failRes.json()) as { ok: boolean; error: string };
        assert.equal(failBody.ok, false);
        assert.ok(failBody.error.length > 0);
    });
});

describe("Wi-Fi Join QR Placard module (wifi-placard.ts)", () => {
    it("escapes ZXing special characters and builds WPA, WEP, nopass, and hidden payloads", () => {
        assert.equal(escapeWifiQrField('a\\b;c,d:e"f'), 'a\\\\b\\;c\\,d\\:e\\"f');

        assert.equal(
            buildWifiQrPayload({
                ssid: "Booth;WiFi:1",
                password: 'pass,word"\\',
                security: "WPA",
                hidden: false,
            }),
            'WIFI:T:WPA;S:Booth\\;WiFi\\:1;P:pass\\,word\\"\\\\;;',
        );

        assert.equal(
            buildWifiQrPayload({
                ssid: "LegacyNet",
                password: "abcde",
                security: "WEP",
                hidden: true,
            }),
            "WIFI:T:WEP;S:LegacyNet;P:abcde;H:true;;",
        );

        assert.equal(
            buildWifiQrPayload({
                ssid: "OpenBooth",
                security: "nopass",
                hidden: false,
            }),
            "WIFI:T:nopass;S:OpenBooth;;",
        );

        assert.equal(
            buildWifiQrPayload({
                ssid: "HiddenOpen",
                security: "nopass",
                hidden: true,
            }),
            "WIFI:T:nopass;S:HiddenOpen;H:true;;",
        );

        assert.throws(() => buildWifiQrPayload({ ssid: "   " }), /required/i);
        assert.throws(() => buildWifiQrPayload({ ssid: "x".repeat(65) }), /64/);
        assert.throws(() => buildWifiQrPayload({ ssid: "Valid", security: "WPA", password: "" }), /required/i);
    });

    it("generates PNG QR data URLs and escapes untrusted strings in printable placard HTML", async () => {
        const payload = buildWifiQrPayload({
            ssid: 'Snappy<script>alert(1)</script>',
            password: 'p@ss"word',
            security: "WPA",
        });
        const qrDataUrl = await generateWifiQrDataUrl(payload);
        assert.match(qrDataUrl, /^data:image\/png;base64,/);

        assert.equal(escapeHtml(`<img src="x" onerror='y'>&`), "&lt;img src=&quot;x&quot; onerror=&#039;y&#039;&gt;&amp;");

        const html = buildPrintablePlacardHtml({
            ssid: 'Snappy<script>alert(1)</script>',
            password: 'p@ss"word',
            security: "WPA",
            showPassword: true,
            title: "<b>Join</b>",
            subtitle: "<script>evil()</script>",
            qrDataUrl,
            lanUrl: "http://192.168.1.44:3000",
        });

        assert.match(html, /Content-Security-Policy/);
        assert.match(html, /default-src 'none'; style-src 'unsafe-inline'; img-src data:;/);
        assert.match(html, /@page\s*\{\s*margin:\s*12mm;/);
        assert.equal(html.includes("<script>"), false);
        assert.match(html, /Snappy&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
        assert.match(html, /p@ss&quot;word/);

        const hiddenPassHtml = buildPrintablePlacardHtml({
            ssid: "BoothNet",
            password: "secret-wifi-password",
            security: "WPA",
            showPassword: false,
            qrDataUrl,
        });
        assert.equal(hiddenPassHtml.includes("secret-wifi-password"), false);
    });

    it("persists Wi-Fi passwords encrypted via safeStorage and refuses plaintext when unavailable", () => {
        const dataDir = createTempDir("snappystrip-wifi-store-");
        const store = new WifiPlacardStore({
            dataDir,
            safeStorage: createFakeSafeStorage(true),
        });

        const saved = store.saveConfig({
            ssid: "Booth-5G",
            password: "wifi-secret-password",
            security: "WPA",
            hidden: true,
            showPassword: true,
            title: "Join Booth Wi-Fi",
            subtitle: "Scan to join",
        });

        assert.equal(saved.ssid, "Booth-5G");
        assert.equal(saved.password, "wifi-secret-password");
        const disk = fs.readFileSync(store.filePath, "utf8");
        assert.equal(disk.includes("wifi-secret-password"), false);
        assert.equal(fs.statSync(store.filePath).mode & 0o777, 0o600);

        const loaded = store.loadConfig();
        assert.equal(loaded?.password, "wifi-secret-password");
        assert.equal(loaded?.hidden, true);

        const unavailStore = new WifiPlacardStore({
            dataDir: createTempDir("snappystrip-wifi-unavail-"),
            safeStorage: createFakeSafeStorage(false),
        });
        assert.throws(
            () =>
                unavailStore.saveConfig({
                    ssid: "Protected",
                    password: "secret",
                    security: "WPA",
                }),
            /safeStorage/i,
        );

        // Open network without password succeeds without safeStorage.
        const openSaved = unavailStore.saveConfig({
            ssid: "OpenGuest",
            security: "nopass",
        });
        assert.equal(openSaved.ssid, "OpenGuest");
        assert.equal(openSaved.password, "");
    });
});

describe("Booth Settings preload, UI security, menu wiring, and connectivity", () => {
    it("keeps settings-preload.ts sandbox-compatible and free of relative runtime requires", () => {
        const preloadSrc = fs.readFileSync(
            path.join(projectRoot, "electron", "settings-preload.ts"),
            "utf8",
        );
        assert.doesNotMatch(preloadSrc, /require\s*\(/);
        assert.doesNotMatch(preloadSrc, /from\s+["']node:/);
        assert.doesNotMatch(preloadSrc, /^import(?!\s+type\b)[^;]*?from\s+["']\./m);
        assert.doesNotMatch(preloadSrc, /ipcRenderer\s*,?\s*\}/);
        assert.match(
            preloadSrc,
            /contextBridge\.exposeInMainWorld\s*\(\s*["']snappystripSettings["']/,
        );

        const builtPreloadPath = path.join(projectRoot, "dist-electron", "settings-preload.js");
        if (fs.existsSync(builtPreloadPath)) {
            const builtPreloadJs = fs.readFileSync(builtPreloadPath, "utf8");
            assert.doesNotMatch(builtPreloadJs, /require\s*\(\s*["']\./);
            assert.doesNotMatch(builtPreloadJs, /require\s*\(\s*["']node:/);
        }
    });

    it("enforces strict CSP in settings-ui/index.html and valid, innerHTML-free renderer.js", () => {
        const htmlPath = path.join(projectRoot, "electron", "settings-ui", "index.html");
        const html = fs.readFileSync(htmlPath, "utf8");
        assert.match(
            html,
            /default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none';/,
        );

        const rendererPath = path.join(projectRoot, "electron", "settings-ui", "renderer.js");
        const rendererJs = fs.readFileSync(rendererPath, "utf8");
        assert.doesNotMatch(rendererJs, /innerHTML/);
        assert.doesNotMatch(rendererJs, /navigator\.clipboard\.writeText/);
        assert.match(rendererJs, /bridge\.copyText/);
        assert.match(rendererJs, /res\.data\.placard/);
        assert.match(rendererJs, /hydrateForm:\s*false/);
        assert.match(rendererJs, /Number\(summary\.queued\)[\s\S]*Number\(summary\.sending\)/);
        // Compile check via vm.Script ensures valid JavaScript syntax.
        new vm.Script(rendererJs, { filename: rendererPath });
    });

    it("isolates settings IPC handlers strictly to the settings BrowserWindow", () => {
        const expectedUrl = "file:///Applications/SnappyStrip.app/Contents/Resources/settings-ui/index.html";
        assert.equal(
            isAuthorizedSettingsSender({
                senderWebContentsId: 42,
                settingsWebContentsId: 42,
                senderUrl: expectedUrl,
                expectedSettingsUrl: expectedUrl,
            }),
            true,
        );

        // Main booth window (different webContents id) must be rejected.
        assert.equal(
            isAuthorizedSettingsSender({
                senderWebContentsId: 1,
                settingsWebContentsId: 42,
                senderUrl: "http://127.0.0.1:3000/photobooth",
                expectedSettingsUrl: expectedUrl,
            }),
            false,
        );

        // Spoofed/navigated URL on same webContents must be rejected.
        assert.equal(
            isAuthorizedSettingsSender({
                senderWebContentsId: 42,
                settingsWebContentsId: 42,
                senderUrl: "http://127.0.0.1:3000/",
                expectedSettingsUrl: expectedUrl,
            }),
            false,
        );

        const mainSrc = fs.readFileSync(path.join(projectRoot, "electron", "main.ts"), "utf8");
        const wmSrc = fs.readFileSync(
            path.join(projectRoot, "electron", "window-manager.ts"),
            "utf8",
        );
        const preloadSrc = fs.readFileSync(
            path.join(projectRoot, "electron", "settings-preload.ts"),
            "utf8",
        );

        assert.match(mainSrc, /assertAuthorizedSettingsIpcSender/);
        assert.match(mainSrc, /snappystrip-settings:copy-text/);
        assert.match(mainSrc, /clipboard\.writeText/);
        assert.match(mainSrc, /data:\s*\{\s*printed:\s*printResult\.printed,\s*placard\s*\}/);
        assert.match(preloadSrc, /copyText:/);
        assert.match(wmSrc, /accelerator:\s*"CmdOrCtrl\+,"/);
        assert.match(wmSrc, /Booth Settings\.\.\./);
        assert.match(wmSrc, /Fullscreen \/ Kiosk Mode/);
        assert.match(wmSrc, /printHtmlViaSystemDialog/);
        assert.match(wmSrc, /input\.isAutoRepeat/);
        assert.match(wmSrc, /setVisibleOnAllWorkspaces\(true,\s*\{\s*visibleOnFullScreen:\s*true\s*\}\)/);
        assert.match(wmSrc, /setAlwaysOnTop\(true,\s*"floating"\)/);
        assert.match(wmSrc, /img\.decode/);
        assert.match(wmSrc, /parent:\s*settingsWin/);
    });

    it("checks loopback and LAN /api/health reachability and reports firewall hint on LAN failure", async () => {
        const server = http.createServer((req, res) => {
            if (req.url === "/api/health") {
                res.writeHead(200, { "Content-Type": "application/json" });
                res.end(JSON.stringify({ ok: true, status: "ready", journalMode: "wal" }));
                return;
            }
            res.writeHead(404);
            res.end();
        });

        await new Promise<void>((resolve, reject) => {
            server.once("error", reject);
            server.listen(0, "127.0.0.1", () => resolve());
        });
        openServers.push({
            close: () => new Promise<void>((res) => server.close(() => res())),
        });

        const port = (server.address() as net.AddressInfo).port;
        const okCheck = await checkLocalConnectivity(port, "127.0.0.1", 1000);
        assert.equal(okCheck.loopback.ok, true);
        assert.equal(okCheck.loopback.journalMode, "wal");
        assert.equal(okCheck.lan?.ok, true);
        assert.equal(okCheck.firewallHint, null);

        // Non-routable TEST-NET-1 IP forces LAN probe failure while loopback succeeds.
        const lanFailCheck = await checkLocalConnectivity(port, "192.0.2.1", 150);
        assert.equal(lanFailCheck.loopback.ok, true);
        assert.equal(lanFailCheck.lan?.ok, false);
        assert.match(lanFailCheck.firewallHint ?? "", /Firewall/i);
    });
});
