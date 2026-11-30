import Link from "next/link";
import { CURRENT_RELEASE } from "@/lib/changelog";
import { toPersianDigits } from "@/lib/digits";
import { cn } from "@/lib/utils";

/** «نسخه ۱.۴.۰» — opens the release notes. */
export function VersionLink({ className }: { className?: string }) {
  return (
    <Link href="/changelog" className={cn("flex items-center gap-1.5 text-[12px] text-muted-foreground hover:text-foreground", className)} title="تاریخچه نسخه‌ها">
      <span className="size-1.5 rounded-full bg-success" aria-hidden />
      نسخه {toPersianDigits(CURRENT_RELEASE.version)}
    </Link>
  );
}
