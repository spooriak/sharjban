"use client";
import * as React from "react";
import { Plus } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, NativeSelect } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/shared/field";
import { DatePicker } from "@/components/shared/date-picker";
import { EmptyState } from "@/components/shared/empty-state";
import { JalaliCalendar, useCalendarMonth } from "@/components/shared/jalali-calendar";
import { api } from "@/lib/api-client";
import { useAction } from "@/hooks/use-mutation";
import { formatJalaliDateTime, todayIso } from "@/lib/jalali";
import { RESERVATION_STATUS_LABEL } from "@/lib/labels";

interface Res { id: string; area: string; unit: string | null; startsAt: string; endsAt: string; note: string | null; status: keyof typeof RESERVATION_STATUS_LABEL; mine: boolean }

/** Convert an Iran-local day + HH:MM into an ISO timestamp (Asia/Tehran is UTC+03:30, no DST since 2022). */
const tehranIso = (day: string, hm: string) => `${day}T${hm}:00+03:30`;
const tehranDay = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tehran" }).format(new Date(iso));

export function CommonAreasView({ buildingId, canReview, canRequest, areas, reservations }: { buildingId: string; canReview: boolean; canRequest: boolean; userId: string; areas: { id: string; name: string; description: string | null; isActive: boolean }[]; reservations: Res[] }) {
  const cal = useCalendarMonth();
  const [day, setDay] = React.useState(todayIso());
  const [req, setReq] = React.useState<{ commonAreaId: string; day: string | null; start: string; end: string; note: string } | null>(null);
  const [areaName, setAreaName] = React.useState<string | null>(null);
  const { run, busy } = useAction();
  const approved = reservations.filter((r) => r.status === "APPROVED");
  const marks = Object.fromEntries(approved.map((r) => [tehranDay(r.startsAt), 1]));
  const review = (id: string, status: "APPROVED" | "REJECTED" | "CANCELLED") => run(() => api(`/api/buildings/${buildingId}/reservations/${id}`, { method: "PUT", body: { status } }), { success: "وضعیت رزرو به‌روز شد" });
  const item = (r: Res) => (
    <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
      <div><div className="font-semibold">{r.area}{r.unit ? ` — واحد ${r.unit}` : ""} <Badge variant={r.status === "APPROVED" ? "success" : r.status === "PENDING" ? "warning" : "default"}>{RESERVATION_STATUS_LABEL[r.status]}</Badge></div><div className="text-xs text-muted-foreground">{formatJalaliDateTime(new Date(r.startsAt))} تا {formatJalaliDateTime(new Date(r.endsAt)).split(" ")[1]}</div>{r.note && <div className="text-xs">{r.note}</div>}</div>
      <div className="flex gap-1.5">
        {canReview && r.status === "PENDING" && <><Button size="sm" onClick={() => review(r.id, "APPROVED")} disabled={busy}>تایید</Button><Button size="sm" variant="outline-danger" onClick={() => review(r.id, "REJECTED")} disabled={busy}>رد</Button></>}
        {(r.mine || canReview) && (r.status === "PENDING" || r.status === "APPROVED") && <Button size="sm" variant="ghost" onClick={() => review(r.id, "CANCELLED")} disabled={busy}>لغو</Button>}
      </div>
    </li>
  );
  return (
    <>
      <Tabs defaultValue="calendar">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <TabsList><TabsTrigger value="calendar">همه رزروها و سانس‌ها</TabsTrigger><TabsTrigger value="requests">لیست درخواست‌ها</TabsTrigger><TabsTrigger value="areas">فضاهای مشاع</TabsTrigger></TabsList>
          {canRequest && areas.length > 0 && <Button onClick={() => setReq({ commonAreaId: areas[0].id, day, start: "18:00", end: "20:00", note: "" })}><Plus />درخواست رزرو</Button>}
        </div>
        <TabsContent value="calendar">
          <Card className="p-4 sm:p-6">
            <div className="mx-auto max-w-md"><JalaliCalendar size="lg" year={cal.year} month={cal.month} onMonthChange={cal.setMonth} selected={day} onSelect={setDay} marks={marks} /></div>
            <ul className="mt-6 divide-y divide-border border-t border-border">{approved.filter((r) => tehranDay(r.startsAt) === day).map(item)}</ul>
            {approved.filter((r) => tehranDay(r.startsAt) === day).length === 0 && <EmptyState className="py-6" title="برای این روز رزروی ثبت نشده است." />}
          </Card>
        </TabsContent>
        <TabsContent value="requests"><Card className="px-5">{reservations.length === 0 ? <EmptyState /> : <ul className="divide-y divide-border">{reservations.map(item)}</ul>}</Card></TabsContent>
        <TabsContent value="areas">
          <Card className="px-5">
            <ul className="divide-y divide-border">{areas.map((a) => <li key={a.id} className="py-3 text-sm"><span className="font-semibold">{a.name}</span>{a.description && <span className="text-muted-foreground"> — {a.description}</span>}</li>)}</ul>
            {canReview && <div className="flex gap-2 py-4"><Input placeholder="عنوان فضای جدید" value={areaName ?? ""} onChange={(e) => setAreaName(e.target.value)} /><Button disabled={busy || !areaName?.trim()} onClick={async () => { const r = await run(() => api(`/api/buildings/${buildingId}/common-areas`, { body: { name: areaName, description: null, isActive: true } }), { success: "افزوده شد" }); if (r) setAreaName(null); }}>افزودن</Button></div>}
          </Card>
        </TabsContent>
      </Tabs>
      {req && (
        <Dialog open onOpenChange={(o) => !o && setReq(null)}>
          <DialogContent size="sm">
            <DialogHeader><DialogTitle>درخواست رزرو</DialogTitle></DialogHeader>
            <DialogBody className="space-y-4">
              <Field label="فضای مشاع" htmlFor="rq-a"><NativeSelect id="rq-a" value={req.commonAreaId} onChange={(e) => setReq({ ...req, commonAreaId: e.target.value })}>{areas.filter((a) => a.isActive).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</NativeSelect></Field>
              <Field label="تاریخ" required><DatePicker value={req.day} onChange={(v) => setReq({ ...req, day: v })} minIso={todayIso()} /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="از ساعت" htmlFor="rq-s"><Input id="rq-s" type="time" dir="ltr" value={req.start} onChange={(e) => setReq({ ...req, start: e.target.value })} /></Field>
                <Field label="تا ساعت" htmlFor="rq-e"><Input id="rq-e" type="time" dir="ltr" value={req.end} onChange={(e) => setReq({ ...req, end: e.target.value })} /></Field>
              </div>
              <Field label="توضیحات" htmlFor="rq-n"><Input id="rq-n" maxLength={300} value={req.note} onChange={(e) => setReq({ ...req, note: e.target.value })} /></Field>
            </DialogBody>
            <DialogFooter><Button variant="ghost" onClick={() => setReq(null)}>لغو</Button><Button disabled={busy || !req.day} onClick={async () => {
              const r = await run(() => api(`/api/buildings/${buildingId}/reservations`, { body: { commonAreaId: req.commonAreaId, startsAt: tehranIso(req.day!, req.start), endsAt: tehranIso(req.day!, req.end), note: req.note || null } }), { success: canReview ? "رزرو ثبت شد" : "درخواست رزرو ثبت شد و پس از تایید مدیر نهایی می‌شود" });
              if (r) setReq(null);
            }}>ثبت درخواست</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
