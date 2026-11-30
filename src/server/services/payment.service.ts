import { z } from "zod";
import { prisma, type Tx } from "@/server/db";
import { AppError } from "@/server/errors";
import { audit } from "@/server/audit";
import { notifyRoles, notifyUnitMembers } from "@/server/notify";
import { assertUnitAccess, type BuildingContext } from "@/server/context";
import { zAmount, zId, zIsoDate, zText } from "@/lib/validation";
import { formatMoney } from "@/lib/money";
import { isoToDate, dateToIso } from "@/lib/jalali";
import { assertNotLocked, nextCounter, postEntries, reverseSource } from "./ledger.service";

const METHODS = ["CASH", "CARD", "TRANSFER", "CHEQUE", "ONLINE", "OTHER"] as const;

export const paymentSchema = z.object({
  unitId: zId,
  fundId: zId,
  amount: zAmount,
  date: zIsoDate,
  method: z.enum(METHODS).default("TRANSFER"),
  payer: z.enum(["RESIDENT", "OWNER"]).default("RESIDENT"),
  referenceCode: zText(100, "کد پیگیری"),
  description: zText(500, "توضیحات"),
  targetChargeItemId: zId.nullable().optional(),
});

export const paymentNoticeSchema = paymentSchema.omit({ fundId: true }).extend({ fundId: zId.optional().nullable() });

export const reviewSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("approve"), fundId: zId }),
  z.object({ action: z.literal("reject"), reason: zText(200, "دلیل") }),
]);

async function assertFund(db: Tx | typeof prisma, buildingId: string, fundId: string) {
  const f = await db.fund.findFirst({ where: { id: fundId, buildingId, isArchived: false } });
  if (!f) throw new AppError("VALIDATION", "صندوق انتخاب‌شده معتبر نیست.");
  return f;
}

async function assertUnit(db: Tx | typeof prisma, buildingId: string, unitId: string) {
  const u = await db.unit.findFirst({ where: { id: unitId, buildingId } });
  if (!u) throw new AppError("VALIDATION", "واحد انتخاب‌شده معتبر نیست.");
  return u;
}

async function assertTarget(db: Tx | typeof prisma, buildingId: string, unitId: string, itemId?: string | null) {
  if (!itemId) return;
  const it = await db.chargeItem.findFirst({ where: { id: itemId, buildingId, unitId, status: "ACTIVE" } });
  if (!it) throw new AppError("VALIDATION", "بدهی انتخاب‌شده برای این واحد معتبر نیست.");
}

function paymentLabel(unitNumber: string, ref?: string | null) {
  return `پرداختی واحد ${unitNumber}${ref ? ` (کد پیگیری ${ref})` : ""}`;
}

async function postPayment(tx: Tx, ctx: BuildingContext, p: { id: string; unitId: string; fundId: string; amount: bigint; date: Date; payer: "RESIDENT" | "OWNER"; referenceCode: string | null }, unitNumber: string) {
  const date = dateToIso(p.date);
  const label = paymentLabel(unitNumber, p.referenceCode);
  await postEntries(tx, ctx.building.id, ctx.user.id, [
    { account: "UNIT", unitId: p.unitId, payer: p.payer, amount: -p.amount, date, sourceType: "PAYMENT", sourceId: p.id, description: label },
    { account: "FUND", fundId: p.fundId, amount: p.amount, date, sourceType: "PAYMENT", sourceId: p.id, description: label },
  ]);
}

/** Staff registers a received payment (approved immediately). */
export async function createPayment(ctx: BuildingContext, input: z.infer<typeof paymentSchema>, ip?: string, txIn?: Tx) {
  assertNotLocked(ctx.building, input.date);
  const run = async (tx: Tx) => {
    const unit = await assertUnit(tx, ctx.building.id, input.unitId);
    await assertFund(tx, ctx.building.id, input.fundId);
    await assertTarget(tx, ctx.building.id, input.unitId, input.targetChargeItemId);
    const receiptNumber = await nextCounter(tx, ctx.building.id, "receipt");
    const p = await tx.payment.create({
      data: {
        buildingId: ctx.building.id,
        unitId: input.unitId,
        fundId: input.fundId,
        amount: input.amount,
        date: isoToDate(input.date),
        method: input.method,
        payer: input.payer,
        referenceCode: input.referenceCode,
        description: input.description,
        targetChargeItemId: input.targetChargeItemId ?? null,
        status: "APPROVED",
        receiptNumber,
        submittedById: ctx.user.id,
        reviewedById: ctx.user.id,
        reviewedAt: new Date(),
      },
    });
    await postPayment(tx, ctx, { ...p, fundId: input.fundId }, unit.number);
    await audit(tx, ctx, { action: "payment.create", entityType: "payment", entityId: p.id, after: p }, ip);
    await notifyUnitMembers(tx, [unit.id], {
      buildingId: ctx.building.id,
      type: "payment.recorded",
      title: "ثبت پرداختی",
      body: `پرداخت ${formatMoney(p.amount, ctx.building.currencyUnit)} برای واحد ${unit.number} ثبت شد.`,
      link: `/b/${ctx.building.id}/receipts`,
    }, ctx.user.id);
    return p;
  };
  return txIn ? run(txIn) : prisma.$transaction(run);
}

