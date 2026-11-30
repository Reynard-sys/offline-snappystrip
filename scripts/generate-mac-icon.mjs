import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourceIconPath = path.join(projectRoot, "src", "app", "icon.png");
const outputDir = path.join(projectRoot, "packaging");
const outputIcnsPath = path.join(outputDir, "icon.icns");

const ICONSET_VARIANTS = [
  { filename: "icon_16x16.png", size: 16 },
  { filename: "icon_16x16@2x.png", size: 32 },
  { filename: "icon_32x32.png", size: 32 },
  { filename: "icon_32x32@2x.png", size: 64 },
  { filename: "icon_128x128.png", size: 128 },
  { filename: "icon_128x128@2x.png", size: 256 },
  { filename: "icon_256x256.png", size: 256 },
  { filename: "icon_256x256@2x.png", size: 512 },
  { filename: "icon_512x512.png", size: 512 },
  { filename: "icon_512x512@2x.png", size: 1024 },
];

function readImageDimensions(filePath) {
  const output = execFileSync(
    "sips",
    ["-g", "pixelWidth", "-g", "pixelHeight", filePath],
    { encoding: "utf8" },
  );
  const widthMatch = output.match(/pixelWidth:\s*(\d+)/);
  const heightMatch = output.match(/pixelHeight:\s*(\d+)/);
  const width = widthMatch ? Number(widthMatch[1]) : 0;
  const height = heightMatch ? Number(heightMatch[1]) : 0;
  if (!width || !height) {
    throw new Error(`Unable to determine PNG dimensions for ${filePath}`);
  }
  return { width, height };
}

function generateMacIcon() {
  if (process.platform !== "darwin") {
    throw new Error("generate-mac-icon.mjs requires macOS (`sips` and `iconutil`).");
  }
  if (!fs.existsSync(sourceIconPath)) {
    throw new Error(`Missing source icon at ${sourceIconPath}`);
  }

  fs.mkdirSync(outputDir, { recursive: true });
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "snappystrip-icon-"));
  const squarePngPath = path.join(tempRoot, "icon-square.png");
  const iconsetDir = path.join(tempRoot, "SnappyStrip.iconset");

  try {
    fs.mkdirSync(iconsetDir, { recursive: true });
    fs.copyFileSync(sourceIconPath, squarePngPath);

    // Center-crop to a 1:1 square before generating iconset sizes (source is 519x512).
    const { width, height } = readImageDimensions(squarePngPath);
    if (width !== height) {
      const squareSize = Math.min(width, height);
      execFileSync(
        "sips",
        ["-c", String(squareSize), String(squareSize), squarePngPath, "--out", squarePngPath],
        { stdio: "pipe" },
      );
    }

    for (const variant of ICONSET_VARIANTS) {
      const outFile = path.join(iconsetDir, variant.filename);
      execFileSync(
        "sips",
        ["-z", String(variant.size), String(variant.size), squarePngPath, "--out", outFile],
        { stdio: "pipe" },
      );
    }

    execFileSync(
      "iconutil",
      ["-c", "icns", iconsetDir, "-o", outputIcnsPath],
      { stdio: "pipe" },
    );

    const header = Buffer.alloc(4);
    const fd = fs.openSync(outputIcnsPath, "r");
    try {
      fs.readSync(fd, header, 0, 4, 0);
    } finally {
      fs.closeSync(fd);
    }
    if (header.toString("ascii") !== "icns") {
      throw new Error(`Generated file ${outputIcnsPath} does not have a valid 'icns' header.`);
    }

    const stat = fs.statSync(outputIcnsPath);
    console.log(`Generated ${outputIcnsPath} (${stat.size} bytes)`);
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
}

generateMacIcon();
