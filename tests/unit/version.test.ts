import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CHANGELOG } from "@/lib/changelog";
import { changelogMarkdown } from "@/lib/changelog-md";

describe("versioning", () => {
  it("latest changelog entry matches package.json and versions are unique, newest first", () => {
    const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
    expect(CHANGELOG[0].version).toBe(pkg.version);
    const nums = CHANGELOG.map((r) => r.version.split(".").map(Number));
    for (let i = 1; i < nums.length; i++) {
      const [a, b] = [nums[i - 1], nums[i]];
      expect(a[0] * 1e6 + a[1] * 1e3 + a[2]).toBeGreaterThan(b[0] * 1e6 + b[1] * 1e3 + b[2]);
    }
  });
  it("CHANGELOG.md is up to date (run `npm run changelog`)", () => {
    expect(readFileSync("CHANGELOG.md", "utf8")).toBe(changelogMarkdown());
  });
});
