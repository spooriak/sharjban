import { NextResponse, type NextRequest } from "next/server";
import { consumeSsoToken } from "@/server/integrations/wordpress/sso";
import { ensureFreeWorkspace } from "@/server/integrations/wordpress/subscriptions";
import { createSession, SESSION_COOKIE, sessionCookieOptions } from "@/server/auth/session";
import { clientIpFromRequest } from "@/server/http/api";
import { rateLimit } from "@/server/rate-limit";

/**
 * SSO landing endpoint. WordPress renders an auto-submitting POST form with the single-use token,
 * so the token never appears in URLs, browser history or access logs.
 * (Same-origin check is intentionally skipped: the request comes from the WordPress origin and is
 * authenticated by the single-use token itself.)
 */
export async function POST(req: NextRequest) {
  const base = process.env.APP_URL ?? req.nextUrl.origin;
  const ip = clientIpFromRequest(req);
  if (!rateLimit(`sso-cb:${ip}`, 30, 60_000)) return NextResponse.redirect(new URL("/login?error=rate", base), 303);
  let token = "";
  try {
    const form = await req.formData();
    token = String(form.get("token") ?? "");
  } catch {
    token = "";
  }
  const consumed = await consumeSsoToken(token);
  if (!consumed) return NextResponse.redirect(new URL("/login?error=sso", base), 303);
  await ensureFreeWorkspace(consumed.userId);
  const s = await createSession(consumed.userId, { userAgent: req.headers.get("user-agent"), ip });
  const res = NextResponse.redirect(new URL(consumed.redirectTo ?? "/buildings", base), 303);
  res.headers.set("Referrer-Policy", "no-referrer");
  res.headers.set("Cache-Control", "no-store");
  res.cookies.set(SESSION_COOKIE, s.token, sessionCookieOptions(s.expiresAt));
  return res;
}

export function GET(req: NextRequest) {
  return NextResponse.redirect(new URL("/login?error=sso", process.env.APP_URL ?? req.nextUrl.origin), 303);
}
