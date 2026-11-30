import { z } from "zod";
import { prisma, type Tx } from "@/server/db";
import { AppError } from "@/server/errors";
import { audit } from "@/server/audit";
import type { BuildingContext } from "@/server/context";
import { zAmount, zId, zIsoDate, zText } from "@/lib/validation";
import { isoToDate, dateToIso } from "@/lib/jalali";
import { assertNotLocked, postEntries, reverseSource } from "./ledger.service";

export const expenseSchema = z.object({
  categoryId: zId,
  fundId: zId,
  amount: zAmount,
  date: zIsoDate,
  description: zText(100, "توضیحات"),
});
export const incomeSchema = expenseSchema;

type Kind = "EXPENSE" | "INCOME";

async function assertRefs(db: Tx | typeof prisma, buildingId: string, kind: Kind, categoryId: string, fundId: string) {
  const [cat, fund] = await Promise.all([
    db.category.findFirst({ where: { id: categoryId, buildingId, kind } }),
    db.fund.findFirst({ where: { id: fundId, buildingId, isArchived: false } }),
  ]);
  if (!cat) throw new AppError("VALIDATION", kind === "EXPENSE" ? "نوع هزینه معتبر نیست." : "نوع درآمد معتبر نیست.");
  if (!fund) throw new AppError("VALIDATION", "صندوق انتخاب‌شده معتبر نیست.");
  return { cat, fund };
}

function label(kind: Kind, catName: string, description: string | null) {
  return `${kind === "EXPENSE" ? "هزینه" : "درآمد"}: ${catName}${description ? ` - ${description}` : ""}`;
}

async function post(tx: Tx, ctx: BuildingContext, kind: Kind, doc: { id: string; fundId: string; amount: bigint; date: Date; description: string | null }, catName: string) {
  await postEntries(tx, ctx.building.id, ctx.user.id, [
    {
      account: "FUND",
      fundId: doc.fundId,
      amount: kind === "EXPENSE" ? -doc.amount : doc.amount,
      date: dateToIso(doc.date),
      sourceType: kind,
      sourceId: doc.id,
      description: label(kind, catName, doc.description),
    },
  ]);
}

// Prisma delegates differ in types; keep two thin wrappers for clarity.
export async function createExpense(ctx: BuildingContext, input: z.infer<typeof expenseSchema>, ip?: string) {
  assertNotLocked(ctx.building, input.date);
  return prisma.$transaction(async (tx) => {
    const { cat } = await assertRefs(tx, ctx.building.id, "EXPENSE", input.categoryId, input.fundId);
    const doc = await tx.expense.create({ data: { buildingId: ctx.building.id, ...input, date: isoToDate(input.date), createdById: ctx.user.id } });
    await post(tx, ctx, "EXPENSE", doc, cat.name);
    await audit(tx, ctx, { action: "expense.create", entityType: "expense", entityId: doc.id, after: doc }, ip);
    return doc;
  });
}

export async function updateExpense(ctx: BuildingContext, id: string, input: z.infer<typeof expenseSchema>, ip?: string) {
  return prisma.$transaction(async (tx) => {
    const before = await tx.expense.findFirst({ where: { id, buildingId: ctx.building.id } });
    if (!before) throw new AppError("NOT_FOUND");
    if (before.status !== "ACTIVE") throw new AppError("CONFLICT", "این هزینه باطل شده است.");
    assertNotLocked(ctx.building, before.date, input.date);
    const { cat } = await assertRefs(tx, ctx.building.id, "EXPENSE", input.categoryId, input.fundId);
    await reverseSource(tx, ctx.building.id, ctx.user.id, "EXPENSE", id);
    const doc = await tx.expense.update({ where: { id }, data: { ...input, date: isoToDate(input.date), version: { increment: 1 } } });
    await post(tx, ctx, "EXPENSE", doc, cat.name);
    await audit(tx, ctx, { action: "expense.update", entityType: "expense", entityId: id, before, after: doc }, ip);
    return doc;
  });
}

export async function voidExpense(ctx: BuildingContext, id: string, reason: string | null, ip?: string) {
  return prisma.$transaction(async (tx) => {
    const before = await tx.expense.findFirst({ where: { id, buildingId: ctx.building.id }, include: { chargeBatch: true } });
    if (!before) throw new AppError("NOT_FOUND");
    if (before.status !== "ACTIVE") throw new AppError("CONFLICT", "این هزینه قبلاً باطل شده است.");
    if (before.chargeBatch && before.chargeBatch.status === "ACTIVE") {
      throw new AppError("CONFLICT", "این هزینه در بدهی واحدها ثبت شده است؛ ابتدا بدهی مربوطه را باطل کنید.");
    }
    assertNotLocked(ctx.building, before.date);
    await reverseSource(tx, ctx.building.id, ctx.user.id, "EXPENSE", id);
    const doc = await tx.expense.update({ where: { id }, data: { status: "VOIDED", voidedAt: new Date(), voidReason: reason } });
    await audit(tx, ctx, { action: "expense.void", entityType: "expense", entityId: id, before, after: doc }, ip);
    return doc;
  });
}

