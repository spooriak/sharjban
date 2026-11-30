"use client";
import * as React from "react";
import { Check, Pencil, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/shared/field";
import { DatePicker } from "@/components/shared/date-picker";
import { EmptyState } from "@/components/shared/empty-state";
import { Fab } from "@/components/shared/fab";
import { JalaliCalendar, useCalendarMonth } from "@/components/shared/jalali-calendar";
import { api } from "@/lib/api-client";
import { useAction } from "@/hooks/use-mutation";
import { formatJalali, formatJalaliLong, todayIso } from "@/lib/jalali";
import { cn } from "@/lib/utils";

interface R { id: string; title: string; date: string; description: string | null; isDone: boolean }

export function RemindersView({ buildingId, canWrite, items }: { buildingId: string; canWrite: boolean; items: R[] }) {
  const cal = useCalendarMonth();
  const [day, setDay] = React.useState<string>(todayIso());
  const [form, setForm] = React.useState<{ id?: string; title: string; date: string | null; description: string; isDone: boolean } | null>(null);
  const { run, busy } = useAction();
  const marks = Object.fromEntries(items.filter((r) => !r.isDone).map((r) => [r.date, 1]));
  const row = (r: R) => (
    <li key={r.id} className="flex items-start justify-between gap-2 py-3">
      <div className={cn(r.isDone && "text-muted-foreground line-through")}><div className="font-semibold">{r.title}</div><div className="text-xs text-muted-foreground">{formatJalali(r.date)}</div>{r.description && <p className="mt-1 text-sm">{r.description}</p>}</div>
      {canWrite && <div className="flex gap-1">
        <Button variant="ghost" size="icon-sm" aria-label={r.isDone ? "باز کردن" : "انجام شد"} onClick={() => run(() => api(`/api/buildings/${buildingId}/reminders/${r.id}`, { method: "PUT", body: { ...r, isDone: !r.isDone } }))}><Check className={r.isDone ? "text-success" : ""} /></Button>
        <Button variant="ghost" size="icon-sm" aria-label="ویرایش" onClick={() => setForm({ ...r, description: r.description ?? "" })}><Pencil /></Button>
        <Button variant="ghost" size="icon-sm" aria-label="حذف" onClick={() => run(() => api(`/api/buildings/${buildingId}/reminders/${r.id}`, { method: "DELETE" }), { success: "حذف شد" })}><Trash2 /></Button>
      </div>}
    </li>
  );
  const dayItems = items.filter((r) => r.date === day);
  return (
    <>
      <Tabs defaultValue="calendar">
        <TabsList><TabsTrigger value="calendar">تقویم</TabsTrigger><TabsTrigger value="list">لیست</TabsTrigger></TabsList>
        <TabsContent value="calendar">
          <Card className="p-4 sm:p-6">
            <div className="mx-auto max-w-md"><JalaliCalendar size="lg" year={cal.year} month={cal.month} onMonthChange={cal.setMonth} selected={day} onSelect={setDay} marks={marks} /></div>
            <div className="mt-6 border-t border-border pt-4">
              <h3 className="mb-2 font-semibold">{formatJalaliLong(day)}</h3>
              {dayItems.length === 0 ? <EmptyState className="py-6" /> : <ul className="divide-y divide-border">{dayItems.map(row)}</ul>}
            </div>
          </Card>
        </TabsContent>
        <TabsContent value="list">
          <Card className="px-5">{items.length === 0 ? <EmptyState /> : <ul className="divide-y divide-border">{items.map(row)}</ul>}</Card>
        </TabsContent>
      </Tabs>
      {canWrite && <Fab label="یادآوری جدید" onClick={() => setForm({ title: "", date: day, description: "", isDone: false })} />}
      {form && (
        <Dialog open onOpenChange={(o) => !o && setForm(null)}>
          <DialogContent size="sm">
            <DialogHeader><DialogTitle>{form.id ? "ویرایش یادآوری" : "یادآوری جدید"}</DialogTitle></DialogHeader>
            <DialogBody className="space-y-4">
              <Field label="عنوان" htmlFor="rm-t" required><Input id="rm-t" maxLength={100} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
              <Field label="تاریخ" required><DatePicker value={form.date} onChange={(v) => setForm({ ...form, date: v })} /></Field>
              <Field label="توضیحات" htmlFor="rm-d"><Textarea id="rm-d" maxLength={500} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
            </DialogBody>
            <DialogFooter><Button variant="ghost" onClick={() => setForm(null)}>لغو</Button><Button disabled={busy || !form.title.trim() || !form.date} onClick={async () => {
              const r = await run(() => api(form.id ? `/api/buildings/${buildingId}/reminders/${form.id}` : `/api/buildings/${buildingId}/reminders`, { method: form.id ? "PUT" : "POST", body: { title: form.title, date: form.date, description: form.description || null, isDone: form.isDone } }), { success: "ذخیره شد" });
              if (r) setForm(null);
            }}>ذخیره</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
