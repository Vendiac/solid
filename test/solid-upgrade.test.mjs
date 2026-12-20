import test from "node:test";
import assert from "node:assert/strict";
import * as S from "../dist/index.js";

const render = (tpl, ctx = {}) => S.renderSolid(tpl, ctx);
const ctx = {
  product: {
    title: "linen shirt",
    price: 7500,
    compare_at_price: 10000,
    tags: ["linen", "summer", "sale"],
    image: "/img/linen.jpg",
    meta: { a: { b: [10, 20, 30] } },
    variants: [
      { title: "S", price: 10, available: true, color: "red" },
      { title: "M", price: 30, available: false, color: "blue" },
      { title: "L", price: 20, available: true, color: "red" },
    ],
  },
  collection: { products: Array.from({ length: 25 }, (_, i) => ({ title: "P" + (i + 1), price: i + 1 })) },
};

test("Solid 1.0 stays version 1.0 and exposes the upgraded primitive inventory", () => {
  assert.equal(S.SOLID_LANGUAGE_VERSION, "1.0");
  assert.equal(S.ALLOWED_SCHEMA_TYPES.length, 24);
  assert.ok(S.ALLOWED_FILTERS.length >= 65, "filters: " + S.ALLOWED_FILTERS.length);
  assert.equal(new Set(S.ALLOWED_FILTERS).size, S.ALLOWED_FILTERS.length);
  for (const d of ["v-let", "v-switch", "v-case", "v-default", "v-paginate", "v-form", "v-cache"]) assert.ok(S.SOLID_DIRECTIVES.includes(d), d);
  for (const o of ["+", "-", "*", "/", "%", "?:", "??", "in", "[]"]) assert.ok(S.SOLID_OPERATORS.includes(o), o);
  for (const c of ["customer", "metafields", "metaobjects", "localization", "markets", "recommendations", "routes", "paginate", "form", "request", "theme", "blogs", "articles", "section", "block"]) {
    assert.ok(S.COMMERCE_OBJECTS.includes(c), c);
  }
});

test("arithmetic operators with precedence and parentheses", () => {
  assert.equal(render("{{ 1 + 2 * 3 }}"), "7");
  assert.equal(render("{{ (1 + 2) * 3 }}"), "9");
  assert.equal(render("{{ 10 - 4 - 3 }}"), "3");
  assert.equal(render("{{ 7 / 2 }}"), "3.5");
  assert.equal(render("{{ 7 % 3 }}"), "1");
  assert.equal(render("{{ 8 / 0 }}|{{ 8 % 0 }}"), "0|0");
  assert.equal(render("{{ -3 * 2 }}|{{ -(3 - 5) }}"), "-6|2");
  assert.equal(render("{{ product.price / 100 }}", ctx), "75");
  assert.equal(render("{{ '3' * '4' }}"), "12");
});

test("+ concatenates when either operand is a string", () => {
  assert.equal(render("{{ 'a' + 'b' }}"), "ab");
  assert.equal(render("{{ 'n=' + 5 }}"), "n=5");
  assert.equal(render("{{ 5 + ' items' }}"), "5 items");
  assert.equal(render("{{ product.title + '!' }}", ctx), "linen shirt!");
  assert.equal(render("{{ 1 + 2 + 'x' }}"), "3x");
});

test("ternary, nullish coalescing and membership operators", () => {
  assert.equal(render("{{ 5 > 3 ? 'yes' : 'no' }}|{{ 1 > 3 ? 'yes' : 'no' }}"), "yes|no");
  assert.equal(render("{{ true ? false ? 1 : 2 : 3 }}"), "2");
  assert.equal(render("{{ null ?? 'd' }}|{{ 0 ?? 5 }}|{{ '' ?? 'e' }}"), "d|0|");
  assert.equal(render("{{ product.missing ?? product.title }}", ctx), "linen shirt");
  assert.equal(render("{{ 'summer' in product.tags }}|{{ 'winter' in product.tags }}", ctx), "true|false");
  assert.equal(render("{{ 'shirt' in product.title }}", ctx), "true");
  assert.equal(render("{{ 'price' in product }}|{{ 'nope' in product }}", ctx), "true|false");
  assert.equal(render("<p v-if=\"'sale' in product.tags\">on sale</p>", ctx), "<p>on sale</p>");
});

