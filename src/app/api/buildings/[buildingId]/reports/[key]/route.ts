import { buildingRoute } from "@/server/http/api";
import { AppError } from "@/server/errors";
import { REPORTS, runReport, type ReportKey } from "@/server/services/report.service";
import { jalaliMonthRange, todayIso } from "@/lib/jalali";

export const GET = buildingRoute({ permission: "reports.read" }, async (req, { ctx, params }) => {
  if (!REPORTS.some((r) => r.key === params.key)) throw new AppError("NOT_FOUND");
  const sp = req.nextUrl.searchParams;
  const m = jalaliMonthRange(todayIso());
  return runReport(ctx, params.key as ReportKey, sp.get("from") ?? m.from, sp.get("to") ?? todayIso());
});
