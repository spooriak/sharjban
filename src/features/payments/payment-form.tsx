"use client";
import * as React from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Field } from "@/components/shared/field";
import { MoneyInput } from "@/components/shared/money-input";
import { DatePicker } from "@/components/shared/date-picker";
import { api } from "@/lib/api-client";
import { useAction } from "@/hooks/use-mutation";
import { todayIso, formatJalali } from "@/lib/jalali";
import { formatMoney } from "@/lib/money";
import { PAYMENT_METHOD_LABEL, PAYER_LABEL } from "@/lib/labels";
import { AttachmentsField, uploadFiles } from "@/features/shared/attachments";
import { unitLabel, type LookupsDTO } from "@/features/shared/types";

const schema = z.object({
  unitId: z.string().min(1, "واحد را انتخاب کنید"),
  fundId: z.string().optional(),
  amount: z.string().min(1, "مبلغ را وارد کنید").refine((v) => /^\d+$/.test(v) && BigInt(v) > 0n, "مبلغ باید بیشتر از صفر باشد"),
  date: z.string().min(1, "تاریخ را انتخاب کنید"),
  method: z.enum(["CASH", "CARD", "TRANSFER", "CHEQUE", "ONLINE", "OTHER"]),
  payer: z.enum(["RESIDENT", "OWNER"]),
  referenceCode: z.string().max(100).optional(),
  description: z.string().max(500, "حداکثر ۵۰۰ کاراکتر").optional(),
  targetChargeItemId: z.string().optional(),
});
type Values = z.infer<typeof schema>;

export interface PaymentInitial extends Partial<Values> { id?: string }

/** Registers a receipt (staff) or a payment notice (resident). */
export function PaymentFormDialog({ open, onOpenChange, buildingId, lookups, mode, initial, attachmentsEnabled }: {
  open: boolean; onOpenChange: (o: boolean) => void; buildingId: string; lookups: LookupsDTO; mode: "staff" | "notice"; initial?: PaymentInitial; attachmentsEnabled: boolean;
}) {
  const { run, busy } = useAction();
  const [files, setFiles] = React.useState<File[]>([]);
  const [openItemsState, setOpenItems] = React.useState<{ unitId: string; items: { id: string; date: string; remaining: string; description: string }[] }>({ unitId: "", items: [] });
  const defaultFund = lookups.funds.find((f) => f.isDefault)?.id ?? lookups.funds[0]?.id ?? "";
  const { register, handleSubmit, control, formState, setError } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { unitId: lookups.units.length === 1 ? lookups.units[0].id : "", fundId: defaultFund, amount: "", date: todayIso(), method: "TRANSFER", payer: "RESIDENT", referenceCode: "", description: "", targetChargeItemId: "", ...initial },
  });
  const unitId = useWatch({ control, name: "unitId" });
  React.useEffect(() => {
    if (!unitId || !open) return;
    let alive = true;
    api<{ items: { id: string; date: string; remaining: string; description: string }[] }>(`/api/buildings/${buildingId}/statement/${unitId}?view=open`)
      .then((r) => alive && setOpenItems({ unitId, items: r.items }))
      .catch(() => alive && setOpenItems({ unitId, items: [] }));
    return () => { alive = false; };
  }, [unitId, buildingId, open]);
  const openItems = openItemsState.unitId === unitId ? openItemsState.items : [];

  const isEdit = !!initial?.id;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <DialogHeader><DialogTitle>{mode === "notice" ? "اعلام واریزی" : isEdit ? "ویرایش دریافتی" : "ثبت دریافتی"}</DialogTitle></DialogHeader>
        <form className="contents" onSubmit={handleSubmit(async (v) => {
          const body = { ...v, targetChargeItemId: v.targetChargeItemId || null, fundId: v.fundId || null };
          const url = mode === "notice" ? `/api/buildings/${buildingId}/payments/notice` : isEdit ? `/api/buildings/${buildingId}/payments/${initial!.id}` : `/api/buildings/${buildingId}/payments`;
          const r = await run(() => api<{ item: { id: string } }>(url, { method: isEdit ? "PUT" : "POST", body }), { success: mode === "notice" ? "اعلام واریزی ثبت شد و پس از تایید مدیر اعمال می‌شود" : "دریافتی ثبت شد", setError });
          if (r) {
            if (files.length) await uploadFiles(buildingId, "payment", r.item.id, files);
            onOpenChange(false);
          }
        })}>
          <DialogBody className="grid gap-4 sm:grid-cols-2">
            <Field label="واحد" htmlFor="p-unit" required error={formState.errors.unitId?.message} className="sm:col-span-2">
              <NativeSelect id="p-unit" {...register("unitId")}>
                <option value="">انتخاب واحد…</option>
                {lookups.units.map((u) => <option key={u.id} value={u.id}>{unitLabel(u)}</option>)}
              </NativeSelect>
            </Field>
            <Field label="مبلغ" required error={formState.errors.amount?.message}>
              <Controller control={control} name="amount" render={({ field }) => <MoneyInput value={field.value} onChange={field.onChange} unit={lookups.currencyUnit} invalid={!!formState.errors.amount} />} />
            </Field>
            <Field label="تاریخ" required error={formState.errors.date?.message}>
              <Controller control={control} name="date" render={({ field }) => <DatePicker value={field.value} onChange={(v) => field.onChange(v ?? "")} invalid={!!formState.errors.date} />} />
            </Field>
            {mode === "staff" && (
              <Field label="صندوق دریافت‌کننده" htmlFor="p-fund" required error={formState.errors.fundId?.message}>
                <NativeSelect id="p-fund" {...register("fundId")}>{lookups.funds.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</NativeSelect>
              </Field>
            )}
            <Field label="روش پرداخت" htmlFor="p-method">
              <NativeSelect id="p-method" {...register("method")}>{Object.entries(PAYMENT_METHOD_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</NativeSelect>
            </Field>
            <Field label="پرداخت‌کننده (تفکیک)" htmlFor="p-payer">
              <NativeSelect id="p-payer" {...register("payer")}>{Object.entries(PAYER_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</NativeSelect>
            </Field>
            <Field label="کد پیگیری" htmlFor="p-ref"><Input id="p-ref" dir="ltr" className="text-left" {...register("referenceCode")} /></Field>
            {openItems.length > 0 && (
              <Field label="بابت بدهی (اختیاری)" htmlFor="p-target" hint="در صورت عدم انتخاب، پرداخت به ترتیب به قدیمی‌ترین بدهی‌ها اعمال می‌شود." className="sm:col-span-2">
                <NativeSelect id="p-target" {...register("targetChargeItemId")}>
                  <option value="">تسویه خودکار (قدیمی‌ترین بدهی)</option>
                  {openItems.map((i) => <option key={i.id} value={i.id}>{formatJalali(i.date)} — {i.description} — مانده {formatMoney(BigInt(i.remaining), lookups.currencyUnit)}</option>)}
                </NativeSelect>
              </Field>
            )}
            <Field label="توضیحات" htmlFor="p-desc" className="sm:col-span-2" error={formState.errors.description?.message}>
              <Textarea id="p-desc" maxLength={500} {...register("description")} />
            </Field>
          </DialogBody>
          <DialogFooter className="justify-between">
            <AttachmentsField buildingId={buildingId} type="payment" id={initial?.id} files={files} onFiles={setFiles} enabled={attachmentsEnabled} />
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => onOpenChange(false)}>لغو</Button>
              <Button type="submit" disabled={busy}>{mode === "notice" ? "ارسال" : "ذخیره"}</Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
