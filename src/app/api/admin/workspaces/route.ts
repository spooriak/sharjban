import { z } from "zod";
import { prisma } from "@/server/db";
import { userRoute, parseBody } from "@/server/http/api";
import { AppError } from "@/server/errors";
import { zMobile, zRequiredText } from "@/lib/validation";
import { hashPassword } from "@/server/auth/password";

/** Platform admin: create a trial workspace for a manager who is not (yet) coming from WordPress. */
const schema = z.object({ name: zRequiredText(100, "نام"), mobile: zMobile, password: z.string().min(8).max(128), trialDays: z.coerce.number().int().min(1).max(90).default(14), planCode: z.enum(["free", "basic", "advanced"]).default("basic") });

export const POST = userRoute({ platformAdmin: true }, async (req) => {
  const v = await parseBody(req, schema);
  if (await prisma.user.findUnique({ where: { mobile: v.mobile } })) throw new AppError("CONFLICT", "کاربری با این موبایل وجود دارد.");
  const passwordHash = await hashPassword(v.password);
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.create({ data: { name: v.name, mobile: v.mobile, passwordHash } });
    const ws = await tx.workspace.create({ data: { name: `حساب ${v.name}`, ownerId: user.id, members: { create: { userId: user.id, role: "OWNER" } } } });
    await tx.subscription.create({ data: { workspaceId: ws.id, planId: "trial", planCode: v.planCode, status: "TRIAL", paymentStatus: "NONE", startsAt: new Date(), expiresAt: new Date(Date.now() + v.trialDays * 86_400_000) } });
    return { workspaceId: ws.id };
  });
});
