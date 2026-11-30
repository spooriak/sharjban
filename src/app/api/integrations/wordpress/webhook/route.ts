import { NextResponse, type NextRequest } from "next/server";
import { SIGNATURE_HEADER, TIMESTAMP_HEADER, verifySignature } from "@/server/integrations/wordpress/hmac";
import { processWebhook } from "@/server/integrations/wordpress/webhook";
import { clientIpFromRequest } from "@/server/http/api";
import { rateLimit } from "@/server/rate-limit";

const MAX_BODY = 64 * 1024;

/** WordPress Bridge → application webhook (HMAC-SHA256 signed, timestamped, idempotent). */
export async function POST(req: NextRequest) {
  if (!rateLimit(`wp-webhook:${clientIpFromRequest(req)}`, 120, 60_000)) return NextResponse.json({ ok: false, error: "rate_limited" }, { status: 429 });
  const raw = await req.text();
  if (raw.length > MAX_BODY) return NextResponse.json({ ok: false, error: "too_large" }, { status: 413 });
  const v = verifySignature({ secrets: process.env.WORDPRESS_WEBHOOK_SECRET, timestamp: req.headers.get(TIMESTAMP_HEADER), signature: req.headers.get(SIGNATURE_HEADER), rawBody: raw });
  if (!v.ok) {
    console.warn(`[wordpress] webhook rejected: ${v.reason}`);
    return NextResponse.json({ ok: false, error: v.reason }, { status: v.reason === "not_configured" ? 503 : 401 });
  }
  const r = await processWebhook(raw);
  return NextResponse.json(r.body, { status: r.status });
}
