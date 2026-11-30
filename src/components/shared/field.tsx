import * as React from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export function Field({ label, htmlFor, error, required, hint, className, children, counter }: {
  label: string; htmlFor?: string; error?: string; required?: boolean; hint?: React.ReactNode; className?: string; children: React.ReactNode; counter?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={htmlFor}>
        {label}
        {required && <span className="text-danger"> *</span>}
      </Label>
      {children}
      {(error || hint || counter) && (
        <div className="flex justify-between gap-2 text-xs">
          <span className={error ? "text-danger" : "text-muted-foreground"} role={error ? "alert" : undefined}>{error ?? hint}</span>
          {counter && <span className="text-muted-foreground tabular">{counter}</span>}
        </div>
      )}
    </div>
  );
}
