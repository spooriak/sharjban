import { buildingRoute } from "@/server/http/api";
import { AppError } from "@/server/errors";
import { createDocument, listDocuments } from "@/server/services/community.service";

export const GET = buildingRoute({ feature: "documents" }, async (_req, { ctx }) => ({ items: await listDocuments(ctx) }));
export const POST = buildingRoute({ write: "documents.write", feature: "documents" }, async (req, { ctx, ip }) => {
  const form = await req.formData();
  const file = form.get("file");
  const title = String(form.get("title") ?? "").trim();
  const description = String(form.get("description") ?? "").trim() || null;
  if (!(file instanceof File)) throw new AppError("VALIDATION", "فایل انتخاب نشده است.");
  if (!title || title.length > 120) throw new AppError("VALIDATION", "عنوان سند الزامی است (حداکثر ۱۲۰ کاراکتر).");
  return { item: await createDocument(ctx, title, description?.slice(0, 300) ?? null, file, ip) };
});
