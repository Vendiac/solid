// Builds docs/benchmark.html from the recorded output of `npm run bench` (benchmarks/results.txt).
import fs from "node:fs";
import { page, esc } from "./docs-shell.mjs";
const txt = fs.readFileSync("benchmarks/results.txt", "utf8").replace(/^\s*>.*\n/gm, "").replace(/^browser build:.*\n/gm, "").trim();
const body = `<p>Solid is an open-source template language created by Vendiac. This page records a real run of the reproducible render benchmark in <code>benchmarks/render-bench.mjs</code>. It measures the <code>@vendiac/solid</code> reference renderer on real sections and templates from the bundled Atelier and Monolith themes, using each theme's mock store data.</p>
<h2 id="run">Reproduce</h2>
<div class="codeblock"><div class="codeblock-head"><span class="name">shell</span><button class="copy" type="button" data-copy>Copy</button></div><pre><code>npm ci
npm run bench
node benchmarks/render-bench.mjs --iterations 5000 --json</code></pre></div>
<h2 id="method">Method</h2>
<ul class="plain">
<li>Each section is compiled with its theme's import map (snippets, sections and components), as <code>renderThemeSection</code> does, and rendered with the theme's mock store.</li>
<li><strong>compile (no cache) + render</strong> parses, validates and renders on every iteration (<code>noCache: true</code>).</li>
<li><strong>compile (cached) + render</strong> uses the engine's compiled-AST cache, as a server does for unchanged files.</li>
<li><strong>render only (precompiled)</strong> renders an already compiled template.</li>
<li>Each measurement runs 200 warm-up iterations, then at least 1,000 timed iterations (2,000 by default). Median, p95 and p99 are computed from the sorted per-iteration times; ops/sec is iterations divided by total elapsed time.</li>
<li>Numbers depend on hardware, Node version and system load. Compare runs on the same machine.</li>
</ul>
<h2 id="results">Recorded results</h2>
<pre class="bench"><code>${esc(txt)}</code></pre>
<p>Machine-readable results from the same run: <a href="../benchmarks/results.json">benchmarks/results.json</a>. Raw output: <a href="../benchmarks/results.txt">benchmarks/results.txt</a>.</p>
<p>The Atelier theme keeps its product and collection pages in <code>templates/product.solid</code> and <code>templates/collection.solid</code>; the Monolith product page is <code>themes/monolith-solid/templates/product.solid</code>.</p>`;
fs.writeFileSync("docs/benchmark.html", page({
  prefix: "", current: "benchmark.html",
  title: "Render benchmark | Vendiac Solid 1.0",
  description: "Vendiac Solid 1.0 reproducible render benchmark: measured compile and render latency (median, p95, p99, renders per second) of real theme sections with the Vendiac Solid reference renderer.",
  h1: "Render benchmark", lead: "Recorded, reproducible compile and render measurements for real Vendiac Solid theme sections.",
  body,
}));
console.log("benchmark page written");
