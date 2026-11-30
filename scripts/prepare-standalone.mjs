import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const standaloneDir = path.join(projectRoot, ".next", "standalone");

if (!fs.existsSync(standaloneDir)) {
  throw new Error(
    "Missing .next/standalone output. Run `next build` before preparing standalone assets.",
  );
}

const staticSrc = path.join(projectRoot, ".next", "static");
const staticDest = path.join(standaloneDir, ".next", "static");
if (fs.existsSync(staticSrc)) {
  fs.rmSync(staticDest, { recursive: true, force: true });
  fs.cpSync(staticSrc, staticDest, { recursive: true });
}

const publicSrc = path.join(projectRoot, "public");
const publicDest = path.join(standaloneDir, "public");
if (fs.existsSync(publicSrc)) {
  fs.rmSync(publicDest, { recursive: true, force: true });
  fs.cpSync(publicSrc, publicDest, { recursive: true });
}

// Prevent recursive embedding if a previous packaged build exists in release/.
const releaseInStandalone = path.join(standaloneDir, "release");
if (fs.existsSync(releaseInStandalone)) {
  fs.rmSync(releaseInStandalone, { recursive: true, force: true });
}

// Next.js file tracing can miss dynamically resolved native prebuild binaries in better-sqlite3.
const sqlitePrebuildsSrc = path.join(projectRoot, "node_modules", "better-sqlite3", "prebuilds");
const sqliteStandaloneDir = path.join(standaloneDir, "node_modules", "better-sqlite3");
if (fs.existsSync(sqlitePrebuildsSrc) && fs.existsSync(sqliteStandaloneDir)) {
  const sqlitePrebuildsDest = path.join(sqliteStandaloneDir, "prebuilds");
  fs.rmSync(sqlitePrebuildsDest, { recursive: true, force: true });
  fs.cpSync(sqlitePrebuildsSrc, sqlitePrebuildsDest, { recursive: true });
}
