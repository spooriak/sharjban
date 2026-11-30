import { prisma } from "@/server/db";
import { AppError } from "@/server/errors";
import { assertUnitAccess, type BuildingContext } from "@/server/context";
import { allocateFifo } from "@/server/finance/allocation";
import { isoToDate, dateToIso } from "@/lib/jalali";
import { activeEntries, unitBalances } from "./ledger.service";
import { listUnits } from "./unit.service";
import { unitDebitsAndCredits } from "./charge.service";

/** Units with current balances + totals (left pane of screen 06). */
export async function statementSummary(ctx: BuildingContext, q?: string) {
  const units = await listUnits(ctx, { q });
  const balances = await unitBalances(prisma, ctx.building.id, { unitIds: units.map((u) => u.id) });
  const rows = units.map((u) => ({
    id: u.id,
    number: u.number,
    title: u.title,
    contactName: u.contacts[0]?.name ?? null,
    balance: balances.get(u.id) ?? 0n,
  }));
  const totalDebt = rows.reduce((s, r) => s + (r.balance > 0n ? r.balance : 0n), 0n);
  const totalPrepaid = rows.reduce((s, r) => s + (r.balance < 0n ? -r.balance : 0n), 0n);
  return { rows, totalDebt, totalPrepaid };
}

/** Unit ledger with carried balance and running balance (گردش مالی). */
export async function unitLedger(ctx: BuildingContext, unitId: string, from?: string, to?: string, payer?: "RESIDENT" | "OWNER") {
  assertUnitAccess(ctx, unitId);
  const unit = await prisma.unit.findFirst({ where: { id: unitId, buildingId: ctx.building.id }, include: { contacts: true } });
  if (!unit) throw new AppError("NOT_FOUND");
  const carried = from
    ? (
        await prisma.ledgerEntry.aggregate({
          where: { buildingId: ctx.building.id, account: "UNIT", unitId, date: { lt: isoToDate(from) }, ...(payer ? { payer } : {}) },
          _sum: { amount: true },
        })
      )._sum.amount ?? 0n
    : 0n;
  const entries = (await activeEntries(prisma, ctx.building.id, { account: "UNIT", unitId, from, to })).filter((e) => !payer || e.payer === payer);
  let running = carried;
  const rows = entries.map((e) => {
    running += e.amount;
    return {
      id: e.id,
      date: dateToIso(e.date),
      description: e.description,
      sourceType: e.sourceType,
      sourceId: e.sourceId,
      payer: e.payer,
      amount: e.amount,
      running,
    };
  });
  const totalBalance = (await unitBalances(prisma, ctx.building.id, { unitIds: [unitId] })).get(unitId) ?? 0n;
  return { unit, carried, rows, closing: running, totalBalance };
}

/** Debt settlement view (تسویه بدهی): each debit with paid / remaining. */
export async function unitSettlement(ctx: BuildingContext, unitId: string) {
  assertUnitAccess(ctx, unitId);
  const unit = await prisma.unit.findFirst({ where: { id: unitId, buildingId: ctx.building.id } });
  if (!unit) throw new AppError("NOT_FOUND");
  const { debits, credits } = await unitDebitsAndCredits(prisma, ctx.building.id, unitId);
  const result = allocateFifo(debits, credits);
  const meta = new Map(debits.map((d) => [d.id, d]));
  return {
    unit,
    items: result.debits.map((d) => ({
      id: d.id,
      date: d.date,
      amount: d.amount,
      paid: d.paid,
      remaining: d.remaining,
      settledOn: d.settledOn,
      description: meta.get(d.id)?.description ?? "",
      isChargeItem: meta.get(d.id)?.sourceType === "CHARGE",
    })),
    unappliedCredit: result.unappliedCredit,
  };
}

/** Open charge items for a unit (used by payment form "target charge"). */
export async function openChargeItems(ctx: BuildingContext, unitId: string) {
  const s = await unitSettlement(ctx, unitId);
  return s.items.filter((i) => i.isChargeItem && i.remaining > 0n);
}
