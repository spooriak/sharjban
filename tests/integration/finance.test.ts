import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/server/db";
import { resetDb, makeBuilding, addMember } from "./helpers";
import { createCharge, updateCharge, voidCharge, previewCharge, generateDueCharges, postPenalties, saveRule } from "@/server/services/charge.service";
import { createPayment, submitNotice, reviewPayment, voidPayment, updatePayment } from "@/server/services/payment.service";
import { createExpense, voidExpense, updateExpense, createIncome } from "@/server/services/expense.service";
import { createTransfer, saveFund, createPayout, createAdjustment } from "@/server/services/fund.service";
import { setUnitOpeningBalance } from "@/server/services/unit.service";
import { unitBalances, fundBalances } from "@/server/services/ledger.service";
import { unitLedger, unitSettlement, statementSummary } from "@/server/services/statement.service";
import { AppError } from "@/server/errors";
import { prisma as db } from "@/server/db";

beforeEach(resetDb);

/** Recompute balances from active documents and compare with ledger sums. */
async function reconcile(buildingId: string) {
  const units = await db.unit.findMany({ where: { buildingId } });
  const ledger = await unitBalances(db, buildingId);
  for (const u of units) {
    const charges = await db.chargeItem.aggregate({ where: { unitId: u.id, status: "ACTIVE", batch: { status: "ACTIVE" } }, _sum: { amount: true } });
    const pays = await db.payment.aggregate({ where: { unitId: u.id, status: "APPROVED" }, _sum: { amount: true } });
    const payouts = await db.unitPayout.aggregate({ where: { unitId: u.id, status: "ACTIVE" }, _sum: { amount: true } });
    const adjD = await db.unitAdjustment.aggregate({ where: { unitId: u.id, status: "ACTIVE", direction: "DEBIT" }, _sum: { amount: true } });
    const adjC = await db.unitAdjustment.aggregate({ where: { unitId: u.id, status: "ACTIVE", direction: "CREDIT" }, _sum: { amount: true } });
    const ob = await db.openingBalance.findFirst({ where: { unitId: u.id, status: "ACTIVE" } });
    const obv = ob ? (ob.direction === "DEBIT" ? ob.amount : -ob.amount) : 0n;
    const expected = (charges._sum.amount ?? 0n) - (pays._sum.amount ?? 0n) + (payouts._sum.amount ?? 0n) + (adjD._sum.amount ?? 0n) - (adjC._sum.amount ?? 0n) + obv;
    expect(ledger.get(u.id) ?? 0n).toBe(expected);
  }
  const funds = await db.fund.findMany({ where: { buildingId } });
  const fl = await fundBalances(db, buildingId);
  for (const f of funds) {
    const s = async (m: "expense" | "income", id: string) => ((await (db[m] as typeof db.expense).aggregate({ where: { fundId: id, status: "ACTIVE" }, _sum: { amount: true } }))._sum.amount ?? 0n);
    const pays = (await db.payment.aggregate({ where: { fundId: f.id, status: "APPROVED" }, _sum: { amount: true } }))._sum.amount ?? 0n;
    const tin = (await db.fundTransfer.aggregate({ where: { toFundId: f.id, status: "ACTIVE" }, _sum: { amount: true } }))._sum.amount ?? 0n;
    const tout = (await db.fundTransfer.aggregate({ where: { fromFundId: f.id, status: "ACTIVE" }, _sum: { amount: true } }))._sum.amount ?? 0n;
    const payouts = (await db.unitPayout.aggregate({ where: { fundId: f.id, status: "ACTIVE" }, _sum: { amount: true } }))._sum.amount ?? 0n;
    const ob = (await db.openingBalance.findFirst({ where: { fundId: f.id, status: "ACTIVE" } }))?.amount ?? 0n;
    const expected = ob + pays + (await s("income", f.id)) - (await s("expense", f.id)) + tin - tout - payouts;
    expect(fl.get(f.id) ?? 0n).toBe(expected);
  }
}

