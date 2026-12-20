import test from "node:test";
import assert from "node:assert/strict";
import * as S from "../dist/index.js";

const dec = (h) => h.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const F = (expr, c = {}) => dec(S.renderSolid("{{ " + expr + " }}", c));

test("assets/ paths are valid theme paths (nested folders, safe static extensions)", () => {
  for (const p of ["assets/base.css", "assets/img/hero-1.webp", "assets/img/hero-1.jpg", "assets/fonts/inter.woff2", "assets/icons/logo.svg", "assets/data/config.json", "assets/a/b/c/d.png", "assets/favicon.ico", "assets/photo.avif", "assets/anim.gif"]) {
    assert.equal(S.validThemePath(p), true, p);
    assert.equal(S.validPath(p), true, p);
    assert.equal(S.validAssetPath(p), true, p);
  }
  assert.equal(S.kindOf("assets/img/hero-1.webp"), "asset");
  for (const p of ["assets/evil.php", "assets/run.exe", "assets/../secret.png", "assets//a.png", "assets/Img/Hero.png", "assets/.hidden.png", "assets/img/", "assets\\img\\a.png", "assets/page.html", "assets/app.wasm"]) {
    assert.equal(S.validThemePath(p), false, p);
    assert.equal(S.validPath(p), false, p);
  }
  // Existing rules unchanged.
  assert.equal(S.validThemePath("sections/header.solid"), true);
  assert.equal(S.validThemePath("templates/sub/a.solid"), false);
});

test("checkTheme accepts assets/ and still rejects unsafe asset files", () => {
  const base = { "layout/theme.solid": "<html><body><v-slot name=\"content\" /></body></html>", "templates/home.solid": "<h1>Home</h1>" };
  const ok = S.checkTheme({ ...base, "assets/img/hero-1.webp": "\u0000binary", "assets/theme.css": "body{}" });
  assert.deepEqual(ok.errors, []);
  assert.equal(ok.ok, true);
  const bad = S.checkTheme({ ...base, "assets/evil.php": "<?php" });
  assert.equal(bad.ok, false);
  assert.ok(bad.errors.some((e) => e.startsWith("assets/evil.php: not a valid theme path.")), JSON.stringify(bad.errors));
});

test("asset_url resolves relative asset paths and honours asset_base_url", () => {
  assert.equal(F("'img/hero-1.webp' | asset_url"), "/assets/img/hero-1.webp");
  assert.equal(F("'assets/img/hero-1.webp' | asset_url"), "/assets/img/hero-1.webp");
  assert.equal(F("'./img/a.png' | asset_url"), "/assets/img/a.png");
  assert.equal(F("'/img/x.png' | asset_url"), "/img/x.png");
  assert.equal(F("'https://cdn.example.com/x.png' | asset_url"), "https://cdn.example.com/x.png");
  assert.equal(F("'img/a.webp' | asset_url", { routes: { asset_base_url: "/sites/kinetic/assets/" } }), "/sites/kinetic/assets/img/a.webp");
  assert.equal(F("'img/a.webp' | asset_url", { store: { asset_base_url: "https://cdn.vendiac.com/t/1" } }), "https://cdn.vendiac.com/t/1/img/a.webp");
  assert.equal(F("'img/a.webp' | asset_url", { routes: { assets_url: "/theme-assets" } }), "/theme-assets/img/a.webp");
  assert.equal(F("'' | asset_url"), "");
  assert.equal(F("'javascript:alert(1)' | asset_url"), "");
});

test("image_url supports named and positional width/height/format/crop", () => {
  const c = { product: { image: "/img/linen.jpg" } };
  assert.equal(F("product.image | image_url: width: 800", c), "/img/linen.jpg?width=800");
  assert.equal(F("product.image | image_url: 800", c), "/img/linen.jpg?width=800");
  assert.equal(F("product.image | image_url: 800, 600", c), "/img/linen.jpg?width=800&height=600");
  assert.equal(F("product.image | image_url: width: 800, height: 600, crop: 'center', format: 'webp'", c), "/img/linen.jpg?width=800&height=600&crop=center&format=webp");
  assert.equal(F("product.image | image_url: 800, 600, 'webp', 'center'", c), "/img/linen.jpg?width=800&height=600&crop=center&format=webp");
  assert.equal(F("'https://cdn.example.com/p.jpg?v=2' | image_url: width: 360"), "https://cdn.example.com/p.jpg?v=2&width=360");
  assert.equal(F("'img/hero-1.webp' | asset_url | image_url: width: 720"), "/assets/img/hero-1.webp?width=720");
  assert.equal(S.renderSolid("{{ product.image | image_url: width: 800, format: 'webp' }}", c), "/img/linen.jpg?width=800&amp;format=webp");
});

