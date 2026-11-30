import { z } from "zod";
import { prisma } from "@/server/db";
import { AppError } from "@/server/errors";
import { audit } from "@/server/audit";
import { assertUnitAccess, type BuildingContext } from "@/server/context";
import { zAmountOrZero, zDecimal2, zId, zInt, zIsoDate, zMobile, zRequiredText, zText, zAmount } from "@/lib/validation";
import { isoToDate, dateToIso } from "@/lib/jalali";
import { assertNotLocked, postEntries, reverseSource, unitBalances } from "./ledger.service";

export const unitContactSchema = z.object({
  id: zId.optional(),
  name: zRequiredText(100, "نام"),
  mobile: zMobile,
  relation: z.enum(["OWNER", "TENANT", "OWNER_RESIDENT"]),
  smsEnabled: z.boolean().default(true),
});

export const unitSchema = z.object({
  number: zRequiredText(20, "پلاک واحد"),
  title: zText(100, "عنوان"),
  blockId: zId.nullable().optional(),
  floor: z.coerce.number().int().min(-10).max(200).nullable().optional(),
  area: zDecimal2,
  residentsCount: zInt(0, 100),
  parkingInfo: zText(100, "پارکینگ"),
  businessName: zText(100, "نام تجاری").optional(),
  activity: zText(60, "نوع فعالیت").optional(),
  fixedCharge: zAmountOrZero,
  description: zText(100, "توضیحات"),
  contacts: z.array(unitContactSchema).max(20).default([]),
});

export const occupancySchema = z.object({
  entryDate: zIsoDate,
  exitDate: zIsoDate.nullable().optional(),
  description: zRequiredText(200, "توضیحات"),
  addReminder: z.boolean().default(false),
}).refine((v) => !v.exitDate || v.exitDate >= v.entryDate, { message: "تاریخ خروج نباید قبل از تاریخ ورود باشد", path: ["exitDate"] });

export const vehicleSchema = z.object({
  type: z.enum(["CAR", "MOTORCYCLE"]),
  plate: zRequiredText(30, "پلاک"),
  ownerName: zRequiredText(100, "نام مالک پلاک"),
  description: zText(200, "توضیحات"),
});

export const openingBalanceSchema = z.object({
  amount: zAmountOrZero,
  direction: z.enum(["DEBIT", "CREDIT"]),
  payer: z.enum(["RESIDENT", "OWNER"]).default("RESIDENT"),
});

export interface UnitListFilters {
  q?: string;
  blockId?: string;
  occupancy?: "all" | "occupied" | "empty";
  includeArchived?: boolean;
}

export async function listUnits(ctx: BuildingContext, f: UnitListFilters = {}) {
  const where = {
    buildingId: ctx.building.id,
    ...(f.includeArchived ? {} : { isArchived: false }),
    ...(ctx.isStaff ? {} : { id: { in: ctx.unitIds } }),
    ...(f.blockId ? { blockId: f.blockId } : {}),
    ...(f.occupancy === "occupied" ? { residentsCount: { gt: 0 } } : f.occupancy === "empty" ? { residentsCount: 0 } : {}),
    ...(f.q
      ? {
          OR: [
            { number: { contains: f.q, mode: "insensitive" as const } },
            { title: { contains: f.q, mode: "insensitive" as const } },
            { businessName: { contains: f.q, mode: "insensitive" as const } },
            { activity: { contains: f.q, mode: "insensitive" as const } },
            { contacts: { some: { OR: [{ name: { contains: f.q, mode: "insensitive" as const } }, { mobile: { contains: f.q } }] } } },
          ],
        }
      : {}),
  };
  const units = await prisma.unit.findMany({
    where,
    include: { block: true, contacts: { orderBy: { createdAt: "asc" } }, members: { where: { isActive: true }, select: { userId: true } } },
    orderBy: [{ sortOrder: "asc" }, { number: "asc" }],
  });
  // natural sort by number ("2" < "10")
  units.sort((a, b) => a.sortOrder - b.sortOrder || a.number.localeCompare(b.number, "fa", { numeric: true }));
  return units;
}

export async function getUnit(ctx: BuildingContext, unitId: string) {
  assertUnitAccess(ctx, unitId);
  const unit = await prisma.unit.findFirst({
    where: { id: unitId, buildingId: ctx.building.id },
    include: {
      block: true,
      contacts: { orderBy: { createdAt: "asc" } },
      occupancies: { orderBy: { entryDate: "desc" } },
      vehicles: { orderBy: { createdAt: "asc" } },
      openingBalance: { where: { status: "ACTIVE" } },
    },
  });
  if (!unit) throw new AppError("NOT_FOUND");
  return unit;
}

async function assertBlock(ctx: BuildingContext, blockId?: string | null) {
  if (!blockId) return;
  const b = await prisma.block.findFirst({ where: { id: blockId, buildingId: ctx.building.id } });
  if (!b) throw new AppError("VALIDATION", "بلوک انتخاب‌شده معتبر نیست.");
}

