// Funds, transfers, payouts to units, unit adjustments, categories and blocks.
import { z } from "zod";
import { prisma, type Tx } from "@/server/db";
import { AppError } from "@/server/errors";
import { audit } from "@/server/audit";
import type { BuildingContext } from "@/server/context";
import { zAmount, zAmountOrZero, zId, zIsoDate, zRequiredText, zText, zInt } from "@/lib/validation";
import { isoToDate, dateToIso } from "@/lib/jalali";
import { assertNotLocked, fundBalances, postEntries, reverseSource, activeEntries } from "./ledger.service";

export const fundSchema = z.object({
  name: zRequiredText(80, "نام صندوق"),
  type: z.enum(["CASH", "BANK"]),
  bankName: zText(80, "نام بانک"),
  accountNumber: zText(40, "شماره حساب"),
  isDefault: z.boolean().default(false),
  openingBalance: zAmountOrZero.default(0n),
});

export const transferSchema = z
  .object({ fromFundId: zId, toFundId: zId, amount: zAmount, date: zIsoDate, description: zText(200, "توضیحات") })
  .refine((v) => v.fromFundId !== v.toFundId, { message: "صندوق مبدأ و مقصد نباید یکسان باشند", path: ["toFundId"] });

export const payoutSchema = z.object({
  unitId: zId, fundId: zId, amount: zAmount, date: zIsoDate,
  payer: z.enum(["RESIDENT", "OWNER"]).default("RESIDENT"), description: zText(200, "توضیحات"),
});

export const adjustmentSchema = z.object({
  unitId: zId, direction: z.enum(["DEBIT", "CREDIT"]), amount: zAmount, date: zIsoDate,
  payer: z.enum(["RESIDENT", "OWNER"]).default("RESIDENT"), reason: zRequiredText(200, "شرح"),
});

export const categorySchema = z.object({ kind: z.enum(["EXPENSE", "INCOME"]), name: zRequiredText(80, "عنوان") });
export const blockSchema = z.object({ number: zInt(1, 999), title: zText(80, "عنوان بلوک") });

// ── Funds ──
export async function listFunds(ctx: BuildingContext, includeArchived = false) {
  const funds = await prisma.fund.findMany({
    where: { buildingId: ctx.building.id, ...(includeArchived ? {} : { isArchived: false }) },
    include: { openings: { where: { status: "ACTIVE" } } },
    orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
  });
  const balances = await fundBalances(prisma, ctx.building.id);
  return funds.map((f) => ({ ...f, balance: balances.get(f.id) ?? 0n, openingBalance: f.openings[0]?.amount ?? 0n }));
}

async function setFundOpening(tx: Tx, ctx: BuildingContext, fundId: string, fundName: string, amount: bigint) {
  const existing = await tx.openingBalance.findFirst({ where: { buildingId: ctx.building.id, fundId, status: "ACTIVE" } });
  if (existing && existing.amount === amount) return;
  if (existing || amount > 0n) assertNotLocked(ctx.building, ctx.building.startDate);
  if (existing) {
    await reverseSource(tx, ctx.building.id, ctx.user.id, "OPENING", existing.id);
    await tx.openingBalance.update({ where: { id: existing.id }, data: { status: "VOIDED" } });
  }
  if (amount > 0n) {
    const ob = await tx.openingBalance.create({
      data: { buildingId: ctx.building.id, fundId, direction: "DEBIT", amount, createdById: ctx.user.id, version: (existing?.version ?? 0) + 1 },
    });
    await postEntries(tx, ctx.building.id, ctx.user.id, [
      { account: "FUND", fundId, amount, date: dateToIso(ctx.building.startDate), sourceType: "OPENING", sourceId: ob.id, description: `موجودی اولیه ${fundName}` },
    ]);
  }
}

