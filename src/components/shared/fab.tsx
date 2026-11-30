"use client";
import * as React from "react";
import { createPortal } from "react-dom";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Primary page action. Desktop: blue button in the page header (Sightline style).
 * Mobile: floating action button (bottom-left in RTL).
 */
export const Fab = React.forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string; icon?: React.ReactNode }>(
  ({ label, icon, className, onClick, ...props }, ref) => {
    const [slot, setSlot] = React.useState<HTMLElement | null>(null);
    React.useEffect(() => {
      const el = document.getElementById("page-primary-action");
      if (el) queueMicrotask(() => setSlot(el));
    }, []);
    return (
      <>
        {slot &&
          createPortal(
            <button type="button" onClick={onClick} className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-primary px-4 text-[13.5px] font-semibold text-primary-foreground shadow-[0_1px_2px_rgba(16,24,40,.08)] hover:bg-primary/90 [&_svg]:size-[18px]">
              {icon ?? <Plus />}
              {label}
            </button>,
            slot,
          )}
        <button
          ref={ref}
          type="button"
          aria-label={label}
          title={label}
          onClick={onClick}
          className={cn(
            "fixed bottom-20 left-5 z-30 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/25 transition-transform hover:scale-105 focus-visible:ring-4 focus-visible:ring-ring/30 no-print cursor-pointer",
            slot && "lg:hidden",
            className,
          )}
          {...props}
        >
          {icon ?? <Plus className="size-6" />}
        </button>
      </>
    );
  },
);
Fab.displayName = "Fab";
