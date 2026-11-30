import { notFound } from "next/navigation";
import { Landmark } from "lucide-react";
import { getBuildingContext, hasFeature } from "@/server/context";
import { listFunds, listTransfers, listPayoutsAndAdjustments } from "@/server/services/fund.service";
import { listIncomes } from "@/server/services/expense.service";
import { formLookups } from "@/server/services/lookup.service";
import { PageHeader } from "@/components/shared/page-header";
import { toJsonSafe } from "@/server/json";
import { defaultRange } from "@/lib/ranges";
import { FundsView } from "./funds-view";
import type { LookupsDTO } from "@/features/shared/types";

export const metadata = { title: "صندوق‌ها و درآمدها" };

export default async function FundsPage({ params, searchParams }: { params: Promise<{ buildingId: string }>; searchParams: Promise<{ from?: string; to?: string; tab?: string; q?: string }> }) {
  const { buildingId } = await params;
  const sp = await searchParams;
  const ctx = await getBuildingContext(buildingId);
  if (!ctx.isStaff) notFound();
  const { from, to } = defaultRange(sp);
  const [funds, incomes, transfers, pa, lookups] = await Promise.all([listFunds(ctx, true), listIncomes(ctx, { from, to, q: sp.q }), listTransfers(ctx), listPayoutsAndAdjustments(ctx), formLookups(ctx)]);
  return (
    <div>
      <PageHeader title="صندوق‌ها و درآمدها" icon={<Landmark />} subtitle="حساب‌های مالی ساختمان، درآمدهای متفرقه و انتقال بین صندوق‌ها" />
      <FundsView
        buildingId={buildingId}
        tab={sp.tab ?? "funds"}
        funds={toJsonSafe(funds.map((f) => ({ id: f.id, name: f.name, type: f.type, bankName: f.bankName, accountNumber: f.accountNumber, isDefault: f.isDefault, isArchived: f.isArchived, balance: f.balance, openingBalance: f.openingBalance }))) as never}
        incomes={toJsonSafe(incomes.map((e) => ({ id: e.id, date: e.date, amount: e.amount, categoryId: e.categoryId, categoryName: e.category.name, fundId: e.fundId, fundName: e.fund.name, description: e.description }))) as never}
        transfers={toJsonSafe(transfers.map((t) => ({ id: t.id, date: t.date, amount: t.amount, from: t.fromFund.name, to: t.toFund.name, description: t.description }))) as never}
        payouts={toJsonSafe(pa.payouts.map((x) => ({ id: x.id, date: x.date, amount: x.amount, unit: x.unit.number, fund: x.fund.name, description: x.description }))) as never}
        adjustments={toJsonSafe(pa.adjustments.map((x) => ({ id: x.id, date: x.date, amount: x.amount, unit: x.unit.number, direction: x.direction, reason: x.reason }))) as never}
        lookups={toJsonSafe(lookups) as LookupsDTO}
        canWrite={ctx.access.canWrite && ctx.permissions.has("finance.write")}
        features={{ attachments: hasFeature(ctx, "attachments"), history: hasFeature(ctx, "history"), funds: hasFeature(ctx, "funds"), incomes: hasFeature(ctx, "incomes") }}
        from={from}
        to={to}
      />
    </div>
  );
}
