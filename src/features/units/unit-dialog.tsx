"use client";
import * as React from "react";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { PlusCircle, Trash2, X } from "lucide-react";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Switch } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Field } from "@/components/shared/field";
import { MoneyInput } from "@/components/shared/money-input";
import { DatePicker } from "@/components/shared/date-picker";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { api } from "@/lib/api-client";
import { useAction } from "@/hooks/use-mutation";
import { formatJalali } from "@/lib/jalali";
import { formatMoney } from "@/lib/money";
import { termsFor, COMMERCIAL_ACTIVITIES } from "@/lib/terms";
import { toPersianDigits } from "@/lib/digits";
import { CONTACT_RELATION_LABEL, PLATE_LETTERS, VEHICLE_TYPE_LABEL } from "@/lib/labels";
import type { LookupsDTO } from "@/features/shared/types";

const contact = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, "نام الزامی است").max(100),
  mobile: z.string().trim().regex(/^(0|\+98|۰)?[9۹][0-9۰-۹]{9}$/, "شماره موبایل نامعتبر است"),
  relation: z.enum(["OWNER", "TENANT", "OWNER_RESIDENT"]),
  smsEnabled: z.boolean(),
});
const schema = z.object({
  number: z.string().trim().min(1, "پلاک واحد الزامی است").max(20),
  title: z.string().max(100).optional(),
  blockId: z.string().optional(),
  floor: z.string().optional(),
  area: z.string().regex(/^\d{1,8}(\.\d{1,2})?$/, "متراژ نامعتبر است"),
  residentsCount: z.string().regex(/^\d{1,3}$/, "تعداد نامعتبر است"),
  parkingInfo: z.string().max(100).optional(),
  businessName: z.string().max(100).optional(),
  activity: z.string().max(60).optional(),
  fixedCharge: z.string(),
  description: z.string().max(100, "حداکثر ۱۰۰ کاراکتر").optional(),
  contacts: z.array(contact),
});
type Values = z.infer<typeof schema>;

export interface UnitDetail {
  id: string; number: string; title: string | null; blockId: string | null; floor: number | null; area: string; residentsCount: number; parkingInfo: string | null; businessName: string | null; activity: string | null; fixedCharge: string; description: string | null;
  contacts: { id: string; name: string; mobile: string; relation: "OWNER" | "TENANT" | "OWNER_RESIDENT"; smsEnabled: boolean }[];
  occupancies: { id: string; entryDate: string; exitDate: string | null; description: string }[];
  vehicles: { id: string; type: "CAR" | "MOTORCYCLE"; plate: string; ownerName: string; description: string | null }[];
  openingBalance: { amount: string; direction: "DEBIT" | "CREDIT" }[];
}

export function UnitDialog({ buildingId, unitId, lookups, canWrite, onClose }: { buildingId: string; unitId: string | null; lookups: LookupsDTO; canWrite: boolean; onClose: () => void }) {
  const [detail, setDetail] = React.useState<UnitDetail | null>(null);
  const [tab, setTab] = React.useState("info");
  const reload = React.useCallback(async () => {
    if (!unitId) return;
    const r = await api<{ item: UnitDetail }>(`/api/buildings/${buildingId}/units/${unitId}`);
    setDetail(r.item);
  }, [buildingId, unitId]);
  React.useEffect(() => {
    if (!unitId) return;
    let alive = true;
    api<{ item: UnitDetail }>(`/api/buildings/${buildingId}/units/${unitId}`).then((r) => alive && setDetail(r.item)).catch(() => undefined);
    return () => { alive = false; };
  }, [buildingId, unitId]);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg">
        <DialogHeader><DialogTitle>{unitId ? `ویرایش اطلاعات ${termsFor(lookups.kind).unit}` : `افزودن ${termsFor(lookups.kind).unit}`}</DialogTitle></DialogHeader>
        {unitId && !detail ? <DialogBody><p className="text-sm text-muted-foreground">در حال بارگذاری…</p></DialogBody> : (
          <Tabs value={tab} onValueChange={setTab} className="flex min-h-0 flex-1 flex-col">
            {unitId && (
              <div className="px-5 pt-3"><TabsList><TabsTrigger value="info">اطلاعات واحد</TabsTrigger><TabsTrigger value="occupancy">{lookups.kind === "COMMERCIAL" ? "گردش بهره‌برداران" : "گردش ساکنین"}</TabsTrigger><TabsTrigger value="vehicles">پلاک‌ها</TabsTrigger></TabsList></div>
            )}
            <TabsContent value="info" className="mt-0 flex min-h-0 flex-1 flex-col"><InfoForm buildingId={buildingId} detail={detail} lookups={lookups} canWrite={canWrite} onSaved={onClose} reload={reload} /></TabsContent>
            {detail && <TabsContent value="occupancy" className="mt-0 flex-1 overflow-y-auto"><Occupancies buildingId={buildingId} detail={detail} canWrite={canWrite} reload={reload} /></TabsContent>}
            {detail && <TabsContent value="vehicles" className="mt-0 flex-1 overflow-y-auto"><Vehicles buildingId={buildingId} detail={detail} canWrite={canWrite} reload={reload} /></TabsContent>}
          </Tabs>
        )}
      </DialogContent>
    </Dialog>
  );
}

