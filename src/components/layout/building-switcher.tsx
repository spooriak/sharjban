"use client";
import * as React from "react";
import Link from "next/link";
import { Building2, Store, ChevronsUpDown, PlusCircle, Check } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { toPersianDigits } from "@/lib/digits";
import { LogoMark } from "./logo";

export interface Membership { buildingId: string; buildingName: string; kind: "RESIDENTIAL" | "COMMERCIAL"; roleLabel: string; unitNumber: string | null; daysRemaining: number | null }

/** Workspace-style switcher at the top of the sidebar (logo + product + current building). */
export function BuildingSwitcher({ current, memberships }: { current: { id: string; name: string; roleLabel: string; kind: "RESIDENTIAL" | "COMMERCIAL" }; memberships: Membership[] }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className="flex w-full min-w-0 items-center gap-2.5 rounded-xl p-1.5 text-right hover:bg-muted" aria-label="انتخاب ساختمان">
          <LogoMark className="size-8 shrink-0" />
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block text-[15px] font-bold">شارژبان</span>
            <span className="block truncate text-[12px] text-muted-foreground">{current.kind === "COMMERCIAL" ? "تجاری · " : ""}{current.name}</span>
          </span>
          <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-1.5" align="start">
        {(["RESIDENTIAL", "COMMERCIAL"] as const).map((kind) => {
          const list = memberships.filter((m) => m.kind === kind);
          if (list.length === 0) return null;
          const Icon = kind === "COMMERCIAL" ? Store : Building2;
          return (
            <div key={kind} data-kind={kind === "COMMERCIAL" ? "commercial" : undefined}>
              <div className="px-2.5 py-1.5 text-[12px] text-muted-foreground">{kind === "COMMERCIAL" ? "مجتمع‌های تجاری" : "ساختمان‌های مسکونی"}</div>
              <ul className="max-h-72 overflow-y-auto">
                {list.map((m, i) => (
                  <li key={`${m.buildingId}-${i}`}>
                    <Link href={`/b/${m.buildingId}/dashboard`} className={cn("flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm hover:bg-muted", m.buildingId === current.id && "bg-muted")}>
                      <span className="flex size-8 items-center justify-center rounded-lg bg-primary-soft text-primary-soft-foreground"><Icon className="size-4" /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{m.buildingName}</span>
                        <span className="block text-[12px] text-muted-foreground">{m.roleLabel}{m.unitNumber ? ` · ${kind === "COMMERCIAL" ? "واحد تجاری" : "واحد"} ${toPersianDigits(m.unitNumber)}` : ""}</span>
                      </span>
                      {m.buildingId === current.id && <Check className="size-4 text-primary" />}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
        <div className="mt-1 border-t border-border pt-1">
          <Link href="/buildings?create=1" className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm hover:bg-muted"><PlusCircle className="size-4 text-muted-foreground" />ایجاد ساختمان</Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}
