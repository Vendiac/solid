import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createDevServer } from "../dist/index.js";

const cli = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "dist", "cli.js");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vendiac-assets-"));
let server;
let base;

before(async () => {
  fs.mkdirSync(path.join(dir, "layout"), { recursive: true });
  fs.mkdirSync(path.join(dir, "templates"), { recursive: true });
  fs.mkdirSync(path.join(dir, "sections"), { recursive: true });
  fs.mkdirSync(path.join(dir, "snippets"), { recursive: true });
  fs.mkdirSync(path.join(dir, "assets", "img"), { recursive: true });
  fs.writeFileSync(path.join(dir, "layout", "theme.solid"), '<html><body><v-import name="site-header" /><v-slot name="content" /><v-import name="cart-drawer" /></body></html>');
  fs.writeFileSync(path.join(dir, "templates", "home.solid"), '<p>{{ \'img/hero.webp\' | asset_url }}</p>');
  fs.writeFileSync(path.join(dir, "sections", "site-header.solid"), "<header>Site header</header>");
  fs.writeFileSync(path.join(dir, "snippets", "cart-drawer.solid"), "<aside>Cart drawer</aside>");
  // Minimal binary WebP-like payload containing bytes that are invalid UTF-8.
  fs.writeFileSync(path.join(dir, "assets", "img", "hero.webp"), Buffer.from([0x52, 0x49, 0x46, 0x46, 0xff, 0xfe, 0x00, 0x80, 0x57, 0x45, 0x42, 0x50]));
  fs.writeFileSync(path.join(dir, "assets", "img", "hero.avif"), Buffer.from([0x00, 0x00, 0x00, 0x1c, 0x66, 0x74, 0x79, 0x70]));
  server = createDevServer({ dir, port: 0, liveReload: false }, { out() {}, err() {} });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  base = "http://127.0.0.1:" + server.address().port;
});

after(() => {
  server?.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

test("vendiac theme check accepts assets/ files", () => {
  const r = spawnSync(process.execPath, [cli, "theme", "check", "--dir", dir], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.ok(r.stdout.includes("Theme OK"), r.stdout);
});

test("theme dev serves binary assets byte-for-byte with correct Content-Type", async () => {
  const webp = await fetch(base + "/assets/img/hero.webp");
  assert.equal(webp.status, 200);
  assert.equal(webp.headers.get("content-type"), "image/webp");
  assert.deepEqual([...new Uint8Array(await webp.arrayBuffer())], [0x52, 0x49, 0x46, 0x46, 0xff, 0xfe, 0x00, 0x80, 0x57, 0x45, 0x42, 0x50]);
  const avif = await fetch(base + "/assets/img/hero.avif");
  assert.equal(avif.headers.get("content-type"), "image/avif");
  const page = await (await fetch(base + "/")).text();
  assert.ok(page.includes('<p>/assets/img/hero.webp</p>'), page);
});

test("theme dev ?section_id= renders one wrapped section as text/html", async () => {
  const r = await fetch(base + "/?section_id=header");
  assert.equal(r.status, 200);
  assert.match(r.headers.get("content-type"), /^text\/html/);
  assert.equal(await r.text(), '<div id="vendiac-section-header" class="vendiac-section"><header>Site header</header></div>');
  const missing = await fetch(base + "/products/x?section_id=does-not-exist");
  assert.equal(missing.status, 404);
});

test("theme dev ?sections= returns JSON with null for missing sections", async () => {
  const r = await fetch(base + "/cart?sections=header,cart-drawer,nope");
  assert.equal(r.status, 200);
  assert.match(r.headers.get("content-type"), /^application\/json/);
  const j = await r.json();
  assert.deepEqual(Object.keys(j), ["header", "cart-drawer", "nope"]);
  assert.equal(j.header, '<div id="vendiac-section-header" class="vendiac-section"><header>Site header</header></div>');
  assert.equal(j["cart-drawer"], '<div id="vendiac-section-cart-drawer" class="vendiac-section"><aside>Cart drawer</aside></div>');
  assert.equal(j.nope, null);
});
