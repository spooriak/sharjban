"use client";
import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Copy, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, NativeSelect } from "@/components/ui/input";
import { Switch } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/shared/field";
import { MoneyInput } from "@/components/shared/money-input";
import { DatePicker } from "@/components/shared/date-picker";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { UnitMultiSelect } from "@/features/shared/unit-multi-select";
import { api } from "@/lib/api-client";
import { useAction } from "@/hooks/use-mutation";
import { DIVISION_METHOD_LABEL, PAYER_LABEL, ROLE_LABEL } from "@/lib/labels";
import { JALALI_MONTHS, formatJalali, isoToJalali, todayIso, relativeTimeFa } from "@/lib/jalali";
import { formatMoney } from "@/lib/money";
import { toPersianDigits } from "@/lib/digits";
import type { LookupsDTO } from "@/features/shared/types";

type Role = keyof typeof ROLE_LABEL;
interface BuildingSettings { name: string; address: string; currencyUnit: "RIAL" | "TOMAN"; roundingStep: string; areaWeightPercent: number; startDate: string; lockedUntil: string | null; penaltyEnabled: boolean; penaltyGraceDays: number; penaltyRateBps: number; residentsCanViewExpenses: boolean }
interface Rule { id: string; name: string; categoryId: string; categoryName: string; method: keyof typeof DIVISION_METHOD_LABEL; amount: string; payer: "RESIDENT" | "OWNER"; unitIds: string[]; dayOfMonth: number; startPeriod: string; endPeriod: string | null; isActive: boolean; lastPeriod: string | null }
interface Member { id: string; name: string; mobile: string | null; email: string | null; role: Role; unitId: string | null; unitNumber: string | null; isActive: boolean; isSelf: boolean; lastLoginAt: string | null }
interface Invitation { id: string; name: string; mobile: string | null; email: string | null; role: Role; expiresAt: string }

const periodLabel = (k: string | null) => { if (!k) return "—"; const [y, m] = k.split("-").map(Number); return `${JALALI_MONTHS[m - 1]} ${toPersianDigits(y)}`; };

export function SettingsView(p: { buildingId: string; tab: string; canWrite: boolean; features: { recurring: boolean; members: boolean; penalties: boolean }; building: BuildingSettings; blocks: { id: string; number: number; title: string | null; units: number }[]; categories: { id: string; name: string; kind: "EXPENSE" | "INCOME"; systemKey: string | null }[]; rules: Rule[]; members: Member[]; invitations: Invitation[]; lookups: LookupsDTO }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const setTab = (t: string) => { const n = new URLSearchParams(params.toString()); n.set("tab", t); router.replace(`${pathname}?${n}`, { scroll: false }); };
  return (
    <Tabs value={p.tab} onValueChange={setTab}>
      <TabsList>
        <TabsTrigger value="general">اطلاعات و تنظیمات مالی</TabsTrigger>
        <TabsTrigger value="categories">انواع هزینه و درآمد</TabsTrigger>
        <TabsTrigger value="blocks">بلوک‌ها</TabsTrigger>
        <TabsTrigger value="recurring">شارژ دوره‌ای</TabsTrigger>
        <TabsTrigger value="members">کاربران و دسترسی‌ها</TabsTrigger>
      </TabsList>
      <TabsContent value="general"><GeneralForm buildingId={p.buildingId} b={p.building} canWrite={p.canWrite} penalties={p.features.penalties} /></TabsContent>
      <TabsContent value="categories"><Categories buildingId={p.buildingId} items={p.categories} canWrite={p.canWrite} /></TabsContent>
      <TabsContent value="blocks"><Blocks buildingId={p.buildingId} items={p.blocks} canWrite={p.canWrite} /></TabsContent>
      <TabsContent value="recurring"><Rules buildingId={p.buildingId} rules={p.rules} lookups={p.lookups} canWrite={p.canWrite && p.features.recurring} enabled={p.features.recurring} /></TabsContent>
      <TabsContent value="members"><Members buildingId={p.buildingId} members={p.members} invitations={p.invitations} lookups={p.lookups} canWrite={p.canWrite} enabled={p.features.members} /></TabsContent>
    </Tabs>
  );
}

