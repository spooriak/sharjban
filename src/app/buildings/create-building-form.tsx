"use client";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useRouter } from "next/navigation";
import { Input, NativeSelect } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/shared/field";
import { DatePicker } from "@/components/shared/date-picker";
import { api } from "@/lib/api-client";
import { useAction } from "@/hooks/use-mutation";
import { todayIso } from "@/lib/jalali";
import { BUILDING_KINDS } from "@/lib/terms";
import { cn } from "@/lib/utils";
import { Building2, Store } from "lucide-react";

const schema = z.object({
  name: z.string().trim().min(1, "نام ساختمان الزامی است").max(120),
  kind: z.enum(["RESIDENTIAL", "COMMERCIAL"]),
  address: z.string().max(300).optional(),
  currencyUnit: z.enum(["RIAL", "TOMAN"]),
  startDate: z.string().min(1, "تاریخ شروع الزامی است"),
});

export function CreateBuildingForm({ disabled, lockedKind }: { disabled?: boolean; lockedKind?: "RESIDENTIAL" | "COMMERCIAL" | null }) {
  const router = useRouter();
  const { run, busy } = useAction();
  const { register, handleSubmit, control, formState, setError } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema), defaultValues: { name: "", kind: lockedKind ?? "RESIDENTIAL", address: "", currencyUnit: "RIAL", startDate: todayIso() },
  });
  return (
    <form className="grid gap-4 sm:grid-cols-2" onSubmit={handleSubmit(async (v) => {
      const r = await run(() => api<{ id: string }>("/api/buildings", { body: v }), { success: "ساختمان ایجاد شد", setError, refresh: false });
      if (r) router.push(`/b/${r.id}/units`);
    })}>
      <Controller control={control} name="kind" render={({ field }) => (
        <div className="grid gap-2 sm:col-span-2 sm:grid-cols-2" role="radiogroup" aria-label="نوع ساختمان">
          {BUILDING_KINDS.map((k) => {
            const Icon = k.value === "COMMERCIAL" ? Store : Building2;
            const off = !!lockedKind && lockedKind !== k.value;
            return (
              <button key={k.value} type="button" role="radio" aria-checked={field.value === k.value} disabled={off}
                data-kind={k.value === "COMMERCIAL" ? "commercial" : undefined}
                onClick={() => field.onChange(k.value)}
                className={cn("flex items-start gap-3 rounded-[14px] border p-3 text-right transition-colors disabled:opacity-45",
                  field.value === k.value ? "border-primary bg-primary-soft" : "border-border bg-card hover:bg-muted")}>
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground"><Icon className="size-4.5" /></span>
                <span className="min-w-0">
                  <span className="block font-semibold">{k.label}</span>
                  <span className="block text-[12px] text-muted-foreground">{k.hint}</span>
                </span>
              </button>
            );
          })}
          {lockedKind && <p className="text-[12px] text-muted-foreground sm:col-span-2">نوع ساختمان بر اساس اشتراک خریداری‌شده تعیین می‌شود.</p>}
        </div>
      )} />
      <Field label="نام ساختمان" htmlFor="b-name" error={formState.errors.name?.message} required className="sm:col-span-2"><Input id="b-name" {...register("name")} /></Field>
      <Field label="آدرس" htmlFor="b-address" className="sm:col-span-2"><Input id="b-address" {...register("address")} /></Field>
      <Field label="واحد پول نمایش" htmlFor="b-cur">
        <NativeSelect id="b-cur" {...register("currencyUnit")}><option value="RIAL">ریال</option><option value="TOMAN">تومان</option></NativeSelect>
      </Field>
      <Field label="تاریخ شروع دوره مالی" error={formState.errors.startDate?.message} required>
        <Controller control={control} name="startDate" render={({ field }) => <DatePicker value={field.value} onChange={(v) => field.onChange(v ?? "")} />} />
      </Field>
      <div className="sm:col-span-2"><Button type="submit" disabled={busy || disabled}>ایجاد ساختمان</Button></div>
    </form>
  );
}
