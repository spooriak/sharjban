"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Download, Mail, MoreVertical, Printer, Search } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { DatePicker } from "@/components/shared/date-picker";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { PaymentFormDialog } from "@/features/payments/payment-form";
import { AdjustmentDialog, PayoutDialog } from "@/features/funds/unit-money-forms";
import { api } from "@/lib/api-client";
import { useAction } from "@/hooks/use-mutation";
import { formatMoney } from "@/lib/money";
import { formatJalali } from "@/lib/jalali";
import { toPersianDigits } from "@/lib/digits";
import { cn } from "@/lib/utils";
import type { LookupsDTO } from "@/features/shared/types";

interface Row { id: string; number: string; title: string | null; contactName: string | null; balance: string }
interface LedgerRow { id: string; date: string; description: string; amount: string; running: string; sourceType: string }
interface Ledger { unit: { id: string; number: string; title: string | null }; carried: string; rows: LedgerRow[]; closing: string; totalBalance: string }
interface Settlement { items: { id: string; date: string; amount: string; paid: string; remaining: string; description: string; settledOn: string | null }[]; unappliedCredit: string }

function BalanceText({ v, unit }: { v: bigint; unit: LookupsDTO["currencyUnit"] }) {
  if (v === 0n) return <span className="text-muted-foreground">مقدار: {formatMoney(0n, unit)}</span>;
  return v > 0n ? <span className="text-danger">بدهی: {formatMoney(v, unit)}</span> : <span className="text-success">پیش پرداخت: {formatMoney(-v, unit)}</span>;
}

