import http from "node:http";
import type { BoothConnectivityCheckResult, ConnectivityEndpointCheck } from "./types";

const HEALTH_TIMEOUT_MS = 3_000;

function probeHealthEndpoint(
    host: string,
    port: number,
    timeoutMs = HEALTH_TIMEOUT_MS,
): Promise<ConnectivityEndpointCheck> {
    const url = `http://${host}:${port}/api/health`;
    const startedAt = Date.now();

    return new Promise((resolve) => {
        const req = http.request(
            {
                hostname: host,
                port,
                path: "/api/health",
                method: "GET",
                timeout: timeoutMs,
            },
            (res) => {
                const chunks: Buffer[] = [];
                res.on("data", (chunk: Buffer) => chunks.push(chunk));
                res.on("end", () => {
                    const latencyMs = Math.max(0, Date.now() - startedAt);
                    const status = res.statusCode ?? null;
                    const raw = Buffer.concat(chunks).toString("utf8");
                    let parsed: Record<string, unknown> | null = null;
                    if (raw) {
                        try {
                            parsed = JSON.parse(raw) as Record<string, unknown>;
                        } catch {
                            parsed = null;
                        }
                    }

                    const ok = status !== null && status >= 200 && status < 300 && parsed?.ok === true;
                    const journalMode =
                        typeof parsed?.journalMode === "string" ? parsed.journalMode : null;
                    const error = ok
                        ? null
                        : typeof parsed?.error === "string"
                            ? parsed.error
                            : `HTTP ${status ?? 0}`;

                    resolve({
                        url,
                        ok,
                        status,
                        latencyMs,
                        journalMode,
                        error,
                    });
                });
            },
        );

        req.on("timeout", () => {
            req.destroy();
            resolve({
                url,
                ok: false,
                status: null,
                latencyMs: Math.max(0, Date.now() - startedAt),
                journalMode: null,
                error: `Timed out after ${timeoutMs}ms`,
            });
        });

        req.on("error", (error) => {
            resolve({
                url,
                ok: false,
                status: null,
                latencyMs: Math.max(0, Date.now() - startedAt),
                journalMode: null,
                error: error.message,
            });
        });

        req.end();
    });
}

export async function checkLocalConnectivity(
    port: number,
    lanIp: string | null,
    timeoutMs = HEALTH_TIMEOUT_MS,
): Promise<BoothConnectivityCheckResult> {
    const [loopback, lan] = await Promise.all([
        probeHealthEndpoint("127.0.0.1", port, timeoutMs),
        lanIp ? probeHealthEndpoint(lanIp, port, timeoutMs) : Promise.resolve(null),
    ]);

    let firewallHint: string | null = null;
    if (loopback.ok && lan && !lan.ok) {
        firewallHint =
            "Loopback is reachable, but the LAN address failed. Check macOS System Settings -> Network -> Firewall to allow incoming connections for SnappyStrip, and confirm guest devices are on the same Wi-Fi without AP client isolation.";
    } else if (!loopback.ok) {
        firewallHint =
            "Local SnappyStrip server health check failed. Try restarting SnappyStrip if the problem persists.";
    }

    return {
        checkedAt: new Date().toISOString(),
        loopback,
        lan,
        firewallHint,
    };
}
