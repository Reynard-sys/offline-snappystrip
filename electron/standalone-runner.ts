import fs from "node:fs";
import path from "node:path";

/**
 * Child-process entry point executed under ELECTRON_RUN_AS_NODE=1.
 * Hosts Next.js standalone server.js in-process while guaranteeing zero orphaned
 * Node processes if the parent Electron process terminates or crashes abruptly.
 */
function parseParentPid(raw: string | undefined): number | null {
    if (!raw || !/^\d+$/.test(raw.trim())) {
        return null;
    }
    const parsed = Number(raw.trim());
    return Number.isInteger(parsed) && parsed > 1 ? parsed : null;
}

function isProcessAlive(pid: number): boolean {
    try {
        process.kill(pid, 0);
        return true;
    } catch (error) {
        const code = (error as NodeJS.ErrnoException)?.code;
        // EPERM means the process exists even though we don't have permission to signal it.
        return code === "EPERM";
    }
}

let shuttingDown = false;

function shutdownCleanly(reason: string, exitCode = 0): void {
    if (shuttingDown) {
        return;
    }
    shuttingDown = true;

    try {
        process.stderr.write(`[snappystrip:standalone-runner] Shutting down (${reason})\n`);
    } catch {
        // Ignore broken pipe when parent process has already closed stdio.
    }

    // Best-effort SQLite WAL checkpoint and clean close before exiting.
    const dbHolder = (globalThis as {
        __snappystripLocalDb?: {
            db?: { open?: boolean; pragma?: (sql: string) => unknown; close?: () => void };
        };
    }).__snappystripLocalDb;
    if (dbHolder?.db?.open) {
        try {
            dbHolder.db.pragma?.("wal_checkpoint(PASSIVE)");
            dbHolder.db.close?.();
        } catch {
            // Ignore database close errors during shutdown.
        }
    }

    process.exit(exitCode);
}

const standaloneDir = process.env.SNAPPYSTRIP_STANDALONE_DIR?.trim();
if (!standaloneDir) {
    process.stderr.write("[snappystrip:standalone-runner] Missing SNAPPYSTRIP_STANDALONE_DIR.\n");
    process.exit(1);
}

const resolvedStandaloneDir = path.resolve(standaloneDir);
const serverEntryPath = path.join(resolvedStandaloneDir, "server.js");
if (!fs.existsSync(serverEntryPath)) {
    process.stderr.write(
        `[snappystrip:standalone-runner] Missing Next.js standalone server at ${serverEntryPath}.\n`,
    );
    process.exit(1);
}

process.on("SIGTERM", () => shutdownCleanly("SIGTERM", 0));
process.on("SIGINT", () => shutdownCleanly("SIGINT", 0));

// Watch stdin pipe from parent Electron process: when Electron exits or is SIGKILL'd,
// the OS closes the pipe immediately, triggering clean self-termination.
if (process.stdin && !process.stdin.isTTY) {
    process.stdin.resume();
    process.stdin.on("end", () => shutdownCleanly("parent-stdin-end", 0));
    process.stdin.on("close", () => shutdownCleanly("parent-stdin-close", 0));
}

// Secondary orphan guard: periodically verify the parent Electron PID is still alive.
const parentPid = parseParentPid(process.env.SNAPPYSTRIP_PARENT_PID);
if (parentPid !== null) {
    const watchdog = setInterval(() => {
        if (!isProcessAlive(parentPid)) {
            shutdownCleanly("parent-pid-gone", 0);
        }
    }, 2000);
    watchdog.unref();
}

process.chdir(resolvedStandaloneDir);
// eslint-disable-next-line @typescript-eslint/no-require-imports
require(serverEntryPath);
