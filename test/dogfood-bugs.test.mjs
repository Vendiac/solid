// Regression tests for bugs uncovered while dogfooding Vendiac Solid 1.0
// (compiler lexer, unknown v-* directives, missing v-import, precedence symmetry,
// extraRoots rendering, link.active, schema default quoting, sanitize_html, strict in, date formats,
// and Node vs Browser bundle parity).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import * as S from "../dist/index.js";

function loadBrowserSolid() {
  const src = readFileSync(new URL("../docs/assets/solid.browser.js", import.meta.url), "utf8");
  const sandbox = { console, URL, URLSearchParams, TextEncoder, TextDecoder, crypto, btoa, atob };
  sandbox.globalThis = sandbox;
  sandbox.window = sandbox;
  vm.runInNewContext(src, sandbox);
  return sandbox.VendiacSolid;
}

test("rejects unknown v-* directives at compile time with did-you-mean suggestions", () => {
  const typo = S.compileSolid('<p v-iff="false">shows</p>');
  assert.equal(typo.ok, false);
  const d1 = typo.diagnostics.find((d) => d.code === "INVALID_DIRECTIVE");
  assert.ok(d1, "expected INVALID_DIRECTIVE for v-iff");
  assert.match(d1.message, /v-iff/);
  assert.match(d1.message, /Did you mean "v-if"?/);

  const bogus = S.compileSolid('<p v-foo="1">x</p>');
  assert.equal(bogus.ok, false);
  const d2 = bogus.diagnostics.find((d) => d.code === "INVALID_DIRECTIVE");
  assert.ok(d2, "expected INVALID_DIRECTIVE for v-foo");
  assert.match(d2.message, /v-foo/);

  const onImport = S.compileSolid('<v-import v-iff="false" name="card" />', { components: { card: "<p>c</p>" } });
  assert.equal(onImport.ok, false);
  assert.ok(onImport.diagnostics.some((d) => d.code === "INVALID_DIRECTIVE" && /v-iff/.test(d.message)));

  const onSlot = S.compileSolid('<v-slot v-foo="1" name="content" />');
  assert.equal(onSlot.ok, false);
  assert.ok(onSlot.diagnostics.some((d) => d.code === "INVALID_DIRECTIVE" && /v-foo/.test(d.message)));
});

test("HTML lexer scans {{ }} atomically: handles <letter and }} inside string literals and comparisons", () => {
  const cases = [
    ["<p>{{ '<b>' }}</p>", {}, "<p>&lt;b&gt;</p>"],
    ['<p>{{ "<b>bold</b>" }}</p>', {}, "<p>&lt;b&gt;bold&lt;/b&gt;</p>"],
    ["<p>{{ 1<page.a }}</p>", { page: { a: 2 } }, "<p>true</p>"],
    ["<p>{{ page.a<page.b ? 'yes' : 'no' }}</p>", { page: { a: 1, b: 2 } }, "<p>yes</p>"],
    ["<p>{{ 'a | b }} : c' }}</p>", {}, "<p>a | b }} : c</p>"],
    ['<p>{{ "it\'s \\"quoted\\" }} <b>" }}</p>', {}, "<p>it&#39;s &quot;quoted&quot; }} &lt;b&gt;</p>"],
  ];
  for (const [src, ctx, expected] of cases) {
    const c = S.compileSolid(src);
    assert.equal(c.ok, true, "compile failed for " + src + ": " + JSON.stringify(c.diagnostics));
    assert.equal(S.renderSolid(c.compiled, ctx), expected);
  }
});

test("reports MISSING_COMPONENT for missing <v-import> even when options.components is omitted", () => {
  const c1 = S.compileSolid('<v-import name="missing" />');
  assert.equal(c1.ok, false);
  assert.ok(c1.diagnostics.some((d) => d.code === "MISSING_COMPONENT" && /missing/.test(d.message)));

  const c2 = S.compileSolid('<v-import name="missing" />', { components: {} });
  assert.equal(c2.ok, false);
  assert.ok(c2.diagnostics.some((d) => d.code === "MISSING_COMPONENT" && /missing/.test(d.message)));
});

test("schema default mismatch error quotes the bad default value clearly", () => {
  const src = '<solid-schema>\n{"name":"A","settings":[{"id":"price","type":"number","label":"Price","default":"hello"}]}\n</solid-schema><p>ok</p>';
  const c = S.compileSolid(src);
  assert.equal(c.ok, false);
  const d = c.diagnostics.find((x) => x.code === "INVALID_SCHEMA");
  assert.ok(d);
  assert.match(d.message, /Setting "price" default "hello" must be a number/);
  assert.match(d.message, /Fix: /);
});

