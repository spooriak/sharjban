import { notFound } from "next/navigation";
import { ShoppingCart, Check, X } from "lucide-react";
import { getBuildingContext } from "@/server/context";
import { getWorkspaceSubscription } from "@/server/integrations/wordpress/subscriptions";
import { PageHeader } from "@/components/shared/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SUBSCRIPTION_PAYMENT_STATUS_LABEL, SUBSCRIPTION_STATUS_LABEL } from "@/lib/labels";
import { FEATURE_LABEL, PLAN_FEATURES, PLAN_LABEL, type Feature } from "@/lib/plans";
import { formatJalali, formatJalaliDateTime } from "@/lib/jalali";
import { toPersianDigits } from "@/lib/digits";
import { SyncButton } from "./sync-button";

export const metadata = { title: "اشتراک" };

const EVENT_LABEL: Record<string, string> = {
  "subscription.activated": "فعال‌سازی اشتراک", "subscription.renewed": "تمدید اشتراک", "subscription.plan_changed": "تغییر پلن",
  "subscription.cancelled": "لغو اشتراک", "subscription.expired": "پایان اعتبار", "subscription.suspended": "تعلیق اشتراک", "payment.refunded": "بازپرداخت وجه",
};

export default async function SubscriptionPage({ params }: { params: Promise<{ buildingId: string }> }) {
  const { buildingId } = await params;
  const ctx = await getBuildingContext(buildingId);
  if (!ctx.permissions.has("building.manage")) notFound();
  const sub = await getWorkspaceSubscription(ctx.building.workspaceId);
  const wp = process.env.WORDPRESS_URL;
  const renewPath = process.env.WORDPRESS_RENEW_PATH ?? "/my-account/subscriptions/";
  const a = ctx.access;
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <PageHeader title="اشتراک" icon={<ShoppingCart />} subtitle="خرید، تمدید و پرداخت اشتراک از طریق وب‌سایت انجام می‌شود و وضعیت آن به‌صورت خودکار همگام می‌گردد." />
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2 text-sm">
            <div className="text-lg font-bold">پلن {PLAN_LABEL[ctx.plan]} <Badge variant={a.canWrite ? "success" : "danger"}>{a.effectiveStatus === "NONE" ? "بدون اشتراک" : SUBSCRIPTION_STATUS_LABEL[a.effectiveStatus]}</Badge></div>
            {sub && <>
              <div>تاریخ شروع: {formatJalali(sub.startsAt)} — اعتبار تا: {sub.expiresAt ? formatJalali(sub.expiresAt) : "نامحدود"}{a.daysRemaining !== null && <span className={a.daysRemaining < 0 ? "text-danger" : "text-muted-foreground"}> ({a.daysRemaining >= 0 ? `${toPersianDigits(a.daysRemaining)} روز باقی‌مانده` : `${toPersianDigits(-a.daysRemaining)} روز گذشته`})</span>}</div>
              <div>وضعیت پرداخت: {SUBSCRIPTION_PAYMENT_STATUS_LABEL[sub.paymentStatus]}</div>
              <div className="text-xs text-muted-foreground">شناسه اشتراک وردپرس: <span dir="ltr">{sub.wpSubscriptionId ?? "—"}</span> — آخرین همگام‌سازی: {sub.lastSyncedAt ? formatJalaliDateTime(sub.lastSyncedAt) : "—"}</div>
            </>}
            {a.reason && <p className="text-warning">{a.reason} در این حالت اطلاعات قابل مشاهده است ولی ثبت و ویرایش امکان‌پذیر نیست.</p>}
          </div>
          <div className="flex flex-col gap-2">
            {wp && <Button asChild><a href={new URL(renewPath, wp).toString()} rel="noopener">{a.canWrite ? "ارتقا / تمدید در وب‌سایت" : "خرید / تمدید اشتراک"}</a></Button>}
            {sub?.wpUserId && <SyncButton buildingId={buildingId} />}
          </div>
        </div>
      </Card>
      <div className="grid gap-4 md:grid-cols-3">
        {(["free", "basic", "advanced"] as const).map((code) => (
          <Card key={code} className={`p-5 ${ctx.plan === code ? "border-primary ring-1 ring-primary" : ""}`}>
            <div className="mb-3 font-bold">{PLAN_LABEL[code]} {ctx.plan === code && <Badge variant="primary">پلن فعلی</Badge>}</div>
            <ul className="space-y-1.5 text-sm">
              {(Object.keys(FEATURE_LABEL) as Feature[]).map((f) => (
                <li key={f} className="flex items-center gap-2">{PLAN_FEATURES[code].has(f) ? <Check className="size-4 text-success" /> : <X className="size-4 text-muted-foreground" />}{FEATURE_LABEL[f]}</li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
      {sub && sub.events.length > 0 && (
        <Card className="overflow-hidden">
          <div className="border-b border-border p-4 font-bold">سابقه رویدادهای اشتراک</div>
          <ul className="divide-y divide-border">
            {sub.events.map((e) => <li key={e.id} className="flex justify-between gap-2 px-4 py-3 text-sm"><span>{EVENT_LABEL[e.type] ?? e.type}</span><span className="text-muted-foreground">{formatJalaliDateTime(e.occurredAt)}</span></li>)}
          </ul>
        </Card>
      )}
    </div>
  );
}