/** Resident submits a payment notice (اعلام واریزی); no ledger effect until approved. */
export async function submitNotice(ctx: BuildingContext, input: z.infer<typeof paymentNoticeSchema>, ip?: string) {
  assertUnitAccess(ctx, input.unitId);
  return prisma.$transaction(async (tx) => {
    const unit = await assertUnit(tx, ctx.building.id, input.unitId);
    await assertTarget(tx, ctx.building.id, input.unitId, input.targetChargeItemId);
    const p = await tx.payment.create({
      data: {
        buildingId: ctx.building.id,
        unitId: input.unitId,
        amount: input.amount,
        date: isoToDate(input.date),
        method: input.method,
        payer: input.payer,
        referenceCode: input.referenceCode,
        description: input.description,
        targetChargeItemId: input.targetChargeItemId ?? null,
        status: "PENDING",
        submittedById: ctx.user.id,
      },
    });
    await audit(tx, ctx, { action: "payment.notice", entityType: "payment", entityId: p.id, after: p }, ip);
    await notifyRoles(tx, ["ADMIN", "ACCOUNTANT"], {
      buildingId: ctx.building.id,
      type: "payment.notice",
      title: "اعلام واریزی جدید",
      body: `واحد ${unit.number} واریز ${formatMoney(p.amount, ctx.building.currencyUnit)} را اعلام کرد.`,
      link: `/b/${ctx.building.id}/receipts?status=PENDING`,
    }, ctx.user.id);
    return p;
  });
}

export async function reviewPayment(ctx: BuildingContext, id: string, input: z.infer<typeof reviewSchema>, ip?: string) {
  return prisma.$transaction(async (tx) => {
    const before = await tx.payment.findFirst({ where: { id, buildingId: ctx.building.id }, include: { unit: true } });
    if (!before) throw new AppError("NOT_FOUND");
    if (before.status !== "PENDING") throw new AppError("CONFLICT", "این واریزی قبلاً بررسی شده است.");
    // Guard against concurrent review: conditional update on status.
    if (input.action === "approve") {
      assertNotLocked(ctx.building, before.date);
      await assertFund(tx, ctx.building.id, input.fundId);
      const receiptNumber = await nextCounter(tx, ctx.building.id, "receipt");
      const res = await tx.payment.updateMany({
        where: { id, status: "PENDING" },
        data: { status: "APPROVED", fundId: input.fundId, reviewedById: ctx.user.id, reviewedAt: new Date(), receiptNumber },
      });
      if (res.count !== 1) throw new AppError("CONFLICT", "این واریزی قبلاً بررسی شده است.");
      const p = await tx.payment.findUniqueOrThrow({ where: { id } });
      await postPayment(tx, ctx, { ...p, fundId: input.fundId }, before.unit.number);
      await audit(tx, ctx, { action: "payment.approve", entityType: "payment", entityId: id, before, after: p }, ip);
      await notifyUnitMembers(tx, [before.unitId], {
        buildingId: ctx.building.id, type: "payment.approved", title: "تایید واریزی",
        body: `واریزی ${formatMoney(p.amount, ctx.building.currencyUnit)} واحد ${before.unit.number} تایید شد.`, link: `/b/${ctx.building.id}/receipts`,
      });
      return p;
    }
    const res = await tx.payment.updateMany({
      where: { id, status: "PENDING" },
      data: { status: "REJECTED", rejectReason: input.reason, reviewedById: ctx.user.id, reviewedAt: new Date() },
    });
    if (res.count !== 1) throw new AppError("CONFLICT", "این واریزی قبلاً بررسی شده است.");
    const p = await tx.payment.findUniqueOrThrow({ where: { id } });
    await audit(tx, ctx, { action: "payment.reject", entityType: "payment", entityId: id, before, after: p }, ip);
    await notifyUnitMembers(tx, [before.unitId], {
      buildingId: ctx.building.id, type: "payment.rejected", title: "عدم تایید واریزی",
      body: `واریزی ${formatMoney(p.amount, ctx.building.currencyUnit)} واحد ${before.unit.number} تایید نشد.${input.reason ? ` دلیل: ${input.reason}` : ""}`,
      link: `/b/${ctx.building.id}/receipts`,
    });
    return p;
  });
}