test("existing logical/comparison operators keep working alongside new ones", () => {
  assert.equal(render("{{ 1 + 1 == 2 }}|{{ 3 * 2 > 5 && !(1 == 2) }}|{{ 1 == 2 || 2 <= 2 }}"), "true|true|true");
  assert.equal(render("{{ 2 + 3 > 4 ? 'a' : 'b' }}"), "a");
});

test("bracket indexing and dynamic property lookup", () => {
  assert.equal(render("{{ product.tags[0] }}|{{ product.tags[2] }}", ctx), "linen|sale");
  assert.equal(render("{{ product.meta.a.b[1] }}", ctx), "20");
  assert.equal(render("{{ product.meta['a'].b[0] }}", ctx), "10");
  assert.equal(render("<i v-let=\"k = 'a'\">{{ product.meta[k].b[2] }}</i>", ctx), "<i>30</i>");
  assert.equal(render("<i v-let=\"i = 2\">{{ product.variants[i].title }}</i>", ctx), "<i>L</i>");
  assert.equal(render("{{ product.tags[-1] }}", ctx), "sale");
  assert.equal(render("{{ ('abcd')[1] }}"), "b");
  assert.equal(render("<b v-for=\"v in product.variants\">{{ product.variants[v.index].price }}</b>", ctx), "<b>10</b><b>30</b><b>20</b>");
});

test("prototype pollution keys are blocked at compile time and at runtime", () => {
  for (const t of ["{{ product.__proto__ }}", "{{ product.constructor }}", "{{ product['prototype'] }}", "{{ product.meta.__proto__.x }}"]) {
    const r = S.compileSolid(t);
    assert.equal(r.ok, false, t);
    assert.ok(r.diagnostics.some((d) => d.code === "FORBIDDEN_PATH"), t);
  }
  const dyn = "<i v-let=\"k = '__proto__'; c = 'constructor'\">{{ product[k] }}|{{ product[c] }}|{{ product.meta[k] }}</i>";
  assert.equal(render(dyn, ctx), "<i>||</i>");
  assert.equal(render("<i v-let=\"k = '__proto__'\">{{ k in product }}</i>", ctx), "<i>false</i>");
  assert.equal({}.polluted, undefined);
});

test("XSS: expressions, concatenation and filters stay escaped; safe-HTML filters escape their inputs", () => {
  const evil = { product: { title: '<script>alert(1)<\/script>', image: '/a.jpg" onerror="alert(1)' } };
  assert.equal(render("{{ product.title + 'x' }}", evil), "&lt;script&gt;alert(1)&lt;/script&gt;x");
  assert.equal(render("{{ true ? product.title : '' }}", evil), "&lt;script&gt;alert(1)&lt;/script&gt;");
  assert.equal(render("{{ product.title | append: product.title }}", evil).includes("<script"), false);
  const img = render("{{ product.image | image_tag }}", evil);
  assert.equal(img.includes('onerror="alert(1)"'), false, img);
  assert.ok(img.startsWith("<img "), img);
  const alt = render("{{ product.image | image_tag: alt: product.title }}", evil);
  assert.equal(alt.includes("<script"), false, alt);
  assert.equal(render("{{ 'javascript:alert(1)' | script_tag }}").includes("javascript"), false);
  assert.equal(render("{{ 'javascript:alert(1)' | stylesheet_tag }}").includes("javascript"), false);
});

test("v-let declares scoped locals (multiple ; bindings) that never leak", () => {
  assert.equal(render('<p v-let="a = 2; b = a * 3">{{ a }}-{{ b }}</p>', ctx), "<p>2-6</p>");
  assert.equal(render('<p v-let="total = product.price * 2">{{ total | money }}</p>', ctx), "<p>$150.00</p>");
  assert.equal(render('<div v-let="x = 1"><span v-let="x = 2">{{ x }}</span>{{ x }}</div>'), "<div><span>2</span>1</div>");
  const leak = S.compileSolid('<p v-let="secret = 1">{{ secret }}</p>{{ secret }}');
  assert.equal(leak.ok, false);
  assert.ok(leak.diagnostics.some((d) => d.code === "UNKNOWN_ROOT"));
  assert.equal(render('<p v-let="a = 1" :data-a="a">x</p>'), '<p data-a="1">x</p>');
  assert.equal(render('<ul><li v-for="t in product.tags" v-let="up = t">{{ up }}</li></ul>', ctx), "<ul><li>linen</li><li>summer</li><li>sale</li></ul>");
  assert.equal(render('<p v-if="false" v-let="a = 1">{{ a }}</p><p v-else v-let="b = 2">{{ b }}</p>'), "<p>2</p>");
  assert.equal(S.compileSolid('<p v-let="__proto__ = 1">x</p>').ok, false);
});

