import { NextResponse } from "next/server";
import { prisma } from "@/server/db";
import { CURRENT_RELEASE } from "@/lib/changelog";

/** Liveness/readiness probe for the hosting platform. */
export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({ ok: true, db: "up", version: CURRENT_RELEASE.version }, { headers: { "cache-control": "no-store" } });
  } catch {
    return NextResponse.json({ ok: false, db: "down", version: CURRENT_RELEASE.version }, { status: 503, headers: { "cache-control": "no-store" } });
  }
}
