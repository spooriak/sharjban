// Shared Zod building blocks (server-side API schemas). Error messages are Persian.
import { z } from "zod";
import { toLatinDigits } from "./digits";

export const zId = z.string().min(1, "شناسه الزامی است").max(64);

/** Money in Rial as a digit string → bigint (> 0). */
export const zAmount = z
  .union([z.string(), z.number()])
  .transform((v) => toLatinDigits(String(v)).replace(/[,\s]/g, ""))
  .refine((v) => /^\d{1,18}$/.test(v), "مبلغ نامعتبر است")
  .transform((v) => BigInt(v))
  .refine((v) => v > 0n, "مبلغ باید بیشتر از صفر باشد");

/** Money in Rial (>= 0). */
export const zAmountOrZero = z
  .union([z.string(), z.number()])
  .transform((v) => toLatinDigits(String(v)).replace(/[,\s]/g, ""))
  .refine((v) => /^\d{1,18}$/.test(v), "مبلغ نامعتبر است")
  .transform((v) => BigInt(v));

export const zIsoDate = z
  .string({ error: "تاریخ الزامی است" })
  .regex(/^\d{4}-\d{2}-\d{2}$/, "تاریخ نامعتبر است")
  .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)), "تاریخ نامعتبر است");

export const zMobile = z
  .string()
  .transform((v) => toLatinDigits(v).replace(/[\s-]/g, "").replace(/^\+98/, "0").replace(/^98(?=9\d{9}$)/, "0"))
  .refine((v) => /^09\d{9}$/.test(v), "شماره موبایل باید با ۰۹ شروع شود و ۱۱ رقم باشد");

export const zText = (max: number, label = "متن") =>
  z
    .string()
    .trim()
    .max(max, `${label} حداکثر ${max} کاراکتر است`)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null));

export const zRequiredText = (max: number, label: string) =>
  z.string({ error: `${label} الزامی است` }).trim().min(1, `${label} الزامی است`).max(max, `${label} حداکثر ${max} کاراکتر است`);

export const zDecimal2 = z
  .union([z.string(), z.number()])
  .transform((v) => toLatinDigits(String(v)).trim())
  .refine((v) => /^\d{1,8}(\.\d{1,2})?$/.test(v), "عدد نامعتبر است (حداکثر دو رقم اعشار)");

export const zInt = (min = 0, max = 1_000_000) =>
  z.coerce.number({ error: "عدد نامعتبر است" }).int("عدد صحیح وارد کنید").min(min).max(max);

export const zDateRange = z.object({
  from: zIsoDate.optional(),
  to: zIsoDate.optional(),
});
