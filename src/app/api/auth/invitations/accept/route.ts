import type { NextRequest } from "next/server";
import { acceptInvitation, acceptInviteSchema } from "@/server/services/member.service";
import { createSession, SESSION_COOKIE, sessionCookieOptions } from "@/server/auth/session";
import { AppError } from "@/server/errors";
import { assertSameOrigin, clientIpFromRequest, errorResponse, json, parseBody, requestUser } from "@/server/http/api";
import { rateLimit } from "@/server/rate-limit";

export async function POST(req: NextRequest) {
  try {
    assertSameOrigin(req);
    const ip = clientIpFromRequest(req);
    if (!rateLimit(`invite:${ip}`, 10, 15 * 60_000)) throw new AppError("RATE_LIMITED");
    const input = await parseBody(req, acceptInviteSchema);
    const current = await requestUser(req);
    const r = await acceptInvitation(input, current?.id);
    const res = json({ ok: true, buildingId: r.buildingId });
    if (!current) {
      const s = await createSession(r.userId, { userAgent: req.headers.get("user-agent"), ip });
      res.cookies.set(SESSION_COOKIE, s.token, sessionCookieOptions(s.expiresAt));
    }
    return res;
  } catch (e) {
    return errorResponse(e);
  }
}
