"use client";
import * as React from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { NativeSelect, Textarea } from "@/components/ui/input";
import { Field } from "@/components/shared/field";
import { MoneyInput } from "@/components/shared/money-input";
import { DatePicker } from "@/components/shared/date-picker";
import { AttachmentsField, uploadFiles } from "@/features/shared/attachments";
import { api } from "@/lib/api-client";
import { useAction } from "@/hooks/use-mutation";
import { todayIso } from "@/lib/jalali";
import type { LookupsDTO } from "@/features/shared/types";

const schema = z.object({
  categoryId: z.string().min(1, "نوع را انتخاب کنید"),
  fundId: z.string().min(1, "صندوق را انتخاب کنید"),
  amount: z.string().min(1, "مبلغ را وارد کنید").refine((v) => /^\d+$/.test(v) && BigInt(v) > 0n, "مبلغ باید بیشتر از صفر باشد"),
  date: z.string().min(1, "تاریخ را انتخاب کنید"),
  description: z.string().max(100, "حداکثر ۱۰۰ کاراکتر").optional(),
});
type Values = z.infer<typeof schema>;
export interface MoneyDocInitial extends Partial<Values> { id?: string }

/** Expense (هزینه) or income (درآمد) form. */
export function MoneyDocDialog({ kind, open, onOpenChange, buildingId, lookups, initial, attachmentsEnabled }: { kind: "expense" | "income"; open: boolean; onOpenChange: (o: boolean) => void; buildingId: string; lookups: LookupsDTO; initial?: MoneyDocInitial; attachmentsEnabled: boolean }) {
  const { run, busy } = useAction();
  const [files, setFiles] = React.useState<File[]>([]);
  const cats = kind === "expense" ? lookups.expenseCategories.filter((c) => c.systemKey !== "PERIODIC_CHARGE" && c.systemKey !== "LATE_PENALTY") : lookups.incomeCategories;
  const { register, handleSubmit, control, formState, setError } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { categoryId: cats[0]?.id ?? "", fundId: lookups.funds.find((f) => f.isDefault)?.id ?? lookups.funds[0]?.id ?? "", amount: "", date: todayIso(), description: "", ...initial },
  });
  const isEdit = !!initial?.id;
  const label = kind === "expense" ? "هزینه" : "درآمد";
  const base = `/api/buildings/${buildingId}/${kind === "expense" ? "expenses" : "incomes"}`;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <DialogHeader><DialogTitle>{isEdit ? `ویرایش ${label}` : `ثبت ${label}`}</DialogTitle></DialogHeader>
        <form className="contents" onSubmit={handleSubmit(async (v) => {
          const r = await run(() => api<{ item: { id: string } }>(isEdit ? `${base}/${initial!.id}` : base, { method: isEdit ? "PUT" : "POST", body: v }), { success: `${label} ذخیره شد`, setError });
          if (r) {
            if (files.length) await uploadFiles(buildingId, kind, r.item.id, files);
            onOpenChange(false);
          }
        })}>
          <DialogBody className="grid gap-4 sm:grid-cols-2">
            <Field label={`نوع ${label}`} htmlFor="m-cat" required error={formState.errors.categoryId?.message} className="sm:col-span-2">
              <NativeSelect id="m-cat" {...register("categoryId")}>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</NativeSelect>
            </Field>
            <Field label="مبلغ" required error={formState.errors.amount?.message}>
              <Controller control={control} name="amount" render={({ field }) => <MoneyInput value={field.value} onChange={field.onChange} unit={lookups.currencyUnit} invalid={!!formState.errors.amount} />} />
            </Field>
            <Field label="تاریخ" required error={formState.errors.date?.message}>
              <Controller control={control} name="date" render={({ field }) => <DatePicker value={field.value} onChange={(v) => field.onChange(v ?? "")} />} />
            </Field>
            <Field label={kind === "expense" ? "پرداخت از صندوق" : "واریز به صندوق"} htmlFor="m-fund" required className="sm:col-span-2">
              <NativeSelect id="m-fund" {...register("fundId")}>{lookups.funds.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</NativeSelect>
            </Field>
            <Field label="توضیحات" htmlFor="m-desc" className="sm:col-span-2" error={formState.errors.description?.message}><Textarea id="m-desc" maxLength={100} rows={2} {...register("description")} /></Field>
          </DialogBody>
          <DialogFooter className="justify-between">
            <AttachmentsField buildingId={buildingId} type={kind} id={initial?.id} files={files} onFiles={setFiles} enabled={attachmentsEnabled} />
            <div className="flex gap-2"><Button variant="ghost" onClick={() => onOpenChange(false)}>لغو</Button><Button type="submit" disabled={busy}>ذخیره</Button></div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
