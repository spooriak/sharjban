import { z } from "zod";
import { prisma, type Tx } from "@/server/db";
import { AppError } from "@/server/errors";
import { audit } from "@/server/audit";
import { notifyUnitMembers } from "@/server/notify";
import type { BuildingContext } from "@/server/context";
import { calculateShares, type DivisionMethod } from "@/server/finance/charge-calculator";
import { allocateFifo } from "@/server/finance/allocation";
import { computePenalties } from "@/server/finance/penalties";
import { zAmountOrZero, zId, zIsoDate, zText } from "@/lib/validation";
import { formatMoney } from "@/lib/money";
import { isoToDate, dateToIso, jalaliToIso, monthLength, parsePeriodKey, periodKey, isoToJalali, addJalaliMonths, JALALI_MONTHS } from "@/lib/jalali";
import { toPersianDigits } from "@/lib/digits";
import { assertNotLocked, postEntries, reverseSource, activeEntries } from "./ledger.service";

const METHODS = ["EQUAL", "EQUAL_OCCUPIED", "BY_AREA", "BY_PERSONS", "AREA_AND_PERSONS", "UNIT_DEFAULT", "FIXED_PER_UNIT", "MANUAL"] as const;

export const chargePreviewSchema = z.object({
  unitIds: z.array(zId).min(1, "حداقل یک واحد انتخاب کنید").max(2000),
  method: z.enum(METHODS),
  amount: zAmountOrZero.default(0n),
  manual: z.record(z.string(), zAmountOrZero).optional(),
});

export const chargeSchema = chargePreviewSchema.extend({
  categoryId: zId,
  payer: z.enum(["RESIDENT", "OWNER"]).default("RESIDENT"),
  date: zIsoDate,
  description: zText(100, "توضیحات"),
  sourceExpenseId: zId.optional().nullable(),
});

export const chargeRuleSchema = z.object({
  name: z.string().trim().min(1, "عنوان الزامی است").max(100),
  categoryId: zId,
  method: z.enum(METHODS).refine((m) => m !== "MANUAL", "روش دستی برای شارژ دوره‌ای مجاز نیست"),
  amount: zAmountOrZero,
  payer: z.enum(["RESIDENT", "OWNER"]).default("RESIDENT"),
  unitIds: z.array(zId).max(2000).default([]),
  dayOfMonth: z.coerce.number().int().min(1).max(29),
  startPeriod: z.string().regex(/^\d{4}-\d{2}$/, "دوره نامعتبر است"),
  endPeriod: z.string().regex(/^\d{4}-\d{2}$/, "دوره نامعتبر است").nullable().optional(),
  isActive: z.boolean().default(true),
});

export const voidSchema = z.object({ reason: zText(200, "دلیل") });

async function loadUnitsForCalc(db: Tx | typeof prisma, buildingId: string, unitIds: string[]) {
  const units = await db.unit.findMany({ where: { buildingId, id: { in: unitIds }, isArchived: false } });
  if (units.length !== new Set(unitIds).size) throw new AppError("VALIDATION", "برخی واحدهای انتخاب‌شده معتبر نیستند.");
  const order = new Map(unitIds.map((id, i) => [id, i]));
  units.sort((a, b) => order.get(a.id)! - order.get(b.id)!);
  return units;
}

export async function previewCharge(ctx: BuildingContext, input: z.infer<typeof chargePreviewSchema>, db: Tx | typeof prisma = prisma) {
  const units = await loadUnitsForCalc(db, ctx.building.id, input.unitIds);
  const result = calculateShares({
    method: input.method as DivisionMethod,
    amount: input.amount,
    roundingStep: ctx.building.roundingStep,
    areaWeightPercent: ctx.building.areaWeightPercent,
    manual: input.manual,
    units: units.map((u) => ({ id: u.id, area: u.area.toString(), residentsCount: u.residentsCount, fixedCharge: u.fixedCharge })),
  });
  return {
    total: result.total,
    shares: result.shares.map((s) => {
      const u = units.find((x) => x.id === s.unitId)!;
      return { unitId: u.id, number: u.number, title: u.title, area: u.area.toString(), residentsCount: u.residentsCount, amount: s.amount };
    }),
  };
}

async function assertCategory(db: Tx | typeof prisma, buildingId: string, categoryId: string) {
  const c = await db.category.findFirst({ where: { id: categoryId, buildingId, kind: "EXPENSE" } });
  if (!c) throw new AppError("VALIDATION", "نوع بدهی معتبر نیست.");
  return c;
}

