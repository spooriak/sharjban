"use client";
import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { inputClass, NativeSelect } from "@/components/ui/input";
import { DatePicker } from "./date-picker";
import { cn } from "@/lib/utils";

export interface SelectFilter {
  key: string;
  label: string;
  options: { value: string; label: string }[];
}

/** URL-synchronized search + date range + select filters (server components read searchParams). */
export function FilterBar({ search = true, dateRange = true, selects = [], children, placeholder = "جستجو", defaultFrom, defaultTo }: {
  search?: boolean; dateRange?: boolean; selects?: SelectFilter[]; children?: React.ReactNode; placeholder?: string; defaultFrom?: string; defaultTo?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [q, setQ] = React.useState(params.get("q") ?? "");
  const [showFilters, setShowFilters] = React.useState(false);
  const activeCount = [...(dateRange ? ["from", "to"] : []), ...selects.map((s) => s.key)].filter((k) => params.get(k)).length;

  const update = React.useCallback(
    (patch: Record<string, string | null>) => {
      const next = new URLSearchParams(params.toString());
      for (const [k, v] of Object.entries(patch)) {
        if (v === null || v === "") next.delete(k);
        else next.set(k, v);
      }
      router.replace(`${pathname}?${next.toString()}`, { scroll: false });
    },
    [params, pathname, router],
  );

  React.useEffect(() => {
    const t = setTimeout(() => {
      if ((params.get("q") ?? "") !== q) update({ q: q || null });
    }, 350);
    return () => clearTimeout(t);
  }, [q, params, update]);

  return (
    <div className="flex flex-wrap items-end gap-2 border-b border-border p-3 no-print">
      {search && (
        <div className="relative min-w-48 flex-1">
          <Search className="pointer-events-none absolute inset-y-0 right-3 my-auto size-4 text-muted-foreground" />
          <input aria-label="جستجو" className={cn(inputClass, "pr-9")} placeholder={placeholder} value={q} onChange={(e) => setQ(e.target.value)} />
          {q && (
            <button type="button" aria-label="پاک کردن" className="absolute inset-y-0 left-2 my-auto size-6 rounded text-muted-foreground hover:bg-muted" onClick={() => setQ("")}>
              <X className="mx-auto size-4" />
            </button>
          )}
        </div>
      )}
      {(dateRange || selects.length > 0) && (
        <button type="button" onClick={() => setShowFilters((v) => !v)} aria-expanded={showFilters} className="relative flex size-10 items-center justify-center rounded-[10px] border border-input bg-card sm:hidden" aria-label="فیلترها">
          <SlidersHorizontal className="size-4" />
          {activeCount > 0 && <span className="absolute -top-1 -left-1 size-4 rounded-full bg-primary text-[10px] text-primary-foreground">{activeCount}</span>}
        </button>
      )}
      <div className={cn("w-full flex-wrap items-end gap-2 sm:flex sm:w-auto", showFilters ? "flex" : "hidden")}>
      {dateRange && (
        <>
          <div className="w-36">
            <span className="mb-1 block text-xs text-muted-foreground">از تاریخ</span>
            <DatePicker clearable placeholder="از ابتدا" value={params.get("from") ?? defaultFrom} onChange={(v) => update({ from: v })} />
          </div>
          <div className="w-36">
            <span className="mb-1 block text-xs text-muted-foreground">تا تاریخ</span>
            <DatePicker clearable placeholder="تا امروز" value={params.get("to") ?? defaultTo} onChange={(v) => update({ to: v })} />
          </div>
        </>
      )}
      {selects.map((s) => (
        <div key={s.key} className="w-40">
          <span className="mb-1 block text-xs text-muted-foreground">{s.label}</span>
          <NativeSelect aria-label={s.label} value={params.get(s.key) ?? ""} onChange={(e) => update({ [s.key]: e.target.value || null })}>
            <option value="">همه</option>
            {s.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </NativeSelect>
        </div>
      ))}
      </div>
      {children}
    </div>
  );
}
