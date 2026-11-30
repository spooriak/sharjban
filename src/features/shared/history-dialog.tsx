"use client";
import * as React from "react";
import { Gem } from "lucide-react";
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { api, ApiError } from "@/lib/api-client";
import { formatJalaliDateTime } from "@/lib/jalali";
import { AUDIT_ACTION_LABEL } from "@/lib/labels";

interface Log { id: string; action: string; actorName: string; createdAt: string }

/** "تاریخچه" — audit trail of a record. */
export function HistoryButton({ buildingId, type, id, locked }: { buildingId: string; type: string; id: string; locked?: boolean }) {
  const [open, setOpen] = React.useState(false);
  const [items, setItems] = React.useState<Log[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  return (
    <Dialog open={open} onOpenChange={(o) => {
      setOpen(o);
      if (o) {
        setItems(null);
        setError(null);
        api<{ items: Log[] }>(`/api/buildings/${buildingId}/history?type=${type}&id=${id}`).then((r) => setItems(r.items)).catch((e) => setError(e instanceof ApiError ? e.message : "خطا"));
      }
    }}>
      <Button variant="outline-primary" size="sm" onClick={() => setOpen(true)}>
        {locked && <Gem className="text-violet-500" />}تاریخچه
      </Button>
      <DialogContent size="sm">
        <DialogHeader><DialogTitle>تاریخچه تغییرات</DialogTitle></DialogHeader>
        <DialogBody>
          {error && <p className="text-sm text-danger">{error}</p>}
          {!error && items === null && <p className="text-sm text-muted-foreground">در حال بارگذاری…</p>}
          {items?.length === 0 && <p className="text-sm text-muted-foreground">سابقه‌ای ثبت نشده است.</p>}
          <ol className="relative space-y-4 border-r border-border pr-4">
            {items?.map((l) => (
              <li key={l.id} className="relative">
                <span className="absolute top-1.5 -right-[21px] size-2.5 rounded-full bg-primary" />
                <div className="text-sm font-semibold">{AUDIT_ACTION_LABEL[l.action.split(".").pop() ?? ""] ?? l.action}</div>
                <div className="text-xs text-muted-foreground">{l.actorName} — {formatJalaliDateTime(new Date(l.createdAt))}</div>
              </li>
            ))}
          </ol>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
