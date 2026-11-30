"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Copy, Download, Mail, MoreVertical, Plus, RefreshCw, Search } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { inputClass } from "@/components/ui/input";
import { Table, TBody, TD, TFoot, TH, THead, TR } from "@/components/ui/table";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FilterBar } from "@/components/shared/filter-bar";
import { EmptyState } from "@/components/shared/empty-state";
import { Fab } from "@/components/shared/fab";
import { UnitDialog } from "@/features/units/unit-dialog";
import { api } from "@/lib/api-client";
import { useAction } from "@/hooks/use-mutation";
import { formatMoney } from "@/lib/money";
import { toPersianDigits } from "@/lib/digits";
import { cn } from "@/lib/utils";
import type { LookupsDTO } from "@/features/shared/types";

const AVATAR = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];

interface Contact { id: string; name: string; mobile: string; relation: string; active: boolean }
interface U { id: string; number: string; title: string | null; businessName?: string | null; activity?: string | null; residentsCount: number; area: string; fixedCharge: string; isArchived: boolean; block: number | null; contacts: Contact[] }

export function UnitsView(p: { buildingId: string; units: U[]; lookups: LookupsDTO; canWrite: boolean; canInvite: boolean; buildingName: string }) {
  const router = useRouter();
  const unit = p.lookups.currencyUnit;
  const [open, setOpen] = React.useState<string | null | "new">(null);
  const [invite, setInvite] = React.useState(false);
  const active = p.units.filter((u) => !u.isArchived);
  const commercial = p.lookups.kind === "COMMERCIAL";
  const unitWord = commercial ? "واحد تجاری" : "واحد";
  const totals = {
    persons: active.reduce((s, u) => s + u.residentsCount, 0),
    area: active.reduce((s, u) => s + Math.round(Number(u.area) * 100), 0) / 100,
    fixed: active.reduce((s, u) => s + BigInt(u.fixedCharge), 0n),
  };
  return (
    <>
      <Card className="overflow-hidden">
        <FilterBar dateRange={false} selects={[{ key: "occupancy", label: "وضعیت", options: [{ value: "occupied", label: commercial ? "واحدهای دایر" : "واحدهای پر" }, { value: "empty", label: commercial ? "واحدهای خالی / تعطیل" : "واحدهای خالی" }] }, ...(p.lookups.blocks.length > 1 ? [{ key: "blockId", label: "بلوک", options: p.lookups.blocks.map((b) => ({ value: b.id, label: `بلوک ${b.number}` })) }] : []), { key: "archived", label: "بایگانی", options: [{ value: "1", label: "نمایش بایگانی‌شده‌ها" }] }]}>
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label="گزینه‌های بیشتر"><MoreVertical /></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => router.refresh()}><RefreshCw />به روز رسانی</DropdownMenuItem>
              <DropdownMenuItem asChild><a href={`/api/buildings/${p.buildingId}/export/units`}><Download />خروجی اکسل</a></DropdownMenuItem>
              {p.canWrite && <DropdownMenuItem onSelect={() => setOpen("new")}><Plus />افزودن {unitWord}</DropdownMenuItem>}
            </DropdownMenuContent>
          </DropdownMenu>
        </FilterBar>
        {p.units.length === 0 ? <EmptyState action={p.canWrite ? <Button onClick={() => setOpen("new")}><Plus />افزودن اولین {unitWord}</Button> : undefined} /> : (
          <>
            <div className="hidden md:block">
              <Table>
                <THead><TR><TH>{commercial ? "شماره" : "پلاک"}</TH><TH>{commercial ? "نام تجاری / بهره‌بردار" : "عنوان"}</TH>{commercial && <TH>صنف</TH>}<TH>{commercial ? "پرسنل" : "نفرات"}</TH><TH>متراژ</TH><TH>شارژ ثابت ({unit === "RIAL" ? "ریال" : "تومان"})</TH><TH /></TR></THead>
                <TBody>
                  {p.units.map((u) => (
                    <TR key={u.id} className={u.isArchived ? "opacity-50" : ""}>
                      <TD><span className="flex size-9 items-center justify-center rounded-full text-[12px] font-bold text-white" style={{ background: AVATAR[Number(u.number.replace(/\D/g, "") || 0) % AVATAR.length] }}>{toPersianDigits(u.number)}</span></TD>
                      <TD><div className="font-medium">{commercial && u.businessName ? <>{u.businessName}<span className="text-muted-foreground font-normal"> · {u.title}</span></> : u.title}{u.isArchived && <Badge className="mr-2">بایگانی</Badge>}</div>{u.contacts[0] && <div className="text-[12px] text-muted-foreground" dir="ltr" style={{ textAlign: "right" }}>{toPersianDigits(u.contacts[0].mobile)}</div>}</TD>
                      {commercial && <TD>{u.activity ? <Badge>{u.activity}</Badge> : "—"}</TD>}
                      <TD className="tabular">{toPersianDigits(u.residentsCount)}</TD>
                      <TD className="tabular">{toPersianDigits(u.area)}</TD>
                      <TD className="tabular">{formatMoney(BigInt(u.fixedCharge), unit, false)}</TD>
                      <TD className="text-left"><Button variant="outline-primary" size="sm" onClick={() => setOpen(u.id)}>اطلاعات {unitWord}</Button></TD>
                    </TR>
                  ))}
                </TBody>
                <TFoot><TR><TD>مجموع</TD><TD />{commercial && <TD />}<TD className="tabular">{toPersianDigits(totals.persons)}</TD><TD className="tabular">{toPersianDigits(totals.area)}</TD><TD className="tabular">{formatMoney(totals.fixed, unit, false)}</TD><TD /></TR></TFoot>
              </Table>
            </div>
            <ul className="divide-y divide-border md:hidden">
              {p.units.map((u) => (
                <li key={u.id}>
                  <button type="button" className="flex w-full items-center justify-between gap-3 p-4 text-right" onClick={() => setOpen(u.id)}>
                    <span><span className="block font-semibold">{unitWord} {toPersianDigits(u.number)} — {commercial && u.businessName ? u.businessName : u.title}</span><span className="block text-xs text-muted-foreground">{commercial && u.activity ? `${u.activity} — ` : ""}{toPersianDigits(u.residentsCount)} نفر — {toPersianDigits(u.area)} متر</span></span>
                    <span className="text-sm tabular">{formatMoney(BigInt(u.fixedCharge), unit)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>
      {p.canInvite && <Fab label="ارسال پیامک دعوت‌نامه" icon={<Mail className="size-6" />} onClick={() => setInvite(true)} />}
      {!p.canInvite && p.canWrite && <Fab label={`افزودن ${unitWord}`} onClick={() => setOpen("new")} />}
      {open && <UnitDialog buildingId={p.buildingId} unitId={open === "new" ? null : open} lookups={p.lookups} canWrite={p.canWrite} onClose={() => { setOpen(null); router.refresh(); }} />}
      {invite && <InviteDialog buildingId={p.buildingId} buildingName={p.buildingName} units={p.units} commercial={commercial} onClose={() => setInvite(false)} />}
    </>
  );
}

function InviteDialog({ buildingId, buildingName, units, onClose, commercial }: { buildingId: string; buildingName: string; units: U[]; onClose: () => void; commercial: boolean }) {
  const [q, setQ] = React.useState("");
  const [selected, setSelected] = React.useState<string[]>([]);
  const [results, setResults] = React.useState<{ name: string; unitNumber: string; link: string }[] | null>(null);
  const { run, busy } = useAction();
  const rows = units.flatMap((u) => u.contacts.map((c) => ({ ...c, unitNumber: u.number }))).filter((c) => !q || c.name.includes(q) || c.mobile.includes(q) || c.unitNumber === q);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg">
        <DialogHeader><DialogTitle>ارسال دعوت‌نامه برای ساکنین</DialogTitle></DialogHeader>
        <DialogBody className="space-y-4">
          {results ? (
            <div className="space-y-3">
              <p className="text-sm">لینک‌های دعوت ساخته شد. اگر سرویس پیامک پیکربندی نشده باشد، لینک هر نفر را کپی و برای او ارسال کنید (اعتبار: ۷ روز، یک‌بار مصرف).</p>
              <ul className="divide-y divide-border rounded-xl border border-border">
                {results.map((r) => (
                  <li key={r.link} className="flex items-center justify-between gap-2 p-3 text-sm">
                    <span>{r.name} — واحد {toPersianDigits(r.unitNumber)}</span>
                    <Button variant="outline" size="sm" onClick={() => navigator.clipboard.writeText(r.link).then(() => toast.success("لینک کپی شد"))}><Copy />کپی لینک</Button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <>
              <blockquote className="rounded-xl border-r-4 border-primary bg-muted/60 p-3 text-sm leading-7 italic">
                با سلام<br />عضویت شما در سامانه مدیریت {commercial ? "مجتمع تجاری" : "ساختمان"} «{buildingName}» انجام شد. برای مشاهده صورت‌حساب واحد و اطلاعیه‌ها از لینک اختصاصی وارد شوید.
              </blockquote>
              <div className="relative"><Search className="pointer-events-none absolute inset-y-0 right-3 my-auto size-4 text-muted-foreground" /><input aria-label="جستجو" className={cn(inputClass, "rounded-full pr-9")} placeholder="جستجو" value={q} onChange={(e) => setQ(e.target.value)} /></div>
              <ul className="max-h-80 divide-y divide-border overflow-y-auto">
                <li className="flex items-center gap-3 px-2 py-2 text-xs text-muted-foreground">
                  <Checkbox checked={rows.length > 0 && rows.every((r) => selected.includes(r.id))} onCheckedChange={(c) => setSelected(c ? rows.map((r) => r.id) : [])} aria-label="انتخاب همه" />
                  <span className="flex-1">عنوان</span><span>شماره موبایل</span>
                </li>
                {rows.map((c) => (
                  <li key={c.id}>
                    <label className="flex cursor-pointer items-center gap-3 px-2 py-2.5 hover:bg-muted/50">
                      <Checkbox checked={selected.includes(c.id)} onCheckedChange={(v) => setSelected(v ? [...selected, c.id] : selected.filter((x) => x !== c.id))} />
                      <span className="flex-1"><span className="block text-sm font-medium">{c.name}</span><span className="block text-xs text-muted-foreground">واحد: {toPersianDigits(c.unitNumber)} — {c.active ? <span className="text-success">فعال در سامانه</span> : "غیرفعال در سامانه"}</span></span>
                      <span className="text-sm tabular" dir="ltr">{toPersianDigits(c.mobile)}</span>
                    </label>
                  </li>
                ))}
                {rows.length === 0 && <li className="py-6 text-center text-sm text-muted-foreground">مخاطبی یافت نشد. ابتدا در اطلاعات واحد، شماره موبایل ساکنین را ثبت کنید.</li>}
              </ul>
            </>
          )}
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>{results ? "بستن" : "لغو"}</Button>
          {!results && <Button disabled={busy || selected.length === 0} onClick={() => run(async () => {
            const r = await api<{ results: { name: string; unitNumber: string; link: string }[]; smsDelivers: boolean }>(`/api/buildings/${buildingId}/invitations/contacts`, { body: { contactIds: selected } });
            setResults(r.results);
            toast.success(r.smsDelivers ? "دعوت‌نامه‌ها ارسال شد" : "لینک‌های دعوت ساخته شد (سرویس پیامک پیکربندی نشده است)");
          }, { refresh: false })}>ارسال ({toPersianDigits(selected.length)})</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
