"use client";
import * as React from "react";
import Link from "next/link";
import { Bell, Building2, ChevronsUpDown, LogOut, Moon, Shield, Sun } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { toPersianDigits } from "@/lib/digits";
import { initials } from "@/lib/utils";

const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => { listeners.add(cb); return () => listeners.delete(cb); };
const isDark = () => document.documentElement.classList.contains("dark");


/** Sidebar footer: avatar, name and account menu (buildings, theme, admin, logout). */
export function UserMenu({ name, detail, isPlatformAdmin }: { name: string; detail: string; isPlatformAdmin: boolean }) {
  const dark = React.useSyncExternalStore(subscribe, isDark, () => false);
  const toggleTheme = () => {
    const next = !isDark();
    document.documentElement.classList.toggle("dark", next);
    try { localStorage.setItem("theme", next ? "dark" : "light"); } catch {}
    listeners.forEach((l) => l());
  };
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className="flex w-full items-center gap-2.5 rounded-xl p-2 text-right hover:bg-muted">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#f5a524] to-[#ef5da8] text-[13px] font-bold text-white">{initials(name)}</span>
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate text-[14px] font-semibold">{name}</span>
            <span className="block truncate text-[12px] text-muted-foreground" dir="auto">{toPersianDigits(detail)}</span>
          </span>
          <ChevronsUpDown className="size-4 text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side="top" className="w-60">
        <DropdownMenuLabel>{name}</DropdownMenuLabel>
        <DropdownMenuItem asChild><Link href="/buildings"><Building2 />ساختمان‌های من</Link></DropdownMenuItem>
        <DropdownMenuItem asChild><Link href="/notifications"><Bell />اعلانات</Link></DropdownMenuItem>
        <DropdownMenuItem onSelect={(e) => { e.preventDefault(); toggleTheme(); }}>{dark ? <Sun /> : <Moon />}{dark ? "حالت روشن" : "حالت تیره"}</DropdownMenuItem>
        {isPlatformAdmin && <DropdownMenuItem asChild><Link href="/admin"><Shield />پنل مدیریت سامانه</Link></DropdownMenuItem>}
        <DropdownMenuSeparator />
        <form action="/api/auth/logout" method="post">
          <DropdownMenuItem asChild variant="danger"><button type="submit" className="w-full"><LogOut />خروج</button></DropdownMenuItem>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
