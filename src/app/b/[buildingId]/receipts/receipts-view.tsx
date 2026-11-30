"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock, Download, FileSpreadsheet, MoreVertical, Printer, RefreshCw, XCircle, Ban } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { NativeSelect } from "@/components/ui/input";
import { Table, TBody, TD, TFoot, TH, THead, TR } from "@/components/ui/table";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FilterBar } from "@/components/shared/filter-bar";
import { FilterChips } from "@/components/shared/filter-chips";
import { EmptyState } from "@/components/shared/empty-state";
import { Fab } from "@/components/shared/fab";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Money } from "@/components/shared/money";
import { PaymentFormDialog, type PaymentInitial } from "@/features/payments/payment-form";
import { HistoryButton } from "@/features/shared/history-dialog";
import { api, ApiError } from "@/lib/api-client";
import { useAction } from "@/hooks/use-mutation";
import { formatJalali, formatJalaliLong } from "@/lib/jalali";
import { formatMoney } from "@/lib/money";
import { toPersianDigits } from "@/lib/digits";
import { PAYMENT_METHOD_LABEL, PAYMENT_STATUS_LABEL } from "@/lib/labels";
import type { LookupsDTO } from "@/features/shared/types";

interface Item { id: string; date: string; amount: string; status: "PENDING" | "APPROVED" | "REJECTED" | "VOIDED"; unitId: string; unitNumber: string; unitTitle: string | null; fundId: string | null; fundName: string | null; method: PaymentInitial["method"]; payer: PaymentInitial["payer"]; referenceCode: string | null; description: string | null; receiptNumber: number | null; rejectReason: string | null; targetChargeItemId: string | null }

const StatusIcon = ({ s }: { s: Item["status"] }) =>
  s === "APPROVED" ? <CheckCircle2 className="size-5 text-success" aria-label="تایید شده" /> : s === "PENDING" ? <Clock className="size-5 text-warning" aria-label="در انتظار تایید" /> : s === "REJECTED" ? <XCircle className="size-5 text-danger" aria-label="رد شده" /> : <Ban className="size-5 text-muted-foreground" aria-label="باطل شده" />;

