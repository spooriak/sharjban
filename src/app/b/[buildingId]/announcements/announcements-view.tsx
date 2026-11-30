"use client";
import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowDown, ArrowUp, Gem, MoreVertical, Pencil, Plus, Trash2, X } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Textarea } from "@/components/ui/input";
import { Switch } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/shared/field";
import { DatePicker } from "@/components/shared/date-picker";
import { EmptyState } from "@/components/shared/empty-state";
import { Fab } from "@/components/shared/fab";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { api } from "@/lib/api-client";
import { useAction } from "@/hooks/use-mutation";
import { formatJalali } from "@/lib/jalali";
import { toPersianDigits } from "@/lib/digits";

interface A { id: string; title: string; body: string; createdAt: string }
interface P { id: string; question: string; closesAt: string | null; isClosed: boolean; myOptionId: string | null; totalVotes: number; options: { id: string; text: string; votes: number }[] }

export function AnnouncementsView(p: { buildingId: string; tab: string; items: A[]; polls: P[]; canWrite: boolean; canVote: boolean; pollsEnabled: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [form, setForm] = React.useState<{ id?: string; title: string; body: string; notify: boolean } | null>(null);
  const [pollForm, setPollForm] = React.useState<{ question: string; options: string[]; closesAt: string | null } | null>(null);
  const [del, setDel] = React.useState<{ url: string; title: string } | null>(null);
  const { run, busy } = useAction();
  const setTab = (t: string) => { const n = new URLSearchParams(params.toString()); n.set("tab", t); router.replace(`${pathname}?${n}`, { scroll: false }); };
  const base = `/api/buildings/${p.buildingId}`;
  return (
    <>
      <Tabs value={p.tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="news">خبر</TabsTrigger>
          <TabsTrigger value="polls">{!p.pollsEnabled && <Gem className="size-4 text-violet-500" />}نظرسنجی</TabsTrigger>
          <TabsTrigger value="sms"><Gem className="size-4 text-violet-500" />پیامک</TabsTrigger>
        </TabsList>
        <TabsContent value="news" className="space-y-4">
          {p.items.length === 0 && <Card><EmptyState /></Card>}
          {p.items.map((a, i) => (
            <Card key={a.id} className="p-5">
              <div className="flex items-start justify-between gap-2">
                <div><h2 className="text-lg font-bold">{a.title}</h2><div className="text-xs text-muted-foreground tabular">{formatJalali(a.createdAt.slice(0, 10))}</div></div>
                {p.canWrite && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label="عملیات"><MoreVertical /></Button></DropdownMenuTrigger>
                    <DropdownMenuContent align="start">
                      <DropdownMenuItem onSelect={() => setForm({ id: a.id, title: a.title, body: a.body, notify: false })}><Pencil />ویرایش</DropdownMenuItem>
                      {i > 0 && <DropdownMenuItem onSelect={() => run(() => api(`${base}/announcements/${a.id}`, { method: "PATCH", body: { direction: "up" } }))}><ArrowUp />انتقال به بالا</DropdownMenuItem>}
                      {i < p.items.length - 1 && <DropdownMenuItem onSelect={() => run(() => api(`${base}/announcements/${a.id}`, { method: "PATCH", body: { direction: "down" } }))}><ArrowDown />انتقال به پایین</DropdownMenuItem>}
                      <DropdownMenuItem variant="danger" onSelect={() => setDel({ url: `${base}/announcements/${a.id}`, title: "حذف خبر" })}><Trash2 />حذف</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
              <p className="mt-4 leading-8 whitespace-pre-line">{a.body}</p>
            </Card>
          ))}
        </TabsContent>
        <TabsContent value="polls" className="space-y-4">
          {!p.pollsEnabled ? <Card className="p-6 text-center text-sm text-warning">پلن شما قابلیت استفاده از این ویژگی را ندارد.</Card> : (
            <>
              {p.canWrite && <Button variant="outline-primary" onClick={() => setPollForm({ question: "", options: ["", ""], closesAt: null })}><Plus />نظرسنجی جدید</Button>}
              {p.polls.length === 0 && <Card><EmptyState title="نظرسنجی فعالی وجود ندارد." /></Card>}
              {p.polls.map((poll) => (
                <Card key={poll.id} className="p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div><h2 className="font-bold">{poll.question}</h2><div className="text-xs text-muted-foreground">{toPersianDigits(poll.totalVotes)} رأی{poll.closesAt ? ` — مهلت تا ${formatJalali(poll.closesAt.slice(0, 10))}` : ""} {poll.isClosed && <Badge>پایان یافته</Badge>}</div></div>
                    {p.canWrite && <Button variant="ghost" size="icon-sm" aria-label="حذف نظرسنجی" onClick={() => setDel({ url: `${base}/polls/${poll.id}`, title: "حذف نظرسنجی" })}><Trash2 /></Button>}
                  </div>
                  <ul className="mt-4 space-y-2">
                    {poll.options.map((o) => {
                      const pct = poll.totalVotes ? Math.round((o.votes * 100) / poll.totalVotes) : 0;
                      const voted = !!poll.myOptionId;
                      return (
                        <li key={o.id}>
                          <button type="button" disabled={voted || poll.isClosed || !p.canVote || busy} onClick={() => run(() => api(`${base}/polls/${poll.id}`, { body: { optionId: o.id } }), { success: "رأی شما ثبت شد" })}
                            className="relative w-full overflow-hidden rounded-xl border border-border px-4 py-2.5 text-right text-sm enabled:hover:border-primary disabled:cursor-default">
                            {(voted || poll.isClosed) && <span className="absolute inset-y-0 right-0 bg-primary-soft" style={{ width: `${pct}%` }} />}
                            <span className="relative flex justify-between gap-2"><span>{o.text}{poll.myOptionId === o.id && " ✓"}</span>{(voted || poll.isClosed) && <span className="tabular">٪{toPersianDigits(pct)}</span>}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </Card>
              ))}
            </>
          )}
        </TabsContent>
        <TabsContent value="sms">
          <Card className="p-6 text-sm leading-7 text-muted-foreground">ارسال پیامک گروهی نیازمند اتصال به سرویس‌دهنده پیامک (مانند کاوه‌نگار) است و پس از تعیین سرویس‌دهنده و اعتبار پیامک فعال می‌شود. تا آن زمان اطلاعیه‌ها به‌صورت اعلان درون‌برنامه‌ای برای اعضا ارسال می‌شوند.</Card>
        </TabsContent>
      </Tabs>
      {p.canWrite && p.tab === "news" && <Fab label="ایجاد خبر" onClick={() => setForm({ title: "", body: "", notify: true })} />}
      {form && (
        <Dialog open onOpenChange={(o) => !o && setForm(null)}>
          <DialogContent size="md">
            <DialogHeader><DialogTitle>{form.id ? "ویرایش خبر" : "ایجاد خبر"}</DialogTitle></DialogHeader>
            <DialogBody className="space-y-4">
              <Field label="تیتر خبر" htmlFor="n-title" required counter={`${toPersianDigits(form.title.length)} / ۵۰`}><Input id="n-title" maxLength={50} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
              <Field label="متن خبر" htmlFor="n-body" required><Textarea id="n-body" rows={10} maxLength={5000} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} /></Field>
              {!form.id && <label className="flex items-center gap-2 text-sm"><Switch checked={form.notify} onCheckedChange={(c) => setForm({ ...form, notify: c })} />ارسال اعلان برای اعضا</label>}
            </DialogBody>
            <DialogFooter><Button variant="ghost" onClick={() => setForm(null)}>لغو</Button><Button disabled={busy || !form.title.trim() || !form.body.trim()} onClick={async () => { const r = await run(() => api(form.id ? `${base}/announcements/${form.id}` : `${base}/announcements`, { method: form.id ? "PUT" : "POST", body: form }), { success: "ذخیره شد" }); if (r) setForm(null); }}>ذخیره</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      )}
      {pollForm && (
        <Dialog open onOpenChange={(o) => !o && setPollForm(null)}>
          <DialogContent size="md">
            <DialogHeader><DialogTitle>نظرسنجی جدید</DialogTitle></DialogHeader>
            <DialogBody className="space-y-4">
              <Field label="سوال" htmlFor="pl-q" required><Input id="pl-q" maxLength={200} value={pollForm.question} onChange={(e) => setPollForm({ ...pollForm, question: e.target.value })} /></Field>
              {pollForm.options.map((o, i) => (
                <div key={i} className="flex gap-2"><Input aria-label={`گزینه ${i + 1}`} placeholder={`گزینه ${toPersianDigits(i + 1)}`} maxLength={100} value={o} onChange={(e) => setPollForm({ ...pollForm, options: pollForm.options.map((x, j) => (j === i ? e.target.value : x)) })} />
                  {pollForm.options.length > 2 && <Button variant="ghost" size="icon" aria-label="حذف گزینه" onClick={() => setPollForm({ ...pollForm, options: pollForm.options.filter((_, j) => j !== i) })}><X /></Button>}</div>
              ))}
              {pollForm.options.length < 10 && <Button variant="link" className="px-0" onClick={() => setPollForm({ ...pollForm, options: [...pollForm.options, ""] })}><Plus />افزودن گزینه</Button>}
              <Field label="مهلت شرکت (اختیاری)"><DatePicker clearable value={pollForm.closesAt} onChange={(v) => setPollForm({ ...pollForm, closesAt: v })} /></Field>
            </DialogBody>
            <DialogFooter><Button variant="ghost" onClick={() => setPollForm(null)}>لغو</Button><Button disabled={busy} onClick={async () => { const r = await run(() => api(`${base}/polls`, { body: { ...pollForm, options: pollForm.options.filter((x) => x.trim()) } }), { success: "نظرسنجی ایجاد شد" }); if (r) setPollForm(null); }}>ایجاد</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      )}
      <ConfirmDialog open={!!del} onOpenChange={(o) => !o && setDel(null)} title={del?.title ?? ""} destructive confirmLabel="حذف" busy={busy}
        onConfirm={async () => { const r = await run(() => api(del!.url, { method: "DELETE" }), { success: "حذف شد" }); if (r !== undefined) setDel(null); }} />
    </>
  );
}
