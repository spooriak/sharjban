// Daily maintenance: recurring charges, WordPress reconciliation, cleanup. Idempotent — safe to re-run.
import { prisma } from "@/server/db";
import { systemContext } from "@/server/system-context";
import { generateDueCharges } from "@/server/services/charge.service";
import { syncWorkspace } from "@/server/integrations/wordpress/client";
import { planHasFeature } from "@/lib/plans";
import { todayIso } from "@/lib/jalali";

export async function runDailyJobs(log: (msg: string) => void = (m) => console.log(m)) {
  const started = Date.now();
  const today = todayIso();
  let created = 0;
  const buildings = await prisma.building.findMany({ where: { isArchived: false, chargeRules: { some: { isActive: true } } }, select: { id: true } });
  for (const b of buildings) {
    try {
      const ctx = await systemContext(b.id);
      if (!ctx.access.canWrite || !planHasFeature(ctx.plan, "recurringCharges")) continue;
      const r = await generateDueCharges(ctx, today);
      created += r.created.length;
      for (const s of r.skipped.filter((x) => x.reason !== "duplicate")) log(`[jobs] building ${b.id} rule ${s.ruleId} ${s.periodKey}: ${s.reason}`);
    } catch (e) {
      log(`[jobs] recurring charges failed for building ${b.id}: ${(e as Error).message}`);
    }
  }
  log(`[jobs] recurring charges created: ${created}`);

  if (process.env.WORDPRESS_URL && process.env.WORDPRESS_API_SECRET) {
    const subs = await prisma.subscription.findMany({ where: { wpUserId: { not: null } }, select: { workspaceId: true } });
    let synced = 0;
    for (const s of subs) {
      try {
        await syncWorkspace(s.workspaceId);
        synced++;
      } catch (e) {
        log(`[jobs] subscription sync failed for workspace ${s.workspaceId}: ${(e as Error).message}`);
      }
    }
    log(`[jobs] subscriptions reconciled: ${synced}/${subs.length}`);
  }

  const now = new Date();
  const s1 = await prisma.session.deleteMany({ where: { expiresAt: { lt: now } } });
  const s2 = await prisma.ssoToken.deleteMany({ where: { expiresAt: { lt: new Date(now.getTime() - 86_400_000) } } });
  log(`[jobs] cleaned ${s1.count} sessions, ${s2.count} SSO tokens in ${Date.now() - started}ms`);
  return { created };
}
