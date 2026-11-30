"use client";
import * as React from "react";
import { cn } from "@/lib/utils";
import { useHeaderTools } from "@/components/layout/header-tools";

/** Sightline-style page header: eyebrow + large title on the right, tools and actions on the left. */
export function PageHeader({ title, subtitle, eyebrow, actions, className }: { title: string; subtitle?: React.ReactNode; eyebrow?: string; icon?: React.ReactNode; actions?: React.ReactNode; className?: string }) {
  const { tools, buildingName } = useHeaderTools();
  const crumb = eyebrow ?? (buildingName ? `${buildingName} · ${title}` : null);
  return (
    <div className={cn("mb-6 flex flex-wrap items-start justify-between gap-4", className)}>
      <div className="min-w-0">
        {crumb && <div className="eyebrow mb-1.5 truncate">{crumb}</div>}
        <h1 className="text-2xl font-extrabold tracking-tight md:text-[28px]">{title}</h1>
        {subtitle && <div className="mt-1.5 text-[13px] text-muted-foreground">{subtitle}</div>}
      </div>
      <div className="flex flex-wrap items-center gap-2 no-print">
        {tools}
        {actions}
        <div id="page-primary-action" className="hidden lg:contents" />
      </div>
    </div>
  );
}
