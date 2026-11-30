"use client";
import * as React from "react";
import Link from "next/link";
import { ArrowRight, MailOpen, Mail, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api-client";
import { useAction } from "@/hooks/use-mutation";
import { relativeTimeFa, formatJalaliDateTime } from "@/lib/jalali";
import { cn } from "@/lib/utils";

interface Item { id: string; title: string; body: string; link: string | null; readAt: string | null; createdAt: string; buildingName: string | null }

export function NotificationsView({ items }: { items: Item[] }) {
  const [selected, setSelected] = React.useState<Item | null>(null);
  const { run } = useAction();
  return (
    <main className="mx-auto max-w-6xl p-3 md:p-8">
      <div className="mb-4 flex items-center gap-2">
        <Button variant="ghost" size="icon" onClick={() => history.back()} aria-label="بازگشت"><ArrowRight /></Button>
        <h1 className="text-xl font-bold">اعلانات</h1>
      </div>
      <div className="grid gap-4 overflow-hidden rounded-2xl border border-border bg-card shadow-card md:grid-cols-[360px_1fr]">
        <div className="flex max-h-[75dvh] flex-col border-b border-border md:border-b-0 md:border-l">
          <div className="border-b border-border p-4 text-center font-bold">لیست اعلانات</div>
          <ul className="flex-1 space-y-2 overflow-y-auto p-3">
            {items.length === 0 && <li className="py-10 text-center text-sm text-muted-foreground">اعلانی وجود ندارد.</li>}
            {items.map((n) => (
              <li key={n.id}>
                <div className={cn("cursor-pointer rounded-xl border border-border p-3 text-sm hover:bg-muted", selected?.id === n.id && "border-primary")} onClick={() => {
                  setSelected(n);
                  if (!n.readAt) run(() => api("/api/notifications", { method: "PATCH", body: { id: n.id } }));
                }}>
                  <div className="flex items-center justify-between">
                    <span className={cn("text-xs", !n.readAt && "font-bold")}>{n.title}</span>
                    {n.readAt ? <MailOpen className="size-4 text-muted-foreground" /> : <Mail className="size-4 text-primary" />}
                  </div>
                  <p className="mt-1 line-clamp-2">{n.body}</p>
                  <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                    <span>{relativeTimeFa(new Date(n.createdAt))}</span>
                    <button type="button" aria-label="حذف اعلان" className="rounded p-1 text-danger hover:bg-danger-soft" onClick={(e) => { e.stopPropagation(); if (selected?.id === n.id) setSelected(null); run(() => api("/api/notifications", { method: "DELETE", body: { id: n.id } })); }}>
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          {items.length > 0 && (
            <div className="border-t border-border p-3">
              <Button variant="outline-danger" className="w-full" onClick={() => { setSelected(null); run(() => api("/api/notifications", { method: "DELETE", body: {} }), { success: "همه اعلانات حذف شد" }); }}>حذف همه اعلانات</Button>
            </div>
          )}
        </div>
        <div className="min-h-64 p-5">
          {selected ? (
            <article>
              <h2 className="mb-1 text-lg font-bold">{selected.title}</h2>
              <p className="mb-4 text-xs text-muted-foreground">{formatJalaliDateTime(new Date(selected.createdAt))}{selected.buildingName ? ` — ${selected.buildingName}` : ""}</p>
              <p className="leading-8">{selected.body}</p>
              {selected.link && <Button asChild variant="soft" className="mt-5"><Link href={selected.link}>مشاهده</Link></Button>}
            </article>
          ) : (
            <p className="flex h-full items-center justify-center text-muted-foreground">اعلانی انتخاب نشده است!</p>
          )}
        </div>
      </div>
    </main>
  );
}
