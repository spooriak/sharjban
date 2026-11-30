// Late-payment penalty: prorated daily on the outstanding amount of each overdue debit,
// for the window (max(due, lastRunAsOf), asOf]. Penalties never compound.
import type { AllocatedDebit } from "./allocation";
import { diffDaysIso, addDaysIso } from "@/lib/jalali";

export interface PenaltyParams {
  asOf: string; // ISO
  graceDays: number;
  /** Basis points per 30 days (200 = 2% per month). */
  rateBps: number;
  /** As-of date of the previous penalty run, if any. */
  lastRunAsOf?: string | null;
}

export interface PenaltyLine {
  debitId: string;
  remaining: bigint;
  days: number;
  amount: bigint;
}

export function computePenalties(debits: AllocatedDebit[], p: PenaltyParams): { lines: PenaltyLine[]; total: bigint } {
  const lines: PenaltyLine[] = [];
  for (const d of debits) {
    if (d.isPenalty || d.remaining <= 0n) continue;
    const due = addDaysIso(d.date, p.graceDays);
    const windowStart = p.lastRunAsOf && p.lastRunAsOf > due ? p.lastRunAsOf : due;
    const days = diffDaysIso(p.asOf, windowStart);
    if (days <= 0) continue;
    const amount = (d.remaining * BigInt(p.rateBps) * BigInt(days)) / (10_000n * 30n);
    if (amount > 0n) lines.push({ debitId: d.id, remaining: d.remaining, days, amount });
  }
  return { lines, total: lines.reduce((s, l) => s + l.amount, 0n) };
}
