const FA = "۰۱۲۳۴۵۶۷۸۹";
const AR = "٠١٢٣٤٥٦٧٨٩";

/** Convert Persian/Arabic digits to Latin digits (for parsing user input). */
export function toLatinDigits(input: string): string {
  return input.replace(/[۰-۹٠-٩]/g, (d) => {
    const fa = FA.indexOf(d);
    return String(fa >= 0 ? fa : AR.indexOf(d));
  });
}

/** Convert Latin digits to Persian digits (for display). */
export function toPersianDigits(input: string | number | bigint): string {
  return String(input).replace(/\d/g, (d) => FA[Number(d)]);
}
