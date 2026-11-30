import { FileSpreadsheet } from "lucide-react";
import { getBuildingContext, hasFeature } from "@/server/context";
import { listCharges } from "@/server/services/charge.service";
import { formLookups } from "@/server/services/lookup.service";
import { PageHeader } from "@/components/shared/page-header";
import { toJsonSafe } from "@/server/json";
import { formatJalaliLong } from "@/lib/jalali";
import { defaultRange } from "@/lib/ranges";
import { ChargesView } from "./charges-view";
import type { LookupsDTO } from "@/features/shared/types";

export const metadata = { title: "شارژ و بدهی" };


export default async function ChargesPage({ params, searchParams }: { params: Promise<{ buildingId: string }>; searchParams: Promise<{ from?: string; to?: string; q?: string; categoryId?: string; payer?: string; unitId?: string; voided?: string }> }) {
  const { buildingId } = await params;
  const sp = await searchParams;
  const ctx = await getBuildingContext(buildingId);
  const { from, to } = defaultRange(sp);
  const [items, lookups] = await Promise.all([
    listCharges(ctx, { from, to, q: sp.q, categoryId: sp.categoryId, unitId: sp.unitId, payer: sp.payer === "OWNER" || sp.payer === "RESIDENT" ? sp.payer : undefined, includeVoided: sp.voided === "1" }),
    formLookups(ctx),
  ]);
  const total = items.filter((b) => b.status === "ACTIVE").reduce((s, b) => s + b.totalAmount, 0n);
  return (
    <div>
      <PageHeader title="شارژ و بدهی" icon={<FileSpreadsheet />} subtitle={`از ${formatJalaliLong(from)} تا ${formatJalaliLong(to)} — ${sp.categoryId ? "فیلتر شده" : "همه بدهی‌ها"}`} />
      <ChargesView
        buildingId={buildingId}
        items={toJsonSafe(items.map((b) => ({ id: b.id, date: b.date, totalAmount: b.totalAmount, payer: b.payer, status: b.status, categoryId: b.categoryId, categoryName: b.category.name, method: b.method, inputAmount: b.inputAmount, description: b.description, isPenalty: b.isPenalty, ruleId: b.ruleId, items: b.items.map((i) => ({ unitId: i.unitId, number: i.unit.number, amount: i.amount })) }))) as never}
        total={total.toString()}
        lookups={toJsonSafe(lookups) as LookupsDTO}
        canWrite={ctx.access.canWrite && ctx.permissions.has("finance.write")}
        isStaff={ctx.isStaff}
        features={{ history: hasFeature(ctx, "history"), attachments: hasFeature(ctx, "attachments"), penalties: hasFeature(ctx, "penalties") && ctx.building.penaltyEnabled, recurring: hasFeature(ctx, "recurringCharges") }}
        from={from}
        to={to}
        exportQuery={new URLSearchParams({ from, to, ...(sp.q ? { q: sp.q } : {}) }).toString()}
      />
    </div>
  );
}
