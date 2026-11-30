const JOB_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const FALLBACK_JOB_ID_PATTERN = /^[a-z0-9]+-[a-z0-9]+$/i;

export function createPhysicalPrintJobId() {
    if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
        return crypto.randomUUID();
    }

    const randomSuffix = Math.random().toString(36).slice(2) || "0";

    return `${Date.now().toString(36)}-${randomSuffix}`;
}

export function isValidPhysicalPrintJobId(jobId: string) {
    return JOB_ID_PATTERN.test(jobId) || FALLBACK_JOB_ID_PATTERN.test(jobId);
}
