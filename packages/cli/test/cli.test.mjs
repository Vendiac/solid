import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createDevServer, readTheme, themeBuild, themeCheck, themeInit } from "../dist/index.js";

const cli = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "dist", "cli.js");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "vendiac-cli-"));
const themeDir = path.join(tmp, "atelier");
const logs = [];
const io = { out: (s) => logs.push(s), err: (s) => logs.push(s) };

function run(...args) {
  return spawnSync(process.execPath, [cli, ...args], { encoding: "utf8" });
}

test("vendiac --version prints 1.0.0 and --help lists theme commands", () => {
  const v = run("--version");
  assert.equal(v.status, 0);
  assert.equal(v.stdout.trim(), "1.0.0");
  const h = run("--help");
  for (const c of ["theme init", "theme check", "theme dev", "theme build"]) assert.ok(h.stdout.includes(c), c);
  assert.ok(!/scala/i.test(h.stdout));
});

test("theme init creates the Atelier starter theme and refuses a non-empty folder", () => {
  const r = run("theme", "init", themeDir);
  assert.equal(r.status, 0, r.stderr);
  for (const p of ["layout/theme.solid", "templates/product.solid", "sections/hero.solid", "styles/atelier.css", "theme.json"]) {
    assert.ok(fs.existsSync(path.join(themeDir, p)), p);
  }
  const again = run("theme", "init", themeDir);
  assert.equal(again.status, 1);
  assert.match(again.stderr, /not empty/);
});

test("theme check passes on the starter theme", () => {
  logs.length = 0;
  assert.equal(themeCheck(themeDir, io), 0, logs.join("\n"));
  assert.ok(logs.some((l) => l.startsWith("Theme OK: 12 .solid files")));
  const r = run("theme", "check", "--dir", themeDir);
  assert.equal(r.status, 0, r.stderr);
});

test("theme check fails with file:line diagnostics on a broken template", () => {
  const bad = path.join(tmp, "bad");
  themeInit(bad, io);
  fs.writeFileSync(path.join(bad, "templates", "cart.solid"), "<section>\n  <p>{{ cart.total_price </p>\n</section>\n");
  const r = run("theme", "check", "--dir", bad);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /templates\/cart\.solid:\d+:\d+/);
});

test("theme build writes static HTML for every template plus styles", () => {
  const out = path.join(tmp, "dist");
  logs.length = 0;
  assert.equal(themeBuild({ dir: themeDir, out }, io), 0, logs.join("\n"));
  for (const f of ["home.html", "product.html", "collection.html", "cart.html", "search.html", "styles/atelier.css", "theme-code/styles.css"]) {
    assert.ok(fs.existsSync(path.join(out, f)), f);
  }
  const home = fs.readFileSync(path.join(out, "home.html"), "utf8");
  assert.match(home, /^<!doctype html>/);
  assert.ok(home.includes("Linen Shirt"));
  const product = fs.readFileSync(path.join(out, "product.html"), "utf8");
  assert.ok(product.includes('data-vendiac-app-block="trust-badges/badge"'));
  const r = run("theme", "build", "--dir", themeDir, "--out", path.join(tmp, "dist2"));
  assert.equal(r.status, 0, r.stderr);
});

let server;
let base;
before(async () => {
  server = createDevServer({ dir: themeDir, port: 0 }, io);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = "http://127.0.0.1:" + server.address().port;
});
after(() => new Promise((resolve) => server.close(resolve)));

test("theme dev renders every template with mock store JSON", async () => {
  const pages = [
    ["/", "Made for everyday living"],
    ["/products/clay-mug", "Clay Mug"],
    ["/collections/all", "All products"],
    ["/cart", "Your cart"],
    ["/search?q=mug", "Clay Mug"],
  ];
  for (const [p, text] of pages) {
    const res = await fetch(base + p);
    assert.equal(res.status, 200, p);
    assert.match(res.headers.get("content-type"), /text\/html/);
    const html = await res.text();
    assert.ok(html.includes(text), p + " missing " + text);
    assert.ok(html.includes("__vendiac/version"), "live reload snippet");
    assert.ok(!html.includes("<solid-schema"));
  }
  const product = await (await fetch(base + "/products/linen-shirt")).text();
  assert.ok(product.includes('data-vendiac-app-block="trust-badges/badge"'));
  const noApps = await (await fetch(base + "/products/linen-shirt?app_blocks=0")).text();
  assert.ok(!noApps.includes("data-vendiac-app-block"));
  assert.equal((await fetch(base + "/products/does-not-exist")).status, 404);
  const search = await (await fetch(base + "/search?q=mug")).text();
  assert.ok(!search.includes("Wool Throw"), "search filters mock products");
});

test("theme dev serves theme CSS and picks up file edits", async () => {
  const css = await fetch(base + "/theme-code/styles.css");
  assert.equal(css.status, 200);
  assert.match(css.headers.get("content-type"), /text\/css/);
  assert.ok((await css.text()).includes(".atelier-hero"));
  assert.equal((await fetch(base + "/styles/atelier.css")).status, 200);
  const v1 = await (await fetch(base + "/__vendiac/version")).text();
  const hero = path.join(themeDir, "sections", "hero.solid");
  fs.writeFileSync(hero, fs.readFileSync(hero, "utf8").replace("Made for everyday living", "Edited live"));
  const future = new Date(Date.now() + 5000);
  fs.utimesSync(hero, future, future);
  const v2 = await (await fetch(base + "/__vendiac/version")).text();
  assert.notEqual(v1, v2);
  assert.ok((await (await fetch(base + "/")).text()).includes("Edited live"));
  assert.ok(Object.keys(readTheme(themeDir)).includes("layout/theme.solid"));
});

test("theme dev blocks path traversal in asset requests", async () => {
  for (const p of ["/styles/..%2f..%2fetc%2fpasswd", "/styles/../../etc/passwd", "/assets/%2e%2e/package.json"]) {
    const res = await fetch(base + p);
    const body = await res.text();
    assert.ok(!body.includes("root:"), p);
    assert.ok(!body.includes('"@vendiac/cli"'), p);
  }
});