/** Units purchased on the website (pricing is per unit). */
export async function assertUnitCapacity(ctx: BuildingContext, adding = 1) {
  const sub = await prisma.subscription.findUnique({ where: { workspaceId: ctx.building.workspaceId }, select: { unitLimit: true } });
  if (!sub?.unitLimit) return;
  const count = await prisma.unit.count({ where: { buildingId: ctx.building.id, isArchived: false } });
  if (count + adding > sub.unitLimit) {
    throw new AppError("VALIDATION", `اشتراک شما برای ${sub.unitLimit.toLocaleString("fa-IR")} واحد است و ظرفیت آن تکمیل شده. برای افزودن واحد، اشتراک را در وب‌سایت ارتقا دهید.`);
  }
}

export async function createUnit(ctx: BuildingContext, input: z.infer<typeof unitSchema>, ip?: string) {
  await assertBlock(ctx, input.blockId);
  await assertUnitCapacity(ctx);
  return prisma.$transaction(async (tx) => {
    const unit = await tx.unit.create({
      data: {
        buildingId: ctx.building.id,
        number: input.number,
        title: input.title,
        blockId: input.blockId ?? null,
        floor: input.floor ?? null,
        area: input.area,
        residentsCount: input.residentsCount,
        parkingInfo: input.parkingInfo,
        businessName: input.businessName ?? null,
        activity: input.activity ?? null,
        fixedCharge: input.fixedCharge,
        description: input.description,
        contacts: { create: input.contacts.map(({ id: _id, ...c }) => (void _id, c)) },
      },
      include: { contacts: true },
    });
    await audit(tx, ctx, { action: "unit.create", entityType: "unit", entityId: unit.id, after: unit }, ip);
    return unit;
  });
}

export async function updateUnit(ctx: BuildingContext, unitId: string, input: z.infer<typeof unitSchema>, ip?: string) {
  await assertBlock(ctx, input.blockId);
  return prisma.$transaction(async (tx) => {
    const before = await tx.unit.findFirst({ where: { id: unitId, buildingId: ctx.building.id }, include: { contacts: true } });
    if (!before) throw new AppError("NOT_FOUND");
    // Contacts: update existing by id, create new, delete removed.
    const keepIds = input.contacts.map((c) => c.id).filter((x): x is string => !!x);
    await tx.unitContact.deleteMany({ where: { unitId, id: { notIn: keepIds } } });
    for (const c of input.contacts) {
      const data = { name: c.name, mobile: c.mobile, relation: c.relation, smsEnabled: c.smsEnabled };
      if (c.id && before.contacts.some((x) => x.id === c.id)) await tx.unitContact.update({ where: { id: c.id }, data });
      else await tx.unitContact.create({ data: { ...data, unitId } });
    }
    const after = await tx.unit.update({
      where: { id: unitId },
      data: {
        number: input.number,
        title: input.title,
        blockId: input.blockId ?? null,
        floor: input.floor ?? null,
        area: input.area,
        residentsCount: input.residentsCount,
        parkingInfo: input.parkingInfo,
        ...(input.businessName !== undefined ? { businessName: input.businessName } : {}),
        ...(input.activity !== undefined ? { activity: input.activity } : {}),
        fixedCharge: input.fixedCharge,
        description: input.description,
      },
      include: { contacts: true },
    });
    await audit(tx, ctx, { action: "unit.update", entityType: "unit", entityId: unitId, before, after }, ip);
    return after;
  });
}

/** Delete if the unit has no financial history; otherwise archive. */
export async function removeUnit(ctx: BuildingContext, unitId: string, ip?: string) {
  return prisma.$transaction(async (tx) => {
    const unit = await tx.unit.findFirst({ where: { id: unitId, buildingId: ctx.building.id } });
    if (!unit) throw new AppError("NOT_FOUND");
    const hasLedger = await tx.ledgerEntry.count({ where: { unitId } });
    const hasPayments = await tx.payment.count({ where: { unitId } });
    if (hasLedger > 0 || hasPayments > 0) {
      await tx.unit.update({ where: { id: unitId }, data: { isArchived: true } });
      await audit(tx, ctx, { action: "unit.archive", entityType: "unit", entityId: unitId, before: unit }, ip);
      return { archived: true };
    }
    await tx.chargeItem.deleteMany({ where: { unitId, amount: 0n } });
    await tx.unit.delete({ where: { id: unitId } });
    await audit(tx, ctx, { action: "unit.delete", entityType: "unit", entityId: unitId, before: unit }, ip);
    return { archived: false };
  });
}

// ── Resident turnover ──
export async function addOccupancy(ctx: BuildingContext, unitId: string, input: z.infer<typeof occupancySchema>, ip?: string) {
  await getUnit(ctx, unitId);
  return prisma.$transaction(async (tx) => {
    let reminderId: string | null = null;
    if (input.addReminder && input.exitDate) {
      const unit = await tx.unit.findUniqueOrThrow({ where: { id: unitId } });
      const r = await tx.reminder.create({
        data: {
          buildingId: ctx.building.id,
          title: `تخلیه واحد ${unit.number}`,
          date: isoToDate(input.exitDate),
          description: input.description,
          createdById: ctx.user.id,
        },
      });
      reminderId = r.id;
    }
    const occ = await tx.unitOccupancy.create({
      data: {
        unitId,
        entryDate: isoToDate(input.entryDate),
        exitDate: input.exitDate ? isoToDate(input.exitDate) : null,
        description: input.description,
        reminderId,
      },
    });
    await audit(tx, ctx, { action: "occupancy.create", entityType: "unit", entityId: unitId, after: occ }, ip);
    return occ;
  });
}

