// Permanent guardrail: no third-party trademark may appear anywhere in this repository.
// Fails `npm test` / CI if the forbidden name is found in any tracked or untracked file.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, basename } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SELF = "test/no-third-party-trademarks.test.mjs";
const SKIP_DIRS = new Set([".git", "node_modules"]);
const FORBIDDEN = new RegExp("shop" + "ify", "i");

function walk(dir, out) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) {
      if (!SKIP_DIRS.has(name)) walk(p, out);
    } else if (st.isFile()) {
      out.push(p);
    }
  }
  return out;
}

test("repository contains no third-party trademark mentions", () => {
  const hits = [];
  let scanned = 0;
  for (const file of walk(ROOT, [])) {
    const rel = relative(ROOT, file).split("\\").join("/");
    if (rel === SELF) continue;
    if (FORBIDDEN.test(basename(file))) hits.push(rel + " (file name)");
    const buf = readFileSync(file);
    if (buf.includes(0)) continue; // binary asset
    const lines = buf.toString("utf8").split("\n");
    scanned++;
    lines.forEach((line, i) => {
      if (FORBIDDEN.test(line)) hits.push(rel + ":" + (i + 1));
    });
  }
  assert.ok(scanned > 50, "expected to scan the repository, scanned " + scanned);
  assert.deepEqual(hits, [], "third-party trademark found:\n" + hits.join("\n"));
});
