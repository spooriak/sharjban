import { NextResponse, type NextRequest } from "next/server";
import { destroySession, SESSION_COOKIE } from "@/server/auth/session";
import { assertSameOrigin, errorResponse } from "@/server/http/api";

export async function POST(req: NextRequest) {
  try {
    assertSameOrigin(req);
    await destroySession(req.cookies.get(SESSION_COOKIE)?.value);
    const res = NextResponse.redirect(new URL("/login", process.env.APP_URL ?? req.url), 303);
    res.cookies.delete(SESSION_COOKIE);
    return res;
  } catch (e) {
    return errorResponse(e);
  }
}
