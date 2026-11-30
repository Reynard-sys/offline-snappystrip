import { spawn, type ChildProcess } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import path from "node:path";

export const DEFAULT_SERVER_BIND_HOST = "0.0.0.0";
export const DEFAULT_SERVER_PORT = 3000;
export const DEFAULT_READINESS_TIMEOUT_MS = 30_000;
export const DEFAULT_STOP_TIMEOUT_MS = 4_000;
const MAX_FALLBACK_PORT_ATTEMPTS = 20;
const MAX_LOG_LINES = 80;

export type StandalonePathOptions = {
    isPackaged: boolean;
    resourcesPath?: string;
    appPath?: string;
    cwd?: string;
    env?: Record<string, string | undefined>;
};

export type EmbeddedServerStartResult = {
    bindHost: string;
    port: number;
    localUrl: string;
    healthUrl: string;
    internalAuthToken: string;
    pid: number;
    standaloneDir: string;
};

export type EmbeddedServerManagerOptions = {
    standaloneDir: string;
    runnerScriptPath?: string;
    execPath?: string;
    useElectronAsNode?: boolean;
    bindHost?: string;
    preferredPort?: number;
    strictPort?: boolean;
    dataDir?: string;
    readinessTimeoutMs?: number;
    stopTimeoutMs?: number;
    healthPath?: string;
    env?: Record<string, string | undefined>;
    logger?: Pick<Console, "log" | "warn" | "error">;
    onUnexpectedExit?: (code: number | null, signal: NodeJS.Signals | null) => void;
};

export function resolveStandaloneDir(options: StandalonePathOptions): string {
    const envOverride = options.env?.SNAPPYSTRIP_STANDALONE_DIR?.trim();
    if (envOverride) {
        return path.resolve(envOverride);
    }

    if (options.isPackaged && options.resourcesPath) {
        return path.join(options.resourcesPath, "standalone");
    }

    const baseDir = options.appPath || options.cwd || process.cwd();
    return path.join(baseDir, ".next", "standalone");
}

export function isPortAvailable(port: number, host = DEFAULT_SERVER_BIND_HOST): Promise<boolean> {
    return new Promise((resolve) => {
        const server = net.createServer();
        server.unref();

        server.once("error", () => {
            resolve(false);
        });

        server.once("listening", () => {
            server.close(() => resolve(true));
        });

        server.listen(port, host);
    });
}

function allocateEphemeralPort(host = DEFAULT_SERVER_BIND_HOST): Promise<number> {
    return new Promise((resolve, reject) => {
        const server = net.createServer();
        server.unref();

        server.once("error", reject);
        server.once("listening", () => {
            const address = server.address();
            const port = typeof address === "object" && address ? address.port : 0;
            server.close((closeErr) => {
                if (closeErr || !port) {
                    reject(closeErr ?? new Error("Failed to allocate ephemeral port."));
                    return;
                }
                resolve(port);
            });
        });

        server.listen(0, host);
    });
}

export async function findAvailablePort(
    preferredPort = DEFAULT_SERVER_PORT,
    host = DEFAULT_SERVER_BIND_HOST,
    strictPort = false,
): Promise<number> {
    const normalizedPreferred = Number.isInteger(preferredPort)
        && preferredPort >= 1
        && preferredPort <= 65535
        ? preferredPort
        : DEFAULT_SERVER_PORT;

    if (await isPortAvailable(normalizedPreferred, host)) {
        return normalizedPreferred;
    }

    if (strictPort) {
        throw new Error(`Port ${normalizedPreferred} on ${host} is already in use.`);
    }

    for (let offset = 1; offset <= MAX_FALLBACK_PORT_ATTEMPTS; offset += 1) {
        const candidate = normalizedPreferred + offset;
        if (candidate > 65535) {
            break;
        }
        if (await isPortAvailable(candidate, host)) {
            return candidate;
        }
    }

    return allocateEphemeralPort(host);
}

function probeHealthEndpoint(url: string, timeoutMs: number): Promise<boolean> {
    return new Promise((resolve) => {
        const req = http.get(url, { timeout: timeoutMs }, (res) => {
            res.resume();
            resolve(res.statusCode !== undefined && res.statusCode >= 200 && res.statusCode < 300);
        });

        req.on("timeout", () => {
            req.destroy();
            resolve(false);
        });

        req.on("error", () => {
            resolve(false);
        });
    });
}

function sleep(ms: number): Promise<void> {
    return new Promise((resolve) => {
        const timer = setTimeout(resolve, ms);
        timer.unref();
    });
}

