"use client";
import * as React from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Field } from "@/components/shared/field";
import { MoneyInput } from "@/components/shared/money-input";
import { DatePicker } from "@/components/shared/date-picker";
import { api } from "@/lib/api-client";
import { useAction } from "@/hooks/use-mutation";
import { todayIso } from "@/lib/jalali";
import { PAYER_LABEL } from "@/lib/labels";
import type { LookupsDTO } from "@/features/shared/types";

const amount = z.string().min(1, "مبلغ را وارد کنید").refine((v) => /^\d+$/.test(v) && BigInt(v) > 0n, "مبلغ باید بیشتر از صفر باشد");

const payoutSchema = z.object({ fundId: z.string().min(1, "صندوق را انتخاب کنید"), amount, date: z.string().min(1), payer: z.enum(["RESIDENT", "OWNER"]), description: z.string().max(200).optional() });
const adjSchema = z.object({ direction: z.enum(["DEBIT", "CREDIT"]), amount, date: z.string().min(1), payer: z.enum(["RESIDENT", "OWNER"]), reason: z.string().trim().min(1, "شرح الزامی است").max(200) });

/** پرداخت به واحد (refund of prepayment) */
export function PayoutDialog({ open, onOpenChange, buildingId, unitId, lookups }: { open: boolean; onOpenChange: (o: boolean) => void; buildingId: string; unitId: string; lookups: LookupsDTO }) {
  const { run, busy } = useAction();
  const { register, handleSubmit, control, formState, setError } = useForm<z.infer<typeof payoutSchema>>({
    resolver: zodResolver(payoutSchema), defaultValues: { fundId: lookups.funds[0]?.id ?? "", amount: "", date: todayIso(), payer: "RESIDENT", description: "" },
  });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader><DialogTitle>پرداخت به واحد</DialogTitle></DialogHeader>
        <form className="contents" onSubmit={handleSubmit(async (v) => {
          const r = await run(() => api(`/api/buildings/${buildingId}/payouts`, { body: { ...v, unitId } }), { success: "پرداخت به واحد ثبت شد", setError });
          if (r) onOpenChange(false);
        })}>
          <DialogBody className="space-y-4">
            <Field label="از صندوق" htmlFor="po-fund" required><NativeSelect id="po-fund" {...register("fundId")}>{lookups.funds.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</NativeSelect></Field>
            <Field label="مبلغ" required error={formState.errors.amount?.message}><Controller control={control} name="amount" render={({ field }) => <MoneyInput value={field.value} onChange={field.onChange} unit={lookups.currencyUnit} />} /></Field>
            <Field label="تاریخ" required><Controller control={control} name="date" render={({ field }) => <DatePicker value={field.value} onChange={(v) => field.onChange(v ?? "")} />} /></Field>
            <Field label="تفکیک" htmlFor="po-payer"><NativeSelect id="po-payer" {...register("payer")}>{Object.entries(PAYER_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</NativeSelect></Field>
            <Field label="توضیحات" htmlFor="po-desc"><Input id="po-desc" {...register("description")} /></Field>
          </DialogBody>
          <DialogFooter><Button variant="ghost" onClick={() => onOpenChange(false)}>لغو</Button><Button type="submit" disabled={busy}>ثبت</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** اصلاحیه / تخفیف خوش‌حسابی */
export function AdjustmentDialog({ open, onOpenChange, buildingId, unitId, lookups }: { open: boolean; onOpenChange: (o: boolean) => void; buildingId: string; unitId: string; lookups: LookupsDTO }) {
  const { run, busy } = useAction();
  const { register, handleSubmit, control, formState, setError } = useForm<z.infer<typeof adjSchema>>({
    resolver: zodResolver(adjSchema), defaultValues: { direction: "CREDIT", amount: "", date: todayIso(), payer: "RESIDENT", reason: "" },
  });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader><DialogTitle>ثبت اصلاحیه / تخفیف</DialogTitle></DialogHeader>
        <form className="contents" onSubmit={handleSubmit(async (v) => {
          const r = await run(() => api(`/api/buildings/${buildingId}/adjustments`, { body: { ...v, unitId } }), { success: "اصلاحیه ثبت شد", setError });
          if (r) onOpenChange(false);
        })}>
          <DialogBody className="space-y-4">
            <Field label="نوع" htmlFor="adj-dir" required>
              <NativeSelect id="adj-dir" {...register("direction")}><option value="CREDIT">کاهش بدهی (تخفیف / بستانکار)</option><option value="DEBIT">افزایش بدهی (بدهکار)</option></NativeSelect>
            </Field>
            <Field label="مبلغ" required error={formState.errors.amount?.message}><Controller control={control} name="amount" render={({ field }) => <MoneyInput value={field.value} onChange={field.onChange} unit={lookups.currencyUnit} />} /></Field>
            <Field label="تاریخ" required><Controller control={control} name="date" render={({ field }) => <DatePicker value={field.value} onChange={(v) => field.onChange(v ?? "")} />} /></Field>
            <Field label="تفکیک" htmlFor="adj-payer"><NativeSelect id="adj-payer" {...register("payer")}>{Object.entries(PAYER_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</NativeSelect></Field>
            <Field label="شرح" htmlFor="adj-reason" required error={formState.errors.reason?.message}><Input id="adj-reason" placeholder="مثلاً تخفیف خوش‌حسابی" {...register("reason")} /></Field>
          </DialogBody>
          <DialogFooter><Button variant="ghost" onClick={() => onOpenChange(false)}>لغو</Button><Button type="submit" disabled={busy}>ثبت</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
