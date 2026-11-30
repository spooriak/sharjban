-- CreateEnum
CREATE TYPE "BuildingKind" AS ENUM ('RESIDENTIAL', 'COMMERCIAL');

-- AlterTable
ALTER TABLE "buildings" ADD COLUMN     "kind" "BuildingKind" NOT NULL DEFAULT 'RESIDENTIAL';

-- AlterTable
ALTER TABLE "subscriptions" ADD COLUMN     "building_kind" "BuildingKind" NOT NULL DEFAULT 'RESIDENTIAL';

-- AlterTable
ALTER TABLE "units" ADD COLUMN     "activity" TEXT,
ADD COLUMN     "business_name" TEXT;
