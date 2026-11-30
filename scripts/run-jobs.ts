/* Run the daily jobs once by hand (they also run automatically inside the server at ~02:00 Tehran time).
 *   npm run jobs:run */
import "dotenv/config";
import { prisma } from "../src/server/db";
import { runDailyJobs } from "../src/server/jobs/daily";

runDailyJobs()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
