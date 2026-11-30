import "dotenv/config";
// Integration tests run against a dedicated database.
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgresql://app:app@localhost:5432/building_finance_test?schema=public";
process.env.STORAGE_DIR = process.env.TEST_STORAGE_DIR ?? "/tmp/bf-test-storage";
