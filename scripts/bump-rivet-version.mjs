import { readFileSync, writeFileSync } from "node:fs";

const kind = process.argv[2];
const file = new URL("../src/lib/rivet-version.ts", import.meta.url);
const text = readFileSync(file, "utf8");
const match = text.match(/"(\d+)\.(\d+)\.(\d+)"/);
if (!match || !["bug", "feature", "major"].includes(kind)) {
  console.error("Use: node scripts/bump-rivet-version.mjs bug|feature|major");
  process.exit(1);
}
let major = Number(match[1]);
let minor = Number(match[2]);
let patch = Number(match[3]);
if (kind === "major") {
  major += 1;
  minor = 0;
  patch = 0;
} else if (kind === "feature") {
  minor += 1;
  patch = 0;
} else {
  patch += 1;
}
const next = `${major}.${minor}.${patch}`;
writeFileSync(file, text.replace(match[0], `"${next}"`));
console.log(next);
