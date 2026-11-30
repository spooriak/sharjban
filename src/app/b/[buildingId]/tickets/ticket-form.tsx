"use client";
import * as React from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { api } from "@/lib/api-client";
import { useAction } from "@/hooks/use-mutation";
import { toPersianDigits } from "@/lib/digits";

export function TicketForm({ buildingId }: { buildingId: string }) {
  const [body, setBody] = React.useState("");
  const [sms, setSms] = React.useState(false);
  const { run, busy } = useAction();
  return (
    <Card className="overflow-hidden">
      <Textarea aria-label="متن درخواست" className="min-h-28 rounded-none border-0 shadow-none focus-visible:ring-0" placeholder="درخواست خود را ثبت کنید …" maxLength={400} value={body} onChange={(e) => setBody(e.target.value)} />
      <div className="flex items-center justify-between gap-3 border-t border-border bg-muted/40 px-4 py-3">
        <label className="flex items-center gap-2 text-sm"><Checkbox checked={sms} onCheckedChange={(c) => setSms(!!c)} />دریافت پاسخ از طریق پیامک</label>
        <div className="flex items-center gap-3"><span className="text-xs text-muted-foreground tabular">{toPersianDigits(body.length)} / ۴۰۰</span>
          <Button disabled={busy || !body.trim()} onClick={async () => { const r = await run(() => api(`/api/buildings/${buildingId}/tickets`, { body: { body, smsReply: sms } }), { success: "تیکت ثبت شد" }); if (r) setBody(""); }}>ارسال</Button>
        </div>
      </div>
    </Card>
  );
}
