import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const releaseDir = path.join(projectRoot, "release");
const appBundlePath = path.join(releaseDir, "mac-arm64", "SnappyStrip.app");
const contentsDir = path.join(appBundlePath, "Contents");
const resourcesDir = path.join(contentsDir, "Resources");
const appBinaryPath = path.join(contentsDir, "MacOS", "SnappyStrip");
const appAsarPath = path.join(resourcesDir, "app.asar");
const standaloneDir = path.join(resourcesDir, "standalone");
const infoPlistPath = path.join(contentsDir, "Info.plist");
const sourcePublicDir = path.join(projectRoot, "public");

function collectDirStats(dirPath) {
  let fileCount = 0;
  let totalBytes = 0;
  const stack = [dirPath];
  while (stack.length > 0) {
    const current = stack.pop();
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        stack.push(fullPath);
      } else if (entry.isFile()) {
        fileCount += 1;
        totalBytes += fs.statSync(fullPath).size;
      }
    }
  }
  return { fileCount, totalBytes };
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      const port = typeof addr === "object" && addr ? addr.port : 0;
      server.close((err) => (err ? reject(err) : resolve(port)));
    });
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isPidAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error?.code === "EPERM";
  }
}

async function verifyInfoPlist() {
  assert.ok(fs.existsSync(infoPlistPath), `Missing Info.plist at ${infoPlistPath}`);
  const rawJson = execFileSync("plutil", ["-convert", "json", "-o", "-", infoPlistPath], {
    encoding: "utf8",
  });
  const plist = JSON.parse(rawJson);

  assert.equal(plist.CFBundleIdentifier, "com.snappystrip.offline", "CFBundleIdentifier mismatch");
  assert.equal(plist.CFBundleName, "SnappyStrip", "CFBundleName mismatch");
  assert.ok(
    typeof plist.NSCameraUsageDescription === "string" && plist.NSCameraUsageDescription.length > 0,
    "Missing NSCameraUsageDescription",
  );
  assert.ok(
    typeof plist.NSMicrophoneUsageDescription === "string" && plist.NSMicrophoneUsageDescription.length > 0,
    "Missing NSMicrophoneUsageDescription",
  );
  assert.ok(
    typeof plist.NSLocalNetworkUsageDescription === "string" && plist.NSLocalNetworkUsageDescription.length > 0,
    "Missing NSLocalNetworkUsageDescription",
  );
  assert.equal(
    plist.NSAppTransportSecurity?.NSAllowsLocalNetworking,
    true,
    "NSAppTransportSecurity.NSAllowsLocalNetworking must be true",
  );

  console.log("[verify] 1/7 Info.plist metadata & privacy descriptions OK");
}

