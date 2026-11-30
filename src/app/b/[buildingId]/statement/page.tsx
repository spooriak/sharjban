import { BookOpen } from "lucide-react";
import { getBuildingContext } from "@/server/context";
import { statementSummary, unitLedger, unitSettlement } from "@/server/services/statement.service";
import { formLookups } from "@/server/services/lookup.service";
import { PageHeader } from "@/components/shared/page-header";
import { formatMoney } from "@/lib/money";
import { jalaliMonthRange, todayIso, dateToIso } from "@/lib/jalali";
import { hasFeature } from "@/server/context";
import { StatementView } from "./statement-view";
import { toJsonSafe } from "@/server/json";
import type { LookupsDTO } from "@/features/shared/types";

export const metadata = { title: "صورت وضعیت" };

export default async function StatementPage({ params, searchParams }: { params: Promise<{ buildingId: string }>; searchParams: Promise<{ unit?: string; q?: string; from?: string; to?: string }> }) {
  const { buildingId } = await params;
  const sp = await searchParams;
  const ctx = await getBuildingContext(buildingId);
  const summary = await statementSummary(ctx, sp.q);
  const unitId = sp.unit ?? (!ctx.isStaff ? summary.rows[0]?.id : undefined);
  const start = dateToIso(ctx.building.startDate);
  const defaultFrom = jalaliMonthRange(todayIso()).from;
  const from = sp.from ?? (defaultFrom < start ? start : defaultFrom);
  const to = sp.to ?? todayIso();
  const [ledger, settlement, lookups] = await Promise.all([
    unitId ? unitLedger(ctx, unitId, from, to) : null,
    unitId ? unitSettlement(ctx, unitId) : null,
    formLookups(ctx),
  ]);
  const unit = ctx.building.currencyUnit;
  return (
    <div>
      <PageHeader
        title="صورت وضعیت"
        icon={<BookOpen />}
        subtitle={ctx.isStaff ? <>جمع بدهی: <span className="text-danger">{formatMoney(summary.totalDebt, unit)}</span> — جمع پیش‌پرداخت: <span className="text-success">{formatMoney(summary.totalPrepaid, unit)}</span></> : undefined}
      />
      <StatementView
        buildingId={buildingId}
        isStaff={ctx.isStaff}
        canWrite={ctx.access.canWrite && ctx.permissions.has("finance.write")}
        attachmentsEnabled={hasFeature(ctx, "attachments")}
        rows={toJsonSafe(summary.rows) as never}
        selectedId={unitId ?? null}
        from={from}
        to={to}
        ledger={ledger ? (toJsonSafe({ unit: { id: ledger.unit.id, number: ledger.unit.number, title: ledger.unit.title }, carried: ledger.carried, rows: ledger.rows, closing: ledger.closing, totalBalance: ledger.totalBalance }) as never) : null}
        settlement={settlement ? (toJsonSafe({ items: settlement.items, unappliedCredit: settlement.unappliedCredit }) as never) : null}
        lookups={toJsonSafe(lookups) as LookupsDTO}
      />
    </div>
  );
}
