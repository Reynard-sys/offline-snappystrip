export async function register() {
    if (
        process.env.NEXT_RUNTIME === "nodejs"
        && process.env.NEXT_PHASE !== "phase-production-build"
    ) {
        const [{ startPeriodicCleanupScheduler }, { startEmailOutboxFlusherScheduler }] = await Promise.all([
            import("@/lib/local/cleanup"),
            import("@/lib/local/email-outbox"),
        ]);
        startPeriodicCleanupScheduler();
        startEmailOutboxFlusherScheduler();
    }
}
