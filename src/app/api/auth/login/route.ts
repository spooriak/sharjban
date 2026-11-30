import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db";
import { verifyPassword } from "@/server/auth/password";
import { createSession, SESSION_COOKIE, sessionCookieOptions } from "@/server/auth/session";
import { AppError } from "@/server/errors";
import { assertSameOrigin, clientIpFromRequest, errorResponse, json, parseBody } from "@/server/http/api";
import { rateLimit } from "@/server/rate-limit";
import { toLatinDigits } from "@/lib/digits";

const schema = z.object({
  identifier: z.string().trim().min(3, "موبایل یا ایمیل را وارد کنید").max(200),
  password: z.string().min(1, "رمز عبور را وارد کنید").max(128),
});

export async function POST(req: NextRequest) {
  try {
    assertSameOrigin(req);
    const ip = clientIpFromRequest(req);
    const { identifier, password } = await parseBody(req, schema);
    const id = toLatinDigits(identifier).toLowerCase();
    if (!rateLimit(`login:${ip}`, 20, 15 * 60_000) || !rateLimit(`login-id:${id}`, 8, 15 * 60_000)) throw new AppError("RATE_LIMITED");
    const user = await prisma.user.findFirst({ where: id.includes("@") ? { email: id } : { mobile: id.replace(/^\+98/, "0") } });
    const ok = await verifyPassword(password, user?.passwordHash);
    if (!user || !ok || !user.isActive) throw new AppError("UNAUTHENTICATED", "موبایل/ایمیل یا رمز عبور نادرست است.");
    const { token, expiresAt } = await createSession(user.id, { userAgent: req.headers.get("user-agent"), ip });
    const res = json({ ok: true });
    res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(expiresAt));
    return res;
  } catch (e) {
    return errorResponse(e);
  }
}

export function GET() {
  return NextResponse.json({ error: { code: "BAD_REQUEST", message: "روش نامعتبر" } }, { status: 405 });
}