export async function saveFund(ctx: BuildingContext, id: string | null, input: z.infer<typeof fundSchema>, ip?: string) {
  return prisma.$transaction(async (tx) => {
    const { openingBalance, ...data } = input;
    if (data.isDefault) await tx.fund.updateMany({ where: { buildingId: ctx.building.id }, data: { isDefault: false } });
    let fund;
    if (id) {
      const before = await tx.fund.findFirst({ where: { id, buildingId: ctx.building.id } });
      if (!before) throw new AppError("NOT_FOUND");
      fund = await tx.fund.update({ where: { id }, data });
      await audit(tx, ctx, { action: "fund.update", entityType: "fund", entityId: id, before, after: fund }, ip);
    } else {
      fund = await tx.fund.create({ data: { ...data, buildingId: ctx.building.id } });
      await audit(tx, ctx, { action: "fund.create", entityType: "fund", entityId: fund.id, after: fund }, ip);
    }
    await setFundOpening(tx, ctx, fund.id, fund.name, openingBalance);
    return fund;
  });
}

export async function archiveFund(ctx: BuildingContext, id: string, ip?: string) {
  return prisma.$transaction(async (tx) => {
    const before = await tx.fund.findFirst({ where: { id, buildingId: ctx.building.id } });
    if (!before) throw new AppError("NOT_FOUND");
    const bal = (await fundBalances(tx, ctx.building.id)).get(id) ?? 0n;
    if (bal !== 0n) throw new AppError("CONFLICT", "موجودی صندوق صفر نیست؛ ابتدا موجودی را به صندوق دیگری منتقل کنید.");
    const after = await tx.fund.update({ where: { id }, data: { isArchived: true, isDefault: false } });
    await audit(tx, ctx, { action: "fund.archive", entityType: "fund", entityId: id, before, after }, ip);
    return after;
  });
}

export async function fundTransactions(ctx: BuildingContext, fundId: string, from?: string, to?: string) {
  const fund = await prisma.fund.findFirst({ where: { id: fundId, buildingId: ctx.building.id } });
  if (!fund) throw new AppError("NOT_FOUND");
  const opening = from
    ? (await prisma.ledgerEntry.aggregate({ where: { buildingId: ctx.building.id, account: "FUND", fundId, date: { lt: isoToDate(from) } }, _sum: { amount: true } }))._sum.amount ?? 0n
    : 0n;
  const entries = await activeEntries(prisma, ctx.building.id, { account: "FUND", fundId, from, to });
  let running = opening;
  return { fund, opening, rows: entries.map((e) => ((running += e.amount), { ...e, running })) };
}

// ── Transfers ──
export async function createTransfer(ctx: BuildingContext, input: z.infer<typeof transferSchema>, ip?: string) {
  assertNotLocked(ctx.building, input.date);
  return prisma.$transaction(async (tx) => {
    const funds = await tx.fund.findMany({ where: { buildingId: ctx.building.id, id: { in: [input.fromFundId, input.toFundId] }, isArchived: false } });
    if (funds.length !== 2) throw new AppError("VALIDATION", "صندوق‌های انتخاب‌شده معتبر نیستند.");
    const from = funds.find((f) => f.id === input.fromFundId)!;
    const to = funds.find((f) => f.id === input.toFundId)!;
    const t = await tx.fundTransfer.create({ data: { buildingId: ctx.building.id, ...input, date: isoToDate(input.date), createdById: ctx.user.id } });
    await postEntries(tx, ctx.building.id, ctx.user.id, [
      { account: "FUND", fundId: from.id, amount: -input.amount, date: input.date, sourceType: "TRANSFER", sourceId: t.id, description: `انتقال به ${to.name}` },
      { account: "FUND", fundId: to.id, amount: input.amount, date: input.date, sourceType: "TRANSFER", sourceId: t.id, description: `انتقال از ${from.name}` },
    ]);
    await audit(tx, ctx, { action: "transfer.create", entityType: "transfer", entityId: t.id, after: t }, ip);
    return t;
  });
}

export async function listTransfers(ctx: BuildingContext) {
  return prisma.fundTransfer.findMany({
    where: { buildingId: ctx.building.id, status: "ACTIVE" },
    include: { fromFund: true, toFund: true },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    take: 500,
  });
}

