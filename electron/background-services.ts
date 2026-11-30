import http from "node:http";

export const DEFAULT_ELECTRON_CLEANUP_INTERVAL_MS = 60 * 60 * 1000; // 1 hour
export const DEFAULT_ELECTRON_OUTBOX_POLL_INTERVAL_MS = 30 * 1000; // 30 seconds
export const DEFAULT_CONNECTIVITY_FLUSH_DEBOUNCE_MS = 1_500; // 1.5 seconds

const INTERNAL_AUTH_HEADER = "x-snappystrip-internal-token";

export type HttpJsonResult = {
    ok: boolean;
    status: number;
    data: unknown;
    error?: string;
};

export type InternalApiMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type InternalApiInvoker = (
    method: InternalApiMethod,
    apiPath: string,
    body?: Record<string, unknown>,
) => Promise<HttpJsonResult>;

export type BackgroundServicesOptions = {
    serverPort: number;
    internalAuthToken: string;
    cleanupIntervalMs?: number;
    outboxPollIntervalMs?: number;
    connectivityFlushDebounceMs?: number;
    isOnline?: () => boolean;
    apiInvoker?: InternalApiInvoker;
    logger?: Pick<Console, "log" | "warn" | "error">;
};

export function createInternalApiInvoker(
    serverPort: number,
    internalAuthToken: string,
    timeoutMs = 15_000,
): InternalApiInvoker {
    return (method, apiPath, body) =>
        new Promise<HttpJsonResult>((resolve) => {
            const payload = body ? JSON.stringify(body) : undefined;
            const headers: Record<string, string> = {
                [INTERNAL_AUTH_HEADER]: internalAuthToken,
            };

            if (payload !== undefined) {
                headers["Content-Type"] = "application/json";
                headers["Content-Length"] = String(Buffer.byteLength(payload));
            }

            const req = http.request(
                {
                    hostname: "127.0.0.1",
                    port: serverPort,
                    path: apiPath,
                    method,
                    headers,
                    timeout: timeoutMs,
                },
                (res) => {
                    const chunks: Buffer[] = [];
                    res.on("data", (chunk: Buffer) => chunks.push(chunk));
                    res.on("end", () => {
                        const raw = Buffer.concat(chunks).toString("utf8");
                        let parsed: unknown = null;
                        if (raw) {
                            try {
                                parsed = JSON.parse(raw);
                            } catch {
                                parsed = raw;
                            }
                        }
                        const status = res.statusCode ?? 0;
                        resolve({
                            ok: status >= 200 && status < 300,
                            status,
                            data: parsed,
                            error: status >= 200 && status < 300 ? undefined : `HTTP ${status}`,
                        });
                    });
                },
            );

            req.on("timeout", () => {
                req.destroy();
                resolve({
                    ok: false,
                    status: 0,
                    data: null,
                    error: `Request timed out after ${timeoutMs}ms`,
                });
            });

            req.on("error", (error) => {
                resolve({
                    ok: false,
                    status: 0,
                    data: null,
                    error: error.message,
                });
            });

            if (payload !== undefined) {
                req.write(payload);
            }
            req.end();
        });
}

export class ElectronBackgroundServices {
    private readonly cleanupIntervalMs: number;
    private readonly outboxPollIntervalMs: number;
    private readonly connectivityFlushDebounceMs: number;
    private readonly isOnline: () => boolean;
    private readonly apiInvoker: InternalApiInvoker;
    private readonly logger: Pick<Console, "log" | "warn" | "error">;

    private running = false;
    private cleanupTimer: ReturnType<typeof setInterval> | null = null;
    private outboxTimer: ReturnType<typeof setInterval> | null = null;
    private connectivityDebounceTimer: ReturnType<typeof setTimeout> | null = null;

    private cleanupInFlight: Promise<HttpJsonResult> | null = null;
    private outboxFlushInFlight: Promise<HttpJsonResult> | null = null;
    private lastOnlineState: boolean;
    private lastCleanupAt: string | null = null;
    private lastOutboxFlushAt: string | null = null;

    constructor(options: BackgroundServicesOptions) {
        this.cleanupIntervalMs = Math.max(
            1_000,
            options.cleanupIntervalMs ?? DEFAULT_ELECTRON_CLEANUP_INTERVAL_MS,
        );
        this.outboxPollIntervalMs = Math.max(
            1_000,
            options.outboxPollIntervalMs ?? DEFAULT_ELECTRON_OUTBOX_POLL_INTERVAL_MS,
        );
        this.connectivityFlushDebounceMs = Math.max(
            50,
            options.connectivityFlushDebounceMs ?? DEFAULT_CONNECTIVITY_FLUSH_DEBOUNCE_MS,
        );
        this.isOnline = options.isOnline ?? (() => true);
        this.apiInvoker = options.apiInvoker
            ?? createInternalApiInvoker(options.serverPort, options.internalAuthToken);
        this.logger = options.logger ?? console;
        this.lastOnlineState = this.isOnline();
    }