test("filter pipe precedence is symmetric across unary/multiplicative and matches documented grouping", () => {
  const c = S.compileSolid("<p>{{ -5 | abs * 10 }}|{{ 10 * -5 | abs }}|{{ 10 + -5 | abs }}|{{ 'a' + 'b' | upper }}|{{ ('a' + 'b') | upper }}</p>");
  assert.equal(c.ok, true, JSON.stringify(c.diagnostics));
  assert.equal(S.renderSolid(c.compiled, {}), "<p>50|50|15|aB|AB</p>");
});

test("extraRoots compiled with compileSolid receive values from renderSolid context", () => {
  const c = S.compileSolid("<p>{{ custom_var }}:{{ extra_num * 2 }}</p>", { extraRoots: ["custom_var", "extra_num"] });
  assert.equal(c.ok, true, JSON.stringify(c.diagnostics));
  assert.equal(S.renderSolid(c.compiled, { custom_var: "VISIBLE", extra_num: 21 }), "<p>VISIBLE:42</p>");
});

test("link.active compiles without UNKNOWN_PROPERTY warning", () => {
  const src = "<ul v-if=\"linklists['main-menu']\"><li v-for=\"link in linklists['main-menu'].links\" :class=\"link.active ? 'on' : ''\">{{ link.title }}</li></ul>";
  const c = S.compileSolid(src);
  assert.equal(c.ok, true);
  assert.equal(c.diagnostics.length, 0, JSON.stringify(c.diagnostics));
  const html = S.renderSolid(c.compiled, {
    linklists: { "main-menu": { links: [{ title: "Shop", active: true }, { title: "About", active: false }] } },
  });
  assert.equal(html, '<ul><li class="on">Shop</li><li>About</li></ul>');
});

test("sanitize_html strips all on* event handlers and unsafe URLs from surviving tags", () => {
  const c = S.compileSolid("<div>{{ page.html | sanitize_html }}</div>");
  assert.equal(c.ok, true);
  const evil = '<img src="https://cdn.example/a.png" onerror="alert(1)" onclick="alert(2)" onload=alert(3) alt="ok"><a href="javascript:alert(1)" onmouseover="alert(4)">click</a>';
  const out = S.renderSolid(c.compiled, { page: { html: evil } });
  assert.ok(!/\bon[a-z]+\s*=/i.test(out), "event handler survived sanitize_html: " + out);
  assert.ok(!/javascript:/i.test(out), "javascript: URL survived sanitize_html: " + out);
  assert.ok(out.includes('<img src="https://cdn.example/a.png"'), out);
});

test("in operator uses strict equality on arrays and date supports both strftime and token patterns", () => {
  const c = S.compileSolid("<p>{{ 2500 in page.nums }}|{{ '2500' in page.nums }}|{{ '2026-12-20T10:00:00Z' | date: '%B %d, %Y' }}|{{ '2026-12-20T10:00:00Z' | date: 'MMMM DD, YYYY' }}</p>");
  assert.equal(c.ok, true);
  assert.equal(
    S.renderSolid(c.compiled, { page: { nums: [2500, 3000] } }),
    "<p>true|false|December 20, 2026|December 20, 2026</p>"
  );
});

test("Node and browser bundle produce byte-for-byte identical output on dogfood templates", () => {
  const B = loadBrowserSolid();
  const tpl = `<solid-schema>{"name":"Dogfood","settings":[{"id":"heading","type":"text","label":"Heading","default":"Best Sellers"}]}</solid-schema>
<section v-let="total = collection.products | size">
  <h2>{{ section.settings.heading }} ({{ total }})</h2>
  <p>{{ '<b>' }} {{ 'a | b }} c' }} {{ 10 * -5 | abs }}</p>
  <article v-for="p in collection.products" :data-first="forloop.first">
    <h3>{{ p.title }}</h3>
    <span>{{ p.price | money_with_currency }}</span>
    <button :disabled="!p.available">{{ p.available ? 'Buy' : 'Sold out' }}</button>
  </article>
</section>`;
  const ctx = {
    store: { name: "Primosy", currency: "THB" },
    collection: {
      products: [
        { title: "เสื้อเชิ้ตผ้าไหม", price: 129000, available: true },
        { title: "Benjarong Cup", price: 45000, available: false },
      ],
    },
  };
  const nc = S.compileSolid(tpl);
  const bc = B.compileSolid(tpl);
  assert.equal(JSON.stringify(nc.diagnostics), JSON.stringify(bc.diagnostics));
  assert.equal(S.renderSolid(nc.compiled, ctx), B.renderSolid(bc.compiled, ctx));
});
