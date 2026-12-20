import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import * as S from "../dist/index.js";

const rail = readFileSync(new URL("../examples/rail.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../examples/custom.css", import.meta.url), "utf8");
const js = readFileSync(new URL("../examples/custom.js", import.meta.url), "utf8");

// ---------- paths ----------
test("valid Solid paths are accepted", () => {
  for (const p of ["sections/custom-rail.html", "styles/custom.css", "scripts/custom.js", "sections/a.html", "sections/0-rail_v2.final.html"])
    assert.equal(S.validPath(p), true, p);
});

test("invalid Solid paths are rejected", () => {
  for (const p of ["sections/Custom.html", "sections/../x.html", "sections//x.html", "sections/sub/x.html", "sections/x.css", "styles/x.js", "scripts/x.html", "assets/x.html", "sections/.html", "sections/-x.html", "sections/x y.html", "", "sections/" + "a".repeat(81) + ".html"])
    assert.equal(S.validPath(p), false, p);
  assert.equal(S.validPath(null), false);
  assert.equal(S.validPath(42), false);
});

test("kindOf reports section, style, script or null", () => {
  assert.equal(S.kindOf("sections/custom-rail.html"), "section");
  assert.equal(S.kindOf("styles/custom.css"), "style");
  assert.equal(S.kindOf("scripts/custom.js"), "script");
  assert.equal(S.kindOf("nope"), null);
});

