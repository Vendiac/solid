import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as S from "../dist/index.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "themes", "atelier-solid");
function readTheme(dir) {
  const files = {};
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else files[path.relative(dir, p).split(path.sep).join("/")] = fs.readFileSync(p, "utf8");
    }
  })(dir);
  return files;
}
const theme = readTheme(root);

const products = [
  { id: "vprd_1", handle: "linen-shirt", title: "Linen Shirt", description: "Washed linen.", price: 4900, image: "/img/linen.jpg", images: ["/img/linen.jpg"], url: "/products/linen-shirt", in_stock: true },
  { id: "vprd_2", handle: "clay-mug", title: "Clay & Mug", description: "Stoneware.", price: 1800, image: "", images: [], url: "/products/clay-mug", in_stock: false },
];
const base = {
  store: { id: "vnd_demo", name: "Atelier Demo", currency: "USD" },
  products,
  collection: { title: "All products", handle: "all", products },
  collections: [],
  cart: { items: [{ title: "Linen Shirt", price: 4900, quantity: 2, line_price: 9800, url: "/products/linen-shirt" }], item_count: 2, total_price: 9800 },
};
const appBlocks = [
  { appId: "trust-badges", blockHandle: "badge", target: "product-after-price", html: '<p class="trust">Secure checkout</p><script>alert(1)</script>' },
  { appId: "reviews", blockHandle: "stars", target: "app-blocks", html: "<span>4.9 stars</span>" },
  { appId: "off-app", blockHandle: "hidden", target: "app-blocks", html: "<span>disabled</span>", enabled: false },
];

const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
function assertWellFormed(html, label) {
  const stack = [];
  const re = /<!--[\s\S]*?-->|<!doctype[^>]*>|<(\/?)([a-zA-Z][a-zA-Z0-9-]*)\b[^>]*?(\/?)>/gi;
  let m;
  while ((m = re.exec(html))) {
    if (!m[2]) continue;
    const tag = m[2].toLowerCase();
    if (VOID.has(tag) || m[3] === "/") continue;
    if (m[1] === "/") {
      const top = stack.pop();
      assert.equal(top, tag, label + ": closing </" + tag + "> does not match <" + top + ">");
    } else stack.push(tag);
  }
  assert.deepEqual(stack, [], label + ": unclosed tags " + stack.join(","));
}

test("Phase 3 path rules accept standalone .solid theme paths (migration 111)", () => {
  for (const p of ["layout/theme.solid", "templates/home.solid", "snippets/product-card.solid", "blocks/trust-badge.solid", "sections/hero.solid", "components/card.solid"]) {
    assert.equal(S.validPath(p), true, p);
    assert.equal(S.validThemePath(p), true, p);
  }
  assert.equal(S.kindOf("templates/product.solid"), "template");
  assert.equal(S.kindOf("layout/theme.solid"), "layout");
  assert.equal(S.validPath("templates/home.html"), false);
  assert.equal(S.validPath("../templates/home.solid"), false);
  assert.equal(S.validPath("sections/a.html"), true);
});

test("Atelier starter theme has every required standalone .solid file", () => {
  for (const p of [
    "layout/theme.solid", "templates/home.solid", "templates/product.solid", "templates/collection.solid", "templates/cart.solid", "templates/search.solid",
    "sections/header.solid", "sections/hero.solid", "sections/featured-products.solid", "sections/footer.solid",
  ]) assert.ok(p in theme, p);
  assert.match(theme["templates/product.solid"], /<v-slot name="product-after-price" \/>/);
  assert.match(theme["templates/product.solid"], /<v-slot name="app-blocks" \/>/);
});

test("Atelier starter theme passes checkTheme with zero diagnostics", () => {
  const c = S.checkTheme(theme);
  assert.deepEqual(c.errors, []);
  assert.deepEqual(c.files.filter((f) => !f.ok || f.diagnostics.length).map((f) => [f.path, f.diagnostics]), []);
  assert.equal(c.ok, true);
  assert.equal(c.files.length, 12);
});

test("<solid-schema> is extracted from hero and featured products", () => {
  const hero = S.extractSolidSchema(theme["sections/hero.solid"]);
  assert.equal(hero.schema.name, "Hero");
  assert.ok(hero.schema.settings.length >= 8);
  assert.ok(hero.schema.settings.some((s) => s.type === "image_picker"));
  assert.ok(hero.schema.settings.some((s) => s.type === "select"));
  const featured = S.extractSolidSchema(theme["sections/featured-products.solid"]);
  assert.equal(featured.schema.name, "Featured products");
  assert.ok(featured.schema.blocks.some((b) => b.type === "@app"));
});

