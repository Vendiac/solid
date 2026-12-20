// Review follow-ups: grouping, schema whitespace, escaping/URLs, strict equality, migration-guide names,
// schema default diagnostics, skipped v-if whitespace, and the LIQUID_MUSTACHE_IN_ATTR lint warning.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as S from "../dist/index.js";
import { FILTER_REGISTRY } from "../dist/filters/registry.js";

function compile(tpl) {
  const c = S.compileSolid(tpl);
  assert.equal(c.ok, true, "compile failed for " + tpl + ": " + c.diagnostics.map((d) => d.code + " " + d.message).join("; "));
  return c;
}
function render(tpl, ctx = {}) {
  return S.renderSolid(compile(tpl).compiled, ctx);
}
const product = { price: 2500, compare_at_price: 4000, title: 'a"b<c&d\'e', tags: ["sale"], url: "/products/a" };

test("parenthesized grouping works in {{ }}, v-if, v-let and arithmetic", () => {
  assert.equal(render("{{ (1 + 2) * 3 }}"), "9");
  assert.equal(render("{{ 1 + 2 * 3 }}"), "7");
  assert.equal(render('<p v-if="(false || true) && !false">y</p>'), "<p>y</p>");
  assert.equal(render('<p v-if="(false || false) && !false">y</p><p v-else>n</p>'), "<p>n</p>");
  assert.equal(render("<p v-if=\"(('sale' in product.tags) || false) && !(product.price == '2500')\">y</p>", { product }), "<p>y</p>");
  assert.equal(render("{{ (product.price - 500) * 2 }}", { product }), "4000");
  assert.equal(render('<p v-let="x = (product.price - 500) * 2; y = (x > 1000 || false) && true">{{ y }} {{ x }}</p>', { product }), "<p>true 4000</p>");
  assert.equal(render('<li v-for="p in collection.products" v-if="(p.title == \'A\' || false)">{{ p.title }}</li>', { collection: { products: [{ title: "A" }, { title: "B" }] } }), "<li>A</li>");
  assert.equal(render("{{ ((2 + 3) * (4 - 2)) / 2 }}"), "5");
});

test("strict == compares without type coercion", () => {
  assert.equal(render("{{ 2500 == '2500' }} {{ 2500 == 2500 }} {{ '2500' == '2500' }}"), "false true true");
  assert.equal(render('<p v-if="product.price == \'2500\'">y</p><p v-else>n</p>', { product }), "<p>n</p>");
  assert.equal(render('<p v-if="product.price == 2500">y</p><p v-else>n</p>', { product }), "<p>y</p>");
  assert.equal(render("{{ 2500 != '2500' }}"), "true");
});

test("<solid-schema> stripping leaves no leading blank lines", () => {
  assert.equal(render('<solid-schema>\n{ "name": "Rail" }\n</solid-schema>\n\n<section>x</section>\n'), "<section>x</section>\n");
  assert.equal(render('<solid-schema>{ "name": "Rail" }</solid-schema>\n<section>x</section>\n'), "<section>x</section>\n");
  assert.equal(render('\n<solid-schema>{ "name": "Rail" }</solid-schema>\n<section>x</section>\n'), "<section>x</section>\n");
  assert.equal(render('<p>before</p>\n<solid-schema>{"name":"A"}</solid-schema>\n\n<p>after</p>'), "<p>before</p>\n<p>after</p>");
  const rail = readFileSync(new URL("../docs/migration/product-rail.solid", import.meta.url), "utf8");
  const mock = JSON.parse(readFileSync(new URL("../themes/monolith-solid/mock/store.json", import.meta.url), "utf8"));
  const out = S.renderSolid(compile(rail).compiled, { store: mock.store, collection: { products: mock.products }, section: { id: "rail", file: "sections/product-rail.solid", settings: { limit: 3 } } });
  assert.ok(out.startsWith('<section class="product-rail"'), JSON.stringify(out.slice(0, 40)));
});

test("schema stripping keeps diagnostic line and column numbers exact", () => {
  const r1 = S.compileSolid('<solid-schema>{"name":"A"}</solid-schema>\n\n<p>{{ nope.x }}</p>');
  const d1 = r1.diagnostics.find((d) => d.code === "UNKNOWN_ROOT");
  assert.ok(d1);
  assert.equal(d1.line, 3);
  assert.equal(d1.column, 6);
  const r2 = S.compileSolid('<solid-schema>\n{"name":"A"}\n</solid-schema>\n<div>\n<');
  const d2 = r2.diagnostics.find((d) => d.code === "UNCLOSED_TAG");
  assert.ok(d2);
  assert.equal(d2.line, 4);
  assert.equal(d2.column, 1);
});