async function postBatchEntries(tx: Tx, ctx: { buildingId: string; userId: string }, batch: { id: string; date: Date; payer: "RESIDENT" | "OWNER" }, label: string, items: { id: string; unitId: string; amount: bigint }[]) {
  await postEntries(
    tx,
    ctx.buildingId,
    ctx.userId,
    items.map((it) => ({
      account: "UNIT" as const,
      unitId: it.unitId,
      payer: batch.payer,
      amount: it.amount,
      date: dateToIso(batch.date),
      sourceType: "CHARGE" as const,
      sourceId: batch.id,
      chargeItemId: it.id,
      description: label,
    })),
  );
}

/** Core creation used by manual charges, recurring generation and penalties. */
async function createBatchTx(
  tx: Tx,
  ctx: BuildingContext,
  input: z.infer<typeof chargeSchema>,
  extra: { ruleId?: string; periodKey?: string; isPenalty?: boolean } = {},
  ip?: string,
) {
  const category = await assertCategory(tx, ctx.building.id, input.categoryId);
  const preview = await previewCharge(ctx, input, tx);
  if (preview.total <= 0n) throw new AppError("VALIDATION", "جمع مبالغ بدهی باید بیشتر از صفر باشد.");
  if (input.sourceExpenseId) {
    const exp = await tx.expense.findFirst({ where: { id: input.sourceExpenseId, buildingId: ctx.building.id, status: "ACTIVE" } });
    if (!exp) throw new AppError("VALIDATION", "هزینه مبدأ معتبر نیست.");
  }
  const batch = await tx.chargeBatch.create({
    data: {
      buildingId: ctx.building.id,
      categoryId: category.id,
      method: input.method,
      payer: input.payer,
      date: isoToDate(input.date),
      inputAmount: input.amount,
      totalAmount: preview.total,
      description: input.description,
      sourceExpenseId: input.sourceExpenseId ?? null,
      ruleId: extra.ruleId ?? null,
      periodKey: extra.periodKey ?? null,
      isPenalty: extra.isPenalty ?? false,
      createdById: ctx.user.id,
    },
  });
  const nonZero = preview.shares.filter((s) => s.amount > 0n);
  await tx.chargeItem.createMany({
    data: nonZero.map((s) => ({ buildingId: ctx.building.id, batchId: batch.id, unitId: s.unitId, amount: s.amount })),
  });
  const items = await tx.chargeItem.findMany({ where: { batchId: batch.id } });
  await postBatchEntries(tx, { buildingId: ctx.building.id, userId: ctx.user.id }, batch, input.description ? `${category.name} - ${input.description}` : category.name, items);
  await audit(tx, ctx, { action: "charge.create", entityType: "charge", entityId: batch.id, after: { ...batch, items } }, ip);
  for (const it of items) {
    await notifyUnitMembers(tx, [it.unitId], {
      buildingId: ctx.building.id,
      type: "charge.created",
      title: "بدهی جدید",
      body: `بدهی جدیدی به مبلغ ${formatMoney(it.amount, ctx.building.currencyUnit)} برای شما ثبت شد (${category.name}). ساختمان: ${ctx.building.name}`,
      link: `/b/${ctx.building.id}/statement?unit=${it.unitId}`,
    }, ctx.user.id);
  }
  return batch;
}

export async function createCharge(ctx: BuildingContext, input: z.infer<typeof chargeSchema>, ip?: string) {
  assertNotLocked(ctx.building, input.date);
  return prisma.$transaction((tx) => createBatchTx(tx, ctx, input, {}, ip));
}