function verifyCodeSignatureAndEntitlements() {
  execFileSync("codesign", ["--verify", "--deep", "--strict", appBundlePath], {
    stdio: "pipe",
  });

  const entitlementsXml = execFileSync(
    "codesign",
    ["-d", "--entitlements", "-", "--xml", appBundlePath],
    { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
  );

  for (const key of [
    "com.apple.security.device.camera",
    "com.apple.security.device.audio-input",
    "com.apple.security.network.server",
    "com.apple.security.cs.disable-library-validation",
  ]) {
    assert.ok(
      entitlementsXml.includes(`<key>${key}</key><true/>`)
        || new RegExp(`<key>${key}</key>\\s*<true\\s*/>`).test(entitlementsXml),
      `Signed app bundle missing entitlement ${key}`,
    );
  }

  console.log("[verify] 2/7 Code signature (--deep --strict) & entitlements OK");
}

function verifyArchitectures() {
  assert.ok(fs.existsSync(appBinaryPath), `Missing packaged binary at ${appBinaryPath}`);
  const prebuildsDir = path.join(standaloneDir, "node_modules", "better-sqlite3", "prebuilds");
  const sqliteNodePath = path.join(prebuildsDir, "darwin-arm64.node");
  assert.ok(fs.existsSync(sqliteNodePath), `Missing darwin-arm64.node at ${sqliteNodePath}`);

  const prebuildEntries = fs.readdirSync(prebuildsDir);
  assert.deepEqual(
    prebuildEntries,
    ["darwin-arm64.node"],
    `Expected only darwin-arm64.node in prebuilds/, got: ${prebuildEntries.join(", ")}`,
  );

  const appArchs = execFileSync("lipo", ["-archs", appBinaryPath], { encoding: "utf8" }).trim();
  const sqliteArchs = execFileSync("lipo", ["-archs", sqliteNodePath], { encoding: "utf8" }).trim();

  assert.ok(appArchs.split(/\s+/).includes("arm64"), `App binary archs missing arm64: ${appArchs}`);
  assert.ok(sqliteArchs.split(/\s+/).includes("arm64"), `SQLite binary archs missing arm64: ${sqliteArchs}`);

  console.log(`[verify] 3/7 Architectures OK (SnappyStrip=${appArchs}, darwin-arm64.node=${sqliteArchs})`);
}

function verifyStandaloneAssets() {
  const serverJsPath = path.join(standaloneDir, "server.js");
  const staticDir = path.join(standaloneDir, ".next", "static");
  const serverDir = path.join(standaloneDir, ".next", "server");
  const packagedPublicDir = path.join(standaloneDir, "public");

  assert.ok(fs.existsSync(appAsarPath), `Missing app.asar at ${appAsarPath}`);
  assert.ok(fs.existsSync(serverJsPath), `Missing standalone server.js at ${serverJsPath}`);
  assert.ok(fs.existsSync(staticDir), `Missing standalone .next/static at ${staticDir}`);
  assert.ok(fs.existsSync(serverDir), `Missing standalone .next/server at ${serverDir}`);
  assert.ok(fs.existsSync(packagedPublicDir), `Missing standalone public/ at ${packagedPublicDir}`);

  const sourceStats = collectDirStats(sourcePublicDir);
  const packagedStats = collectDirStats(packagedPublicDir);

  assert.equal(
    packagedStats.fileCount,
    sourceStats.fileCount,
    `Packaged public/ file count (${packagedStats.fileCount}) != source public/ (${sourceStats.fileCount})`,
  );
  assert.ok(
    packagedStats.totalBytes > 150 * 1024 * 1024,
    `Packaged public/ total bytes (${packagedStats.totalBytes}) must exceed 150 MB`,
  );

  const mb = (packagedStats.totalBytes / (1024 * 1024)).toFixed(1);
  const asarMb = (fs.statSync(appAsarPath).size / (1024 * 1024)).toFixed(2);
  console.log(
    `[verify] 4/7 Standalone assets OK (app.asar=${asarMb} MB, public=${packagedStats.fileCount} files / ${mb} MB)`,
  );
}

function verifyPackagedModuleLoads() {
  const probeScript = [
    "const path = require('path');",
    "const QRCode = require(path.join(process.env.APP_ASAR, 'node_modules', 'qrcode'));",
    "if (typeof QRCode.toDataURL !== 'function') throw new Error('qrcode.toDataURL missing');",
    "const Database = require(path.join(process.env.STANDALONE_DIR, 'node_modules', 'better-sqlite3'));",
    "const db = new Database(':memory:');",
    "const row = db.prepare('SELECT 1 + 1 AS sum').get();",
    "db.close();",
    "if (row.sum !== 2) throw new Error('sqlite query failed');",
    "console.log('MODULE_LOAD_OK');",
  ].join(" ");

  const output = execFileSync(appBinaryPath, ["-e", probeScript], {
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: "1",
      APP_ASAR: appAsarPath,
      STANDALONE_DIR: standaloneDir,
    },
    encoding: "utf8",
  });

  assert.ok(output.includes("MODULE_LOAD_OK"), `Unexpected module probe output: ${output}`);
  console.log("[verify] 5/7 Packaged Electron binary loaded qrcode (app.asar) & better-sqlite3 (standalone) OK");
}

