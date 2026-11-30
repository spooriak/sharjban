"use client";
import * as React from "react";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";

/** Confirmation dialog, optionally asking for a reason (void / reject). */
export function ConfirmDialog({ open, onOpenChange, title, description, confirmLabel = "تایید", destructive, withReason, reasonLabel = "دلیل (اختیاری)", busy, onConfirm }: {
  open: boolean; onOpenChange: (o: boolean) => void; title: string; description?: string; confirmLabel?: string; destructive?: boolean; withReason?: boolean; reasonLabel?: string; busy?: boolean;
  onConfirm: (reason: string | null) => void | Promise<void>;
}) {
  const [reason, setReason] = React.useState("");
  return (
    <Dialog open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) setReason(""); }}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {withReason && (
          <DialogBody>
            <label className="mb-1.5 block text-sm" htmlFor="confirm-reason">{reasonLabel}</label>
            <Textarea id="confirm-reason" maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} />
          </DialogBody>
        )}
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>انصراف</Button>
          <Button variant={destructive ? "destructive" : "default"} disabled={busy} onClick={() => onConfirm(reason.trim() || null)}>{confirmLabel}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
