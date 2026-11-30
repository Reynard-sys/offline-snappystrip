const STRIP_NAME_PATTERN = /^Strip(\d+)$/i;

export function getStripSequenceNumber(name?: string | null) {
    if (!name) return null;

    const match = name.trim().match(STRIP_NAME_PATTERN);
    if (!match) return null;

    const value = Number.parseInt(match[1] ?? "", 10);

    return Number.isInteger(value) && value > 0 ? value : null;
}

export function getNextStripName<T extends { name?: string | null }>(
    strips: T[],
    currentStripId?: string | null,
    getStripId?: (strip: T) => string | null | undefined,
) {
    const usedNumbers = new Set<number>();

    strips.forEach((strip) => {
        if (currentStripId && getStripId && getStripId(strip) === currentStripId) {
            return;
        }

        const stripNumber = getStripSequenceNumber(strip.name);

        if (stripNumber) {
            usedNumbers.add(stripNumber);
        }
    });

    let nextNumber = 1;

    while (usedNumbers.has(nextNumber)) {
        nextNumber += 1;
    }

    return `Strip${nextNumber}`;
}

export function resolveUniqueStripName(
    preferredName: string | null | undefined,
    strips: Array<{ name?: string | null }>,
) {
    const trimmedPreferredName = preferredName?.trim();

    if (!trimmedPreferredName) {
        return getNextStripName(strips);
    }

    const usedNames = new Set(
        strips
            .map((strip) => strip.name?.trim())
            .filter((name): name is string => Boolean(name)),
    );

    if (!usedNames.has(trimmedPreferredName)) {
        return trimmedPreferredName;
    }

    let suffix = 1;

    while (usedNames.has(`${trimmedPreferredName}(${suffix})`)) {
        suffix += 1;
    }

    return `${trimmedPreferredName}(${suffix})`;
}
