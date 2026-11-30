import { cookies, headers } from "next/headers";
import { prisma } from "@/server/db";
import { generateToken, hashToken } from "./tokens";

export const SESSION_COOKIE = "bf_session";
const SESSION_DAYS = 30;
const TOUCH_INTERVAL_MS = 60 * 60 * 1000;

export interface SessionUser {
  id: string;
  name: string;
  email: string | null;
  mobile: string | null;
  isPlatformAdmin: boolean;
}

export function sessionCookieOptions(expires: Date) {
  return {
    httpOnly: true,
    // Secure when the app is served over HTTPS (production); plain http://localhost works for local Docker trials.
    secure: process.env.APP_URL ? process.env.APP_URL.startsWith("https://") : process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    expires,
  };
}

/** PLATFORM_ADMIN_MOBILES="0912…,0935…" grants access to /admin without editing the database. */
function isConfiguredAdmin(mobile: string | null): boolean {
  if (!mobile) return false;
  return (process.env.PLATFORM_ADMIN_MOBILES ?? "").split(",").map((m) => m.trim()).filter(Boolean).includes(mobile);
}

export async function createSession(userId: string, meta: { userAgent?: string | null; ip?: string | null } = {}) {
  const token = generateToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await prisma.session.create({
    data: { userId, tokenHash: hashToken(token), expiresAt, userAgent: meta.userAgent?.slice(0, 300), ip: meta.ip ?? null },
  });
  await prisma.user.update({ where: { id: userId }, data: { lastLoginAt: new Date() } });
  return { token, expiresAt };
}

/** Resolve the current user from the session cookie (server components & route handlers). */
export async function getSessionUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return resolveSessionToken(token);
}

export async function resolveSessionToken(token: string): Promise<SessionUser | null> {
  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: { select: { id: true, name: true, email: true, mobile: true, isPlatformAdmin: true, isActive: true } } },
  });
  if (!session || session.expiresAt < new Date() || !session.user.isActive) return null;
  if (Date.now() - session.lastSeenAt.getTime() > TOUCH_INTERVAL_MS) {
    await prisma.session
      .update({
        where: { id: session.id },
        data: { lastSeenAt: new Date(), expiresAt: new Date(Date.now() + SESSION_DAYS * 86_400_000) },
      })
      .catch(() => undefined);
  }
  const { id, name, email, mobile, isPlatformAdmin } = session.user;
  return { id, name, email, mobile, isPlatformAdmin: isPlatformAdmin || isConfiguredAdmin(mobile) };
}

export async function destroySession(token: string | undefined) {
  if (!token) return;
  await prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } });
}

export async function clientIp(): Promise<string | null> {
  const h = await headers();
  return h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
}
