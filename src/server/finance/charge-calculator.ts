// Pure, deterministic charge division. Integer (bigint Rial) arithmetic only.
// Invariant: for every proportional method, the sum of shares equals the requested total exactly.
import { FinanceError } from "./errors";
import { decimalToHundredths } from "./decimal";

export type DivisionMethod =
  | "EQUAL"
  | "EQUAL_OCCUPIED"
  | "BY_AREA"
  | "BY_PERSONS"
  | "AREA_AND_PERSONS"
  | "UNIT_DEFAULT"
  | "FIXED_PER_UNIT"
  | "MANUAL";

export interface CalcUnit {
  id: string;
  /** Area in m² as a decimal string (max 2 fraction digits), e.g. "110.50". */
  area: string;
  residentsCount: number;
  /** Unit default charge in Rial. */
  fixedCharge: bigint;
}

export interface CalcInput {
  method: DivisionMethod;
  /** Total amount (proportional methods) or per-unit amount (FIXED_PER_UNIT). Rial. */
  amount: bigint;
  units: CalcUnit[];
  /** Round each share to a multiple of this step (Rial). Default 1. */
  roundingStep?: bigint;
  /** AREA_AND_PERSONS: percentage of the total divided by area (rest by persons). Default 50. */
  areaWeightPercent?: number;
  /** MANUAL: explicit amount per unit id. */
  manual?: Record<string, bigint>;
}

export interface Share {
  unitId: string;
  amount: bigint;
}

export interface CalcResult {
  shares: Share[];
  total: bigint;
}

export const PROPORTIONAL_METHODS: ReadonlySet<DivisionMethod> = new Set([
  "EQUAL", "EQUAL_OCCUPIED", "BY_AREA", "BY_PERSONS", "AREA_AND_PERSONS",
]);

/**
 * Split `total` according to integer `weights` using the largest-remainder method,
 * rounding to multiples of `step`. Units with weight 0 receive 0.
 * Any remainder smaller than `step` (when total is not a multiple of step) goes to the
 * unit with the largest fractional part so the sum is always exact.
 */
export function splitByWeights(total: bigint, weights: bigint[], step: bigint = 1n): bigint[] {
  if (total < 0n) throw new FinanceError("NEGATIVE_TOTAL", "مبلغ کل نمی‌تواند منفی باشد");
  if (step < 1n) throw new FinanceError("INVALID_STEP", "گام گرد کردن نامعتبر است");
  if (weights.some((w) => w < 0n)) throw new FinanceError("NEGATIVE_WEIGHT", "وزن منفی مجاز نیست");
  const W = weights.reduce((a, b) => a + b, 0n);
  if (W === 0n) throw new FinanceError("ZERO_WEIGHT", "مبنای تقسیم برای واحدهای انتخاب‌شده صفر است");

  const base = weights.map((w) => ((total * w) / (W * step)) * step);
  // fractional numerator relative to W: total*w - base*W  (0 <= frac < step*W)
  const frac = weights.map((w, i) => total * w - base[i] * W);
  let remaining = total - base.reduce((a, b) => a + b, 0n);

  const order = weights
    .map((w, i) => i)
    .filter((i) => weights[i] > 0n)
    .sort((a, b) => (frac[b] > frac[a] ? 1 : frac[b] < frac[a] ? -1 : a - b));

  let k = 0;
  while (remaining >= step && order.length > 0) {
    base[order[k % order.length]] += step;
    remaining -= step;
    k++;
  }
  if (remaining > 0n) {
    base[order[k % order.length]] += remaining;
  }
  return base;
}

function areaWeights(units: CalcUnit[]): bigint[] {
  return units.map((u) => decimalToHundredths(u.area));
}

function personWeights(units: CalcUnit[]): bigint[] {
  return units.map((u) => {
    if (!Number.isInteger(u.residentsCount) || u.residentsCount < 0) {
      throw new FinanceError("INVALID_PERSONS", "تعداد نفرات نامعتبر است");
    }
    return BigInt(u.residentsCount);
  });
}

export function calculateShares(input: CalcInput): CalcResult {
  const { method, amount, units } = input;
  const step = input.roundingStep ?? 1n;
  if (units.length === 0) throw new FinanceError("NO_UNITS", "هیچ واحدی انتخاب نشده است");
  if (amount < 0n) throw new FinanceError("NEGATIVE_AMOUNT", "مبلغ نمی‌تواند منفی باشد");

  let amounts: bigint[];
  switch (method) {
    case "EQUAL":
      amounts = splitByWeights(amount, units.map(() => 1n), step);
      break;
    case "EQUAL_OCCUPIED": {
      const w = units.map((u) => (u.residentsCount > 0 ? 1n : 0n));
      if (w.every((x) => x === 0n)) throw new FinanceError("NO_OCCUPIED", "هیچ واحد پری در میان واحدهای انتخاب‌شده نیست");
      amounts = splitByWeights(amount, w, step);
      break;
    }
    case "BY_AREA":
      amounts = splitByWeights(amount, areaWeights(units), step);
      break;
    case "BY_PERSONS":
      amounts = splitByWeights(amount, personWeights(units), step);
      break;
    case "AREA_AND_PERSONS": {
      const pct = BigInt(input.areaWeightPercent ?? 50);
      if (pct < 0n || pct > 100n) throw new FinanceError("INVALID_WEIGHT", "درصد وزن متراژ نامعتبر است");
      const a = areaWeights(units);
      const p = personWeights(units);
      const sa = a.reduce((x, y) => x + y, 0n);
      const sp = p.reduce((x, y) => x + y, 0n);
      let weights: bigint[];
      if (sa === 0n && sp === 0n) throw new FinanceError("ZERO_WEIGHT", "متراژ و نفرات واحدها صفر است");
      else if (sp === 0n) weights = a;
      else if (sa === 0n) weights = p;
      // w_i = pct * a_i / sa + (100 - pct) * p_i / sp, scaled by sa*sp to stay integral
      else weights = a.map((ai, i) => pct * ai * sp + (100n - pct) * p[i] * sa);
      amounts = splitByWeights(amount, weights, step);
      break;
    }
    case "UNIT_DEFAULT":
      amounts = units.map((u) => {
        if (u.fixedCharge < 0n) throw new FinanceError("NEGATIVE_AMOUNT", "شارژ ثابت واحد منفی است");
        return u.fixedCharge;
      });
      break;
    case "FIXED_PER_UNIT":
      amounts = units.map(() => amount);
      break;
    case "MANUAL": {
      const manual = input.manual ?? {};
      amounts = units.map((u) => {
        const v = manual[u.id];
        if (v === undefined) throw new FinanceError("MISSING_SHARE", "مبلغ برخی واحدها وارد نشده است");
        if (v < 0n) throw new FinanceError("NEGATIVE_AMOUNT", "مبلغ سهم واحد نمی‌تواند منفی باشد");
        return v;
      });
      break;
    }
    default:
      throw new FinanceError("INVALID_METHOD", "روش تقسیم نامعتبر است");
  }

  const shares = units.map((u, i) => ({ unitId: u.id, amount: amounts[i] }));
  return { shares, total: amounts.reduce((x, y) => x + y, 0n) };
}