export interface DocFilters {
  from?: string;
  to?: string;
  categoryId?: string;
  fundId?: string;
  q?: string;
  includeVoided?: boolean;
}

export async function listExpenses(ctx: BuildingContext, f: DocFilters) {
  return prisma.expense.findMany({
    where: {
      buildingId: ctx.building.id,
      ...(f.includeVoided ? {} : { status: "ACTIVE" }),
      ...(f.categoryId ? { categoryId: f.categoryId } : {}),
      ...(f.fundId ? { fundId: f.fundId } : {}),
      date: { ...(f.from ? { gte: isoToDate(f.from) } : {}), ...(f.to ? { lte: isoToDate(f.to) } : {}) },
      ...(f.q ? { OR: [{ description: { contains: f.q, mode: "insensitive" } }, { category: { name: { contains: f.q, mode: "insensitive" } } }] } : {}),
    },
    include: { category: true, fund: true, chargeBatch: { select: { id: true, status: true } } },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    take: 2000,
  });
}

export async function getExpense(ctx: BuildingContext, id: string) {
  const e = await prisma.expense.findFirst({ where: { id, buildingId: ctx.building.id }, include: { category: true, fund: true, chargeBatch: true } });
  if (!e) throw new AppError("NOT_FOUND");
  return e;
}

// ── Incomes ──
export async function createIncome(ctx: BuildingContext, input: z.infer<typeof incomeSchema>, ip?: string) {
  assertNotLocked(ctx.building, input.date);
  return prisma.$transaction(async (tx) => {
    const { cat } = await assertRefs(tx, ctx.building.id, "INCOME", input.categoryId, input.fundId);
    const doc = await tx.income.create({ data: { buildingId: ctx.building.id, ...input, date: isoToDate(input.date), createdById: ctx.user.id } });
    await post(tx, ctx, "INCOME", doc, cat.name);
    await audit(tx, ctx, { action: "income.create", entityType: "income", entityId: doc.id, after: doc }, ip);
    return doc;
  });
}

export async function updateIncome(ctx: BuildingContext, id: string, input: z.infer<typeof incomeSchema>, ip?: string) {
  return prisma.$transaction(async (tx) => {
    const before = await tx.income.findFirst({ where: { id, buildingId: ctx.building.id } });
    if (!before) throw new AppError("NOT_FOUND");
    if (before.status !== "ACTIVE") throw new AppError("CONFLICT", "این درآمد باطل شده است.");
    assertNotLocked(ctx.building, before.date, input.date);
    const { cat } = await assertRefs(tx, ctx.building.id, "INCOME", input.categoryId, input.fundId);
    await reverseSource(tx, ctx.building.id, ctx.user.id, "INCOME", id);
    const doc = await tx.income.update({ where: { id }, data: { ...input, date: isoToDate(input.date), version: { increment: 1 } } });
    await post(tx, ctx, "INCOME", doc, cat.name);
    await audit(tx, ctx, { action: "income.update", entityType: "income", entityId: id, before, after: doc }, ip);
    return doc;
  });
}

export async function voidIncome(ctx: BuildingContext, id: string, reason: string | null, ip?: string) {
  return prisma.$transaction(async (tx) => {
    const before = await tx.income.findFirst({ where: { id, buildingId: ctx.building.id } });
    if (!before) throw new AppError("NOT_FOUND");
    if (before.status !== "ACTIVE") throw new AppError("CONFLICT", "این درآمد قبلاً باطل شده است.");
    assertNotLocked(ctx.building, before.date);
    await reverseSource(tx, ctx.building.id, ctx.user.id, "INCOME", id);
    const doc = await tx.income.update({ where: { id }, data: { status: "VOIDED", voidedAt: new Date(), voidReason: reason } });
    await audit(tx, ctx, { action: "income.void", entityType: "income", entityId: id, before, after: doc }, ip);
    return doc;
  });
}

export async function listIncomes(ctx: BuildingContext, f: DocFilters) {
  return prisma.income.findMany({
    where: {
      buildingId: ctx.building.id,
      ...(f.includeVoided ? {} : { status: "ACTIVE" }),
      ...(f.categoryId ? { categoryId: f.categoryId } : {}),
      ...(f.fundId ? { fundId: f.fundId } : {}),
      date: { ...(f.from ? { gte: isoToDate(f.from) } : {}), ...(f.to ? { lte: isoToDate(f.to) } : {}) },
      ...(f.q ? { OR: [{ description: { contains: f.q, mode: "insensitive" } }, { category: { name: { contains: f.q, mode: "insensitive" } } }] } : {}),
    },
    include: { category: true, fund: true },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    take: 2000,
  });
}