export class EmbeddedNextServerManager {
    private readonly options: EmbeddedServerManagerOptions;
    private readonly logger: Pick<Console, "log" | "warn" | "error">;
    private child: ChildProcess | null = null;
    private startResult: EmbeddedServerStartResult | null = null;
    private stopPromise: Promise<void> | null = null;
    private stopping = false;
    private recentLogs: string[] = [];

    constructor(options: EmbeddedServerManagerOptions) {
        this.options = options;
        this.logger = options.logger ?? console;
    }

    get info(): EmbeddedServerStartResult | null {
        return this.startResult;
    }

    get isRunning(): boolean {
        return Boolean(this.child && this.child.exitCode === null && this.child.signalCode === null);
    }

    getRecentLogs(): string[] {
        return [...this.recentLogs];
    }

    private recordLog(stream: "stdout" | "stderr", chunk: Buffer | string): void {
        const lines = chunk
            .toString("utf8")
            .split(/\r?\n/)
            .map((line) => line.trimEnd())
            .filter(Boolean);

        for (const line of lines) {
            const entry = `[next:${stream}] ${line}`;
            this.recentLogs.push(entry);
            if (this.recentLogs.length > MAX_LOG_LINES) {
                this.recentLogs.shift();
            }
        }
    }

    async start(): Promise<EmbeddedServerStartResult> {
        if (this.startResult && this.isRunning) {
            return this.startResult;
        }

        const standaloneDir = path.resolve(this.options.standaloneDir);
        const serverEntryPath = path.join(standaloneDir, "server.js");
        if (!fs.existsSync(serverEntryPath)) {
            throw new Error(
                `Embedded Next.js standalone server not found at "${serverEntryPath}". Run "npm run build" first.`,
            );
        }

        const bindHost = this.options.bindHost ?? DEFAULT_SERVER_BIND_HOST;
        const baseEnv = this.options.env ?? process.env;
        const preferredPort = this.options.preferredPort
            ?? (Number(baseEnv.PORT) || DEFAULT_SERVER_PORT);
        const strictPort = this.options.strictPort ?? baseEnv.SNAPPYSTRIP_STRICT_PORT === "1";

        const port = await findAvailablePort(preferredPort, bindHost, strictPort);
        const internalAuthToken = crypto.randomBytes(32).toString("hex");
        const localUrl = `http://localhost:${port}`;
        const healthPath = this.options.healthPath ?? "/api/health";
        const healthUrl = `http://127.0.0.1:${port}${healthPath}`;

        const runnerScriptPath = this.options.runnerScriptPath
            ?? path.join(__dirname, "standalone-runner.js");
        const useRunner = fs.existsSync(runnerScriptPath);
        const spawnScript = useRunner ? runnerScriptPath : serverEntryPath;
        const execPath = this.options.execPath ?? process.execPath;
        const useElectronAsNode = this.options.useElectronAsNode
            ?? Boolean(process.versions.electron);

        const childEnv: NodeJS.ProcessEnv = {
            ...baseEnv,
            NODE_ENV: "production",
            HOSTNAME: bindHost,
            PORT: String(port),
            NEXT_TELEMETRY_DISABLED: "1",
            NEXT_PUBLIC_APP_URL: localUrl,
            SNAPPYSTRIP_ELECTRON_SHELL: "1",
            SNAPPYSTRIP_ELECTRON_MANAGED_SCHEDULERS: "1",
            SNAPPYSTRIP_INTERNAL_AUTH_TOKEN: internalAuthToken,
            SNAPPYSTRIP_STANDALONE_DIR: standaloneDir,
            SNAPPYSTRIP_PARENT_PID: String(process.pid),
        };

        if (this.options.dataDir) {
            childEnv.SNAPPYSTRIP_DATA_DIR = this.options.dataDir;
        }

        if (useElectronAsNode) {
            childEnv.ELECTRON_RUN_AS_NODE = "1";
        } else {
            delete childEnv.ELECTRON_RUN_AS_NODE;
        }

        this.recentLogs = [];

        const child = spawn(execPath, [spawnScript], {
            cwd: standaloneDir,
            env: childEnv,
            stdio: ["pipe", "pipe", "pipe"],
            windowsHide: true,
        });

        this.child = child;
        this.stopPromise = null;
        this.stopping = false;

        child.stdout?.on("data", (chunk: Buffer) => this.recordLog("stdout", chunk));
        child.stderr?.on("data", (chunk: Buffer) => this.recordLog("stderr", chunk));

        let exitedEarlyError: Error | null = null;
        const onEarlyExit = (code: number | null, signal: NodeJS.Signals | null) => {
            const logTail = this.recentLogs.slice(-12).join("\n");
            exitedEarlyError = new Error(
                `Embedded Next.js server exited prematurely (code=${String(code)}, signal=${String(signal)}).`
                + (logTail ? `\n${logTail}` : ""),
            );
        };
        const onSpawnError = (err: Error) => {
            exitedEarlyError = new Error(`Failed to spawn embedded Next.js server: ${err.message}`);
        };

        child.once("exit", onEarlyExit);
        child.once("error", onSpawnError);

        const readinessTimeoutMs = this.options.readinessTimeoutMs ?? DEFAULT_READINESS_TIMEOUT_MS;
        const deadline = Date.now() + readinessTimeoutMs;

        try {
            while (Date.now() < deadline) {
                if (exitedEarlyError) {
                    throw exitedEarlyError;
                }

                const healthy = await probeHealthEndpoint(healthUrl, 1_500);
                if (healthy) {
                    child.off("exit", onEarlyExit);
                    child.off("error", onSpawnError);

                    if (!child.pid) {
                        throw new Error("Embedded Next.js server started without a valid PID.");
                    }

                    const result: EmbeddedServerStartResult = {
                        bindHost,
                        port,
                        localUrl,
                        healthUrl,
                        internalAuthToken,
                        pid: child.pid,
                        standaloneDir,
                    };

                    this.startResult = result;
                    child.once("exit", (code, signal) => {
                        if (this.child === child) {
                            this.child = null;
                            this.startResult = null;
                        }
                        if (!this.stopping) {
                            this.logger.error(
                                `[snappystrip:electron] Embedded Next.js server exited unexpectedly (code=${String(code)}, signal=${String(signal)}).`,
                            );
                            this.options.onUnexpectedExit?.(code, signal);
                        }
                    });
                    this.logger.log(
                        `[snappystrip:electron] Embedded Next.js server ready on ${bindHost}:${port} (pid=${child.pid})`,
                    );
                    return result;
                }

                await sleep(120);
            }

            const logTail = this.recentLogs.slice(-12).join("\n");
            throw new Error(
                `Timed out after ${readinessTimeoutMs}ms waiting for embedded Next.js server at ${healthUrl}.`
                + (logTail ? `\n${logTail}` : ""),
            );
        } catch (error) {
            child.off("exit", onEarlyExit);
            child.off("error", onSpawnError);
            await this.stop().catch(() => {});
            throw error;
        }
    }

