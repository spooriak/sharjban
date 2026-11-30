import { Inbox } from "lucide-react";
import { cn } from "@/lib/utils";

export function EmptyState({ title = "موردی برای نمایش موجود نیست!", description, action, className }: { title?: string; description?: string; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-3 px-6 py-14 text-center", className)}>
      <div className="flex size-16 items-center justify-center rounded-2xl bg-warning-soft text-warning">
        <Inbox className="size-8" />
      </div>
      <p className="font-medium text-muted-foreground">{title}</p>
      {description && <p className="max-w-md text-sm text-muted-foreground">{description}</p>}
      {action}
    </div>
  );
}