export async function updateCharge(ctx: BuildingContext, batchId: string, input: z.infer<typeof chargeSchema>, ip?: string) {
  return prisma.$transaction(async (tx) => {
    const before = await tx.chargeBatch.findFirst({ where: { id: batchId, buildingId: ctx.building.id }, include: { items: true } });
    if (!before) throw new AppError("NOT_FOUND");
    if (before.status !== "ACTIVE") throw new AppError("CONFLICT", "این بدهی باطل شده است و قابل ویرایش نیست.");
    assertNotLocked(ctx.building, before.date, input.date);
    const category = await assertCategory(tx, ctx.building.id, input.categoryId);
    const preview = await previewCharge(ctx, input, tx);
    if (preview.total <= 0n) throw new AppError("VALIDATION", "جمع مبالغ بدهی باید بیشتر از صفر باشد.");

    await reverseSource(tx, ctx.building.id, ctx.user.id, "CHARGE", batchId);
    await tx.chargeItem.updateMany({ where: { batchId }, data: { status: "VOIDED" } });
    const batch = await tx.chargeBatch.update({
      where: { id: batchId },
      data: {
        categoryId: category.id,
        method: input.method,
        payer: input.payer,
        date: isoToDate(input.date),
        inputAmount: input.amount,
        totalAmount: preview.total,
        description: input.description,
        version: { increment: 1 },
      },
    });
    // Reuse item rows per unit where possible so targeted payments stay linked.
    const nonZero = preview.shares.filter((s) => s.amount > 0n);
    const items = [];
    for (const s of nonZero) {
      const existing = before.items.find((i) => i.unitId === s.unitId);
      if (existing) items.push(await tx.chargeItem.update({ where: { id: existing.id }, data: { amount: s.amount, status: "ACTIVE" } }));
      else items.push(await tx.chargeItem.create({ data: { buildingId: ctx.building.id, batchId, unitId: s.unitId, amount: s.amount } }));
    }
    await postBatchEntries(tx, { buildingId: ctx.building.id, userId: ctx.user.id }, batch, input.description ? `${category.name} - ${input.description}` : category.name, items);
    await audit(tx, ctx, { action: "charge.update", entityType: "charge", entityId: batchId, before, after: { ...batch, items } }, ip);
    return batch;
  });
}

export async function voidCharge(ctx: BuildingContext, batchId: string, reason: string | null, ip?: string) {
  return prisma.$transaction(async (tx) => {
    const before = await tx.chargeBatch.findFirst({ where: { id: batchId, buildingId: ctx.building.id }, include: { items: true } });
    if (!before) throw new AppError("NOT_FOUND");
    if (before.status !== "ACTIVE") throw new AppError("CONFLICT", "این بدهی قبلاً باطل شده است.");
    assertNotLocked(ctx.building, before.date);
    await reverseSource(tx, ctx.building.id, ctx.user.id, "CHARGE", batchId);
    await tx.chargeItem.updateMany({ where: { batchId }, data: { status: "VOIDED" } });
    const after = await tx.chargeBatch.update({
      where: { id: batchId },
      data: { status: "VOIDED", voidedAt: new Date(), voidedById: ctx.user.id, voidReason: reason, sourceExpenseId: null },
    });
    await audit(tx, ctx, { action: "charge.void", entityType: "charge", entityId: batchId, before, after }, ip);
    return after;
  });
}

export interface ChargeFilters {
  from?: string;
  to?: string;
  categoryId?: string;
  unitId?: string;
  payer?: "RESIDENT" | "OWNER";
  q?: string;
  includeVoided?: boolean;
}

export async function listCharges(ctx: BuildingContext, f: ChargeFilters) {
  const unitScope = ctx.isStaff ? f.unitId : undefined;
  const ownUnits = ctx.isStaff ? undefined : ctx.unitIds;
  const batches = await prisma.chargeBatch.findMany({
    where: {
      buildingId: ctx.building.id,
      ...(f.includeVoided ? {} : { status: "ACTIVE" }),
      ...(f.categoryId ? { categoryId: f.categoryId } : {}),
      ...(f.payer ? { payer: f.payer } : {}),
      ...(unitScope ? { items: { some: { unitId: unitScope, status: "ACTIVE" } } } : {}),
      ...(ownUnits ? { items: { some: { unitId: { in: ownUnits }, status: "ACTIVE" } } } : {}),
      date: { ...(f.from ? { gte: isoToDate(f.from) } : {}), ...(f.to ? { lte: isoToDate(f.to) } : {}) },
      ...(f.q ? { OR: [{ description: { contains: f.q, mode: "insensitive" } }, { category: { name: { contains: f.q, mode: "insensitive" } } }] } : {}),
    },
    include: {
      category: true,
      items: { where: { status: "ACTIVE", ...(ownUnits ? { unitId: { in: ownUnits } } : {}) }, include: { unit: { select: { id: true, number: true, title: true } } } },
    },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    take: 1000,
  });
  return batches.map((b) => ({
    ...b,
    // residents see only their share
    totalAmount: ownUnits ? b.items.reduce((s, i) => s + i.amount, 0n) : b.totalAmount,
  }));
}

export async function getCharge(ctx: BuildingContext, batchId: string) {
  const b = await prisma.chargeBatch.findFirst({
    where: { id: batchId, buildingId: ctx.building.id },
    include: { category: true, items: { where: { status: "ACTIVE" }, include: { unit: true } }, sourceExpense: true },
  });
  if (!b) throw new AppError("NOT_FOUND");
  return b;
}

// ── Recurring charges ──

