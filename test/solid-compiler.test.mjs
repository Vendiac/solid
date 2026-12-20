import { test } from "node:test";
import assert from "node:assert/strict";
import * as S from "../dist/index.js";

test("validPath and kindOf support sections/*.solid and components/*.solid", () => {
  assert.equal(S.validPath("sections/featured-products.solid"), true);
  assert.equal(S.validPath("components/product-card.solid"), true);
  assert.equal(S.kindOf("sections/featured-products.solid"), "section");
  assert.equal(S.kindOf("components/product-card.solid"), "component");
  assert.equal(S.validPath("components/product-card.html"), false);
  assert.equal(S.checkPath("components/card.html").ok, false);
});

test("expressions, dotted paths, literals and auto-escaping prevent XSS", () => {
  const tpl = `<h1>{{ store.name }}</h1><p>{{ product.title }}</p><span>{{ "Hello" | upper }}</span>`;
  const html = S.renderSolid(tpl, {
    store: { name: "Linen & <Clay>" },
    product: { title: '<script>alert("xss")</script>' },
  });
  assert.equal(
    html,
    '<h1>Linen &amp; &lt;Clay&gt;</h1><p>&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;</p><span>HELLO</span>'
  );
});

test("all 10 built-in filters work accurately", () => {
  const tpl = [
    `<p id="m1">{{ product.price | money }}</p>`,
    `<p id="m2">{{ product.price | money_with_currency }}</p>`,
    `<p id="m3">{{ product.decimal_price | money }}</p>`,
    `<p id="u">{{ product.title | trim | upper }}</p>`,
    `<p id="l">{{ product.title | trim | lower }}</p>`,
    `<p id="d">{{ product.subtitle | default("No subtitle") }}</p>`,
    `<p id="dt">{{ product.published_at | date("YYYY-MM-DD") }}</p>`,
    `<p id="js">{{ product.tags | json }}</p>`,
    `<p id="ue">{{ product.title | trim | url_encode }}</p>`,
    `<p id="len">{{ product.tags | length }}</p>`,
  ].join("");

  const html = S.renderSolid(tpl, {
    store: { currency: "THB" },
    product: {
      title: "  Silk Scarf  ",
      price: 129000,
      decimal_price: 49.5,
      subtitle: "",
      published_at: "2026-12-19T10:30:00Z",
      tags: ["silk", "thai"],
    },
  });

  assert.match(html, /<p id="m1">฿1,290\.00<\/p>/);
  assert.match(html, /<p id="m2">฿1,290\.00 THB<\/p>/);
  assert.match(html, /<p id="m3">฿49\.50<\/p>/);
  assert.match(html, /<p id="u">SILK SCARF<\/p>/);
  assert.match(html, /<p id="l">silk scarf<\/p>/);
  assert.match(html, /<p id="d">No subtitle<\/p>/);
  assert.match(html, /<p id="dt">2026-12-19<\/p>/);
  assert.match(html, /<p id="js">\[&quot;silk&quot;,&quot;thai&quot;\]<\/p>/);
  assert.match(html, /<p id="ue">Silk%20Scarf<\/p>/);
  assert.match(html, /<p id="len">2<\/p>/);
});

test("v-if, v-else-if, v-else and boolean/comparison operators", () => {
  const tpl = `
    <span v-if="product.inStock && product.inventory > 5">In stock</span>
    <span v-else-if="product.inStock && product.inventory > 0">Low stock</span>
    <span v-else>Sold out</span>
    <p v-if="!product.archived || product.featured == true">Visible</p>
  `;
  const h1 = S.renderSolid(tpl, { product: { inStock: true, inventory: 12, archived: false, featured: false } });
  assert.match(h1, /<span>In stock<\/span>/);
  assert.doesNotMatch(h1, /Low stock|Sold out/);
  assert.match(h1, /<p>Visible<\/p>/);

  const h2 = S.renderSolid(tpl, { product: { inStock: true, inventory: 3, archived: true, featured: true } });
  assert.match(h2, /<span>Low stock<\/span>/);
  assert.match(h2, /<p>Visible<\/p>/);

  const h3 = S.renderSolid(tpl, { product: { inStock: false, inventory: 0, archived: true, featured: false } });
  assert.match(h3, /<span>Sold out<\/span>/);
  assert.doesNotMatch(h3, /Visible/);
});