describe("charges", () => {
  it("creates a group debt with exact shares and posts ledger entries", async () => {
    const { ctx, units, cat } = await makeBuilding(3);
    const ids = units.map((u) => u.id);
    const preview = await previewCharge(ctx, { unitIds: ids, method: "EQUAL", amount: 1_000_000n });
    expect(preview.total).toBe(1_000_000n);
    expect(preview.shares.map((s) => s.amount)).toEqual([333_334n, 333_333n, 333_333n]);
    await createCharge(ctx, { unitIds: ids, method: "EQUAL", amount: 1_000_000n, categoryId: cat("تعمیرات ساختمان").id, payer: "OWNER", date: "2026-10-01", description: "ایزوگام" });
    const bal = await unitBalances(prisma, ctx.building.id);
    expect([...bal.values()].reduce((a, b) => a + b, 0n)).toBe(1_000_000n);
    await reconcile(ctx.building.id);
  });

  it("edits by reversal and keeps history; voids without deleting", async () => {
    const { ctx, units, cat } = await makeBuilding(2);
    const b = await createCharge(ctx, { unitIds: units.map((u) => u.id), method: "UNIT_DEFAULT", amount: 0n, categoryId: cat("شارژ دوره‌ای ساختمان").id, payer: "RESIDENT", date: "2026-10-01", description: null });
    await updateCharge(ctx, b.id, { unitIds: [units[0].id], method: "FIXED_PER_UNIT", amount: 700_000n, categoryId: cat("شارژ دوره‌ای ساختمان").id, payer: "RESIDENT", date: "2026-10-02", description: "اصلاح" });
    let bal = await unitBalances(prisma, ctx.building.id);
    expect(bal.get(units[0].id)).toBe(700_000n);
    expect(bal.get(units[1].id) ?? 0n).toBe(0n);
    await reconcile(ctx.building.id);

    await voidCharge(ctx, b.id, "اشتباه");
    bal = await unitBalances(prisma, ctx.building.id);
    expect(bal.get(units[0].id) ?? 0n).toBe(0n);
    const entries = await prisma.ledgerEntry.count({ where: { sourceId: b.id } });
    expect(entries).toBe(2 + 2 + 1 + 1); // 2 original, 2 reversals, 1 new, 1 reversal
    const logs = await prisma.auditLog.findMany({ where: { entityId: b.id } });
    expect(logs.map((l) => l.action)).toEqual(["charge.create", "charge.update", "charge.void"]);
    await expect(voidCharge(ctx, b.id, null)).rejects.toThrow(AppError);
  });

  it("generates recurring charges idempotently", async () => {
    const { ctx, cat } = await makeBuilding(2);
    await saveRule(ctx, null, { name: "شارژ ماهانه", categoryId: cat("شارژ دوره‌ای ساختمان").id, method: "UNIT_DEFAULT", amount: 0n, payer: "RESIDENT", unitIds: [], dayOfMonth: 1, startPeriod: "1405-06", endPeriod: null, isActive: true });
    const r1 = await generateDueCharges(ctx, "2026-10-30"); // 1405-08-08 => Shahrivar, Mehr, Aban
    expect(r1.created).toHaveLength(3);
    const r2 = await generateDueCharges(ctx, "2026-10-30");
    expect(r2.created).toHaveLength(0);
    const bal = await unitBalances(prisma, ctx.building.id);
    expect([...bal.values()].reduce((a, b) => a + b, 0n)).toBe(6_000_000n);
  });

  it("posts late penalties once per window", async () => {
    const { ctx, units, cat } = await makeBuilding(1);
    await prisma.building.update({ where: { id: ctx.building.id }, data: { penaltyEnabled: true, penaltyGraceDays: 10, penaltyRateBps: 300 } });
    const fresh = { ...ctx, building: { ...ctx.building, penaltyEnabled: true, penaltyGraceDays: 10, penaltyRateBps: 300 } };
    await createCharge(fresh, { unitIds: [units[0].id], method: "FIXED_PER_UNIT", amount: 1_000_000n, categoryId: cat("شارژ دوره‌ای ساختمان").id, payer: "RESIDENT", date: "2026-09-01", description: null });
    const r = await postPenalties(fresh, "2026-10-11");
    expect(r.total).toBe(30_000n); // 30 days * 3%/30d
    const again = { ...fresh, building: { ...fresh.building, lastPenaltyAsOf: new Date("2026-10-11") } };
    await expect(postPenalties(again, "2026-10-11")).rejects.toThrow(AppError);
  });
});