function InfoForm({ buildingId, detail, lookups, canWrite, onSaved, reload }: { buildingId: string; detail: UnitDetail | null; lookups: LookupsDTO; canWrite: boolean; onSaved: () => void; reload: () => Promise<void> }) {
  const { run, busy } = useAction();
  const [openingOpen, setOpeningOpen] = React.useState(false);
  const [removeOpen, setRemoveOpen] = React.useState(false);
  const { register, handleSubmit, control, formState, setError } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: detail
      ? { number: detail.number, title: detail.title ?? "", blockId: detail.blockId ?? "", floor: detail.floor?.toString() ?? "", area: detail.area, residentsCount: String(detail.residentsCount), parkingInfo: detail.parkingInfo ?? "", businessName: detail.businessName ?? "", activity: detail.activity ?? "", fixedCharge: detail.fixedCharge, description: detail.description ?? "", contacts: detail.contacts }
      : { number: "", title: "", blockId: lookups.blocks[0]?.id ?? "", floor: "", area: "0", residentsCount: "0", parkingInfo: "", businessName: "", activity: "", fixedCharge: "0", description: "", contacts: [] },
  });
  const contacts = useFieldArray({ control, name: "contacts" });
  const ob = detail?.openingBalance[0];
  const commercial = lookups.kind === "COMMERCIAL";
  const t = termsFor(lookups.kind);
  return (
    <form className="contents" onSubmit={handleSubmit(async (v) => {
      const body = { ...v, ...(commercial ? {} : { businessName: undefined, activity: undefined }), blockId: v.blockId || null, floor: v.floor ? Number(v.floor) : null, fixedCharge: v.fixedCharge || "0", residentsCount: Number(v.residentsCount) };
      const r = await run(() => api(detail ? `/api/buildings/${buildingId}/units/${detail.id}` : `/api/buildings/${buildingId}/units`, { method: detail ? "PUT" : "POST", body }), { success: "اطلاعات واحد ذخیره شد", setError });
      if (r) onSaved();
    })}>
      <DialogBody className="space-y-4">
        <fieldset disabled={!canWrite} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={commercial ? "شماره واحد / غرفه" : "پلاک (شماره واحد)"} htmlFor="u-num" required error={formState.errors.number?.message}><Input id="u-num" {...register("number")} /></Field>
            <Field label="عنوان" htmlFor="u-title"><Input id="u-title" placeholder={commercial ? "مثلاً نام بهره‌بردار" : "مثلاً نام خانوادگی ساکن"} {...register("title")} /></Field>
            {commercial && (
              <>
                <Field label="نام تجاری (تابلو)" htmlFor="u-biz" error={formState.errors.businessName?.message}><Input id="u-biz" placeholder="مثلاً پوشاک آریا" {...register("businessName")} /></Field>
                <Field label="نوع فعالیت (صنف)" htmlFor="u-act" error={formState.errors.activity?.message}>
                  <Input id="u-act" list="u-act-list" {...register("activity")} />
                  <datalist id="u-act-list">{COMMERCIAL_ACTIVITIES.map((a) => <option key={a} value={a} />)}</datalist>
                </Field>
              </>
            )}
          </div>
          <div>
            <h3 className="mb-2 font-bold">{commercial ? "مالک و بهره‌برداران" : "لیست ساکنین"}</h3>
            <div className="space-y-3">
              {contacts.fields.map((f, i) => (
                <div key={f.id} className="flex items-start gap-2 rounded-xl border border-border p-3">
                  <div className="grid flex-1 gap-3 sm:grid-cols-2">
                    <Field label="شماره موبایل" required error={formState.errors.contacts?.[i]?.mobile?.message}><Input dir="ltr" className="text-left" inputMode="tel" {...register(`contacts.${i}.mobile`)} /></Field>
                    <Field label="تفکیک" required><NativeSelect {...register(`contacts.${i}.relation`)}>{Object.entries(CONTACT_RELATION_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</NativeSelect></Field>
                    <Field label="نام" required error={formState.errors.contacts?.[i]?.name?.message}><Input {...register(`contacts.${i}.name`)} /></Field>
                    <Field label="ارسال پیامک"><Controller control={control} name={`contacts.${i}.smsEnabled`} render={({ field }) => <NativeSelect value={field.value ? "1" : "0"} onChange={(e) => field.onChange(e.target.value === "1")}><option value="1">فعال</option><option value="0">غیرفعال</option></NativeSelect>} /></Field>
                  </div>
                  <Button variant="ghost" size="icon-sm" aria-label="حذف ساکن" onClick={() => contacts.remove(i)}><Trash2 /></Button>
                </div>
              ))}
            </div>
            <Button variant="link" className="mt-1 px-0" onClick={() => contacts.append({ name: "", mobile: "", relation: "OWNER_RESIDENT", smsEnabled: true })}><PlusCircle />یک شماره موبایل اضافه کنید</Button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={commercial ? `${t.persons} (نفر)` : "تعداد ساکنین (نفر)"} htmlFor="u-res" error={formState.errors.residentsCount?.message}><Input id="u-res" inputMode="numeric" {...register("residentsCount")} /></Field>
            <Field label="مساحت واحد (متر مربع)" htmlFor="u-area" error={formState.errors.area?.message}><Input id="u-area" inputMode="decimal" {...register("area")} /></Field>
            <Field label="بلوک" htmlFor="u-block"><NativeSelect id="u-block" {...register("blockId")}><option value="">—</option>{lookups.blocks.map((b) => <option key={b.id} value={b.id}>بلوک {toPersianDigits(b.number)}{b.title ? ` - ${b.title}` : ""}</option>)}</NativeSelect></Field>
            <Field label="طبقه" htmlFor="u-floor"><Input id="u-floor" inputMode="numeric" {...register("floor")} /></Field>
            <Field label={commercial ? "پارکینگ / انبار" : "پارکینگ / انباری"} htmlFor="u-park"><Input id="u-park" {...register("parkingInfo")} /></Field>
            <Field label="شارژ ثابت"><Controller control={control} name="fixedCharge" render={({ field }) => <MoneyInput value={field.value} onChange={field.onChange} unit={lookups.currencyUnit} />} /></Field>
          </div>
          <Field label="توضیحات" htmlFor="u-desc" error={formState.errors.description?.message}><Textarea id="u-desc" maxLength={100} rows={2} {...register("description")} /></Field>
        </fieldset>
        {detail && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border p-3 text-sm">
            <span>مقادیر اولیه (مانده از قبل): {ob && BigInt(ob.amount) > 0n ? <strong className={ob.direction === "DEBIT" ? "text-danger" : "text-success"}>{formatMoney(BigInt(ob.amount), lookups.currencyUnit)} {ob.direction === "DEBIT" ? "بدهکار" : "بستانکار"}</strong> : "ثبت نشده"}</span>
            {canWrite && <Button variant="outline-primary" size="sm" onClick={() => setOpeningOpen(true)}>مقادیر اولیه</Button>}
          </div>
        )}
      </DialogBody>
      <DialogFooter className="justify-between">
        {detail && canWrite ? <Button variant="outline-danger" onClick={() => setRemoveOpen(true)}>حذف واحد</Button> : <span />}
        <div className="flex gap-2"><Button variant="ghost" onClick={onSaved}>لغو</Button>{canWrite && <Button type="submit" disabled={busy}>ذخیره اطلاعات واحد</Button>}</div>
      </DialogFooter>
      {openingOpen && detail && <OpeningDialog buildingId={buildingId} unitId={detail.id} unit={lookups.currencyUnit} initial={ob} onClose={() => { setOpeningOpen(false); reload(); }} />}
      <ConfirmDialog open={removeOpen} onOpenChange={setRemoveOpen} title="حذف واحد" destructive confirmLabel="حذف" busy={busy}
        description="واحدهای دارای سابقه مالی حذف نمی‌شوند و به حالت بایگانی منتقل می‌شوند."
        onConfirm={async () => { const r = await run(() => api<{ archived: boolean }>(`/api/buildings/${buildingId}/units/${detail!.id}`, { method: "DELETE" }), { success: "انجام شد" }); if (r) onSaved(); }} />
    </form>
  );
}

