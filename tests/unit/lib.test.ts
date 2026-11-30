import { describe, expect, it } from "vitest";
import { formatJalali, parseJalaliInput, jalaliToIso, isoToJalali, jalaliWeekday, addJalaliMonths } from "@/lib/jalali";
import { formatMoney, parseAmountInput, amountInWordsToman, toRial, fromRial } from "@/lib/money";
import { numberToWordsFa } from "@/lib/words-fa";
import { toLatinDigits, toPersianDigits } from "@/lib/digits";

describe("jalali", () => {
  it("converts both ways", () => {
    expect(jalaliToIso(1405, 8, 8)).toBe("2026-10-30");
    expect(isoToJalali("2026-10-30")).toEqual({ jy: 1405, jm: 8, jd: 8 });
    expect(formatJalali("2026-10-30", { latin: true })).toBe("1405/08/08");
    expect(formatJalali("2026-10-30")).toBe("۱۴۰۵/۰۸/۰۸");
  });
  it("parses user input with Persian digits", () => {
    expect(parseJalaliInput("۱۴۰۵/۸/۲")).toBe("2026-10-24");
    expect(parseJalaliInput("1405/13/01")).toBeNull();
    expect(parseJalaliInput("abc")).toBeNull();
  });
  it("computes Saturday-based weekday (1 Aban 1405 is a Friday → 6, as in screenshot 19)", () => {
    expect(jalaliWeekday(1405, 8, 1)).toBe(6);
  });
  it("adds months across years", () => {
    expect(addJalaliMonths(1405, 12, 1)).toEqual({ jy: 1406, jm: 1 });
    expect(addJalaliMonths(1405, 1, -1)).toEqual({ jy: 1404, jm: 12 });
  });
});

describe("money", () => {
  it("formats Rial and Toman with Persian digits", () => {
    expect(formatMoney(162_588_200n)).toBe("۱۶۲,۵۸۸,۲۰۰ ریال");
    expect(formatMoney(12_000_000n, "TOMAN")).toBe("۱,۲۰۰,۰۰۰ تومان");
    expect(formatMoney(15n, "TOMAN")).toBe("۱٫۵ تومان");
  });
  it("parses amounts with Persian digits and separators", () => {
    expect(parseAmountInput("۱۲,۰۰۰,۰۰۰")).toBe(12_000_000n);
    expect(parseAmountInput("12.5")).toBeNull();
    expect(parseAmountInput("-5")).toBeNull();
  });
  it("converts units exactly", () => {
    expect(toRial(1200n, "TOMAN")).toBe(12000n);
    expect(fromRial(12000n, "TOMAN")).toBe(1200n);
  });
  it("spells amounts like the reference UI", () => {
    expect(amountInWordsToman(12_000_000n)).toBe("یک میلیون و دویست هزار تومان");
    expect(amountInWordsToman(500_000n)).toBe("پنجاه هزار تومان");
    expect(amountInWordsToman(0n)).toBe("صفر تومان");
    expect(numberToWordsFa(1_000_000_000n)).toBe("یک میلیارد");
    expect(numberToWordsFa(115n)).toBe("یکصد و پانزده");
  });
});

describe("digits", () => {
  it("round-trips", () => {
    expect(toLatinDigits("۰۹۱۵٣")).toBe("09153");
    expect(toPersianDigits("1405")).toBe("۱۴۰۵");
  });
});
