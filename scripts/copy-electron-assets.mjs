import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const srcDir = path.join(rootDir, "electron", "settings-ui");
const destDir = path.join(rootDir, "dist-electron", "settings-ui");

fs.mkdirSync(destDir, { recursive: true });
fs.cpSync(srcDir, destDir, { recursive: true, force: true });
