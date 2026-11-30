import { buildingRoute } from "@/server/http/api";
import { AppError } from "@/server/errors";
import { importReceipts, importTemplate } from "@/server/services/import.service";
import { xlsxResponse } from "@/server/services/export.service";

export const GET = buildingRoute({ permission: "finance.write" }, async () => xlsxResponse(await importTemplate(), "قالب-ورود-دریافتی"));

export const POST = buildingRoute({ write: "finance.write", feature: "excelImport" }, async (req, { ctx, ip }) => {
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) throw new AppError("VALIDATION", "فایل انتخاب نشده است.");
  return importReceipts(ctx, file, String(form.get("fundId") ?? ""), ip);
});
