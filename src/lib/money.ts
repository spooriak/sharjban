// Isomorphic money helpers. All amounts are bigint Rial. Never use floating point for money.
import { toLatinDigits, toPersianDigits } from "./digits";
import { numberToWordsFa } from "./words-fa";

export type CurrencyUnit = "RIAL" | "TOMAN";

export const CURRENCY_LABEL: Record<CurrencyUnit, string> = { RIAL: "ریال", TOMAN: "تومان" };

/** Group digits with thousands separators (Persian digits by default). */
export function groupDigits(value: bigint, latin = false): string {
  const neg = value < 0n;
  const s = (neg ? -value : value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const out = (neg ? "-" : "") + s;
  return latin ? out : toPersianDigits(out);
}

/** Rial -> display unit (Toman truncates toward zero only when not divisible; we keep exactness via remainder check). */
export function fromRial(rial: bigint, unit: CurrencyUnit): bigint {
  return unit === "TOMAN" ? rial / 10n : rial;
}

export function toRial(amount: bigint, unit: CurrencyUnit): bigint {
  return unit === "TOMAN" ? amount * 10n : amount;
}

/** "۱۲,۵۰۰,۰۰۰ ریال" — amount given in Rial. */
export function formatMoney(rial: bigint | string | number, unit: CurrencyUnit = "RIAL", withUnit = true): string {
  const r = typeof rial === "bigint" ? rial : BigInt(rial);
  const v = fromRial(r, unit);
  // Toman with a Rial remainder: show one decimal to avoid hiding money.
  let text = groupDigits(v);
  if (unit === "TOMAN" && r % 10n !== 0n) {
    const rem = (r < 0n ? -r : r) % 10n;
    text = `${text}٫${toPersianDigits(rem.toString())}`;
  }
  return withUnit ? `${text} ${CURRENCY_LABEL[unit]}` : text;
}

/** Parse user input like "۱۲,۰۰۰" into bigint (null when invalid). */
export function parseAmountInput(input: string): bigint | null {
  const s = toLatinDigits(input).replace(/[,\s٬،]/g, "");
  if (!/^\d{1,18}$/.test(s)) return null;
  return BigInt(s);
}

/** Words for an amount in Rial, expressed in Toman (as in the reference UI). */
export function amountInWordsToman(rial: bigint): string {
  const toman = rial / 10n;
  const rem = rial % 10n;
  if (toman === 0n && rem === 0n) return "صفر تومان";
  const parts: string[] = [];
  if (toman !== 0n) parts.push(`${numberToWordsFa(toman)} تومان`);
  if (rem !== 0n) parts.push(`${numberToWordsFa(rem)} ریال`);
  return parts.join(" و ");
}

/** JSON-safe serialization of bigint values. */
export function moneyToJson(v: bigint): string {
  return v.toString();
}

/** Compact display for KPI cards, e.g. "۱۲۴٫۶ میلیون ریال" (full value should be shown in a tooltip). */
export function formatMoneyCompact(rial: bigint | string, unit: CurrencyUnit = "RIAL"): string {
  const r = typeof rial === "bigint" ? rial : BigInt(rial);
  const v = fromRial(r, unit);
  const n = Number(v);
  const text = Math.abs(n) < 100_000 ? groupDigits(v) : new Intl.NumberFormat("fa-IR", { notation: "compact", maximumFractionDigits: 1 }).format(n);
  return `${text} ${CURRENCY_LABEL[unit]}`;
}

/** Percentage change between two bigint amounts (null when there is no baseline). */
export function percentChange(current: bigint, previous: bigint): number | null {
  if (previous === 0n) return current === 0n ? 0 : null;
  const diff = current - previous;
  const base = previous < 0n ? -previous : previous;
  return Number((diff * 10000n) / base) / 100;
}