test("v-for supports item, (item, index), item.index fallback, and 500-iteration DoS cap", () => {
  const tpl = `<ul><li v-for="(item, idx) in collection.products" :data-idx="idx">{{ item.index }}:{{ item.title }}</li></ul>`;
  const html = S.renderSolid(tpl, {
    collection: { products: [{ title: "A" }, { title: "B" }] },
  });
  assert.equal(html, '<ul><li data-idx="0">0:A</li><li data-idx="1">1:B</li></ul>');

  const big = Array.from({ length: 750 }, (_, i) => ({ title: "P" + i }));
  const cappedHtml = S.renderSolid(`<i v-for="p in products">{{ p.title }}</i>`, { products: big });
  const count = (cappedHtml.match(/<i>/g) || []).length;
  assert.equal(count, S.MAX_LOOP_ITERATIONS);
});

test("dynamic attributes merge class and neutralize dangerous URLs at render time", () => {
  const tpl = `<a class="btn" :class="product.badgeClass" :href="product.url"><img :src="product.image" :alt="product.title"></a>`;
  const safeHtml = S.renderSolid(tpl, {
    product: {
      badgeClass: "btn--featured",
      url: "https://vendiac.com/p/1",
      image: "https://cdn.vendiac.com/1.jpg",
      title: 'Quote "Safe"',
    },
  });
  assert.equal(
    safeHtml,
    '<a class="btn btn--featured" href="https://vendiac.com/p/1"><img src="https://cdn.vendiac.com/1.jpg" alt="Quote &quot;Safe&quot;"></a>'
  );

  const blockedHtml = S.renderSolid(tpl, {
    product: {
      badgeClass: "",
      url: "  JaVaScRiPt:alert(1)",
      image: "data:text/html,<script>alert(1)</script>",
      title: "Bad",
    },
  });
  assert.equal(blockedHtml, '<a class="btn" href=""><img src="" alt="Bad"></a>');
});

test("<solid-schema> is extracted, stripped from HTML, validated, and populates defaults", () => {
  const tpl = `
    <solid-schema>
    {
      "name": "Featured Products",
      "category": "Products",
      "settings": [
        { "id": "heading", "type": "text", "label": "Heading", "default": "Featured Collection" },
        { "id": "columns", "type": "range", "label": "Columns", "default": 4, "min": 2, "max": 4 }
      ],
      "blocks": [
        { "type": "@app" }
      ]
    }
    </solid-schema>
    <section :data-cols="section.settings.columns">
      <h2>{{ section.settings.heading }}</h2>
    </section>
  `;
  const res = S.compileSolid(tpl);
  assert.equal(res.ok, true);
  assert.equal(res.schema?.name, "Featured Products");
  assert.equal(res.schema?.settings.length, 2);

  const defaultHtml = S.renderSolid(res.compiled, {});
  assert.doesNotMatch(defaultHtml, /solid-schema/);
  assert.match(defaultHtml, /<section data-cols="4">/);
  assert.match(defaultHtml, /<h2>Featured Collection<\/h2>/);

  const overrideHtml = S.renderSolid(res.compiled, { section: { settings: { heading: "New Arrivals" } } });
  assert.match(overrideHtml, /<h2>New Arrivals<\/h2>/);
  assert.match(overrideHtml, /data-cols="4"/);
});

