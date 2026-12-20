// Generates the Vendiac Solid 1.0 directives/tags reference; every example is compiled and rendered by @vendiac/solid.
import fs from "node:fs";
import * as S from "../dist/index.js";
import { page, esc } from "./docs-shell.mjs";

const CTX = {
  store: { name: "Primosy", currency: "USD" },
  product: { title: "Linen shirt", price: 2500, compare_at_price: 4000, in_stock: true, tags: ["new", "sale"], variants: [{ title: "S" }, { title: "M" }] },
  products: [{ title: "A", price: 300 }, { title: "B", price: 100 }, { title: "C", price: 200 }],
  collection: { title: "Shirts", products: [{ title: "A" }, { title: "B" }, { title: "C" }] },
  cart: { item_count: 2 },
  section: { id: "demo", settings: { heading: "Featured" }, blocks: [
    { id: "b1", type: "heading", settings: { text: "Hello" } },
    { id: "b2", type: "text", settings: { text: "Body copy" } },
  ] },
  request: { path: "/collections/all", page: 2 },
};
const failures = [];
function render(src, ctx = {}, opts = {}) {
  const c = S.compileSolid(src, opts);
  if (!c.ok) { failures.push(src + " => " + c.diagnostics.map((d) => d.code + " " + d.message).join("; ")); return "COMPILE ERROR"; }
  try { return S.renderSolid(c.compiled, { ...CTX, ...ctx }); } catch (e) { failures.push(src + " => " + e.message); return "RENDER ERROR"; }
}
function diagText(src, opts = {}) {
  const r = S.compileSolid(src, opts);
  return r.diagnostics.map((d) => "[" + d.code + "] L" + d.line + ":" + d.column + " " + d.message).join("\n") || "(no diagnostics)";
}
const ex = (src, out, outLabel = "Output") =>
  '<div class="example"><div class="ex-col"><p class="ex-label">Template</p><pre><code>' + esc(src) +
  '</code></pre></div><div class="ex-col"><p class="ex-label">' + outLabel + '</p><pre><code>' + esc(out) + "</code></pre></div></div>";

const D = [];
const add = (name, kind, syntax, desc, src, ctx, opts) => D.push({ name, kind, syntax, desc, src, out: render(src, ctx, opts) });

add("v-if", "attribute", 'v-if="expression"', "Renders the element only when the expression is truthy. The falsy values are <code>false</code>, <code>null</code>, <code>undefined</code>, <code>0</code>, <code>NaN</code>, the empty string and empty arrays; every other value is truthy.",
  '<p v-if="cart.item_count > 0">{{ cart.item_count }} items in cart</p>\n<p v-if="product.in_stock == false">Sold out</p>');
add("v-else-if", "attribute", 'v-else-if="expression"', "Adds a branch to the preceding <code>v-if</code>. It must be the next element; whitespace-only text between branches is allowed. A <code>v-else-if</code> without a preceding <code>v-if</code> is an <code>INVALID_DIRECTIVE</code> error.",
  '<span v-if="product.price > 5000">Premium</span>\n<span v-else-if="product.price > 1000">Standard</span>\n<span v-else>Budget</span>');
add("v-else", "attribute", "v-else", "The final branch of a <code>v-if</code> chain, rendered when no earlier branch matched.",
  '<p v-if="product.in_stock == false">Sold out</p>\n<p v-else>In stock</p>');
add("v-for", "attribute", 'v-for="item in list"  |  v-for="(item, index) in list"', "Repeats the element once per item. The index is zero-based. Only arrays iterate; there is no numeric range syntax. A loop renders at most " + S.MAX_LOOP_ITERATIONS + " items. When <code>v-for</code> and <code>v-if</code> are on the same element, the loop runs first and the condition is checked for each item. The item and index variables exist only inside the element.",
  '<ul>\n  <li v-for="(item, i) in products">{{ i }}: {{ item.title }} ({{ item.price | money }})</li>\n</ul>\n<p v-for="p in products" v-if="p.price > 150">{{ p.title }}</p>');