export async function generateDueCharges(ctx: BuildingContext, untilIso: string, ip?: string) {
  const rules = await prisma.chargeRule.findMany({ where: { buildingId: ctx.building.id, isActive: true }, include: { category: true } });
  const created: { ruleId: string; periodKey: string; batchId: string }[] = [];
  const skipped: { ruleId: string; periodKey: string; reason: string }[] = [];
  const until = isoToJalali(untilIso);
  for (const rule of rules) {
    let { jy, jm } = parsePeriodKey(rule.startPeriod);
    let guard = 0;
    while (guard++ < 240) {
      const key = periodKey(jy, jm);
      if (rule.endPeriod && key > rule.endPeriod) break;
      const day = Math.min(rule.dayOfMonth, monthLength(jy, jm));
      const dateIso = jalaliToIso(jy, jm, day);
      if (dateIso > untilIso || (jy > until.jy || (jy === until.jy && jm > until.jm))) break;
      const exists = await prisma.chargeBatch.findFirst({ where: { ruleId: rule.id, periodKey: key } });
      if (!exists) {
        try {
          assertNotLocked(ctx.building, dateIso);
          const unitIds = rule.unitIds.length
            ? rule.unitIds
            : (await prisma.unit.findMany({ where: { buildingId: ctx.building.id, isArchived: false }, select: { id: true } })).map((u) => u.id);
          const batch = await prisma.$transaction((tx) =>
            createBatchTx(
              tx,
              ctx,
              {
                unitIds,
                method: rule.method,
                amount: rule.amount,
                categoryId: rule.categoryId,
                payer: rule.payer,
                date: dateIso,
                description: `${rule.name} - ${JALALI_MONTHS[jm - 1]} ${toPersianDigits(jy)}`,
                sourceExpenseId: null,
              },
              { ruleId: rule.id, periodKey: key },
              ip,
            ),
          );
          created.push({ ruleId: rule.id, periodKey: key, batchId: batch.id });
        } catch (e) {
          const err = e as { code?: string; message?: string };
          // P2002 => generated concurrently by another run: idempotent skip
          skipped.push({ ruleId: rule.id, periodKey: key, reason: err.code === "P2002" ? "duplicate" : (err.message ?? "error") });
        }
      }
      ({ jy, jm } = addJalaliMonths(jy, jm, 1));
    }
  }
  return { created, skipped };
}

// ── Late penalties ──

export async function unitDebitsAndCredits(db: Tx | typeof prisma, buildingId: string, unitId: string, untilIso?: string) {
  const entries = await activeEntries(db, buildingId, { account: "UNIT", unitId, to: untilIso });
  const penaltyBatches = new Set(
    (await db.chargeBatch.findMany({ where: { buildingId, isPenalty: true }, select: { id: true } })).map((b) => b.id),
  );
  const targets = new Map(
    (
      await db.payment.findMany({
        where: { buildingId, unitId, status: "APPROVED", targetChargeItemId: { not: null } },
        select: { id: true, targetChargeItemId: true },
      })
    ).map((p) => [p.id, p.targetChargeItemId]),
  );
  const debits = entries
    .filter((e) => e.amount > 0n)
    .map((e) => ({
      id: e.chargeItemId ?? e.id,
      entryId: e.id,
      date: dateToIso(e.date),
      amount: e.amount,
      isPenalty: e.sourceType === "CHARGE" && penaltyBatches.has(e.sourceId),
      description: e.description,
      sourceType: e.sourceType,
    }));
  const credits = entries
    .filter((e) => e.amount < 0n)
    .map((e) => ({ id: e.id, date: dateToIso(e.date), amount: -e.amount, targetDebitId: e.sourceType === "PAYMENT" ? targets.get(e.sourceId) ?? null : null }));
  return { debits, credits };
}

export async function previewPenalties(ctx: BuildingContext, asOfIso: string) {
  if (!ctx.building.penaltyEnabled) throw new AppError("VALIDATION", "محاسبه جریمه در تنظیمات ساختمان غیرفعال است.");
  const units = await prisma.unit.findMany({ where: { buildingId: ctx.building.id, isArchived: false } });
  const lastRun = ctx.building.lastPenaltyAsOf ? dateToIso(ctx.building.lastPenaltyAsOf) : null;
  if (lastRun && asOfIso <= lastRun) throw new AppError("VALIDATION", "تاریخ محاسبه باید بعد از آخرین محاسبه جریمه باشد.");
  const rows = [];
  for (const u of units) {
    const { debits, credits } = await unitDebitsAndCredits(prisma, ctx.building.id, u.id, asOfIso);
    const alloc = allocateFifo(debits, credits);
    const p = computePenalties(alloc.debits, { asOf: asOfIso, graceDays: ctx.building.penaltyGraceDays, rateBps: ctx.building.penaltyRateBps, lastRunAsOf: lastRun });
    if (p.total > 0n) rows.push({ unitId: u.id, number: u.number, title: u.title, amount: p.total, lines: p.lines });
  }
  return { asOf: asOfIso, lastRunAsOf: lastRun, rows, total: rows.reduce((s, r) => s + r.amount, 0n) };
}

