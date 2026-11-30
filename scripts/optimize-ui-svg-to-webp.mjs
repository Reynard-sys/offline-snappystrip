#!/usr/bin/env node

import fs from "node:fs/promises";
import path from "node:path";

let sharp;
try {
  ({ default: sharp } = await import("sharp"));
} catch {
  console.error("Missing dependency: sharp. Run npm install before optimizing SVG assets.");
  process.exit(1);
}

const DEFAULT_DENSITY = 216;
const DEFAULT_QUALITY = 90;

function printHelp() {
  console.log(`Optimize SVG artwork to transparent WebP.

Usage:
  npm run ui:svg-to-webp <UI-svg-or-directory> [...]

Options:
  --density <dpi>    SVG rasterization density (default: ${DEFAULT_DENSITY}, or 3x)
  --quality <1-100>  WebP quality (default: ${DEFAULT_QUALITY})
  --force            Overwrite existing WebP files
  --delete-source    Delete each SVG only after its WebP is written and verified
  -h, --help         Show this help

Examples:
  npm run ui:svg-to-webp public\\collab\\ui\\msc.svg
  npm run ui:svg-to-webp -- public/ui --force
  npm run ui:svg-to-webp -- public/ui/title.svg --delete-source
`);
}

function readInteger(value, flag, { min, max = Number.POSITIVE_INFINITY }) {
  const parsed = Number.parseInt(value, 10);

  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw new Error(`${flag} must be an integer from ${min} to ${max}.`);
  }

  return parsed;
}

function parseArgs(args) {
  const options = {
    deleteSource: false,
    density: DEFAULT_DENSITY,
    force: false,
    help: false,
    inputs: [],
    quality: DEFAULT_QUALITY,
  };

  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];

    if (argument === "-h" || argument === "--help") {
      options.help = true;
    } else if (argument === "--force") {
      options.force = true;
    } else if (argument === "--delete-source") {
      options.deleteSource = true;
    } else if (argument === "--density") {
      const value = args[index + 1];
      if (value === undefined) throw new Error("--density requires a value.");
      options.density = readInteger(value, "--density", { min: 1, max: 2400 });
      index += 1;
    } else if (argument === "--quality") {
      const value = args[index + 1];
      if (value === undefined) throw new Error("--quality requires a value.");
      options.quality = readInteger(value, "--quality", { min: 1, max: 100 });
      index += 1;
    } else if (argument.startsWith("-")) {
      throw new Error(`Unknown option: ${argument}`);
    } else {
      options.inputs.push(path.resolve(argument));
    }
  }

  return options;
}

async function collectSvgFiles(inputPath) {
  const inputStat = await fs.stat(inputPath);

  if (inputStat.isFile()) {
    if (path.extname(inputPath).toLowerCase() !== ".svg") {
      throw new Error(`Input is not an SVG: ${inputPath}`);
    }
    return [inputPath];
  }

  if (!inputStat.isDirectory()) {
    throw new Error(`Input is not a file or directory: ${inputPath}`);
  }

  const entries = await fs.readdir(inputPath, { withFileTypes: true });
  const nestedFiles = await Promise.all(
    entries
      .sort((left, right) => left.name.localeCompare(right.name, undefined, { numeric: true }))
      .map((entry) => {
        const entryPath = path.join(inputPath, entry.name);

        if (entry.isDirectory()) return collectSvgFiles(entryPath);
        if (entry.isFile() && path.extname(entry.name).toLowerCase() === ".svg") {
          return [entryPath];
        }
        return [];
      }),
  );

  return nestedFiles.flat();
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

function formatChange(inputBytes, outputBytes) {
  const percentage = ((Math.abs(inputBytes - outputBytes) / inputBytes) * 100).toFixed(1);
  return outputBytes <= inputBytes ? `${percentage}% smaller` : `${percentage}% larger`;
}

async function optimizeSvg(inputPath, options) {
  const outputPath = inputPath.replace(/\.svg$/i, ".webp");

  try {
    await fs.access(outputPath);
    if (!options.force) {
      console.log(`SKIP ${path.relative(process.cwd(), outputPath)} already exists (use --force).`);
      return { converted: 0, deleted: 0, inputBytes: 0, outputBytes: 0, skipped: 1 };
    }
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  const inputStat = await fs.stat(inputPath);
  const { data, info } = await sharp(inputPath, { density: options.density })
    .webp({ quality: options.quality })
    .toBuffer({ resolveWithObject: true });

  if (info.format !== "webp" || !info.width || !info.height || data.length === 0) {
    throw new Error(`Sharp did not produce a valid WebP for ${inputPath}.`);
  }

  await fs.writeFile(outputPath, data);

  const outputMetadata = await sharp(outputPath).metadata();
  if (
    outputMetadata.format !== "webp" ||
    outputMetadata.width !== info.width ||
    outputMetadata.height !== info.height
  ) {
    throw new Error(`WebP verification failed for ${outputPath}.`);
  }

  let deleted = 0;
  if (options.deleteSource) {
    await fs.unlink(inputPath);
    deleted = 1;
  }

  const relativeInput = path.relative(process.cwd(), inputPath);
  const relativeOutput = path.relative(process.cwd(), outputPath);
  console.log(
    `OK   ${relativeInput} -> ${relativeOutput} ` +
      `(${info.width}x${info.height}, ${formatBytes(inputStat.size)} -> ` +
      `${formatBytes(data.length)}, ${formatChange(inputStat.size, data.length)})` +
      (deleted ? " [source deleted]" : ""),
  );

  return {
    converted: 1,
    deleted,
    inputBytes: inputStat.size,
    outputBytes: data.length,
    skipped: 0,
  };
}

async function main() {
  const options = parseArgs(process.argv.slice(2));

  if (options.help) {
    printHelp();
    return;
  }

  if (options.inputs.length === 0) {
    printHelp();
    process.exitCode = 1;
    return;
  }

  const inputGroups = await Promise.all(options.inputs.map(collectSvgFiles));
  const svgFiles = [...new Set(inputGroups.flat())].sort((left, right) =>
    left.localeCompare(right, undefined, { numeric: true }),
  );

  if (svgFiles.length === 0) {
    console.log("No SVG files found.");
    return;
  }

  console.log(
    `Optimizing ${svgFiles.length} SVG file(s) at ${options.density} DPI, ` +
      `WebP quality ${options.quality}.`,
  );

  const totals = {
    converted: 0,
    deleted: 0,
    inputBytes: 0,
    outputBytes: 0,
    skipped: 0,
  };

  for (const svgFile of svgFiles) {
    const result = await optimizeSvg(svgFile, options);
    for (const key of Object.keys(totals)) totals[key] += result[key];
  }

  console.log(
    `Done. ${totals.converted} converted, ${totals.skipped} skipped, ` +
      `${totals.deleted} source(s) deleted.` +
      (totals.converted
        ? ` ${formatBytes(totals.inputBytes)} -> ${formatBytes(totals.outputBytes)}.`
        : ""),
  );
}

main().catch((error) => {
  console.error(`Error: ${error.message}`);
  process.exit(1);
});
