import { buildingRoute } from "@/server/http/api";
import { readAttachment } from "@/server/services/attachment.service";

/** Authorized private file download — never cacheable by shared caches or the service worker. */
export const GET = buildingRoute({}, async (req, { ctx, params }) => {
  const { attachment, data } = await readAttachment(ctx, params.fileId);
  const inline = req.nextUrl.searchParams.get("inline") === "1" && (attachment.mimeType.startsWith("image/") || attachment.mimeType === "application/pdf");
  return new Response(new Uint8Array(data), {
    headers: {
      "content-type": attachment.mimeType,
      "content-length": String(data.length),
      "content-disposition": `${inline ? "inline" : "attachment"}; filename="file"; filename*=UTF-8''${encodeURIComponent(attachment.originalName)}`,
      "cache-control": "private, no-store, max-age=0",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    },
  });
});
