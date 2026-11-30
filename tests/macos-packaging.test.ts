import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, it } from "node:test";

import { preparePackagedStandaloneBundle } from "../scripts/after-pack.mjs";

const require = createRequire(import.meta.url);
const yaml = require("js-yaml") as {
    load: (source: string) => Record<string, unknown>;
};

const projectRoot = path.resolve(import.meta.dirname, "..");
const tempDirs: string[] = [];

function createTempDir(prefix: string): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
    tempDirs.push(dir);
    return dir;
}

function readPlistAsObject(filePath: string): Record<string, unknown> {
    const content = fs.readFileSync(filePath, "utf8");
    if (process.platform === "darwin") {
        const rawJson = execFileSync("plutil", ["-convert", "json", "-o", "-", filePath], {
            encoding: "utf8",
        });
        return JSON.parse(rawJson) as Record<string, unknown>;
    }

    const result: Record<string, unknown> = {};
    const keyMatches = content.matchAll(/<key>([^<]+)<\/key>\s*<(true|false)\s*\/>/g);
    for (const match of keyMatches) {
        result[match[1]] = match[2] === "true";
    }
    return result;
}

function createFakeAppBundle(rootDir: string): {
    appBundlePath: string;
    standaloneDir: string;
    prebuildsDir: string;
} {
    const appBundlePath = path.join(rootDir, "SnappyStrip.app");
    const standaloneDir = path.join(appBundlePath, "Contents", "Resources", "standalone");
    const staticDir = path.join(standaloneDir, ".next", "static");
    const publicDir = path.join(standaloneDir, "public");
    const prebuildsDir = path.join(
        standaloneDir,
        "node_modules",
        "better-sqlite3",
        "prebuilds",
    );

    fs.mkdirSync(staticDir, { recursive: true });
    fs.mkdirSync(publicDir, { recursive: true });
    fs.mkdirSync(prebuildsDir, { recursive: true });
    fs.writeFileSync(path.join(standaloneDir, "server.js"), "console.log('ok');\n");

    for (const name of [
        "darwin-arm64.node",
        "darwin-x64.node",
        "linux-arm64.node",
        "linux-x64.node",
        "win32-x64.node",
    ]) {
        fs.writeFileSync(path.join(prebuildsDir, name), `stub-${name}`);
    }

    return { appBundlePath, standaloneDir, prebuildsDir };
}

afterEach(() => {
    while (tempDirs.length > 0) {
        const dir = tempDirs.pop();
        if (dir) {
            fs.rmSync(dir, { recursive: true, force: true });
        }
    }
});

