"use client";
import * as React from "react";
import { Download, Eye, FileText, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/shared/field";
import { EmptyState } from "@/components/shared/empty-state";
import { Fab } from "@/components/shared/fab";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { ACCEPT } from "@/features/shared/attachments";
import { api } from "@/lib/api-client";
import { useAction } from "@/hooks/use-mutation";
import { formatJalali } from "@/lib/jalali";
import { toPersianDigits } from "@/lib/digits";

interface Doc { id: string; title: string; description: string | null; createdAt: string; fileId: string; fileName: string; size: number; mime: string }

export function DocumentsView({ buildingId, canWrite, docs }: { buildingId: string; canWrite: boolean; docs: Doc[] }) {
  const [open, setOpen] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [desc, setDesc] = React.useState("");
  const [file, setFile] = React.useState<File | null>(null);
  const [del, setDel] = React.useState<Doc | null>(null);
  const { run, busy } = useAction();
  return (
    <>
      {docs.length === 0 ? <Card><EmptyState /></Card> : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {docs.map((d) => (
            <Card key={d.id} className="flex flex-col gap-3 p-4">
              <div className="flex items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary-soft-foreground"><FileText className="size-5" /></span>
                <div className="min-w-0"><div className="font-semibold">{d.title}</div><div className="truncate text-xs text-muted-foreground">{d.fileName} — {toPersianDigits(Math.ceil(d.size / 1024))} کیلوبایت — {formatJalali(d.createdAt.slice(0, 10))}</div>{d.description && <p className="mt-1 text-sm text-muted-foreground">{d.description}</p>}</div>
              </div>
              <div className="mt-auto flex gap-2">
                {(d.mime.startsWith("image/") || d.mime === "application/pdf") && <Button asChild variant="outline" size="sm"><a href={`/api/buildings/${buildingId}/files/${d.fileId}?inline=1`} target="_blank" rel="noopener"><Eye />مشاهده</a></Button>}
                <Button asChild variant="outline-primary" size="sm"><a href={`/api/buildings/${buildingId}/files/${d.fileId}`}><Download />دریافت</a></Button>
                {canWrite && <Button variant="outline-danger" size="sm" onClick={() => setDel(d)}><Trash2 /></Button>}
              </div>
            </Card>
          ))}
        </div>
      )}
      {canWrite && <Fab label="افزودن سند" onClick={() => setOpen(true)} />}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent size="sm">
          <DialogHeader><DialogTitle>افزودن سند</DialogTitle></DialogHeader>
          <DialogBody className="space-y-4">
            <Field label="عنوان" htmlFor="d-title" required><Input id="d-title" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
            <Field label="توضیحات" htmlFor="d-desc"><Input id="d-desc" maxLength={300} value={desc} onChange={(e) => setDesc(e.target.value)} /></Field>
            <Field label="فایل (PDF، تصویر، Word، Excel — حداکثر ۱۰ مگابایت)" htmlFor="d-file" required><input id="d-file" type="file" accept={ACCEPT} onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="block w-full text-sm file:ml-3 file:rounded-lg file:border-0 file:bg-primary-soft file:px-3 file:py-2 file:text-primary-soft-foreground" /></Field>
          </DialogBody>
          <DialogFooter><Button variant="ghost" onClick={() => setOpen(false)}>لغو</Button><Button disabled={busy || !file || !title.trim()} onClick={async () => {
            const form = new FormData(); form.set("title", title); form.set("description", desc); form.set("file", file!);
            const r = await run(() => api(`/api/buildings/${buildingId}/documents`, { form }), { success: "سند بارگذاری شد" });
            if (r) { setOpen(false); setTitle(""); setDesc(""); setFile(null); }
          }}>بارگذاری</Button></DialogFooter>
        </DialogContent>
      </Dialog>
      <ConfirmDialog open={!!del} onOpenChange={(o) => !o && setDel(null)} title="حذف سند" destructive confirmLabel="حذف" busy={busy}
        onConfirm={async () => { const r = await run(() => api(`/api/buildings/${buildingId}/documents/${del!.id}`, { method: "DELETE" }), { success: "سند حذف شد" }); if (r !== undefined) setDel(null); }} />
    </>
  );
}
