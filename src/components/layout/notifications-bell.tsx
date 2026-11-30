"use client";
import * as React from "react";
import Link from "next/link";
import { Bell, MailOpen } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api-client";
import { relativeTimeFa } from "@/lib/jalali";
import { toPersianDigits } from "@/lib/digits";

interface N { id: string; title: string; body: string; createdAt: string; readAt: string | null; link: string | null; building?: { name: string } | null }

export function NotificationsBell({ initialUnread }: { initialUnread: number }) {
  const [unread, setUnread] = React.useState(initialUnread);
  const [items, setItems] = React.useState<N[] | null>(null);
  const load = async () => {
    const r = await api<{ items: N[]; unread: number }>("/api/notifications?take=5").catch(() => null);
    if (r) {
      setItems(r.items);
      setUnread(r.unread);
    }
  };
  return (
    <Popover onOpenChange={(o) => o && load()}>
      <PopoverTrigger asChild>
        <button type="button" className="relative flex size-10 items-center justify-center rounded-[10px] border border-border bg-card text-foreground/80 shadow-card hover:bg-muted" aria-label={`اعلانات${unread ? ` (${unread} خوانده نشده)` : ""}`}>
          <Bell className="size-5" />
          {unread > 0 && <span className="absolute -top-1.5 -left-1.5 flex min-w-[18px] items-center justify-center rounded-full border-2 border-background bg-primary px-1 text-[10px] font-bold text-white">{toPersianDigits(unread > 99 ? "99+" : unread)}</span>}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0" align="end">
        <div className="border-b border-border px-4 py-3 text-center font-bold">اعلانات</div>
        <div className="max-h-80 space-y-2 overflow-y-auto p-3">
          {items === null && <p className="py-6 text-center text-sm text-muted-foreground">در حال بارگذاری…</p>}
          {items?.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">اعلانی وجود ندارد.</p>}
          {items?.map((n) => (
            <Link key={n.id} href={n.link ?? "/notifications"} className="block rounded-xl border border-border p-3 text-sm hover:bg-muted">
              <div className="mb-1 flex items-center justify-between text-xs text-muted-foreground">
                <span className={n.readAt ? "" : "font-bold text-foreground"}>{n.title}</span>
                {!n.readAt && <MailOpen className="size-4 text-primary" />}
              </div>
              <p className="line-clamp-2">{n.body}</p>
              <div className="mt-1 text-xs text-muted-foreground">{relativeTimeFa(new Date(n.createdAt))}</div>
            </Link>
          ))}
        </div>
        <div className="flex justify-between gap-2 border-t border-border p-3">
          <Button asChild variant="outline" size="sm"><Link href="/notifications">لیست اعلانات</Link></Button>
          <Button variant="outline" size="sm" onClick={async () => { await api("/api/notifications", { method: "PATCH", body: {} }).catch(() => null); setUnread(0); load(); }}>خواندن همه</Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