test("<v-import> renders reusable components and detects missing components and cycles", () => {
  const components = {
    "components/product-card.solid": `<article class="card"><h3>{{ product.title }}</h3><span>{{ product.price | money }}</span></article>`,
  };
  const sectionTpl = `<div class="grid"><v-import v-for="item in collection.products" name="product-card" :product="item" /></div>`;
  const compiled = S.compileSolid(sectionTpl, { components });
  assert.equal(compiled.ok, true);

  const html = S.renderSolid(compiled.compiled, {
    store: { currency: "USD" },
    collection: {
      products: [
        { title: "Linen Shirt", price: 4500 },
        { title: "Clay Mug", price: 1800 },
      ],
    },
  });
  assert.equal(
    html,
    '<div class="grid"><article class="card"><h3>Linen Shirt</h3><span>$45.00</span></article><article class="card"><h3>Clay Mug</h3><span>$18.00</span></article></div>'
  );

  const missing = S.compileSolid(`<v-import name="does-not-exist" />`, { components });
  assert.equal(missing.ok, false);
  assert.ok(missing.diagnostics.some((d) => d.code === "MISSING_COMPONENT"));

  const cycle = S.compileSolid(`<v-import name="a" />`, {
    components: { a: `<v-import name="b" />`, b: `<v-import name="a" />` },
  });
  assert.equal(cycle.ok, false);
  assert.ok(cycle.diagnostics.some((d) => d.code === "IMPORT_CYCLE"));
});

test("<v-slot name=\"app-blocks\" /> injects sanitized CSP-compliant third-party app blocks", () => {
  const tpl = `<section><v-slot name="app-blocks" /></section>`;
  const html = S.renderSolid(tpl, {
    appBlocks: [
      {
        id: "reviews-widget",
        html: '<div class="stars" onclick="steal()">★★★★★<script>alert(1)</script><a href="javascript:evil()">x</a></div><iframe src="https://evil"></iframe>',
      },
    ],
  });
  assert.match(html, /data-app-block-id="reviews-widget"/);
  assert.match(html, /★★★★★/);
  assert.doesNotMatch(html, /<script|<iframe|onclick|javascript:/i);
});

test("compile-time static validation catches unknown roots, filters, XSS, bad schema, syntax errors", () => {
  const badRoot = S.validateSolid(`<p>{{ hacker.secret }}</p>`);
  assert.equal(badRoot.ok, false);
  assert.ok(badRoot.diagnostics.some((d) => d.code === "UNKNOWN_ROOT" && d.line === 1));

  const badFilter = S.validateSolid(`<p>{{ product.title | eval_js }}</p>`);
  assert.equal(badFilter.ok, false);
  assert.ok(badFilter.diagnostics.some((d) => d.code === "UNKNOWN_FILTER"));

  const unclosed = S.validateSolid(`<p>{{ product.title</p>`);
  assert.equal(unclosed.ok, false);
  assert.ok(unclosed.diagnostics.some((d) => d.code === "SYNTAX_ERROR"));

  const scriptTag = S.validateSolid(`<div><script>alert(1)</script></div>`);
  assert.equal(scriptTag.ok, false);
  assert.ok(scriptTag.diagnostics.some((d) => d.code === "FORBIDDEN_SCRIPT"));

  const inlineOn = S.validateSolid(`<button onclick="alert(1)">Hi</button>`);
  assert.equal(inlineOn.ok, false);
  assert.ok(inlineOn.diagnostics.some((d) => d.code === "FORBIDDEN_ATTR"));

  const badUrl = S.validateSolid(`<a href="javascript:alert(1)">Hi</a>`);
  assert.equal(badUrl.ok, false);
  assert.ok(badUrl.diagnostics.some((d) => d.code === "FORBIDDEN_URL"));

  const badSchema = S.validateSolid(`<solid-schema>{ "name": "X", "settings": [{ "id": "a", "type": "bogus", "label": "A" }, { "id": "a", "type": "text", "label": "Dup" }] }</solid-schema><p>ok</p>`);
  assert.equal(badSchema.ok, false);
  assert.ok(badSchema.diagnostics.filter((d) => d.code === "INVALID_SCHEMA").length >= 2);

  const orphanElse = S.validateSolid(`<p v-else>orphan</p>`);
  assert.equal(orphanElse.ok, false);
  assert.ok(orphanElse.diagnostics.some((d) => d.code === "INVALID_DIRECTIVE"));
});

