/* Regenerates CHANGELOG.md from src/lib/changelog.ts. */
import { writeFileSync } from "node:fs";
import { changelogMarkdown } from "../src/lib/changelog-md";
writeFileSync("CHANGELOG.md", changelogMarkdown());
console.log("CHANGELOG.md updated");