test("route -> template mapping", () => {
  assert.equal(S.templateForRoute("/"), "home");
  assert.equal(S.templateForRoute("/products/linen-shirt"), "product");
  assert.equal(S.templateForRoute("/sites/demo/collections/all"), "collection");
  assert.equal(S.templateForRoute("/cart"), "cart");
  assert.equal(S.templateForRoute("/search?q=mug"), "search");
});

for (const [route, template, expect] of [
  ["/", "home", ["Made for everyday living", "Featured products", "Linen Shirt", "Clay &amp; Mug", "Atelier Demo"]],
  ["/products/linen-shirt", "product", ["Linen Shirt", "$49.00 USD", "Add to cart", "Breathable"] ],
  ["/collections/all", "collection", ["All products", "2 products", "Linen Shirt"]],
  ["/cart", "cart", ["Your cart", "Linen Shirt", "$98.00 USD", "Check out"]],
  ["/search?q=linen", "search", ["Search products"]],
]) {
  test("Atelier " + template + " renders realistic commerce data as valid HTML", () => {
    const data = { ...base, route, product: route.includes("linen") && template === "product" ? { ...products[0], description: "Breathable" } : products[0], page: { title: "Atelier Demo", template } };
    const r = S.renderTheme(theme, data);
    assert.deepEqual(r.errors, []);
    assert.equal(r.template, template);
    assert.match(r.html, /^<!doctype html>/);
    for (const e of expect) assert.ok(r.html.includes(e), template + " missing " + e + "\n" + r.html);
    assert.ok(!r.html.includes("<solid-schema"), "schema leaked");
    assert.ok(!r.html.includes("<v-"), "unrendered Solid tag");
    assert.ok(!/\{\{/.test(r.html), "unrendered expression");
    assertWellFormed(r.html, template);
  });
}

test("app blocks inject into product-after-price and app-blocks, sandboxed; disabled blocks skipped", () => {
  const r = S.renderTheme(theme, { ...base, product: products[0], route: "/products/linen-shirt", themeAppBlocks: appBlocks });
  assert.deepEqual(r.errors, []);
  const price = r.html.indexOf("atelier-product__price");
  const badge = r.html.indexOf('data-vendiac-app-block="trust-badges/badge"');
  const form = r.html.indexOf("atelier-product__form");
  assert.ok(price >= 0 && badge > price && form > badge, "badge sits after the price and before the form");
  assert.ok(r.html.includes("Secure checkout"));
  assert.ok(!r.html.includes("<script>alert"), "script stripped from app block");
  assert.ok(r.html.includes('data-vendiac-app-block="reviews/stars"'));
  assert.ok(!r.html.includes("disabled</span>"));
  assertWellFormed(r.html, "product+apps");
});

test("no installed app blocks renders the theme unchanged (empty fallback)", () => {
  const a = S.renderTheme(theme, { ...base, product: products[0], route: "/products/linen-shirt" });
  const b = S.renderTheme(theme, { ...base, product: products[0], route: "/products/linen-shirt", themeAppBlocks: [] });
  assert.equal(a.html, b.html);
  assert.ok(!a.html.includes("data-vendiac-app-block"));
});

test("merchant settings override <solid-schema> defaults in imported sections", () => {
  const r = S.renderTheme(theme, { ...base, route: "/", settings: { "sections/hero.solid": { heading: "Winter edit" }, "sections/featured-products.solid": { heading: "Best sellers", limit: 1 } } });
  assert.ok(r.html.includes("Winter edit"));
  assert.ok(r.html.includes("Best sellers"));
  assert.equal((r.html.match(/atelier-card__title/g) || []).length, 1);
});

test("checkTheme reports broken files and missing layout", () => {
  const broken = { ...theme, "templates/cart.solid": "<div>{{ cart.total_price </div>" };
  delete broken["layout/theme.solid"];
  const c = S.checkTheme(broken);
  assert.equal(c.ok, false);
  assert.ok(c.errors.some((e) => e.includes("layout/theme.solid")));
  assert.ok(c.files.some((f) => f.path === "templates/cart.solid" && !f.ok));
});

test("product template shows not-found state when the product is missing", () => {
  const r = S.renderTheme(theme, { ...base, product: undefined, route: "/products/missing" });
  assert.ok(r.html.includes("Product not found"));
});