export async function updateOccupancy(ctx: BuildingContext, unitId: string, id: string, input: z.infer<typeof occupancySchema>, ip?: string) {
  await getUnit(ctx, unitId);
  return prisma.$transaction(async (tx) => {
    const before = await tx.unitOccupancy.findFirst({ where: { id, unitId } });
    if (!before) throw new AppError("NOT_FOUND");
    const after = await tx.unitOccupancy.update({
      where: { id },
      data: { entryDate: isoToDate(input.entryDate), exitDate: input.exitDate ? isoToDate(input.exitDate) : null, description: input.description },
    });
    if (before.reminderId && input.exitDate) {
      await tx.reminder.updateMany({ where: { id: before.reminderId, buildingId: ctx.building.id }, data: { date: isoToDate(input.exitDate) } });
    }
    await audit(tx, ctx, { action: "occupancy.update", entityType: "unit", entityId: unitId, before, after }, ip);
    return after;
  });
}

export async function deleteOccupancy(ctx: BuildingContext, unitId: string, id: string, ip?: string) {
  await getUnit(ctx, unitId);
  await prisma.$transaction(async (tx) => {
    const before = await tx.unitOccupancy.findFirst({ where: { id, unitId } });
    if (!before) throw new AppError("NOT_FOUND");
    await tx.unitOccupancy.delete({ where: { id } });
    await audit(tx, ctx, { action: "occupancy.delete", entityType: "unit", entityId: unitId, before }, ip);
  });
}

// ── Vehicles ──
export async function addVehicle(ctx: BuildingContext, unitId: string, input: z.infer<typeof vehicleSchema>, ip?: string) {
  await getUnit(ctx, unitId);
  return prisma.$transaction(async (tx) => {
    const v = await tx.vehicle.create({ data: { unitId, ...input } });
    await audit(tx, ctx, { action: "vehicle.create", entityType: "unit", entityId: unitId, after: v }, ip);
    return v;
  });
}

export async function deleteVehicle(ctx: BuildingContext, unitId: string, id: string, ip?: string) {
  await getUnit(ctx, unitId);
  await prisma.$transaction(async (tx) => {
    const before = await tx.vehicle.findFirst({ where: { id, unitId } });
    if (!before) throw new AppError("NOT_FOUND");
    await tx.vehicle.delete({ where: { id } });
    await audit(tx, ctx, { action: "vehicle.delete", entityType: "unit", entityId: unitId, before }, ip);
  });
}

// ── Opening balance (مقادیر اولیه) ──
export async function setUnitOpeningBalance(ctx: BuildingContext, unitId: string, input: z.infer<typeof openingBalanceSchema>, ip?: string) {
  const unit = await getUnit(ctx, unitId);
  const startIso = dateToIso(ctx.building.startDate);
  assertNotLocked(ctx.building, startIso);
  return prisma.$transaction(async (tx) => {
    const existing = await tx.openingBalance.findFirst({ where: { buildingId: ctx.building.id, unitId, status: "ACTIVE" } });
    if (existing) {
      await reverseSource(tx, ctx.building.id, ctx.user.id, "OPENING", existing.id);
      await tx.openingBalance.update({ where: { id: existing.id }, data: { status: "VOIDED" } });
    }
    const ob = await tx.openingBalance.create({
      data: {
        buildingId: ctx.building.id,
        unitId,
        direction: input.direction,
        amount: input.amount,
        payer: input.payer,
        version: (existing?.version ?? 0) + 1,
        createdById: ctx.user.id,
      },
    });
    if (input.amount > 0n) {
      await postEntries(tx, ctx.building.id, ctx.user.id, [
        {
          account: "UNIT",
          unitId,
          payer: input.payer,
          amount: input.direction === "DEBIT" ? input.amount : -input.amount,
          date: startIso,
          sourceType: "OPENING",
          sourceId: ob.id,
          description: `مانده از قبل واحد ${unit.number}`,
        },
      ]);
    }
    await audit(tx, ctx, { action: "opening.set", entityType: "unit", entityId: unitId, before: existing, after: ob }, ip);
    return ob;
  });
}

export const zUnitIdList = z.array(zId).min(1, "حداقل یک واحد انتخاب کنید").max(1000);
export const zPositiveAmount = zAmount;

export async function unitsWithBalances(ctx: BuildingContext) {
  const units = await listUnits(ctx);
  const balances = await unitBalances(prisma, ctx.building.id, { unitIds: units.map((u) => u.id) });
  return units.map((u) => ({ ...u, balance: balances.get(u.id) ?? 0n }));
}
