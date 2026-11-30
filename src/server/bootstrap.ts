// First-start provisioning for self-hosted installs (Docker): an owner/platform-admin account that can
// log in before WordPress is connected, and optional demo data. Idempotent; driven by env variables.
import { prisma } from "@/server/db";
import { hashPassword } from "@/server/auth/password";
import { toLatinDigits } from "@/lib/digits";

export async function bootstrapInstall() {
  const mobile = toLatinDigits(process.env.BOOTSTRAP_ADMIN_MOBILE ?? "").trim();
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD ?? "";
  if (/^09\d{9}$/.test(mobile) && password.length >= 8) {
    const existing = await prisma.user.findUnique({ where: { mobile } });
    if (existing && process.env.BOOTSTRAP_RESET_PASSWORD === "true") {
      // Forgotten owner password: set a new BOOTSTRAP_ADMIN_PASSWORD + BOOTSTRAP_RESET_PASSWORD=true, restart, then set it back to false.
      await prisma.$transaction([
        prisma.user.update({ where: { id: existing.id }, data: { passwordHash: await hashPassword(password), isActive: true } }),
        prisma.session.deleteMany({ where: { userId: existing.id } }),
      ]);
      console.log("[bootstrap] owner password reset (set BOOTSTRAP_RESET_PASSWORD=false again)");
    }
    if (!existing) {
      const name = process.env.BOOTSTRAP_ADMIN_NAME?.trim() || "مدیر سامانه";
      await prisma.$transaction(async (tx) => {
        const user = await tx.user.create({ data: { name, mobile, passwordHash: await hashPassword(password), isPlatformAdmin: true } });
        const ws = await tx.workspace.create({ data: { name: `حساب ${name}`, ownerId: user.id, members: { create: { userId: user.id, role: "OWNER" } } } });
        await tx.subscription.create({
          data: { workspaceId: ws.id, planId: "owner", planCode: "advanced", status: "ACTIVE", paymentStatus: "NONE", startsAt: new Date(), expiresAt: null },
        });
      });
      console.log(`[bootstrap] owner account created for ${mobile.slice(0, 4)}***${mobile.slice(-2)}`);
    }
  } else if (mobile || password) {
    console.warn("[bootstrap] BOOTSTRAP_ADMIN_MOBILE must be 09xxxxxxxxx and BOOTSTRAP_ADMIN_PASSWORD at least 8 characters");
  }

  if (process.env.DEMO_DATA === "true") {
    const { seedDemo, seedCommercialDemo, COMMERCIAL_DEMO_NAME } = await import("@/server/demo-seed");
    const log = (m: string) => console.log(`[demo] ${m}`);
    if ((await prisma.building.count()) === 0) await seedDemo({ log });
    // The commercial demo is added to existing demo installs too (idempotent).
    await seedCommercialDemo({ log });
    // Give the owner access to both demo buildings.
    if (/^09\d{9}$/.test(mobile)) {
      const owner = await prisma.user.findUnique({ where: { mobile } });
      const demos = [
        await prisma.building.findFirst({ where: { kind: "RESIDENTIAL" }, orderBy: { createdAt: "asc" } }),
        await prisma.building.findFirst({ where: { kind: "COMMERCIAL", name: COMMERCIAL_DEMO_NAME } }),
      ];
      for (const demo of demos) {
        if (owner && demo && !(await prisma.buildingMember.findFirst({ where: { buildingId: demo.id, userId: owner.id } }))) {
          await prisma.buildingMember.create({ data: { buildingId: demo.id, userId: owner.id, role: "ADMIN" } });
        }
      }
    }
  }
}
