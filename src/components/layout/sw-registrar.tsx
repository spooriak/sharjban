"use client";
import * as React from "react";
import { toast } from "sonner";

/** Registers the service worker and offers a reload when a new version is waiting. */
export function ServiceWorkerRegistrar() {
  React.useEffect(() => {
    if (!("serviceWorker" in navigator) || process.env.NODE_ENV !== "production") return;
    let reloading = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (reloading) return;
      reloading = true;
      window.location.reload();
    });
    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then((reg) => {
        const prompt = (worker: ServiceWorker) =>
          toast("نسخه جدید برنامه آماده است.", {
            duration: Infinity,
            action: { label: "به‌روزرسانی", onClick: () => worker.postMessage({ type: "SKIP_WAITING" }) },
          });
        if (reg.waiting && navigator.serviceWorker.controller) prompt(reg.waiting);
        reg.addEventListener("updatefound", () => {
          const nw = reg.installing;
          nw?.addEventListener("statechange", () => {
            if (nw.state === "installed" && navigator.serviceWorker.controller) prompt(nw);
          });
        });
        const t = setInterval(() => reg.update().catch(() => undefined), 60 * 60 * 1000);
        return () => clearInterval(t);
      })
      .catch(() => undefined);
  }, []);
  return null;
}
