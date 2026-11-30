import { notFound } from "next/navigation";
import { Settings } from "lucide-react";
import { termsFor } from "@/lib/terms";
import { getBuildingContext, hasFeature } from "@/server/context";
import { formLookups } from "@/server/services/lookup.service";
import { listBlocks, listCategories } from "@/server/services/fund.service";
import { listRules } from "@/server/services/charge.service";
import { listMembers } from "@/server/services/member.service";
import { PageHeader } from "@/components/shared/page-header";
import { toJsonSafe } from "@/server/json";
import { dateToIso } from "@/lib/jalali";
import { SettingsView } from "./settings-view";
import type { LookupsDTO } from "@/features/shared/types";

export const metadata = { title: "تنظیمات" };

export default async function SettingsPage({ params, searchParams }: { params: Promise<{ buildingId: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { buildingId } = await params;
  const sp = await searchParams;
  const ctx = await getBuildingContext(buildingId);
  if (!ctx.permissions.has("building.manage")) notFound();
  const [lookups, blocks, categories, rules, members] = await Promise.all([formLookups(ctx), listBlocks(ctx), listCategories(ctx, undefined, false), listRules(ctx), listMembers(ctx)]);
  const b = ctx.building;
  return (
    <div>
      <PageHeader title={`تنظیمات ${termsFor(ctx.building.kind).building}`} icon={<Settings />} subtitle={`مدیریت و شخصی‌سازی اطلاعات ${termsFor(ctx.building.kind).building} و تنظیمات`} />
      <SettingsView
        buildingId={buildingId}
        tab={sp.tab ?? "general"}
        canWrite={ctx.access.canWrite}
        features={{ recurring: hasFeature(ctx, "recurringCharges"), members: hasFeature(ctx, "members"), penalties: hasFeature(ctx, "penalties") }}
        building={{ name: b.name, address: b.address ?? "", currencyUnit: b.currencyUnit, roundingStep: b.roundingStep.toString(), areaWeightPercent: b.areaWeightPercent, startDate: dateToIso(b.startDate), lockedUntil: b.lockedUntil ? dateToIso(b.lockedUntil) : null, penaltyEnabled: b.penaltyEnabled, penaltyGraceDays: b.penaltyGraceDays, penaltyRateBps: b.penaltyRateBps, residentsCanViewExpenses: b.residentsCanViewExpenses }}
        blocks={blocks.map((x) => ({ id: x.id, number: x.number, title: x.title, units: x._count.units }))}
        categories={categories.map((c) => ({ id: c.id, name: c.name, kind: c.kind, systemKey: c.systemKey }))}
        rules={toJsonSafe(rules.map((r) => ({ id: r.id, name: r.name, categoryId: r.categoryId, categoryName: r.category.name, method: r.method, amount: r.amount, payer: r.payer, unitIds: r.unitIds, dayOfMonth: r.dayOfMonth, startPeriod: r.startPeriod, endPeriod: r.endPeriod, isActive: r.isActive, lastPeriod: r.batches[0]?.periodKey ?? null }))) as never}
        members={toJsonSafe(members.members.map((m) => ({ id: m.id, name: m.user.name, mobile: m.user.mobile, email: m.user.email, role: m.role, unitId: m.unitId, unitNumber: m.unit?.number ?? null, isActive: m.isActive, isSelf: m.userId === ctx.user.id, lastLoginAt: m.user.lastLoginAt }))) as never}
        invitations={toJsonSafe(members.invitations.map((i) => ({ id: i.id, name: i.name, mobile: i.mobile, email: i.email, role: i.role, expiresAt: i.expiresAt }))) as never}
        lookups={toJsonSafe(lookups) as LookupsDTO}
      />
    </div>
  );
}
