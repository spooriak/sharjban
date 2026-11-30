"use client";
import * as React from "react";
import Link from "next/link";
import { Menu, X, AlertTriangle } from "lucide-react";
import { Dialog as D } from "radix-ui";
import { SidebarNav, type SidebarGroup } from "./sidebar";
import { NotificationsBell } from "./notifications-bell";
import { BuildingSwitcher, type Membership } from "./building-switcher";
import { GlobalSearch, SearchTrigger } from "./global-search";
import { UserMenu } from "./user-menu";
import { PlanCard, type PlanInfo } from "./plan-card";
import { HeaderToolsContext } from "./header-tools";
import { LogoMark } from "./logo";
import { VersionLink } from "./version-link";

export interface ShellProps {
  buildingId: string;
  buildingName: string;
  kind: "RESIDENTIAL" | "COMMERCIAL";
  userName: string;
  userDetail: string;
  roleLabel: string;
  groups: SidebarGroup[];
  memberships: Membership[];
  unread: number;
  readOnlyReason: string | null;
  canManage: boolean;
  isStaff: boolean;
  isPlatformAdmin: boolean;
  plan: PlanInfo | null;
  children: React.ReactNode;
}

function SidebarBody(p: ShellProps & { onNavigate?: () => void }) {
  return (
    <>
      <div className="px-3 pt-3">
        <BuildingSwitcher current={{ id: p.buildingId, name: p.buildingName, roleLabel: p.roleLabel, kind: p.kind }} memberships={p.memberships} />
        {p.isStaff && <SearchTrigger className="mt-3 w-full" />}
      </div>
      <SidebarNav buildingId={p.buildingId} groups={p.groups} onNavigate={p.onNavigate} />
      <div className="space-y-2 p-3">
        {p.plan && p.canManage && <PlanCard buildingId={p.buildingId} plan={p.plan} />}
        <UserMenu name={p.userName} detail={p.userDetail} isPlatformAdmin={p.isPlatformAdmin} />
        <VersionLink className="px-2" />
      </div>
    </>
  );
}

export function AppShell(p: ShellProps) {
  const [open, setOpen] = React.useState(false);
  const kindAttr = p.kind === "COMMERCIAL" ? "commercial" : undefined;
  // Portaled UI (dialogs, popovers) renders under <body>, so the accent is also set on <html>.
  React.useEffect(() => {
    const el = document.documentElement;
    if (kindAttr) el.dataset.kind = kindAttr;
    else delete el.dataset.kind;
    return () => { delete el.dataset.kind; };
  }, [kindAttr]);
  const tools = (
    <>
      {p.isStaff && <SearchTrigger className="hidden w-56 lg:flex" />}
      <span className="hidden lg:inline-flex"><NotificationsBell initialUnread={p.unread} /></span>
    </>
  );
  return (
    <HeaderToolsContext.Provider value={{ tools, buildingName: p.buildingName }}>
      <div className="min-h-dvh lg:pr-[264px]" data-kind={kindAttr}>
        {p.isStaff && <GlobalSearch buildingId={p.buildingId} />}
        {/* Desktop sidebar (right side in RTL) */}
        <aside className="fixed inset-y-0 right-0 z-40 hidden w-[264px] flex-col border-l border-border bg-sidebar lg:flex no-print">
          <SidebarBody {...p} />
        </aside>

        {/* Mobile drawer */}
        <D.Root open={open} onOpenChange={setOpen}>
          <D.Portal>
            <D.Overlay className="fixed inset-0 z-50 bg-black/40 lg:hidden" />
            <D.Content className="fixed inset-y-0 right-0 z-50 flex w-[280px] max-w-[86vw] flex-col bg-sidebar shadow-xl outline-none lg:hidden" aria-describedby={undefined}>
              <D.Title className="sr-only">منو</D.Title>
              <D.Close className="absolute top-3 left-3 z-10 rounded-lg p-2 hover:bg-muted" aria-label="بستن منو"><X className="size-5" /></D.Close>
              <SidebarBody {...p} onNavigate={() => setOpen(false)} />
            </D.Content>
          </D.Portal>
        </D.Root>

        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-border bg-background/90 px-4 backdrop-blur lg:hidden no-print">
          <Link href={`/b/${p.buildingId}/dashboard`} className="flex min-w-0 flex-1 items-center gap-2.5">
            <LogoMark className="size-8 shrink-0" />
            <span className="truncate text-[15px] font-bold">شارژبان</span>
          </Link>
          {p.isStaff && <SearchTrigger compact />}
          <NotificationsBell initialUnread={p.unread} />
          <button type="button" className="flex size-10 items-center justify-center rounded-[10px] border border-border bg-card shadow-card" onClick={() => setOpen(true)} aria-label="باز کردن منو">
            <Menu className="size-5" />
          </button>
        </header>

        {p.readOnlyReason && (
          <div className="mx-4 mt-4 flex flex-wrap items-center gap-2 rounded-[14px] border border-warning/30 bg-warning-soft px-4 py-3 text-sm text-warning md:mx-8 no-print" role="status">
            <AlertTriangle className="size-4 shrink-0" />
            <span className="flex-1">{p.readOnlyReason} اطلاعات قبلی قابل مشاهده است اما امکان ثبت یا ویرایش وجود ندارد.</span>
            {p.canManage && <Link className="font-semibold underline" href={`/b/${p.buildingId}/subscription`}>تمدید اشتراک</Link>}
          </div>
        )}

        <main className="mx-auto w-full max-w-[1320px] px-4 pt-5 pb-28 md:px-8 md:pt-8 lg:pb-12">{p.children}</main>
      </div>
    </HeaderToolsContext.Provider>
  );
}
