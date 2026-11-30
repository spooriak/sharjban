"use client";
import * as React from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api-client";
import { toPersianDigits } from "@/lib/digits";
import { cn } from "@/lib/utils";

interface Hit { type: "unit" | "contact" | "phonebook"; id: string; title: string; subtitle: string; href: string }

const openEvent = "bf:open-search";
export const openGlobalSearch = () => window.dispatchEvent(new Event(openEvent));

/** Search trigger styled as an input with a keyboard hint (Ctrl/⌘ + K). */
export function SearchTrigger({ className, compact }: { className?: string; compact?: boolean }) {
  if (compact) {
    return (
      <button type="button" onClick={openGlobalSearch} className={cn("flex size-10 items-center justify-center rounded-[10px] border border-border bg-card text-foreground/80 shadow-card hover:bg-muted", className)} aria-label="جستجو">
        <Search className="size-[18px]" />
      </button>
    );
  }
  return (
    <button type="button" onClick={openGlobalSearch} className={cn("flex h-10 items-center gap-2 rounded-[10px] border border-border bg-card px-3 text-[13.5px] text-muted-foreground shadow-card hover:bg-muted/60", className)}>
      <Search className="size-4" />
      <span className="flex-1 text-right">جستجو…</span>
      <kbd className="kbd">Ctrl K</kbd>
    </button>
  );
}

export function GlobalSearch({ buildingId }: { buildingId: string }) {
  const [open, setOpen] = React.useState(false);
  const [q, setQ] = React.useState("");
  const [result, setResult] = React.useState<{ q: string; hits: Hit[] }>({ q: "", hits: [] });
  React.useEffect(() => {
    const onOpen = () => setOpen(true);
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener(openEvent, onOpen);
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener(openEvent, onOpen); window.removeEventListener("keydown", onKey); };
  }, []);
  React.useEffect(() => {
    if (q.trim().length < 1) return;
    const t = setTimeout(async () => {
      const r = await api<{ hits: Hit[] }>(`/api/buildings/${buildingId}/search?q=${encodeURIComponent(q)}`).catch(() => null);
      setResult({ q, hits: r?.hits ?? [] });
    }, 250);
    return () => clearTimeout(t);
  }, [q, buildingId]);
  const hits = q.trim() && result.q === q ? result.hits : [];
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent size="md">
        <DialogHeader><DialogTitle>جستجو در واحدها و مخاطبین</DialogTitle></DialogHeader>
        <DialogBody>
          <Input autoFocus placeholder="شماره واحد، نام ساکن یا شماره موبایل…" value={q} onChange={(e) => setQ(e.target.value)} />
          <ul className="mt-3 divide-y divide-border">
            {hits.map((h) => (
              <li key={`${h.type}-${h.id}`}>
                <Link href={h.href} onClick={() => setOpen(false)} className="block rounded-lg px-2 py-2.5 hover:bg-muted">
                  <div className="text-sm font-medium">{toPersianDigits(h.title)}</div>
                  <div className="text-xs text-muted-foreground">{h.subtitle}</div>
                </Link>
              </li>
            ))}
            {q && result.q === q && hits.length === 0 && <li className="py-6 text-center text-sm text-muted-foreground">نتیجه‌ای یافت نشد.</li>}
          </ul>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
