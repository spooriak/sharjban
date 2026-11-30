import { prisma } from "@/server/db";
import { createBuilding } from "@/server/services/building.service";
import { loadBuildingContext } from "@/server/context";
import { createUnit } from "@/server/services/unit.service";
import type { SessionUser } from "@/server/auth/session";
import type { BuildingRole } from "@/generated/prisma/enums";

export async function resetDb() {
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  const list = tables.map((t) => `"${t.tablename}"`).join(", ");
  await prisma.$executeRawUnsafe(`TRUNCATE ${list} RESTART IDENTITY CASCADE`);
}

let seq = 0;
export async function makeUser(name = "کاربر"): Promise<SessionUser> {
  seq++;
  const u = await prisma.user.create({ data: { name: `${name} ${seq}`, mobile: `0912${String(1000000 + seq).slice(-7)}` } });
  return { id: u.id, name: u.name, email: u.email, mobile: u.mobile, isPlatformAdmin: false };
}

export async function makeWorkspace(owner: SessionUser, opts: { status?: "ACTIVE" | "EXPIRED" | "SUSPENDED"; plan?: string } = {}) {
  const ws = await prisma.workspace.create({ data: { name: "WS", ownerId: owner.id, members: { create: { userId: owner.id, role: "OWNER" } } } });
  await prisma.subscription.create({
    data: {
      workspaceId: ws.id, planId: "test", planCode: opts.plan ?? "advanced", status: opts.status ?? "ACTIVE",
      paymentStatus: "PAID", startsAt: new Date("2026-01-01"), expiresAt: new Date(Date.now() + 365 * 86_400_000),
    },
  });
  return ws;
}

/** Building with N units (area 100, residents 2, fixed 1,000,000) and an admin. */
export async function makeBuilding(unitCount = 3, opts: { status?: "ACTIVE" | "EXPIRED" | "SUSPENDED"; plan?: string } = {}) {
  const admin = await makeUser("مدیر");
  await makeWorkspace(admin, opts.status ? { status: "ACTIVE", plan: opts.plan } : { plan: opts.plan });
  const building = await createBuilding(admin, { name: "ساختمان تست", address: null, currencyUnit: "RIAL", startDate: "2026-03-21" });
  let ctx = await loadBuildingContext(admin, building.id);
  const units = [];
  for (let i = 1; i <= unitCount; i++) {
    units.push(await createUnit(ctx, { number: String(i), title: `واحد ${i}`, area: "100", residentsCount: 2, fixedCharge: 1_000_000n, description: null, parkingInfo: null, contacts: [], blockId: null, floor: null }));
  }
  if (opts.status && opts.status !== "ACTIVE") {
    await prisma.subscription.updateMany({ where: { workspace: { buildings: { some: { id: building.id } } } }, data: { status: opts.status } });
    ctx = await loadBuildingContext(admin, building.id);
  }
  const fund = await prisma.fund.findFirstOrThrow({ where: { buildingId: building.id, isDefault: true } });
  const categories = await prisma.category.findMany({ where: { buildingId: building.id } });
  const cat = (name: string) => categories.find((c) => c.name === name)!;
  return { admin, building, ctx, units, fund, cat };
}

export async function addMember(buildingId: string, role: BuildingRole, unitId?: string) {
  const user = await makeUser(role);
  await prisma.buildingMember.create({ data: { buildingId, userId: user.id, role, unitId: unitId ?? null } });
  return { user, ctx: await loadBuildingContext(user, buildingId) };
}
