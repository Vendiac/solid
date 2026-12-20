#!/usr/bin/env node
/**
 * Vendiac Solid 1.0 render benchmark.
 *
 * Measures warm compile + render latency of real theme sections with the
 * @vendiac/solid reference renderer (compileSolid + renderSolid).
 *
 *   npm run bench
 *   node benchmarks/render-bench.mjs [--iterations 2000] [--warmup 200] [--json]
 *
 * Sections are rendered the same way renderThemeSection renders them: the
 * section source is compiled with the theme's snippets/sections import map,
 * then rendered with the theme's mock store data.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { performance } from "node:perf_hooks";
import {
  compileSolid,
  renderSolid,
  clearSolidCache,
  themeImportMap,
  resolveSolidSettings,
  SOLID_LANGUAGE_VERSION,
} from "../dist/index.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function arg(name, fallback) {
  const i = process.argv.indexOf("--" + name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}
const ITERATIONS = Math.max(1000, Number(arg("iterations", 2000)) || 2000);
const WARMUP = Math.max(0, Number(arg("warmup", 200)) || 200);
const JSON_OUT = process.argv.includes("--json");

function readTheme(dir) {
  const out = {};
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) {
        if (e.name !== "mock") walk(p);
      } else if (!/\.(png|jpe?g|webp|gif|avif|ico|woff2?)$/i.test(e.name)) {
        out[path.relative(dir, p).split(path.sep).join("/")] = fs.readFileSync(p, "utf8");
      }
    }
  })(dir);
  return out;
}

function contextFor(files, mock, sectionPath) {
  const products = mock.products ?? [];
  const components = {};
  const map = themeImportMap(files);
  for (const [name, src] of Object.entries(map)) {
    const r = compileSolid(src, { components: map });
    if (r.ok && r.compiled) components[name] = r.compiled;
  }
  const compiledSelf = compileSolid(files[sectionPath], { components: map });
  const saved = (mock.settings ?? {})[sectionPath];
  const settings = compiledSelf.schema ? resolveSolidSettings(compiledSelf.schema, saved ?? {}).values : saved ?? {};
  return {
    map,
    context: {
      store: mock.store ?? {},
      product: products[0] ?? null,
      products,
      collection: { title: "All products", handle: "all", products },
      collections: mock.collections ?? [],
      cart: mock.cart ?? { items: [], item_count: 0, total_price: 0 },
      page: { path: "/", template: "home", title: mock.store?.name ?? "" },
      request: { path: "/", query: "" },
      components,
      section: { id: path.basename(sectionPath, ".solid"), file: sectionPath, settings },
    },
  };
}

function stats(samples) {
  const s = Float64Array.from(samples).sort();
  const q = (p) => s[Math.min(s.length - 1, Math.floor(p * s.length))];
  const mid = Math.floor(s.length / 2);
  const median = s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
  let sum = 0;
  for (const v of s) sum += v;
  return { median, p95: q(0.95), p99: q(0.99), mean: sum / s.length, min: s[0], max: s[s.length - 1] };
}

function bench(label, fn) {
  for (let i = 0; i < WARMUP; i++) fn();
  const samples = new Array(ITERATIONS);
  let bytes = 0;
  const t0 = performance.now();
  for (let i = 0; i < ITERATIONS; i++) {
    const a = performance.now();
    bytes = fn();
    samples[i] = performance.now() - a;
  }
  const total = performance.now() - t0;
  return { label, bytes, ...stats(samples), perSec: (ITERATIONS / total) * 1000 };
}

const TARGETS = [
  ["atelier-solid", "sections/hero.solid"],
  ["atelier-solid", "sections/featured-products.solid"],
  ["atelier-solid", "templates/product.solid"],
  ["atelier-solid", "templates/collection.solid"],
  ["monolith-solid", "sections/hero-editorial.solid"],
  ["monolith-solid", "sections/featured-collection.solid"],
  ["monolith-solid", "templates/product.solid"],
];

const results = [];
for (const [theme, sectionPath] of TARGETS) {
  const dir = path.join(ROOT, "themes", theme);
  const files = readTheme(dir);
  const themeMock = path.join(dir, "mock", "store.json");
  // Themes without their own mock store use the CLI's bundled Atelier demo mock.
  const mockFile = fs.existsSync(themeMock) ? themeMock : path.join(ROOT, "packages", "cli", "mock", "store.json");
  const mock = fs.existsSync(mockFile) ? JSON.parse(fs.readFileSync(mockFile, "utf8")) : {};
  if (!(sectionPath in files)) throw new Error("Missing " + theme + "/" + sectionPath);
  const { map, context } = contextFor(files, mock, sectionPath);
  const source = files[sectionPath];

  clearSolidCache();
  const c0 = performance.now();
  const coldRes = compileSolid(source, { components: map });
  const coldMs = performance.now() - c0;
  if (!coldRes.ok) throw new Error(sectionPath + " failed to compile");

  const compileAndRender = bench("compile (no cache) + render", () => {
    const r = compileSolid(source, { components: map, noCache: true });
    return renderSolid(r.compiled, context).length;
  });
  const cachedCompileAndRender = bench("compile (cached) + render", () => {
    const r = compileSolid(source, { components: map });
    return renderSolid(r.compiled, context).length;
  });
  const compiled = compileSolid(source, { components: map }).compiled;
  const renderOnly = bench("render only (precompiled)", () => renderSolid(compiled, context).length);
  results.push({ theme, section: sectionPath, sourceBytes: Buffer.byteLength(source), coldCompileMs: coldMs, compileAndRender, cachedCompileAndRender, renderOnly });
}

const cpu = os.cpus()[0];
const env = {
  solid_language_version: SOLID_LANGUAGE_VERSION,
  node: process.version,
  v8: process.versions.v8,
  platform: os.type() + " " + os.release() + " " + os.arch(),
  cpu: cpu ? cpu.model.trim() + " (" + os.cpus().length + " logical cores)" : "unknown",
  memory_gb: Math.round((os.totalmem() / 1024 ** 3) * 10) / 10,
  iterations: ITERATIONS,
  warmup: WARMUP,
  measured_at: new Date().toISOString(),
};

if (JSON_OUT) {
  console.log(JSON.stringify({ env, results }, null, 2));
} else {
  const f = (n) => n.toFixed(3);
  console.log("Vendiac Solid " + SOLID_LANGUAGE_VERSION + " render benchmark");
  console.log("Node " + env.node + " (V8 " + env.v8 + ") on " + env.platform);
  console.log("CPU: " + env.cpu + ", RAM: " + env.memory_gb + " GB");
  console.log("Iterations: " + ITERATIONS + " per measurement, after " + WARMUP + " warm-up iterations. Times in milliseconds.");
  console.log("Measured at: " + env.measured_at + "\n");
  const rows = [];
  for (const r of results) {
    for (const m of [r.compileAndRender, r.cachedCompileAndRender, r.renderOnly]) {
      rows.push([r.theme + "/" + r.section.replace("sections/", ""), m.label, String(m.bytes), f(m.median), f(m.p95), f(m.p99), f(m.mean), Math.round(m.perSec).toLocaleString("en-US")]);
    }
  }
  const head = ["Section", "Measurement", "HTML chars", "median", "p95", "p99", "mean", "ops/sec"];
  const w = head.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i].length)));
  const line = (r) => r.map((c, i) => (i >= 2 ? c.padStart(w[i]) : c.padEnd(w[i]))).join("  ");
  console.log(line(head));
  console.log(w.map((n) => "-".repeat(n)).join("  "));
  for (const r of rows) console.log(line(r));
  console.log("\nCold compile (first compile, empty cache): " + results.map((r) => r.section.replace("sections/", "") + " " + f(r.coldCompileMs) + " ms").join(", "));
}