function OpeningDialog({ buildingId, unitId, unit, initial, onClose }: { buildingId: string; unitId: string; unit: LookupsDTO["currencyUnit"]; initial?: { amount: string; direction: "DEBIT" | "CREDIT" }; onClose: () => void }) {
  const [amount, setAmount] = React.useState(initial?.amount ?? "0");
  const [direction, setDirection] = React.useState<"DEBIT" | "CREDIT">(initial?.direction ?? "DEBIT");
  const { run, busy } = useAction();
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm">
        <DialogHeader><DialogTitle>ویرایش مقادیر اولیه</DialogTitle></DialogHeader>
        <DialogBody className="space-y-4">
          <Field label="مبلغ" required><MoneyInput value={amount} onChange={setAmount} unit={unit} /></Field>
          <Field label="نوع" htmlFor="ob-dir" required><NativeSelect id="ob-dir" value={direction} onChange={(e) => setDirection(e.target.value as "DEBIT")}><option value="DEBIT">بدهکار</option><option value="CREDIT">بستانکار</option></NativeSelect></Field>
          <p className="text-xs text-muted-foreground">مانده اولیه در تاریخ شروع دوره مالی ساختمان ثبت می‌شود. تغییر آن با سند اصلاحی انجام می‌شود.</p>
        </DialogBody>
        <DialogFooter><Button variant="ghost" onClick={onClose}>لغو</Button><Button disabled={busy} onClick={async () => { const r = await run(() => api(`/api/buildings/${buildingId}/units/${unitId}/opening`, { body: { amount: amount || "0", direction } }), { success: "مقادیر اولیه ذخیره شد" }); if (r) onClose(); }}>ذخیره</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Occupancies({ buildingId, detail, canWrite, reload }: { buildingId: string; detail: UnitDetail; canWrite: boolean; reload: () => Promise<void> }) {
  const [form, setForm] = React.useState<{ id?: string; entryDate: string | null; exitDate: string | null; description: string; addReminder: boolean } | null>(null);
  const { run, busy } = useAction();
  return (
    <div className="px-5 py-4">
      {form ? (
        <div className="space-y-4">
          <Button variant="outline" size="sm" onClick={() => setForm(null)}><X />بستن</Button>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="تاریخ ورود" required><DatePicker value={form.entryDate} onChange={(v) => setForm({ ...form, entryDate: v })} /></Field>
            <Field label="تاریخ خروج"><DatePicker clearable value={form.exitDate} onChange={(v) => setForm({ ...form, exitDate: v })} /></Field>
          </div>
          <Field label="توضیحات" htmlFor="oc-desc" required><Textarea id="oc-desc" maxLength={200} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
          {!form.id && <label className="flex items-center gap-2 text-sm"><Switch checked={form.addReminder} onCheckedChange={(c) => setForm({ ...form, addReminder: c })} />تاریخ تخلیه در یادآوری ثبت شود</label>}
          <Button disabled={busy || !form.entryDate} onClick={async () => {
            const body = { entryDate: form.entryDate, exitDate: form.exitDate, description: form.description, addReminder: form.addReminder };
            const r = await run(() => api(form.id ? `/api/buildings/${buildingId}/units/${detail.id}/occupancies/${form.id}` : `/api/buildings/${buildingId}/units/${detail.id}/occupancies`, { method: form.id ? "PUT" : "POST", body }), { success: "ذخیره شد", refresh: false });
            if (r) { setForm(null); reload(); }
          }}>ذخیره گردش ساکنین</Button>
        </div>
      ) : (
        <>
          {canWrite && <Button variant="outline-primary" size="sm" onClick={() => setForm({ entryDate: null, exitDate: null, description: "", addReminder: false })}><PlusCircle />افزودن</Button>}
          <ul className="mt-3 divide-y divide-border">
            {detail.occupancies.length === 0 && <li className="py-6 text-center text-sm text-muted-foreground">موردی ثبت نشده است.</li>}
            {detail.occupancies.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <span>ورود: {formatJalali(o.entryDate)} — خروج: {o.exitDate ? formatJalali(o.exitDate) : "—"}<span className="block text-muted-foreground">{o.description}</span></span>
                {canWrite && <span className="flex gap-1.5">
                  <Button variant="outline-primary" size="sm" onClick={() => setForm({ id: o.id, entryDate: o.entryDate.slice(0, 10), exitDate: o.exitDate?.slice(0, 10) ?? null, description: o.description, addReminder: false })}>ویرایش</Button>
                  <Button variant="outline-danger" size="sm" onClick={async () => { const r = await run(() => api(`/api/buildings/${buildingId}/units/${detail.id}/occupancies/${o.id}`, { method: "DELETE" }), { refresh: false }); if (r !== undefined) reload(); }}>حذف</Button>
                </span>}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function Vehicles({ buildingId, detail, canWrite, reload }: { buildingId: string; detail: UnitDetail; canWrite: boolean; reload: () => Promise<void> }) {
  const [form, setForm] = React.useState<{ type: "CAR" | "MOTORCYCLE"; p1: string; letter: string; p2: string; region: string; ownerName: string; description: string } | null>(null);
  const { run, busy } = useAction();
  const plate = form ? (form.type === "CAR" ? `${form.p1}${form.letter}${form.p2}-${form.region}` : `${form.p1}-${form.p2}`) : "";
  return (
    <div className="px-5 py-4">
      {form ? (
        <div className="space-y-4">
          <Button variant="outline" size="sm" onClick={() => setForm(null)}><X />بستن</Button>
          <div className="flex gap-4 text-sm">
            {(["CAR", "MOTORCYCLE"] as const).map((t) => <label key={t} className="flex items-center gap-1.5"><input type="radio" checked={form.type === t} onChange={() => setForm({ ...form, type: t })} />{VEHICLE_TYPE_LABEL[t]}</label>)}
          </div>
          <div dir="ltr" className="flex items-center gap-1 rounded-xl border-2 border-foreground/70 p-1.5">
            <span className="rounded bg-blue-700 px-1.5 py-2 text-[10px] font-bold text-white">I.R.<br />IRAN</span>
            {form.type === "CAR" ? (<>
              <Input aria-label="دو رقم" className="w-14 text-center" maxLength={2} value={form.p1} onChange={(e) => setForm({ ...form, p1: e.target.value })} />
              <NativeSelect aria-label="حرف" className="w-24" value={form.letter} onChange={(e) => setForm({ ...form, letter: e.target.value })}>{PLATE_LETTERS.map((l) => <option key={l} value={l}>{l}</option>)}</NativeSelect>
              <Input aria-label="سه رقم" className="w-16 text-center" maxLength={3} value={form.p2} onChange={(e) => setForm({ ...form, p2: e.target.value })} />
              <span className="mx-1 h-8 w-px bg-border" />
              <Input aria-label="کد شهر" className="w-14 text-center" maxLength={2} value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })} />
            </>) : (<>
              <Input aria-label="سه رقم" className="w-16 text-center" maxLength={3} value={form.p1} onChange={(e) => setForm({ ...form, p1: e.target.value })} />
              <Input aria-label="پنج رقم" className="w-24 text-center" maxLength={5} value={form.p2} onChange={(e) => setForm({ ...form, p2: e.target.value })} />
            </>)}
          </div>
          <Field label="نام مالک پلاک" htmlFor="v-owner" required><Input id="v-owner" value={form.ownerName} onChange={(e) => setForm({ ...form, ownerName: e.target.value })} /></Field>
          <Field label="توضیحات" htmlFor="v-desc"><Textarea id="v-desc" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
          <Button disabled={busy || !form.ownerName || !form.p1 || !form.p2} onClick={async () => {
            const r = await run(() => api(`/api/buildings/${buildingId}/units/${detail.id}/vehicles`, { body: { type: form.type, plate, ownerName: form.ownerName, description: form.description || null } }), { success: "پلاک ذخیره شد", refresh: false });
            if (r) { setForm(null); reload(); }
          }}>ذخیره پلاک‌ها</Button>
        </div>
      ) : (
        <>
          {canWrite && <Button variant="outline-primary" size="sm" onClick={() => setForm({ type: "CAR", p1: "", letter: "ب", p2: "", region: "", ownerName: "", description: "" })}><PlusCircle />افزودن پلاک</Button>}
          <ul className="mt-3 divide-y divide-border">
            {detail.vehicles.length === 0 && <li className="py-6 text-center text-sm text-muted-foreground">پلاکی ثبت نشده است.</li>}
            {detail.vehicles.map((v) => (
              <li key={v.id} className="flex items-center justify-between gap-2 py-3 text-sm">
                <span><span className="font-semibold tabular" dir="ltr">{toPersianDigits(v.plate)}</span> — {VEHICLE_TYPE_LABEL[v.type]}<span className="block text-muted-foreground">{v.ownerName}{v.description ? ` — ${v.description}` : ""}</span></span>
                {canWrite && <Button variant="outline-danger" size="sm" onClick={async () => { const r = await run(() => api(`/api/buildings/${buildingId}/units/${detail.id}/vehicles/${v.id}`, { method: "DELETE" }), { refresh: false }); if (r !== undefined) reload(); }}>حذف</Button>}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
