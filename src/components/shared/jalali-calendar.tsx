"use client";
import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { JALALI_MONTHS, WEEKDAYS_SHORT, addJalaliMonths, isoToJalali, jalaliToIso, jalaliWeekday, monthLength, todayIso } from "@/lib/jalali";
import { toPersianDigits } from "@/lib/digits";
import { cn } from "@/lib/utils";

export interface CalendarProps {
  /** Visible month */
  year: number;
  month: number;
  onMonthChange: (jy: number, jm: number) => void;
  selected?: string | null;
  onSelect?: (iso: string) => void;
  /** Dots / badges for days */
  marks?: Record<string, number>;
  size?: "sm" | "lg";
  minIso?: string;
}

export function JalaliCalendar({ year, month, onMonthChange, selected, onSelect, marks, size = "sm", minIso }: CalendarProps) {
  const len = monthLength(year, month);
  const offset = jalaliWeekday(year, month, 1);
  const today = todayIso();
  const cells: (number | null)[] = [...Array(offset).fill(null), ...Array.from({ length: len }, (_, i) => i + 1)];
  const go = (d: number) => {
    const r = addJalaliMonths(year, month, d);
    onMonthChange(r.jy, r.jm);
  };
  const cell = size === "lg" ? "h-14 text-base" : "h-9 text-sm";
  return (
    <div className="select-none" dir="rtl">
      <div className="mb-2 flex items-center justify-between">
        <button type="button" onClick={() => go(-1)} className="rounded-lg p-1.5 hover:bg-muted" aria-label="ماه قبل">
          <ChevronRight className="size-4" />
        </button>
        <div className="flex items-center gap-1 text-sm font-semibold">
          <select aria-label="ماه" className="rounded-md bg-transparent px-1 py-0.5 hover:bg-muted" value={month} onChange={(e) => onMonthChange(year, Number(e.target.value))}>
            {JALALI_MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </select>
          <select aria-label="سال" className="rounded-md bg-transparent px-1 py-0.5 hover:bg-muted" value={year} onChange={(e) => onMonthChange(Number(e.target.value), month)}>
            {Array.from({ length: 21 }, (_, i) => year - 10 + i).map((y) => <option key={y} value={y}>{toPersianDigits(y)}</option>)}
          </select>
        </div>
        <button type="button" onClick={() => go(1)} className="rounded-lg p-1.5 hover:bg-muted" aria-label="ماه بعد">
          <ChevronLeft className="size-4" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 border-b border-border pb-1 text-center text-xs text-muted-foreground">
        {WEEKDAYS_SHORT.map((d) => <div key={d}>{d}</div>)}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((d, i) => {
          if (!d) return <div key={`e${i}`} />;
          const iso = jalaliToIso(year, month, d);
          const isSel = selected === iso;
          const isToday = today === iso;
          const disabled = !!minIso && iso < minIso;
          const mark = marks?.[iso];
          return (
            <button
              key={iso}
              type="button"
              disabled={disabled}
              onClick={() => onSelect?.(iso)}
              className={cn(
                "relative flex items-center justify-center rounded-full tabular transition-colors disabled:opacity-30",
                cell,
                isSel ? "bg-primary text-primary-foreground" : isToday ? "ring-1 ring-primary text-primary" : "hover:bg-muted",
                (i % 7 === 6) && !isSel && "text-danger",
              )}
            >
              {toPersianDigits(d)}
              {mark ? <span className={cn("absolute bottom-1 size-1.5 rounded-full", isSel ? "bg-primary-foreground" : "bg-primary")} /> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function useCalendarMonth(initialIso?: string | null) {
  const init = isoToJalali(initialIso || todayIso());
  const [ym, setYm] = React.useState({ jy: init.jy, jm: init.jm });
  return { year: ym.jy, month: ym.jm, setMonth: (jy: number, jm: number) => setYm({ jy, jm }) };
}
