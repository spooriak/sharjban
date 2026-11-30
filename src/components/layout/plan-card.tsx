import Link from "next/link";
import { toPersianDigits } from "@/lib/digits";

export interface PlanInfo {
  planLabel: string;
  unitsUsed: number;
  unitLimit: number | null;
  daysRemaining: number | null;
  canWrite: boolean;
}

/** Subscription usage card at the bottom of the sidebar (Sightline "Growth plan" card). */
export function PlanCard({ buildingId, plan }: { buildingId: string; plan: PlanInfo }) {
  const pct = plan.unitLimit ? Math.min(100, Math.round((plan.unitsUsed / plan.unitLimit) * 100)) : null;
  return (
    <div className="rounded-[14px] border border-border bg-card p-3.5 shadow-card">
      <div className="flex items-center justify-between text-[13px]">
        <span className="font-bold">اشتراک {plan.planLabel}</span>
        {pct !== null && <span className="text-muted-foreground">٪{toPersianDigits(pct)}</span>}
      </div>
      {pct !== null && (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} /></div>
      )}
      <div className="mt-2 text-[12px] text-muted-foreground">
        {plan.unitLimit ? `${toPersianDigits(plan.unitsUsed)} از ${toPersianDigits(plan.unitLimit)} واحد` : `${toPersianDigits(plan.unitsUsed)} واحد`}
        {plan.daysRemaining !== null && (plan.daysRemaining >= 0 ? ` · ${toPersianDigits(plan.daysRemaining)} روز اعتبار` : " · منقضی شده")}
      </div>
      <Link href={`/b/${buildingId}/subscription`} className="mt-3 flex h-9 items-center justify-center rounded-[10px] bg-primary text-[13px] font-semibold text-primary-foreground hover:bg-primary/90">
        {plan.canWrite ? "ارتقای اشتراک" : "تمدید اشتراک"}
      </Link>
    </div>
  );
}
