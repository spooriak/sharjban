import Link from "next/link";
import { ArrowLeftRight, BellRing, ChevronLeft, FileSpreadsheet, Landmark, Megaphone, Receipt, ReceiptText, Scale, Wallet, Wallet2, Undo2, CircleDollarSign } from "lucide-react";
import { getBuildingContext } from "@/server/context";
import { dashboardData, RANGE_DAYS, type RangeKey } from "@/server/services/dashboard.service";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { AreaChart, CHART_COLORS, DeltaPill, Donut, Sparkline } from "@/components/shared/viz";
import { RangeSegments, PrintButton } from "./dashboard-client";
import { addDaysIso, formatJalali, formatJalaliLong, relativeTimeFa, todayIso } from "@/lib/jalali";
import { formatMoney, formatMoneyCompact, fromRial, percentChange, type CurrencyUnit } from "@/lib/money";
import { toPersianDigits } from "@/lib/digits";
import { initials } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

export const metadata = { title: "داشبورد" };

const ISO = /^\d{4}-\d{2}-\d{2}$/;

function Kpi({ icon: Icon, label, period, value, delta, goodWhen, spark, variant, unit }: { icon: LucideIcon; label: string; period: string; value: bigint; delta: number | null; goodWhen: "up" | "down"; spark: bigint[]; variant?: "area" | "bars"; unit: CurrencyUnit }) {
  const good = delta === null || delta === 0 || (delta > 0) === (goodWhen === "up");
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between text-[13px]">
        <span className="flex items-center gap-2 text-muted-foreground"><span className="flex size-7 items-center justify-center rounded-lg bg-primary-soft text-primary"><Icon className="size-4" /></span>{label}</span>
        <span className="text-[12px] text-muted-foreground">{period}</span>
      </div>
      <div className="mt-3 truncate text-[22px] font-extrabold tracking-tight 2xl:text-[24px]" title={formatMoney(value, unit)}>{formatMoneyCompact(value, unit)}</div>
      <div className="mt-1.5 flex items-center gap-1.5 text-[12.5px] whitespace-nowrap text-muted-foreground"><DeltaPill value={delta} goodWhen={goodWhen} />نسبت به دوره قبل</div>
      <Sparkline className="mt-3 h-10 w-full" values={spark.map((v) => Number(fromRial(v, unit)))} variant={variant} color={good ? "var(--success)" : "var(--danger)"} />
    </Card>
  );
}

const ACTIVITY_ICON: Record<string, LucideIcon> = { PAYMENT: Receipt, CHARGE: FileSpreadsheet, EXPENSE: Wallet, INCOME: CircleDollarSign, TRANSFER: ArrowLeftRight, PAYOUT: Undo2, ADJUSTMENT: Scale, OPENING: Landmark };

