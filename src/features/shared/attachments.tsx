"use client";
import * as React from "react";
import { Paperclip, Download, Gem, X } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api-client";
import { Button } from "@/components/ui/button";

export const ACCEPT = ".pdf,.png,.jpg,.jpeg,.webp,.docx,.xlsx";

/** Upload helper used after a record has been created. */
export async function uploadFiles(buildingId: string, type: string, id: string, files: File[]) {
  for (const f of files) {
    const form = new FormData();
    form.set("type", type);
    form.set("id", id);
    form.set("file", f);
    try {
      await api(`/api/buildings/${buildingId}/attachments`, { form });
    } catch (e) {
      toast.error(`${f.name}: ${e instanceof ApiError ? e.message : "خطا در بارگذاری"}`);
    }
  }
}

/** File picker + existing attachments list (for edit dialogs). */
export function AttachmentsField({ buildingId, type, id, files, onFiles, enabled }: { buildingId: string; type: string; id?: string; files: File[]; onFiles: (f: File[]) => void; enabled: boolean }) {
  const [existing, setExisting] = React.useState<{ id: string; name: string }[]>([]);
  const ref = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => {
    if (!id) return;
    api<{ items: { id: string; name: string }[] }>(`/api/buildings/${buildingId}/attachments?type=${type}&id=${id}`).then((r) => setExisting(r.items)).catch(() => undefined);
  }, [buildingId, type, id]);
  return (
    <div className="space-y-2">
      <input ref={ref} type="file" multiple accept={ACCEPT} className="hidden" onChange={(e) => onFiles([...files, ...Array.from(e.target.files ?? [])])} />
      <Button type="button" variant="ghost" size="sm" disabled={!enabled} onClick={() => ref.current?.click()} title={enabled ? undefined : "پلن شما قابلیت پیوست ندارد"}>
        {!enabled && <Gem className="text-violet-500" />}<Paperclip />افزودن پیوست
      </Button>
      {existing.map((a) => (
        <a key={a.id} href={`/api/buildings/${buildingId}/files/${a.id}`} className="flex items-center gap-2 text-xs text-primary hover:underline"><Download className="size-3.5" />{a.name}</a>
      ))}
      {files.map((f, i) => (
        <div key={i} className="flex items-center gap-2 text-xs text-muted-foreground">
          <Paperclip className="size-3.5" />{f.name}
          <button type="button" aria-label="حذف" onClick={() => onFiles(files.filter((_, j) => j !== i))}><X className="size-3.5" /></button>
        </div>
      ))}
    </div>
  );
}