add("v-let", "attribute", 'v-let="name = expression"  |  v-let="a = expression; b = expression"', "Declares local variables on the element. The bindings are visible inside that element and its descendants, not in following siblings or parents. Bindings are evaluated left to right, so a later binding can use an earlier one. Names must be identifiers and cannot be <code>true</code>, <code>false</code>, <code>null</code>, <code>in</code>, <code>__proto__</code>, <code>prototype</code> or <code>constructor</code>. A local may shadow a root object inside its element.",
  '<div v-let="on_sale = product.compare_at_price > product.price; saved = product.price | discount_percent(product.compare_at_price)">\n  <p>{{ product.title }}</p>\n  <p v-if="on_sale">Save {{ saved }}%</p>\n</div>');
add("v-switch", "attribute", 'v-switch="expression"', "Selects among the element's child elements that carry <code>v-case</code> or <code>v-default</code>. The first matching <code>v-case</code> is rendered; if none match, <code>v-default</code> is rendered. Children without <code>v-case</code> or <code>v-default</code> are always rendered. Matching uses strict equality.",
  '<div v-switch="product.tags | first">\n  <p v-case="\'sale\'">On sale</p>\n  <p v-case="\'new\', \'featured\'">New arrival</p>\n  <p v-default>Regular</p>\n</div>');
add("v-case", "attribute", 'v-case="value"  |  v-case="value1, value2"', "A branch of the enclosing <code>v-switch</code>. Accepts one or more comma-separated values.",
  '<div v-switch="cart.item_count">\n  <p v-case="0">Cart is empty</p>\n  <p v-case="1, 2, 3">A few items</p>\n  <p v-default>Many items</p>\n</div>');
add("v-default", "attribute", "v-default", "The fallback branch of the enclosing <code>v-switch</code>, rendered when no <code>v-case</code> matches.",
  '<div v-switch="product.handle">\n  <p v-case="\'gift-card\'">Gift card</p>\n  <p v-default>Standard product</p>\n</div>');
add("v-paginate", "attribute", 'v-paginate="list by page_size"', "Paginates a list and defines the <code>paginate</code> object inside the element. The current page comes from <code>request.page</code> (or <code>current_page</code>). Page size defaults to 12 and is capped at 250. Page links use <code>request.path</code> with <code>?page=N</code>.",
  '<div v-paginate="products by 1">\n  <p v-for="p in paginate.items">{{ p.title }}</p>\n  <nav>Page {{ paginate.current_page }} of {{ paginate.pages }} <a v-if="paginate.has_next" :href="paginate.next_url">Next</a></nav>\n</div>');

const forms = Object.entries(S.FORM_TYPES).map(([k, v]) => "<code>" + k + "</code> (" + v.method + " " + v.action + ")").join(", ");
add("v-form", "attribute", 'v-form="\'form_type\'"', "Turns the element into a storefront <code>&lt;form&gt;</code> with the correct <code>method</code> and <code>action</code>, and defines the <code>form</code> object (<code>type</code>, <code>id</code>, <code>action</code>, <code>method</code>, <code>posted_successfully</code>, <code>errors</code>) inside it. POST forms get hidden <code>form_type</code> and <code>utf8</code> inputs, plus <code>csrf_token</code> when a token is available. Known form types: " + forms + ". An unknown type is a warning.",
  '<div v-form="\'product\'">\n  <input type="hidden" name="id" :value="product.variants[0].title">\n  <button type="submit">Add to cart</button>\n</div>');
add("v-cache", "attribute", 'v-cache="key"', "Caches the rendered HTML of the element under a key, when the host provides a fragment cache in the render context. The cache key also includes the active locale. Without a cache the element renders normally.",
  '<footer v-cache="\'site-footer\'">{{ store.name }}</footer>');
