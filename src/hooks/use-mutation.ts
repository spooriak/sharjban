"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ApiError } from "@/lib/api-client";
import type { FieldValues, Path, UseFormSetError } from "react-hook-form";

/** Run an API call, show toasts, map field errors into RHF and refresh server data. */
export function useAction() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [, startTransition] = useTransition();

  async function run<T, F extends FieldValues = FieldValues>(
    fn: () => Promise<T>,
    opts: { success?: string; setError?: UseFormSetError<F>; refresh?: boolean } = {},
  ): Promise<T | undefined> {
    setBusy(true);
    try {
      const r = await fn();
      if (opts.success) toast.success(opts.success);
      if (opts.refresh !== false) startTransition(() => router.refresh());
      return r;
    } catch (e) {
      if (e instanceof ApiError) {
        if (e.fields && opts.setError) {
          for (const [k, msg] of Object.entries(e.fields)) opts.setError(k as Path<F>, { message: msg });
        }
        toast.error(e.message);
      } else {
        toast.error("خطای غیرمنتظره رخ داد.");
      }
      return undefined;
    } finally {
      setBusy(false);
    }
  }
  return { run, busy };
}
