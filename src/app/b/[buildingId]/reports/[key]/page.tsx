import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Download } from "lucide-react";
import { getBuildingContext } from "@/server/context";
import { REPORTS, runReport, type ReportKey } from "@/server/services/report.service";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TBody, TD, TFoot, TH, THead, TR } from "@/components/ui/table";
import { FilterBar } from "@/components/shared/filter-bar";
import { EmptyState } from "@/components/shared/empty-state";
import { PrintButton } from "../../dashboard/dashboard-client";
import { formatJalali, formatJalaliLong, jalaliMonthRange, todayIso } from "@/lib/jalali";
import { formatMoney } from "@/lib/money";
import { toPersianDigits } from "@/lib/digits";

export default async function ReportPage({ params, searchParams }: { params: Promise<{ buildingId: string; key: string }>; searchParams: Promise<{ from?: string; to?: string }> }) {
  const { buildingId, key } = await params;
  const sp = await searchParams;
  const ctx = await getBuildingContext(buildingId);
  if (!ctx.permissions.has("reports.read") || !REPORTS.some((r) => r.key === key)) notFound();
  const from = sp.from ?? jalaliMonthRange(todayIso()).from;
  const to = sp.to ?? todayIso();
  const r = await runReport(ctx, key as ReportKey, from, to);
  const unit = ctx.building.currencyUnit;
  const cell = (type: string | undefined, v: unknown) => {
    if (v === null || v === undefined || v === "") return "";
    if (type === "money") return formatMoney(typeof v === "bigint" ? v : BigInt(String(v)), unit, false);
    if (type === "date") return formatJalali(String(v));
    return toPersianDigits(String(v));
  };
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="icon" className="no-print"><Link href={`/b/${buildingId}/reports`} aria-label="بازگشت"><ArrowRight /></Link></Button>
          <div><h1 className="text-lg font-bold">{r.title}</h1><p className="text-sm text-muted-foreground">از {formatJalaliLong(from)} تا {formatJalaliLong(to)} — مبالغ به {unit === "RIAL" ? "ریال" : "تومان"}</p></div>
        </div>
        <div className="flex gap-2 no-print">
          <PrintButton label="خروجی PDF" />
          <Button asChild variant="outline" size="sm"><a href={`/api/buildings/${buildingId}/export/report?key=${key}&from=${from}&to=${to}`}><Download />خروجی اکسل</a></Button>
        </div>
      </div>
      <Card className="overflow-hidden print-area">
        <FilterBar search={false} defaultFrom={from} defaultTo={to} />
        {r.rows.length === 0 ? <EmptyState /> : (
          <Table>
            <THead><TR>{r.columns.map((c) => <TH key={c.key}>{c.label}</TH>)}</TR></THead>
            <TBody>{r.rows.map((row, i) => <TR key={i}>{r.columns.map((c) => <TD key={c.key} className={c.type === "money" || c.type === "number" || c.type === "date" ? "tabular" : ""}>{cell(c.type, row[c.key])}</TD>)}</TR>)}</TBody>
            {r.totals && <TFoot><TR>{r.columns.map((c) => <TD key={c.key} className="tabular">{cell(c.type, r.totals![c.key])}</TD>)}</TR></TFoot>}
          </Table>
        )}
      </Card>
    </div>
  );
}
