"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { toPersianDigits } from "@/lib/digits";
import { cn } from "@/lib/utils";

/** Sightline-style filter chips with counts ("همه ۲۴ · فعال ۱۵ …") bound to a URL parameter. */
export function FilterChips({ param, options }: { param: string; options: { value: string; label: string; count?: number }[] }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const current = params.get(param) ?? "";
  const href = (v: string) => {
    const p = new URLSearchParams(params.toString());
    if (v) p.set(param, v);
    else p.delete(param);
    return `${pathname}?${p}`;
  };
  return (
    <div className="flex flex-wrap gap-1.5 px-3 pt-3 no-print">
      {options.map((o) => (
        <Link key={o.value} href={href(o.value)} scroll={false} replace
          className={cn("inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[12.5px] transition-colors", current === o.value ? "border-transparent bg-muted font-semibold text-foreground" : "border-border bg-card text-muted-foreground hover:text-foreground")}>
          {o.label}
          {o.count !== undefined && <span className="text-[11.5px] text-muted-foreground">{toPersianDigits(o.count)}</span>}
        </Link>
      ))}
    </div>
  );
}
