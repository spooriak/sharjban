import { prisma } from "@/server/db";
import type { BuildingContext } from "@/server/context";
import { isoToDate, dateToIso } from "@/lib/jalali";
import { fundBalances, unitBalances } from "./ledger.service";

export type ReportKey = "receipts-by-block" | "income" | "expense" | "funds" | "unit-balances" | "journal" | "receipts-by-unit";

export const REPORTS: { key: ReportKey; title: string; description: string }[] = [
  { key: "receipts-by-block", title: "گزارش تجمیعی دریافتی از واحدها به تفکیک بلوک", description: "مشاهده لیست تجمیعی مبالغ دریافتی از واحدها" },
  { key: "receipts-by-unit", title: "گزارش تجمیعی دریافتی به تفکیک واحد", description: "جمع دریافتی‌های تایید شده هر واحد در بازه زمانی" },
  { key: "unit-balances", title: "گزارش مانده حساب واحدها", description: "بدهکاران و بستانکاران تا پایان بازه" },
  { key: "expense", title: "گزارش هزینه‌ها به تفکیک نوع", description: "جمع هزینه‌ها بر اساس نوع هزینه" },
  { key: "income", title: "گزارش درآمدها به تفکیک نوع", description: "جمع درآمدهای متفرقه بر اساس نوع درآمد" },
  { key: "funds", title: "گزارش موجودی صندوق‌ها", description: "ورودی، خروجی و موجودی هر صندوق در بازه" },
  { key: "journal", title: "دفتر روزنامه تراکنش‌ها", description: "تمام تراکنش‌های مالی ثبت‌شده در بازه" },
];

export interface ReportTable {
  title: string;
  columns: { key: string; label: string; type?: "money" | "date" | "number" | "text" }[];
  rows: Record<string, unknown>[];
  totals?: Record<string, unknown>;
}

