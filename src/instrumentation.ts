/** Called once when the Next.js server starts. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.BOOTSTRAP_ADMIN_MOBILE || process.env.DEMO_DATA === "true") {
    const { bootstrapInstall } = await import("./server/bootstrap");
    await bootstrapInstall().catch((e) => console.error("[bootstrap] failed:", (e as Error).message));
  }
  if (process.env.NODE_ENV !== "production" || process.env.ENABLE_SCHEDULER === "false") return;
  const { startScheduler } = await import("./server/jobs/scheduler");
  startScheduler();
}