// ── Generic void for simple documents ──
type SimpleDoc = "TRANSFER" | "PAYOUT" | "ADJUSTMENT";
export async function voidSimpleDoc(ctx: BuildingContext, kind: SimpleDoc, id: string, reason: string | null, ip?: string) {
  return prisma.$transaction(async (tx) => {
    const delegate =
      kind === "TRANSFER" ? tx.fundTransfer : kind === "PAYOUT" ? tx.unitPayout : tx.unitAdjustment;
    const before = await (delegate as typeof tx.fundTransfer).findFirst({ where: { id, buildingId: ctx.building.id } });
    if (!before) throw new AppError("NOT_FOUND");
    if (before.status !== "ACTIVE") throw new AppError("CONFLICT", "این سند قبلاً باطل شده است.");
    assertNotLocked(ctx.building, before.date);
    await reverseSource(tx, ctx.building.id, ctx.user.id, kind, id);
    const after = await (delegate as typeof tx.fundTransfer).update({ where: { id }, data: { status: "VOIDED", voidedAt: new Date(), voidReason: reason } });
    await audit(tx, ctx, { action: `${kind.toLowerCase()}.void`, entityType: kind.toLowerCase(), entityId: id, before, after }, ip);
    return after;
  });
}

// ── Payout to unit ──
export async function createPayout(ctx: BuildingContext, input: z.infer<typeof payoutSchema>, ip?: string) {
  assertNotLocked(ctx.building, input.date);
  return prisma.$transaction(async (tx) => {
    const unit = await tx.unit.findFirst({ where: { id: input.unitId, buildingId: ctx.building.id } });
    const fund = await tx.fund.findFirst({ where: { id: input.fundId, buildingId: ctx.building.id, isArchived: false } });
    if (!unit || !fund) throw new AppError("VALIDATION", "واحد یا صندوق انتخاب‌شده معتبر نیست.");
    const p = await tx.unitPayout.create({ data: { buildingId: ctx.building.id, ...input, date: isoToDate(input.date), createdById: ctx.user.id } });
    const label = `پرداخت به واحد ${unit.number}${input.description ? ` - ${input.description}` : ""}`;
    await postEntries(tx, ctx.building.id, ctx.user.id, [
      { account: "UNIT", unitId: unit.id, payer: input.payer, amount: input.amount, date: input.date, sourceType: "PAYOUT", sourceId: p.id, description: label },
      { account: "FUND", fundId: fund.id, amount: -input.amount, date: input.date, sourceType: "PAYOUT", sourceId: p.id, description: label },
    ]);
    await audit(tx, ctx, { action: "payout.create", entityType: "payout", entityId: p.id, after: p }, ip);
    return p;
  });
}

// ── Adjustments (discounts / corrections) ──
export async function createAdjustment(ctx: BuildingContext, input: z.infer<typeof adjustmentSchema>, ip?: string) {
  assertNotLocked(ctx.building, input.date);
  return prisma.$transaction(async (tx) => {
    const unit = await tx.unit.findFirst({ where: { id: input.unitId, buildingId: ctx.building.id } });
    if (!unit) throw new AppError("VALIDATION", "واحد انتخاب‌شده معتبر نیست.");
    const a = await tx.unitAdjustment.create({ data: { buildingId: ctx.building.id, ...input, date: isoToDate(input.date), createdById: ctx.user.id } });
    await postEntries(tx, ctx.building.id, ctx.user.id, [
      {
        account: "UNIT", unitId: unit.id, payer: input.payer,
        amount: input.direction === "DEBIT" ? input.amount : -input.amount,
        date: input.date, sourceType: "ADJUSTMENT", sourceId: a.id,
        description: `${input.direction === "DEBIT" ? "اصلاحیه بدهکار" : "تخفیف / اصلاحیه بستانکار"}: ${input.reason}`,
      },
    ]);
    await audit(tx, ctx, { action: "adjustment.create", entityType: "adjustment", entityId: a.id, after: a }, ip);
    return a;
  });
}

// ── Categories ──
export async function listCategories(ctx: BuildingContext, kind?: "EXPENSE" | "INCOME", includeArchived = false) {
  return prisma.category.findMany({
    where: { buildingId: ctx.building.id, ...(kind ? { kind } : {}), ...(includeArchived ? {} : { isArchived: false }) },
    orderBy: [{ kind: "asc" }, { createdAt: "asc" }],
  });
}

