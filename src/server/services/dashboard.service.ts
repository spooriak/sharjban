import { prisma } from "@/server/db";
import type { BuildingContext } from "@/server/context";
import type { LedgerSource } from "@/generated/prisma/enums";
import { addDaysIso, diffDaysIso, isoToDate, isoToJalali, dateToIso, JALALI_MONTHS } from "@/lib/jalali";
import { fundBalances, unitBalances } from "./ledger.service";

export type RangeKey = "7d" | "30d" | "90d" | "12m";
export const RANGE_DAYS: Record<RangeKey, number> = { "7d": 7, "30d": 30, "90d": 90, "12m": 365 };

/** Inclusive list of ISO days. */
function days(from: string, to: string): string[] {
  const n = diffDaysIso(to, from);
  return Array.from({ length: Math.max(0, n) + 1 }, (_, i) => addDaysIso(from, i));
}

async function dailyFundSums(buildingId: string, from: string, to: string, sources: LedgerSource[], sign: 1 | -1 = 1) {
  const rows = await prisma.ledgerEntry.groupBy({
    by: ["date"],
    where: { buildingId, account: "FUND", sourceType: { in: sources }, date: { gte: isoToDate(from), lte: isoToDate(to) } },
    _sum: { amount: true },
  });
  const m = new Map<string, bigint>();
  for (const r of rows) m.set(dateToIso(r.date), (r._sum.amount ?? 0n) * BigInt(sign));
  return m;
}

async function dailyCharges(buildingId: string, from: string, to: string, unitIds?: string[]) {
  const rows = await prisma.ledgerEntry.groupBy({
    by: ["date"],
    where: { buildingId, account: "UNIT", sourceType: "CHARGE", ...(unitIds ? { unitId: { in: unitIds } } : {}), date: { gte: isoToDate(from), lte: isoToDate(to) } },
    _sum: { amount: true },
  });
  const m = new Map<string, bigint>();
  for (const r of rows) m.set(dateToIso(r.date), r._sum.amount ?? 0n);
  return m;
}

const sum = (m: Map<string, bigint>) => [...m.values()].reduce((a, b) => a + b, 0n);

/** Bucket a daily map into display points: daily for ≤ 90 days, Jalali months otherwise. */
function series(m: Map<string, bigint>, dayList: string[]): { labels: string[]; values: bigint[] } {
  if (dayList.length <= 92) {
    return {
      labels: dayList.map((d) => { const j = isoToJalali(d); return `${j.jd} ${JALALI_MONTHS[j.jm - 1]}`; }),
      values: dayList.map((d) => m.get(d) ?? 0n),
    };
  }
  const buckets = new Map<string, bigint>();
  for (const d of dayList) {
    const j = isoToJalali(d);
    const k = `${j.jy}-${String(j.jm).padStart(2, "0")}`;
    buckets.set(k, (buckets.get(k) ?? 0n) + (m.get(d) ?? 0n));
  }
  const keys = [...buckets.keys()];
  return { labels: keys.map((k) => JALALI_MONTHS[Number(k.slice(5)) - 1]), values: keys.map((k) => buckets.get(k)!) };
}

const sumPositive = (m: Map<string, bigint>) => [...m.values()].reduce((s, v) => s + (v > 0n ? v : 0n), 0n);

