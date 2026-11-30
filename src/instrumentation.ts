export async function register() {
    if (
        process.env.NEXT_RUNTIME === "nodejs"
        && process.env.NEXT_PHASE !== "phase-production-build"
    ) {
        if (process.env.SNAPPYSTRIP_ELECTRON_MANAGED_SCHEDULERS === "1") {
            const [{ getLocalDatabase, getLocalDatabaseJournalMode }, { recoverStaleSendingEmailOutboxJobs }] = await Promise.all([
                import("@/lib/local/db"),
                import("@/lib/local/repositories"),
            ]);
            getLocalDatabase();
            getLocalDatabaseJournalMode();
            recoverStaleSendingEmailOutboxJobs(null, new Date().toISOString());
            return;
        }

        const [{ startPeriodicCleanupScheduler }, { startEmailOutboxFlusherScheduler }] = await Promise.all([
            import("@/lib/local/cleanup"),
            import("@/lib/local/email-outbox"),
        ]);
        startPeriodicCleanupScheduler();
        startEmailOutboxFlusherScheduler();
    }
}