add("v-cache-ttl", "attribute", 'v-cache-ttl="seconds"', "Time to live, in seconds, for the <code>v-cache</code> entry on the same element. Using it without <code>v-cache</code> is an <code>INVALID_DIRECTIVE</code> error. Without a TTL a cached fragment does not expire by time.",
  '<div v-cache="\'promo-banner\'" v-cache-ttl="300">Free shipping this week</div>');

const cardSrc = '<solid-schema>\n{ "name": "Card", "props": ["item"] }\n</solid-schema>\n<article class="card"><h3>{{ item.title }}</h3><p>{{ item.price | money }}</p></article>';
D.push({ name: "v-import", kind: "tag", syntax: '<v-import name="component" prop="text" :prop="expression" />',
  desc: "Renders a snippet, component or section from the theme. <code>name</code> is the file name without folder or <code>.solid</code> extension (for example <code>product-card</code> for <code>snippets/product-card.solid</code>). Attributes become props in the imported file; declare them in the component's <code>&lt;solid-schema&gt;</code> <code>props</code> list. Imported files receive the commerce objects, but not the parent's <code>v-let</code> or <code>v-for</code> variables. Imports nest at most " + S.MAX_IMPORT_DEPTH + " levels; a missing component is <code>MISSING_COMPONENT</code> and a cycle is <code>IMPORT_CYCLE</code>. <code>v-if</code>, <code>v-else-if</code>, <code>v-else</code> and <code>v-for</code> may be used on <code>&lt;v-import&gt;</code>.",
  src: '<v-import name="card" :item="product" />\n<v-import v-for="item in products" name="card" :item="item" />',
  out: render('<v-import name="card" :item="product" />\n<v-import v-for="item in products" name="card" :item="item" />', { components: { card: cardSrc } }, { components: { card: cardSrc } }) });
D.push({ name: "v-slot", kind: "tag", syntax: '<v-slot name="slot-name" />',
  desc: "An insertion point filled by the host. In <code>layout/theme.solid</code>, <code>&lt;v-slot name=\"content\" /&gt;</code> receives the rendered template. App blocks are routed to slots by their <code>target</code> (default <code>app-blocks</code>). App block HTML is sanitized and confined to a wrapper element. <code>v-if</code> and <code>v-for</code> may be used on <code>&lt;v-slot&gt;</code>.",
  src: '<div class="apps"><v-slot name="app-blocks" /></div>',
  out: render('<div class="apps"><v-slot name="app-blocks" /></div>', { appBlocks: [{ id: "reviews", html: '<div class="reviews" onclick="x()">4.8 stars</div><script>bad()</script>' }] }) });
D.push({ name: "solid-schema", kind: "tag", syntax: "<solid-schema>{ JSON }</solid-schema>",
  desc: "Declares the section, block or component schema as JSON: <code>name</code> (required), <code>settings</code>, <code>blocks</code>, <code>presets</code>, <code>max_blocks</code>, <code>props</code>, <code>enabled_on</code>, <code>disabled_on</code>, <code>tag</code>, <code>class</code>, <code>limit</code> and <code>category</code>. At most one per file. The block is removed from the output and replaced by the same number of newlines so diagnostic line numbers stay exact. Defaults are type-checked at compile time. See <a href=\"schema.html\">schema setting types</a>.",
  src: '<solid-schema>\n{\n  "name": "Promo",\n  "settings": [{ "id": "heading", "type": "text", "label": "Heading", "default": "New season" }]\n}\n</solid-schema>\n<h2>{{ section.settings.heading }}</h2>',
  out: render('<solid-schema>\n{\n  "name": "Promo",\n  "settings": [{ "id": "heading", "type": "text", "label": "Heading", "default": "New season" }]\n}\n</solid-schema>\n<h2>{{ section.settings.heading }}</h2>', { section: { id: "promo", settings: {} } }) });
add("v-fragment", "tag", "<v-fragment>…</v-fragment>", "Groups children without adding an element to the output. Useful as a holder for <code>v-if</code>, <code>v-for</code>, <code>v-let</code> or <code>v-switch</code> when no wrapper element is wanted.",
  '<v-fragment v-for="p in products"><span>{{ p.title }}</span> </v-fragment>');

