import { notFound } from "next/navigation";
import { LifeBuoy, CheckCircle2, AlertCircle } from "lucide-react";
import { getBuildingContext } from "@/server/context";
import { listTickets } from "@/server/services/misc.service";
import { PageHeader } from "@/components/shared/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatJalaliDateTime } from "@/lib/jalali";
import { toPersianDigits } from "@/lib/digits";
import { TicketForm } from "./ticket-form";

export const metadata = { title: "تیکت پشتیبانی" };

export default async function TicketsPage({ params }: { params: Promise<{ buildingId: string }> }) {
  const { buildingId } = await params;
  const ctx = await getBuildingContext(buildingId);
  if (!ctx.permissions.has("tickets.use")) notFound();
  const tickets = await listTickets(ctx);
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="تیکت پشتیبانی" icon={<LifeBuoy />} subtitle={<span className="text-warning">شما می‌توانید در این قسمت «درخواست‌های ویژه ساختمان» خود را ثبت کنید.</span>} />
      <TicketForm buildingId={buildingId} />
      <div className="mt-6 space-y-4">
        {tickets.map((t) => (
          <Card key={t.id} className="overflow-hidden">
            <div className="flex items-start gap-3 p-5">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">{t.messages.length ? <CheckCircle2 className="size-5" /> : <AlertCircle className="size-5" />}</span>
              <div className="flex-1">
                <div className="flex items-center gap-2 font-bold">تیکت شماره {toPersianDigits(t.number)} <Badge variant={t.status === "OPEN" ? "warning" : t.status === "ANSWERED" ? "success" : "default"}>{t.status === "OPEN" ? "در انتظار پاسخ" : t.status === "ANSWERED" ? "پاسخ داده شده" : "بسته شده"}</Badge></div>
                <div className="text-xs text-muted-foreground">{formatJalaliDateTime(t.createdAt)}</div>
                <p className="mt-3 leading-7 whitespace-pre-line">{t.body}</p>
              </div>
            </div>
            {t.messages.map((m) => (
              <div key={m.id} className="border-t border-border bg-muted/50 p-5">
                <div className="text-sm font-bold">{m.isStaff ? "تیم پشتیبانی" : "شما"}</div>
                <div className="text-xs text-muted-foreground">{formatJalaliDateTime(m.createdAt)}</div>
                <p className="mt-2 text-sm leading-7 whitespace-pre-line">{m.body}</p>
              </div>
            ))}
          </Card>
        ))}
      </div>
    </div>
  );
}