test("checkPath explains rejections", () => {
  assert.equal(S.checkPath("sections/custom-rail.html").ok, true);
  assert.match(S.checkPath("sections/../a.html").reason, /\.\./);
  assert.match(S.checkPath("sections//a.html").reason, /\/\//);
  assert.match(S.checkPath("images/a.png").reason, /sections\//);
  assert.match(S.checkPath("sections/a/b.html").reason, /Subfolders/);
  assert.match(S.checkPath("styles/a.js").reason, /\.css/);
  assert.match(S.checkPath("sections/Big.html").reason, /lowercase/);
  assert.equal(S.checkPath("").ok, false);
  assert.match(S.checkPath("sections/" + "a".repeat(100) + ".html").reason, /100/);
});

test("limits match the Vendiac platform", () => {
  assert.equal(S.MAX_FILE_BYTES, 204800);
  assert.equal(S.MAX_FILES_PER_STORE, 60);
  assert.equal(S.MAX_REVISIONS_PER_FILE, 50);
});

test("checkFile enforces the 200 KB size limit in bytes", () => {
  assert.equal(S.checkFile({ path: "styles/a.css", content: "a".repeat(204800) }).ok, true);
  assert.equal(S.checkFile({ path: "styles/a.css", content: "a".repeat(204801) }).ok, false);
  assert.equal(S.checkFile({ path: "styles/a.css", content: "ก".repeat(70000) }).ok, false); // 3 bytes each
  assert.equal(S.checkFile({ path: "styles/a.css", content: 5 }).ok, false);
  assert.equal(S.checkFile({ path: "bad", content: "" }).ok, false);
});

test("checkStoreFiles enforces 60 files and unique paths", () => {
  const many = Array.from({ length: 61 }, (_, i) => ({ path: "styles/f" + i + ".css", content: "" }));
  assert.equal(S.checkStoreFiles(many).ok, false);
  assert.equal(S.checkStoreFiles(many.slice(0, 60)).ok, true);
  assert.match(S.checkStoreFiles([{ path: "styles/a.css", content: "" }, { path: "styles/a.css", content: "" }]).errors.join(), /duplicate/);
  assert.equal(S.checkStoreFiles("x").ok, false);
  assert.equal(S.checkStoreFiles([{ path: "x", content: "" }]).ok, false);
});

test("deliveryOrder keeps enabled files, sorted by sort order then path", () => {
  const out = S.deliveryOrder([
    { path: "styles/b.css", content: "", sortOrder: 1 },
    { path: "styles/a.css", content: "", sortOrder: 1 },
    { path: "styles/c.css", content: "", sortOrder: 0 },
    { path: "styles/hidden.css", content: "", enabled: false },
  ]).map((f) => f.path);
  assert.deepEqual(out, ["styles/c.css", "styles/a.css", "styles/b.css"]);
});

// ---------- sections ----------
test("splitSection moves inline scripts out and keeps style", () => {
  const p = S.splitSection(rail);
  assert.equal(p.html.includes("<script"), false);
  assert.equal(p.html.includes("<style>"), true);
  assert.match(p.scripts, /mountRail/);
  assert.equal(p.removedExternalScripts, 0);
});

test("splitSection removes external script tags and joins multiple inline scripts", () => {
  const p = S.splitSection('<p>a</p><script src="https://x/y.js"></script><script>one()</script>\n<script type="module">two()</script><script>   </script>');
  assert.equal(p.html, "<p>a</p>");
  assert.equal(p.scripts, "one()\ntwo()");
  assert.equal(p.removedExternalScripts, 1);
  assert.deepEqual(S.splitSection(null), { html: "", scripts: "", removedExternalScripts: 0 });
});

test("escapeHtml escapes the five HTML characters", () => {
  assert.equal(S.escapeHtml(`<a href="x">'&'</a>`), "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
  assert.equal(S.escapeHtml(null), "");
});

// ---------- store SDK ----------
test("formatMoney matches window.VendiacStore.formatMoney", () => {
  assert.equal(S.formatMoney(2500, "USD"), "$25");
  assert.equal(S.formatMoney(2550, "USD"), "$25.50");
  assert.equal(S.formatMoney(0, "USD"), "$0");
  assert.match(S.formatMoney(1000, "NOT A CURRENCY"), /^NOT A CURRENCY 10\.00$/);
});

test("createStoreApi freezes the API and formats product prices", () => {
  const api = S.createStoreApi({ store: { id: "s1", slug: "linen-and-clay", name: "Linen and Clay", currency: "usd" }, products: [{ id: "vprd_1", price_minor: 2500 }, { id: "vprd_2", price_minor: 1999, currency: "EUR" }] });
  assert.equal(Object.isFrozen(api), true);
  assert.equal(Object.isFrozen(api.store), true);
  assert.equal(api.store.name, "Linen and Clay");
  assert.equal(api.products[0].price_formatted, "$25");
  assert.match(api.products[1].price_formatted, /19\.99/);
  assert.equal(api.formatMoney(500), "$5");
});

test("createStoreApi handles missing data", () => {
  const api = S.createStoreApi(null);
  assert.deepEqual(api.products, []);
  assert.equal(api.formatMoney(100), "$1");
  const api2 = S.createStoreApi({ products: "nope" });
  assert.deepEqual(api2.products, []);
});

function memStore(initial = {}) {
  const m = new Map(Object.entries(initial));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v), m };
}

test("addToCart writes Standard and Premium cart formats and clamps qty to 1..99", () => {
  const st = memStore();
  const events = [];
  const api = S.createStoreApi({ store: { id: "42", slug: "shop" } }, { storage: st, onCartUpdated: (d) => events.push(d) });
  assert.equal(api.addToCart("vprd_1", 2), true);
  assert.equal(api.addToCart("vprd_1"), true);
  assert.deepEqual(JSON.parse(st.m.get("vendiac-store-cart:shop")), [{ id: "vprd_1", qty: 3 }]);
  assert.deepEqual(JSON.parse(st.m.get("premium:cart:v1:store:42")), { vprd_1: 3 });
  api.addToCart("vprd_2", 500);
  assert.equal(JSON.parse(st.m.get("premium:cart:v1:store:42")).vprd_2, 99);
  api.addToCart("vprd_3", -4);
  assert.equal(JSON.parse(st.m.get("premium:cart:v1:store:42")).vprd_3, 1);
  assert.equal(api.addToCart("  "), false);
  assert.deepEqual(events[0], { productId: "vprd_1", qty: 2 });
});

test("addToCart survives corrupt storage", () => {
  const st = memStore({ "vendiac-store-cart:shop": "{bad", "premium:cart:v1:store:42": "[1]" });
  const api = S.createStoreApi({ store: { id: "42", slug: "shop" } }, { storage: st });
  assert.equal(api.addToCart("vprd_1"), true);
});

test("event and mount constants match the storefront runtime", () => {
  assert.equal(S.SECTIONS_HOST_ID, "vx-custom-sections");
  assert.equal(S.SECTIONS_MOUNTED_EVENT, "vendiac:sections-mounted");
  assert.equal(S.CART_UPDATED_EVENT, "vendiac:cart-updated");
  assert.equal(S.VERSION, "0.1.0");
});

// ---------- bundle + preview ----------
test("buildBundle combines CSS, scripts and prepared sections in delivery order", () => {
  const b = S.buildBundle([
    { path: "sections/custom-rail.html", content: rail },
    { path: "styles/custom.css", content: css },
    { path: "scripts/custom.js", content: js },
    { path: "styles/off.css", content: "HIDDEN", enabled: false },
  ]);
  assert.deepEqual(b.errors, []);
  assert.equal(b.css.includes("HIDDEN"), false);
  assert.match(b.css, /vx-custom-radius/);
  assert.equal(b.sections.length, 1);
  assert.equal(b.sections[0].html.includes("<script"), false);
  assert.ok(b.js.indexOf("vendiac:sections-mounted") < b.js.indexOf("mountRail"));
});

test("buildBundle reports invalid files", () => {
  const b = S.buildBundle([{ path: "sections/Bad.html", content: "x" }]);
  assert.equal(b.errors.length, 1);
  assert.equal(b.sections.length, 0);
});

test("renderPreviewDocument embeds data safely and runs the runtime", () => {
  const doc = S.renderPreviewDocument([{ path: "sections/custom-rail.html", content: rail }], { store: { name: "</script><b>x" }, products: [] }, { lang: "en", title: "T<x>" });
  assert.match(doc, /^<!doctype html>/);
  assert.equal(doc.includes("</script><b>x"), false);
  assert.match(doc, /\\u003c\/script>/);
  assert.match(doc, /<title>Tx<\/title>/);
  assert.match(doc, /vx-theme-code-data/);
});

// ---------- browser build ----------
test("browser build exposes the same API as the package", () => {
  const ctx = { Intl, TextEncoder, CustomEvent: class {} };
  ctx.globalThis = ctx;
  vm.runInNewContext(readFileSync(new URL("../docs/assets/solid.browser.js", import.meta.url), "utf8"), ctx);
  const B = ctx.VendiacSolid;
  for (const k of Object.keys(S)) assert.ok(k in B, "missing " + k);
  assert.equal(B.validPath("scripts/custom.js"), true);
  assert.equal(B.splitSection(rail).scripts, S.splitSection(rail).scripts);
});

test("package metadata is MIT and named @vendiac/solid", () => {
  const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  assert.equal(pkg.name, "@vendiac/solid");
  assert.equal(pkg.license, "MIT");
  assert.match(readFileSync(new URL("../LICENSE", import.meta.url), "utf8"), /MIT License[\s\S]*VENDIAC COMPANY LIMITED/);
});