test("skipped v-if branches on their own line leave no blank line; inline spacing is kept", () => {
  assert.equal(render('<div>\n  <p v-if="false">x</p>\n  <p>shown</p>\n</div>'), "<div>\n  <p>shown</p>\n</div>");
  assert.equal(render('<ul>\n  <li>a</li>\n  <li v-if="false">b</li>\n</ul>'), "<ul>\n  <li>a</li>\n</ul>");
  assert.equal(render('<div>\r\n  <p v-if="false">x</p>\r\n  <p>y</p>\r\n</div>'), "<div>\r\n  <p>y</p>\r\n</div>");
  assert.equal(render('<div>\n  <p v-if="true">x</p>\n  <p v-else>y</p>\n</div>'), "<div>\n  <p>x</p>\n</div>");
  assert.equal(render('<div>\n  <p v-let="a = 1" v-if="false">x</p>\n  <p>y</p>\n</div>'), "<div>\n  <p>y</p>\n</div>");
  assert.equal(render("<p>a <b v-if=\"false\">x</b> c</p>"), "<p>a  c</p>");
  assert.equal(render("<p>a<b v-if=\"false\">x</b>c</p>"), "<p>ac</p>");
  assert.equal(render('<div>\n  <span v-if="false">x</span>  <span>y</span>\n</div>'), "<div>\n    <span>y</span>\n</div>");
  assert.equal(render("<div>\n  \n  <p>kept</p>\n</div>"), "<div>\n  \n  <p>kept</p>\n</div>");
  assert.equal(render('<pre>\n  <b v-if="false">x</b>\n  y\n</pre>'), "<pre>\n  \n  y\n</pre>");
});

test("text and bound attributes are HTML-escaped", () => {
  assert.equal(render("{{ product.title }}", { product }), "a&quot;b&lt;c&amp;d&#39;e");
  assert.equal(render('<p :title="product.title" :data-x="product.title">x</p>', { product }), '<p title="a&quot;b&lt;c&amp;d&#39;e" data-x="a&quot;b&lt;c&amp;d&#39;e">x</p>');
  assert.equal(render('<p :title="product.title">x</p>', { product: { title: '" onmouseover="alert(1)' } }), '<p title="&quot; onmouseover=&quot;alert(1)">x</p>');
  assert.equal(render('<a href="{{ product.url }}">x</a>', { product }), '<a href="{{ product.url }}">x</a>');
});

test("unsafe URLs in dynamic and static URL attributes are blocked", () => {
  for (const attr of ["href", "src", "action", "formaction", "poster", "srcset", "ping", "data"]) {
    assert.equal(render("<a :" + attr + "=\"'javascript:alert(1)'\">x</a>"), "<a " + attr + "=\"\">x</a>", attr);
  }
  for (const v of [" javascript:alert(1)", "JaVaScRiPt:alert(1)", "java\tscript:alert(1)", "\njavascript:alert(1)", "vbscript:x", "data:text/html,x", "data:image/svg+xml,<svg onload=alert(1)>", "data:text/plain,x"]) {
    assert.equal(render('<a :href="product.u">x</a>', { product: { u: v } }), '<a href="">x</a>', v);
  }
  assert.equal(render('<img :srcset="product.ss">', { product: { ss: "a.png 1x, javascript:alert(1) 2x" } }), '<img srcset="">');
  assert.equal(render('<img :srcset="\'a.png 1x, b.png 2x\'">'), '<img srcset="a.png 1x, b.png 2x">');
  assert.equal(render('<img :src="\'data:image/png;base64,AAAA\'">'), '<img src="data:image/png;base64,AAAA">');
  assert.equal(render('<a :href="product.url">x</a>', { product }), '<a href="/products/a">x</a>');
  for (const s of ['<a href="javascript:alert(1)">x</a>', '<img srcset="javascript:alert(1)">', '<div onclick="x">x</div>', '<div :onclick="\'x\'">x</div>', "<script>x</script>"]) {
    const c = S.compileSolid(s);
    assert.equal(c.ok, false, s);
    assert.ok(c.diagnostics.some((d) => /^FORBIDDEN_/.test(d.code) && d.message.length > 0), s);
  }
});

test("camelize, strip_newlines, canonical_url and powered_by_link compile and render as documented", () => {
  assert.equal(render('{{ "hello world" | camelize }}'), "HelloWorld");
  assert.equal(render("{{ product.title | strip_newlines }}", { product: { title: "a\nb\r\nc" } }), "abc");
  assert.equal(render("{{ canonical_url }}", { canonical_url: "https://shop.example/products/a" }), "https://shop.example/products/a");
  assert.equal(render("{{ powered_by_link }}", { powered_by_link: '<a href="https://vendiac.com">Powered by Vendiac</a>' }), '<a href="https://vendiac.com">Powered by Vendiac</a>');
  assert.equal(render("{{ product.tags | sort_natural | join: ',' }}", { product: { tags: ["b", "A", "c"] } }), "A,b,c");
  assert.equal(render('<li v-for="p in collection.products">{{ forloop.index }}</li>', { collection: { products: [{}, {}] } }), "<li>1</li><li>2</li>");
});

