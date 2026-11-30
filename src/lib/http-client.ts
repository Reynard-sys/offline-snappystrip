export type JsonObject = Record<string, unknown>;

export async function readJsonResponse(response: Response): Promise<JsonObject> {
    const text = await response.text();

    if (!text.trim()) {
        return {};
    }

    try {
        const parsed = JSON.parse(text) as unknown;

        return parsed && typeof parsed === "object"
            ? parsed as JsonObject
            : { value: parsed };
    } catch {
        return { error: text };
    }
}

export function getResponseError(payload: JsonObject, fallback: string) {
    const message = typeof payload.error === "string" && payload.error.trim()
        ? payload.error
        : fallback;
    const details = formatResponseDetails(payload.details);

    return details ? `${message} ${details}` : message;
}

function formatResponseDetails(details: unknown) {
    if (typeof details === "string") {
        return details.trim();
    }

    if (details && typeof details === "object") {
        try {
            return JSON.stringify(details);
        } catch {
            return "";
        }
    }

    return "";
}
