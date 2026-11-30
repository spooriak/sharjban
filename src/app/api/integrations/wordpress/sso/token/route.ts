import { NextResponse, type NextRequest } from "next/server";
import { SIGNATURE_HEADER, TIMESTAMP_HEADER, verifySignature } from "@/server/integrations/wordpress/hmac";
import { issueSsoToken } from "@/server/integrations/wordpress/sso";
import { ssoRequestSchema } from "@/server/integrations/wordpress/schemas";
import { clientIpFromRequest } from "@/server/http/api";
import { rateLimit } from "@/server/rate-limit";

/**
 * Server-to-server: WordPress requests a single-use login token for the currently logged-in WP user.
 * The token is returned only in this response body (never logged) and must be POSTed by the browser
 * to /api/auth/sso/callback within 60 seconds.
 */
export async function POST(req: NextRequest) {
  if (!rateLimit(`wp-sso:${clientIpFromRequest(req)}`, 60, 60_000)) return NextResponse.json({ ok: false, error: "rate_limited" }, { status: 429 });
  const raw = await req.text();
  if (raw.length > 8 * 1024) return NextResponse.json({ ok: false, error: "too_large" }, { status: 413 });
  const v = verifySignature({ secrets: process.env.WORDPRESS_SSO_SECRET, timestamp: req.headers.get(TIMESTAMP_HEADER), signature: req.headers.get(SIGNATURE_HEADER), rawBody: raw });
  if (!v.ok) return NextResponse.json({ ok: false, error: v.reason }, { status: v.reason === "not_configured" ? 503 : 401 });
  let parsed;
  try { parsed = ssoRequestSchema.safeParse(JSON.parse(raw)); } catch { return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 422 }); }
  if (!parsed.success) return NextResponse.json({ ok: false, error: "invalid_payload" }, { status: 422 });
  const r = await issueSsoToken(parsed.data);
  const base = (process.env.APP_URL ?? req.nextUrl.origin).replace(/\/$/, "");
  return NextResponse.json(
    { ok: true, token: r.token, expires_in: r.expiresIn, callback_url: `${base}/api/auth/sso/callback` },
    { headers: { "cache-control": "no-store" } },
  );
}
