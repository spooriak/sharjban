"use client";
import * as React from "react";
import { Direction } from "radix-ui";
import { Toaster } from "sonner";
import { ServiceWorkerRegistrar } from "./sw-registrar";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <Direction.Provider dir="rtl">
      {children}
      <Toaster dir="rtl" position="top-center" richColors closeButton toastOptions={{ style: { fontFamily: "var(--font-vazir)" } }} />
      <ServiceWorkerRegistrar />
    </Direction.Provider>
  );
}
