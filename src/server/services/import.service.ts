// Bulk import of receipts from .xlsx / .csv (all-or-nothing).
import ExcelJS from "exceljs";
import { prisma } from "@/server/db";
import { AppError } from "@/server/errors";
import type { BuildingContext } from "@/server/context";
import { parseJalaliInput } from "@/lib/jalali";
import { parseAmountInput, toRial } from "@/lib/money";
import { toLatinDigits } from "@/lib/digits";
import { createPayment } from "./payment.service";
import { audit } from "@/server/audit";

export const IMPORT_HEADERS = ["واحد", "مبلغ", "تاریخ", "کد پیگیری", "توضیحات"];
const MAX_ROWS = 2000;

export async function importTemplate() {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("دریافتی‌ها", { views: [{ rightToLeft: true }] });
  ws.addRow(IMPORT_HEADERS).font = { bold: true };
  ws.addRow(["1", 1000000, "1405/08/01", "123456", "شارژ آبان"]);
  ws.columns.forEach((c) => (c.width = 18));
  return Buffer.from(await wb.xlsx.writeBuffer());
}

function cellText(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "object" && v && "text" in v) return String((v as { text: unknown }).text);
  if (typeof v === "object" && v && "result" in v) return String((v as { result: unknown }).result);
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  return String(v).trim();
}

async function readRows(buf: Buffer, name: string): Promise<string[][]> {
  if (name.toLowerCase().endsWith(".csv")) {
    const text = buf.toString("utf8").replace(/^﻿/, "");
    return text.split(/\r?\n/).filter((l) => l.trim()).map((l) => l.split(",").map((c) => c.trim().replace(/^"|"$/g, "")));
  }
  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(buf as unknown as ArrayBuffer);
  } catch {
    throw new AppError("VALIDATION", "فایل اکسل قابل خواندن نیست. از قالب نمونه استفاده کنید.");
  }
  const ws = wb.worksheets[0];
  if (!ws) throw new AppError("VALIDATION", "فایل خالی است.");
  const rows: string[][] = [];
  ws.eachRow({ includeEmpty: false }, (row) => {
    const vals = (row.values as unknown[]).slice(1).map(cellText);
    rows.push(vals);
  });
  return rows;
}

export interface ImportRowError { row: number; message: string }

export async function importReceipts(ctx: BuildingContext, file: File, fundId: string, ip?: string) {
  if (file.size > 5 * 1024 * 1024) throw new AppError("VALIDATION", "حداکثر حجم فایل ۵ مگابایت است.");
  const fund = await prisma.fund.findFirst({ where: { id: fundId, buildingId: ctx.building.id, isArchived: false } });
  if (!fund) throw new AppError("VALIDATION", "صندوق انتخاب‌شده معتبر نیست.");
  const rows = await readRows(Buffer.from(await file.arrayBuffer()), file.name);
  const dataRows = rows.length && rows[0].some((c) => IMPORT_HEADERS.includes(c)) ? rows.slice(1) : rows;
  if (dataRows.length === 0) throw new AppError("VALIDATION", "هیچ ردیفی برای ورود یافت نشد.");
  if (dataRows.length > MAX_ROWS) throw new AppError("VALIDATION", `حداکثر ${MAX_ROWS} ردیف مجاز است.`);
  const units = await prisma.unit.findMany({ where: { buildingId: ctx.building.id, isArchived: false } });
  const byNumber = new Map(units.map((u) => [toLatinDigits(u.number), u.id]));

  const errors: ImportRowError[] = [];
  const parsed = dataRows.map((r, i) => {
    const rowNo = i + 2;
    const unitId = byNumber.get(toLatinDigits(r[0] ?? ""));
    const amt = parseAmountInput(r[1] ?? "");
    const date = /^\d{4}-\d{2}-\d{2}$/.test(r[2] ?? "") ? r[2] : parseJalaliInput(r[2] ?? "");
    if (!unitId) errors.push({ row: rowNo, message: `واحد «${r[0] ?? ""}» یافت نشد` });
    if (amt === null || amt <= 0n) errors.push({ row: rowNo, message: "مبلغ نامعتبر است" });
    if (!date) errors.push({ row: rowNo, message: "تاریخ نامعتبر است (مثال: ۱۴۰۵/۰۸/۰۱)" });
    return { unitId, amount: amt !== null ? toRial(amt, ctx.building.currencyUnit) : 0n, date: date ?? "", ref: (r[3] ?? "").slice(0, 100) || null, description: (r[4] ?? "").slice(0, 500) || null };
  });
  if (errors.length) return { imported: 0, errors };

  await prisma.$transaction(async (tx) => {
    for (const p of parsed) {
      await createPayment(ctx, { unitId: p.unitId!, fundId, amount: p.amount, date: p.date, method: "TRANSFER", payer: "RESIDENT", referenceCode: p.ref, description: p.description, targetChargeItemId: null }, ip, tx);
    }
    await audit(tx, ctx, { action: "payment.import", entityType: "payment", entityId: "bulk", after: { count: parsed.length, file: file.name } }, ip);
  }, { timeout: 120_000 });
  return { imported: parsed.length, errors: [] };
}
