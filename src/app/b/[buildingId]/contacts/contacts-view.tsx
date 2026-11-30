"use client";
import * as React from "react";
import { Pencil, Phone, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/shared/field";
import { FilterBar } from "@/components/shared/filter-bar";
import { EmptyState } from "@/components/shared/empty-state";
import { Fab } from "@/components/shared/fab";
import { api } from "@/lib/api-client";
import { useAction } from "@/hooks/use-mutation";
import { toPersianDigits } from "@/lib/digits";

interface C { id: string; name: string; phone: string; category: string | null; description: string | null }

export function ContactsView({ buildingId, canWrite, items }: { buildingId: string; canWrite: boolean; items: C[] }) {
  const [form, setForm] = React.useState<{ id?: string; name: string; phone: string; category: string; description: string } | null>(null);
  const { run, busy } = useAction();
  return (
    <>
      <Card className="overflow-hidden">
        <FilterBar dateRange={false} />
        {items.length === 0 ? <EmptyState /> : (
          <ul className="divide-y divide-border">
            {items.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 p-4">
                <div><div className="font-semibold">{c.name} {c.category && <Badge variant="primary">{c.category}</Badge>}</div>{c.description && <div className="text-sm text-muted-foreground">{c.description}</div>}</div>
                <div className="flex items-center gap-1">
                  <Button asChild variant="outline" size="sm"><a href={`tel:${c.phone}`} dir="ltr"><Phone />{toPersianDigits(c.phone)}</a></Button>
                  {canWrite && <>
                    <Button variant="ghost" size="icon-sm" aria-label="ویرایش" onClick={() => setForm({ ...c, category: c.category ?? "", description: c.description ?? "" })}><Pencil /></Button>
                    <Button variant="ghost" size="icon-sm" aria-label="حذف" onClick={() => run(() => api(`/api/buildings/${buildingId}/contacts/${c.id}`, { method: "DELETE" }), { success: "حذف شد" })}><Trash2 /></Button>
                  </>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {canWrite && <Fab label="افزودن مخاطب" onClick={() => setForm({ name: "", phone: "", category: "", description: "" })} />}
      {form && (
        <Dialog open onOpenChange={(o) => !o && setForm(null)}>
          <DialogContent size="sm">
            <DialogHeader><DialogTitle>{form.id ? "ویرایش مخاطب" : "مخاطب جدید"}</DialogTitle></DialogHeader>
            <DialogBody className="space-y-4">
              <Field label="نام" htmlFor="ct-n" required><Input id="ct-n" maxLength={100} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
              <Field label="شماره تماس" htmlFor="ct-p" required><Input id="ct-p" dir="ltr" maxLength={30} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
              <Field label="دسته (مثلاً تاسیسات، آسانسور)" htmlFor="ct-c"><Input id="ct-c" maxLength={50} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></Field>
              <Field label="توضیحات" htmlFor="ct-d"><Input id="ct-d" maxLength={300} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
            </DialogBody>
            <DialogFooter><Button variant="ghost" onClick={() => setForm(null)}>لغو</Button><Button disabled={busy || !form.name.trim() || !form.phone.trim()} onClick={async () => {
              const r = await run(() => api(form.id ? `/api/buildings/${buildingId}/contacts/${form.id}` : `/api/buildings/${buildingId}/contacts`, { method: form.id ? "PUT" : "POST", body: { name: form.name, phone: form.phone, category: form.category || null, description: form.description || null } }), { success: "ذخیره شد" });
              if (r) setForm(null);
            }}>ذخیره</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
