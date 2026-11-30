// Context for scheduled jobs (cron). Uses a dedicated, login-disabled system user so every posting is
// still attributable in the audit log.
import { prisma } from "@/server/db";
import { permissionsFor } from "@/server/permissions";
import { evaluateAccess } from "@/server/subscription-policy";
import { isPlanCode } from "@/lib/plans";
import type { BuildingContext } from "@/server/context";

export async function systemUser() {
  const u = await prisma.user.upsert({
    where: { email: "system@internal.invalid" },
    update: {},
    create: { name: "سیستم (زمان‌بندی خودکار)", email: "system@internal.invalid", isActive: false },
  });
  return { id: u.id, name: u.name, email: u.email, mobile: null, isPlatformAdmin: false };
}

export async function systemContext(buildingId: string): Promise<BuildingContext> {
  const user = await systemUser();
  const b = await prisma.building.findUniqueOrThrow({ where: { id: buildingId }, include: { workspace: { include: { subscription: true } } } });
  const sub = b.workspace.subscription;
  const { workspace: _w, ...building } = b;
  void _w;
  return {
    user,
    building,
    roles: ["ADMIN"],
    unitIds: [],
    isStaff: true,
    permissions: permissionsFor(["ADMIN"]),
    access: evaluateAccess(sub ? { status: sub.status, expiresAt: sub.expiresAt, planCode: sub.planCode } : null),
    plan: sub && isPlanCode(sub.planCode) ? sub.planCode : "free",
  };
}
