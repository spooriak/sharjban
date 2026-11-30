import { notFound } from "next/navigation";
import { Building2, Store } from "lucide-react";
import { termsFor } from "@/lib/terms";
import { getBuildingContext } from "@/server/context";
import { listUnits } from "@/server/services/unit.service";
import { formLookups } from "@/server/services/lookup.service";
import { PageHeader } from "@/components/shared/page-header";
import { toJsonSafe } from "@/server/json";
import { toPersianDigits } from "@/lib/digits";
import { UnitsView } from "./units-view";
import type { LookupsDTO } from "@/features/shared/types";

export const metadata = { title: "واحدها" };

export default async function UnitsPage({ params, searchParams }: { params: Promise<{ buildingId: string }>; searchParams: Promise<{ q?: string; blockId?: string; occupancy?: string; archived?: string }> }) {
  const { buildingId } = await params;
  const sp = await searchParams;
  const ctx = await getBuildingContext(buildingId);
  if (!ctx.permissions.has("units.read")) notFound();
  const occ = sp.occupancy === "occupied" || sp.occupancy === "empty" ? sp.occupancy : "all";
  const [units, lookups] = await Promise.all([listUnits(ctx, { q: sp.q, blockId: sp.blockId, occupancy: occ, includeArchived: sp.archived === "1" }), formLookups(ctx)]);
  const t = termsFor(ctx.building.kind);
  const commercial = ctx.building.kind === "COMMERCIAL";
  return (
    <div>
      <PageHeader title={commercial ? t.units : "واحدهای ساختمان"} icon={commercial ? <Store /> : <Building2 />} subtitle={`تعداد ${t.unit}: ${toPersianDigits(units.filter((u) => !u.isArchived).length)}`} />
      <UnitsView
        buildingId={buildingId}
        units={toJsonSafe(units.map((u) => ({ id: u.id, number: u.number, title: u.title, businessName: u.businessName, activity: u.activity, residentsCount: u.residentsCount, area: u.area.toString(), fixedCharge: u.fixedCharge, isArchived: u.isArchived, block: u.block?.number ?? null, contacts: u.contacts.map((c) => ({ id: c.id, name: c.name, mobile: c.mobile, relation: c.relation, active: !!c.userId })) }))) as never}
        lookups={toJsonSafe(lookups) as LookupsDTO}
        canWrite={ctx.access.canWrite && ctx.permissions.has("units.write")}
        canInvite={ctx.access.canWrite && ctx.permissions.has("building.manage")}
        buildingName={ctx.building.name}
      />
    </div>
  );
}