const generalSchema = z.object({
  name: z.string().trim().min(1, "نام ساختمان الزامی است").max(120), address: z.string().max(300), currencyUnit: z.enum(["RIAL", "TOMAN"]), roundingStep: z.string(),
  areaWeightPercent: z.coerce.number().int().min(0).max(100), startDate: z.string().min(1), lockedUntil: z.string().nullable(), penaltyEnabled: z.boolean(),
  penaltyGraceDays: z.coerce.number().int().min(0).max(365), penaltyRatePercent: z.string().regex(/^\d{1,3}(\.\d{1,2})?$/, "درصد نامعتبر است"), residentsCanViewExpenses: z.boolean(),
});

function GeneralForm({ buildingId, b, canWrite, penalties }: { buildingId: string; b: BuildingSettings; canWrite: boolean; penalties: boolean }) {
  const { run, busy } = useAction();
  const { register, handleSubmit, control, formState, setError } = useForm<z.input<typeof generalSchema>, unknown, z.output<typeof generalSchema>>({
    resolver: zodResolver(generalSchema),
    defaultValues: { ...b, penaltyRatePercent: (b.penaltyRateBps / 100).toString() },
  });
  return (
    <Card className="p-5">
      <form className="space-y-6" onSubmit={handleSubmit(async (v) => {
        const [i, f = ""] = v.penaltyRatePercent.split(".");
        const bps = Number(i) * 100 + Number(f.padEnd(2, "0"));
        await run(() => api(`/api/buildings/${buildingId}/settings`, { method: "PUT", body: { ...v, penaltyRateBps: bps, roundingStep: v.roundingStep || "1" } }), { success: "تنظیمات ذخیره شد", setError });
      })}>
        <fieldset disabled={!canWrite} className="grid gap-4 sm:grid-cols-2">
          <Field label="نام ساختمان" htmlFor="s-name" required error={formState.errors.name?.message}><Input id="s-name" {...register("name")} /></Field>
          <Field label="آدرس" htmlFor="s-addr"><Input id="s-addr" {...register("address")} /></Field>
          <Field label="واحد پول نمایش" htmlFor="s-cur" hint="تمام مبالغ به ریال ذخیره می‌شوند؛ این گزینه فقط نمایش و ورود اطلاعات را تغییر می‌دهد."><NativeSelect id="s-cur" {...register("currencyUnit")}><option value="RIAL">ریال</option><option value="TOMAN">تومان</option></NativeSelect></Field>
          <Field label="گرد کردن سهم واحدها (ریال)" hint="مثلاً ۱۰۰۰ یعنی سهم هر واحد مضربی از ۱۰۰۰ ریال باشد؛ مجموع همیشه دقیق می‌ماند."><Controller control={control} name="roundingStep" render={({ field }) => <MoneyInput value={field.value} onChange={field.onChange} unit="RIAL" showWords={false} />} /></Field>
          <Field label="سهم متراژ در روش «ترکیب متراژ و نفرات» (درصد)" htmlFor="s-aw" error={formState.errors.areaWeightPercent?.message}><Input id="s-aw" inputMode="numeric" {...register("areaWeightPercent")} /></Field>
          <Field label="تاریخ شروع دوره مالی" hint="مقادیر اولیه در این تاریخ ثبت می‌شوند."><Controller control={control} name="startDate" render={({ field }) => <DatePicker value={field.value} onChange={(v) => field.onChange(v ?? "")} />} /></Field>
          <Field label="قفل اسناد تا تاریخ" hint="اسناد تا این تاریخ قابل ثبت، ویرایش یا ابطال نیستند (بستن دوره)."><Controller control={control} name="lockedUntil" render={({ field }) => <DatePicker clearable value={field.value} onChange={field.onChange} />} /></Field>
          <label className="flex items-center gap-2 self-end text-sm"><Controller control={control} name="residentsCanViewExpenses" render={({ field }) => <Switch checked={field.value} onCheckedChange={field.onChange} />} />ساکنین بتوانند هزینه‌های ساختمان را ببینند</label>
        </fieldset>
        <fieldset disabled={!canWrite || !penalties} className="rounded-xl border border-border p-4">
          <legend className="px-2 text-sm font-bold">جریمه دیرکرد {!penalties && <Badge variant="warning">نیازمند پلن پایه</Badge>}</legend>
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="flex items-center gap-2 text-sm"><Controller control={control} name="penaltyEnabled" render={({ field }) => <Switch checked={field.value} onCheckedChange={field.onChange} />} />فعال</label>
            <Field label="مهلت پرداخت (روز)" htmlFor="s-grace"><Input id="s-grace" inputMode="numeric" {...register("penaltyGraceDays")} /></Field>
            <Field label="نرخ جریمه (درصد در هر ۳۰ روز)" htmlFor="s-rate" error={formState.errors.penaltyRatePercent?.message}><Input id="s-rate" inputMode="decimal" {...register("penaltyRatePercent")} /></Field>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">جریمه فقط با دستور «محاسبه جریمه دیرکرد» در صفحه شارژ و بدهی و پس از پیش‌نمایش ثبت می‌شود؛ روزشمار و بدون جریمه روی جریمه.</p>
        </fieldset>
        {canWrite && <Button type="submit" disabled={busy}>ذخیره تنظیمات</Button>}
      </form>
    </Card>
  );
}

