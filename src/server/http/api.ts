import { NextResponse, type NextRequest } from "next/server";
import { ZodError, type ZodType } from "zod";
import { AppError } from "@/server/errors";
import { FinanceError } from "@/server/finance/errors";
import { toJsonSafe } from "@/server/json";
import { resolveSessionToken, SESSION_COOKIE, type SessionUser } from "@/server/auth/session";
import { loadBuildingContext, requirePermission, requireWrite, requireFeature, type BuildingContext } from "@/server/context";
import type { Permission } from "@/server/permissions";
import type { Feature } from "@/lib/plans";
import { rateLimit } from "@/server/rate-limit";

export function json(data: unknown, init?: ResponseInit) {
  return NextResponse.json(toJsonSafe(data), init);
}

export function errorResponse(err: unknown) {
  if (err instanceof AppError) {
    return json({ error: { code: err.code, message: err.message, details: err.details } }, { status: err.status });
  }
  if (err instanceof ZodError) {
    const fields: Record<string, string> = {};
    for (const issue of err.issues) {
      const key = issue.path.join(".") || "_";
      if (!fields[key]) fields[key] = issue.message;
    }
    return json({ error: { code: "VALIDATION", message: "اطلاعات وارد شده معتبر نیست.", details: fields } }, { status: 422 });
  }
  if (err instanceof FinanceError) {
    return json({ error: { code: "VALIDATION", message: err.message, details: { reason: err.code } } }, { status: 422 });
  }
  const e = err as { code?: string; message?: string };
  if (e?.code === "P2002") {
    return json({ error: { code: "CONFLICT", message: "رکوردی با این مشخصات قبلاً ثبت شده است." } }, { status: 409 });
  }
  if (e?.code === "P2025") {
    return json({ error: { code: "NOT_FOUND", message: "مورد درخواستی یافت نشد." } }, { status: 404 });
  }
  console.error("[api] unexpected error:", e?.message ?? err);
  return json({ error: { code: "INTERNAL", message: "خطای غیرمنتظره‌ای رخ داد. لطفاً دوباره تلاش کنید." } }, { status: 500 });
}

/** Session user from the request cookie (no ambient request state needed). */
export async function requestUser(req: NextRequest): Promise<SessionUser | null> {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  return token ? resolveSessionToken(token) : null;
}

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/** CSRF defence for cookie-authenticated mutations: require same-origin requests. */
export function assertSameOrigin(req: NextRequest) {
  if (SAFE_METHODS.has(req.method)) return;
  const origin = req.headers.get("origin");
  const site = req.headers.get("sec-fetch-site");
  const allowed = new Set<string>([req.nextUrl.origin]);
  if (process.env.APP_URL) allowed.add(new URL(process.env.APP_URL).origin);
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  const proto = req.headers.get("x-forwarded-proto") ?? req.nextUrl.protocol.replace(":", "");
  if (host) allowed.add(`${proto}://${host}`);
  if (origin) {
    if (!allowed.has(origin)) throw new AppError("FORBIDDEN", "درخواست از مبدأ نامعتبر ارسال شده است.");
    return;
  }
  if (site && site !== "same-origin" && site !== "none") {
    throw new AppError("FORBIDDEN", "درخواست از مبدأ نامعتبر ارسال شده است.");
  }
}

export function clientIpFromRequest(req: NextRequest): string {
  return req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
}

export async function parseBody<T>(req: NextRequest, schema: ZodType<T>): Promise<T> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new AppError("BAD_REQUEST", "بدنه درخواست باید JSON معتبر باشد.");
  }
  return schema.parse(raw);
}

export function parseQuery<T>(req: NextRequest, schema: ZodType<T>): T {
  return schema.parse(Object.fromEntries(req.nextUrl.searchParams.entries()));
}

type RouteParams = Promise<Record<string, string>>;

interface UserRouteOptions {
  platformAdmin?: boolean;
  rateLimit?: { key: string; limit: number; windowMs: number };
}

/** Route handler that requires an authenticated user. */
export function userRoute(
  opts: UserRouteOptions,
  handler: (req: NextRequest, args: { user: SessionUser; params: Record<string, string> }) => Promise<unknown>,
) {
  return async (req: NextRequest, { params }: { params: RouteParams }) => {
    try {
      assertSameOrigin(req);
      if (opts.rateLimit && !rateLimit(`${opts.rateLimit.key}:${clientIpFromRequest(req)}`, opts.rateLimit.limit, opts.rateLimit.windowMs)) {
        throw new AppError("RATE_LIMITED");
      }
      const user = await requestUser(req);
      if (!user) throw new AppError("UNAUTHENTICATED");
      if (opts.platformAdmin && !user.isPlatformAdmin) throw new AppError("NOT_FOUND");
      const result = await handler(req, { user, params: await params });
      return result instanceof Response ? result : json(result ?? { ok: true });
    } catch (err) {
      return errorResponse(err);
    }
  };
}

interface BuildingRouteOptions {
  /** Permission required (read operations). */
  permission?: Permission;
  /** Permission required plus subscription write access. */
  write?: Permission;
  feature?: Feature;
}

/** Route handler scoped to /api/buildings/[buildingId]/… with membership, permission and subscription checks. */
export function buildingRoute(
  opts: BuildingRouteOptions,
  handler: (req: NextRequest, args: { ctx: BuildingContext; params: Record<string, string>; ip: string }) => Promise<unknown>,
) {
  return async (req: NextRequest, { params }: { params: RouteParams }) => {
    try {
      assertSameOrigin(req);
      const user = await requestUser(req);
      if (!user) throw new AppError("UNAUTHENTICATED");
      const p = await params;
      const ctx = await loadBuildingContext(user, p.buildingId);
      if (opts.permission) requirePermission(ctx, opts.permission);
      if (opts.write) requireWrite(ctx, opts.write);
      if (opts.feature) requireFeature(ctx, opts.feature);
      const result = await handler(req, { ctx, params: p, ip: clientIpFromRequest(req) });
      return result instanceof Response ? result : json(result ?? { ok: true });
    } catch (err) {
      return errorResponse(err);
    }
  };
}

/** Public route (no session) with standard error mapping. */
export function publicRoute(handler: (req: NextRequest, args: { params: Record<string, string> }) => Promise<unknown>) {
  return async (req: NextRequest, { params }: { params: RouteParams }) => {
    try {
      const result = await handler(req, { params: await params });
      return result instanceof Response ? result : json(result ?? { ok: true });
    } catch (err) {
      return errorResponse(err);
    }
  };
}
