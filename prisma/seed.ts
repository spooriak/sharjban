/* Development seed: npm run db:seed (refuses to run in production). */
import "dotenv/config";
import { prisma } from "../src/server/db";
import { seedDemo, seedCommercialDemo } from "../src/server/demo-seed";

if (process.env.NODE_ENV === "production") throw new Error("Refusing to seed in production");
seedDemo()
  .then(() => seedCommercialDemo())
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