export default async function DashboardPage({ params, searchParams }: { params: Promise<{ buildingId: string }>; searchParams: Promise<{ from?: string; to?: string; range?: string }> }) {
  const { buildingId } = await params;
  const sp = await searchParams;
  const ctx = await getBuildingContext(buildingId);
  const custom = sp.from && ISO.test(sp.from) ? { from: sp.from, to: sp.to && ISO.test(sp.to) ? sp.to : todayIso() } : null;
  const rangeKey = (custom ? null : ((sp.range as RangeKey) in RANGE_DAYS ? (sp.range as RangeKey) : "30d")) as RangeKey | null;
  const to = custom?.to ?? todayIso();
  const from = custom?.from ?? addDaysIso(to, -(RANGE_DAYS[rangeKey ?? "30d"] - 1));
  const d = await dashboardData(ctx, from, to);
  const unit = ctx.building.currencyUnit;
  const period = rangeKey ? { "7d": "۷ روز", "30d": "۳۰ روز", "90d": "۹۰ روز", "12m": "۱۲ ماه" }[rangeKey] : "بازه";
  const expTotal = d.expenseByCategory.reduce((s, e) => s + e.amount, 0n);
  const firstName = ctx.user.name.replace(/^(آقای|خانم)\s+/, "").split(" ")[0];

  return (
    <div>
      <PageHeader title={`خوش آمدید، ${firstName}`} eyebrow={`${ctx.building.name} · داشبورد`} />
      <RangeSegments active={rangeKey} from={from} to={to} />

      {ctx.isStaff && d.pendingNotices > 0 && (
        <Link href={`/b/${buildingId}/receipts?status=PENDING`} className="mb-5 flex items-center gap-2 rounded-[14px] border border-primary/20 bg-primary-soft px-4 py-3 text-[13.5px] text-primary-soft-foreground">
          <BellRing className="size-4" />{toPersianDigits(d.pendingNotices)} اعلام واریزی در انتظار بررسی است.
          <ChevronLeft className="mr-auto size-4" />
        </Link>
      )}

      {/* KPI row */}
      {d.kpis ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4 [&>*]:min-w-0">
          <Kpi icon={Wallet2} label="موجودی صندوق" period={period} value={d.kpis.fund.value} delta={percentChange(d.kpis.fund.value, d.kpis.fund.previous)} goodWhen="up" spark={d.kpis.fund.spark} unit={unit} />
          <Kpi icon={Receipt} label="دریافتی و درآمد" period={period} value={d.kpis.collected.value} delta={percentChange(d.kpis.collected.value, d.kpis.collected.previous)} goodWhen="up" spark={d.kpis.collected.spark} unit={unit} />
          <Kpi icon={Wallet} label="هزینه‌ها" period={period} value={d.kpis.expenses.value} delta={percentChange(d.kpis.expenses.value, d.kpis.expenses.previous)} goodWhen="down" spark={d.kpis.expenses.spark} variant="bars" unit={unit} />
          <Kpi icon={FileSpreadsheet} label="طلب از واحدها" period={period} value={d.kpis.receivable.value} delta={percentChange(d.kpis.receivable.value, d.kpis.receivable.previous)} goodWhen="down" spark={d.kpis.receivable.spark} variant="bars" unit={unit} />
        </div>
      ) : d.resident && (
        <div className="grid gap-4 sm:grid-cols-3">
          <Card className="p-5"><div className="text-[13px] text-muted-foreground">مانده حساب واحد شما</div><div className={`mt-3 text-[24px] font-extrabold ${d.resident.balance > 0n ? "text-danger" : d.resident.balance < 0n ? "text-success" : ""}`}>{formatMoney(d.resident.balance < 0n ? -d.resident.balance : d.resident.balance, unit)}</div><div className="mt-1 text-[12.5px] text-muted-foreground">{d.resident.balance > 0n ? "بدهکار" : d.resident.balance < 0n ? "بستانکار (پیش‌پرداخت)" : "تسویه"}</div></Card>
          <Card className="p-5"><div className="text-[13px] text-muted-foreground">بدهی‌های ثبت‌شده در بازه</div><div className="mt-3 text-[24px] font-extrabold">{formatMoney(d.resident.charged, unit)}</div></Card>
          <Card className="flex flex-col justify-between p-5"><div className="text-[13px] text-muted-foreground">پرداختی‌های شما در بازه</div><div className="mt-3 text-[24px] font-extrabold">{formatMoney(d.resident.paid, unit)}</div>
            <Link href={`/b/${buildingId}/receipts?notice=1`} className="mt-3 inline-flex h-9 items-center justify-center rounded-[10px] bg-primary text-[13px] font-semibold text-primary-foreground">ثبت اعلام واریزی</Link></Card>
        </div>
      )}

      <div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_360px] [&>*]:min-w-0">
        {/* Inflow chart */}
        {d.inflow ? (
          <Card className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-[13.5px] text-muted-foreground">ورودی صندوق (دریافتی از واحدها و درآمدها)</div>
                <div className="mt-1 flex flex-wrap items-center gap-2"><span className="text-[24px] font-extrabold" title={formatMoney(d.inflow.total, unit)}>{formatMoneyCompact(d.inflow.total, unit)}</span><DeltaPill value={percentChange(d.inflow.total, d.inflow.previousTotal)} /><span className="text-[12.5px] text-muted-foreground">{formatJalaliLong(from)} تا {formatJalaliLong(to)}</span></div>
              </div>
              <div className="flex items-center gap-3 text-[12px]">
                <span className="flex items-center gap-1.5 rounded-md border border-border px-2 py-1"><span className="size-2 rounded-sm bg-[var(--chart-1)]" />این دوره</span>
                <span className="flex items-center gap-1.5 text-muted-foreground"><span className="w-4 border-t-2 border-dashed border-muted-foreground/60" />دوره قبل</span>
              </div>
            </div>
            <AreaChart className="mt-4" labels={d.inflow.labels.map(toPersianDigits)} current={d.inflow.current.map((v) => Number(fromRial(v, unit)))} previous={d.inflow.previous.map((v) => Number(fromRial(v, unit)))} yLabels={(v) => new Intl.NumberFormat("fa-IR", { notation: "compact", maximumFractionDigits: 1 }).format(v)} />
          </Card>
        ) : (
          <Card className="p-5">
            <h2 className="mb-3 flex items-center gap-2 text-[15px] font-semibold"><Megaphone className="size-4 text-primary" />آخرین اطلاعیه‌ها</h2>
            {d.announcements.length === 0 ? <EmptyState className="py-8" title="اطلاعیه‌ای وجود ندارد." /> : d.announcements.map((a) => (
              <div key={a.id} className="border-t border-border py-3 first:border-0"><div className="font-semibold">{a.title}</div><div className="text-xs text-muted-foreground">{formatJalali(a.createdAt)}</div><p className="mt-1 line-clamp-3 text-sm whitespace-pre-line text-foreground/80">{a.body}</p></div>
            ))}
          </Card>
        )}

        {/* Expenses donut */}
        {(ctx.isStaff || ctx.building.residentsCanViewExpenses) && (
          <Card className="p-5">
            <div className="flex items-center justify-between"><span className="text-[13.5px] text-muted-foreground">هزینه‌ها به تفکیک نوع</span><span className="flex items-center gap-1 text-[12px] text-muted-foreground">{period}<PrintButton /></span></div>
            {d.expenseByCategory.length === 0 ? <EmptyState className="py-10" title="در این بازه هزینه‌ای ثبت نشده است." /> : (
              <>
                <div className="my-4 flex justify-center"><Donut values={d.expenseByCategory.map((e) => Number(fromRial(e.amount, unit)))} total={formatMoneyCompact(expTotal, unit).split(" ").slice(0, -1).join(" ")} label="جمع هزینه‌ها" /></div>
                <ul className="space-y-2.5 text-[13px]">
                  {d.expenseByCategory.slice(0, 6).map((e, i) => {
                    const pct = expTotal > 0n ? Number((e.amount * 1000n) / expTotal) / 10 : 0;
                    return (
                      <li key={e.categoryId} className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-3">
                        <span className="flex min-w-0 items-center gap-2"><span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} /><span className="truncate">{e.name}</span></span>
                        <span className="text-muted-foreground tabular">٪{toPersianDigits(pct)}</span>
                        <span className="font-semibold tabular" title={formatMoney(e.amount, unit)}>{formatMoneyCompact(e.amount, unit).split(" ").slice(0, -1).join(" ")}</span>
                        <DeltaPill value={percentChange(e.amount, e.previous)} goodWhen="down" className="bg-transparent px-0" />
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </Card>
        )}
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_360px] [&>*]:min-w-0">
        {/* Debtors table */}
        {ctx.isStaff ? (
          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 p-5 pb-4">
              <div className="flex items-center gap-2"><h2 className="text-[15px] font-bold">واحدهای بدهکار</h2><span className="text-[13px] text-muted-foreground">{toPersianDigits(d.debtorCount)} واحد</span></div>
              <div className="flex gap-2"><PrintButton label="خروجی PDF" /><Link href={`/b/${buildingId}/statement`} className="inline-flex h-8 items-center rounded-lg border border-border px-3 text-xs font-semibold hover:bg-muted">صورت وضعیت</Link></div>
            </div>
            {d.debtors.length === 0 ? <EmptyState className="py-10" title="هیچ واحد بدهکاری وجود ندارد." /> : (
              <div className="overflow-x-auto"><table className="w-full min-w-[420px] text-[13.5px]">
                <thead className="border-y border-border bg-muted/60 text-[12.5px] text-muted-foreground"><tr><th className="px-5 py-2.5 text-right font-normal">واحد</th><th className="hidden px-4 py-2.5 text-right font-normal sm:table-cell">تماس</th><th className="px-4 py-2.5 text-right font-normal">وضعیت</th><th className="px-5 py-2.5 text-left font-normal">بدهی</th></tr></thead>
                <tbody>
                  {d.debtors.map((u, i) => (
                    <tr key={u.id} className="border-b border-border last:border-0 hover:bg-muted/40">
                      <td className="px-5 py-3"><Link href={`/b/${buildingId}/statement?unit=${u.id}`} className="flex items-center gap-3">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-full text-[12px] font-bold text-white" style={{ background: CHART_COLORS[i % 5] }}>{toPersianDigits(u.number)}</span>
                        <span className="min-w-0"><span className="block truncate font-medium">{u.title ?? `واحد ${toPersianDigits(u.number)}`}</span><span className="block text-[12px] text-muted-foreground">واحد {toPersianDigits(u.number)}</span></span>
                      </Link></td>
                      <td className="hidden px-4 py-3 text-muted-foreground sm:table-cell"><span className="flex items-center gap-2">{u.contact && <span className="flex size-6 items-center justify-center rounded-full bg-muted text-[10px] font-bold">{initials(u.contact)}</span>}<span dir="ltr">{u.mobile ? toPersianDigits(u.mobile) : "—"}</span></span></td>
                      <td className="px-4 py-3"><Badge variant="danger" dot>بدهکار</Badge></td>
                      <td className="px-5 py-3 text-left font-bold tabular">{formatMoney(u.balance, unit)}</td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
            )}
          </Card>
        ) : <div />}

        {/* Live activity */}
        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between"><span className="text-[13.5px] text-muted-foreground">آخرین فعالیت‌ها</span><span className="flex items-center gap-1.5 text-[12px] text-success"><span className="size-2 animate-pulse rounded-full bg-success" />زنده</span></div>
          {d.activity.length === 0 ? <EmptyState className="py-8" title="فعالیتی ثبت نشده است." /> : (
            <ul className="space-y-3.5">
              {d.activity.map((a) => {
                const Icon = ACTIVITY_ICON[a.sourceType] ?? ReceiptText;
                const inflow = a.account === "FUND" ? a.amount > 0n : a.amount < 0n;
                return (
                  <li key={a.id} className="flex items-start gap-3">
                    <span className={`flex size-9 shrink-0 items-center justify-center rounded-full ${inflow ? "bg-success-soft text-success" : "bg-primary-soft text-primary"}`}><Icon className="size-4" /></span>
                    <span className="min-w-0 flex-1 leading-snug"><span className="block truncate text-[13px] font-medium">{a.description}</span><span className="block text-[12px] text-muted-foreground">{a.unit ? `واحد ${toPersianDigits(a.unit)} · ` : a.fund ? `${a.fund} · ` : ""}{relativeTimeFa(a.createdAt)}</span></span>
                    <span className="shrink-0 text-[13px] font-bold tabular">{formatMoneyCompact(a.amount < 0n ? -a.amount : a.amount, unit).split(" ").slice(0, -1).join(" ")}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
