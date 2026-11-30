import { CHANGELOG } from "./changelog";
import { formatJalali } from "./jalali";

/** CHANGELOG.md content (generated from changelog.ts; see `npm run changelog`). */
export function changelogMarkdown(): string {
  const out = ["# تاریخچه نسخه‌ها (Changelog)", "", "> این فایل خودکار از `src/lib/changelog.ts` ساخته می‌شود (`npm run changelog`).", ""];
  for (const r of CHANGELOG) {
    out.push(`## نسخه ${r.version} — ${formatJalali(r.date)} — ${r.title}`, "");
    for (const c of r.changes) out.push(`- ${c}`);
    if (r.notes?.length) {
      out.push("");
      for (const n of r.notes) out.push(`> **مهم:** ${n}`);
    }
    out.push("");
  }
  return out.join("\n");
}