test("v-switch / v-case (comma separated) / v-default", () => {
  const tpl = `<div v-switch="product.title"><i v-case="'x', 'linen shirt'">L</i><i v-case="'q'">Q</i><b v-default>D</b></div>`;
  assert.equal(render(tpl, ctx), "<div><i>L</i></div>");
  assert.equal(render(`<div v-switch="'zz'"><i v-case="'x'">L</i><b v-default>D</b></div>`), "<div><b>D</b></div>");
  assert.equal(render(`<div v-switch="'zz'"><i v-case="'x'">L</i></div>`), "<div></div>");
  assert.equal(render(`<div v-switch="2"><i v-case="1 + 1">two</i></div>`), "<div><i>two</i></div>");
  assert.equal(render(`<v-fragment v-switch="'a'"><i v-case="'a'">A</i></v-fragment>`), "<i>A</i>");
});

test("v-paginate injects a scoped paginate object driven by request.page", () => {
  const tpl = `<ul v-paginate="collection.products by 10"><li v-for="p in paginate.items">{{ p.title }}</li><li>{{ paginate.current_page }}/{{ paginate.pages }}/{{ paginate.total_items }}|{{ paginate.has_previous }}|{{ paginate.has_next }}|{{ paginate.previous_url }}|{{ paginate.next_url }}|{{ paginate.parts | size }}</li></ul>`;
  assert.equal(
    render(tpl, { ...ctx, request: { page: 2, path: "/collections/all" } }),
    "<ul><li>P11</li><li>P12</li><li>P13</li><li>P14</li><li>P15</li><li>P16</li><li>P17</li><li>P18</li><li>P19</li><li>P20</li><li>2/3/25|true|true|/collections/all?page=1|/collections/all?page=3|3</li></ul>"
  );
  const p1 = render(tpl, ctx);
  assert.ok(p1.startsWith("<ul><li>P1</li>") && p1.includes("<li>P10</li>") && !p1.includes("<li>P11</li>"), p1);
  assert.ok(p1.includes("1/3/25|false|true||?page=2|3"), p1);
  const last = render(tpl, { ...ctx, request: { page: 3, path: "/c" } });
  assert.ok(last.includes("<li>P25</li>") && last.includes("3/3/25|true|false|/c?page=2||3"), last);
  const clamp = render(tpl, { ...ctx, request: { page: 99 } });
  assert.ok(clamp.includes("3/3/25"), clamp);
});

test("v-form renders form attributes, hidden tokens and a scoped form object", () => {
  const html = render(`<form v-form="product" class="f"><button>Add</button><span>{{ form.id }}|{{ form.posted_successfully }}</span></form>`);
  assert.equal(html, '<form class="f" method="post" action="/cart/add" id="product_form" accept-charset="UTF-8"><input type="hidden" name="form_type" value="product"><input type="hidden" name="utf8" value="&#x2713;"><button>Add</button><span>product_form|false</span></form>');
  assert.ok(render(`<div v-form="newsletter">x</div>`).startsWith('<form method="post" action="/contact"'));
  assert.ok(render(`<form v-form="customer_login"></form>`).includes('action="/account/login"'));
  assert.ok(render(`<form v-form="contact"></form>`, { csrfToken: 'tok"1' }).includes('name="csrf_token" value="tok&quot;1"'));
  const search = render(`<form v-form="search"></form>`);
  assert.ok(search.includes('method="get"') && !search.includes("form_type"), search);
  const posted = render(`<form v-form="contact"><b>{{ form.posted_successfully }}</b></form>`, { request: { form: { form_type: "contact", posted_successfully: true } } });
  assert.ok(posted.includes("<b>true</b>"), posted);
  const errs = render(`<form v-form="contact"><b>{{ form.errors | size }}</b></form>`, { request: { form: { form_type: "contact", errors: { email: "bad" } } } });
  assert.ok(errs.includes("<b>1</b>"), errs);
});

