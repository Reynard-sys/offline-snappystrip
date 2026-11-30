import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
    getSmtpConfigSummary,
    resolveSmtpConfig,
    setRuntimeSmtpConfigOverride,
    SMTP_CONFIG_SETTING_KEY,
    verifySmtpConnection,
} from "@/lib/backend/email";
import { getRedactedErrorMessage, jsonError } from "@/lib/backend/http";
import { isLocalAdminRequestAuthorized } from "@/lib/backend/internal-auth";
import { deleteAppSetting } from "@/lib/local";

export const runtime = "nodejs";

const smtpConfigSchema = z.object({
    host: z.string().trim().min(1, "SMTP host is required.").max(255),
    port: z.number().int().min(1).max(65535),
    secure: z.boolean().optional(),
    user: z.string().trim().min(1, "SMTP username is required.").max(320),
    pass: z.string().min(1, "SMTP password is required.").max(1024),
    from: z.string().trim().min(1, "Sender address is required.").max(320),
    rejectUnauthorized: z.boolean().optional(),
});

function isAuthorized(request: NextRequest): boolean {
    return isLocalAdminRequestAuthorized(request, ["OUTBOX_ADMIN_SECRET", "CRON_SECRET"]);
}

function forbiddenResponse() {
    return jsonError("Forbidden.", 403);
}

export async function GET(request: NextRequest) {
    try {
        if (!isAuthorized(request)) {
            return forbiddenResponse();
        }

        return NextResponse.json(getSmtpConfigSummary(), {
            headers: {
                "Cache-Control": "no-store",
            },
        });
    } catch (error) {
        return jsonError(
            "Could not read SMTP configuration.",
            500,
            error instanceof Error ? error.message : undefined,
        );
    }
}

export async function PUT(request: NextRequest) {
    try {
        if (!isAuthorized(request)) {
            return forbiddenResponse();
        }

        let body: unknown;
        try {
            body = await request.json();
        } catch {
            return jsonError("Invalid JSON body.", 400);
        }

        const parsed = smtpConfigSchema.safeParse(body);
        if (!parsed.success) {
            return jsonError("Invalid SMTP configuration.", 400, parsed.error.flatten());
        }

        const data = parsed.data;
        setRuntimeSmtpConfigOverride({
            host: data.host,
            port: data.port,
            secure: data.secure ?? data.port === 465,
            user: data.user,
            pass: data.pass,
            from: data.from,
            rejectUnauthorized: data.rejectUnauthorized ?? true,
        });

        return NextResponse.json(
            {
                ok: true,
                smtp: getSmtpConfigSummary(),
            },
            {
                headers: {
                    "Cache-Control": "no-store",
                },
            },
        );
    } catch (error) {
        return jsonError(
            "Could not update runtime SMTP configuration.",
            500,
            error instanceof Error ? error.message : undefined,
        );
    }
}

export async function POST(request: NextRequest) {
    try {
        if (!isAuthorized(request)) {
            return forbiddenResponse();
        }

        let candidateConfig = null;
        const rawText = await request.text();
        const trimmedBody = rawText.trim();

        if (trimmedBody.length > 0) {
            let body: unknown;
            try {
                body = JSON.parse(trimmedBody);
            } catch {
                return NextResponse.json(
                    { ok: false, error: "Invalid JSON body." },
                    { status: 400, headers: { "Cache-Control": "no-store" } },
                );
            }

            if (body && typeof body === "object" && Object.keys(body as Record<string, unknown>).length > 0) {
                const parsed = smtpConfigSchema.safeParse(body);
                if (!parsed.success) {
                    return NextResponse.json(
                        {
                            ok: false,
                            error: parsed.error.issues[0]?.message ?? "Invalid SMTP configuration.",
                        },
                        { status: 400, headers: { "Cache-Control": "no-store" } },
                    );
                }
                const data = parsed.data;
                candidateConfig = {
                    host: data.host,
                    port: data.port,
                    secure: data.secure ?? data.port === 465,
                    user: data.user,
                    pass: data.pass,
                    from: data.from,
                    rejectUnauthorized: data.rejectUnauthorized ?? true,
                };
            }
        }

        const resolved = candidateConfig ?? resolveSmtpConfig();
        if (!resolved) {
            return NextResponse.json(
                { ok: false, error: "SMTP is not configured." },
                { status: 400, headers: { "Cache-Control": "no-store" } },
            );
        }

        try {
            await verifySmtpConnection(resolved);
            return NextResponse.json(
                {
                    ok: true,
                    message: "SMTP connection verified.",
                },
                {
                    headers: {
                        "Cache-Control": "no-store",
                    },
                },
            );
        } catch (error) {
            return NextResponse.json(
                {
                    ok: false,
                    error: getRedactedErrorMessage(error),
                },
                {
                    status: 502,
                    headers: {
                        "Cache-Control": "no-store",
                    },
                },
            );
        }
    } catch (error) {
        return NextResponse.json(
            {
                ok: false,
                error: getRedactedErrorMessage(error),
            },
            {
                status: 500,
                headers: {
                    "Cache-Control": "no-store",
                },
            },
        );
    }
}

export async function DELETE(request: NextRequest) {
    try {
        if (!isAuthorized(request)) {
            return forbiddenResponse();
        }

        setRuntimeSmtpConfigOverride(null);
        try {
            deleteAppSetting(SMTP_CONFIG_SETTING_KEY);
        } catch {
            // Ignore if local database has not been initialized yet.
        }

        return NextResponse.json(
            {
                ok: true,
                smtp: getSmtpConfigSummary(),
            },
            {
                headers: {
                    "Cache-Control": "no-store",
                },
            },
        );
    } catch (error) {
        return jsonError(
            "Could not clear SMTP configuration.",
            500,
            error instanceof Error ? error.message : undefined,
        );
    }
}
