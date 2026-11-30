// Sightline-style data visualisation primitives (pure SVG, no dependencies, RTL-aware).
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { toPersianDigits } from "@/lib/digits";

export const CHART_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)", "var(--chart-6)", "var(--chart-7)", "var(--chart-8)"];

/** "↗ ۲٫۸٪" change pill. `goodWhen` decides the colour (expenses going up is bad). */
export function DeltaPill({ value, goodWhen = "up", className }: { value: number | null; goodWhen?: "up" | "down"; className?: string }) {
  if (value === null) return <span className={cn("rounded-md bg-muted px-1.5 py-0.5 text-[12px] font-semibold text-muted-foreground", className)}>جدید</span>;
  const up = value >= 0;
  const good = value === 0 ? true : up === (goodWhen === "up");
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={cn("inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[12px] font-semibold", good ? "bg-success-soft text-success" : "bg-danger-soft text-danger", className)}>
      <Icon className="size-3.5" />٪{toPersianDigits(Math.abs(value).toFixed(1).replace(".0", ""))}
    </span>
  );
}

function scale(values: number[], h: number, pad = 2) {
  const max = Math.max(...values, 0);
  const min = Math.min(...values, 0);
  const span = max - min || 1;
  return (v: number) => pad + (h - pad * 2) * (1 - (v - min) / span);
}

/** Small line (area) or bar sparkline. Values are plain numbers (already converted). */
export function Sparkline({ values, variant = "area", color = "var(--success)", className }: { values: number[]; variant?: "area" | "bars"; color?: string; className?: string }) {
  const W = 120, H = 36;
  if (values.length === 0) return <svg viewBox={`0 0 ${W} ${H}`} className={className} />;
  if (variant === "bars") {
    const max = Math.max(...values.map(Math.abs), 1);
    const bw = W / values.length;
    return (
      <svg viewBox={`0 0 ${W} ${H}`} className={className} preserveAspectRatio="none" aria-hidden="true">
        {values.map((v, i) => {
          const h = Math.max(1.5, (Math.abs(v) / max) * (H - 2));
          return <rect key={i} x={W - (i + 1) * bw + bw * 0.2} y={H - h} width={bw * 0.6} height={h} rx={0.8} fill={color} opacity={i === values.length - 1 ? 1 : 0.55} />;
        })}
      </svg>
    );
  }
  const y = scale(values, H);
  const step = values.length > 1 ? W / (values.length - 1) : W;
  // RTL: time flows right → left, so the latest point is on the left.
  const pts = values.map((v, i) => [W - i * step, y(v)] as const);
  const line = pts.map(([x, yy], i) => `${i ? "L" : "M"}${x.toFixed(1)},${yy.toFixed(1)}`).join(" ");
  const id = `sp${Math.abs(values.reduce((a, b) => a + b, 0) * 7 + values.length) % 100000}`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={className} preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} stopOpacity="0.22" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
      <path d={`${line} L${pts.at(-1)![0]},${H} L${pts[0][0]},${H} Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="1.6" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Large area chart: current series (filled) + previous period (dashed). */
export function AreaChart({ current, previous, labels, yLabels, className }: { current: number[]; previous?: number[]; labels: string[]; yLabels?: (v: number) => string; className?: string }) {
  const W = 680, H = 260, padL = 8, padR = 56, padT = 10, padB = 28;
  const all = [...current, ...(previous ?? []), 0];
  const max = Math.max(...all) || 1;
  const niceMax = Math.ceil(max / Math.pow(10, Math.floor(Math.log10(max)))) * Math.pow(10, Math.floor(Math.log10(max)));
  const n = Math.max(current.length, 2);
  const xs = (i: number) => W - padR - (i * (W - padL - padR)) / (n - 1); // RTL: first point on the right
  const ys = (v: number) => padT + (H - padT - padB) * (1 - v / niceMax);
  const path = (vals: number[]) => vals.map((v, i) => `${i ? "L" : "M"}${xs(i).toFixed(1)},${ys(v).toFixed(1)}`).join(" ");
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => niceMax * t);
  const every = Math.max(1, Math.ceil(labels.length / 8));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={cn("w-full", className)} role="img" aria-label="نمودار">
      <defs><linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--chart-1)" stopOpacity="0.18" /><stop offset="1" stopColor="var(--chart-1)" stopOpacity="0" /></linearGradient></defs>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={padL} x2={W - padR} y1={ys(t)} y2={ys(t)} stroke="var(--border)" strokeDasharray="3 4" />
          <text x={W - padR + 8} y={ys(t) + 4} className="fill-muted-foreground text-[10px]">{yLabels ? yLabels(t) : toPersianDigits(Math.round(t))}</text>
        </g>
      ))}
      {previous && previous.length > 1 && <path d={path(previous)} fill="none" stroke="var(--muted-foreground)" strokeOpacity="0.6" strokeWidth="1.5" strokeDasharray="4 4" />}
      {current.length > 1 && (
        <>
          <path d={`${path(current)} L${xs(current.length - 1)},${ys(0)} L${xs(0)},${ys(0)} Z`} fill="url(#areaFill)" />
          <path d={path(current)} fill="none" stroke="var(--chart-1)" strokeWidth="2.2" strokeLinejoin="round" />
        </>
      )}
      {labels.map((l, i) => (i % every === 0 ? <text key={i} x={xs(i)} y={H - 8} textAnchor="middle" className="fill-muted-foreground text-[10px]">{l}</text> : null))}
    </svg>
  );
}

/** Donut with center total (thin ring, small gaps like the reference). */
export function Donut({ values, total, label, size = 180 }: { values: number[]; total: string; label: string; size?: number }) {
  const R = 70, C = 2 * Math.PI * R, sum = values.reduce((a, b) => a + b, 0) || 1, gap = values.length > 1 ? 3 : 0;
  const dashes = values.map((v) => Math.max(0, (v / sum) * C - gap));
  const offsets = values.map((_, i) => values.slice(0, i).reduce((a, b) => a + (b / sum) * C, 0));
  return (
    <svg viewBox="0 0 200 200" style={{ width: size, height: size }} role="img" aria-label={label}>
      <circle cx="100" cy="100" r={R} fill="none" stroke="var(--muted)" strokeWidth="22" />
      {values.map((_, i) => (
        <circle key={i} cx="100" cy="100" r={R} fill="none" stroke={CHART_COLORS[i % CHART_COLORS.length]} strokeWidth="22" strokeDasharray={`${dashes[i]} ${C - dashes[i]}`} strokeDashoffset={-offsets[i]} transform="rotate(-90 100 100)" />
      ))}
      <text x="100" y="100" textAnchor="middle" className="fill-foreground text-[18px] font-extrabold">{total}</text>
      <text x="100" y="120" textAnchor="middle" className="fill-muted-foreground text-[11px]">{label}</text>
    </svg>
  );
}