export async function runReport(ctx: BuildingContext, key: ReportKey, from: string, to: string): Promise<ReportTable> {
  const b = ctx.building.id;
  const range = { gte: isoToDate(from), lte: isoToDate(to) };
  const meta = REPORTS.find((r) => r.key === key)!;
  switch (key) {
    case "receipts-by-block": {
      const payments = await prisma.payment.findMany({
        where: { buildingId: b, status: "APPROVED", date: range },
        select: { amount: true, date: true, unit: { select: { block: true } } },
      });
      const map = new Map<string, { number: number | null; title: string | null; amount: bigint; last: Date | null; count: number }>();
      for (const p of payments) {
        const k = p.unit.block?.id ?? "none";
        const r = map.get(k) ?? { number: p.unit.block?.number ?? null, title: p.unit.block?.title ?? null, amount: 0n, last: null, count: 0 };
        r.amount += p.amount;
        r.count++;
        if (!r.last || p.date > r.last) r.last = p.date;
        map.set(k, r);
      }
      const rows = [...map.values()].sort((a, c) => (a.number ?? 0) - (c.number ?? 0)).map((r) => ({ number: r.number ?? "—", title: r.title ?? "", amount: r.amount, last: r.last ? dateToIso(r.last) : null, count: r.count }));
      return {
        title: meta.title,
        columns: [
          { key: "number", label: "شماره بلوک", type: "number" }, { key: "title", label: "عنوان بلوک" },
          { key: "amount", label: "مبلغ", type: "money" }, { key: "last", label: "آخرین رسید", type: "date" }, { key: "count", label: "تعداد رسید", type: "number" },
        ],
        rows,
        totals: { number: "مجموع", amount: rows.reduce((s, r) => s + r.amount, 0n), count: rows.reduce((s, r) => s + r.count, 0) },
      };
    }
    case "receipts-by-unit": {
      const g = await prisma.payment.groupBy({ by: ["unitId"], where: { buildingId: b, status: "APPROVED", date: range }, _sum: { amount: true }, _count: true, _max: { date: true } });
      const units = await prisma.unit.findMany({ where: { buildingId: b } });
      const rows = g
        .map((x) => {
          const u = units.find((u2) => u2.id === x.unitId);
          return { number: u?.number ?? "", title: u?.title ?? "", amount: x._sum.amount ?? 0n, last: x._max.date ? dateToIso(x._max.date) : null, count: x._count };
        })
        .sort((a, c) => a.number.localeCompare(c.number, "fa", { numeric: true }));
      return {
        title: meta.title,
        columns: [{ key: "number", label: "واحد" }, { key: "title", label: "عنوان" }, { key: "amount", label: "مبلغ", type: "money" }, { key: "last", label: "آخرین رسید", type: "date" }, { key: "count", label: "تعداد", type: "number" }],
        rows,
        totals: { number: "مجموع", amount: rows.reduce((s, r) => s + r.amount, 0n), count: rows.reduce((s, r) => s + r.count, 0) },
      };
    }
    case "unit-balances": {
      const units = await prisma.unit.findMany({ where: { buildingId: b }, include: { contacts: { take: 1 } } });
      const bal = await unitBalances(prisma, b, { asOf: to });
      const rows = units
        .map((u) => {
          const v = bal.get(u.id) ?? 0n;
          return { number: u.number, title: u.title ?? u.contacts[0]?.name ?? "", debt: v > 0n ? v : 0n, credit: v < 0n ? -v : 0n, status: v > 0n ? "بدهکار" : v < 0n ? "بستانکار" : "تسویه" };
        })
        .sort((a, c) => a.number.localeCompare(c.number, "fa", { numeric: true }));
      return {
        title: meta.title,
        columns: [{ key: "number", label: "واحد" }, { key: "title", label: "عنوان" }, { key: "debt", label: "بدهی", type: "money" }, { key: "credit", label: "پیش‌پرداخت", type: "money" }, { key: "status", label: "وضعیت" }],
        rows,
        totals: { number: "مجموع", debt: rows.reduce((s, r) => s + r.debt, 0n), credit: rows.reduce((s, r) => s + r.credit, 0n) },
      };
    }
    case "expense":
    case "income": {
      const where = { buildingId: b, status: "ACTIVE" as const, date: range };
      const g = key === "expense"
        ? await prisma.expense.groupBy({ by: ["categoryId"], where, _sum: { amount: true }, _count: true })
        : await prisma.income.groupBy({ by: ["categoryId"], where, _sum: { amount: true }, _count: true });
      const cats = await prisma.category.findMany({ where: { buildingId: b } });
      const total = g.reduce((s, x) => s + (x._sum.amount ?? 0n), 0n);
      const rows = g.map((x) => {
        const amount = x._sum.amount ?? 0n;
        const pct = total > 0n ? Number((amount * 10000n) / total) / 100 : 0;
        return { name: cats.find((c) => c.id === x.categoryId)?.name ?? "—", count: x._count, amount, percent: `${pct.toLocaleString("fa-IR")}٪` };
      }).sort((a, c) => (c.amount > a.amount ? 1 : -1));
      return {
        title: meta.title,
        columns: [{ key: "name", label: key === "expense" ? "نوع هزینه" : "نوع درآمد" }, { key: "count", label: "تعداد", type: "number" }, { key: "amount", label: "مبلغ", type: "money" }, { key: "percent", label: "سهم" }],
        rows,
        totals: { name: "مجموع", amount: total, count: rows.reduce((s, r) => s + r.count, 0) },
      };
    }
    case "funds": {
      const funds = await prisma.fund.findMany({ where: { buildingId: b }, orderBy: { createdAt: "asc" } });
      const closing = await fundBalances(prisma, b, { asOf: to });
      const rows = [];
      for (const f of funds) {
        const opening = (await prisma.ledgerEntry.aggregate({ where: { buildingId: b, account: "FUND", fundId: f.id, date: { lt: isoToDate(from) } }, _sum: { amount: true } }))._sum.amount ?? 0n;
        const inflow = (await prisma.ledgerEntry.aggregate({ where: { buildingId: b, account: "FUND", fundId: f.id, date: range, amount: { gt: 0n } }, _sum: { amount: true } }))._sum.amount ?? 0n;
        const outflow = (await prisma.ledgerEntry.aggregate({ where: { buildingId: b, account: "FUND", fundId: f.id, date: range, amount: { lt: 0n } }, _sum: { amount: true } }))._sum.amount ?? 0n;
        rows.push({ name: f.name, opening, inflow, outflow: -outflow, closing: closing.get(f.id) ?? 0n });
      }
      return {
        title: meta.title,
        columns: [{ key: "name", label: "صندوق" }, { key: "opening", label: "موجودی ابتدای بازه", type: "money" }, { key: "inflow", label: "ورودی", type: "money" }, { key: "outflow", label: "خروجی", type: "money" }, { key: "closing", label: "موجودی پایان بازه", type: "money" }],
        rows,
        totals: { name: "مجموع", opening: rows.reduce((s, r) => s + r.opening, 0n), inflow: rows.reduce((s, r) => s + r.inflow, 0n), outflow: rows.reduce((s, r) => s + r.outflow, 0n), closing: rows.reduce((s, r) => s + r.closing, 0n) },
      };
    }
    case "journal": {
      const entries = await prisma.ledgerEntry.findMany({
        where: { buildingId: b, date: range },
        include: { unit: { select: { number: true } }, fund: { select: { name: true } } },
        orderBy: [{ date: "asc" }, { createdAt: "asc" }],
        take: 5000,
      });
      const rows = entries.map((e) => ({
        date: dateToIso(e.date),
        account: e.account === "UNIT" ? `واحد ${e.unit?.number ?? ""}` : e.fund?.name ?? "",
        description: e.description,
        debit: e.amount > 0n ? e.amount : 0n,
        credit: e.amount < 0n ? -e.amount : 0n,
      }));
      return {
        title: meta.title,
        columns: [{ key: "date", label: "تاریخ", type: "date" }, { key: "account", label: "حساب" }, { key: "description", label: "شرح" }, { key: "debit", label: "افزایش (بدهکار/ورودی)", type: "money" }, { key: "credit", label: "کاهش (بستانکار/خروجی)", type: "money" }],
        rows,
      };
    }
  }
}
