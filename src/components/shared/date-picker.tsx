"use client";
import * as React from "react";
import { CalendarDays } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { inputClass } from "@/components/ui/input";
import { JalaliCalendar } from "./jalali-calendar";
import { formatJalali, isoToJalali, parseJalaliInput, todayIso } from "@/lib/jalali";
import { cn } from "@/lib/utils";

/** Jalali date picker. Value is ISO "YYYY-MM-DD" (Gregorian) — the API wire format. */
export function DatePicker({ value, onChange, id, invalid, placeholder = "انتخاب تاریخ", className, minIso, clearable }: {
  value: string | null | undefined; onChange: (iso: string | null) => void; id?: string; invalid?: boolean; placeholder?: string; className?: string; minIso?: string; clearable?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  const [text, setText] = React.useState(value ? formatJalali(value) : "");
  const init = isoToJalali(value || todayIso());
  const [ym, setYm] = React.useState({ jy: init.jy, jm: init.jm });
  const [prevValue, setPrevValue] = React.useState(value);
  if (prevValue !== value) {
    // Sync local text/month with an externally changed value (render-phase adjustment).
    setPrevValue(value);
    setText(value ? formatJalali(value) : "");
    if (value) {
      const j = isoToJalali(value);
      setYm({ jy: j.jy, jm: j.jm });
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <div className={cn("relative", className)}>
        <input
          id={id}
          className={cn(inputClass, "pl-10 tabular")}
          aria-invalid={invalid || undefined}
          placeholder={placeholder}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            const iso = parseJalaliInput(e.target.value);
            if (iso) onChange(iso);
            else if (e.target.value.trim() === "" && clearable) onChange(null);
          }}
          onBlur={() => setText(value ? formatJalali(value) : "")}
        />
        <PopoverTrigger asChild>
          <button type="button" className="absolute inset-y-0 left-1 my-auto flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted" aria-label="انتخاب تاریخ">
            <CalendarDays className="size-4" />
          </button>
        </PopoverTrigger>
      </div>
      <PopoverContent className="w-72" align="end">
        <JalaliCalendar
          year={ym.jy}
          month={ym.jm}
          onMonthChange={(jy, jm) => setYm({ jy, jm })}
          selected={value}
          minIso={minIso}
          onSelect={(iso) => {
            onChange(iso);
            setOpen(false);
          }}
        />
        <div className="mt-2 flex justify-between border-t border-border pt-2 text-xs">
          <button type="button" className="text-primary hover:underline" onClick={() => { onChange(todayIso()); setOpen(false); }}>امروز</button>
          {clearable && <button type="button" className="text-muted-foreground hover:underline" onClick={() => { onChange(null); setOpen(false); }}>پاک کردن</button>}
        </div>
      </PopoverContent>
    </Popover>
  );
}