test("v-cache caches rendered fragments in a Map passed via render options", () => {
  const cache = new Map();
  const tpl = `<div v-cache="'hdr'">{{ product.title }}</div>`;
  assert.equal(render(tpl, { ...ctx, cache }), "<div>linen shirt</div>");
  assert.equal(cache.size, 1);
  assert.equal(render(tpl, { product: { title: "changed" }, cache }), "<div>linen shirt</div>");
  assert.equal(render(tpl, { product: { title: "changed" } }), "<div>changed</div>");
  const c2 = new Map();
  const ttl = `<p v-cache="'k'" v-cache-ttl="10">{{ product.title }}</p>`;
  assert.equal(render(ttl, { ...ctx, cache: c2, now: 1000 }), "<p>linen shirt</p>");
  assert.equal(render(ttl, { product: { title: "new" }, cache: c2, now: 5000 }), "<p>linen shirt</p>");
  assert.equal(render(ttl, { product: { title: "new" }, cache: c2, now: 12000 }), "<p>new</p>");
});

const F = (expr, c = ctx) => render("{{ " + expr + " }}", c);

test("math filters", () => {
  assert.equal(F("10 | plus: 5"), "15");
  assert.equal(F("10 | minus: 5"), "5");
  assert.equal(F("10 | times: 5"), "50");
  assert.equal(F("10 | divided_by: 4"), "2.5");
  assert.equal(F("10 | modulo: 3"), "1");
  assert.equal(F("2.4 | round"), "2");
  assert.equal(F("2.456 | round: 2"), "2.46");
  assert.equal(F("2.1 | ceil"), "3");
  assert.equal(F("2.9 | floor"), "2");
  assert.equal(F("-3 | abs"), "3");
  assert.equal(F("3 | at_least: 5"), "5");
  assert.equal(F("9 | at_most: 5"), "5");
  assert.equal(F("1 | percent_of: 4"), "25");
  assert.equal(F("product.price | discount_percent: product.compare_at_price"), "25");
  assert.equal(F("10 | plus: 5 | times: 2"), "30");
  assert.equal(F("10 | plus(5)"), "15");
});

test("string filters", () => {
  assert.equal(F("product.title | capitalize"), "Linen shirt");
  assert.equal(F("product.title | titlecase"), "Linen Shirt");
  assert.equal(F("'  a  ' | strip"), "a");
  assert.equal(F("'  a  ' | lstrip"), "a  ");
  assert.equal(F("'  a  ' | rstrip"), "  a");
  assert.equal(F("'a' | append: 'b' | prepend: 'c'"), "cab");
  assert.equal(F("'aaa' | replace: 'a', 'b'") + "|" + F("'aaa' | replace_first: 'a', 'b'"), "bbb|baa");
  assert.equal(F("'abcabc' | remove: 'b'") + "|" + F("'abcabc' | remove_first: 'b'"), "acac|acabc");
  assert.equal(F("'a,b,c' | split: ',' | join: '-'"), "a-b-c");
  assert.equal(F("'abcdef' | slice: 1, 3") + "|" + F("'abcdef' | slice: -2"), "bcd|ef");
  assert.equal(F("'abcdefghij' | truncate: 6"), "abc...");
  assert.equal(F("'one two three four' | truncatewords: 2"), "one two...");
  assert.equal(F("product.title | upper | lower"), "linen shirt");
  assert.equal(F("'Hello World!' | handleize"), "hello-world");
  assert.equal(F("1 | pluralize: 'item', 'items'") + "|" + F("2 | pluralize: 'item', 'items'"), "item|items");
  assert.equal(F("'a%20b%26c' | url_decode"), "a b&amp;c");
  assert.equal(F("'a b' | url_encode"), "a%20b");
  assert.equal(render("{{ product.html | strip_html }}", { product: { html: "<p>Hi <b>there</b></p>" } }), "Hi there");
  assert.equal(render("{{ product.html | escape }}", { product: { html: "<b>" } }), "&lt;b&gt;");
});

test("newline_to_br outputs safe <br> while escaping content", () => {
  const html = render("{{ product.desc | newline_to_br }}", { product: { desc: "a\n<b>" } });
  assert.equal(html, "a<br />\n&lt;b&gt;");
});