export async function updatePayment(ctx: BuildingContext, id: string, input: z.infer<typeof paymentSchema>, ip?: string) {
  return prisma.$transaction(async (tx) => {
    const before = await tx.payment.findFirst({ where: { id, buildingId: ctx.building.id } });
    if (!before) throw new AppError("NOT_FOUND");
    if (before.status !== "APPROVED") throw new AppError("CONFLICT", "فقط دریافتی‌های تایید شده قابل ویرایش هستند.");
    assertNotLocked(ctx.building, before.date, input.date);
    const unit = await assertUnit(tx, ctx.building.id, input.unitId);
    await assertFund(tx, ctx.building.id, input.fundId);
    await assertTarget(tx, ctx.building.id, input.unitId, input.targetChargeItemId);
    await reverseSource(tx, ctx.building.id, ctx.user.id, "PAYMENT", id);
    const p = await tx.payment.update({
      where: { id },
      data: {
        unitId: input.unitId, fundId: input.fundId, amount: input.amount, date: isoToDate(input.date), method: input.method,
        payer: input.payer, referenceCode: input.referenceCode, description: input.description,
        targetChargeItemId: input.targetChargeItemId ?? null, version: { increment: 1 },
      },
    });
    await postPayment(tx, ctx, { ...p, fundId: input.fundId }, unit.number);
    await audit(tx, ctx, { action: "payment.update", entityType: "payment", entityId: id, before, after: p }, ip);
    return p;
  });
}

export async function voidPayment(ctx: BuildingContext, id: string, reason: string | null, ip?: string) {
  return prisma.$transaction(async (tx) => {
    const before = await tx.payment.findFirst({ where: { id, buildingId: ctx.building.id } });
    if (!before) throw new AppError("NOT_FOUND");
    if (before.status === "VOIDED") throw new AppError("CONFLICT", "این دریافتی قبلاً باطل شده است.");
    if (before.status === "APPROVED") {
      assertNotLocked(ctx.building, before.date);
      await reverseSource(tx, ctx.building.id, ctx.user.id, "PAYMENT", id);
    }
    const p = await tx.payment.update({ where: { id }, data: { status: "VOIDED", voidedAt: new Date(), voidReason: reason } });
    await audit(tx, ctx, { action: "payment.void", entityType: "payment", entityId: id, before, after: p }, ip);
    return p;
  });
}

export interface PaymentFilters {
  from?: string;
  to?: string;
  unitId?: string;
  fundId?: string;
  status?: "PENDING" | "APPROVED" | "REJECTED" | "VOIDED";
  q?: string;
}

export async function listPayments(ctx: BuildingContext, f: PaymentFilters) {
  return prisma.payment.findMany({
    where: {
      buildingId: ctx.building.id,
      ...(ctx.isStaff ? (f.unitId ? { unitId: f.unitId } : {}) : { unitId: { in: f.unitId && ctx.unitIds.includes(f.unitId) ? [f.unitId] : ctx.unitIds } }),
      ...(f.fundId ? { fundId: f.fundId } : {}),
      ...(f.status ? { status: f.status } : { status: { not: "VOIDED" } }),
      date: { ...(f.from ? { gte: isoToDate(f.from) } : {}), ...(f.to ? { lte: isoToDate(f.to) } : {}) },
      ...(f.q ? { OR: [{ description: { contains: f.q, mode: "insensitive" } }, { referenceCode: { contains: f.q } }, { unit: { number: { contains: f.q } } }, { unit: { title: { contains: f.q, mode: "insensitive" } } }] } : {}),
    },
    include: { unit: { select: { id: true, number: true, title: true } }, fund: { select: { id: true, name: true } } },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    take: 2000,
  });
}

export async function getPayment(ctx: BuildingContext, id: string) {
  const p = await prisma.payment.findFirst({
    where: { id, buildingId: ctx.building.id },
    include: { unit: true, fund: true, targetChargeItem: { include: { batch: { include: { category: true } } } } },
  });
  if (!p) throw new AppError("NOT_FOUND");
  assertUnitAccess(ctx, p.unitId);
  return p;
}
