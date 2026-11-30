import { addJalaliMonths, isoToJalali, jalaliMonthRange, jalaliToIso, todayIso } from "./jalali";

/** Default list range (as in the reference): start of previous Jalali month → end of current month. */
export function defaultRange(sp: { from?: string; to?: string }) {
  const t = isoToJalali(todayIso());
  const prev = addJalaliMonths(t.jy, t.jm, -1);
  return { from: sp.from ?? jalaliToIso(prev.jy, prev.jm, 1), to: sp.to ?? jalaliMonthRange(todayIso()).to };
}
