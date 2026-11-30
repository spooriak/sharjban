import { notFound } from "next/navigation";
import { getBuildingContext } from "@/server/context";
import { getPayment } from "@/server/services/payment.service";
import { AppError } from "@/server/errors";
import { formatMoney, amountInWordsToman } from "@/lib/money";
import { formatJalaliLong } from "@/lib/jalali";
import { toPersianDigits } from "@/lib/digits";
import { PAYMENT_METHOD_LABEL } from "@/lib/labels";
import { AutoPrint } from "./auto-print";

export const metadata = { title: "رسید پرداخت" };

export default async function ReceiptPrint({ params }: { params: Promise<{ buildingId: string; paymentId: string }> }) {
  const { buildingId, paymentId } = await params;
  const ctx = await getBuildingContext(buildingId);
  let p;
  try { p = await getPayment(ctx, paymentId); } catch (e) { if (e instanceof AppError) notFound(); throw e; }
  if (p.status !== "APPROVED") notFound();
  const unit = ctx.building.currencyUnit;
  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-border bg-card p-8 print-area">
      <AutoPrint />
      <div className="mb-6 flex items-start justify-between border-b border-border pb-4">
        <div><h1 className="text-xl font-extrabold">رسید دریافت وجه</h1><p className="text-sm text-muted-foreground">{ctx.building.name}</p></div>
        <div className="text-left text-sm"><div>شماره: <span className="tabular">{toPersianDigits(p.receiptNumber ?? "-")}</span></div><div>تاریخ: {formatJalaliLong(p.date)}</div></div>
      </div>
      <p className="leading-9">
        مبلغ <strong>{formatMoney(p.amount, unit)}</strong> ({amountInWordsToman(p.amount)}) بابت حساب واحد <strong>{toPersianDigits(p.unit.number)}</strong>{p.unit.title ? ` (${p.unit.title})` : ""}
        {" "}به روش {PAYMENT_METHOD_LABEL[p.method]}{p.fund ? ` به ${p.fund.name}` : ""} دریافت شد.
      </p>
      {p.referenceCode && <p className="mt-2 text-sm">کد پیگیری: <span className="tabular">{toPersianDigits(p.referenceCode)}</span></p>}
      {p.description && <p className="mt-2 text-sm text-muted-foreground">{p.description}</p>}
      <div className="mt-12 flex justify-between text-sm text-muted-foreground"><span>مهر و امضای مدیر {ctx.building.kind === "COMMERCIAL" ? "مجتمع" : "ساختمان"}</span><span>این رسید به‌صورت الکترونیکی صادر شده است.</span></div>
    </div>
  );
}
