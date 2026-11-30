import * as React from "react";
import { cn } from "@/lib/utils";

export const inputClass =
  "flex h-10 w-full min-w-0 rounded-[10px] border border-input bg-card px-3 py-2 text-[13.5px] text-foreground shadow-[0_1px_2px_rgba(16,24,40,.04)] transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25 disabled:cursor-not-allowed disabled:opacity-60 aria-[invalid=true]:border-danger aria-[invalid=true]:ring-danger/20";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...props }, ref) => (
  <input ref={ref} className={cn(inputClass, className)} {...props} />
));
Input.displayName = "Input";

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...props }, ref) => (
  <textarea ref={ref} className={cn(inputClass, "h-auto min-h-20 resize-y", className)} {...props} />
));
Textarea.displayName = "Textarea";

/** Styled native select: accessible, mobile-friendly, RTL-correct. */
export const NativeSelect = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(({ className, children, ...props }, ref) => (
  <div className={cn("relative w-full", className)}>
    <select ref={ref} className={cn(inputClass, "cursor-pointer appearance-none pl-8")} {...props}>
      {children}
    </select>
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="pointer-events-none absolute inset-y-0 left-2.5 my-auto size-4 text-muted-foreground"><path d="m6 9 6 6 6-6" /></svg>
  </div>
));
NativeSelect.displayName = "NativeSelect";
