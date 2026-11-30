"use client";
import * as React from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Building2 } from "lucide-react";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { NativeSelect, Textarea, Input } from "@/components/ui/input";
import { Field } from "@/components/shared/field";
import { MoneyInput } from "@/components/shared/money-input";
import { DatePicker } from "@/components/shared/date-picker";
import { UnitMultiSelect } from "@/features/shared/unit-multi-select";
import { AttachmentsField, uploadFiles } from "@/features/shared/attachments";
import { api, ApiError } from "@/lib/api-client";
import { useAction } from "@/hooks/use-mutation";
import { DIVISION_METHOD_LABEL, PAYER_LABEL } from "@/lib/labels";
import { formatMoney, fromRial, toRial, groupDigits, parseAmountInput } from "@/lib/money";
import { todayIso } from "@/lib/jalali";
import { toPersianDigits } from "@/lib/digits";
import type { LookupsDTO } from "@/features/shared/types";

const METHODS = ["UNIT_DEFAULT", "EQUAL", "EQUAL_OCCUPIED", "BY_AREA", "BY_PERSONS", "AREA_AND_PERSONS", "FIXED_PER_UNIT", "MANUAL"] as const;
type Method = (typeof METHODS)[number];

const schema = z.object({
  unitIds: z.array(z.string()).min(1, "حداقل یک واحد انتخاب کنید"),
  categoryId: z.string().min(1, "نوع بدهی را انتخاب کنید"),
  method: z.enum(METHODS),
  amount: z.string(),
  payer: z.enum(["RESIDENT", "OWNER"]),
  date: z.string().min(1, "تاریخ را انتخاب کنید"),
  description: z.string().max(100, "حداکثر ۱۰۰ کاراکتر").optional(),
});
type Values = z.infer<typeof schema>;

export interface ChargeInitial extends Partial<Values> { id?: string; manual?: Record<string, string>; sourceExpenseId?: string }

interface PreviewShare { unitId: string; number: string; title: string | null; area: string; residentsCount: number; amount: string }