async function verifyPackagedServerRuntime() {
  const port = await getFreePort();
  const tempDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "snappystrip-pkg-verify-"));
  const internalAuthToken = crypto.randomBytes(24).toString("hex");
  const runnerInAsar = path.join(appAsarPath, "dist-electron", "standalone-runner.js");

  const logs = [];
  const child = spawn(appBinaryPath, [runnerInAsar], {
    cwd: standaloneDir,
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: "1",
      NODE_ENV: "production",
      HOSTNAME: "127.0.0.1",
      PORT: String(port),
      NEXT_TELEMETRY_DISABLED: "1",
      NEXT_PUBLIC_APP_URL: `http://127.0.0.1:${port}`,
      SNAPPYSTRIP_ELECTRON_SHELL: "1",
      SNAPPYSTRIP_DATA_DIR: tempDataDir,
      SNAPPYSTRIP_STANDALONE_DIR: standaloneDir,
      SNAPPYSTRIP_PARENT_PID: String(process.pid),
      SNAPPYSTRIP_INTERNAL_AUTH_TOKEN: internalAuthToken,
    },
    stdio: ["pipe", "pipe", "pipe"],
  });

  child.stdout?.on("data", (chunk) => logs.push(`[stdout] ${chunk.toString("utf8").trimEnd()}`));
  child.stderr?.on("data", (chunk) => logs.push(`[stderr] ${chunk.toString("utf8").trimEnd()}`));

  const baseUrl = `http://127.0.0.1:${port}`;
  const authHeaders = { "x-snappystrip-internal-token": internalAuthToken };

  try {
    const deadline = Date.now() + 30_000;
    let healthPayload = null;
    while (Date.now() < deadline) {
      if (child.exitCode !== null) {
        throw new Error(`Packaged server exited early (${child.exitCode}):\n${logs.join("\n")}`);
      }
      try {
        const res = await fetch(`${baseUrl}/api/health`);
        if (res.ok) {
          healthPayload = await res.json();
          break;
        }
      } catch {
        // Server still booting.
      }
      await sleep(150);
    }

    assert.ok(healthPayload, `Timed out waiting for ${baseUrl}/api/health.\n${logs.join("\n")}`);
    assert.equal(healthPayload.ok, true, "Health check ok must be true");
    assert.equal(
      String(healthPayload.journalMode).toLowerCase(),
      "wal",
      `Expected WAL journal mode, got ${healthPayload.journalMode}`,
    );

    const homeRes = await fetch(`${baseUrl}/`);
    assert.equal(homeRes.status, 200, `GET / expected 200, got ${homeRes.status}`);
    const homeHtml = await homeRes.text();
    assert.ok(homeHtml.toLowerCase().includes("<html"), "GET / did not return HTML");

    const logoRes = await fetch(`${baseUrl}/ui/snappy-logo.webp`);
    assert.equal(logoRes.status, 200, `GET /ui/snappy-logo.webp expected 200, got ${logoRes.status}`);
    const logoBytes = (await logoRes.arrayBuffer()).byteLength;
    assert.ok(logoBytes > 0, "GET /ui/snappy-logo.webp returned empty body");

    for (const [routePath, useAuth] of [
      ["/api/system/network", true],
      ["/api/email/outbox", true],
      ["/api/email/smtp", true],
      ["/api/event-backup", true],
      ["/api/collection", false],
    ]) {
      const res = await fetch(`${baseUrl}${routePath}`, {
        headers: useAuth ? authHeaders : undefined,
      });
      assert.equal(
        res.status,
        200,
        `GET ${routePath} expected 200, got ${res.status}: ${await res.text()}`,
      );
    }

    const childPid = child.pid;
    assert.ok(childPid, "Missing child PID");

    const exitPromise = new Promise((resolve) => {
      child.once("exit", (code, signal) => resolve({ code, signal }));
    });
    child.stdin?.end();
    child.kill("SIGTERM");

    const exitResult = await Promise.race([
      exitPromise,
      sleep(5_000).then(() => null),
    ]);
    if (!exitResult) {
      child.kill("SIGKILL");
      throw new Error(`Packaged server (pid=${childPid}) did not exit cleanly within 5s`);
    }

    await sleep(100);
    assert.equal(isPidAlive(childPid), false, `Orphan server process still alive (pid=${childPid})`);
    console.log(
      `[verify] 6/7 Packaged server runtime & endpoints OK (port=${port}, wal=${healthPayload.journalMode}, assetBytes=${logoBytes}, pid=${childPid} exited cleanly)`,
    );
  } finally {
    if (child.exitCode === null && child.signalCode === null) {
      try {
        child.stdin?.destroy();
        child.kill("SIGKILL");
      } catch {
        // Ignore cleanup errors.
      }
    }
    fs.rmSync(tempDataDir, { recursive: true, force: true });
  }
}

function verifyDmgArtifact() {
  assert.ok(fs.existsSync(releaseDir), `Missing release directory at ${releaseDir}`);
  const dmgFiles = fs
    .readdirSync(releaseDir)
    .filter((name) => /^SnappyStrip-.*-arm64\.dmg$/.test(name))
    .sort();

  assert.ok(dmgFiles.length > 0, `No SnappyStrip-*-arm64.dmg found in ${releaseDir}`);
  const dmgPath = path.join(releaseDir, dmgFiles[dmgFiles.length - 1]);
  execFileSync("hdiutil", ["verify", dmgPath], { stdio: "pipe" });

  const dmgMb = (fs.statSync(dmgPath).size / (1024 * 1024)).toFixed(1);
  console.log(`[verify] 7/7 DMG verification OK (${path.basename(dmgPath)}, ${dmgMb} MB)`);
}

async function main() {
  if (process.platform !== "darwin") {
    throw new Error("verify-packaged-app.mjs must be run on macOS.");
  }

  await verifyInfoPlist();
  verifyCodeSignatureAndEntitlements();
  verifyArchitectures();
  verifyStandaloneAssets();
  verifyPackagedModuleLoads();
  await verifyPackagedServerRuntime();
  verifyDmgArtifact();
  console.log("[verify] All macOS arm64 packaging checks passed!");
}

main().catch((error) => {
  console.error("[verify] FAILED:", error);
  process.exit(1);
});