test("array / collection filters", () => {
  const v = "product.variants";
  assert.equal(F(v + " | size") + F(v + " | length"), "33");
  assert.equal(F(v + " | first | json").includes("S"), true);
  assert.equal(F(v + " | map: 'title' | join: ','"), "S,M,L");
  assert.equal(F(v + " | map: 'title' | last"), "L");
  assert.equal(F(v + " | map: 'title' | reverse | join: ','"), "L,M,S");
  assert.equal(F(v + " | sort_by: 'price' | map: 'title' | join: ','"), "S,L,M");
  assert.equal(F(v + " | sort_by: 'price', 'desc' | map: 'title' | join: ','"), "M,L,S");
  assert.equal(F(v + " | where: 'available' | map: 'title' | join: ','"), "S,L");
  assert.equal(F(v + " | where: 'color', 'red' | size"), "2");
  assert.equal(F(v + " | reject: 'available' | map: 'title' | join: ','"), "M");
  assert.equal(F(v + " | map: 'color' | uniq | join: ','"), "red,blue");
  assert.equal(F(v + " | sum: 'price'"), "60");
  assert.equal(F(v + " | group_by: 'color' | map: 'name' | join: ','"), "red,blue");
  assert.equal(F(v + " | limit: 2 | size"), "2");
  assert.equal(F(v + " | offset: 2 | map: 'title' | join: ','"), "L");
  assert.equal(F(v + " | map: 'title' | concat: product.tags | size"), "6");
  assert.equal(render("{{ product.list | compact | size }}", { product: { list: [1, null, 2, null] } }), "2");
  assert.equal(render("{{ product.nums | sort | join: ',' }}", { product: { nums: ["b", "a"] } }), "a,b");
});

test("commerce, i18n and media filters", () => {
  assert.equal(F("product.price | money"), "$75.00");
  assert.equal(F("product.price | money_with_currency"), "$75.00 USD");
  assert.equal(F("product.price | money_without_trailing_zeros"), "$75");
  assert.equal(F("1234 | money_without_trailing_zeros"), "$12.34");
  assert.equal(F("1.5 | weight_with_unit: 'kg'"), "1.5 kg");
  assert.equal(F("product.price | default: 5"), "7500");
  assert.equal(render("{{ product.x | default: 'n/a' }}", ctx), "n/a");
  assert.equal(render("{{ product.tags | json }}", ctx), "[&quot;linen&quot;,&quot;summer&quot;,&quot;sale&quot;]");
  const ago = render("{{ product.when | time_ago }}", { product: { when: "2026-12-19T20:00:00Z" }, now: Date.parse("2026-12-19T23:00:00Z") });
  assert.equal(ago, "3 hours ago");
  assert.equal(F("'base.css' | asset_url"), "/assets/base.css");
  assert.equal(render("{{ 'base.css' | asset_url | stylesheet_tag }}"), '<link rel="stylesheet" href="/assets/base.css">');
  assert.equal(render("{{ 'app.js' | asset_url | script_tag }}"), '<script src="/assets/app.js" defer><\/script>');
  assert.equal(F("product.image | image_url: width: 800, format: 'webp'"), "/img/linen.jpg?width=800&amp;format=webp");
  assert.equal(F("product.image | image_url: width: 300"), "/img/linen.jpg?width=300");
  const tag = F("product.image | image_tag: width: 800, alt: 'Linen shirt'");
  assert.ok(tag.startsWith('<img src="/img/linen.jpg?width=800" srcset="'), tag);
  assert.ok(tag.includes('/img/linen.jpg?width=360 360w'), tag);
  assert.ok(tag.includes(' 720w') && tag.includes(' 800w'), tag);
  assert.ok(tag.includes('sizes="100vw"') && tag.includes('width="800"') && tag.includes('loading="lazy"') && tag.includes('decoding="async"') && tag.includes('alt="Linen shirt"'), tag);
});

test("t filter translates, interpolates and pluralizes", () => {
  const locales = {
    en: { products: { add: "Add to cart", hello: "Hi {{ name }}" }, cart: { count: { one: "{{ count }} item", other: "{{ count }} items" } } },
    fr: { products: { add: "Ajouter au panier" } },
  };
  assert.equal(render("{{ 'products.add' | t }}", { locales }), "Add to cart");
  assert.equal(render("{{ 'products.add' | t }}", { locales, locale: "fr" }), "Ajouter au panier");
  assert.equal(render("{{ 'products.add' | t }}", { locales, request: { locale: "fr" } }), "Ajouter au panier");
  assert.equal(render("{{ 'cart.count' | t: count: 1 }}|{{ 'cart.count' | t: count: 3 }}", { locales }), "1 item|3 items");
  assert.equal(render("<i v-let=\"n = 'TK'\">{{ 'products.hello' | t: name: n }}</i>", { locales }), "<i>Hi TK</i>");
  assert.equal(render("{{ 'products.hello' | t: name: product.title }}", { locales, product: { title: "<x>" } }), "Hi &lt;x&gt;");
  assert.equal(render("{{ 'missing.key' | t }}", { locales }), "translation missing: missing.key");
});

