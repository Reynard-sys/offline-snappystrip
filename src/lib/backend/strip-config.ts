const unsafeUrlPrefixes = ["blob:", "data:", "http://", "https://"];

export function containsUnsafeClientUrl(value: unknown): boolean {
    if (typeof value === "string") {
        return unsafeUrlPrefixes.some((prefix) => value.startsWith(prefix));
    }

    if (Array.isArray(value)) {
        return value.some(containsUnsafeClientUrl);
    }

    if (value && typeof value === "object") {
        return Object.values(value).some(containsUnsafeClientUrl);
    }

    return false;
}

export function attachCustomDesignUrlToConfig(
    finalStripConfig: unknown,
    customDesignUrl: string | null,
    customDesignAssetId: string | null,
) {
    if (!finalStripConfig || typeof finalStripConfig !== "object" || !("customStrip" in finalStripConfig)) {
        return finalStripConfig;
    }

    const config = finalStripConfig as {
        customStrip?: Record<string, unknown> | null;
        [key: string]: unknown;
    };

    if (!config.customStrip) {
        return finalStripConfig;
    }

    return {
        ...config,
        customStrip: {
            ...config.customStrip,
            stripPhotoUrl: customDesignUrl,
            stripAssetId: customDesignAssetId,
        },
    };
}
