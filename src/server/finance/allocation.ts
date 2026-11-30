// FIFO settlement of unit credits (payments, credit adjustments) against debits (charges, …).
// Derived on demand from active ledger entries, never stored.

export interface DebitItem {
  id: string;
  date: string; // ISO
  amount: bigint; // > 0
  /** Excluded from penalty base (e.g. penalties themselves). */
  isPenalty?: boolean;
}

export interface CreditItem {
  id: string;
  date: string;
  amount: bigint; // > 0
  /** Debit this credit should settle first. */
  targetDebitId?: string | null;
}

export interface AllocatedDebit extends DebitItem {
  paid: bigint;
  remaining: bigint;
  /** ISO date of the credit that completed the settlement (null when still open). */
  settledOn: string | null;
}

export interface AllocationResult {
  debits: AllocatedDebit[];
  /** Credit not consumed by any debit (prepayment). */
  unappliedCredit: bigint;
}

function byDateThenId<T extends { date: string; id: string }>(a: T, b: T): number {
  return a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export function allocateFifo(debits: DebitItem[], credits: CreditItem[]): AllocationResult {
  const ds: AllocatedDebit[] = [...debits]
    .sort(byDateThenId)
    .map((d) => ({ ...d, paid: 0n, remaining: d.amount, settledOn: null }));
  const byId = new Map(ds.map((d) => [d.id, d]));
  const cs = [...credits].sort(byDateThenId).map((c) => ({ ...c, left: c.amount }));

  const apply = (d: AllocatedDebit, c: (typeof cs)[number]) => {
    const take = d.remaining < c.left ? d.remaining : c.left;
    if (take <= 0n) return;
    d.paid += take;
    d.remaining -= take;
    c.left -= take;
    if (d.remaining === 0n) d.settledOn = c.date;
  };

  // Pass 1: targeted credits
  for (const c of cs) {
    if (!c.targetDebitId) continue;
    const d = byId.get(c.targetDebitId);
    if (d) apply(d, c);
  }
  // Pass 2: FIFO
  let di = 0;
  for (const c of cs) {
    while (c.left > 0n && di < ds.length) {
      if (ds[di].remaining === 0n) {
        di++;
        continue;
      }
      apply(ds[di], c);
    }
  }
  const unappliedCredit = cs.reduce((s, c) => s + c.left, 0n);
  return { debits: ds, unappliedCredit };
}
