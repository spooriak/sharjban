import { formatMoney, type CurrencyUnit } from "@/lib/money";
import { toPersianDigits } from "@/lib/digits";

const COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)", "var(--chart-6)", "var(--chart-7)", "var(--chart-8)"];
export const chartColor = (i: number) => COLORS[i % COLORS.length];

/** Donut chart (pure SVG, no dependency). Amounts are bigint Rial. */
export function DonutChart({ items, unit }: { items: { label: string; amount: bigint }[]; unit: CurrencyUnit }) {
  const total = items.reduce((s, i) => s + i.amount, 0n);
  if (total === 0n) return null;
  const R = 70, C = 2 * Math.PI * R;
  const dashes = items.map((it) => (Number((it.amount * 100000n) / total) / 100000) * C);
  const offsets = dashes.map((_, i) => dashes.slice(0, i).reduce((a, b) => a + b, 0));
  return (
    <div className="flex flex-col items-center gap-5">
      <svg viewBox="0 0 200 200" className="size-56" role="img" aria-label="نمودار هزینه‌ها">
        <circle cx="100" cy="100" r={R} fill="none" stroke="var(--muted)" strokeWidth="34" />
        {items.map((it, i) => {
          const dash = dashes[i];
          return (
            <circle key={i} cx="100" cy="100" r={R} fill="none" stroke={chartColor(i)} strokeWidth="34"
              strokeDasharray={`${dash} ${C - dash}`} strokeDashoffset={-offsets[i]} transform="rotate(-90 100 100)">
              <title>{`${it.label}: ${formatMoney(it.amount, unit)}`}</title>
            </circle>
          );
        })}
        <text x="100" y="96" textAnchor="middle" className="fill-muted-foreground text-[11px]">جمع</text>
        <text x="100" y="116" textAnchor="middle" className="fill-foreground text-[12px] font-bold">{formatMoney(total, unit, false)}</text>
      </svg>
      <ul className="w-full divide-y divide-border">
        {items.map((it, i) => {
          const pct = Number((it.amount * 10000n) / total) / 100;
          return (
            <li key={i} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <span className="flex items-center gap-2">
                <span className="size-2.5 rounded-full" style={{ background: chartColor(i) }} />
                {it.label}
                <span className="text-xs text-muted-foreground">٪{toPersianDigits(pct.toFixed(2))}</span>
              </span>
              <span className="tabular">{formatMoney(it.amount, unit)}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Grouped bar chart income vs expense per month. */
export function BarsChart({ data, unit }: { data: { label: string; income: bigint; expense: bigint }[]; unit: CurrencyUnit }) {
  const max = data.reduce((m, d) => (d.income > m ? d.income : d.expense > m ? d.expense : m), 0n);
  const H = 140;
  const h = (v: bigint) => (max === 0n ? 0 : Number((v * BigInt(H)) / max));
  return (
    <div>
      <div className="flex h-[160px] items-end justify-between gap-2 border-b border-border px-1" role="img" aria-label="نمودار ورودی و هزینه ماهانه">
        {data.map((d) => (
          <div key={d.label} className="flex flex-1 items-end justify-center gap-1">
            <div className="w-3 rounded-t bg-[var(--chart-2)] sm:w-4" style={{ height: h(d.income) }} title={`ورودی ${d.label}: ${formatMoney(d.income, unit)}`} />
            <div className="w-3 rounded-t bg-[var(--chart-5)] sm:w-4" style={{ height: h(d.expense) }} title={`هزینه ${d.label}: ${formatMoney(d.expense, unit)}`} />
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between gap-2 px-1 text-[11px] text-muted-foreground">
        {data.map((d) => <span key={d.label} className="flex-1 text-center">{d.label}</span>)}
      </div>
      <div className="mt-3 flex gap-4 text-xs">
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-[var(--chart-2)]" />ورودی (دریافتی و درآمد)</span>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-[var(--chart-5)]" />هزینه</span>
      </div>
    </div>
  );
}