describe("macOS packaging configuration and hooks", () => {
    it("validates electron-builder.yml structure and Info.plist usage descriptions", () => {
        const configPath = path.join(projectRoot, "electron-builder.yml");
        assert.ok(fs.existsSync(configPath), "Missing electron-builder.yml");

        const config = yaml.load(fs.readFileSync(configPath, "utf8")) as {
            appId?: string;
            productName?: string;
            asar?: boolean;
            npmRebuild?: boolean;
            afterPack?: string;
            directories?: { output?: string; buildResources?: string };
            files?: unknown[];
            extraResources?: Array<{ from?: string; to?: string; filter?: unknown }>;
            mac?: {
                category?: string;
                icon?: string;
                hardenedRuntime?: boolean;
                gatekeeperAssess?: boolean;
                darkModeSupport?: boolean;
                entitlements?: string;
                entitlementsInherit?: string;
                target?: Array<{ target?: string; arch?: string[] }>;
                extendInfo?: {
                    NSCameraUsageDescription?: string;
                    NSMicrophoneUsageDescription?: string;
                    NSLocalNetworkUsageDescription?: string;
                    NSAppTransportSecurity?: { NSAllowsLocalNetworking?: boolean };
                };
            };
            dmg?: {
                title?: string;
                artifactName?: string;
                contents?: Array<{ x?: number; y?: number; type?: string; path?: string }>;
            };
        };

        assert.equal(config.appId, "com.snappystrip.offline");
        assert.equal(config.productName, "SnappyStrip");
        assert.equal(config.asar, true);
        assert.equal(config.npmRebuild, false);
        assert.equal(config.afterPack, "./scripts/after-pack.mjs");
        assert.equal(config.directories?.output, "release");
        assert.equal(config.directories?.buildResources, "packaging");

        assert.ok(Array.isArray(config.files) && config.files.includes("dist-electron/**/*"));
        assert.ok(config.files.includes("package.json"));
        assert.ok(
            config.files.some((entry) => typeof entry === "string" && entry.includes("qrcode")),
            "files must restrict node_modules to qrcode and its transitive dependencies",
        );

        assert.ok(Array.isArray(config.extraResources));
        assert.ok(
            config.extraResources.some(
                (entry) => entry.from === ".next/standalone" && entry.to === "standalone",
            ),
        );
        assert.ok(
            config.extraResources.some(
                (entry) =>
                    entry.from === ".next/standalone/node_modules"
                    && entry.to === "standalone/node_modules",
            ),
        );

        assert.equal(config.mac?.category, "public.app-category.photography");
        assert.equal(config.mac?.icon, "packaging/icon.icns");
        assert.equal(config.mac?.hardenedRuntime, true);
        assert.equal(config.mac?.gatekeeperAssess, false);
        assert.equal(config.mac?.darkModeSupport, true);
        assert.equal(config.mac?.entitlements, "packaging/entitlements.mac.plist");
        assert.equal(config.mac?.entitlementsInherit, "packaging/entitlements.mac.inherit.plist");
        assert.deepEqual(config.mac?.target, [{ target: "dmg", arch: ["arm64"] }]);

        assert.ok(config.mac?.extendInfo?.NSCameraUsageDescription);
        assert.ok(config.mac?.extendInfo?.NSMicrophoneUsageDescription);
        assert.ok(config.mac?.extendInfo?.NSLocalNetworkUsageDescription);
        assert.equal(
            config.mac?.extendInfo?.NSAppTransportSecurity?.NSAllowsLocalNetworking,
            true,
        );

        assert.equal(config.dmg?.artifactName, "SnappyStrip-${version}-${arch}.dmg");
        assert.ok(
            config.dmg?.contents?.some((item) => item.type === "link" && item.path === "/Applications"),
        );
    });

    it("validates macOS entitlements plists", () => {
        const mainPlistPath = path.join(projectRoot, "packaging", "entitlements.mac.plist");
        const inheritPlistPath = path.join(projectRoot, "packaging", "entitlements.mac.inherit.plist");

        assert.ok(fs.existsSync(mainPlistPath), "Missing packaging/entitlements.mac.plist");
        assert.ok(fs.existsSync(inheritPlistPath), "Missing packaging/entitlements.mac.inherit.plist");

        const mainEntitlements = readPlistAsObject(mainPlistPath);
        const inheritEntitlements = readPlistAsObject(inheritPlistPath);

        const requiredMainKeys = [
            "com.apple.security.cs.allow-jit",
            "com.apple.security.cs.allow-unsigned-executable-memory",
            "com.apple.security.cs.disable-library-validation",
            "com.apple.security.device.camera",
            "com.apple.security.device.audio-input",
            "com.apple.security.network.client",
            "com.apple.security.network.server",
            "com.apple.security.print",
            "com.apple.security.files.user-selected.read-write",
        ];

        for (const key of requiredMainKeys) {
            assert.equal(mainEntitlements[key], true, `Main plist missing entitlement: ${key}`);
        }

        const requiredInheritKeys = [
            "com.apple.security.cs.allow-jit",
            "com.apple.security.cs.allow-unsigned-executable-memory",
            "com.apple.security.cs.disable-library-validation",
            "com.apple.security.device.camera",
            "com.apple.security.device.audio-input",
            "com.apple.security.network.client",
            "com.apple.security.network.server",
        ];

        for (const key of requiredInheritKeys) {
            assert.equal(
                inheritEntitlements[key],
                true,
                `Inherit plist missing entitlement: ${key}`,
            );
        }
    });

    it("verifies packaging/icon.icns exists with a valid icns magic header", () => {
        const icnsPath = path.join(projectRoot, "packaging", "icon.icns");
        assert.ok(fs.existsSync(icnsPath), "Missing packaging/icon.icns");

        const buffer = fs.readFileSync(icnsPath);
        assert.equal(buffer.subarray(0, 4).toString("ascii"), "icns");
        assert.ok(buffer.length > 10_000, `Unexpectedly small icon.icns (${buffer.length} bytes)`);
    });

    it("prunes non-arm64 prebuilds and ad-hoc signs darwin-arm64.node and bundle in after-pack hook", () => {
        const tempRoot = createTempDir("snappystrip-afterpack-");
        const { appBundlePath, prebuildsDir } = createFakeAppBundle(tempRoot);
        const entitlementsPath = path.join(projectRoot, "packaging", "entitlements.mac.plist");
        const signedBinaries: string[] = [];
        const signedBundles: Array<{ bundlePath: string; entitlementsPath: string }> = [];

        const result = preparePackagedStandaloneBundle({
            appBundlePath,
            entitlementsPath,
            shouldAdHocSign: true,
            signBinary: (binaryPath) => {
                signedBinaries.push(binaryPath);
            },
            signAppBundle: (bundlePath, entitlementsFile) => {
                signedBundles.push({ bundlePath, entitlementsPath: entitlementsFile });
            },
        });

        assert.deepEqual(fs.readdirSync(prebuildsDir), ["darwin-arm64.node"]);
        assert.equal(result.removedPrebuilds.length, 4);
        assert.equal(result.adHocSigned, true);
        assert.equal(result.adHocSignedBundle, true);
        assert.deepEqual(signedBinaries, [path.join(prebuildsDir, "darwin-arm64.node")]);
        assert.deepEqual(signedBundles, [{ bundlePath: appBundlePath, entitlementsPath }]);
    });

    it("skips ad-hoc signing when shouldAdHocSign is false and errors on missing assets", () => {
        const tempRoot = createTempDir("snappystrip-afterpack-err-");
        const { appBundlePath, standaloneDir, prebuildsDir } = createFakeAppBundle(tempRoot);
        let signedCount = 0;
        let signedBundleCount = 0;

        const okResult = preparePackagedStandaloneBundle({
            appBundlePath,
            shouldAdHocSign: false,
            signBinary: () => {
                signedCount += 1;
            },
            signAppBundle: () => {
                signedBundleCount += 1;
            },
        });
        assert.equal(okResult.adHocSigned, false);
        assert.equal(okResult.adHocSignedBundle, false);
        assert.equal(signedCount, 0);
        assert.equal(signedBundleCount, 0);
        assert.deepEqual(fs.readdirSync(prebuildsDir), ["darwin-arm64.node"]);

        assert.throws(
            () =>
                preparePackagedStandaloneBundle({
                    appBundlePath,
                    entitlementsPath: path.join(tempRoot, "missing-entitlements.plist"),
                    shouldAdHocSign: true,
                    signBinary: () => {},
                    signAppBundle: () => {},
                }),
            /Missing macOS entitlements plist/,
        );

        fs.rmSync(path.join(standaloneDir, "server.js"));
        assert.throws(
            () =>
                preparePackagedStandaloneBundle({
                    appBundlePath,
                    shouldAdHocSign: false,
                }),
            /Missing packaged standalone server\.js/,
        );
    });

    it("verifies package.json scripts, electron-builder devDependency, and .gitignore", () => {
        const pkg = JSON.parse(
            fs.readFileSync(path.join(projectRoot, "package.json"), "utf8"),
        ) as {
            scripts?: Record<string, string>;
            devDependencies?: Record<string, string>;
        };

        assert.ok(pkg.devDependencies?.["electron-builder"], "Missing electron-builder devDependency");
        assert.equal(pkg.scripts?.["mac:icon"], "node scripts/generate-mac-icon.mjs");
        assert.equal(
            pkg.scripts?.["package:mac:dir"],
            "npm run electron:build && electron-builder --mac --arm64 --dir",
        );
        assert.equal(
            pkg.scripts?.["package:mac"],
            "npm run electron:build && electron-builder --mac --arm64",
        );
        assert.equal(pkg.scripts?.["package:mac:verify"], "node scripts/verify-packaged-app.mjs");

        const gitignore = fs.readFileSync(path.join(projectRoot, ".gitignore"), "utf8");
        assert.ok(
            gitignore.split(/\r?\n/).includes("/release"),
            ".gitignore must ignore /release",
        );
    });
});