// verify counts against engine registries
const dirNames = D.filter((d) => d.kind === "attribute").map((d) => d.name);
const tagNames = D.filter((d) => d.kind === "tag").map((d) => d.name);
const missD = S.SOLID_DIRECTIVES.filter((d) => !dirNames.includes(d));
const missT = S.SOLID_TAGS.filter((d) => !tagNames.includes(d));
const extra = [...dirNames.filter((d) => !S.SOLID_DIRECTIVES.includes(d)), ...tagNames.filter((d) => !S.SOLID_TAGS.includes(d))];
if (missD.length || missT.length || extra.length) { console.error({ missD, missT, extra }); process.exit(1); }

// unknown v-* directives are rejected at compile time with INVALID_DIRECTIVE
const rejected = ["v-show", "v-html", "v-raw", "v-iff"].map((n) => [n, diagText('<p ' + n + '="x">Text</p>')]);

let body = '<p>Vendiac Solid 1.0 has <strong>' + S.SOLID_DIRECTIVES.length + ' attribute directives</strong> and <strong>' + S.SOLID_TAGS.length + ' structural tags</strong>. Directives are ordinary HTML attributes, so template logic lives on the element it controls instead of on separate tag lines.</p>\n';
body += '<div class="table-wrap"><table><thead><tr><th>Name</th><th>Kind</th><th>Syntax</th></tr></thead><tbody>';
for (const d of D) body += '<tr><td><a href="#' + d.name + '"><code>' + d.name + '</code></a></td><td>' + (d.kind === "attribute" ? "Attribute directive" : "Structural tag") + '</td><td><code>' + esc(d.syntax) + "</code></td></tr>";
body += "</tbody></table></div>\n";
body += '<h2 id="expressions">Output expressions and dynamic attributes</h2><p>' + "<code>{{ expression }}</code> prints a value as escaped text. An attribute whose name starts with <code>:</code> is evaluated as an expression: <code>:href=\"product.url\"</code>. A dynamic attribute is omitted when its value is <code>null</code>, <code>undefined</code> or <code>false</code>; boolean attributes such as <code>disabled</code> are written only when the value is truthy. A static <code>class</code> and a dynamic <code>:class</code> on the same element are merged. <code>{{ }}</code> inside an attribute value is literal text, so use the <code>:</code> form." + '</p>' + ex('<h1>{{ product.title }}</h1>\n<a :href="product.url | default(\'/products/linen-shirt\')" :title="product.title">View</a>\n<button :disabled="product.in_stock == false">Add</button>\n<p class="price" :class="product.compare_at_price > product.price ? \'is-sale\' : \'\'">{{ product.price | money }}</p>', render('<h1>{{ product.title }}</h1>\n<a :href="product.url | default(\'/products/linen-shirt\')" :title="product.title">View</a>\n<button :disabled="product.in_stock == false">Add</button>\n<p class="price" :class="product.compare_at_price > product.price ? \'is-sale\' : \'\'">{{ product.price | money }}</p>')) + "\n";

body += '<h2 id="attribute-directives">Attribute directives <span class="count">' + S.SOLID_DIRECTIVES.length + "</span></h2>\n";
for (const d of D.filter((x) => x.kind === "attribute")) body += '<section class="ref" id="' + d.name + '"><h3><code>' + d.name + '</code></h3><p class="sig"><code>' + esc(d.syntax) + "</code></p><p>" + d.desc + "</p>" + ex(d.src, d.out) + "</section>\n";
body += '<h2 id="structural-tags">Structural tags <span class="count">' + S.SOLID_TAGS.length + "</span></h2>\n";
for (const d of D.filter((x) => x.kind === "tag")) body += '<section class="ref" id="' + d.name + '"><h3><code>' + d.name + '</code></h3><p class="sig"><code>' + esc(d.syntax) + "</code></p><p>" + d.desc + "</p>" + ex(d.src, d.out) + "</section>\n";

