import { describe, expect, it } from "vitest";
import { calculateShares, splitByWeights, type CalcUnit } from "@/server/finance/charge-calculator";
import { FinanceError } from "@/server/finance/errors";

// Building from the screenshots: unit 1 = 300 m², 3 persons, 500,000; units 2..11 = 110 m².
const persons = [3, 2, 5, 5, 3, 3, 2, 5, 4, 1, 3];
const units: CalcUnit[] = persons.map((p, i) => ({
  id: `u${i + 1}`,
  area: i === 0 ? "300" : "110",
  residentsCount: p,
  fixedCharge: i === 0 ? 500_000n : 1_000_000n,
}));
const sum = (xs: { amount: bigint }[]) => xs.reduce((s, x) => s + x.amount, 0n);

describe("splitByWeights", () => {
  it("always sums exactly to the total", () => {
    for (const total of [0n, 1n, 7n, 100n, 999_999n, 10_500_000n, 123_456_789n]) {
      for (const weights of [[1n, 1n, 1n], [3n, 2n, 5n, 7n], [1n, 0n, 2n], [11050n, 30000n, 1n]]) {
        for (const step of [1n, 10n, 1000n]) {
          const r = splitByWeights(total, weights, step);
          expect(r.reduce((a, b) => a + b, 0n)).toBe(total);
          r.forEach((v, i) => {
            expect(v >= 0n).toBe(true);
            if (weights[i] === 0n) expect(v).toBe(0n);
          });
        }
      }
    }
  });

  it("rounds shares to the step when total is a multiple of step", () => {
    const r = splitByWeights(10_000n, [1n, 1n, 1n], 1000n);
    expect(r).toEqual([4000n, 3000n, 3000n]);
    r.forEach((v) => expect(v % 1000n).toBe(0n));
  });

  it("gives the remainder to the largest fractional part", () => {
    expect(splitByWeights(100n, [1n, 1n, 1n])).toEqual([34n, 33n, 33n]);
    expect(splitByWeights(10n, [1n, 2n])).toEqual([3n, 7n]);
  });

  it("rejects zero total weight", () => {
    expect(() => splitByWeights(100n, [0n, 0n])).toThrow(FinanceError);
  });
});

describe("calculateShares", () => {
  it("EQUAL splits evenly", () => {
    const r = calculateShares({ method: "EQUAL", amount: 11_000_000n, units });
    expect(r.shares.every((s) => s.amount === 1_000_000n)).toBe(true);
    expect(r.total).toBe(11_000_000n);
  });

  it("UNIT_DEFAULT uses each unit's fixed charge (screenshot total 10,500,000)", () => {
    const r = calculateShares({ method: "UNIT_DEFAULT", amount: 0n, units });
    expect(r.total).toBe(10_500_000n);
    expect(r.shares[0].amount).toBe(500_000n);
  });

  it("BY_AREA is proportional to area", () => {
    // total area = 300 + 10*110 = 1400
    const r = calculateShares({ method: "BY_AREA", amount: 1_400_000n, units });
    expect(r.shares[0].amount).toBe(300_000n);
    expect(r.shares[1].amount).toBe(110_000n);
    expect(r.total).toBe(1_400_000n);
  });

  it("BY_AREA supports decimal areas", () => {
    const r = calculateShares({
      method: "BY_AREA",
      amount: 1_000n,
      units: [
        { id: "a", area: "33.33", residentsCount: 1, fixedCharge: 0n },
        { id: "b", area: "66.67", residentsCount: 1, fixedCharge: 0n },
      ],
    });
    expect(r.shares.map((s) => s.amount)).toEqual([333n, 667n]);
  });

  it("BY_PERSONS is proportional to residents (36 persons)", () => {
    const r = calculateShares({ method: "BY_PERSONS", amount: 3_600_000n, units });
    expect(r.shares.map((s) => s.amount)).toEqual(persons.map((p) => BigInt(p) * 100_000n));
  });

  it("EQUAL_OCCUPIED skips empty units", () => {
    const u = units.map((x, i) => (i < 2 ? { ...x, residentsCount: 0 } : x));
    const r = calculateShares({ method: "EQUAL_OCCUPIED", amount: 900n, units: u });
    expect(r.shares[0].amount).toBe(0n);
    expect(r.shares[1].amount).toBe(0n);
    expect(r.shares.slice(2).every((s) => s.amount === 100n)).toBe(true);
  });

  it("AREA_AND_PERSONS combines both bases (50/50)", () => {
    const two: CalcUnit[] = [
      { id: "a", area: "100", residentsCount: 1, fixedCharge: 0n },
      { id: "b", area: "300", residentsCount: 3, fixedCharge: 0n },
    ];
    // both bases give 25%/75%
    const r = calculateShares({ method: "AREA_AND_PERSONS", amount: 1000n, units: two });
    expect(r.shares.map((s) => s.amount)).toEqual([250n, 750n]);
    const mixed: CalcUnit[] = [
      { id: "a", area: "100", residentsCount: 3, fixedCharge: 0n },
      { id: "b", area: "300", residentsCount: 1, fixedCharge: 0n },
    ];
    // a: 0.5*0.25 + 0.5*0.75 = 0.5
    const r2 = calculateShares({ method: "AREA_AND_PERSONS", amount: 1000n, units: mixed });
    expect(r2.shares.map((s) => s.amount)).toEqual([500n, 500n]);
    const r3 = calculateShares({ method: "AREA_AND_PERSONS", amount: 1000n, units: mixed, areaWeightPercent: 100 });
    expect(r3.shares.map((s) => s.amount)).toEqual([250n, 750n]);
  });

  it("FIXED_PER_UNIT multiplies", () => {
    const r = calculateShares({ method: "FIXED_PER_UNIT", amount: 250_000n, units });
    expect(r.total).toBe(2_750_000n);
  });

  it("MANUAL requires every share", () => {
    expect(() => calculateShares({ method: "MANUAL", amount: 0n, units, manual: { u1: 5n } })).toThrow(FinanceError);
    const manual = Object.fromEntries(units.map((u) => [u.id, 7n]));
    expect(calculateShares({ method: "MANUAL", amount: 0n, units, manual }).total).toBe(77n);
  });

  it("is exact with rounding on awkward totals", () => {
    const r = calculateShares({ method: "BY_AREA", amount: 10_000_001n, units, roundingStep: 1000n });
    expect(sum(r.shares)).toBe(10_000_001n);
  });

  it("rejects negative amounts and empty unit lists", () => {
    expect(() => calculateShares({ method: "EQUAL", amount: -1n, units })).toThrow(FinanceError);
    expect(() => calculateShares({ method: "EQUAL", amount: 1n, units: [] })).toThrow(FinanceError);
  });
});