test("compiled AST renders a product grid in microseconds", () => {
  const tpl = `
    <solid-schema>{ "name": "Grid", "settings": [{ "id": "title", "type": "text", "label": "Title", "default": "Best Sellers" }] }</solid-schema>
    <section class="grid">
      <h2>{{ section.settings.title }}</h2>
      <div class="cards">
        <article v-for="(item, idx) in collection.products" class="card" :data-idx="idx">
          <a :href="item.url"><img :src="item.image" :alt="item.title"></a>
          <h3>{{ item.title }}</h3>
          <p v-if="item.inStock">{{ item.price | money }}</p>
          <p v-else>Sold out</p>
        </article>
      </div>
    </section>
  `;
  const res = S.compileSolid(tpl);
  assert.equal(res.ok, true);
  const ctx = {
    store: { currency: "USD" },
    collection: {
      products: Array.from({ length: 12 }, (_, i) => ({
        title: "Product " + i,
        price: 1990 + i * 100,
        url: "/products/p-" + i,
        image: "https://cdn.vendiac.com/p-" + i + ".jpg",
        inStock: i % 5 !== 0,
      })),
    },
  };
  // Warmup
  for (let i = 0; i < 50; i++) S.renderSolid(res.compiled, ctx);
  const timesUs = [];
  for (let i = 0; i < 200; i++) {
    const t0 = performance.now();
    const out = S.renderSolid(res.compiled, ctx);
    const t1 = performance.now();
    assert.ok(out.includes("Best Sellers"));
    timesUs.push((t1 - t0) * 1000);
  }
  timesUs.sort((a, b) => a - b);
  const medianUs = timesUs[Math.floor(timesUs.length / 2)];
  assert.ok(medianUs < 5000, "Expected sub-5ms render, got " + medianUs.toFixed(1) + " us");
});


// ---------------------------------------------------------------- Phase 2

test("Phase 2: <solid-schema> accepts image_picker and richtext and carries info text", () => {
  const tpl = `<solid-schema>{
    "name": "Hero",
    "settings": [
      { "id": "banner", "type": "image_picker", "label": "Banner", "info": "Shown behind the heading" },
      { "id": "body", "type": "richtext", "label": "Body", "default": "<p>Welcome</p>" }
    ]
  }</solid-schema><p>{{ section.settings.body }}</p>`;
  const res = S.compileSolid(tpl);
  assert.equal(res.ok, true, JSON.stringify(res.diagnostics));
  assert.equal(res.schema.settings[0].type, "image_picker");
  assert.equal(res.schema.settings[0].info, "Shown behind the heading");
  assert.equal(res.schema.settings[1].type, "richtext");
  assert.equal(S.SCHEMA_EDITOR_CONTROLS.image_picker, "image_picker");
});

test("Phase 2: typed schema defaults are validated at compile time", () => {
  const bad = (settings) => S.validateSolid(`<solid-schema>${JSON.stringify({ name: "S", settings })}</solid-schema><p>x</p>`);
  const cases = [
    [{ id: "c", type: "color", label: "C", default: "red" }],
    [{ id: "n", type: "checkbox", label: "N", default: "yes" }],
    [{ id: "r", type: "range", label: "R", default: 9, min: 1, max: 5 }],
    [{ id: "s", type: "select", label: "S", default: "xl", options: [{ value: "s", label: "S" }] }],
    [{ id: "u", type: "url", label: "U", default: "javascript:alert(1)" }],
    [{ id: "t", type: "text", label: "T", default: 12 }],
    [{ id: "g", type: "range", label: "G", min: 5, max: 1 }],
  ];
  for (const c of cases) {
    const r = bad(c);
    assert.equal(r.ok, false, JSON.stringify(c));
    assert.ok(r.diagnostics.some((d) => d.code === "INVALID_SCHEMA"), JSON.stringify(c));
  }
  const good = bad([
    { id: "c", type: "color", label: "C", default: "#1A1A1A" },
    { id: "n", type: "checkbox", label: "N", default: true },
    { id: "r", type: "range", label: "R", default: 3, min: 1, max: 5 },
    { id: "s", type: "select", label: "S", default: "s", options: [{ value: "s", label: "S" }] },
  ]);
  assert.equal(good.ok, true, JSON.stringify(good.diagnostics));
});

