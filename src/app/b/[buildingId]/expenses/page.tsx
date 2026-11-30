import { notFound } from "next/navigation";
import { Wallet } from "lucide-react";
import { getBuildingContext, hasFeature } from "@/server/context";
import { listExpenses } from "@/server/services/expense.service";
import { formLookups } from "@/server/services/lookup.service";
import { PageHeader } from "@/components/shared/page-header";
import { toJsonSafe } from "@/server/json";
import { formatJalaliLong } from "@/lib/jalali";
import { defaultRange } from "@/lib/ranges";
import { ExpensesView } from "./expenses-view";
import type { LookupsDTO } from "@/features/shared/types";

export const metadata = { title: "هزینه‌ها" };

export default async function ExpensesPage({ params, searchParams }: { params: Promise<{ buildingId: string }>; searchParams: Promise<{ from?: string; to?: string; q?: string; categoryId?: string; fundId?: string }> }) {
  const { buildingId } = await params;
  const sp = await searchParams;
  const ctx = await getBuildingContext(buildingId);
  if (!ctx.isStaff && !ctx.building.residentsCanViewExpenses) notFound();
  const { from, to } = defaultRange(sp);
  const [items, lookups] = await Promise.all([listExpenses(ctx, { from, to, q: sp.q, categoryId: sp.categoryId, fundId: sp.fundId }), formLookups(ctx)]);
  const total = items.reduce((s, e) => s + e.amount, 0n);
  return (
    <div>
      <PageHeader title="هزینه‌ها" icon={<Wallet />} subtitle={`از ${formatJalaliLong(from)} تا ${formatJalaliLong(to)} — همه هزینه‌ها`} />
      <ExpensesView
        buildingId={buildingId}
        items={toJsonSafe(items.map((e) => ({ id: e.id, date: e.date, amount: e.amount, categoryId: e.categoryId, categoryName: e.category.name, fundId: e.fundId, fundName: e.fund.name, description: e.description, chargeBatchId: e.chargeBatch?.status === "ACTIVE" ? e.chargeBatch.id : null }))) as never}
        total={total.toString()}
        lookups={toJsonSafe(lookups) as LookupsDTO}
        isStaff={ctx.isStaff}
        canWrite={ctx.access.canWrite && ctx.permissions.has("finance.write")}
        features={{ history: hasFeature(ctx, "history"), attachments: hasFeature(ctx, "attachments") }}
        from={from}
        to={to}
        exportQuery={new URLSearchParams({ from, to, ...(sp.q ? { q: sp.q } : {}) }).toString()}
      />
    </div>
  );
}