    get isRunning(): boolean {
        return this.running;
    }

    getSnapshot() {
        return {
            running: this.running,
            cleanupIntervalMs: this.cleanupIntervalMs,
            outboxPollIntervalMs: this.outboxPollIntervalMs,
            lastCleanupAt: this.lastCleanupAt,
            lastOutboxFlushAt: this.lastOutboxFlushAt,
            lastOnlineState: this.lastOnlineState,
        };
    }

    start(): void {
        if (this.running) {
            return;
        }
        this.running = true;
        this.lastOnlineState = this.isOnline();

        // Startup runs: immediate temp media cleanup + initial email outbox flush pass.
        void this.runCleanup("startup");
        void this.runOutboxFlush(false, "startup");

        this.cleanupTimer = setInterval(() => {
            if (!this.running) return;
            void this.runCleanup("hourly");
        }, this.cleanupIntervalMs);
        if (typeof this.cleanupTimer.unref === "function") {
            this.cleanupTimer.unref();
        }

        this.outboxTimer = setInterval(() => {
            if (!this.running) return;
            const currentlyOnline = this.isOnline();
            const returnedOnline = !this.lastOnlineState && currentlyOnline;
            this.lastOnlineState = currentlyOnline;

            // If connectivity just came back online, force immediate retry bypassing backoff.
            void this.runOutboxFlush(returnedOnline, returnedOnline ? "online-return" : "periodic");
        }, this.outboxPollIntervalMs);
        if (typeof this.outboxTimer.unref === "function") {
            this.outboxTimer.unref();
        }
    }

    stop(): void {
        this.running = false;
        if (this.cleanupTimer) {
            clearInterval(this.cleanupTimer);
            this.cleanupTimer = null;
        }
        if (this.outboxTimer) {
            clearInterval(this.outboxTimer);
            this.outboxTimer = null;
        }
        if (this.connectivityDebounceTimer) {
            clearTimeout(this.connectivityDebounceTimer);
            this.connectivityDebounceTimer = null;
        }
    }

    notifyConnectivityRestored(reason = "network-change"): void {
        if (!this.running) return;
        this.lastOnlineState = this.isOnline();

        if (this.connectivityDebounceTimer) {
            clearTimeout(this.connectivityDebounceTimer);
        }

        this.connectivityDebounceTimer = setTimeout(() => {
            this.connectivityDebounceTimer = null;
            if (!this.running) return;
            void this.runOutboxFlush(true, reason);
        }, this.connectivityFlushDebounceMs);

        if (typeof this.connectivityDebounceTimer.unref === "function") {
            this.connectivityDebounceTimer.unref();
        }
    }

    async runCleanup(reason = "manual"): Promise<HttpJsonResult> {
        if (this.cleanupInFlight) {
            return this.cleanupInFlight;
        }

        const task = this.apiInvoker("POST", "/api/cleanup/expired")
            .then((result) => {
                if (result.ok) {
                    this.lastCleanupAt = new Date().toISOString();
                } else {
                    this.logger.warn(
                        `[snappystrip:electron:cleanup] (${reason}) failed: ${result.error ?? result.status}`,
                    );
                }
                return result;
            })
            .finally(() => {
                this.cleanupInFlight = null;
            });

        this.cleanupInFlight = task;
        return task;
    }

    async runOutboxFlush(force = false, reason = "manual"): Promise<HttpJsonResult> {
        if (this.outboxFlushInFlight) {
            if (!force) {
                return this.outboxFlushInFlight;
            }
            await this.outboxFlushInFlight.catch(() => {});
        }

        const task = this.apiInvoker("POST", "/api/email/outbox", { force })
            .then((result) => {
                if (result.ok) {
                    this.lastOutboxFlushAt = new Date().toISOString();
                } else {
                    this.logger.warn(
                        `[snappystrip:electron:outbox] (${reason}) failed: ${result.error ?? result.status}`,
                    );
                }
                return result;
            })
            .finally(() => {
                this.outboxFlushInFlight = null;
            });

        this.outboxFlushInFlight = task;
        return task;
    }
}
