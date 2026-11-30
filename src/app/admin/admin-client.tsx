"use client";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { api } from "@/lib/api-client";
import { useAction } from "@/hooks/use-mutation";

export function AdminTicketReply({ ticketId }: { ticketId: string }) {
  const [body, setBody] = React.useState("");
  const { run, busy } = useAction();
  return (
    <div className="flex gap-2">
      <Textarea aria-label="پاسخ" rows={2} value={body} onChange={(e) => setBody(e.target.value)} />
      <div className="flex flex-col gap-1">
        <Button size="sm" disabled={busy || !body.trim()} onClick={async () => { const r = await run(() => api(`/api/admin/tickets/${ticketId}`, { body: { body, close: false } }), { success: "پاسخ ارسال شد" }); if (r) setBody(""); }}>پاسخ</Button>
        <Button size="sm" variant="outline" disabled={busy || !body.trim()} onClick={() => run(() => api(`/api/admin/tickets/${ticketId}`, { body: { body, close: true } }), { success: "پاسخ ارسال و تیکت بسته شد" })}>پاسخ و بستن</Button>
      </div>
    </div>
  );
}

export function CreateTrialForm() {
  const [v, setV] = React.useState({ name: "", mobile: "", password: "", trialDays: "14", planCode: "basic" });
  const { run, busy } = useAction();
  return (
    <div className="grid gap-2 sm:grid-cols-5">
      <Input placeholder="نام مدیر" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />
      <Input placeholder="موبایل" dir="ltr" value={v.mobile} onChange={(e) => setV({ ...v, mobile: e.target.value })} />
      <Input placeholder="رمز عبور (حداقل ۸)" type="password" dir="ltr" value={v.password} onChange={(e) => setV({ ...v, password: e.target.value })} />
      <Input placeholder="روز آزمایشی" inputMode="numeric" value={v.trialDays} onChange={(e) => setV({ ...v, trialDays: e.target.value })} />
      <Button disabled={busy} onClick={() => run(() => api("/api/admin/workspaces", { body: v }), { success: "حساب آزمایشی ایجاد شد" })}>ایجاد</Button>
    </div>
  );
}