export async function postPenalties(ctx: BuildingContext, asOfIso: string, ip?: string) {
  assertNotLocked(ctx.building, asOfIso);
  const preview = await previewPenalties(ctx, asOfIso);
  return prisma.$transaction(async (tx) => {
    const fresh = await tx.building.findUniqueOrThrow({ where: { id: ctx.building.id } });
    const freshLast = fresh.lastPenaltyAsOf ? dateToIso(fresh.lastPenaltyAsOf) : null;
    if (freshLast !== preview.lastRunAsOf) throw new AppError("CONFLICT", "محاسبه جریمه هم‌زمان انجام شده است. دوباره تلاش کنید.");
    let batchId: string | null = null;
    if (preview.rows.length > 0) {
      const cat = await tx.category.findFirst({ where: { buildingId: ctx.building.id, systemKey: "LATE_PENALTY" } });
      if (!cat) throw new AppError("CONFLICT", "دسته جریمه دیرکرد یافت نشد.");
      const batch = await createBatchTx(
        tx,
        ctx,
        {
          unitIds: preview.rows.map((r) => r.unitId),
          method: "MANUAL",
          amount: 0n,
          manual: Object.fromEntries(preview.rows.map((r) => [r.unitId, r.amount])),
          categoryId: cat.id,
          payer: "RESIDENT",
          date: asOfIso,
          description: `جریمه دیرکرد تا ${toPersianDigits(asOfIso.replaceAll("-", "/"))}`.slice(0, 100),
          sourceExpenseId: null,
        },
        { isPenalty: true },
        ip,
      );
      batchId = batch.id;
    }
    await tx.building.update({ where: { id: ctx.building.id }, data: { lastPenaltyAsOf: isoToDate(asOfIso) } });
    return { batchId, total: preview.total, units: preview.rows.length };
  });
}

// ── Rules CRUD ──
export async function listRules(ctx: BuildingContext) {
  return prisma.chargeRule.findMany({ where: { buildingId: ctx.building.id }, include: { category: true, batches: { select: { periodKey: true }, orderBy: { date: "desc" }, take: 1 } }, orderBy: { createdAt: "asc" } });
}

export async function saveRule(ctx: BuildingContext, id: string | null, input: z.infer<typeof chargeRuleSchema>, ip?: string) {
  await assertCategory(prisma, ctx.building.id, input.categoryId);
  if (input.endPeriod && input.endPeriod < input.startPeriod) throw new AppError("VALIDATION", "دوره پایان باید بعد از دوره شروع باشد.");
  if (input.unitIds.length) await loadUnitsForCalc(prisma, ctx.building.id, input.unitIds);
  if (input.method !== "UNIT_DEFAULT" && input.amount <= 0n) throw new AppError("VALIDATION", "مبلغ باید بیشتر از صفر باشد.");
  return prisma.$transaction(async (tx) => {
    const data = { ...input, endPeriod: input.endPeriod ?? null };
    if (id) {
      const before = await tx.chargeRule.findFirst({ where: { id, buildingId: ctx.building.id } });
      if (!before) throw new AppError("NOT_FOUND");
      const after = await tx.chargeRule.update({ where: { id }, data });
      await audit(tx, ctx, { action: "chargeRule.update", entityType: "chargeRule", entityId: id, before, after }, ip);
      return after;
    }
    const rule = await tx.chargeRule.create({ data: { ...data, buildingId: ctx.building.id } });
    await audit(tx, ctx, { action: "chargeRule.create", entityType: "chargeRule", entityId: rule.id, after: rule }, ip);
    return rule;
  });
}

export async function deleteRule(ctx: BuildingContext, id: string, ip?: string) {
  await prisma.$transaction(async (tx) => {
    const before = await tx.chargeRule.findFirst({ where: { id, buildingId: ctx.building.id } });
    if (!before) throw new AppError("NOT_FOUND");
    await tx.chargeRule.delete({ where: { id } });
    await audit(tx, ctx, { action: "chargeRule.delete", entityType: "chargeRule", entityId: id, before }, ip);
  });
}

export function currentPeriodKey(iso: string) {
  const { jy, jm } = isoToJalali(iso);
  return periodKey(jy, jm);
}