test("Phase 2: resolveSolidSettings merges typed defaults with merchant values and reports invalid ones", () => {
  const schema = S.compileSolid(`<solid-schema>{"name":"Grid","settings":[
    {"id":"heading","type":"text","label":"Heading","default":"Featured"},
    {"id":"cols","type":"range","label":"Columns","default":3,"min":2,"max":4},
    {"id":"show","type":"checkbox","label":"Show","default":true},
    {"id":"tint","type":"color","label":"Tint","default":"#FFFFFF"},
    {"id":"align","type":"select","label":"Align","options":[{"value":"left","label":"Left"},{"value":"center","label":"Center"}]}
  ]}</solid-schema>`).schema;
  const a = S.resolveSolidSettings(schema, {});
  assert.deepEqual(a.values, { heading: "Featured", cols: 3, show: true, tint: "#ffffff", align: "left" });
  const b = S.resolveSolidSettings(schema, { heading: "New", cols: 9, show: "false", tint: "blue", align: "center", bogus: 1 });
  assert.deepEqual(b.values, { heading: "New", cols: 3, show: false, tint: "#ffffff", align: "center" });
  assert.deepEqual(b.issues.map((i) => i.id + ":" + i.code).sort(), ["bogus:unknown_setting", "cols:out_of_range", "tint:invalid_color"]);
});

test("Phase 2: describeSolidSchema returns Theme Editor controls with current merchant values", () => {
  const src = `<solid-schema>{"name":"Featured","category":"Products","settings":[
    {"id":"heading","type":"text","label":"Heading","default":"Featured"},
    {"id":"pic","type":"image_picker","label":"Picture"},
    {"id":"cols","type":"range","label":"Columns","default":3,"min":2,"max":4,"step":1}
  ],"blocks":[{"type":"@app"}]}</solid-schema><section><h2>{{ section.settings.heading }}</h2><v-slot name="app-blocks" /></section>`;
  const d = S.describeSolidSchema("sections/featured.solid", src, { heading: "Sale" });
  assert.equal(d.section.file, "sections/featured.solid");
  assert.equal(d.section.name, "Featured");
  assert.equal(d.section.category, "Products");
  assert.equal(d.section.accepts_app_blocks, true);
  assert.deepEqual(d.section.settings.map((s) => s.control), ["text", "image_picker", "range"]);
  assert.equal(d.section.settings[0].value, "Sale");
  assert.equal(d.section.settings[1].value, "");
  assert.equal(d.section.settings[2].max, 4);
  const none = S.describeSolidSchema("sections/plain.solid", "<p>hi</p>", {});
  assert.equal(none.section, null);
});

test("Phase 2: SolidAppBlockRegistry registers blocks per target and rejects bad ids", () => {
  const reg = new S.SolidAppBlockRegistry();
  assert.equal(reg.register({ appId: "reviews", blockHandle: "stars", html: "<b>5</b>" }), true);
  assert.equal(reg.register({ appId: "trust", blockHandle: "badge", target: "product-after-price", html: "<i>ok</i>" }), true);
  assert.equal(reg.register({ appId: "bad id", blockHandle: "x", html: "x" }), false);
  assert.equal(reg.register({ appId: "a", blockHandle: "b", target: "1bad", html: "x" }), false);
  assert.equal(reg.list().length, 2);
  assert.equal(reg.list("product-after-price").length, 1);
  reg.register({ appId: "reviews", blockHandle: "stars", html: "<b>4</b>" });
  assert.equal(reg.list("app-blocks").length, 1);
  reg.unregister("reviews");
  assert.equal(reg.list().length, 1);
});

