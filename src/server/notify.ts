import type { Tx } from "@/server/db";
import type { BuildingRole } from "@/generated/prisma/enums";

interface NotifyInput {
  buildingId: string;
  type: string;
  title: string;
  body: string;
  link?: string;
}

async function create(tx: Tx, userIds: string[], n: NotifyInput) {
  const unique = [...new Set(userIds)];
  if (unique.length === 0) return;
  await tx.notification.createMany({
    data: unique.map((userId) => ({ userId, buildingId: n.buildingId, type: n.type, title: n.title, body: n.body, link: n.link })),
  });
}

/** Notify members linked to the given units (owners/tenants/residents). */
export async function notifyUnitMembers(tx: Tx, unitIds: string[], n: NotifyInput, excludeUserId?: string) {
  const members = await tx.buildingMember.findMany({
    where: { buildingId: n.buildingId, unitId: { in: unitIds }, isActive: true },
    select: { userId: true },
  });
  await create(tx, members.map((m) => m.userId).filter((id) => id !== excludeUserId), n);
}

export async function notifyRoles(tx: Tx, roles: BuildingRole[], n: NotifyInput, excludeUserId?: string) {
  const members = await tx.buildingMember.findMany({
    where: { buildingId: n.buildingId, role: { in: roles }, isActive: true },
    select: { userId: true },
  });
  await create(tx, members.map((m) => m.userId).filter((id) => id !== excludeUserId), n);
}

export async function notifyAllMembers(tx: Tx, n: NotifyInput, excludeUserId?: string) {
  const members = await tx.buildingMember.findMany({ where: { buildingId: n.buildingId, isActive: true }, select: { userId: true } });
  await create(tx, members.map((m) => m.userId).filter((id) => id !== excludeUserId), n);
}

export async function notifyUsers(tx: Tx, userIds: string[], n: NotifyInput) {
  await create(tx, userIds, n);
}