    async stop(): Promise<void> {
        if (this.stopPromise) {
            return this.stopPromise;
        }

        const child = this.child;
        if (!child) {
            this.startResult = null;
            return;
        }

        this.stopping = true;
        this.stopPromise = (async () => {
            const stopTimeoutMs = this.options.stopTimeoutMs ?? DEFAULT_STOP_TIMEOUT_MS;

            if (child.exitCode !== null || child.signalCode !== null) {
                this.child = null;
                this.startResult = null;
                return;
            }

            const exitPromise = new Promise<void>((resolve) => {
                child.once("exit", () => resolve());
                child.once("close", () => resolve());
            });

            // Close stdin pipe so standalone-runner also observes shutdown intent.
            try {
                child.stdin?.end();
            } catch {
                // Ignore broken pipe.
            }

            try {
                child.kill("SIGTERM");
            } catch {
                // Process may have already exited.
            }

            let timeoutHandle: ReturnType<typeof setTimeout> | null = null;
            const timedOut = await Promise.race([
                exitPromise.then(() => false),
                new Promise<boolean>((resolve) => {
                    timeoutHandle = setTimeout(() => resolve(true), stopTimeoutMs);
                    timeoutHandle.unref();
                }),
            ]);

            if (timeoutHandle) {
                clearTimeout(timeoutHandle);
            }

            if (timedOut && child.exitCode === null && child.signalCode === null) {
                this.logger.warn(
                    `[snappystrip:electron] Embedded Next.js server (pid=${child.pid}) did not exit in ${stopTimeoutMs}ms; sending SIGKILL.`,
                );
                try {
                    child.kill("SIGKILL");
                } catch {
                    // Process already gone.
                }

                await Promise.race([
                    exitPromise,
                    sleep(1_000),
                ]);
            }

            this.child = null;
            this.startResult = null;
        })();

        try {
            await this.stopPromise;
        } finally {
            this.stopPromise = null;
        }
    }

    forceKillSync(): void {
        const child = this.child;
        if (!child || child.exitCode !== null || child.signalCode !== null) {
            return;
        }

        try {
            child.stdin?.destroy();
        } catch {
            // Ignore.
        }

        try {
            child.kill("SIGKILL");
        } catch {
            // Ignore if already exited.
        }
    }
}
