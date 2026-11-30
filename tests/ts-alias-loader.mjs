import fs from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const srcRoot = path.join(projectRoot, "src");

function resolveTsFile(basePath) {
    const candidates = [
        basePath,
        `${basePath}.ts`,
        `${basePath}.tsx`,
        `${basePath}.mts`,
        `${basePath}.js`,
        `${basePath}.mjs`,
        path.join(basePath, "index.ts"),
        path.join(basePath, "index.tsx"),
        path.join(basePath, "index.js"),
    ];

    for (const candidate of candidates) {
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
            return pathToFileURL(candidate).href;
        }
    }

    return null;
}

registerHooks({
    resolve(specifier, context, nextResolve) {
        if (specifier === "server-only") {
            return {
                url: "data:text/javascript,export default {};",
                shortCircuit: true,
            };
        }

        if (specifier === "next/headers" || specifier === "next/server" || specifier === "next/navigation") {
            return nextResolve(`${specifier}.js`, context);
        }

        if (specifier.startsWith("@/")) {
            const targetPath = path.join(srcRoot, specifier.slice(2));
            const resolvedUrl = resolveTsFile(targetPath);

            if (resolvedUrl) {
                return {
                    url: resolvedUrl,
                    shortCircuit: true,
                };
            }
        }

        if (
            (specifier.startsWith("./") || specifier.startsWith("../"))
            && context.parentURL?.startsWith("file:")
        ) {
            const parentDir = path.dirname(fileURLToPath(context.parentURL));
            const targetPath = path.resolve(parentDir, specifier);
            const resolvedUrl = resolveTsFile(targetPath);

            if (resolvedUrl) {
                return {
                    url: resolvedUrl,
                    shortCircuit: true,
                };
            }
        }

        return nextResolve(specifier, context);
    },
});
