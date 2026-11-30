import Link from "next/link";
import { redirect } from "next/navigation";
import { Building2, Store, ChevronLeft, LogOut, Shield } from "lucide-react";
import { getSessionUser } from "@/server/auth/session";
import { listUserBuildings, userWorkspaces } from "@/server/services/building.service";
import { evaluateAccess } from "@/server/subscription-policy";
import { ROLE_LABEL, SUBSCRIPTION_STATUS_LABEL } from "@/lib/labels";
import { toPersianDigits } from "@/lib/digits";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { roleLabel } from "@/lib/terms";
import { CreateBuildingForm } from "./create-building-form";
import { ThemeToggle } from "@/components/layout/theme-toggle";

export const metadata = { title: "ساختمان‌های من" };

export default async function BuildingsPage({ searchParams }: { searchParams: Promise<{ create?: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/buildings");
  const sp = await searchParams;
  const [items, workspaces] = await Promise.all([listUserBuildings(user), userWorkspaces(user)]);
  if (items.length === 1 && !sp.create && workspaces.length === 0) redirect(`/b/${items[0].buildingId}/dashboard`);
  const ws = workspaces[0];
  const access = ws ? evaluateAccess(ws.subscription ? { status: ws.subscription.status, expiresAt: ws.subscription.expiresAt, planCode: ws.subscription.planCode } : null) : null;
  const wpUrl = process.env.WORDPRESS_URL;
  // Workspace a new building would go into (same rule as createBuilding): a paid subscription fixes the kind.
  const target = workspaces.find((w) => w._count.buildings === 0 && w.subscription && evaluateAccess({ status: w.subscription.status, expiresAt: w.subscription.expiresAt, planCode: w.subscription.planCode }).canWrite);
  const lockedKind = target?.subscription?.wpSubscriptionId && target.subscription.planCode !== "free" ? target.subscription.buildingKind : null;
  const sections = (["RESIDENTIAL", "COMMERCIAL"] as const).map((kind) => ({ kind, items: items.filter((m) => m.kind === kind) })).filter((x) => x.items.length > 0);

  return (
    <main className="mx-auto max-w-3xl p-4 md:p-8">
      <div className="mb-6 flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">ساختمان‌های من</h1>
          <p className="text-sm text-muted-foreground">{user.name}</p>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          {user.isPlatformAdmin && <Button asChild variant="outline" size="sm"><Link href="/admin"><Shield />مدیریت سامانه</Link></Button>}
          <form action="/api/auth/logout" method="post"><Button type="submit" variant="outline" size="sm"><LogOut />خروج</Button></form>
        </div>
      </div>

      {ws && (
        <Card className="mb-5 flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
          <div>
            وضعیت اشتراک: <Badge variant={access?.canWrite ? "success" : "danger"}>{ws.subscription ? SUBSCRIPTION_STATUS_LABEL[access?.effectiveStatus === "NONE" ? "EXPIRED" : (access?.effectiveStatus ?? "EXPIRED")] : "بدون اشتراک"}</Badge>
            {access?.daysRemaining != null && <span className="mr-2 text-muted-foreground">({access.daysRemaining >= 0 ? `${toPersianDigits(access.daysRemaining)} روز باقی‌مانده` : `${toPersianDigits(-access.daysRemaining)} روز گذشته`})</span>}
          </div>
          {wpUrl && !access?.canWrite && <Button asChild size="sm"><a href={wpUrl} rel="noopener">خرید / تمدید اشتراک</a></Button>}
        </Card>
      )}

      {items.length === 0 && <Card><p className="p-6 text-center text-sm text-muted-foreground">هنوز عضو هیچ ساختمانی نیستید.</p></Card>}
      {sections.map((sec) => {
        const Icon = sec.kind === "COMMERCIAL" ? Store : Building2;
        return (
          <section key={sec.kind} className="mb-5" data-kind={sec.kind === "COMMERCIAL" ? "commercial" : undefined}>
            <h2 className="mb-2 flex items-center gap-2 text-sm font-bold text-muted-foreground"><Icon className="size-4 text-primary" />{sec.kind === "COMMERCIAL" ? "بخش تجاری" : "بخش مسکونی"}</h2>
            <Card className="divide-y divide-border">
              {sec.items.map((m, i) => (
                <Link key={`${m.buildingId}-${i}`} href={`/b/${m.buildingId}/dashboard`} className="flex items-center gap-3 p-4 hover:bg-muted/50">
                  <span className="flex size-11 items-center justify-center rounded-xl bg-primary-soft text-primary-soft-foreground"><Icon className="size-5" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{m.buildingName}</span>
                    <span className="block text-xs text-muted-foreground">{roleLabel(m.role, sec.kind, ROLE_LABEL)}{m.unitNumber ? ` — ${sec.kind === "COMMERCIAL" ? "واحد تجاری" : "واحد"} ${toPersianDigits(m.unitNumber)}` : ""}</span>
                  </span>
                  <ChevronLeft className="size-5 text-muted-foreground" />
                </Link>
              ))}
            </Card>
          </section>
        );
      })}

      {ws ? (
        <Card className="mt-6 p-5" id="create">
          <h2 className="mb-4 font-bold">ایجاد ساختمان جدید</h2>
          <CreateBuildingForm disabled={!access?.canWrite} lockedKind={lockedKind} />
        </Card>
      ) : (
        <p className="mt-6 text-center text-sm text-muted-foreground">
          برای ایجاد ساختمان جدید ابتدا از وب‌سایت اشتراک تهیه کنید{wpUrl ? "" : "."}
          {wpUrl && <> — <a className="text-primary underline" href={wpUrl}>خرید اشتراک</a></>}
        </p>
      )}
    </main>
  );
}
