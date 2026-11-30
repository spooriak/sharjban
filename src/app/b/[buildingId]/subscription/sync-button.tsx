"use client";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api-client";
import { useAction } from "@/hooks/use-mutation";

export function SyncButton({ buildingId }: { buildingId: string }) {
  const { run, busy } = useAction();
  return <Button variant="outline" disabled={busy} onClick={() => run(() => api(`/api/buildings/${buildingId}/subscription/sync`, { body: {} }), { success: "وضعیت اشتراک با وب‌سایت همگام شد" })}><RefreshCw />همگام‌سازی</Button>;
}
