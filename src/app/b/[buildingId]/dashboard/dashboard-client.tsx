"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { CalendarRange, Printer } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/shared/date-picker";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";

export function PrintButton({ label }: { label?: string }) {
  return (
    <Button variant="outline" size={label ? "sm" : "icon-sm"} onClick={() => window.print()} aria-label={label ?? "چاپ"} className="no-print">
      <Printer />{label}
    </Button>
  );
}

const RANGES = [["7d", "۷ روز"], ["30d", "۳۰ روز"], ["90d", "۹۰ روز"], ["12m", "۱۲ ماه"]] as const;

/** Sightline segmented range control + custom range popover. */
export function RangeSegments({ active, from, to }: { active: string | null; from: string; to: string }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const router = useRouter();
  const [f, setF] = React.useState<string | null>(from);
  const [t, setT] = React.useState<string | null>(to);
  const href = (r: string) => { const p = new URLSearchParams(params.toString()); p.delete("from"); p.delete("to"); p.set("range", r); return `${pathname}?${p}`; };
  return (
    <div className="mb-6 flex flex-wrap items-center gap-3 no-print">
      <div className="inline-flex items-center gap-1 rounded-[10px] border border-border bg-card p-1 shadow-card">
        {RANGES.map(([k, label]) => (
          <Link key={k} href={href(k)} scroll={false} className={cn("rounded-lg px-3 py-1.5 text-[13px] text-muted-foreground transition-colors hover:text-foreground", active === k && "bg-primary-soft font-semibold text-foreground ring-1 ring-primary/25")}>{label}</Link>
        ))}
        <Popover>
          <PopoverTrigger asChild>
            <button type="button" className={cn("flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] text-muted-foreground hover:text-foreground", !active && "bg-primary-soft font-semibold text-foreground ring-1 ring-primary/25")}>
              <CalendarRange className="size-4" />سفارشی
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-72 space-y-3" align="start">
            <div><span className="mb-1 block text-xs text-muted-foreground">از تاریخ</span><DatePicker value={f} onChange={setF} /></div>
            <div><span className="mb-1 block text-xs text-muted-foreground">تا تاریخ</span><DatePicker value={t} onChange={setT} /></div>
            <Button className="w-full" size="sm" onClick={() => {
              const p = new URLSearchParams(params.toString());
              p.delete("range");
              if (f) p.set("from", f);
              if (t) p.set("to", t);
              router.replace(`${pathname}?${p}`, { scroll: false });
            }}>اعمال</Button>
          </PopoverContent>
        </Popover>
      </div>
      <span className="text-[13px] text-muted-foreground">مقایسه با دوره قبل</span>
    </div>
  );
}
