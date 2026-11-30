import { notFound, redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { navGroups } from "@/components/layout/nav-items";
import { termsFor, roleLabel } from "@/lib/terms";
import { getBuildingContext } from "@/server/context";
import { AppError } from "@/server/errors";
import { listUserBuildings } from "@/server/services/building.service";
import { unreadCount } from "@/server/services/misc.service";
import { planHasFeature, PLAN_LABEL } from "@/lib/plans";
import { prisma } from "@/server/db";
import { ROLE_LABEL } from "@/lib/labels";

export default async function BuildingLayout({ children, params }: { children: React.ReactNode; params: Promise<{ buildingId: string }> }) {
  const { buildingId } = await params;
  let ctx;
  try {
    ctx = await getBuildingContext(buildingId);
  } catch (e) {
    if (e instanceof AppError && e.code === "UNAUTHENTICATED") redirect(`/login?next=/b/${buildingId}/dashboard`);
    if (e instanceof AppError && e.code === "NOT_FOUND") notFound();
    throw e;
  }
  const [memberships, unread, unitsUsed, sub, pending] = await Promise.all([
    listUserBuildings(ctx.user),
    unreadCount(ctx.user),
    prisma.unit.count({ where: { buildingId, isArchived: false } }),
    prisma.subscription.findUnique({ where: { workspaceId: ctx.building.workspaceId }, select: { unitLimit: true } }),
    ctx.isStaff ? prisma.payment.count({ where: { buildingId, status: "PENDING" } }) : Promise.resolve(0),
  ]);
  const fa = (n: number) => n.toLocaleString("fa-IR");
  const badges: Record<string, string | null> = { receipts: pending ? fa(pending) : null, units: ctx.isStaff ? fa(unitsUsed) : null };
  const groups = navGroups(termsFor(ctx.building.kind)).map((g) => ({
    title: g.title,
    items: g.items
      .filter((it) => (!it.permission || ctx.permissions.has(it.permission)) && (!it.staffOnly || ctx.isStaff) && (!it.expensesVisibility || ctx.isStaff || ctx.building.residentsCanViewExpenses))
      .map((it) => ({ ...it, locked: it.feature ? !planHasFeature(ctx.plan, it.feature) : false, badge: badges[it.href] ?? null })),
  })).filter((g) => g.items.length > 0);

  const primaryRole = ctx.roles.find((r) => r === "ADMIN") ?? ctx.roles.find((r) => r === "ACCOUNTANT") ?? ctx.roles.find((r) => r === "BOARD_MEMBER") ?? ctx.roles[0];
  return (
    <AppShell
      buildingId={buildingId}
      buildingName={ctx.building.name}
      kind={ctx.building.kind}
      userName={ctx.user.name}
      userDetail={ctx.user.mobile ?? ctx.user.email ?? roleLabel(primaryRole, ctx.building.kind, ROLE_LABEL)}
      plan={{ planLabel: PLAN_LABEL[ctx.plan], unitsUsed, unitLimit: sub?.unitLimit ?? null, daysRemaining: ctx.access.daysRemaining, canWrite: ctx.access.canWrite }}
      roleLabel={roleLabel(primaryRole, ctx.building.kind, ROLE_LABEL)}
      groups={groups}
      memberships={memberships.map((m) => ({ buildingId: m.buildingId, buildingName: m.buildingName, kind: m.kind, roleLabel: roleLabel(m.role, m.kind, ROLE_LABEL), unitNumber: m.unitNumber, daysRemaining: m.daysRemaining }))}
      unread={unread}
      readOnlyReason={ctx.access.canWrite ? null : ctx.access.reason}
      canManage={ctx.permissions.has("building.manage")}
      isStaff={ctx.isStaff}
      isPlatformAdmin={ctx.user.isPlatformAdmin}
    >
      {children}
    </AppShell>
  );
}