test("image_tag emits responsive srcset with default widths 360/720/1080/1440 and explicit attributes", () => {
  const c = { product: { image: "/img/linen.jpg", title: "Linen shirt" } };
  const tag = F("product.image | image_tag", c);
  assert.ok(tag.startsWith('<img src="/img/linen.jpg?width=1080" srcset="'), tag);
  for (const w of [360, 720, 1080, 1440]) assert.ok(tag.includes("/img/linen.jpg?width=" + w + " " + w + "w"), w + "w missing: " + tag);
  assert.ok(tag.includes('loading="lazy"') && tag.includes('decoding="async"') && tag.includes('alt=""'), tag);
  const custom = F("product.image | image_tag: widths: '200, 400', width: 400, height: 300, alt: product.title, class: 'card__img', loading: 'eager'", c);
  assert.ok(custom.includes('srcset="/img/linen.jpg?width=200 200w, /img/linen.jpg?width=400 400w"'), custom);
  assert.ok(custom.includes('width="400"') && custom.includes('height="300"') && custom.includes('class="card__img"') && custom.includes('loading="eager"') && custom.includes('alt="Linen shirt"'), custom);
  const arr = F("product.image | image_tag: widths: product.ws", { product: { image: "/a.jpg", ws: [480, 960] } });
  assert.ok(arr.includes("480w") && arr.includes("960w"), arr);
  const xss = S.renderSolid("{{ product.image | image_tag: alt: product.title }}", { product: { image: "/a.jpg", title: '"><script>x<\/script>' } });
  assert.ok(!xss.includes("<script>"), xss);
});

const theme = {
  "layout/theme.solid": "<html><body><v-import name=\"site-header\" /><main><v-slot name=\"content\" /></main><v-import name=\"cart-drawer\" /></body></html>",
  "sections/site-header.solid": "<header>Header {{ store.name }} cart={{ cart.item_count }}</header>",
  "snippets/cart-drawer.solid": "<aside>Drawer {{ cart.item_count }}</aside>",
  "sections/hero-slideshow.solid": "<h1>{{ section.settings.heading }}</h1>",
  "templates/home.json": JSON.stringify({ sections: { hero: { type: "hero-slideshow", settings: { heading: "Hello hero" } } }, order: ["hero"] }),
  "templates/product.solid": "<p>{{ product.title }}</p>",
};

test("renderThemeSection renders one section or snippet wrapped in the section container", () => {
  const ctx = { store: { name: "Primosy" }, cart: { item_count: 3 }, route: "/" };
  const header = S.renderThemeSection(theme, "header", ctx);
  assert.equal(header.html, '<div id="vendiac-section-header" class="vendiac-section"><header>Header Primosy cart=3</header></div>');
  const drawer = S.renderThemeSection(theme, "cart-drawer", ctx);
  assert.equal(drawer.html, '<div id="vendiac-section-cart-drawer" class="vendiac-section"><aside>Drawer 3</aside></div>');
  const hero = S.renderThemeSection(theme, "hero", ctx);
  assert.equal(hero.html, '<div id="vendiac-section-hero" class="vendiac-section"><h1>Hello hero</h1></div>');
  assert.equal(S.renderThemeSection(theme, "missing", ctx).html, null);
  assert.equal(S.renderThemeSection(theme, "../etc", ctx).html, null);
  // Partials never include the layout.
  assert.ok(!header.html.includes("<html"));
});

test("renderThemeSections maps ids to HTML with null for missing sections", () => {
  const r = S.renderThemeSections(theme, ["header", "cart-drawer", "nope"], { route: "/" });
  assert.deepEqual(Object.keys(r.sections), ["header", "cart-drawer", "nope"]);
  assert.ok(r.sections.header.includes("vendiac-section-header"));
  assert.ok(r.sections["cart-drawer"].includes("Drawer"));
  assert.equal(r.sections.nope, null);
});
