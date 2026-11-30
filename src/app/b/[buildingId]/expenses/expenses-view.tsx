"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, MoreVertical, Printer, RefreshCw } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TBody, TD, TFoot, TH, THead, TR } from "@/components/ui/table";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { FilterBar } from "@/components/shared/filter-bar";
import { EmptyState } from "@/components/shared/empty-state";
import { Fab } from "@/components/shared/fab";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Money } from "@/components/shared/money";
import { MoneyDocDialog, type MoneyDocInitial } from "@/features/expenses/expense-form";
import { ChargeFormDialog, type ChargeInitial } from "@/features/charges/charge-form";
import { HistoryButton } from "@/features/shared/history-dialog";
import { api } from "@/lib/api-client";
import { useAction } from "@/hooks/use-mutation";
import { formatJalali } from "@/lib/jalali";
import { formatMoney } from "@/lib/money";
import type { LookupsDTO } from "@/features/shared/types";

interface Item { id: string; date: string; amount: string; categoryId: string; categoryName: string; fundId: string; fundName: string; description: string | null; chargeBatchId: string | null }

export function ExpensesView(p: { buildingId: string; items: Item[]; total: string; lookups: LookupsDTO; isStaff: boolean; canWrite: boolean; features: { history: boolean; attachments: boolean }; from: string; to: string; exportQuery: string }) {
  const router = useRouter();
  const unit = p.lookups.currencyUnit;
  const [form, setForm] = React.useState<MoneyDocInitial | null>(null);
  const [toDebt, setToDebt] = React.useState<ChargeInitial | null>(null);
  const [voiding, setVoiding] = React.useState<Item | null>(null);
  const { run, busy } = useAction();
  const actions = (e: Item) => (
    <div className="flex flex-wrap justify-end gap-1.5">
      <HistoryButton buildingId={p.buildingId} type="expense" id={e.id} locked={!p.features.history} />
      {p.canWrite && (e.chargeBatchId
        ? <Button asChild variant="soft" size="sm"><Link href={`/b/${p.buildingId}/charges?q=${encodeURIComponent(e.categoryName)}`}>ثبت شده در بدهی</Link></Button>
        : <Button variant="outline-primary" size="sm" onClick={() => setToDebt({ unitIds: p.lookups.units.map((u) => u.id), categoryId: e.categoryId, method: "EQUAL", amount: e.amount, payer: "OWNER", date: e.date.slice(0, 10), description: (e.description ?? "").slice(0, 100), sourceExpenseId: e.id })}>ثبت در بدهی</Button>)}
      {p.canWrite && <>
        <Button variant="outline-primary" size="sm" onClick={() => setForm({ id: e.id, categoryId: e.categoryId, fundId: e.fundId, amount: e.amount, date: e.date.slice(0, 10), description: e.description ?? "" })}>ویرایش</Button>
        <Button variant="outline-danger" size="sm" onClick={() => setVoiding(e)}>حذف</Button>
      </>}
    </div>
  );
  return (
    <>
      <Card className="overflow-hidden">
        <FilterBar defaultFrom={p.from} defaultTo={p.to} selects={[{ key: "categoryId", label: "نوع", options: p.lookups.expenseCategories.map((c) => ({ value: c.id, label: c.name })) }, ...(p.isStaff ? [{ key: "fundId", label: "صندوق", options: p.lookups.funds.map((f) => ({ value: f.id, label: f.name })) }] : [])]}>
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label="گزینه‌های بیشتر"><MoreVertical /></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => router.refresh()}><RefreshCw />به روز رسانی</DropdownMenuItem>
              <DropdownMenuItem asChild><a href={`/api/buildings/${p.buildingId}/export/expenses?${p.exportQuery}`}><Download />خروجی اکسل</a></DropdownMenuItem>
              <DropdownMenuItem onSelect={() => window.print()}><Printer />خروجی PDF</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </FilterBar>
        {p.items.length === 0 ? <EmptyState /> : (
          <>
            <div className="hidden md:block">
              <Table>
                <THead><TR><TH>تاریخ</TH><TH>مبلغ ({unit === "RIAL" ? "ریال" : "تومان"})</TH><TH>نوع</TH><TH>صندوق</TH><TH>توضیحات</TH>{p.isStaff && <TH className="text-left">عملیات</TH>}</TR></THead>
                <TBody>
                  {p.items.map((e) => (
                    <TR key={e.id}>
                      <TD className="tabular">{formatJalali(e.date)}</TD>
                      <TD className="tabular">{formatMoney(BigInt(e.amount), unit, false)}</TD>
                      <TD>{e.categoryName}</TD>
                      <TD className="text-muted-foreground">{e.fundName}</TD>
                      <TD className="max-w-72 truncate">{e.description}</TD>
                      {p.isStaff && <TD>{actions(e)}</TD>}
                    </TR>
                  ))}
                </TBody>
                <TFoot><TR><TD>مجموع</TD><TD className="tabular">{formatMoney(BigInt(p.total), unit, false)}</TD><TD colSpan={p.isStaff ? 4 : 3} /></TR></TFoot>
              </Table>
            </div>
            <ul className="divide-y divide-border md:hidden">
              {p.items.map((e) => (
                <li key={e.id} className="space-y-2 p-4">
                  <div className="flex justify-between gap-2"><div><div className="font-semibold">{e.categoryName}</div><div className="text-xs text-muted-foreground">{formatJalali(e.date)} — {e.fundName}</div></div><Money value={e.amount} unit={unit} className="font-semibold" /></div>
                  {e.description && <p className="text-sm text-muted-foreground">{e.description}</p>}
                  {p.isStaff && actions(e)}
                </li>
              ))}
              <li className="flex justify-between p-4 font-semibold"><span>مجموع</span><Money value={p.total} unit={unit} /></li>
            </ul>
          </>
        )}
      </Card>
      {p.canWrite && <Fab label="ثبت هزینه" onClick={() => setForm({})} />}
      {form && <MoneyDocDialog kind="expense" open onOpenChange={(o) => !o && setForm(null)} buildingId={p.buildingId} lookups={p.lookups} initial={form} attachmentsEnabled={p.features.attachments} />}
      {toDebt && <ChargeFormDialog open onOpenChange={(o) => !o && setToDebt(null)} buildingId={p.buildingId} lookups={p.lookups} initial={toDebt} attachmentsEnabled={p.features.attachments} />}
      <ConfirmDialog open={!!voiding} onOpenChange={(o) => !o && setVoiding(null)} title="حذف (ابطال) هزینه" destructive confirmLabel="ابطال" withReason busy={busy}
        description="هزینه حذف فیزیکی نمی‌شود؛ سند برگشت ثبت و موجودی صندوق اصلاح می‌شود."
        onConfirm={async (reason) => { const r = await run(() => api(`/api/buildings/${p.buildingId}/expenses/${voiding!.id}`, { method: "DELETE", body: { reason } }), { success: "هزینه باطل شد" }); if (r) setVoiding(null); }} />
    </>
  );
}
