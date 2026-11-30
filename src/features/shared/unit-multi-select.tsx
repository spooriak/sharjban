"use client";
import * as React from "react";
import { ChevronDown, Search } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { inputClass } from "@/components/ui/input";
import { toPersianDigits } from "@/lib/digits";
import { cn } from "@/lib/utils";
import { unitLabel, type UnitOption } from "./types";

export function UnitMultiSelect({ units, value, onChange, invalid }: { units: UnitOption[]; value: string[]; onChange: (ids: string[]) => void; invalid?: boolean }) {
  const [q, setQ] = React.useState("");
  const filtered = units.filter((u) => !q || unitLabel(u).includes(q) || u.number.includes(q));
  const all = value.length === units.length && units.length > 0;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className={cn(inputClass, "items-center justify-between text-right", invalid && "border-danger")}>
          <span>{value.length === 0 ? "انتخاب واحدها…" : all ? `همه واحدها (${toPersianDigits(value.length)} واحد)` : `${toPersianDigits(value.length)} واحد`}</span>
          <ChevronDown className="size-4 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(92vw,26rem)] p-0" align="start">
        <div className="relative border-b border-border p-2">
          <Search className="pointer-events-none absolute inset-y-0 right-4 my-auto size-4 text-muted-foreground" />
          <input className={cn(inputClass, "pr-8")} placeholder="جستجو" value={q} onChange={(e) => setQ(e.target.value)} aria-label="جستجوی واحد" />
        </div>
        <label className="flex cursor-pointer items-center gap-2 border-b border-border px-3 py-2 text-sm font-semibold">
          <Checkbox checked={all} onCheckedChange={(c) => onChange(c ? units.map((u) => u.id) : [])} />همه واحدها
        </label>
        <ul className="max-h-64 overflow-y-auto py-1">
          {filtered.map((u) => (
            <li key={u.id}>
              <label className="flex cursor-pointer items-center gap-2 px-3 py-2 text-sm hover:bg-muted">
                <Checkbox checked={value.includes(u.id)} onCheckedChange={(c) => onChange(c ? [...value, u.id] : value.filter((x) => x !== u.id))} />
                {unitLabel(u)}
              </label>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