body += '<h2 id="not-directives">Names that are not directives</h2><p><code>v-show</code>, <code>v-html</code>, <code>v-raw</code> and typos such as <code>v-iff</code> are not part of Vendiac Solid 1.0. Any unknown <code>v-*</code> attribute is rejected at compile time with <code>INVALID_DIRECTIVE</code> (and a closest-match suggestion when one exists). Use <code>v-if</code> instead of <code>v-show</code>. There is no raw-HTML output directive: only values returned as safe HTML by filters such as <code>image_tag</code>, <code>newline_to_br</code>, <code>metafield_tag</code>, <code>t</code>, <code>stylesheet_tag</code> and <code>script_tag</code> are written unescaped.</p><div class="table-wrap"><table><thead><tr><th>Attribute</th><th>Compile diagnostic for <code>&lt;p NAME="x"&gt;Text&lt;/p&gt;</code></th></tr></thead><tbody>';
for (const [n, out] of rejected) body += "<tr><td><code>" + n + "</code></td><td><code>" + esc(out) + "</code></td></tr>";
body += "</tbody></table></div>\n";

const errs = [
  ['<p v-else>x</p>', {}],
  ['<p v-for="x of products">a</p>', {}],
  ['<div v-cache-ttl="5">a</div>', {}],
  ['<v-import name="nope" />', { components: {} }],
];
body += '<h2 id="directive-errors">Directive errors</h2><div class="table-wrap"><table><thead><tr><th>Template</th><th>Diagnostic</th></tr></thead><tbody>';
for (const [src, o] of errs) body += "<tr><td><code>" + esc(src) + "</code></td><td><code>" + esc(diagText(src, o)) + "</code></td></tr>";
body += "</tbody></table></div>\n";

const toc = '<li><a href="#expressions">Expressions and dynamic attributes</a></li><li><a href="#attribute-directives">Attribute directives</a></li>' + D.filter((x) => x.kind === "attribute").map((d) => '<li><a href="#' + d.name + '">' + d.name + "</a></li>").join("") + '<li><a href="#structural-tags">Structural tags</a></li>' + D.filter((x) => x.kind === "tag").map((d) => '<li><a href="#' + d.name + '">' + d.name + "</a></li>").join("") + '<li><a href="#not-directives">Not directives</a></li>';

fs.writeFileSync("docs/reference/directives.html", page({
  prefix: "../", current: "reference/directives.html",
  title: "Directives and tags | Vendiac Solid 1.0 reference",
  description: "Vendiac Solid directives and tags reference: all " + S.SOLID_DIRECTIVES.length + " attribute directives and " + S.SOLID_TAGS.length + " structural tags of the Vendiac Solid template language, with syntax and verified examples.",
  h1: "Directives and tags", lead: "Every attribute directive and structural tag in Vendiac Solid 1.0, with syntax and an example rendered by the reference engine.",
  toc, body,
}));

// markdown twin
let md = "# Vendiac Solid 1.0 directives and tags\n\n" + S.SOLID_DIRECTIVES.length + " attribute directives and " + S.SOLID_TAGS.length + " structural tags.\n";
for (const d of D) md += "\n## " + d.name + "\n\n`" + d.syntax.replace(/\s+\|\s+/g, "` or `") + "`\n\n" + d.desc.replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"') + "\n\n```solid\n" + d.src + "\n```\n\nOutput:\n\n```html\n" + d.out + "\n```\n";
md += "\n## Names that are not directives\n\n`v-show`, `v-html`, `v-raw` and unknown `v-*` attributes are rejected at compile time with `INVALID_DIRECTIVE`.\n\n" + rejected.map(([n, o]) => "- `" + n + "`: `" + o + "`").join("\n") + "\n";
fs.writeFileSync("docs/reference/directives.md", md);
if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
console.log("directives:", dirNames.length, "tags:", tagNames.length);
