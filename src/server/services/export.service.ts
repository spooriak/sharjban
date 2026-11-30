import ExcelJS from "exceljs";
import type { BuildingContext } from "@/server/context";
import { formatJalali } from "@/lib/jalali";
import { CURRENCY_LABEL, fromRial } from "@/lib/money";

export interface SheetColumn { header: string; key: string; type?: "money" | "date" | "text" | "number"; width?: number }

/** Build an RTL .xlsx workbook. Money columns are exported in the building's display unit as numbers. */
export async function buildWorkbook(ctx: BuildingContext, title: string, columns: SheetColumn[], rows: Record<string, unknown>[], totals?: Record<string, unknown>) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Building Finance";
  wb.created = new Date();
  const ws = wb.addWorksheet(title.slice(0, 31).replace(/[\\/?*[\]:]/g, " "), { views: [{ rightToLeft: true, state: "frozen", ySplit: 2 }] });
  const unit = ctx.building.currencyUnit;
  ws.addRow([`${ctx.building.name} — ${title}`]).font = { bold: true, size: 13 };
  ws.mergeCells(1, 1, 1, Math.max(columns.length, 1));
  const header = ws.addRow(columns.map((c) => (c.type === "money" ? `${c.header} (${CURRENCY_LABEL[unit]})` : c.header)));
  header.font = { bold: true };
  header.eachCell((cell) => { cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE6F4F1" } }; });
  const conv = (c: SheetColumn, v: unknown) => {
    if (v === null || v === undefined) return "";
    if (c.type === "money") return Number(fromRial(typeof v === "bigint" ? v : BigInt(String(v)), unit));
    if (c.type === "date") return v instanceof Date ? formatJalali(v, { latin: true }) : formatJalali(String(v), { latin: true });
    if (typeof v === "bigint") return Number(v);
    return v as string | number;
  };
  for (const r of rows) ws.addRow(columns.map((c) => conv(c, r[c.key])));
  if (totals) ws.addRow(columns.map((c) => conv(c, totals[c.key]))).font = { bold: true };
  columns.forEach((c, i) => {
    const col = ws.getColumn(i + 1);
    col.width = c.width ?? (c.type === "money" ? 18 : c.type === "date" ? 13 : 24);
    if (c.type === "money") col.numFmt = "#,##0";
  });
  return Buffer.from(await wb.xlsx.writeBuffer());
}

export function xlsxResponse(buf: Buffer, filename: string) {
  return new Response(new Uint8Array(buf), {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="export.xlsx"; filename*=UTF-8''${encodeURIComponent(filename)}.xlsx`,
      "cache-control": "private, no-store",
    },
  });
}