export function ReceiptsView(p: { buildingId: string; items: Item[]; total: string; lookups: LookupsDTO; isStaff: boolean; canWrite: boolean; canNotice: boolean; features: { history: boolean; attachments: boolean; excelImport: boolean }; from?: string; to?: string; openNotice: boolean; exportQuery: string; counts: Record<string, number> }) {
  const router = useRouter();
  const unit = p.lookups.currencyUnit;
  const [form, setForm] = React.useState<{ mode: "staff" | "notice"; initial?: PaymentInitial } | null>(p.openNotice && !p.isStaff ? { mode: "notice" } : null);
  const [view, setView] = React.useState<Item | null>(null);
  const [voiding, setVoiding] = React.useState<Item | null>(null);
  const [rejecting, setRejecting] = React.useState<Item | null>(null);
  const [importOpen, setImportOpen] = React.useState(false);
  const { run, busy } = useAction();
  const [approveFund, setApproveFund] = React.useState(p.lookups.funds[0]?.id ?? "");

  return (
    <>
      <Card className="overflow-hidden">
        <FilterBar
          defaultFrom={p.from}
          defaultTo={p.to}
          selects={[
            ...(p.isStaff ? [{ key: "unitId", label: "واحد", options: p.lookups.units.map((u) => ({ value: u.id, label: `واحد ${u.number}` })) }] : []),
            ...(p.isStaff ? [{ key: "fundId", label: "صندوق", options: p.lookups.funds.map((f) => ({ value: f.id, label: f.name })) }] : []),
          ]}
        >
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label="گزینه‌های بیشتر"><MoreVertical /></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => router.refresh()}><RefreshCw />به روز رسانی</DropdownMenuItem>
              <DropdownMenuItem asChild><a href={`/api/buildings/${p.buildingId}/export/receipts?${p.exportQuery}`}><Download />خروجی اکسل</a></DropdownMenuItem>
              <DropdownMenuItem onSelect={() => window.print()}><Printer />خروجی PDF</DropdownMenuItem>
              {p.isStaff && p.canWrite && <DropdownMenuItem onSelect={() => setImportOpen(true)}><FileSpreadsheet />ثبت دریافتی از اکسل</DropdownMenuItem>}
            </DropdownMenuContent>
          </DropdownMenu>
        </FilterBar>
        <FilterChips param="status" options={[
          { value: "", label: "همه", count: (p.counts.APPROVED ?? 0) + (p.counts.PENDING ?? 0) + (p.counts.REJECTED ?? 0) },
          { value: "APPROVED", label: "تایید شده", count: p.counts.APPROVED ?? 0 },
          { value: "PENDING", label: "در انتظار تایید", count: p.counts.PENDING ?? 0 },
          { value: "REJECTED", label: "رد شده", count: p.counts.REJECTED ?? 0 },
          { value: "VOIDED", label: "باطل شده", count: p.counts.VOIDED ?? 0 },
        ]} />
        {p.items.length === 0 ? <EmptyState /> : (
          <>
            <div className="mt-3 hidden md:block">
              <Table>
                <THead><TR><TH className="w-10" /><TH>تاریخ</TH><TH>مبلغ ({unit === "RIAL" ? "ریال" : "تومان"})</TH><TH>واحد</TH><TH>صندوق</TH><TH>وضعیت</TH><TH>توضیحات</TH></TR></THead>
                <TBody>
                  {p.items.map((x) => (
                    <TR key={x.id} className="cursor-pointer" onClick={() => setView(x)}>
                      <TD><StatusIcon s={x.status} /></TD>
                      <TD className="tabular">{formatJalali(x.date)}</TD>
                      <TD className="tabular">{formatMoney(BigInt(x.amount), unit, false)}</TD>
                      <TD>{toPersianDigits(x.unitNumber)}</TD>
                      <TD className="text-muted-foreground">{x.fundName ?? "—"}</TD>
                      <TD><Badge dot variant={x.status === "APPROVED" ? "success" : x.status === "PENDING" ? "warning" : x.status === "REJECTED" ? "danger" : "default"}>{PAYMENT_STATUS_LABEL[x.status]}</Badge></TD>
                      <TD className="max-w-md truncate">{x.description}</TD>
                    </TR>
                  ))}
                </TBody>
                <TFoot><TR><TD /><TD>مجموع</TD><TD className="tabular">{formatMoney(BigInt(p.total), unit, false)}</TD><TD colSpan={4} /></TR></TFoot>
              </Table>
            </div>
            <ul className="divide-y divide-border md:hidden">
              {p.items.map((x) => (
                <li key={x.id}>
                  <button type="button" className="flex w-full items-start gap-3 p-4 text-right" onClick={() => setView(x)}>
                    <StatusIcon s={x.status} />
                    <span className="min-w-0 flex-1"><span className="block font-semibold">واحد {toPersianDigits(x.unitNumber)}</span><span className="block text-xs text-muted-foreground">{formatJalali(x.date)}{x.description ? ` — ${x.description}` : ""}</span></span>
                    <Money value={x.amount} unit={unit} className="font-semibold" />
                  </button>
                </li>
              ))}
              <li className="flex justify-between p-4 font-semibold"><span>مجموع</span><Money value={p.total} unit={unit} /></li>
            </ul>
          </>
        )}
      </Card>

      {p.isStaff && p.canWrite && <Fab label="ثبت دریافتی" onClick={() => setForm({ mode: "staff" })} />}
      {!p.isStaff && p.canNotice && <Fab label="ثبت اعلام واریزی" onClick={() => setForm({ mode: "notice" })} />}

      {form && <PaymentFormDialog open onOpenChange={(o) => !o && setForm(null)} buildingId={p.buildingId} lookups={p.lookups} mode={form.mode} initial={form.initial} attachmentsEnabled={p.features.attachments} />}

      {view && (
        <Dialog open onOpenChange={(o) => !o && setView(null)}>
          <DialogContent size="md">
            <DialogHeader><DialogTitle>{view.status === "PENDING" ? "مشاهده اعلام واریزی" : "مشاهده دریافتی"}</DialogTitle></DialogHeader>
            <DialogBody>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-3 text-sm">
                <dt className="rounded-md bg-muted px-2 py-1 text-muted-foreground">واحد</dt><dd>{toPersianDigits(view.unitNumber)} {view.unitTitle}</dd>
                <dt className="rounded-md bg-muted px-2 py-1 text-muted-foreground">مبلغ</dt><dd><Money value={view.amount} unit={unit} /></dd>
                <dt className="rounded-md bg-muted px-2 py-1 text-muted-foreground">تاریخ</dt><dd>{formatJalaliLong(view.date)}</dd>
                <dt className="rounded-md bg-muted px-2 py-1 text-muted-foreground">وضعیت</dt><dd><Badge variant={view.status === "APPROVED" ? "success" : view.status === "PENDING" ? "warning" : "danger"}>{PAYMENT_STATUS_LABEL[view.status]}</Badge></dd>
                <dt className="rounded-md bg-muted px-2 py-1 text-muted-foreground">روش</dt><dd>{view.method ? PAYMENT_METHOD_LABEL[view.method] : ""}{view.fundName ? ` — ${view.fundName}` : ""}</dd>
                {view.receiptNumber && <><dt className="rounded-md bg-muted px-2 py-1 text-muted-foreground">شماره رسید</dt><dd className="tabular">{toPersianDigits(view.receiptNumber)}</dd></>}
                <dt className="rounded-md bg-muted px-2 py-1 text-muted-foreground">کد پیگیری / توضیحات</dt><dd className="leading-7">{[view.referenceCode, view.description].filter(Boolean).join(" — ") || "—"}</dd>
                {view.rejectReason && <><dt className="rounded-md bg-muted px-2 py-1 text-muted-foreground">دلیل رد</dt><dd className="text-danger">{view.rejectReason}</dd></>}
              </dl>
              {p.isStaff && view.status === "PENDING" && p.canWrite && (
                <div className="mt-4"><label className="mb-1 block text-sm" htmlFor="approve-fund">واریز به صندوق</label>
                  <NativeSelect id="approve-fund" value={approveFund} onChange={(e) => setApproveFund(e.target.value)}>{p.lookups.funds.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</NativeSelect>
                </div>
              )}
            </DialogBody>
            <DialogFooter className="justify-between">
              <div className="flex gap-2">{p.isStaff && <HistoryButton buildingId={p.buildingId} type="payment" id={view.id} locked={!p.features.history} />}</div>
              <div className="flex flex-wrap gap-2">
                <Button variant="ghost" onClick={() => setView(null)}>بستن</Button>
                {view.status === "APPROVED" && <Button asChild variant="outline-primary"><Link href={`/b/${p.buildingId}/receipts/${view.id}/print`} target="_blank">دریافت رسید</Link></Button>}
                {p.isStaff && p.canWrite && view.status === "PENDING" && <>
                  <Button variant="outline-danger" onClick={() => { setRejecting(view); setView(null); }}>عدم تایید</Button>
                  <Button disabled={busy || !approveFund} onClick={async () => { const r = await run(() => api(`/api/buildings/${p.buildingId}/payments/${view.id}/review`, { body: { action: "approve", fundId: approveFund } }), { success: "واریزی تایید و در حساب واحد ثبت شد" }); if (r) setView(null); }}>تایید</Button>
                </>}
                {p.isStaff && p.canWrite && view.status === "APPROVED" && <>
                  <Button variant="outline-danger" onClick={() => { setVoiding(view); setView(null); }}>حذف</Button>
                  <Button variant="outline-primary" onClick={() => { setForm({ mode: "staff", initial: { id: view.id, unitId: view.unitId, fundId: view.fundId ?? undefined, amount: view.amount, date: view.date.slice(0, 10), method: view.method, payer: view.payer, referenceCode: view.referenceCode ?? "", description: view.description ?? "", targetChargeItemId: view.targetChargeItemId ?? "" } }); setView(null); }}>ویرایش</Button>
                </>}
              </div>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      <ConfirmDialog open={!!rejecting} onOpenChange={(o) => !o && setRejecting(null)} title="عدم تایید اعلام واریزی" destructive confirmLabel="عدم تایید" withReason busy={busy}
        onConfirm={async (reason) => { const r = await run(() => api(`/api/buildings/${p.buildingId}/payments/${rejecting!.id}/review`, { body: { action: "reject", reason } }), { success: "اعلام واریزی رد شد" }); if (r) setRejecting(null); }} />
      <ConfirmDialog open={!!voiding} onOpenChange={(o) => !o && setVoiding(null)} title="حذف (ابطال) دریافتی" destructive confirmLabel="ابطال" withReason busy={busy}
        description="دریافتی حذف فیزیکی نمی‌شود؛ سند برگشت ثبت می‌شود و مانده واحد و صندوق اصلاح می‌گردد."
        onConfirm={async (reason) => { const r = await run(() => api(`/api/buildings/${p.buildingId}/payments/${voiding!.id}`, { method: "DELETE", body: { reason } }), { success: "دریافتی باطل شد" }); if (r) setVoiding(null); }} />
      {importOpen && <ImportDialog buildingId={p.buildingId} lookups={p.lookups} enabled={p.features.excelImport} onClose={() => setImportOpen(false)} />}
    </>
  );
}

function ImportDialog({ buildingId, lookups, enabled, onClose }: { buildingId: string; lookups: LookupsDTO; enabled: boolean; onClose: () => void }) {
  const [file, setFile] = React.useState<File | null>(null);
  const [fundId, setFundId] = React.useState(lookups.funds[0]?.id ?? "");
  const [errors, setErrors] = React.useState<{ row: number; message: string }[]>([]);
  const { run, busy } = useAction();
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="md">
        <DialogHeader><DialogTitle>ثبت دریافتی از اکسل</DialogTitle></DialogHeader>
        <DialogBody className="space-y-4 text-sm">
          {!enabled && <p className="rounded-lg bg-warning-soft p-3 text-warning">پلن شما قابلیت استفاده از این ویژگی را ندارد.</p>}
          <p className="text-muted-foreground">ستون‌ها به ترتیب: واحد، مبلغ ({lookups.currencyUnit === "RIAL" ? "ریال" : "تومان"})، تاریخ شمسی، کد پیگیری، توضیحات. در صورت وجود هر خطا، هیچ ردیفی ثبت نمی‌شود.</p>
          <a className="text-primary underline" href={`/api/buildings/${buildingId}/payments/import`}>دریافت فایل نمونه</a>
          <div><label className="mb-1 block" htmlFor="imp-fund">صندوق دریافت‌کننده</label><NativeSelect id="imp-fund" value={fundId} onChange={(e) => setFundId(e.target.value)}>{lookups.funds.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</NativeSelect></div>
          <input type="file" accept=".xlsx,.csv" onChange={(e) => setFile(e.target.files?.[0] ?? null)} aria-label="انتخاب فایل" className="block w-full text-sm file:ml-3 file:rounded-lg file:border-0 file:bg-primary-soft file:px-3 file:py-2 file:text-primary-soft-foreground" />
          {errors.length > 0 && (
            <ul className="max-h-48 space-y-1 overflow-y-auto rounded-lg bg-danger-soft p-3 text-danger">
              {errors.map((e, i) => <li key={i}>ردیف {toPersianDigits(e.row)}: {e.message}</li>)}
            </ul>
          )}
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>لغو</Button>
          <Button disabled={!file || !enabled || busy} onClick={() => run(async () => {
            const form = new FormData();
            form.set("file", file!);
            form.set("fundId", fundId);
            try {
              const r = await api<{ imported: number; errors: { row: number; message: string }[] }>(`/api/buildings/${buildingId}/payments/import`, { form });
              if (r.errors.length) { setErrors(r.errors); toast.error("فایل دارای خطا است؛ هیچ ردیفی ثبت نشد."); }
              else { toast.success(`${toPersianDigits(r.imported)} دریافتی ثبت شد.`); onClose(); }
            } catch (e) { throw e instanceof ApiError ? e : new Error("خطا"); }
          })}>بارگذاری و ثبت</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
