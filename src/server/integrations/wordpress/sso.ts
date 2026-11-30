import { prisma } from "@/server/db";
import { generateToken, hashToken } from "@/server/auth/tokens";
import { upsertWpUser } from "./subscriptions";

export const SSO_TOKEN_TTL_SECONDS = 60;

/** Only allow same-site relative redirects. */
export function safeRedirect(path: string | null | undefined): string | null {
  if (!path) return null;
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\") || /[\r\n]/.test(path)) return null;
  return path.slice(0, 300);
}

/** Issue a single-use login token for a WordPress user (server-to-server). */
export async function issueSsoToken(input: { wp_user_id: number; email?: string | null; display_name?: string | null; redirect?: string | null }) {
  const token = generateToken(32);
  const user = await prisma.$transaction(async (tx) => {
    const u = await upsertWpUser(tx, input);
    await tx.ssoToken.create({
      data: {
        tokenHash: hashToken(token),
        userId: u.id,
        expiresAt: new Date(Date.now() + SSO_TOKEN_TTL_SECONDS * 1000),
        redirectTo: safeRedirect(input.redirect),
      },
    });
    return u;
  });
  // Opportunistic cleanup of old tokens.
  await prisma.ssoToken.deleteMany({ where: { expiresAt: { lt: new Date(Date.now() - 86_400_000) } } }).catch(() => undefined);
  return { token, userId: user.id, expiresIn: SSO_TOKEN_TTL_SECONDS };
}

/** Atomically consume a token. Returns null when invalid, expired or already used. */
export async function consumeSsoToken(token: string) {
  if (!token || token.length > 200) return null;
  const tokenHash = hashToken(token);
  const now = new Date();
  const claimed = await prisma.ssoToken.updateMany({ where: { tokenHash, consumedAt: null, expiresAt: { gt: now } }, data: { consumedAt: now } });
  if (claimed.count !== 1) return null;
  const row = await prisma.ssoToken.findUnique({ where: { tokenHash }, include: { user: true } });
  if (!row || !row.user.isActive) return null;
  return { userId: row.userId, redirectTo: row.redirectTo };
}
