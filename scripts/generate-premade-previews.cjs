#!/usr/bin/env node
/* eslint-disable @typescript-eslint/no-require-imports */

const fs = require("node:fs/promises");
const path = require("node:path");

let sharp;
try {
  sharp = require("sharp");
} catch {
  console.error("Missing dependency: sharp. Run npm install before generating previews.");
  process.exit(1);
}

const PROJECT_ROOT = path.resolve(__dirname, "..");
const PREMADE_ROOT = path.join(PROJECT_ROOT, "public", "premade");
const COLLAB_ROOT = path.join(PROJECT_ROOT, "public", "collab");
const EXPORT_FILE_PATTERN = /\.(png|jpe?g|webp)$/i;

const STRIP_FAMILIES = [
  { label: "IG story", folder: "ig" },
  { label: "Standard 3", folder: "3strip" },
  { label: "Standard 4", folder: "4strip" },
];

const previewWidth = readPositiveIntegerEnv("PREMADE_PREVIEW_WIDTH", 640);
const webpQuality = readPositiveIntegerEnv("PREMADE_PREVIEW_QUALITY", 82);

function readPositiveIntegerEnv(name, fallback) {
  const rawValue = process.env[name];
  if (!rawValue) return fallback;

  const parsed = Number.parseInt(rawValue, 10);
  if (Number.isFinite(parsed) && parsed > 0) return parsed;

  console.warn(`Ignoring invalid ${name}="${rawValue}". Using ${fallback}.`);
  return fallback;
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

async function readExportFiles(exportsDir) {
  try {
    const entries = await fs.readdir(exportsDir, { withFileTypes: true });
    return entries
      .filter((entry) => entry.isFile() && EXPORT_FILE_PATTERN.test(entry.name))
      .map((entry) => entry.name)
      .sort((left, right) => left.localeCompare(right, undefined, { numeric: true }));
  } catch (error) {
    if (error && error.code === "ENOENT") return [];
    throw error;
  }
}

async function generateFamilyPreviews(root, rootLabel, family) {
  const exportsDir = path.join(root, family.folder, "exports");
  const previewsDir = path.join(root, family.folder, "previews");
  const exportFiles = await readExportFiles(exportsDir);

  if (exportFiles.length === 0) {
    console.warn(`No exports found for ${family.label} in ${path.relative(PROJECT_ROOT, exportsDir)}.`);
    return { created: 0, inputBytes: 0, outputBytes: 0 };
  }

  await fs.mkdir(previewsDir, { recursive: true });

  let inputBytes = 0;
  let outputBytes = 0;

  for (const exportFile of exportFiles) {
    const inputPath = path.join(exportsDir, exportFile);
    const previewName = `${path.parse(exportFile).name}.webp`;
    const outputPath = path.join(previewsDir, previewName);

    await sharp(inputPath)
      .rotate()
      .resize({
        width: previewWidth,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({
        quality: webpQuality,
        alphaQuality: webpQuality,
        effort: 6,
        smartSubsample: true,
      })
      .toFile(outputPath);

    const [inputStat, outputStat, outputMetadata] = await Promise.all([
      fs.stat(inputPath),
      fs.stat(outputPath),
      sharp(outputPath).metadata(),
    ]);

    inputBytes += inputStat.size;
    outputBytes += outputStat.size;

    console.log(
      `${rootLabel}/${family.folder}: ${exportFile} -> previews/${previewName} ` +
        `(${outputMetadata.width}x${outputMetadata.height}, ${formatBytes(outputStat.size)})`,
    );
  }

  return { created: exportFiles.length, inputBytes, outputBytes };
}

async function readCollabRoots() {
  try {
    const entries = await fs.readdir(COLLAB_ROOT, { withFileTypes: true });

    return entries
      .filter((entry) => entry.isDirectory() && /^\d+$/.test(entry.name))
      .sort((left, right) => left.name.localeCompare(right.name, undefined, { numeric: true }))
      .map((entry) => ({
        root: path.join(COLLAB_ROOT, entry.name),
        label: `collab/${entry.name}`,
      }));
  } catch (error) {
    if (error && error.code === "ENOENT") return [];
    throw error;
  }
}

async function main() {
  console.log(`Generating strip previews at ${previewWidth}px wide, WebP quality ${webpQuality}.`);

  const totals = {
    created: 0,
    inputBytes: 0,
    outputBytes: 0,
  };

  const roots = [
    { root: PREMADE_ROOT, label: "premade" },
    ...await readCollabRoots(),
  ];

  for (const previewRoot of roots) {
    for (const family of STRIP_FAMILIES) {
      const familyTotals = await generateFamilyPreviews(
        previewRoot.root,
        previewRoot.label,
        family,
      );
      totals.created += familyTotals.created;
      totals.inputBytes += familyTotals.inputBytes;
      totals.outputBytes += familyTotals.outputBytes;
    }
  }

  console.log(
    `Done. Generated ${totals.created} previews. ` +
      `${formatBytes(totals.inputBytes)} exports -> ${formatBytes(totals.outputBytes)} previews.`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
