import { test } from "node:test";
import assert from "node:assert/strict";
import * as S from "../dist/index.js";

// Incomplete closing tags typed mid-edit must return a diagnostic instead of stalling the parser.
for (const src of [
  "</",
  "</h",
  "</h2",
  "<h2>{{ product.title }}</",
  "<h2>{{ product.title }}</h",
  "<h2>{{ product.title }}</h2",
  "<div></di",
  "<ul><li>a</li",
  "</>",
  "</ h2>",
]) {
  test(`incomplete closing tag does not hang: ${JSON.stringify(src)}`, () => {
    const started = Date.now();
    const r = S.compileSolid(src, { noCache: true });
    assert.ok(Date.now() - started < 1000, "compile returned promptly");
    assert.equal(r.ok, false);
    const d = r.diagnostics.find((x) => x.code === "SYNTAX_ERROR" && /Incomplete closing tag/.test(x.message));
    assert.ok(d, `expected incomplete closing tag diagnostic, got ${JSON.stringify(r.diagnostics.map((x) => x.message))}`);
  });
}

test("incomplete closing tag followed by another tag keeps parsing the next tag", () => {
  const r = S.compileSolid("<div></di<p>ok</p></div>", { noCache: true });
  assert.equal(r.ok, false);
  assert.ok(r.diagnostics.some((x) => /Incomplete closing tag <\/di\./.test(x.message)));
});

test("complete closing tags still compile", () => {
  const r = S.compileSolid("<h2>{{ product.title }}</h2>", { noCache: true });
  assert.equal(r.ok, true, JSON.stringify(r.diagnostics));
});