export async function dashboardData(ctx: BuildingContext, from: string, to: string) {
  const b = ctx.building.id;
  const span = diffDaysIso(to, from) + 1;
  const prevTo = addDaysIso(from, -1);
  const prevFrom = addDaysIso(prevTo, -(span - 1));
  const dayList = days(from, to);
  const prevDays = days(prevFrom, prevTo);
  const unitScope = ctx.isStaff ? undefined : ctx.unitIds;

  const [unitsNow, unitsBefore, units] = await Promise.all([
    unitBalances(prisma, b, unitScope ? { unitIds: unitScope, asOf: to } : { asOf: to }),
    unitBalances(prisma, b, unitScope ? { unitIds: unitScope, before: from } : { before: from }),
    prisma.unit.findMany({ where: { buildingId: b, ...(unitScope ? { id: { in: unitScope } } : {}) }, include: { contacts: { take: 1, orderBy: { createdAt: "asc" } } } }),
  ]);
  const receivable = sumPositive(unitsNow);
  const receivableBefore = sumPositive(unitsBefore);

  const debtors = units
    .map((u) => ({ id: u.id, number: u.number, title: u.title, contact: u.contacts[0]?.name ?? null, mobile: u.contacts[0]?.mobile ?? null, balance: unitsNow.get(u.id) ?? 0n }))
    .filter((u) => u.balance > 0n)
    .sort((a, c) => (c.balance > a.balance ? 1 : c.balance < a.balance ? -1 : 0));

  const canSeeExpenses = ctx.isStaff || ctx.building.residentsCanViewExpenses;

  // ── Staff KPIs & charts ──
  let kpis = null;
  let inflow = null;
  if (ctx.isStaff) {
    const [fundsNow, fundsBefore, inNow, inPrev, expNow, expPrev, chNow] = await Promise.all([
      fundBalances(prisma, b, { asOf: to }),
      fundBalances(prisma, b, { asOf: prevTo }),
      dailyFundSums(b, from, to, ["PAYMENT", "INCOME"]),
      dailyFundSums(b, prevFrom, prevTo, ["PAYMENT", "INCOME"]),
      dailyFundSums(b, from, to, ["EXPENSE"], -1),
      dailyFundSums(b, prevFrom, prevTo, ["EXPENSE"], -1),
      dailyCharges(b, from, to),
    ]);
    const fundNow = [...fundsNow.values()].reduce((a, c) => a + c, 0n);
    const fundBefore = [...fundsBefore.values()].reduce((a, c) => a + c, 0n);
    // Running fund balance per day
    const net = await dailyFundSums(b, from, to, ["OPENING", "PAYMENT", "INCOME", "EXPENSE", "TRANSFER", "PAYOUT"]);
    let run = fundBefore;
    const balanceSeries = dayList.map((d) => (run += net.get(d) ?? 0n));
    const inSeries = series(inNow, dayList);
    const inPrevSeries = series(inPrev, prevDays);
    kpis = {
      fund: { value: fundNow, previous: fundBefore, spark: balanceSeries },
      collected: { value: sum(inNow), previous: sum(inPrev), spark: series(inNow, dayList).values },
      expenses: { value: sum(expNow), previous: sum(expPrev), spark: series(expNow, dayList).values },
      receivable: { value: receivable, previous: receivableBefore, spark: series(chNow, dayList).values },
      charged: sum(chNow),
    };
    inflow = { labels: inSeries.labels, current: inSeries.values, previous: inPrevSeries.values, total: sum(inNow), previousTotal: sum(inPrev) };
  }

  // ── Expenses by category (with change vs previous period) ──
  let expenseByCategory: { categoryId: string; name: string; amount: bigint; previous: bigint }[] = [];
  if (canSeeExpenses) {
    const [g, gp] = await Promise.all([
      prisma.expense.groupBy({ by: ["categoryId"], where: { buildingId: b, status: "ACTIVE", date: { gte: isoToDate(from), lte: isoToDate(to) } }, _sum: { amount: true } }),
      prisma.expense.groupBy({ by: ["categoryId"], where: { buildingId: b, status: "ACTIVE", date: { gte: isoToDate(prevFrom), lte: isoToDate(prevTo) } }, _sum: { amount: true } }),
    ]);
    const cats = await prisma.category.findMany({ where: { id: { in: g.map((x) => x.categoryId) } } });
    expenseByCategory = g
      .map((x) => ({ categoryId: x.categoryId, name: cats.find((c) => c.id === x.categoryId)?.name ?? "—", amount: x._sum.amount ?? 0n, previous: gp.find((p) => p.categoryId === x.categoryId)?._sum.amount ?? 0n }))
      .sort((a, c) => (c.amount > a.amount ? 1 : -1));
  }

  // ── Recent activity (latest postings) ──
  const activity = await prisma.ledgerEntry.findMany({
    where: { buildingId: b, reversalOfId: null, ...(ctx.isStaff ? {} : { account: "UNIT", unitId: { in: ctx.unitIds } }) },
    include: { unit: { select: { number: true } }, fund: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
    take: 7,
  });

  // ── Resident view ──
  let resident = null;
  if (!ctx.isStaff) {
    const [paid, charged] = await Promise.all([
      prisma.payment.aggregate({ where: { buildingId: b, unitId: { in: ctx.unitIds }, status: "APPROVED", date: { gte: isoToDate(from), lte: isoToDate(to) } }, _sum: { amount: true } }),
      dailyCharges(b, from, to, ctx.unitIds),
    ]);
    resident = { balance: [...unitsNow.values()].reduce((a, c) => a + c, 0n), paid: paid._sum.amount ?? 0n, charged: sum(charged) };
  }

  const pendingNotices = ctx.isStaff ? await prisma.payment.count({ where: { buildingId: b, status: "PENDING" } }) : 0;
  const announcements = await prisma.announcement.findMany({ where: { buildingId: b }, orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }], take: 3 });

  return {
    range: { from, to, prevFrom, prevTo, span },
    kpis,
    inflow,
    receivable,
    debtors: debtors.slice(0, 8),
    debtorCount: debtors.length,
    expenseByCategory,
    activity: activity.map((e) => ({ id: e.id, sourceType: e.sourceType, description: e.description, amount: e.amount, account: e.account, unit: e.unit?.number ?? null, fund: e.fund?.name ?? null, createdAt: e.createdAt })),
    pendingNotices,
    announcements,
    resident,
  };
}