function Categories({ buildingId, items, canWrite }: { buildingId: string; items: { id: string; name: string; kind: "EXPENSE" | "INCOME"; systemKey: string | null }[]; canWrite: boolean }) {
  const { run, busy } = useAction();
  const [edit, setEdit] = React.useState<{ id?: string; kind: "EXPENSE" | "INCOME"; name: string } | null>(null);
  const col = (kind: "EXPENSE" | "INCOME", title: string) => (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between border-b border-border p-4"><h3 className="font-bold">{title}</h3>{canWrite && <Button size="sm" variant="outline-primary" onClick={() => setEdit({ kind, name: "" })}><Plus />افزودن</Button>}</div>
      <ul className="divide-y divide-border">
        {items.filter((c) => c.kind === kind).map((c) => (
          <li key={c.id} className="flex items-center justify-between gap-2 px-4 py-2.5 text-sm">
            <span>{c.name}{c.systemKey && <Badge variant="primary" className="mr-2">سیستمی</Badge>}</span>
            {canWrite && <span className="flex gap-1">
              <Button variant="ghost" size="icon-sm" aria-label="ویرایش" onClick={() => setEdit({ id: c.id, kind, name: c.name })}><Pencil /></Button>
              {!c.systemKey && <Button variant="ghost" size="icon-sm" aria-label="حذف" onClick={() => run(async () => { const r = await api<{ archived: boolean }>(`/api/buildings/${buildingId}/categories/${c.id}`, { method: "DELETE" }); toast.success(r.archived ? "این دسته استفاده شده است و بایگانی شد" : "حذف شد"); })}><Trash2 /></Button>}
            </span>}
          </li>
        ))}
      </ul>
    </Card>
  );
  return (
    <>
      <div className="grid gap-4 md:grid-cols-2">{col("EXPENSE", "انواع هزینه / بدهی")}{col("INCOME", "انواع درآمد")}</div>
      {edit && (
        <Dialog open onOpenChange={(o) => !o && setEdit(null)}>
          <DialogContent size="sm">
            <DialogHeader><DialogTitle>{edit.id ? "ویرایش" : "افزودن"} {edit.kind === "EXPENSE" ? "نوع هزینه" : "نوع درآمد"}</DialogTitle></DialogHeader>
            <DialogBody><Field label="عنوان" htmlFor="cat-name" required><Input id="cat-name" autoFocus maxLength={80} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field></DialogBody>
            <DialogFooter><Button variant="ghost" onClick={() => setEdit(null)}>لغو</Button><Button disabled={busy || !edit.name.trim()} onClick={async () => { const r = await run(() => api(edit.id ? `/api/buildings/${buildingId}/categories/${edit.id}` : `/api/buildings/${buildingId}/categories`, { method: edit.id ? "PUT" : "POST", body: { kind: edit.kind, name: edit.name } }), { success: "ذخیره شد" }); if (r) setEdit(null); }}>ذخیره</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

function Blocks({ buildingId, items, canWrite }: { buildingId: string; items: { id: string; number: number; title: string | null; units: number }[]; canWrite: boolean }) {
  const { run, busy } = useAction();
  const [edit, setEdit] = React.useState<{ id?: string; number: string; title: string } | null>(null);
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between border-b border-border p-4"><h3 className="font-bold">بلوک‌ها</h3>{canWrite && <Button size="sm" variant="outline-primary" onClick={() => setEdit({ number: String((items.at(-1)?.number ?? 0) + 1), title: "" })}><Plus />افزودن بلوک</Button>}</div>
      <ul className="divide-y divide-border">
        {items.map((b) => (
          <li key={b.id} className="flex items-center justify-between px-4 py-3 text-sm">
            <span>بلوک {toPersianDigits(b.number)}{b.title ? ` — ${b.title}` : ""} <span className="text-muted-foreground">({toPersianDigits(b.units)} واحد)</span></span>
            {canWrite && <span className="flex gap-1">
              <Button variant="ghost" size="icon-sm" aria-label="ویرایش" onClick={() => setEdit({ id: b.id, number: String(b.number), title: b.title ?? "" })}><Pencil /></Button>
              {b.units === 0 && <Button variant="ghost" size="icon-sm" aria-label="حذف" onClick={() => run(() => api(`/api/buildings/${buildingId}/blocks/${b.id}`, { method: "DELETE" }), { success: "حذف شد" })}><Trash2 /></Button>}
            </span>}
          </li>
        ))}
      </ul>
      {edit && (
        <Dialog open onOpenChange={(o) => !o && setEdit(null)}>
          <DialogContent size="sm">
            <DialogHeader><DialogTitle>{edit.id ? "ویرایش بلوک" : "افزودن بلوک"}</DialogTitle></DialogHeader>
            <DialogBody className="space-y-4">
              <Field label="شماره بلوک" htmlFor="bl-n" required><Input id="bl-n" inputMode="numeric" value={edit.number} onChange={(e) => setEdit({ ...edit, number: e.target.value })} /></Field>
              <Field label="عنوان" htmlFor="bl-t"><Input id="bl-t" value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} /></Field>
            </DialogBody>
            <DialogFooter><Button variant="ghost" onClick={() => setEdit(null)}>لغو</Button><Button disabled={busy} onClick={async () => { const r = await run(() => api(edit.id ? `/api/buildings/${buildingId}/blocks/${edit.id}` : `/api/buildings/${buildingId}/blocks`, { method: edit.id ? "PUT" : "POST", body: { number: edit.number, title: edit.title || null } }), { success: "ذخیره شد" }); if (r) setEdit(null); }}>ذخیره</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </Card>
  );
}

const ruleSchema = z.object({
  name: z.string().trim().min(1, "عنوان الزامی است").max(100), categoryId: z.string().min(1), method: z.enum(["EQUAL", "EQUAL_OCCUPIED", "BY_AREA", "BY_PERSONS", "AREA_AND_PERSONS", "UNIT_DEFAULT", "FIXED_PER_UNIT"]),
  amount: z.string(), payer: z.enum(["RESIDENT", "OWNER"]), unitIds: z.array(z.string()), dayOfMonth: z.coerce.number().int().min(1).max(29),
  startY: z.coerce.number().int(), startM: z.coerce.number().int().min(1).max(12), endY: z.string(), endM: z.string(), isActive: z.boolean(),
});

function Rules({ buildingId, rules, lookups, canWrite, enabled }: { buildingId: string; rules: Rule[]; lookups: LookupsDTO; canWrite: boolean; enabled: boolean }) {
  const { run, busy } = useAction();
  const [edit, setEdit] = React.useState<Rule | "new" | null>(null);
  const [del, setDel] = React.useState<Rule | null>(null);
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-4">
        <div><h3 className="font-bold">شارژ دوره‌ای خودکار</h3><p className="text-xs text-muted-foreground">بدهی هر دوره (ماه شمسی) یک‌بار ایجاد می‌شود؛ از منوی صفحه شارژ و بدهی یا زمان‌بندی روزانه سرور.</p></div>
        {canWrite && <Button size="sm" variant="outline-primary" onClick={() => setEdit("new")}><Plus />قانون جدید</Button>}
      </div>
      {!enabled && <p className="m-4 rounded-lg bg-warning-soft p-3 text-sm text-warning">پلن شما قابلیت استفاده از این ویژگی را ندارد.</p>}
      {rules.length === 0 ? <EmptyState title="قانون شارژ دوره‌ای تعریف نشده است." /> : (
        <ul className="divide-y divide-border">
          {rules.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
              <div>
                <div className="font-semibold">{r.name} {r.isActive ? <Badge variant="success">فعال</Badge> : <Badge>غیرفعال</Badge>}</div>
                <div className="text-xs text-muted-foreground">{r.categoryName} — {DIVISION_METHOD_LABEL[r.method]}{r.method !== "UNIT_DEFAULT" ? ` — ${formatMoney(BigInt(r.amount), lookups.currencyUnit)}` : ""} — {PAYER_LABEL[r.payer]} — روز {toPersianDigits(r.dayOfMonth)} هر ماه</div>
                <div className="text-xs text-muted-foreground">از {periodLabel(r.startPeriod)}{r.endPeriod ? ` تا ${periodLabel(r.endPeriod)}` : ""} — آخرین دوره ایجادشده: {periodLabel(r.lastPeriod)} — {r.unitIds.length ? `${toPersianDigits(r.unitIds.length)} واحد` : "همه واحدها"}</div>
              </div>
              {canWrite && <div className="flex gap-1.5"><Button size="sm" variant="outline-primary" onClick={() => setEdit(r)}>ویرایش</Button><Button size="sm" variant="outline-danger" onClick={() => setDel(r)}>حذف</Button></div>}
            </li>
          ))}
        </ul>
      )}
      {edit && <RuleDialog buildingId={buildingId} rule={edit === "new" ? null : edit} lookups={lookups} onClose={() => setEdit(null)} />}
      <ConfirmDialog open={!!del} onOpenChange={(o) => !o && setDel(null)} title="حذف قانون شارژ دوره‌ای" description="بدهی‌های ایجادشده قبلی حذف نمی‌شوند." destructive confirmLabel="حذف" busy={busy}
        onConfirm={async () => { const r = await run(() => api(`/api/buildings/${buildingId}/charge-rules/${del!.id}`, { method: "DELETE" }), { success: "قانون حذف شد" }); if (r !== undefined) setDel(null); }} />
    </Card>
  );
}

function RuleDialog({ buildingId, rule, lookups, onClose }: { buildingId: string; rule: Rule | null; lookups: LookupsDTO; onClose: () => void }) {
  const { run, busy } = useAction();
  const now = isoToJalali(todayIso());
  const [sy, sm] = rule ? rule.startPeriod.split("-") : [String(now.jy), String(now.jm)];
  const [ey, em] = rule?.endPeriod ? rule.endPeriod.split("-") : ["", ""];
  const periodic = lookups.expenseCategories.find((c) => c.systemKey === "PERIODIC_CHARGE")?.id ?? lookups.expenseCategories[0]?.id ?? "";
  const { register, handleSubmit, control, formState, setError, watch } = useForm<z.input<typeof ruleSchema>, unknown, z.output<typeof ruleSchema>>({
    resolver: zodResolver(ruleSchema),
    defaultValues: { name: rule?.name ?? "شارژ ماهانه", categoryId: rule?.categoryId ?? periodic, method: (rule?.method as "UNIT_DEFAULT") ?? "UNIT_DEFAULT", amount: rule?.amount ?? "", payer: rule?.payer ?? "RESIDENT", unitIds: rule?.unitIds ?? [], dayOfMonth: rule?.dayOfMonth ?? 1, startY: Number(sy), startM: Number(sm), endY: ey, endM: em ? String(Number(em)) : "", isActive: rule?.isActive ?? true },
  });
  const method = watch("method");
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="md">
        <DialogHeader><DialogTitle>{rule ? "ویرایش شارژ دوره‌ای" : "شارژ دوره‌ای جدید"}</DialogTitle></DialogHeader>
        <form className="contents" onSubmit={handleSubmit(async (v) => {
          const body = { name: v.name, categoryId: v.categoryId, method: v.method, amount: v.amount || "0", payer: v.payer, unitIds: v.unitIds, dayOfMonth: v.dayOfMonth, isActive: v.isActive,
            startPeriod: `${v.startY}-${String(v.startM).padStart(2, "0")}`, endPeriod: v.endY && v.endM ? `${v.endY}-${String(v.endM).padStart(2, "0")}` : null };
          const r = await run(() => api(rule ? `/api/buildings/${buildingId}/charge-rules/${rule.id}` : `/api/buildings/${buildingId}/charge-rules`, { method: rule ? "PUT" : "POST", body }), { success: "ذخیره شد", setError });
          if (r) onClose();
        })}>
          <DialogBody className="grid gap-4 sm:grid-cols-2">
            <Field label="عنوان" htmlFor="r-name" required error={formState.errors.name?.message} className="sm:col-span-2"><Input id="r-name" {...register("name")} /></Field>
            <Field label="نوع بدهی" htmlFor="r-cat"><NativeSelect id="r-cat" {...register("categoryId")}>{lookups.expenseCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</NativeSelect></Field>
            <Field label="روش تقسیم" htmlFor="r-method"><NativeSelect id="r-method" {...register("method")}>{(["UNIT_DEFAULT", "EQUAL", "EQUAL_OCCUPIED", "BY_AREA", "BY_PERSONS", "AREA_AND_PERSONS", "FIXED_PER_UNIT"] as const).map((m) => <option key={m} value={m}>{DIVISION_METHOD_LABEL[m]}</option>)}</NativeSelect></Field>
            {method !== "UNIT_DEFAULT" && <Field label={method === "FIXED_PER_UNIT" ? "مبلغ هر واحد" : "مبلغ کل در هر دوره"} required error={formState.errors.amount?.message}><Controller control={control} name="amount" render={({ field }) => <MoneyInput value={field.value} onChange={field.onChange} unit={lookups.currencyUnit} />} /></Field>}
            <Field label="تفکیک" htmlFor="r-payer"><NativeSelect id="r-payer" {...register("payer")}>{Object.entries(PAYER_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</NativeSelect></Field>
            <Field label="روز صدور در ماه" htmlFor="r-day" error={formState.errors.dayOfMonth?.message}><Input id="r-day" inputMode="numeric" {...register("dayOfMonth")} /></Field>
            <Field label="واحدها" hint="خالی = همه واحدهای فعال (شامل واحدهای جدید)" className="sm:col-span-2"><Controller control={control} name="unitIds" render={({ field }) => <UnitMultiSelect units={lookups.units} value={field.value} onChange={field.onChange} />} /></Field>
            <Field label="از دوره">
              <div className="flex gap-2"><NativeSelect aria-label="ماه شروع" {...register("startM")}>{JALALI_MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</NativeSelect><Input aria-label="سال شروع" className="w-24" inputMode="numeric" {...register("startY")} /></div>
            </Field>
            <Field label="تا دوره (اختیاری)">
              <div className="flex gap-2"><NativeSelect aria-label="ماه پایان" {...register("endM")}><option value="">—</option>{JALALI_MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</NativeSelect><Input aria-label="سال پایان" className="w-24" inputMode="numeric" {...register("endY")} /></div>
            </Field>
            <label className="flex items-center gap-2 text-sm"><Controller control={control} name="isActive" render={({ field }) => <Switch checked={field.value} onCheckedChange={field.onChange} />} />فعال</label>
          </DialogBody>
          <DialogFooter><Button variant="ghost" onClick={onClose}>لغو</Button><Button type="submit" disabled={busy}>ذخیره</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Members({ buildingId, members, invitations, lookups, canWrite, enabled }: { buildingId: string; members: Member[]; invitations: Invitation[]; lookups: LookupsDTO; canWrite: boolean; enabled: boolean }) {
  const { run, busy } = useAction();
  const [invite, setInvite] = React.useState<{ name: string; mobile: string; email: string; role: Role; unitId: string } | null>(null);
  const [link, setLink] = React.useState<string | null>(null);
  const [edit, setEdit] = React.useState<Member | null>(null);
  const unitRole = (r: Role) => r === "OWNER" || r === "TENANT" || r === "RESIDENT";
  return (
    <div className="space-y-4">
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-border p-4"><h3 className="font-bold">اعضای ساختمان</h3>{canWrite && <Button size="sm" variant="outline-primary" onClick={() => setInvite({ name: "", mobile: "", email: "", role: "ACCOUNTANT", unitId: "" })}><Plus />دعوت کاربر</Button>}</div>
        {!enabled && <p className="m-4 rounded-lg bg-warning-soft p-3 text-sm text-warning">تغییر نقش کاربران در پلن شما فعال نیست.</p>}
        <ul className="divide-y divide-border">
          {members.map((m) => (
            <li key={m.id} className={`flex flex-wrap items-center justify-between gap-2 p-4 text-sm ${m.isActive ? "" : "opacity-50"}`}>
              <div>
                <div className="font-semibold">{m.name}{m.isSelf && <Badge variant="primary" className="mr-2">شما</Badge>}</div>
                <div className="text-xs text-muted-foreground">{ROLE_LABEL[m.role]}{m.unitNumber ? ` — واحد ${toPersianDigits(m.unitNumber)}` : ""} — <span dir="ltr">{m.mobile ? toPersianDigits(m.mobile) : m.email}</span>{m.lastLoginAt ? ` — آخرین ورود ${relativeTimeFa(new Date(m.lastLoginAt))}` : ""}</div>
              </div>
              {canWrite && enabled && <Button size="sm" variant="outline-primary" onClick={() => setEdit(m)}>ویرایش دسترسی</Button>}
            </li>
          ))}
        </ul>
      </Card>
      {invitations.length > 0 && (
        <Card className="overflow-hidden">
          <div className="border-b border-border p-4 font-bold">دعوت‌نامه‌های در انتظار</div>
          <ul className="divide-y divide-border">{invitations.map((i) => (
            <li key={i.id} className="flex items-center justify-between gap-2 p-4 text-sm">
              <span>{i.name} — {ROLE_LABEL[i.role]} <span className="text-xs text-muted-foreground">(اعتبار تا {formatJalali(i.expiresAt.slice(0, 10))})</span></span>
              {canWrite && <Button size="sm" variant="outline-danger" onClick={() => run(() => api(`/api/buildings/${buildingId}/invitations/${i.id}`, { method: "DELETE" }), { success: "دعوت‌نامه لغو شد" })}>لغو</Button>}
            </li>
          ))}</ul>
        </Card>
      )}
      {invite && (
        <Dialog open onOpenChange={(o) => { if (!o) { setInvite(null); setLink(null); } }}>
          <DialogContent size="sm">
            <DialogHeader><DialogTitle>دعوت کاربر</DialogTitle></DialogHeader>
            <DialogBody className="space-y-4">
              {link ? (
                <div className="space-y-3 text-sm"><p>لینک دعوت (یک‌بار مصرف، ۷ روز) را برای کاربر ارسال کنید:</p><Input readOnly dir="ltr" value={link} onFocus={(e) => e.target.select()} /><Button variant="outline" size="sm" onClick={() => navigator.clipboard.writeText(link).then(() => toast.success("کپی شد"))}><Copy />کپی لینک</Button></div>
              ) : (<>
                <Field label="نام" htmlFor="inv-name" required><Input id="inv-name" value={invite.name} onChange={(e) => setInvite({ ...invite, name: e.target.value })} /></Field>
                <Field label="موبایل" htmlFor="inv-mobile"><Input id="inv-mobile" dir="ltr" value={invite.mobile} onChange={(e) => setInvite({ ...invite, mobile: e.target.value })} /></Field>
                <Field label="ایمیل" htmlFor="inv-email"><Input id="inv-email" dir="ltr" value={invite.email} onChange={(e) => setInvite({ ...invite, email: e.target.value })} /></Field>
                <Field label="نقش" htmlFor="inv-role"><NativeSelect id="inv-role" value={invite.role} onChange={(e) => setInvite({ ...invite, role: e.target.value as Role })}>{Object.entries(ROLE_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</NativeSelect></Field>
                {unitRole(invite.role) && <Field label="واحد" htmlFor="inv-unit" required><NativeSelect id="inv-unit" value={invite.unitId} onChange={(e) => setInvite({ ...invite, unitId: e.target.value })}><option value="">انتخاب…</option>{lookups.units.map((u) => <option key={u.id} value={u.id}>واحد {u.number}</option>)}</NativeSelect></Field>}
              </>)}
            </DialogBody>
            {!link && <DialogFooter><Button variant="ghost" onClick={() => setInvite(null)}>لغو</Button><Button disabled={busy} onClick={async () => {
              const r = await run(() => api<{ link: string }>(`/api/buildings/${buildingId}/invitations`, { body: { name: invite.name, mobile: invite.mobile || null, email: invite.email || null, role: invite.role, unitId: invite.unitId || null } }), { success: "دعوت‌نامه ساخته شد" });
              if (r) setLink(r.link);
            }}>ایجاد دعوت‌نامه</Button></DialogFooter>}
          </DialogContent>
        </Dialog>
      )}
      {edit && (
        <Dialog open onOpenChange={(o) => !o && setEdit(null)}>
          <DialogContent size="sm">
            <DialogHeader><DialogTitle>دسترسی {edit.name}</DialogTitle></DialogHeader>
            <DialogBody className="space-y-4">
              <Field label="نقش" htmlFor="m-role"><NativeSelect id="m-role" value={edit.role} onChange={(e) => setEdit({ ...edit, role: e.target.value as Role })}>{Object.entries(ROLE_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</NativeSelect></Field>
              {unitRole(edit.role) && <Field label="واحد" htmlFor="m-unit"><NativeSelect id="m-unit" value={edit.unitId ?? ""} onChange={(e) => setEdit({ ...edit, unitId: e.target.value || null })}><option value="">انتخاب…</option>{lookups.units.map((u) => <option key={u.id} value={u.id}>واحد {u.number}</option>)}</NativeSelect></Field>}
              <label className="flex items-center gap-2 text-sm"><Switch checked={edit.isActive} onCheckedChange={(c) => setEdit({ ...edit, isActive: c })} />دسترسی فعال</label>
            </DialogBody>
            <DialogFooter><Button variant="ghost" onClick={() => setEdit(null)}>لغو</Button><Button disabled={busy} onClick={async () => { const r = await run(() => api(`/api/buildings/${buildingId}/members/${edit.id}`, { method: "PUT", body: { role: edit.role, unitId: edit.unitId, isActive: edit.isActive } }), { success: "ذخیره شد" }); if (r) setEdit(null); }}>ذخیره</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