export function ChargeFormDialog({ open, onOpenChange, buildingId, lookups, initial, attachmentsEnabled }: { open: boolean; onOpenChange: (o: boolean) => void; buildingId: string; lookups: LookupsDTO; initial?: ChargeInitial; attachmentsEnabled: boolean }) {
  const { run, busy } = useAction();
  const unit = lookups.currencyUnit;
  const periodic = lookups.expenseCategories.find((c) => c.systemKey === "PERIODIC_CHARGE")?.id ?? lookups.expenseCategories[0]?.id ?? "";
  const defaults: Values = { unitIds: lookups.units.map((u) => u.id), categoryId: periodic, method: "UNIT_DEFAULT", amount: "", payer: "RESIDENT", date: todayIso(), description: "" };
  const { register, handleSubmit, control, formState, setError, setValue } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { ...defaults, ...initial } });
  const [files, setFiles] = React.useState<File[]>([]);
  const [preview, setPreview] = React.useState<{ key: string; shares: PreviewShare[] }>({ key: "", shares: [] });
  const [overrides, setOverrides] = React.useState<Record<string, string>>(initial?.manual ?? {});
  const [previewError, setPreviewError] = React.useState<string | null>(null);


  const [unitIds, method, amount] = useWatch({ control, name: ["unitIds", "method", "amount"] });
  const needsAmount = method !== "UNIT_DEFAULT" && method !== "MANUAL";

  // Server-side calculation (single source of truth); debounced.
  const previewKey = JSON.stringify([unitIds, method, amount, method === "MANUAL" ? overrides : null]);
  React.useEffect(() => {
    if (!open || unitIds.length === 0) return;
    const t = setTimeout(async () => {
      try {
        const effective: Method = method === "MANUAL" ? "MANUAL" : method;
        const manual = effective === "MANUAL" ? Object.fromEntries(unitIds.map((id) => [id, overrides[id] ?? "0"])) : undefined;
        const r = await api<{ shares: PreviewShare[] }>(`/api/buildings/${buildingId}/charges/preview`, { body: { unitIds, method: effective, amount: amount || "0", manual } });
        setPreview({ key: previewKey, shares: r.shares });
        setPreviewError(null);
      } catch (e) {
        setPreview({ key: previewKey, shares: [] });
        setPreviewError(e instanceof ApiError ? e.message : "خطا در محاسبه");
      }
    }, 300);
    return () => clearTimeout(t);
  }, [open, unitIds, method, amount, overrides, buildingId, previewKey]);
  // While a new preview is loading, keep showing the previous one (avoids flicker).
  const shares = unitIds.length ? preview.shares : [];

  const rows = shares.map((s) => ({ ...s, value: method === "MANUAL" ? (overrides[s.unitId] ?? s.amount) : s.amount }));
  const total = rows.reduce((acc, r) => acc + BigInt(r.value || "0"), 0n);

  /** Editing one share switches the batch to MANUAL with the current computed values as a base. */
  const editShare = (unitId: string, text: string) => {
    const parsed = parseAmountInput(text);
    const rial = parsed === null ? "0" : toRial(parsed, unit).toString();
    if (method !== "MANUAL") {
      const base = Object.fromEntries(rows.map((r) => [r.unitId, r.value]));
      setOverrides({ ...base, [unitId]: rial });
      setValue("method", "MANUAL");
    } else setOverrides({ ...overrides, [unitId]: rial });
  };

  const isEdit = !!initial?.id;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <DialogHeader><DialogTitle>{isEdit ? "ویرایش بدهی گروهی" : "ثبت بدهی گروهی"}</DialogTitle></DialogHeader>
        <form className="contents" onSubmit={handleSubmit(async (v) => {
          if (needsAmount && !(v.amount && BigInt(v.amount) > 0n)) { setError("amount", { message: "مبلغ را وارد کنید" }); return; }
          const manual = v.method === "MANUAL" ? Object.fromEntries(v.unitIds.map((id) => [id, overrides[id] ?? "0"])) : undefined;
          const body = { ...v, amount: v.amount || "0", manual, sourceExpenseId: initial?.sourceExpenseId ?? null };
          const r = await run(() => api<{ item: { id: string } }>(isEdit ? `/api/buildings/${buildingId}/charges/${initial!.id}` : `/api/buildings/${buildingId}/charges`, { method: isEdit ? "PUT" : "POST", body }), { success: isEdit ? "بدهی ویرایش شد" : "بدهی ثبت شد", setError });
          if (r) {
            if (files.length) await uploadFiles(buildingId, "charge", r.item.id, files);
            onOpenChange(false);
          }
        })}>
          <DialogBody className="space-y-4">
            <Field label="واحدها" required error={formState.errors.unitIds?.message}>
              <Controller control={control} name="unitIds" render={({ field }) => <UnitMultiSelect units={lookups.units} value={field.value} onChange={field.onChange} invalid={!!formState.errors.unitIds} />} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="نوع بدهی" htmlFor="c-cat" required error={formState.errors.categoryId?.message}>
                <NativeSelect id="c-cat" {...register("categoryId")}>{lookups.expenseCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</NativeSelect>
              </Field>
              <Field label="روش تقسیم" htmlFor="c-method" required>
                <NativeSelect id="c-method" {...register("method")}>{METHODS.map((m) => <option key={m} value={m}>{DIVISION_METHOD_LABEL[m]}</option>)}</NativeSelect>
              </Field>
              {needsAmount && (
                <Field label={method === "FIXED_PER_UNIT" ? "مبلغ برای هر واحد" : "مبلغ کل"} required error={formState.errors.amount?.message}>
                  <Controller control={control} name="amount" render={({ field }) => <MoneyInput value={field.value} onChange={field.onChange} unit={unit} invalid={!!formState.errors.amount} />} />
                </Field>
              )}
              <Field label="تاریخ" required error={formState.errors.date?.message}>
                <Controller control={control} name="date" render={({ field }) => <DatePicker value={field.value} onChange={(v) => field.onChange(v ?? "")} />} />
              </Field>
              <Field label="تفکیک (پرداخت‌کننده)" htmlFor="c-payer">
                <NativeSelect id="c-payer" {...register("payer")}>{Object.entries(PAYER_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</NativeSelect>
              </Field>
            </div>
            <Field label="توضیحات" htmlFor="c-desc" error={formState.errors.description?.message}>
              <Textarea id="c-desc" maxLength={100} rows={2} {...register("description")} />
            </Field>

            <div>
              <h3 className="mb-2 flex items-center gap-2 font-bold"><Building2 className="size-5" />واحدها</h3>
              {previewError && <p className="mb-2 rounded-lg bg-danger-soft p-2 text-sm text-danger">{previewError}</p>}
              <ul className="space-y-2">
                {rows.map((r) => (
                  <li key={r.unitId} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 px-3 py-2">
                    <div>
                      <div className="text-sm font-semibold">واحد {toPersianDigits(r.number)} {r.title ? `(${r.title})` : ""}</div>
                      <div className="text-xs text-muted-foreground">متراژ: {toPersianDigits(r.area)} &nbsp; نفرات: {toPersianDigits(r.residentsCount)}</div>
                    </div>
                    <Input
                      aria-label={`مبلغ واحد ${r.number}`}
                      dir="ltr"
                      inputMode="numeric"
                      className="w-40 text-left tabular"
                      value={groupDigits(fromRial(BigInt(r.value || "0"), unit), true)}
                      onChange={(e) => editShare(r.unitId, e.target.value)}
                    />
                  </li>
                ))}
              </ul>
              <div className="mt-3 text-sm font-semibold">مجموع: {formatMoney(total, unit)}</div>
              {method === "MANUAL" && <p className="mt-1 text-xs text-muted-foreground">مبالغ به‌صورت دستی تعیین شده‌اند.</p>}
            </div>
          </DialogBody>
          <DialogFooter className="justify-between">
            <AttachmentsField buildingId={buildingId} type="charge" id={initial?.id} files={files} onFiles={setFiles} enabled={attachmentsEnabled} />
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => onOpenChange(false)}>لغو</Button>
              <Button type="submit" disabled={busy || rows.length === 0}>ذخیره</Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
