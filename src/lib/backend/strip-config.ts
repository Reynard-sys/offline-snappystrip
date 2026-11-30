const unsafeUrlPrefixes = ["blob:", "data:", "http://", "https://", "javascript:", "//"];

export function containsUnsafeClientUrl(value: unknown): boolean {
    if (typeof value === "string") {
        const normalized = value.trim().toLowerCase();
        return unsafeUrlPrefixes.some((prefix) => normalized.startsWith(prefix));
    }

    if (Array.isArray(value)) {
        return value.some(containsUnsafeClientUrl);
    }

    if (value && typeof value === "object") {
        return Object.values(value).some(containsUnsafeClientUrl);
    }

    return false;
}

export function normalizeStripConfigForStorage(
    finalStripConfig: Record<string, unknown>,
    customDesignAssetId: string | null,
): Record<string, unknown> {
    if (!("customStrip" in finalStripConfig) || !finalStripConfig.customStrip || typeof finalStripConfig.customStrip !== "object") {
        return finalStripConfig;
    }

    const customStrip = finalStripConfig.customStrip as Record<string, unknown>;

    return {
        ...finalStripConfig,
        customStrip: {
            ...customStrip,
            stripPhotoUrl: null,
            stripAssetId: customDesignAssetId ?? (typeof customStrip.stripAssetId === "string" ? customStrip.stripAssetId : null),
        },
    };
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
