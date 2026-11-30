import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { prisma } from "@/server/db";
import { getSessionUser } from "@/server/auth/session";
import { adminListTickets } from "@/server/services/misc.service";
import { evaluateAccess } from "@/server/subscription-policy";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { SUBSCRIPTION_STATUS_LABEL } from "@/lib/labels";
import { formatJalali, formatJalaliDateTime } from "@/lib/jalali";
import { toPersianDigits } from "@/lib/digits";
import { AdminTicketReply, CreateTrialForm } from "./admin-client";

export const metadata = { title: "پنل مدیریت سامانه" };

export default async function AdminPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/admin");
  if (!user.isPlatformAdmin) notFound();
  const [workspaces, events, tickets] = await Promise.all([
    prisma.workspace.findMany({ include: { owner: { select: { name: true, mobile: true, wpUserId: true } }, subscription: true, _count: { select: { buildings: true } } }, orderBy: { createdAt: "desc" }, take: 200 }),
    prisma.subscriptionEvent.findMany({ orderBy: { receivedAt: "desc" }, take: 50 }),
    adminListTickets(),
  ]);
  return (
    <main className="mx-auto max-w-6xl space-y-6 p-4 md:p-8">
      <div className="flex items-center gap-2"><Button asChild variant="ghost" size="icon"><Link href="/buildings" aria-label="بازگشت"><ArrowRight /></Link></Button><h1 className="text-2xl font-extrabold">پنل مدیریت سامانه</h1></div>
      <Card className="overflow-hidden">
        <div className="border-b border-border p-4 font-bold">حساب‌ها و اشتراک‌ها</div>
        <Table>
          <THead><TR><TH>حساب</TH><TH>مالک</TH><TH>کاربر وردپرس</TH><TH>ساختمان</TH><TH>پلن</TH><TH>وضعیت</TH><TH>انقضا</TH></TR></THead>
          <TBody>{workspaces.map((w) => {
            const a = evaluateAccess(w.subscription ? { status: w.subscription.status, expiresAt: w.subscription.expiresAt, planCode: w.subscription.planCode } : null);
            return (
              <TR key={w.id}><TD>{w.name}</TD><TD>{w.owner.name}<div className="text-xs text-muted-foreground" dir="ltr">{w.owner.mobile}</div></TD><TD className="tabular">{w.owner.wpUserId?.toString() ?? "—"}</TD><TD>{toPersianDigits(w._count.buildings)}</TD>
                <TD>{w.subscription?.planCode ?? "—"}</TD><TD><Badge variant={a.canWrite ? "success" : "danger"}>{a.effectiveStatus === "NONE" ? "بدون اشتراک" : SUBSCRIPTION_STATUS_LABEL[a.effectiveStatus]}</Badge></TD><TD>{w.subscription?.expiresAt ? formatJalali(w.subscription.expiresAt) : "—"}</TD></TR>
            );
          })}</TBody>
        </Table>
      </Card>
      <Card className="p-5"><h2 className="mb-3 font-bold">ایجاد حساب آزمایشی (بدون وردپرس)</h2><CreateTrialForm /></Card>
      <Card className="overflow-hidden">
        <div className="border-b border-border p-4 font-bold">آخرین رویدادهای وب‌هوک وردپرس</div>
        <Table>
          <THead><TR><TH>زمان دریافت</TH><TH>نوع</TH><TH>شناسه رویداد</TH><TH>کاربر وردپرس</TH><TH>وضعیت</TH><TH>خطا</TH></TR></THead>
          <TBody>{events.map((e) => (
            <TR key={e.id}><TD>{formatJalaliDateTime(e.receivedAt)}</TD><TD dir="ltr" className="text-left">{e.type}</TD><TD dir="ltr" className="text-left text-xs">{e.eventId}</TD><TD>{e.wpUserId?.toString() ?? ""}</TD>
              <TD><Badge variant={e.status === "PROCESSED" ? "success" : e.status === "FAILED" ? "danger" : "default"}>{e.status}</Badge></TD><TD className="max-w-60 truncate text-xs">{e.error}</TD></TR>
          ))}</TBody>
        </Table>
      </Card>
      <Card className="overflow-hidden">
        <div className="border-b border-border p-4 font-bold">تیکت‌های پشتیبانی</div>
        <ul className="divide-y divide-border">{tickets.map((t) => (
          <li key={t.id} className="space-y-2 p-4 text-sm">
            <div className="font-semibold">تیکت {toPersianDigits(t.number)} — {t.workspace.name} <Badge>{t.status}</Badge></div>
            <p className="whitespace-pre-line">{t.body}</p>
            {t.messages.map((m) => <p key={m.id} className="rounded-lg bg-muted p-2">{m.isStaff ? "پشتیبانی: " : ""}{m.body}</p>)}
            {t.status !== "CLOSED" && <AdminTicketReply ticketId={t.id} />}
          </li>
        ))}</ul>
      </Card>
    </main>
  );
}