describe("payments & settlement", () => {
  it("handles the payment notice workflow and FIFO settlement", async () => {
    const { ctx, units, fund, cat } = await makeBuilding(1);
    const u = units[0];
    const resident = await addMember(ctx.building.id, "RESIDENT", u.id);
    await createCharge(ctx, { unitIds: [u.id], method: "FIXED_PER_UNIT", amount: 1_000_000n, categoryId: cat("شارژ دوره‌ای ساختمان").id, payer: "RESIDENT", date: "2026-09-01", description: null });
    await createCharge(ctx, { unitIds: [u.id], method: "FIXED_PER_UNIT", amount: 1_000_000n, categoryId: cat("شارژ دوره‌ای ساختمان").id, payer: "RESIDENT", date: "2026-10-01", description: null });

    const notice = await submitNotice(resident.ctx, { unitId: u.id, amount: 1_500_000n, date: "2026-10-05", method: "CARD", payer: "RESIDENT", referenceCode: "382740", description: null, targetChargeItemId: null });
    expect(notice.status).toBe("PENDING");
    expect((await unitBalances(prisma, ctx.building.id)).get(u.id)).toBe(2_000_000n);
    const adminNotes = await prisma.notification.count({ where: { userId: ctx.user.id, type: "payment.notice" } });
    expect(adminNotes).toBe(1);

    const approved = await reviewPayment(ctx, notice.id, { action: "approve", fundId: fund.id });
    expect(approved.receiptNumber).toBe(1);
    await expect(reviewPayment(ctx, notice.id, { action: "reject", reason: null })).rejects.toThrow(AppError);
    expect((await unitBalances(prisma, ctx.building.id)).get(u.id)).toBe(500_000n);
    expect((await fundBalances(prisma, ctx.building.id)).get(fund.id)).toBe(1_500_000n);

    const s = await unitSettlement(ctx, u.id);
    expect(s.items.map((i) => i.remaining)).toEqual([0n, 500_000n]);
    const ledger = await unitLedger(ctx, u.id, "2026-09-15", "2026-12-30");
    expect(ledger.carried).toBe(1_000_000n);
    expect(ledger.rows.at(-1)!.running).toBe(500_000n);
    await reconcile(ctx.building.id);
  });

  it("edits and voids payments by reversal", async () => {
    const { ctx, units, fund } = await makeBuilding(1);
    const p = await createPayment(ctx, { unitId: units[0].id, fundId: fund.id, amount: 300n, date: "2026-10-01", method: "CASH", payer: "RESIDENT", referenceCode: null, description: null, targetChargeItemId: null });
    await updatePayment(ctx, p.id, { unitId: units[0].id, fundId: fund.id, amount: 500n, date: "2026-10-01", method: "CASH", payer: "RESIDENT", referenceCode: null, description: null, targetChargeItemId: null });
    expect((await unitBalances(prisma, ctx.building.id)).get(units[0].id)).toBe(-500n);
    await voidPayment(ctx, p.id, null);
    expect((await unitBalances(prisma, ctx.building.id)).get(units[0].id) ?? 0n).toBe(0n);
    await reconcile(ctx.building.id);
  });
});

