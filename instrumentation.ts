export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const [
      { cleanupExpiredCvs, ensureCvCleanupScheduler },
      { cleanupExpiredRfps, ensureRfpCleanupScheduler },
      { recoverPendingTeamsJobs, ensureTeamsQueueScheduler },
    ] = await Promise.all([
      import("./lib/cv-storage"),
      import("./lib/rfp-storage"),
      import("./lib/teams-queue"),
    ]);

    // Start 6-hour CV & RFP retention sweeps immediately on server boot
    void cleanupExpiredCvs();
    ensureCvCleanupScheduler();
    void cleanupExpiredRfps();
    ensureRfpCleanupScheduler();

    // Recover & deliver any leftover queued Teams jobs from prior crashes/restarts
    void recoverPendingTeamsJobs();
    ensureTeamsQueueScheduler();
  }
}
