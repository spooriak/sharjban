"use client";
import * as React from "react";
import { Download, MoreVertical, Printer, RefreshCw, Repeat, Scale } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TBody, TD, TFoot, TH, THead, TR } from "@/components/ui/table";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FilterBar } from "@/components/shared/filter-bar";
import { EmptyState } from "@/components/shared/empty-state";
import { Fab } from "@/components/shared/fab";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { DatePicker } from "@/components/shared/date-picker";
import { Money } from "@/components/shared/money";
import { ChargeFormDialog, type ChargeInitial } from "@/features/charges/charge-form";
import { HistoryButton } from "@/features/shared/history-dialog";
import { api } from "@/lib/api-client";
import { useAction } from "@/hooks/use-mutation";
import { formatJalali, todayIso } from "@/lib/jalali";
import { formatMoney } from "@/lib/money";
import { toPersianDigits } from "@/lib/digits";
import { PAYER_LABEL } from "@/lib/labels";
import type { LookupsDTO } from "@/features/shared/types";

interface Item { id: string; date: string; totalAmount: string; payer: "RESIDENT" | "OWNER"; status: string; categoryId: string; categoryName: string; method: ChargeInitial["method"]; inputAmount: string; description: string | null; isPenalty: boolean; ruleId: string | null; items: { unitId: string; number: string; amount: string }[] }

export function ChargesView(p: { buildingId: string; items: Item[]; total: string; lookups: LookupsDTO; canWrite: boolean; isStaff: boolean; features: { history: boolean; attachments: boolean; penalties: boolean; recurring: boolean }; exportQuery: string; from: string; to: string }) {
  const router = useRouter();
  const unit = p.lookups.currencyUnit;
  const [form, setForm] = React.useState<ChargeInitial | null>(null);
  const [voiding, setVoiding] = React.useState<Item | null>(null);
  const [penaltyOpen, setPenaltyOpen] = React.useState(false);
  const { run, busy } = useAction();

  const edit = (b: Item) => setForm({
    id: b.id, unitIds: b.items.map((i) => i.unitId), categoryId: b.categoryId, method: b.method, amount: b.inputAmount === "0" ? "" : b.inputAmount,
    payer: b.payer, date: b.date.slice(0, 10), description: b.description ?? "", manual: b.method === "MANUAL" ? Object.fromEntries(b.items.map((i) => [i.unitId, i.amount])) : undefined,
  });

  const generate = () => run(async () => {
    const r = await api<{ created: unknown[] }>(`/api/buildings/${p.buildingId}/charges/generate`, { body: {} });
    toast.success(r.created.length ? `${toPersianDigits(r.created.length)} بدهی دوره‌ای ایجاد شد.` : "بدهی دوره‌ای سررسید شده‌ای وجود ندارد.");
  });

  return (
    <>
      <Card className="overflow-hidden">
        <FilterBar
          defaultFrom={p.from}
          defaultTo={p.to}
          selects={[
            { key: "categoryId", label: "نوع", options: p.lookups.expenseCategories.map((c) => ({ value: c.id, label: c.name })) },
            ...(p.isStaff ? [{ key: "unitId", label: "واحد", options: p.lookups.units.map((u) => ({ value: u.id, label: `واحد ${u.number}` })) }] : []),
            { key: "payer", label: "تفکیک", options: [{ value: "RESIDENT", label: "ساکن" }, { value: "OWNER", label: "مالک" }] },
          ]}
        >
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label="گزینه‌های بیشتر"><MoreVertical /></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => router.refresh()}><RefreshCw />به روز رسانی</DropdownMenuItem>
              <DropdownMenuItem asChild><a href={`/api/buildings/${p.buildingId}/export/charges?${p.exportQuery}`}><Download />خروجی اکسل</a></DropdownMenuItem>
              <DropdownMenuItem onSelect={() => window.print()}><Printer />خروجی PDF</DropdownMenuItem>
              {p.canWrite && p.features.recurring && (<><DropdownMenuSeparator /><DropdownMenuItem onSelect={generate} disabled={busy}><Repeat />ایجاد بدهی‌های دوره‌ای سررسید شده</DropdownMenuItem></>)}
              {p.canWrite && p.features.penalties && <DropdownMenuItem onSelect={() => setPenaltyOpen(true)}><Scale />محاسبه جریمه دیرکرد</DropdownMenuItem>}
            </DropdownMenuContent>
          </DropdownMenu>
        </FilterBar>
        {p.items.length === 0 ? <EmptyState /> : (
          <>
            <div className="hidden md:block">
              <Table>
                <THead><TR><TH>تاریخ</TH><TH>مبلغ ({unit === "RIAL" ? "ریال" : "تومان"})</TH><TH>تفکیک</TH><TH>نوع</TH><TH>واحد</TH><TH>توضیحات</TH>{p.isStaff && <TH className="text-left">عملیات</TH>}</TR></THead>
                <TBody>
                  {p.items.map((b) => (
                    <TR key={b.id} className={b.status === "VOIDED" ? "opacity-50 line-through" : ""}>
                      <TD className="tabular">{formatJalali(b.date)}</TD>
                      <TD className="tabular">{formatMoney(BigInt(b.totalAmount), unit, false)}</TD>
                      <TD>{PAYER_LABEL[b.payer]}</TD>
                      <TD>{b.categoryName}{b.ruleId && <Badge variant="primary" className="mr-1">دوره‌ای</Badge>}</TD>
                      <TD>{b.items.length === 1 ? toPersianDigits(b.items[0].number) : b.items.length === p.lookups.units.length ? "-" : `${toPersianDigits(b.items.length)} واحد`}</TD>
                      <TD className="max-w-64 truncate">{b.description}</TD>
                      {p.isStaff && (
                        <TD>
                          <div className="flex justify-end gap-1.5">
                            <HistoryButton buildingId={p.buildingId} type="charge" id={b.id} locked={!p.features.history} />
                            {b.status === "ACTIVE" && p.canWrite && <>
                              <Button variant="outline-primary" size="sm" onClick={() => edit(b)}>ویرایش</Button>
                              <Button variant="outline-danger" size="sm" onClick={() => setVoiding(b)}>حذف</Button>
                            </>}
                          </div>
                        </TD>
                      )}
                    </TR>
                  ))}
                </TBody>
                <TFoot><TR><TD>مجموع</TD><TD className="tabular">{formatMoney(BigInt(p.total), unit, false)}</TD><TD colSpan={p.isStaff ? 5 : 4} /></TR></TFoot>
              </Table>
            </div>
            <ul className="divide-y divide-border md:hidden">
              {p.items.map((b) => (
                <li key={b.id} className="space-y-2 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div><div className="font-semibold">{b.categoryName}</div><div className="text-xs text-muted-foreground">{formatJalali(b.date)} — {PAYER_LABEL[b.payer]} — {b.items.length === 1 ? `واحد ${toPersianDigits(b.items[0].number)}` : `${toPersianDigits(b.items.length)} واحد`}</div></div>
                    <Money value={b.totalAmount} unit={unit} className="font-semibold" />
                  </div>
                  {b.description && <p className="text-sm text-muted-foreground">{b.description}</p>}
                  {p.isStaff && b.status === "ACTIVE" && (
                    <div className="flex gap-2">
                      <HistoryButton buildingId={p.buildingId} type="charge" id={b.id} locked={!p.features.history} />
                      {p.canWrite && <><Button variant="outline-primary" size="sm" onClick={() => edit(b)}>ویرایش</Button><Button variant="outline-danger" size="sm" onClick={() => setVoiding(b)}>حذف</Button></>}
                    </div>
                  )}
                </li>
              ))}
              <li className="flex justify-between p-4 font-semibold"><span>مجموع</span><Money value={p.total} unit={unit} /></li>
            </ul>
          </>
        )}
      </Card>
      {p.canWrite && <Fab label="ثبت بدهی گروهی" onClick={() => setForm({})} />}
      {form && <ChargeFormDialog open onOpenChange={(o) => !o && setForm(null)} buildingId={p.buildingId} lookups={p.lookups} initial={form} attachmentsEnabled={p.features.attachments} />}
      <ConfirmDialog open={!!voiding} onOpenChange={(o) => !o && setVoiding(null)} title="حذف (ابطال) بدهی" destructive confirmLabel="ابطال بدهی" withReason busy={busy}
        description="بدهی حذف فیزیکی نمی‌شود؛ سند برگشت ثبت و در تاریخچه نگهداری می‌شود."
        onConfirm={async (reason) => { const r = await run(() => api(`/api/buildings/${p.buildingId}/charges/${voiding!.id}`, { method: "DELETE", body: { reason } }), { success: "بدهی باطل شد" }); if (r) setVoiding(null); }} />
      {penaltyOpen && <PenaltyDialog buildingId={p.buildingId} unit={unit} onClose={() => setPenaltyOpen(false)} />}
    </>
  );
}