export async function saveCategory(ctx: BuildingContext, id: string | null, input: z.infer<typeof categorySchema>, ip?: string) {
  return prisma.$transaction(async (tx) => {
    if (id) {
      const before = await tx.category.findFirst({ where: { id, buildingId: ctx.building.id } });
      if (!before) throw new AppError("NOT_FOUND");
      if (before.kind !== input.kind) throw new AppError("VALIDATION", "نوع دسته قابل تغییر نیست.");
      const after = await tx.category.update({ where: { id }, data: { name: input.name } });
      await audit(tx, ctx, { action: "category.update", entityType: "category", entityId: id, before, after }, ip);
      return after;
    }
    const c = await tx.category.create({ data: { buildingId: ctx.building.id, ...input } });
    await audit(tx, ctx, { action: "category.create", entityType: "category", entityId: c.id, after: c }, ip);
    return c;
  });
}

export async function removeCategory(ctx: BuildingContext, id: string, ip?: string) {
  return prisma.$transaction(async (tx) => {
    const c = await tx.category.findFirst({ where: { id, buildingId: ctx.building.id } });
    if (!c) throw new AppError("NOT_FOUND");
    if (c.systemKey) throw new AppError("CONFLICT", "دسته‌های سیستمی قابل حذف نیستند.");
    const used = (await tx.expense.count({ where: { categoryId: id } })) + (await tx.income.count({ where: { categoryId: id } })) + (await tx.chargeBatch.count({ where: { categoryId: id } })) + (await tx.chargeRule.count({ where: { categoryId: id } }));
    if (used > 0) {
      await tx.category.update({ where: { id }, data: { isArchived: true } });
    } else {
      await tx.category.delete({ where: { id } });
    }
    await audit(tx, ctx, { action: used ? "category.archive" : "category.delete", entityType: "category", entityId: id, before: c }, ip);
    return { archived: used > 0 };
  });
}

// ── Blocks ──
export async function listBlocks(ctx: BuildingContext) {
  return prisma.block.findMany({ where: { buildingId: ctx.building.id }, include: { _count: { select: { units: true } } }, orderBy: { number: "asc" } });
}

export async function saveBlock(ctx: BuildingContext, id: string | null, input: z.infer<typeof blockSchema>, ip?: string) {
  return prisma.$transaction(async (tx) => {
    if (id) {
      const before = await tx.block.findFirst({ where: { id, buildingId: ctx.building.id } });
      if (!before) throw new AppError("NOT_FOUND");
      const after = await tx.block.update({ where: { id }, data: input });
      await audit(tx, ctx, { action: "block.update", entityType: "block", entityId: id, before, after }, ip);
      return after;
    }
    const b = await tx.block.create({ data: { buildingId: ctx.building.id, ...input } });
    await audit(tx, ctx, { action: "block.create", entityType: "block", entityId: b.id, after: b }, ip);
    return b;
  });
}

export async function removeBlock(ctx: BuildingContext, id: string, ip?: string) {
  return prisma.$transaction(async (tx) => {
    const b = await tx.block.findFirst({ where: { id, buildingId: ctx.building.id }, include: { _count: { select: { units: true } } } });
    if (!b) throw new AppError("NOT_FOUND");
    if (b._count.units > 0) throw new AppError("CONFLICT", "این بلوک دارای واحد است و قابل حذف نیست.");
    await tx.block.delete({ where: { id } });
    await audit(tx, ctx, { action: "block.delete", entityType: "block", entityId: id, before: b }, ip);
  });
}

export async function listPayoutsAndAdjustments(ctx: BuildingContext) {
  const [payouts, adjustments] = await Promise.all([
    prisma.unitPayout.findMany({ where: { buildingId: ctx.building.id, status: "ACTIVE" }, include: { unit: true, fund: true }, orderBy: { date: "desc" }, take: 500 }),
    prisma.unitAdjustment.findMany({ where: { buildingId: ctx.building.id, status: "ACTIVE" }, include: { unit: true }, orderBy: { date: "desc" }, take: 500 }),
  ]);
  return { payouts, adjustments };
}
