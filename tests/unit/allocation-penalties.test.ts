import { describe, expect, it } from "vitest";
import { allocateFifo } from "@/server/finance/allocation";
import { computePenalties } from "@/server/finance/penalties";

describe("allocateFifo", () => {
  it("settles oldest debits first", () => {
    const r = allocateFifo(
      [
        { id: "c2", date: "2026-10-01", amount: 1000n },
        { id: "c1", date: "2026-09-01", amount: 1000n },
      ],
      [{ id: "p1", date: "2026-10-05", amount: 1500n }],
    );
    expect(r.debits.map((d) => [d.id, d.paid, d.remaining])).toEqual([
      ["c1", 1000n, 0n],
      ["c2", 500n, 500n],
    ]);
    expect(r.debits[0].settledOn).toBe("2026-10-05");
    expect(r.unappliedCredit).toBe(0n);
  });

  it("applies targeted payments first", () => {
    const r = allocateFifo(
      [
        { id: "c1", date: "2026-09-01", amount: 1000n },
        { id: "c2", date: "2026-10-01", amount: 1000n },
      ],
      [{ id: "p1", date: "2026-10-05", amount: 1000n, targetDebitId: "c2" }],
    );
    expect(r.debits.find((d) => d.id === "c2")!.remaining).toBe(0n);
    expect(r.debits.find((d) => d.id === "c1")!.remaining).toBe(1000n);
  });

  it("reports prepayment as unapplied credit", () => {
    const r = allocateFifo([{ id: "c1", date: "2026-09-01", amount: 100n }], [{ id: "p", date: "2026-09-02", amount: 350n }]);
    expect(r.unappliedCredit).toBe(250n);
  });

  it("conserves money: paid + unapplied = credits", () => {
    const debits = Array.from({ length: 20 }, (_, i) => ({ id: `d${i}`, date: `2026-0${(i % 9) + 1}-10`, amount: BigInt(100 + i * 37) }));
    const credits = Array.from({ length: 7 }, (_, i) => ({ id: `c${i}`, date: `2026-0${(i % 9) + 1}-15`, amount: BigInt(250 + i * 91), targetDebitId: i === 3 ? "d17" : null }));
    const r = allocateFifo(debits, credits);
    const paid = r.debits.reduce((s, d) => s + d.paid, 0n);
    const totalCredit = credits.reduce((s, c) => s + c.amount, 0n);
    expect(paid + r.unappliedCredit).toBe(totalCredit);
    r.debits.forEach((d) => expect(d.paid + d.remaining).toBe(d.amount));
  });
});

describe("computePenalties", () => {
  const debits = allocateFifo(
    [
      { id: "c1", date: "2026-09-01", amount: 1_000_000n },
      { id: "pen", date: "2026-09-01", amount: 50_000n, isPenalty: true },
    ],
    [],
  ).debits;

  it("prorates per day after grace and never compounds penalties", () => {
    // due = 09-11; asOf 10-11 => 30 days => 2% of 1,000,000
    const r = computePenalties(debits, { asOf: "2026-10-11", graceDays: 10, rateBps: 200 });
    expect(r.lines).toHaveLength(1);
    expect(r.lines[0].days).toBe(30);
    expect(r.total).toBe(20_000n);
  });

  it("does not double count after a previous run", () => {
    const r = computePenalties(debits, { asOf: "2026-10-26", graceDays: 10, rateBps: 200, lastRunAsOf: "2026-10-11" });
    expect(r.lines[0].days).toBe(15);
    expect(r.total).toBe(10_000n);
  });

  it("ignores debits within grace period", () => {
    expect(computePenalties(debits, { asOf: "2026-09-05", graceDays: 10, rateBps: 200 }).total).toBe(0n);
  });
});
