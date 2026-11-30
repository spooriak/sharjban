import { Receipt } from "lucide-react";
import { getBuildingContext, hasFeature } from "@/server/context";
import { listPayments } from "@/server/services/payment.service";
import { formLookups } from "@/server/services/lookup.service";
import { PageHeader } from "@/components/shared/page-header";
import { toJsonSafe } from "@/server/json";
import { formatJalaliLong } from "@/lib/jalali";
import { defaultRange } from "@/lib/ranges";
import { ReceiptsView } from "./receipts-view";
import { prisma } from "@/server/db";
import { isoToDate } from "@/lib/jalali";
import type { LookupsDTO } from "@/features/shared/types";

export const metadata = { title: "دریافتی‌ها" };

const STATUSES = ["PENDING", "APPROVED", "REJECTED", "VOIDED"] as const;

export default async function ReceiptsPage({ params, searchParams }: { params: Promise<{ buildingId: string }>; searchParams: Promise<{ from?: string; to?: string; q?: string; unitId?: string; status?: string; fundId?: string; notice?: string }> }) {
  const { buildingId } = await params;
  const sp = await searchParams;
  const ctx = await getBuildingContext(buildingId);
  const { from, to } = sp.status === "PENDING" ? { from: sp.from, to: sp.to } : defaultRange(sp);
  const status = STATUSES.find((s) => s === sp.status);
  const [items, lookups] = await Promise.all([listPayments(ctx, { from, to, q: sp.q, unitId: sp.unitId, status, fundId: sp.fundId }), formLookups(ctx)]);
  const total = items.filter((p) => p.status === "APPROVED").reduce((s, p) => s + p.amount, 0n);
  const grouped = await prisma.payment.groupBy({
    by: ["status"],
    where: {
      buildingId,
      ...(ctx.isStaff ? (sp.unitId ? { unitId: sp.unitId } : {}) : { unitId: { in: ctx.unitIds } }),
      ...(from || to ? { date: { ...(from ? { gte: isoToDate(from) } : {}), ...(to ? { lte: isoToDate(to) } : {}) } } : {}),
    },
    _count: true,
  });
  const counts = Object.fromEntries(grouped.map((g) => [g.status, g._count])) as Record<string, number>;
  return (
    <div>
      <PageHeader title="دریافتی‌ها" icon={<Receipt />} subtitle={from && to ? `از ${formatJalaliLong(from)} تا ${formatJalaliLong(to)} — ${sp.unitId ? "فیلتر واحد" : "همه واحدها"}` : "همه زمان‌ها"} />
      <ReceiptsView
        buildingId={buildingId}
        items={toJsonSafe(items.map((p) => ({ id: p.id, date: p.date, amount: p.amount, status: p.status, unitId: p.unitId, unitNumber: p.unit.number, unitTitle: p.unit.title, fundId: p.fundId, fundName: p.fund?.name ?? null, method: p.method, payer: p.payer, referenceCode: p.referenceCode, description: p.description, receiptNumber: p.receiptNumber, rejectReason: p.rejectReason, targetChargeItemId: p.targetChargeItemId }))) as never}
        total={total.toString()}
        lookups={toJsonSafe(lookups) as LookupsDTO}
        isStaff={ctx.isStaff}
        canWrite={ctx.access.canWrite && ctx.permissions.has("finance.write")}
        canNotice={ctx.access.canWrite && ctx.permissions.has("payment.notice")}
        features={{ history: hasFeature(ctx, "history"), attachments: hasFeature(ctx, "attachments"), excelImport: hasFeature(ctx, "excelImport") }}
        from={from}
        to={to}
        openNotice={sp.notice === "1"}
        counts={counts}
        exportQuery={new URLSearchParams({ ...(from ? { from } : {}), ...(to ? { to } : {}), ...(sp.q ? { q: sp.q } : {}), ...(status ? { status } : {}) }).toString()}
      />
    </div>
  );
}
