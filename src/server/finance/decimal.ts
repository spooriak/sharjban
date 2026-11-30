import { FinanceError } from "./errors";

/** Parse a non-negative decimal string with up to 2 fraction digits into hundredths (bigint). */
export function decimalToHundredths(value: string | number): bigint {
  const s = String(value).trim();
  const m = s.match(/^(\d+)(?:\.(\d{1,2})\d*)?$/);
  if (!m) throw new FinanceError("INVALID_DECIMAL", `مقدار عددی نامعتبر: ${s}`);
  const frac = (m[2] ?? "").padEnd(2, "0");
  return BigInt(m[1]) * 100n + BigInt(frac);
}
