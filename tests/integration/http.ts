import { NextRequest } from "next/server";
import { createSession, SESSION_COOKIE } from "@/server/auth/session";

export const ORIGIN = "http://localhost:3000";

export async function sessionCookie(userId: string) {
  const { token } = await createSession(userId);
  return `${SESSION_COOKIE}=${token}`;
}

type Handler = (req: NextRequest, ctx: { params: Promise<Record<string, string>> }) => Promise<Response>;

export async function call(handler: Handler, opts: { method?: string; path?: string; cookie?: string; body?: unknown; raw?: string; headers?: Record<string, string>; params?: Record<string, string>; origin?: string | null } = {}) {
  const headers: Record<string, string> = { ...(opts.headers ?? {}) };
  if (opts.cookie) headers.cookie = opts.cookie;
  if (opts.origin !== null) headers.origin = opts.origin ?? ORIGIN;
  if (opts.body !== undefined) headers["content-type"] = "application/json";
  const req = new NextRequest(`${ORIGIN}${opts.path ?? "/api/test"}`, {
    method: opts.method ?? "GET",
    headers,
    body: opts.raw ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined),
  });
  const res = await handler(req, { params: Promise.resolve(opts.params ?? {}) });
  const text = await res.text();
  let json: unknown = null;
  try { json = JSON.parse(text); } catch { /* not json */ }
  return { status: res.status, json: json as Record<string, unknown> & { error?: { code: string } }, headers: res.headers };
}
