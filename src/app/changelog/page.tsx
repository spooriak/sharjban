import Link from "next/link";
import { ArrowRight, History, Info } from "lucide-react";
import { CHANGELOG } from "@/lib/changelog";
import { formatJalali } from "@/lib/jalali";
import { toPersianDigits } from "@/lib/digits";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "تاریخچه نسخه‌ها" };

/** Public release notes (no private data). */
export default function ChangelogPage() {
  return (
    <main className="mx-auto max-w-3xl p-4 md:p-8">
      <Link href="/buildings" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowRight className="size-4" />بازگشت</Link>
      <div className="mb-6 flex items-center gap-3">
        <span className="flex size-11 items-center justify-center rounded-xl bg-primary-soft text-primary-soft-foreground"><History className="size-5" /></span>
        <div>
          <h1 className="text-2xl font-extrabold">تاریخچه نسخه‌ها</h1>
          <p className="text-sm text-muted-foreground">نسخه فعلی: {toPersianDigits(CHANGELOG[0].version)}</p>
        </div>
      </div>
      <ol className="space-y-4">
        {CHANGELOG.map((r, i) => (
          <li key={r.version}>
            <Card className="p-5">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold">نسخه {toPersianDigits(r.version)}</h2>
                {i === 0 && <Badge variant="success">نسخه فعلی</Badge>}
                <span className="text-sm text-muted-foreground">— {r.title}</span>
                <span className="mr-auto text-[12px] text-muted-foreground tabular">{formatJalali(r.date)}</span>
              </div>
              <ul className="list-disc space-y-1.5 pr-5 text-sm leading-7">
                {r.changes.map((c) => <li key={c}>{c}</li>)}
              </ul>
              {r.notes?.map((n) => (
                <p key={n} className="mt-3 flex items-start gap-2 rounded-[10px] bg-warning-soft p-3 text-sm text-warning"><Info className="mt-0.5 size-4 shrink-0" />{n}</p>
              ))}
            </Card>
          </li>
        ))}
      </ol>
    </main>
  );
}
