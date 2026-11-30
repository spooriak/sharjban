import { isPlanCode, type PlanCode } from "@/lib/plans";
import type { BuildingKind } from "@/generated/prisma/enums";

export interface PlanInfo { code: PlanCode; kind: BuildingKind }

const COMMERCIAL_PREFIX = /^(commercial|biz|tejari)[-_:]/i;

function parse(value: string): PlanInfo | null {
  const v = value.trim();
  const commercial = COMMERCIAL_PREFIX.test(v);
  const code = commercial ? v.replace(COMMERCIAL_PREFIX, "") : v;
  return isPlanCode(code) ? { code, kind: commercial ? "COMMERCIAL" : "RESIDENTIAL" } : null;
}

/**
 * Map a WordPress product/plan id to the app's plan code and product line.
 * WP_PLAN_MAP='{"1234":"basic","1240":"commercial:advanced"}' maps WordPress ids explicitly; plan keys
 * that already are plan codes are used as-is (Sharjban theme: free/basic/advanced), and the prefix
 * commercial- / biz- marks a commercial plan (e.g. "commercial-basic").
 */
export function planFor(planId: string): PlanInfo {
  try {
    const map = JSON.parse(process.env.WP_PLAN_MAP ?? "{}") as Record<string, string>;
    const mapped = map[planId] ? parse(map[planId]) : null;
    if (mapped) return mapped;
  } catch {
    console.error("[wordpress] WP_PLAN_MAP is not valid JSON");
  }
  const direct = parse(planId);
  if (direct) return direct;
  const fallback = process.env.WP_DEFAULT_PLAN_CODE ?? "basic";
  return { code: isPlanCode(fallback) ? fallback : "basic", kind: COMMERCIAL_PREFIX.test(planId) ? "COMMERCIAL" : "RESIDENTIAL" };
}

export function planCodeFor(planId: string): PlanCode {
  return planFor(planId).code;
}
