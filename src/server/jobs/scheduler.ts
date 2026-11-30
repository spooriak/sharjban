// In-process daily scheduler (no external cron needed on PaaS hosting).
// Runs once per Tehran calendar day after JOBS_HOUR (default 2 = 02:00). A PostgreSQL advisory lock
// prevents concurrent runs when several instances are started; all jobs are idempotent anyway.
import { prisma } from "@/server/db";
import { todayIso } from "@/lib/jalali";
import { runDailyJobs } from "./daily";

const LOCK_KEY = 482_917_003;
let lastRunDay: string | null = null;
let running = false;

function tehranHour(d = new Date()): number {
  return Number(new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Tehran", hour: "numeric", hour12: false }).format(d)) % 24;
}

async function tick() {
  const hour = Number(process.env.JOBS_HOUR ?? 2);
  const day = todayIso();
  if (running || lastRunDay === day || tehranHour() < hour) return;
  running = true;
  try {
    const [{ locked }] = await prisma.$queryRaw<{ locked: boolean }[]>`SELECT pg_try_advisory_lock(${LOCK_KEY}) AS locked`;
    if (!locked) return;
    try {
      await runDailyJobs();
      lastRunDay = day;
    } finally {
      await prisma.$queryRaw`SELECT pg_advisory_unlock(${LOCK_KEY})`;
    }
  } catch (e) {
    console.error("[jobs] daily run failed:", (e as Error).message);
  } finally {
    running = false;
  }
}

export function startScheduler() {
  const g = globalThis as unknown as { __bfScheduler?: NodeJS.Timeout };
  if (g.__bfScheduler) return;
  g.__bfScheduler = setInterval(() => void tick(), 10 * 60 * 1000);
  setTimeout(() => void tick(), 60 * 1000);
  console.log("[jobs] daily scheduler started");
}