test("<solid-schema> supports 24 setting types, nested blocks, presets, max_blocks and enabled_on", () => {
  const src = `<solid-schema>{"name":"X","max_blocks":4,"settings":[{"type":"header","content":"Colors"},{"id":"f","type":"font_picker","label":"Font"},{"id":"v","type":"video_url","label":"V"},{"id":"vd","type":"video","label":"Vd"},{"id":"h","type":"html","label":"H"},{"type":"paragraph","content":"Help"},{"id":"b","type":"blog","label":"B"},{"id":"ar","type":"article","label":"A"},{"id":"pg","type":"page","label":"P"},{"id":"ll","type":"link_list","label":"L"},{"id":"cs","type":"color_scheme","label":"C"}],"blocks":[{"type":"row","name":"Row","limit":3,"settings":[{"id":"a","type":"text","label":"A"}],"blocks":[{"type":"cell","name":"Cell","settings":[{"id":"c","type":"color","label":"C"}]}]}],"presets":[{"name":"X"}],"enabled_on":{"templates":["index"]}}</solid-schema><p>x</p>`;
  const r = S.compileSolid(src);
  assert.equal(r.ok, true, JSON.stringify(r.diagnostics));
  assert.equal(r.schema.blocks[0].blocks[0].type, "cell");
  assert.equal(r.schema.blocks[0].settings[0].id, "a");
  assert.equal(r.schema.max_blocks, 4);
  assert.deepEqual(r.schema.enabled_on, { templates: ["index"] });
  const bad = S.compileSolid(`<solid-schema>{"name":"X","settings":[{"id":"a","type":"nope","label":"A"}]}</solid-schema>`);
  assert.equal(bad.ok, false);
  const both = S.compileSolid(`<solid-schema>{"name":"X","enabled_on":{"templates":["a"]},"disabled_on":{"templates":["b"]}}</solid-schema>`);
  assert.equal(both.ok, false);
});

test("commerce context objects are readable with safe defaults", () => {
  const html = render("{{ routes.cart_url }}|{{ shop.name }}|{{ localization.language.iso_code }}|{{ search.results_count }}|{{ recommendations.products | size }}|{{ cart.item_count }}|{{ theme.version }}|{{ section.id }}", { store: { name: "Atelier" }, section: { id: "hero" } });
  assert.equal(html, "/cart|Atelier|en|0|0|0|1.0|hero");
  const full = render("{{ customer.first_name }}|{{ metafields.custom.a }}|{{ metaobjects.faq.q }}|{{ markets | size }}|{{ blogs.news.title }}|{{ block.type }}", {
    customer: { first_name: "TK" }, metafields: { custom: { a: "mf" } }, metaobjects: { faq: { q: "Q" } }, markets: [1, 2], blogs: { news: { title: "News" } }, block: { type: "slide" },
  });
  assert.equal(full, "TK|mf|Q|2|News|slide");
});

const themeFiles = () => ({
  "layout/theme.solid": `<html><body><v-slot name="content" /></body></html>`,
  "templates/home.json": JSON.stringify({
    sections: {
      hero: { type: "hero", settings: { heading: "Hi" }, blocks: { b2: { type: "slide", settings: { t: "Two" } }, b1: { type: "slide", settings: { t: "One" } }, b3: { type: "slide", disabled: true } }, block_order: ["b1", "b2", "b3"] },
      grid: { type: "grid" },
      off: { type: "grid", disabled: true },
    },
    order: ["grid", "hero", "off"],
  }),
  "sections/hero.solid": `<solid-schema>{"name":"Hero","settings":[{"id":"heading","type":"text","label":"H"}],"blocks":[{"type":"slide","name":"Slide","settings":[{"id":"t","type":"text","label":"T","default":"d"}]}]}</solid-schema><h1>{{ section.settings.heading }}</h1><ul><li v-for="block in section.blocks" :data-id="block.id">{{ block.settings.t }}|{{ block.type }}</li></ul>`,
  "sections/grid.solid": `<p>grid</p>`,
  "locales/en.default.json": JSON.stringify({ hello: "Hello", bye: "Bye" }),
  "locales/fr.json": JSON.stringify({ hello: "Bonjour" }),
});

