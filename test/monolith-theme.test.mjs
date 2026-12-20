import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as S from "../dist/index.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "themes", "monolith-solid");
const SKIP = new Set(["node_modules", ".git", "dist", "mock"]);

function readTheme(dir) {
  const files = {};
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (SKIP.has(e.name) || e.name.startsWith(".")) continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else files[path.relative(dir, p).split(path.sep).join("/")] = fs.readFileSync(p, "utf8");
    }
  })(dir);
  return files;
}

const theme = readTheme(root);
const mock = JSON.parse(fs.readFileSync(path.join(root, "mock", "store.json"), "utf8"));
const appBlocks = (mock.app_blocks ?? []).map((b) => ({
  ...b,
  appId: b.app_id,
  blockHandle: b.handle,
}));

function ctxFor(route, extra = {}) {
  const [pathname, qs = ""] = route.split("?", 2);
  const params = new URLSearchParams(qs);
  const q = (params.get("q") ?? "").trim();
  const parts = pathname.split("/").filter(Boolean);
  const key = parts[1] ? decodeURIComponent(parts[1]) : "";
  const isProduct = parts[0] === "products";
  const isSearch = parts[0] === "search";
  const product = isProduct ? mock.products.find((p) => p.handle === key) ?? null : mock.products[0];
  const results = q
    ? mock.products.filter((p) => (p.title + " " + p.description + " " + p.material).toLowerCase().includes(q.toLowerCase()))
    : mock.products;
  return {
    route: pathname,
    store: mock.store,
    product: product ?? undefined,
    products: isSearch ? results : mock.products,
    collection: mock.collections[0],
    collections: mock.collections,
    cart: mock.cart,
    page: {
      path: pathname,
      template: S.templateForRoute(pathname),
      title: isProduct && product ? product.title : mock.store.name,
      search_performed: isSearch && params.has("q"),
      search_terms: q,
    },
    request: { path: pathname, query: q },
    settings: mock.settings,
    themeAppBlocks: appBlocks,
    ...extra,
  };
}

test("Monolith theme passes checkTheme with 0 errors across all 19 .solid files", () => {
  const res = S.checkTheme(theme);
  assert.equal(res.ok, true, JSON.stringify({ errors: res.errors, bad: res.files.filter((f) => !f.ok) }));
  assert.equal(res.files.length, 19);
  for (const f of res.files) {
    assert.equal(f.diagnostics.length, 0, f.path + " diagnostics: " + JSON.stringify(f.diagnostics));
  }
});

test("Monolith sections extract valid <solid-schema> covering all major setting types", () => {
  const seenTypes = new Set();
  for (const [p, src] of Object.entries(theme)) {
    if (!p.startsWith("sections/") || !p.endsWith(".solid")) continue;
    const compiled = S.compileSolid(src, { components: S.themeImportMap(theme) });
    assert.equal(compiled.ok, true, p);
    assert.ok(compiled.compiled?.schema, p + " should define <solid-schema>");
    for (const s of compiled.compiled.schema.settings) seenTypes.add(s.type);
  }
  for (const required of ["text", "textarea", "color", "range", "checkbox", "select", "url", "richtext", "image_picker", "collection", "number"]) {
    assert.ok(seenTypes.has(required), "Missing <solid-schema> setting type: " + required);
  }
});

test("Monolith renders all 5 storefront templates with 0 errors and real commerce content", () => {
  const cases = [
    ["/", "home", "Quiet instruments for considered spaces."],
    ["/products/kobo-01-monolith-lamp", "product", "KŌBŌ-01 Monolith Task Lamp"],
    ["/collections/all", "collection", "Edition 04 — All Objects"],
    ["/cart", "cart", "$458.00 USD"],
    ["/search?q=Aluminum", "search", "ALUMINUM"],
  ];
  for (const [route, expectedTpl, needle] of cases) {
    const r = S.renderTheme(theme, ctxFor(route));
    assert.equal(r.template, expectedTpl, route);
    assert.deepEqual(r.errors, [], route + " errors: " + r.errors.join("; "));
    assert.match(r.html, /^<!doctype html>/i, route);
    assert.ok(r.html.includes(needle), route + " missing expected content: " + needle);
    assert.ok(!r.html.includes("v-pill-iconic"), route + " must never use V Pill");
  }
});

test("Monolith product & home templates inject both App Blocks inside data-vendiac-app-block wrappers", () => {
  const prod = S.renderTheme(theme, ctxFor("/products/kobo-01-monolith-lamp"));
  assert.deepEqual(prod.errors, []);
  assert.ok(prod.html.includes('data-vendiac-app-block="vendiac-reviews/star-summary"'), "missing star-summary app block");
  assert.ok(prod.html.includes('data-vendiac-app-block="vendiac-reviews/customer-reviews"'), "missing customer-reviews app block");
  assert.ok(prod.html.includes("4.9 / 5.0 (128 verified reviews)"));
  assert.ok(prod.html.includes("Kenji Takahashi"));

  const home = S.renderTheme(theme, ctxFor("/"));
  assert.deepEqual(home.errors, []);
  assert.ok(home.html.includes('data-vendiac-app-block="vendiac-reviews/customer-reviews"'), "home missing customer-reviews app block");
});

test("Monolith search template handles empty state and url_encode/trim/upper/length filters", () => {
  const empty = S.renderTheme(theme, ctxFor("/search?q=%20nonexistent%20"));
  assert.deepEqual(empty.errors, []);
  assert.ok(empty.html.includes("No objects matched"));
  assert.ok(empty.html.includes('data-encoded-query="nonexistent"'));
});
