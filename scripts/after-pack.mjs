import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REQUIRED_DARWIN_ARM64_PREBUILD = "darwin-arm64.node";
const defaultProjectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const defaultEntitlementsPath = path.join(
  defaultProjectRoot,
  "packaging",
  "entitlements.mac.plist",
);

/**
 * Prunes non-arm64 better-sqlite3 prebuilds, verifies critical Next.js standalone
 * resources, and ad-hoc signs darwin-arm64.node + the .app bundle with macOS
 * entitlements when no Developer ID CSC_LINK is set.
 *
 * @param {object} options
 * @param {string} options.appBundlePath
 * @param {string} [options.entitlementsPath]
 * @param {boolean} [options.shouldAdHocSign]
 * @param {(binaryPath: string) => void} [options.signBinary]
 * @param {(bundlePath: string, entitlementsPath: string) => void} [options.signAppBundle]
 * @returns {{ standaloneDir: string, prebuildsDir: string, removedPrebuilds: string[], darwinArm64NodePath: string, adHocSigned: boolean, adHocSignedBundle: boolean }}
 */
export function preparePackagedStandaloneBundle({
  appBundlePath,
  entitlementsPath = defaultEntitlementsPath,
  shouldAdHocSign = !process.env.CSC_LINK && process.platform === "darwin",
  signBinary = (binaryPath) => {
    execFileSync("codesign", ["--force", "--sign", "-", binaryPath], { stdio: "pipe" });
  },
  signAppBundle = (bundlePath, entitlementsFile) => {
    execFileSync(
      "codesign",
      ["--force", "--deep", "--sign", "-", "--entitlements", entitlementsFile, bundlePath],
      { stdio: "pipe" },
    );
  },
}) {
  const standaloneDir = path.join(appBundlePath, "Contents", "Resources", "standalone");
  const serverJsPath = path.join(standaloneDir, "server.js");
  const nextStaticDir = path.join(standaloneDir, ".next", "static");
  const publicDir = path.join(standaloneDir, "public");
  const prebuildsDir = path.join(
    standaloneDir,
    "node_modules",
    "better-sqlite3",
    "prebuilds",
  );
  const darwinArm64NodePath = path.join(prebuildsDir, REQUIRED_DARWIN_ARM64_PREBUILD);

  if (!fs.existsSync(serverJsPath) || !fs.statSync(serverJsPath).isFile()) {
    throw new Error(`Missing packaged standalone server.js at ${serverJsPath}`);
  }
  if (!fs.existsSync(nextStaticDir) || !fs.statSync(nextStaticDir).isDirectory()) {
    throw new Error(`Missing packaged Next.js static assets at ${nextStaticDir}`);
  }
  if (!fs.existsSync(publicDir) || !fs.statSync(publicDir).isDirectory()) {
    throw new Error(`Missing packaged public assets at ${publicDir}`);
  }
  if (!fs.existsSync(darwinArm64NodePath) || !fs.statSync(darwinArm64NodePath).isFile()) {
    throw new Error(`Missing better-sqlite3 prebuild at ${darwinArm64NodePath}`);
  }

  const removedPrebuilds = [];
  for (const entry of fs.readdirSync(prebuildsDir)) {
    if (entry === REQUIRED_DARWIN_ARM64_PREBUILD) {
      continue;
    }
    const targetPath = path.join(prebuildsDir, entry);
    fs.rmSync(targetPath, { recursive: true, force: true });
    removedPrebuilds.push(entry);
  }

  let adHocSigned = false;
  let adHocSignedBundle = false;
  if (shouldAdHocSign) {
    if (!fs.existsSync(entitlementsPath) || !fs.statSync(entitlementsPath).isFile()) {
      throw new Error(`Missing macOS entitlements plist at ${entitlementsPath}`);
    }
    signBinary(darwinArm64NodePath);
    adHocSigned = true;
    signAppBundle(appBundlePath, entitlementsPath);
    adHocSignedBundle = true;
  }

  return {
    standaloneDir,
    prebuildsDir,
    removedPrebuilds,
    darwinArm64NodePath,
    adHocSigned,
    adHocSignedBundle,
  };
}

export default async function afterPack(context) {
  if (context.electronPlatformName !== "darwin") {
    return;
  }

  const productFilename = context.packager.appInfo.productFilename;
  const appBundlePath = path.join(context.appOutDir, `${productFilename}.app`);
  const entitlementsPath = path.resolve(
    context.packager.projectDir,
    "packaging",
    "entitlements.mac.plist",
  );
  const result = preparePackagedStandaloneBundle({ appBundlePath, entitlementsPath });

  console.log(
    `[afterPack] Verified standalone bundle at ${result.standaloneDir}; pruned ${result.removedPrebuilds.length} non-arm64 prebuild(s); adHocSigned=${result.adHocSigned}; adHocSignedBundle=${result.adHocSignedBundle}`,
  );
}