export function StatementView(p: { buildingId: string; isStaff: boolean; canWrite: boolean; attachmentsEnabled: boolean; rows: Row[]; selectedId: string | null; from: string; to: string; ledger: Ledger | null; settlement: Settlement | null; lookups: LookupsDTO }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const unit = p.lookups.currencyUnit;
  const [q, setQ] = React.useState(params.get("q") ?? "");
  const [dialog, setDialog] = React.useState<{ kind: "payment" | "payout" | "adjust" | "remind"; unitId: string } | null>(null);
  const { run, busy } = useAction();
  const setParam = (patch: Record<string, string | null>) => {
    const n = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v) n.set(k, v);
      else n.delete(k);
    }
    router.replace(`${pathname}?${n.toString()}`, { scroll: false });
  };
  React.useEffect(() => {
    const t = setTimeout(() => { if ((params.get("q") ?? "") !== q) setParam({ q: q || null }); }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const remindAll = () => run(async () => {
    const r = await api<{ units: number; smsDelivers: boolean }>(`/api/buildings/${p.buildingId}/statement/remind`, { body: {} });
    toast.success(`یادآوری برای ${toPersianDigits(r.units)} واحد بدهکار ارسال شد${r.smsDelivers ? "" : " (اعلان درون‌برنامه‌ای؛ سرویس پیامک پیکربندی نشده است)"}.`);
  }, { refresh: false });

  const list = (
    <Card className={cn("flex min-h-[60dvh] flex-col overflow-hidden", p.selectedId && "hidden lg:flex")}>
      <div className="flex items-center gap-2 border-b border-border p-3 no-print">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute inset-y-0 right-3 my-auto size-4 text-muted-foreground" />
          <input aria-label="جستجو" className={cn(inputClass, "rounded-full pr-9")} placeholder="جستجو" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {p.isStaff && p.canWrite && <Button variant="ghost" size="icon" onClick={remindAll} disabled={busy} title="ارسال یادآوری بدهی به همه بدهکاران" aria-label="ارسال یادآوری"><Mail /></Button>}
        <Button variant="ghost" size="icon" onClick={() => window.print()} aria-label="چاپ"><Printer /></Button>
      </div>
      <ul className="flex-1 divide-y divide-border overflow-y-auto">
        {p.rows.length === 0 && <EmptyState />}
        {p.rows.map((r) => (
          <li key={r.id} className={cn("flex items-center gap-2 px-4 py-3", r.id === p.selectedId ? "bg-primary-soft/60" : "hover:bg-muted/50")}>
            <button type="button" className="min-w-0 flex-1 text-right" onClick={() => setParam({ unit: r.id })}>
              <div className="truncate font-medium">{toPersianDigits(r.number)} - {r.title ?? r.contactName ?? ""}</div>
              <div className="text-sm"><BalanceText v={BigInt(r.balance)} unit={unit} /></div>
            </button>
            {p.isStaff && p.canWrite && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label="عملیات"><MoreVertical /></Button></DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  <DropdownMenuItem onSelect={() => setDialog({ kind: "payment", unitId: r.id })}>ثبت دریافتی</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setDialog({ kind: "adjust", unitId: r.id })}>اصلاحیه / تخفیف</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setDialog({ kind: "payout", unitId: r.id })}>پرداخت به واحد</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setDialog({ kind: "remind", unitId: r.id })}>ارسال یادآوری بدهی</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );

  const l = p.ledger;
  const detail = (
    <Card className={cn("min-h-[60dvh] overflow-hidden print-area", !p.selectedId && "hidden lg:block")}>
      {!l ? <EmptyState title="یک واحد را از لیست انتخاب کنید." /> : (
        <div className="flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
            <div className="flex items-center gap-2">
              {p.isStaff && <Button variant="ghost" size="icon-sm" className="lg:hidden no-print" onClick={() => setParam({ unit: null })} aria-label="بازگشت"><ArrowRight /></Button>}
              <h2 className="font-bold">{toPersianDigits(l.unit.number)} - {l.unit.title}</h2>
            </div>
            <div className="flex flex-wrap items-center gap-2 no-print">
              <div className="w-36"><DatePicker value={p.from} onChange={(v) => v && setParam({ from: v })} /></div>
              <span className="text-xs text-muted-foreground">تا</span>
              <div className="w-36"><DatePicker value={p.to} onChange={(v) => v && setParam({ to: v })} /></div>
            </div>
          </div>
          <Tabs defaultValue="ledger" className="p-4">
            <TabsList className="no-print"><TabsTrigger value="ledger">گردش مالی</TabsTrigger><TabsTrigger value="settle">تسویه بدهی</TabsTrigger></TabsList>
            <TabsContent value="ledger">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm font-semibold">جزئیات گردش واحد</span>
                <div className="flex gap-2 no-print">
                  <Button variant="outline" size="sm" onClick={() => window.print()}><Printer />خروجی PDF</Button>
                  <Button asChild variant="outline" size="icon-sm" aria-label="خروجی اکسل"><a href={`/api/buildings/${p.buildingId}/export/statement?unitId=${l.unit.id}&from=${p.from}&to=${p.to}`}><Download /></a></Button>
                </div>
              </div>
              <ul className="divide-y divide-border">
                <li className="flex items-start justify-between gap-3 py-3">
                  <div><div className="font-semibold">مانده از قبل</div><div className="text-xs text-muted-foreground">تا قبل از تاریخ {formatJalali(p.from)}</div></div>
                  <RunningCell running={BigInt(l.carried)} unit={unit} />
                </li>
                {[...l.rows].reverse().map((r) => {
                  const amt = BigInt(r.amount);
                  return (
                    <li key={r.id} className="flex items-start justify-between gap-3 py-3">
                      <div className="min-w-0"><div className="font-semibold">{r.description}</div><div className="text-xs text-muted-foreground tabular">{formatJalali(r.date)}</div></div>
                      <div className="text-left">
                        <div className={cn("font-semibold tabular", amt > 0n ? "text-danger" : "text-success")}>{formatMoney(amt > 0n ? amt : -amt, unit)}</div>
                        <RunningCell running={BigInt(r.running)} unit={unit} small />
                      </div>
                    </li>
                  );
                })}
              </ul>
              <div className="mt-3 flex justify-between rounded-xl bg-muted p-3 text-sm font-semibold">
                <span>مانده پایان بازه</span><BalanceText v={BigInt(l.closing)} unit={unit} />
              </div>
            </TabsContent>
            <TabsContent value="settle">
              {p.settlement && p.settlement.items.length === 0 && <EmptyState title="بدهی ثبت نشده است." />}
              <ul className="divide-y divide-border">
                {p.settlement?.items.map((i) => {
                  const rem = BigInt(i.remaining);
                  return (
                    <li key={i.id} className="flex items-start justify-between gap-3 py-3">
                      <div><div className="font-semibold">{i.description}</div><div className="text-xs text-muted-foreground">{formatJalali(i.date)}{i.settledOn ? ` — تسویه در ${formatJalali(i.settledOn)}` : ""}</div></div>
                      <div className="space-y-1 text-left text-sm">
                        <div className="tabular">{formatMoney(BigInt(i.amount), unit)}</div>
                        {rem === 0n ? <Badge variant="success">تسویه شده</Badge> : BigInt(i.paid) > 0n ? <Badge variant="warning">مانده {formatMoney(rem, unit)}</Badge> : <Badge variant="danger">پرداخت نشده</Badge>}
                      </div>
                    </li>
                  );
                })}
              </ul>
              {p.settlement && BigInt(p.settlement.unappliedCredit) > 0n && <p className="mt-3 rounded-xl bg-success-soft p-3 text-sm text-success">پیش‌پرداخت استفاده‌نشده: {formatMoney(BigInt(p.settlement.unappliedCredit), unit)}</p>}
              {!p.isStaff && p.canWrite === false && null}
              {!p.isStaff && <Button asChild className="mt-4"><Link href={`/b/${p.buildingId}/receipts?notice=1`}>ثبت اعلام واریزی</Link></Button>}
            </TabsContent>
          </Tabs>
        </div>
      )}
    </Card>
  );

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-[minmax(280px,420px)_1fr]">
        {p.isStaff ? list : null}
        {detail}
      </div>
      {dialog?.kind === "payment" && <PaymentFormDialog open onOpenChange={(o) => !o && setDialog(null)} buildingId={p.buildingId} lookups={p.lookups} mode="staff" initial={{ unitId: dialog.unitId }} attachmentsEnabled={p.attachmentsEnabled} />}
      {dialog?.kind === "payout" && <PayoutDialog open onOpenChange={(o) => !o && setDialog(null)} buildingId={p.buildingId} unitId={dialog.unitId} lookups={p.lookups} />}
      {dialog?.kind === "adjust" && <AdjustmentDialog open onOpenChange={(o) => !o && setDialog(null)} buildingId={p.buildingId} unitId={dialog.unitId} lookups={p.lookups} />}
      {dialog?.kind === "remind" && (
        <ConfirmDialog open onOpenChange={(o) => !o && setDialog(null)} title="ارسال یادآوری بدهی" description="یادآوری بدهی برای اعضای این واحد ارسال شود؟" busy={busy}
          onConfirm={async () => {
            await run(async () => {
              const r = await api<{ units: number }>(`/api/buildings/${p.buildingId}/statement/remind`, { body: { unitIds: [dialog.unitId] } });
              toast.success(r.units ? "یادآوری ارسال شد." : "این واحد بدهکار نیست.");
            }, { refresh: false });
            setDialog(null);
          }} />
      )}
    </>
  );
}

function RunningCell({ running, unit, small }: { running: bigint; unit: LookupsDTO["currencyUnit"]; small?: boolean }) {
  const label = running > 0n ? "بدهی" : running < 0n ? "بستانکار" : "";
  return <div className={cn("tabular text-muted-foreground", small ? "text-xs" : "text-sm font-semibold", !small && (running > 0n ? "text-danger" : running < 0n ? "text-success" : ""))}>{label ? `${label}: ` : ""}{formatMoney(running < 0n ? -running : running, unit)}</div>;
}
