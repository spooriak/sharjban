"use client";
import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeftRight, Download, Landmark, Plus, Wallet2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, NativeSelect } from "@/components/ui/input";
import { Switch } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/shared/field";
import { MoneyInput } from "@/components/shared/money-input";
import { DatePicker } from "@/components/shared/date-picker";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { FilterBar } from "@/components/shared/filter-bar";
import { Money } from "@/components/shared/money";
import { MoneyDocDialog, type MoneyDocInitial } from "@/features/expenses/expense-form";
import { api } from "@/lib/api-client";
import { useAction } from "@/hooks/use-mutation";
import { formatJalali, todayIso } from "@/lib/jalali";
import { FUND_TYPE_LABEL } from "@/lib/labels";
import { toPersianDigits } from "@/lib/digits";
import type { LookupsDTO } from "@/features/shared/types";

interface Fund { id: string; name: string; type: "CASH" | "BANK"; bankName: string | null; accountNumber: string | null; isDefault: boolean; isArchived: boolean; balance: string; openingBalance: string }
interface Income { id: string; date: string; amount: string; categoryId: string; categoryName: string; fundId: string; fundName: string; description: string | null }
interface Transfer { id: string; date: string; amount: string; from: string; to: string; description: string | null }

export function FundsView(p: { buildingId: string; tab: string; funds: Fund[]; incomes: Income[]; transfers: Transfer[]; payouts: { id: string; date: string; amount: string; unit: string; fund: string; description: string | null }[]; adjustments: { id: string; date: string; amount: string; unit: string; direction: string; reason: string }[]; lookups: LookupsDTO; canWrite: boolean; features: { attachments: boolean; history: boolean; funds: boolean; incomes: boolean }; from: string; to: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const unit = p.lookups.currencyUnit;
  const [fundForm, setFundForm] = React.useState<Partial<Fund> | null>(null);
  const [income, setIncome] = React.useState<MoneyDocInitial | null>(null);
  const [transferOpen, setTransferOpen] = React.useState(false);
  const [txFund, setTxFund] = React.useState<Fund | null>(null);
  const [voiding, setVoiding] = React.useState<{ url: string; title: string } | null>(null);
  const { run, busy } = useAction();
  const total = p.funds.filter((f) => !f.isArchived).reduce((s, f) => s + BigInt(f.balance), 0n);
  const setTab = (t: string) => { const n = new URLSearchParams(params.toString()); n.set("tab", t); router.replace(`${pathname}?${n}`, { scroll: false }); };

  return (
    <>
      <Tabs value={p.tab} onValueChange={setTab}>
        <TabsList><TabsTrigger value="funds">صندوق‌ها</TabsTrigger><TabsTrigger value="incomes">درآمدها</TabsTrigger><TabsTrigger value="transfers">انتقال بین صندوق‌ها</TabsTrigger><TabsTrigger value="unit-docs">پرداخت به واحد و اصلاحیه‌ها</TabsTrigger></TabsList>

        <TabsContent value="funds">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm">موجودی کل: <Money value={total} unit={unit} signed className="font-bold text-success" /></div>
            {p.canWrite && <div className="flex gap-2">
              <Button variant="outline" onClick={() => setTransferOpen(true)} disabled={!p.features.funds}><ArrowLeftRight />انتقال وجه</Button>
              <Button onClick={() => setFundForm({ type: "CASH" })} disabled={!p.features.funds}><Plus />صندوق جدید</Button>
            </div>}
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {p.funds.map((f) => (
              <Card key={f.id} className={`p-5 ${f.isArchived ? "opacity-60" : ""}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex size-10 items-center justify-center rounded-xl bg-primary-soft text-primary-soft-foreground">{f.type === "BANK" ? <Landmark className="size-5" /> : <Wallet2 className="size-5" />}</span>
                    <div><div className="font-bold">{f.name}</div><div className="text-xs text-muted-foreground">{FUND_TYPE_LABEL[f.type]}{f.bankName ? ` — ${f.bankName}` : ""}</div></div>
                  </div>
                  <div className="flex gap-1">{f.isDefault && <Badge variant="primary">پیش‌فرض</Badge>}{f.isArchived && <Badge>بایگانی</Badge>}</div>
                </div>
                <div className="mt-4 text-2xl font-extrabold"><Money value={f.balance} unit={unit} signed className={BigInt(f.balance) < 0n ? "text-danger" : ""} /></div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={() => setTxFund(f)}>گردش حساب</Button>
                  {p.canWrite && !f.isArchived && <>
                    <Button variant="outline-primary" size="sm" onClick={() => setFundForm(f)}>ویرایش</Button>
                    {!f.isDefault && <Button variant="outline-danger" size="sm" onClick={() => run(() => api(`/api/buildings/${p.buildingId}/funds/${f.id}`, { method: "DELETE" }), { success: "صندوق بایگانی شد" })}>بایگانی</Button>}
                  </>}
                </div>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="incomes">
          <Card className="overflow-hidden">
            <FilterBar defaultFrom={p.from} defaultTo={p.to}>
              <Button asChild variant="ghost" size="icon" aria-label="خروجی اکسل"><a href={`/api/buildings/${p.buildingId}/export/incomes?from=${p.from}&to=${p.to}`}><Download /></a></Button>
              {p.canWrite && <Button onClick={() => setIncome({})} disabled={!p.features.incomes}><Plus />ثبت درآمد</Button>}
            </FilterBar>
            {p.incomes.length === 0 ? <EmptyState /> : (
              <Table>
                <THead><TR><TH>تاریخ</TH><TH>مبلغ</TH><TH>نوع</TH><TH>صندوق</TH><TH>توضیحات</TH><TH /></TR></THead>
                <TBody>{p.incomes.map((e) => (
                  <TR key={e.id}>
                    <TD className="tabular">{formatJalali(e.date)}</TD><TD><Money value={e.amount} unit={unit} /></TD><TD>{e.categoryName}</TD><TD>{e.fundName}</TD><TD className="max-w-60 truncate">{e.description}</TD>
                    <TD>{p.canWrite && <div className="flex justify-end gap-1.5">
                      <Button variant="outline-primary" size="sm" onClick={() => setIncome({ id: e.id, categoryId: e.categoryId, fundId: e.fundId, amount: e.amount, date: e.date.slice(0, 10), description: e.description ?? "" })}>ویرایش</Button>
                      <Button variant="outline-danger" size="sm" onClick={() => setVoiding({ url: `/api/buildings/${p.buildingId}/incomes/${e.id}`, title: "ابطال درآمد" })}>حذف</Button>
                    </div>}</TD>
                  </TR>
                ))}</TBody>
              </Table>
            )}
          </Card>
        </TabsContent>

        <TabsContent value="transfers">
          <Card className="overflow-hidden">
            {p.transfers.length === 0 ? <EmptyState title="انتقالی ثبت نشده است." /> : (
              <Table>
                <THead><TR><TH>تاریخ</TH><TH>مبلغ</TH><TH>از</TH><TH>به</TH><TH>توضیحات</TH><TH /></TR></THead>
                <TBody>{p.transfers.map((t) => (
                  <TR key={t.id}><TD className="tabular">{formatJalali(t.date)}</TD><TD><Money value={t.amount} unit={unit} /></TD><TD>{t.from}</TD><TD>{t.to}</TD><TD>{t.description}</TD>
                    <TD>{p.canWrite && <Button variant="outline-danger" size="sm" onClick={() => setVoiding({ url: `/api/buildings/${p.buildingId}/transfers/${t.id}`, title: "ابطال انتقال" })}>حذف</Button>}</TD></TR>
                ))}</TBody>
              </Table>
            )}
          </Card>
        </TabsContent>

        <TabsContent value="unit-docs">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="overflow-hidden">
              <div className="border-b border-border p-4 font-bold">پرداخت به واحدها</div>
              {p.payouts.length === 0 ? <EmptyState title="موردی ثبت نشده است." /> : (
                <ul className="divide-y divide-border">{p.payouts.map((x) => (
                  <li key={x.id} className="flex items-center justify-between gap-2 p-4 text-sm">
                    <span>واحد {toPersianDigits(x.unit)} — {formatJalali(x.date)}<span className="block text-xs text-muted-foreground">{x.fund}{x.description ? ` — ${x.description}` : ""}</span></span>
                    <span className="flex items-center gap-2"><Money value={x.amount} unit={unit} />{p.canWrite && <Button variant="outline-danger" size="sm" onClick={() => setVoiding({ url: `/api/buildings/${p.buildingId}/payouts/${x.id}`, title: "ابطال پرداخت به واحد" })}>حذف</Button>}</span>
                  </li>
                ))}</ul>
              )}
            </Card>
            <Card className="overflow-hidden">
              <div className="border-b border-border p-4 font-bold">اصلاحیه‌ها و تخفیف‌ها</div>
              {p.adjustments.length === 0 ? <EmptyState title="موردی ثبت نشده است." /> : (
                <ul className="divide-y divide-border">{p.adjustments.map((x) => (
                  <li key={x.id} className="flex items-center justify-between gap-2 p-4 text-sm">
                    <span>واحد {toPersianDigits(x.unit)} — {formatJalali(x.date)}<span className="block text-xs text-muted-foreground">{x.reason}</span></span>
                    <span className="flex items-center gap-2"><Money value={x.amount} unit={unit} tone={x.direction === "DEBIT" ? "debt" : "credit"} />{p.canWrite && <Button variant="outline-danger" size="sm" onClick={() => setVoiding({ url: `/api/buildings/${p.buildingId}/adjustments/${x.id}`, title: "ابطال اصلاحیه" })}>حذف</Button>}</span>
                  </li>
                ))}</ul>
              )}
              <p className="border-t border-border p-3 text-xs text-muted-foreground">برای ثبت اصلاحیه یا پرداخت به واحد از منوی هر واحد در صفحه «صورت وضعیت» استفاده کنید.</p>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {fundForm && <FundDialog buildingId={p.buildingId} unit={unit} initial={fundForm} onClose={() => setFundForm(null)} />}
      {transferOpen && <TransferDialog buildingId={p.buildingId} lookups={p.lookups} onClose={() => setTransferOpen(false)} />}
      {income && <MoneyDocDialog kind="income" open onOpenChange={(o) => !o && setIncome(null)} buildingId={p.buildingId} lookups={p.lookups} initial={income} attachmentsEnabled={p.features.attachments} />}
      {txFund && <FundTransactions buildingId={p.buildingId} fund={txFund} unit={unit} onClose={() => setTxFund(null)} />}
      <ConfirmDialog open={!!voiding} onOpenChange={(o) => !o && setVoiding(null)} title={voiding?.title ?? ""} destructive confirmLabel="ابطال" withReason busy={busy}
        description="سند حذف فیزیکی نمی‌شود؛ سند برگشت ثبت و مانده‌ها اصلاح می‌شود."
        onConfirm={async (reason) => { const r = await run(() => api(voiding!.url, { method: "DELETE", body: { reason } }), { success: "سند باطل شد" }); if (r) setVoiding(null); }} />
    </>
  );
}

const fundSchema = z.object({ name: z.string().trim().min(1, "نام صندوق الزامی است").max(80), type: z.enum(["CASH", "BANK"]), bankName: z.string().max(80).optional(), accountNumber: z.string().max(40).optional(), isDefault: z.boolean(), openingBalance: z.string() });

function FundDialog({ buildingId, unit, initial, onClose }: { buildingId: string; unit: LookupsDTO["currencyUnit"]; initial: Partial<Fund>; onClose: () => void }) {
  const { run, busy } = useAction();
  const { register, handleSubmit, control, formState, setError } = useForm<z.infer<typeof fundSchema>>({
    resolver: zodResolver(fundSchema),
    defaultValues: { name: initial.name ?? "", type: initial.type ?? "CASH", bankName: initial.bankName ?? "", accountNumber: initial.accountNumber ?? "", isDefault: initial.isDefault ?? false, openingBalance: initial.openingBalance ?? "0" },
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm">
        <DialogHeader><DialogTitle>{initial.id ? "ویرایش صندوق" : "صندوق جدید"}</DialogTitle></DialogHeader>
        <form className="contents" onSubmit={handleSubmit(async (v) => {
          const r = await run(() => api(initial.id ? `/api/buildings/${buildingId}/funds/${initial.id}` : `/api/buildings/${buildingId}/funds`, { method: initial.id ? "PUT" : "POST", body: { ...v, openingBalance: v.openingBalance || "0" } }), { success: "صندوق ذخیره شد", setError });
          if (r) onClose();
        })}>
          <DialogBody className="space-y-4">
            <Field label="نام صندوق" htmlFor="f-name" required error={formState.errors.name?.message}><Input id="f-name" {...register("name")} /></Field>
            <Field label="نوع" htmlFor="f-type"><NativeSelect id="f-type" {...register("type")}><option value="CASH">صندوق نقدی</option><option value="BANK">حساب بانکی</option></NativeSelect></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="نام بانک" htmlFor="f-bank"><Input id="f-bank" {...register("bankName")} /></Field>
              <Field label="شماره حساب" htmlFor="f-acc"><Input id="f-acc" dir="ltr" {...register("accountNumber")} /></Field>
            </div>
            <Field label="موجودی اولیه (مقادیر اولیه)" hint="در تاریخ شروع دوره مالی ثبت می‌شود."><Controller control={control} name="openingBalance" render={({ field }) => <MoneyInput value={field.value} onChange={field.onChange} unit={unit} />} /></Field>
            <label className="flex items-center gap-2 text-sm"><Controller control={control} name="isDefault" render={({ field }) => <Switch checked={field.value} onCheckedChange={field.onChange} />} />صندوق پیش‌فرض</label>
          </DialogBody>
          <DialogFooter><Button variant="ghost" onClick={onClose}>لغو</Button><Button type="submit" disabled={busy}>ذخیره</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const transferSchema = z.object({ fromFundId: z.string().min(1), toFundId: z.string().min(1), amount: z.string().refine((v) => /^\d+$/.test(v) && BigInt(v) > 0n, "مبلغ باید بیشتر از صفر باشد"), date: z.string().min(1), description: z.string().max(200).optional() })
  .refine((v) => v.fromFundId !== v.toFundId, { message: "صندوق مبدأ و مقصد نباید یکسان باشند", path: ["toFundId"] });

function TransferDialog({ buildingId, lookups, onClose }: { buildingId: string; lookups: LookupsDTO; onClose: () => void }) {
  const { run, busy } = useAction();
  const { register, handleSubmit, control, formState, setError } = useForm<z.infer<typeof transferSchema>>({
    resolver: zodResolver(transferSchema), defaultValues: { fromFundId: lookups.funds[0]?.id ?? "", toFundId: lookups.funds[1]?.id ?? "", amount: "", date: todayIso(), description: "" },
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm">
        <DialogHeader><DialogTitle>انتقال بین صندوق‌ها</DialogTitle></DialogHeader>
        <form className="contents" onSubmit={handleSubmit(async (v) => { const r = await run(() => api(`/api/buildings/${buildingId}/transfers`, { body: v }), { success: "انتقال ثبت شد", setError }); if (r) onClose(); })}>
          <DialogBody className="space-y-4">
            <Field label="از صندوق" htmlFor="t-from" required><NativeSelect id="t-from" {...register("fromFundId")}>{lookups.funds.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</NativeSelect></Field>
            <Field label="به صندوق" htmlFor="t-to" required error={formState.errors.toFundId?.message}><NativeSelect id="t-to" {...register("toFundId")}>{lookups.funds.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</NativeSelect></Field>
            <Field label="مبلغ" required error={formState.errors.amount?.message}><Controller control={control} name="amount" render={({ field }) => <MoneyInput value={field.value} onChange={field.onChange} unit={lookups.currencyUnit} />} /></Field>
            <Field label="تاریخ" required><Controller control={control} name="date" render={({ field }) => <DatePicker value={field.value} onChange={(v) => field.onChange(v ?? "")} />} /></Field>
            <Field label="توضیحات" htmlFor="t-desc"><Input id="t-desc" {...register("description")} /></Field>
          </DialogBody>
          <DialogFooter><Button variant="ghost" onClick={onClose}>لغو</Button><Button type="submit" disabled={busy}>ثبت انتقال</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function FundTransactions({ buildingId, fund, unit, onClose }: { buildingId: string; fund: Fund; unit: LookupsDTO["currencyUnit"]; onClose: () => void }) {
  const [data, setData] = React.useState<{ opening: string; rows: { id: string; date: string; description: string; amount: string; running: string }[] } | null>(null);
  React.useEffect(() => { api<typeof data>(`/api/buildings/${buildingId}/funds/${fund.id}`).then(setData).catch(() => setData({ opening: "0", rows: [] })); }, [buildingId, fund.id]);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg">
        <DialogHeader><DialogTitle>گردش حساب {fund.name}</DialogTitle></DialogHeader>
        <DialogBody>
          {!data ? <p className="text-sm text-muted-foreground">در حال بارگذاری…</p> : data.rows.length === 0 ? <EmptyState title="تراکنشی ثبت نشده است." /> : (
            <ul className="divide-y divide-border">
              {[...data.rows].reverse().map((r) => (
                <li key={r.id} className="flex items-start justify-between gap-3 py-2.5 text-sm">
                  <div><div>{r.description}</div><div className="text-xs text-muted-foreground">{formatJalali(r.date)}</div></div>
                  <div className="text-left"><Money value={r.amount} unit={unit} className={BigInt(r.amount) > 0n ? "text-success" : "text-danger"} /><div className="text-xs text-muted-foreground">مانده: <Money value={r.running} unit={unit} signed /></div></div>
                </li>
              ))}
            </ul>
          )}
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
