import { buildingRoute } from "@/server/http/api";
import { AppError } from "@/server/errors";
import { requirePermission } from "@/server/context";
import { buildWorkbook, xlsxResponse, type SheetColumn } from "@/server/services/export.service";
import { listPayments } from "@/server/services/payment.service";
import { listCharges } from "@/server/services/charge.service";
import { listExpenses, listIncomes } from "@/server/services/expense.service";
import { unitLedger } from "@/server/services/statement.service";
import { unitsWithBalances } from "@/server/services/unit.service";
import { runReport, REPORTS, type ReportKey } from "@/server/services/report.service";
import { PAYMENT_STATUS_LABEL, PAYER_LABEL } from "@/lib/labels";
import { todayIso, jalaliMonthRange } from "@/lib/jalali";

const iso = (v: string | null) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);

export const GET = buildingRoute({}, async (req, { ctx, params }) => {
  const sp = req.nextUrl.searchParams;
  const from = iso(sp.get("from"));
  const to = iso(sp.get("to"));
  const q = sp.get("q") ?? undefined;
  let title = "";
  let columns: SheetColumn[] = [];
  let rows: Record<string, unknown>[] = [];
  let totals: Record<string, unknown> | undefined;

  switch (params.kind) {
    case "receipts": {
      requirePermission(ctx, ctx.isStaff ? "finance.read" : "payment.notice");
      const list = await listPayments(ctx, { from, to, q, unitId: sp.get("unitId") ?? undefined, status: (sp.get("status") as "APPROVED") ?? undefined });
      title = "دریافتی‌ها";
      columns = [{ header: "شماره رسید", key: "receipt", type: "number", width: 12 }, { header: "تاریخ", key: "date", type: "date" }, { header: "مبلغ", key: "amount", type: "money" }, { header: "واحد", key: "unit", width: 10 }, { header: "صندوق", key: "fund" }, { header: "وضعیت", key: "status", width: 14 }, { header: "کد پیگیری", key: "ref" }, { header: "توضیحات", key: "description", width: 50 }];
      rows = list.map((p) => ({ receipt: p.receiptNumber ?? "", date: p.date, amount: p.amount, unit: p.unit.number, fund: p.fund?.name ?? "", status: PAYMENT_STATUS_LABEL[p.status], ref: p.referenceCode ?? "", description: p.description ?? "" }));
      totals = { date: "مجموع", amount: list.filter((p) => p.status === "APPROVED").reduce((s, p) => s + p.amount, 0n) };
      break;
    }
    case "charges": {
      const list = await listCharges(ctx, { from, to, q, categoryId: sp.get("categoryId") ?? undefined });
      title = "شارژ و بدهی";
      columns = [{ header: "تاریخ", key: "date", type: "date" }, { header: "مبلغ", key: "amount", type: "money" }, { header: "تفکیک", key: "payer", width: 10 }, { header: "نوع", key: "category" }, { header: "واحدها", key: "units", width: 30 }, { header: "توضیحات", key: "description", width: 40 }];
      rows = list.map((b) => ({ date: b.date, amount: b.totalAmount, payer: PAYER_LABEL[b.payer], category: b.category.name, units: b.items.map((i) => i.unit.number).join("، "), description: b.description ?? "" }));
      totals = { date: "مجموع", amount: list.reduce((s, b) => s + b.totalAmount, 0n) };
      break;
    }
    case "expenses":
    case "incomes": {
      if (params.kind === "incomes" || !ctx.building.residentsCanViewExpenses) requirePermission(ctx, "finance.read");
      const list = params.kind === "expenses" ? await listExpenses(ctx, { from, to, q }) : await listIncomes(ctx, { from, to, q });
      title = params.kind === "expenses" ? "هزینه‌ها" : "درآمدها";
      columns = [{ header: "تاریخ", key: "date", type: "date" }, { header: "مبلغ", key: "amount", type: "money" }, { header: "نوع", key: "category" }, { header: "صندوق", key: "fund" }, { header: "توضیحات", key: "description", width: 50 }];
      rows = list.map((e) => ({ date: e.date, amount: e.amount, category: e.category.name, fund: e.fund.name, description: e.description ?? "" }));
      totals = { date: "مجموع", amount: list.reduce((s, e) => s + e.amount, 0n) };
      break;
    }
    case "statement": {
      const unitId = sp.get("unitId");
      if (!unitId) throw new AppError("BAD_REQUEST");
      const range = jalaliMonthRange(todayIso());
      const l = await unitLedger(ctx, unitId, from ?? range.from, to);
      title = `صورت حساب واحد ${l.unit.number}`;
      columns = [{ header: "تاریخ", key: "date", type: "date" }, { header: "شرح", key: "description", width: 45 }, { header: "بدهکار", key: "debit", type: "money" }, { header: "بستانکار", key: "credit", type: "money" }, { header: "مانده", key: "running", type: "money" }, { header: "تشخیص", key: "state", width: 10 }];
      const st = (v: bigint) => (v > 0n ? "بدهکار" : v < 0n ? "بستانکار" : "-");
      const abs = (v: bigint) => (v < 0n ? -v : v);
      rows = [
        { date: from ?? range.from, description: "مانده از قبل", debit: "", credit: "", running: abs(l.carried), state: st(l.carried) },
        ...l.rows.map((r) => ({ date: r.date, description: r.description, debit: r.amount > 0n ? r.amount : "", credit: r.amount < 0n ? -r.amount : "", running: abs(r.running), state: st(r.running) })),
      ];
      break;
    }
    case "units": {
      requirePermission(ctx, "units.read");
      const list = await unitsWithBalances(ctx);
      title = "واحدهای ساختمان";
      columns = [{ header: "پلاک", key: "number", width: 8 }, { header: "عنوان", key: "title" }, { header: "نفرات", key: "persons", type: "number", width: 8 }, { header: "متراژ", key: "area", width: 10 }, { header: "شارژ ثابت", key: "fixed", type: "money" }, { header: "مانده حساب", key: "balance", type: "money" }];
      rows = list.map((u) => ({ number: u.number, title: u.title ?? "", persons: u.residentsCount, area: u.area.toString(), fixed: u.fixedCharge, balance: u.balance }));
      break;
    }
    case "report": {
      requirePermission(ctx, "reports.read");
      const key = sp.get("key") as ReportKey;
      if (!REPORTS.some((r) => r.key === key)) throw new AppError("NOT_FOUND");
      const range = jalaliMonthRange(todayIso());
      const r = await runReport(ctx, key, from ?? range.from, to ?? todayIso());
      title = r.title;
      columns = r.columns.map((c) => ({ header: c.label, key: c.key, type: c.type }));
      rows = r.rows;
      totals = r.totals;
      break;
    }
    default:
      throw new AppError("NOT_FOUND");
  }
  const buf = await buildWorkbook(ctx, title, columns, rows, totals);
  return xlsxResponse(buf, `${title}-${todayIso()}`);
});