test("JSON templates render sections in 'order' with repeatable blocks in 'block_order'", () => {
  const files = themeFiles();
  assert.equal(S.checkTheme(files).ok, true, JSON.stringify(S.checkTheme(files)));
  const r = S.renderTheme(files, { route: "/" });
  assert.deepEqual(r.errors, []);
  assert.equal(r.html, '<html><body><div id="vendiac-section-grid" class="vendiac-section"><p>grid</p></div>\n<div id="vendiac-section-hero" class="vendiac-section"><h1>Hi</h1><ul><li data-id="b1">One|slide</li><li data-id="b2">Two|slide</li></ul></div></body></html>');
  const t = JSON.parse(files["templates/home.json"]);
  t.order = ["hero", "grid"];
  files["templates/home.json"] = JSON.stringify(t);
  const r2 = S.renderTheme(files, { route: "/" });
  assert.ok(r2.html.indexOf("vendiac-section-hero") < r2.html.indexOf("vendiac-section-grid"));
});

test("theme check validates JSON templates and locales feed the t filter", () => {
  const files = themeFiles();
  files["templates/home.json"] = JSON.stringify({ sections: { a: { type: "missing" } }, order: ["a", "ghost"] });
  const c = S.checkTheme(files);
  assert.equal(c.ok, false);
  assert.ok(c.errors.some((e) => e.includes("missing sections/missing.solid")), JSON.stringify(c.errors));
  assert.ok(c.errors.some((e) => e.includes("ghost")));
  const ok = themeFiles();
  ok["sections/grid.solid"] = `<p>{{ 'hello' | t }}</p>`;
  assert.equal(S.renderTheme(ok, { route: "/" }).html.includes("<p>Hello</p>"), true);
  assert.equal(S.renderTheme(ok, { route: "/", locale: "fr" }).html.includes("<p>Bonjour</p>"), true);
  assert.equal(S.validThemePath("templates/home.json"), true);
});

test("nested blocks resolve recursively", () => {
  const out = S.resolveThemeBlocks(
    { r1: { type: "row", blocks: { c2: { type: "cell", settings: { c: "2" } }, c1: { type: "cell", settings: { c: "1" } } }, block_order: ["c1", "c2"] } },
    ["r1"],
    [{ type: "row", blocks: [{ type: "cell", settings: [{ id: "c", type: "text", label: "C" }] }] }]
  );
  assert.equal(out[0].blocks.length, 2);
  assert.equal(out[0].blocks[0].settings.c, "1");
  assert.equal(out[0].blocks[1].id, "c2");
});

test("warm SSR of a full page stays within a few ms", () => {
  const page = `<main><h1>{{ product.title | capitalize }}</h1><p v-let="sale = product.price | discount_percent: product.compare_at_price">Save {{ sale }}%</p>
  <ul v-paginate="collection.products by 12"><li v-for="p in paginate.items"><a :href="'/products/' + p.title">{{ p.title }}</a> {{ p.price | money }} {{ p.title in product.tags ? 'tag' : '' }}</li></ul>
  <div v-switch="product.title"><span v-case="'linen shirt'">Linen</span><span v-default>Other</span></div>
  <form v-form="product"><button>{{ 'products.add' | t }}</button></form>{{ product.image | image_tag: width: 720 }}
  <section><article v-for="p in collection.products"><h3>{{ p.title }}</h3><span>{{ p.price | money_with_currency }}</span><em>{{ p.price | plus: 100 | times: 2 }}</em></article></section></main>`;
  const compiled = S.compileSolid(page);
  assert.equal(compiled.ok, true, JSON.stringify(compiled.diagnostics));
  const c = { ...ctx, locales: { en: { products: { add: "Add to cart" } } } };
  for (let i = 0; i < 200; i++) S.renderSolid(compiled.compiled, c);
  const N = 1000;
  const t0 = process.hrtime.bigint();
  for (let i = 0; i < N; i++) S.renderSolid(compiled.compiled, c);
  const ms = Number(process.hrtime.bigint() - t0) / 1e6 / N;
  console.log("warm SSR ms/page:", ms.toFixed(3));
  assert.ok(ms < 4, "render took " + ms + " ms");
});