describe("funds, expenses, incomes", () => {
  it("keeps fund balances reconciled across all document types", async () => {
    const { ctx, units, fund, cat } = await makeBuilding(2);
    const bank = await saveFund(ctx, null, { name: "بانک", type: "BANK", bankName: "ملت", accountNumber: null, isDefault: false, openingBalance: 5_000_000n });
    await setUnitOpeningBalance(ctx, units[0].id, { amount: 11_000_000n, direction: "CREDIT", payer: "RESIDENT" });
    const incCat = (await prisma.category.findFirstOrThrow({ where: { buildingId: ctx.building.id, kind: "INCOME" } })).id;
    await createIncome(ctx, { categoryId: incCat, fundId: fund.id, amount: 2_000_000n, date: "2026-10-01", description: null });
    const e = await createExpense(ctx, { categoryId: cat("نظافت ساختمان").id, fundId: bank.id, amount: 1_200_000n, date: "2026-10-02", description: null });
    await updateExpense(ctx, e.id, { categoryId: cat("نظافت ساختمان").id, fundId: fund.id, amount: 1_000_000n, date: "2026-10-02", description: "ویرایش" });
    await createTransfer(ctx, { fromFundId: bank.id, toFundId: fund.id, amount: 1_000_000n, date: "2026-10-03", description: null });
    await createPayout(ctx, { unitId: units[0].id, fundId: fund.id, amount: 1_000_000n, date: "2026-10-04", payer: "RESIDENT", description: "عودت" });
    await createAdjustment(ctx, { unitId: units[1].id, direction: "CREDIT", amount: 100_000n, date: "2026-10-04", payer: "RESIDENT", reason: "خوش‌حسابی" });
    const fb = await fundBalances(prisma, ctx.building.id);
    expect(fb.get(bank.id)).toBe(4_000_000n);
    expect(fb.get(fund.id)).toBe(2_000_000n - 1_000_000n + 1_000_000n - 1_000_000n);
    expect((await unitBalances(prisma, ctx.building.id)).get(units[0].id)).toBe(-10_000_000n);
    await reconcile(ctx.building.id);
    await voidExpense(ctx, e.id, null);
    await reconcile(ctx.building.id);
    const summary = await statementSummary(ctx);
    expect(summary.totalPrepaid).toBe(10_100_000n);
  });

  it("refuses to void an expense that was converted into a debt", async () => {
    const { ctx, units, fund, cat } = await makeBuilding(2);
    const e = await createExpense(ctx, { categoryId: cat("تعمیرات ساختمان").id, fundId: fund.id, amount: 1_000n, date: "2026-10-02", description: null });
    await createCharge(ctx, { unitIds: units.map((u) => u.id), method: "EQUAL", amount: 1_000n, categoryId: cat("تعمیرات ساختمان").id, payer: "OWNER", date: "2026-10-02", description: null, sourceExpenseId: e.id });
    await expect(voidExpense(ctx, e.id, null)).rejects.toThrow(/بدهی/);
  });
});

describe("integrity guards", () => {
  it("ledger rows cannot be updated or deleted (DB trigger)", async () => {
    const { ctx, units, fund } = await makeBuilding(1);
    await createPayment(ctx, { unitId: units[0].id, fundId: fund.id, amount: 300n, date: "2026-10-01", method: "CASH", payer: "RESIDENT", referenceCode: null, description: null, targetChargeItemId: null });
    const e = await prisma.ledgerEntry.findFirstOrThrow();
    await expect(prisma.ledgerEntry.update({ where: { id: e.id }, data: { amount: 1n } })).rejects.toThrow(/append-only/);
    await expect(prisma.ledgerEntry.delete({ where: { id: e.id } })).rejects.toThrow(/append-only/);
  });

  it("rejects changes inside a locked period", async () => {
    const { ctx, units, fund } = await makeBuilding(1);
    const locked = { ...ctx, building: { ...ctx.building, lockedUntil: new Date("2026-09-30") } };
    await expect(createPayment(locked, { unitId: units[0].id, fundId: fund.id, amount: 300n, date: "2026-09-15", method: "CASH", payer: "RESIDENT", referenceCode: null, description: null, targetChargeItemId: null })).rejects.toMatchObject({ code: "PERIOD_LOCKED" });
  });

  it("DB rejects non-positive amounts", async () => {
    const { ctx, fund, cat } = await makeBuilding(1);
    await expect(prisma.expense.create({ data: { buildingId: ctx.building.id, categoryId: cat("نظافت ساختمان").id, fundId: fund.id, amount: 0n, date: new Date(), createdById: ctx.user.id } })).rejects.toThrow();
  });
});