test("migration guide does not call any registered filter or object dropped or unavailable", () => {
  const md = readFileSync(new URL("../docs/migration-from-liquid.md", import.meta.url), "utf8");
  const filters = new Set(FILTER_REGISTRY.map((f) => f.name));
  const objects = new Set(S.OBJECT_REGISTRY.map((o) => o.name));
  let section = "";
  const conflicts = [];
  for (const line of md.split("\n")) {
    if (line.startsWith("## ")) section = line.slice(3).trim();
    if (!line.startsWith("|")) continue;
    const cells = line.split("|").slice(1, -1);
    if (cells.length < 2) continue;
    const right = cells[1];
    if (!/no equivalent|not available|not supported|dropped|removed|unavailable/i.test(right)) continue;
    const names = [...cells[0].matchAll(/`([a-z_0-9]+)`/g)].map((m) => m[1]);
    for (const n of names) {
      if (section === "Filters" && filters.has(n) && !right.includes("`" + n + "`")) conflicts.push(section + ": " + n);
      if (section === "Objects" && objects.has(n) && !right.includes("`" + n + "`")) conflicts.push(section + ": " + n);
    }
    if (/no equivalent|not available as objects/i.test(right)) conflicts.push(section + ": " + right.trim());
  }
  assert.deepEqual(conflicts, []);
  for (const n of ["camelize", "strip_newlines", "escape_once", "sort_natural"]) assert.ok(filters.has(n), n);
  for (const n of ["canonical_url", "powered_by_link", "forloop"]) assert.ok(objects.has(n), n);
});

test("schema default type mismatch errors have a message, setting id, location and fix hint", () => {
  const cases = [
    [{ id: "limit", type: "number", label: "L", default: "abc" }, /must be a number/, /JSON number/],
    [{ id: "show", type: "checkbox", label: "S", default: "yes" }, /true or false/, /true or false/],
    [{ id: "brand", type: "color", label: "C", default: 123 }, /colour/, /colour string/],
    [{ id: "pick", type: "select", label: "P", options: [{ value: "a", label: "A" }], default: "zz" }, /one of/, /option values/],
  ];
  for (const [setting, reason, hint] of cases) {
    const src = '<solid-schema>\n{\n  "name": "A",\n  "settings": [\n    ' + JSON.stringify(setting) + '\n  ]\n}\n</solid-schema>\n<p>x</p>';
    const c = S.compileSolid(src);
    assert.equal(c.ok, false, setting.id);
    const d = c.diagnostics.find((x) => x.code === "INVALID_SCHEMA");
    assert.ok(d, setting.id);
    assert.ok(typeof d.message === "string" && d.message.trim().length > 0, "empty message");
    assert.ok(d.message.includes('"' + setting.id + '"'), "missing setting id: " + d.message);
    assert.match(d.message, reason);
    assert.match(d.message, /Fix: /);
    assert.match(d.message, hint);
    assert.equal(d.line, 5, "line for " + setting.id);
    assert.equal(src.split("\n")[d.line - 1].slice(d.column - 1, d.column + 6 + setting.id.length), '"id":"' + setting.id + '"');
  }
  const blk = S.compileSolid('<solid-schema>\n{"name":"A","blocks":[{"type":"b","name":"B","settings":[{"id":"n","type":"number","label":"N","default":[]}]}]}\n</solid-schema>');
  assert.equal(blk.ok, false);
  assert.match(blk.diagnostics[0].message, /"n".*Fix: /s);
});

test("LIQUID_MUSTACHE_IN_ATTR warns when {{ }} is written inside a plain attribute", () => {
  const c = S.compileSolid('<a href="{{ product.url }}">x</a>');
  assert.equal(c.ok, true, "warning must not fail compilation");
  const w = c.diagnostics.find((d) => d.code === "LIQUID_MUSTACHE_IN_ATTR");
  assert.ok(w);
  assert.equal(w.severity, "warning");
  assert.equal(w.line, 1);
  assert.match(w.message, /:href="product\.url"/);
  const mixed = S.compileSolid('<div class="card {{ product.title }}">x</div>').diagnostics.find((d) => d.code === "LIQUID_MUSTACHE_IN_ATTR");
  assert.ok(mixed);
  assert.match(mixed.message, /:class=/);
  assert.ok(S.compileSolid("<a href='{{ product.url }}'>x</a>").diagnostics.some((d) => d.code === "LIQUID_MUSTACHE_IN_ATTR"));
  assert.equal(S.compileSolid('<a :href="product.url">{{ product.title }}</a>').diagnostics.some((d) => d.code === "LIQUID_MUSTACHE_IN_ATTR"), false);
});
