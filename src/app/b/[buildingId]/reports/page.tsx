import Link from "next/link";
import { notFound } from "next/navigation";
import { ChartPie, ChevronLeft } from "lucide-react";
import { getBuildingContext } from "@/server/context";
import { REPORTS } from "@/server/services/report.service";
import { PageHeader } from "@/components/shared/page-header";
import { Card } from "@/components/ui/card";

export const metadata = { title: "گزارشات سیستم" };

export default async function ReportsPage({ params, searchParams }: { params: Promise<{ buildingId: string }>; searchParams: Promise<{ q?: string }> }) {
  const { buildingId } = await params;
  const { q } = await searchParams;
  const ctx = await getBuildingContext(buildingId);
  if (!ctx.permissions.has("reports.read")) notFound();
  const list = REPORTS.filter((r) => !q || r.title.includes(q) || r.description.includes(q));
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="گزارشات سیستم" icon={<ChartPie />} />
      <form className="mb-4"><input name="q" defaultValue={q} aria-label="جستجو" placeholder="جستجو در گزارش‌ها" className="h-11 w-full rounded-full border border-input bg-card px-5 text-sm" /></form>
      <div className="space-y-3">
        {list.map((r) => (
          <Link key={r.key} href={`/b/${buildingId}/reports/${r.key}`}>
            <Card className="mb-3 flex items-center justify-between gap-3 p-5 transition-colors hover:border-primary">
              <div><div className="font-bold">{r.title}</div><div className="mt-1 text-sm text-muted-foreground">{r.description}</div></div>
              <ChevronLeft className="size-5 text-muted-foreground" />
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
