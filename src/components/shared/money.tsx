import { formatMoney, type CurrencyUnit } from "@/lib/money";
import { cn } from "@/lib/utils";

/** Display an amount (Rial bigint or string) in the building's currency. */
export function Money({ value, unit, className, tone, signed }: { value: bigint | string; unit: CurrencyUnit; className?: string; tone?: "auto" | "debt" | "credit" | "none"; signed?: boolean }) {
  const v = typeof value === "bigint" ? value : BigInt(value);
  const abs = v < 0n ? -v : v;
  const color =
    tone === "debt" ? "text-danger" : tone === "credit" ? "text-success" : tone === "auto" ? (v > 0n ? "text-danger" : v < 0n ? "text-success" : "") : "";
  return <span className={cn("tabular whitespace-nowrap", color, className)}>{formatMoney(signed ? v : abs, unit)}</span>;
}