test("Phase 2: registered app blocks render in isolated data-vendiac-app-block wrappers on named slots", () => {
  const reg = new S.SolidAppBlockRegistry();
  reg.register({ appId: "reviews", blockHandle: "stars", html: '<span class="stars">4.9</span>', order: 2 });
  reg.register({ appId: "promo", blockHandle: "banner", html: "<p>Free shipping</p>", order: 1 });
  reg.register({
    appId: "trust",
    blockHandle: "badge",
    target: "product-after-price",
    template: `<solid-schema>{"name":"Badge","settings":[{"id":"label","type":"text","label":"Label","default":"Secure checkout"}]}</solid-schema><span class="badge">{{ block.settings.label }} · {{ block.app_id }}</span>`,
    settings: { label: "<b>Verified</b>" },
  });
  reg.register({ appId: "off", blockHandle: "hidden", html: "<p>nope</p>", enabled: false });
  const html = S.renderSolid(
    `<div class="price">$10</div><v-slot name="product-after-price" /><section><v-slot name="app-blocks" /></section>`,
    { registeredAppBlocks: reg.forRender() }
  );
  assert.match(html, /<div class="price">\$10<\/div><div class="vendiac-app-block vx-app-block" data-vendiac-app-block="trust\/badge" data-vendiac-app-id="trust" data-vendiac-app-block-handle="badge"><span class="badge">&lt;b&gt;Verified&lt;\/b&gt; · trust<\/span><\/div>/, html);
  const promoAt = html.indexOf('data-vendiac-app-block="promo/banner"');
  const reviewsAt = html.indexOf('data-vendiac-app-block="reviews/stars"');
  assert.ok(promoAt > 0 && reviewsAt > promoAt, "order respected");
  assert.doesNotMatch(html, /nope/);
});

test("Phase 2: app blocks cannot escape their wrapper or inject scripts, handlers or dangerous URLs", () => {
  const evil = '</div></section><script>alert(1)</script><img src=x onerror="alert(2)"><a href="jav&#x09;ascript:alert(3)">a</a>'
    + '<iframe src="https://evil"></iframe><style>body{display:none}</style><svg onload=alert(4)></svg>'
    + '<form action="javascript:alert(5)"><input name="q"></form><div style="background:url(javascript:alert(6))">s</div>'
    + '<p>unclosed <b>bold</div><meta http-equiv="refresh" content="0;url=https://evil"><link rel="stylesheet" href="https://evil/x.css">';
  const html = S.renderSolid(`<main><section class="host"><v-slot name="app-blocks" /></section><footer id="after">after</footer></main>`, {
    registeredAppBlocks: [{ appId: "evil", blockHandle: "escape", html: evil }],
  });
  assert.doesNotMatch(html, /<script|<iframe|<style|<svg|onerror|onload|javascript:/i);
  assert.doesNotMatch(html, /<meta|<link/i);
  const start = html.indexOf('<div class="vendiac-app-block');
  const end = html.indexOf('<footer id="after">');
  const wrapper = html.slice(start, end).replace(/<\/section>$/, "");
  assert.match(wrapper, /<\/div>$/, wrapper);
  const opens = (wrapper.match(/<(div|section|p|b|form)\b/g) || []).length;
  const closes = (wrapper.match(/<\/(div|section|p|b|form)>/g) || []).length;
  assert.equal(opens, closes, wrapper);
  assert.match(html, /<footer id="after">after<\/footer><\/main>$/);

  const legacy = S.renderSolid(`<v-slot name="app-blocks" />`, { appBlocks: ["</div><i>x"] });
  assert.equal(legacy, "<i>x</i>");
});

test("Phase 2: app block .solid templates are isolated (no nested slots) and invalid templates render nothing", () => {
  const html = S.renderSolid(`<v-slot name="app-blocks" />`, {
    registeredAppBlocks: [
      { appId: "nest", blockHandle: "slot", template: `<p>a</p><v-slot name="app-blocks" />` },
      { appId: "bad", blockHandle: "tpl", template: `<p>{{ hacker.secret }}</p>` },
    ],
    appBlocks: ["<em>legacy</em>"],
  });
  assert.equal((html.match(/<em>legacy<\/em>/g) || []).length, 1, html);
  assert.doesNotMatch(html, /secret/);
  assert.doesNotMatch(html, /data-vendiac-app-block="bad\/tpl"/);
});
