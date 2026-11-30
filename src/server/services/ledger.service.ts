// Append-only ledger: posting, reversal, balances. All functions take a transaction client.
import type { Tx } from "@/server/db";
import { prisma } from "@/server/db";
import { AppError } from "@/server/errors";
import { isoToDate, dateToIso } from "@/lib/jalali";
import type { LedgerSource, PayerType } from "@/generated/prisma/enums";

export interface NewEntry {
  account: "UNIT" | "FUND";
  unitId?: string;
  fundId?: string;
  payer?: PayerType | null;
  amount: bigint; // signed, non-zero
  date: string; // ISO
  sourceType: LedgerSource;
  sourceId: string;
  chargeItemId?: string | null;
  description: string;
}

export function assertNotLocked(building: { lockedUntil: Date | null }, ...datesIso: (string | Date)[]) {
  if (!building.lockedUntil) return;
  const lock = dateToIso(building.lockedUntil);
  for (const d of datesIso) {
    const iso = typeof d === "string" ? d : dateToIso(d);
    if (iso <= lock) throw new AppError("PERIOD_LOCKED");
  }
}

export async function postEntries(tx: Tx, buildingId: string, userId: string, entries: NewEntry[]) {
  const rows = entries.filter((e) => e.amount !== 0n);
  if (rows.length === 0) return;
  await tx.ledgerEntry.createMany({
    data: rows.map((e) => ({
      buildingId,
      account: e.account,
      unitId: e.account === "UNIT" ? e.unitId! : null,
      fundId: e.account === "FUND" ? e.fundId! : null,
      payer: e.account === "UNIT" ? (e.payer ?? "RESIDENT") : null,
      amount: e.amount,
      date: isoToDate(e.date),
      sourceType: e.sourceType,
      sourceId: e.sourceId,
      chargeItemId: e.chargeItemId ?? null,
      description: e.description.slice(0, 300),
      createdById: userId,
    })),
  });
}

/** Reverse every active entry of a source document. Reversals keep the original value date. */
export async function reverseSource(tx: Tx, buildingId: string, userId: string, sourceType: LedgerSource, sourceId: string) {
  const active = await tx.ledgerEntry.findMany({
    where: { buildingId, sourceType, sourceId, reversalOfId: null, reversedBy: { is: null } },
  });
  for (const e of active) {
    await tx.ledgerEntry.create({
      data: {
        buildingId,
        account: e.account,
        unitId: e.unitId,
        fundId: e.fundId,
        payer: e.payer,
        amount: -e.amount,
        date: e.date,
        sourceType: e.sourceType,
        sourceId: e.sourceId,
        chargeItemId: e.chargeItemId,
        description: `برگشت: ${e.description}`.slice(0, 300),
        reversalOfId: e.id,
        createdById: userId,
      },
    });
  }
  return active.length;
}

type Db = Tx | typeof prisma;

/** Balance per unit (positive = debt). */
export async function unitBalances(db: Db, buildingId: string, opts: { asOf?: string; before?: string; unitIds?: string[] } = {}) {
  const rows = await db.ledgerEntry.groupBy({
    by: ["unitId"],
    where: {
      buildingId,
      account: "UNIT",
      ...(opts.unitIds ? { unitId: { in: opts.unitIds } } : {}),
      ...(opts.asOf ? { date: { lte: isoToDate(opts.asOf) } } : {}),
      ...(opts.before ? { date: { lt: isoToDate(opts.before) } } : {}),
    },
    _sum: { amount: true },
  });
  const map = new Map<string, bigint>();
  for (const r of rows) if (r.unitId) map.set(r.unitId, r._sum.amount ?? 0n);
  return map;
}

/** Balance per fund (positive = money available). */
export async function fundBalances(db: Db, buildingId: string, opts: { asOf?: string } = {}) {
  const rows = await db.ledgerEntry.groupBy({
    by: ["fundId"],
    where: { buildingId, account: "FUND", ...(opts.asOf ? { date: { lte: isoToDate(opts.asOf) } } : {}) },
    _sum: { amount: true },
  });
  const map = new Map<string, bigint>();
  for (const r of rows) if (r.fundId) map.set(r.fundId, r._sum.amount ?? 0n);
  return map;
}

/** Active (not reversed, not reversal) entries for an account in a date range. */
export async function activeEntries(
  db: Db,
  buildingId: string,
  where: { account: "UNIT" | "FUND"; unitId?: string; fundId?: string; from?: string; to?: string },
) {
  return db.ledgerEntry.findMany({
    where: {
      buildingId,
      account: where.account,
      ...(where.unitId ? { unitId: where.unitId } : {}),
      ...(where.fundId ? { fundId: where.fundId } : {}),
      reversalOfId: null,
      reversedBy: { is: null },
      date: {
        ...(where.from ? { gte: isoToDate(where.from) } : {}),
        ...(where.to ? { lte: isoToDate(where.to) } : {}),
      },
    },
    orderBy: [{ date: "asc" }, { createdAt: "asc" }, { id: "asc" }],
  });
}

export async function nextCounter(tx: Tx, buildingId: string, key: string): Promise<number> {
  const rows = await tx.$queryRaw<{ value: number }[]>`
    INSERT INTO counters (building_id, key, value) VALUES (${buildingId}, ${key}, 1)
    ON CONFLICT (building_id, key) DO UPDATE SET value = counters.value + 1
    RETURNING value`;
  return rows[0].value;
}
