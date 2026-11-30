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
  identifier: z.string().trim().min(3, "موبایل یا ایمیل را وارد کنید"),
  password: z.string().min(1, "رمز عبور را وارد کنید"),
});

export function LoginForm({ next }: { next?: string }) {
  const { register, handleSubmit, formState } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema) });
  const [busy, setBusy] = React.useState(false);
  return (
    <form
      className="space-y-4"
      onSubmit={handleSubmit(async (v) => {
        setBusy(true);
        try {
          await api("/api/auth/login", { body: v });
          const safe = next && next.startsWith("/") && !next.startsWith("//") ? next : "/buildings";
          window.location.assign(safe);
        } catch (e) {
          toast.error(e instanceof ApiError ? e.message : "خطا در ورود");
          setBusy(false);
        }
      })}
    >
      <Field label="شماره موبایل یا ایمیل" htmlFor="identifier" error={formState.errors.identifier?.message}>
        <Input id="identifier" dir="ltr" autoComplete="username" className="text-left" {...register("identifier")} />
      </Field>
      <Field label="رمز عبور" htmlFor="password" error={formState.errors.password?.message}>
        <Input id="password" type="password" dir="ltr" autoComplete="current-password" className="text-left" {...register("password")} />
      </Field>
      <Button type="submit" variant="outline-primary" className="h-11 w-full" disabled={busy}>{busy ? "در حال ورود…" : "ورود"}</Button>
    </form>
  );
}
