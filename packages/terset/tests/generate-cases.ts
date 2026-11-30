// Run from the repository root with Node 24.
import { writeFileSync } from "node:fs";
import { leadingIdChildCase, sharedCases } from "./shared-cases.ts";

if (process.argv[2] === "--format-1.5") {
  // Print the generated case for the hand-authored 1.5 suite.
  console.log(JSON.stringify(leadingIdChildCase(), null, 2));
} else {
  writeFileSync(new URL("../../../conformance/cases.json", import.meta.url), sharedCases());
}
