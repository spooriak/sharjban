"use client";
import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/shared/field";
import { api, ApiError } from "@/lib/api-client";

const schema = z.object({
  name: z.string().trim().min(1, "نام الزامی است").max(100),
  password: z.string().min(8, "رمز عبور باید حداقل ۸ کاراکتر باشد").max(128),
  confirm: z.string(),
}).refine((v) => v.password === v.confirm, { message: "تکرار رمز عبور مطابقت ندارد", path: ["confirm"] });

export function AcceptForm({ token, defaultName, loggedInAs }: { token: string; defaultName: string; loggedInAs: string | null }) {
  const { register, handleSubmit, formState } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), defaultValues: { name: defaultName, password: loggedInAs ? "unused-pass" : "", confirm: loggedInAs ? "unused-pass" : "" } });
  const [busy, setBusy] = React.useState(false);
  return (
    <form className="space-y-4" onSubmit={handleSubmit(async (v) => {
      setBusy(true);
      try {
        const r = await api<{ buildingId: string }>("/api/auth/invitations/accept", { body: { token, name: v.name, password: v.password } });
        window.location.assign(`/b/${r.buildingId}/dashboard`);
      } catch (e) {
        toast.error(e instanceof ApiError ? e.message : "خطا");
        setBusy(false);
      }
    })}>
      {loggedInAs ? (
        <p className="rounded-lg bg-primary-soft p-3 text-sm text-primary-soft-foreground">شما با حساب «{loggedInAs}» وارد شده‌اید؛ دعوت به همین حساب افزوده می‌شود.</p>
      ) : (
        <>
          <Field label="نام و نام خانوادگی" htmlFor="name" error={formState.errors.name?.message} required><Input id="name" {...register("name")} /></Field>
          <Field label="رمز عبور" htmlFor="password" error={formState.errors.password?.message} required><Input id="password" type="password" dir="ltr" autoComplete="new-password" {...register("password")} /></Field>
          <Field label="تکرار رمز عبور" htmlFor="confirm" error={formState.errors.confirm?.message} required><Input id="confirm" type="password" dir="ltr" autoComplete="new-password" {...register("confirm")} /></Field>
        </>
      )}
      <Button type="submit" className="w-full" disabled={busy}>پذیرش دعوت و ورود</Button>
    </form>
  );
}
