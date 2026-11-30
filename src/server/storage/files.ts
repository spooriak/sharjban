import { mkdir, readFile, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import { createHash, randomBytes } from "node:crypto";
import { AppError } from "@/server/errors";

export const MAX_UPLOAD_BYTES = Number(process.env.MAX_UPLOAD_MB ?? 10) * 1024 * 1024;

const TYPES: { mime: string; ext: string; test: (b: Buffer) => boolean }[] = [
  { mime: "application/pdf", ext: "pdf", test: (b) => b.subarray(0, 5).toString("latin1") === "%PDF-" },
  { mime: "image/png", ext: "png", test: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { mime: "image/jpeg", ext: "jpg", test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: "image/webp", ext: "webp", test: (b) => b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP" },
  // OOXML (docx/xlsx) are zip containers
  { mime: "application/zip", ext: "zip", test: (b) => b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04 },
];

const OOXML: Record<string, { mime: string; ext: string }> = {
  docx: { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", ext: "docx" },
  xlsx: { mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ext: "xlsx" },
};

export function storageRoot() {
  return path.resolve(/*turbopackIgnore: true*/ process.env.STORAGE_DIR ?? "./storage");
}

/** Detect the real type from magic bytes; reject anything not on the allow-list. */
export function sniffType(buf: Buffer, originalName: string): { mime: string; ext: string } {
  const t = TYPES.find((x) => x.test(buf));
  if (!t) throw new AppError("VALIDATION", "نوع فایل مجاز نیست. فقط PDF، تصویر (JPG/PNG/WEBP)، Word و Excel پذیرفته می‌شود.");
  if (t.mime === "application/zip") {
    const ext = originalName.split(".").pop()?.toLowerCase() ?? "";
    const o = OOXML[ext];
    if (!o) throw new AppError("VALIDATION", "نوع فایل مجاز نیست.");
    return o;
  }
  return { mime: t.mime, ext: t.ext };
}

export function safeDisplayName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "file";
  return base.replace(/[\u0000-\u001f<>:"|?*]/g, "_").slice(0, 150) || "file";
}

export async function storeFile(buildingId: string, buf: Buffer, originalName: string) {
  if (buf.length === 0) throw new AppError("VALIDATION", "فایل خالی است.");
  if (buf.length > MAX_UPLOAD_BYTES) throw new AppError("VALIDATION", `حداکثر حجم فایل ${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)} مگابایت است.`);
  const { mime, ext } = sniffType(buf, originalName);
  if (!/^[a-z0-9]+$/i.test(buildingId)) throw new AppError("BAD_REQUEST");
  const key = `${buildingId}/${randomBytes(16).toString("hex")}.${ext}`;
  const full = path.join(/*turbopackIgnore: true*/ storageRoot(), key);
  await mkdir(/*turbopackIgnore: true*/ path.dirname(full), { recursive: true });
  await writeFile(/*turbopackIgnore: true*/ full, buf, { mode: 0o640 });
  return { storageKey: key, mimeType: mime, size: buf.length, sha256: createHash("sha256").update(buf).digest("hex"), originalName: safeDisplayName(originalName) };
}

function resolveKey(key: string) {
  const root = storageRoot();
  const full = path.resolve(/*turbopackIgnore: true*/ root, key);
  if (!full.startsWith(root + path.sep)) throw new AppError("NOT_FOUND");
  return full;
}

export async function readStoredFile(key: string) {
  return readFile(/*turbopackIgnore: true*/ resolveKey(key));
}

export async function deleteStoredFile(key: string) {
  await unlink(/*turbopackIgnore: true*/ resolveKey(key)).catch(() => undefined);
}
