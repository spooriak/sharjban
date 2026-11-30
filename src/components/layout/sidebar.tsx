"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, BookOpen, FileSpreadsheet, Receipt, Wallet, Landmark, KeyRound, CalendarClock, Phone,
  Building2, FolderOpen, Megaphone, Settings, ChartPie, LifeBuoy, ShoppingCart, Gem, type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { NavItem } from "./nav-items";

const ICONS: Record<string, LucideIcon> = {
  "layout-dashboard": LayoutDashboard, "book-open": BookOpen, "file-spreadsheet": FileSpreadsheet, receipt: Receipt, wallet: Wallet,
  landmark: Landmark, "key-round": KeyRound, "calendar-clock": CalendarClock, phone: Phone, "building-2": Building2,
  "folder-open": FolderOpen, megaphone: Megaphone, settings: Settings, "chart-pie": ChartPie, "life-buoy": LifeBuoy, "shopping-cart": ShoppingCart,
};

export interface SidebarGroup {
  title: string;
  items: (NavItem & { locked?: boolean; badge?: string | null })[];
}

export function SidebarNav({ buildingId, groups, onNavigate }: { buildingId: string; groups: SidebarGroup[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-3" aria-label="منوی اصلی">
      {groups.map((g) => (
        <div key={g.title}>
          <div className="mb-1 px-2.5 text-[12px] text-sidebar-muted">{g.title}</div>
          <ul className="space-y-0.5">
            {g.items.map((it) => {
              const href = `/b/${buildingId}/${it.href}`;
              const active = pathname === href || pathname.startsWith(`${href}/`);
              const Icon = ICONS[it.icon] ?? LayoutDashboard;
              return (
                <li key={it.href}>
                  <Link
                    href={href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-[14px] transition-colors",
                      active ? "bg-card font-semibold text-foreground shadow-card ring-1 ring-border" : "text-sidebar-foreground hover:bg-muted",
                    )}
                  >
                    <Icon className={cn("size-[18px] shrink-0", active ? "text-primary" : "text-sidebar-muted")} />
                    <span className="flex-1">{it.label}</span>
                    {it.badge && <span className="rounded-full bg-muted px-2 text-[11px] font-semibold text-muted-foreground ring-1 ring-border">{it.badge}</span>}
                    {it.locked && <Gem className="size-4 text-violet-500" aria-label="ویژه پلن‌های بالاتر" />}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