function PenaltyDialog({ buildingId, unit, onClose }: { buildingId: string; unit: LookupsDTO["currencyUnit"]; onClose: () => void }) {
  const [asOf, setAsOf] = React.useState<string | null>(todayIso());
  const [preview, setPreview] = React.useState<{ rows: { unitId: string; number: string; title: string | null; amount: string }[]; total: string; lastRunAsOf: string | null } | null>(null);
  const { run, busy } = useAction();
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="md">
        <DialogHeader><DialogTitle>محاسبه جریمه دیرکرد</DialogTitle></DialogHeader>
        <DialogBody className="space-y-4">
          <div className="flex items-end gap-2">
            <div className="flex-1"><span className="mb-1 block text-sm">محاسبه تا تاریخ</span><DatePicker value={asOf} onChange={setAsOf} /></div>
            <Button variant="outline" disabled={!asOf || busy} onClick={() => run(async () => setPreview(await api(`/api/buildings/${buildingId}/charges/penalties`, { body: { asOf, commit: false } })), { refresh: false })}>پیش‌نمایش</Button>
          </div>
          {preview && (
            <>
              {preview.lastRunAsOf && <p className="text-xs text-muted-foreground">آخرین محاسبه: {formatJalali(preview.lastRunAsOf)} — جریمه فقط برای روزهای بعد از آن محاسبه می‌شود.</p>}
              {preview.rows.length === 0 ? <p className="text-sm text-muted-foreground">واحدی مشمول جریمه نیست.</p> : (
                <ul className="divide-y divide-border rounded-xl border border-border">
                  {preview.rows.map((r) => <li key={r.unitId} className="flex justify-between px-3 py-2 text-sm"><span>واحد {toPersianDigits(r.number)} {r.title}</span><Money value={r.amount} unit={unit} /></li>)}
                  <li className="flex justify-between bg-muted px-3 py-2 text-sm font-bold"><span>مجموع</span><Money value={preview.total} unit={unit} /></li>
                </ul>
              )}
            </>
          )}
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>لغو</Button>
          <Button disabled={!preview || busy} onClick={async () => { const r = await run(() => api(`/api/buildings/${buildingId}/charges/penalties`, { body: { asOf, commit: true } }), { success: "جریمه‌ها به‌صورت بدهی گروهی ثبت شد" }); if (r) onClose(); }}>ثبت جریمه‌ها</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
