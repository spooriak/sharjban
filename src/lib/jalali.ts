import { toGregorian, toJalaali, jalaaliMonthLength, isValidJalaaliDate } from "jalaali-js";
import { toLatinDigits, toPersianDigits } from "./digits";

export const JALALI_MONTHS = [
  "فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور",
  "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند",
] as const;

/** Week starts on Saturday in Iran. */
export const WEEKDAYS_SHORT = ["ش", "ی", "د", "س", "چ", "پ", "ج"] as const;

export type JalaliDate = { jy: number; jm: number; jd: number };

/**
 * ISO "YYYY-MM-DD" is the wire / storage format for calendar dates (Gregorian).
 * Dates are treated as calendar days in Iran; we use UTC components to avoid TZ drift.
 */
export function isoToJalali(iso: string): JalaliDate {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const r = toJalaali(y, m, d);
  return { jy: r.jy, jm: r.jm, jd: r.jd };
}

export function jalaliToIso(jy: number, jm: number, jd: number): string {
  const g = toGregorian(jy, jm, jd);
  return `${g.gy}-${String(g.gm).padStart(2, "0")}-${String(g.gd).padStart(2, "0")}`;
}

export function dateToIso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Parse ISO day into a Date at UTC midnight (matches Postgres DATE semantics in Prisma). */
export function isoToDate(iso: string): Date {
  return new Date(`${iso.slice(0, 10)}T00:00:00.000Z`);
}

/** Today's calendar date in Iran (Asia/Tehran) as ISO. */
export function todayIso(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tehran", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(now);
  return parts; // en-CA => YYYY-MM-DD
}

/** "1405/08/02" style (Persian digits by default). */
export function formatJalali(value: string | Date | null | undefined, opts: { latin?: boolean } = {}): string {
  if (!value) return "";
  const iso = typeof value === "string" ? value : dateToIso(value);
  const { jy, jm, jd } = isoToJalali(iso);
  const s = `${jy}/${String(jm).padStart(2, "0")}/${String(jd).padStart(2, "0")}`;
  return opts.latin ? s : toPersianDigits(s);
}

/** "۸ آبان ۱۴۰۵" */
export function formatJalaliLong(value: string | Date): string {
  const iso = typeof value === "string" ? value : dateToIso(value);
  const { jy, jm, jd } = isoToJalali(iso);
  return toPersianDigits(`${jd} ${JALALI_MONTHS[jm - 1]} ${jy}`);
}

export function formatJalaliDateTime(value: Date): string {
  const time = new Intl.DateTimeFormat("fa-IR", { timeZone: "Asia/Tehran", hour: "2-digit", minute: "2-digit", hour12: false }).format(value);
  const iso = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tehran", year: "numeric", month: "2-digit", day: "2-digit" }).format(value);
  return `${formatJalali(iso)} ${time}`;
}

/** Parse "1405/8/2" (any digits) into ISO, or null when invalid. */
export function parseJalaliInput(input: string): string | null {
  const m = toLatinDigits(input.trim()).match(/^(\d{4})[/\-.](\d{1,2})[/\-.](\d{1,2})$/);
  if (!m) return null;
  const [jy, jm, jd] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (!isValidJalaaliDate(jy, jm, jd)) return null;
  return jalaliToIso(jy, jm, jd);
}

export function monthLength(jy: number, jm: number): number {
  return jalaaliMonthLength(jy, jm);
}

/** Saturday-based weekday index (0 = Saturday … 6 = Friday) of a Jalali date. */
export function jalaliWeekday(jy: number, jm: number, jd: number): number {
  const d = isoToDate(jalaliToIso(jy, jm, jd));
  return (d.getUTCDay() + 1) % 7;
}

/** Period key for Jalali month: "1405-08". */
export function periodKey(jy: number, jm: number): string {
  return `${jy}-${String(jm).padStart(2, "0")}`;
}

export function parsePeriodKey(key: string): { jy: number; jm: number } {
  const [jy, jm] = key.split("-").map(Number);
  return { jy, jm };
}

export function addJalaliMonths(jy: number, jm: number, delta: number): { jy: number; jm: number } {
  const idx = jy * 12 + (jm - 1) + delta;
  return { jy: Math.floor(idx / 12), jm: (idx % 12) + 1 };
}

/** First and last ISO day of the Jalali month containing `iso`. */
export function jalaliMonthRange(iso: string): { from: string; to: string } {
  const { jy, jm } = isoToJalali(iso);
  return { from: jalaliToIso(jy, jm, 1), to: jalaliToIso(jy, jm, monthLength(jy, jm)) };
}

export function addDaysIso(iso: string, days: number): string {
  const d = isoToDate(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return dateToIso(d);
}

export function diffDaysIso(a: string, b: string): number {
  return Math.round((isoToDate(a).getTime() - isoToDate(b).getTime()) / 86_400_000);
}

/** "۵ روز قبل" style relative time. */
export function relativeTimeFa(date: Date, now: Date = new Date()): string {
  const sec = Math.max(0, Math.round((now.getTime() - date.getTime()) / 1000));
  if (sec < 60) return "لحظاتی قبل";
  const min = Math.floor(sec / 60);
  if (min < 60) return `${toPersianDigits(min)} دقیقه قبل`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${toPersianDigits(h)} ساعت قبل`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${toPersianDigits(d)} روز قبل`;
  const mo = Math.floor(d / 30);
  if (mo < 12) return `${toPersianDigits(mo)} ماه قبل`;
  return `${toPersianDigits(Math.floor(mo / 12))} سال قبل`;
}
