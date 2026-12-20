// Generates Vendiac Solid 1.0 filter reference directly from FILTER_REGISTRY (250 filters)
// with verified compile+render examples from the parity suite.
import fs from "node:fs";
import path from "node:path";
import { FILTER_REGISTRY } from "../dist/filters/registry.js";
import { CASES } from "../test/parity/filters-cases.mjs";
import { EXPECTED } from "../test/parity/filters-expected.mjs";

const DOCS = path.resolve(new URL(".", import.meta.url).pathname, "../docs");
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const BT = String.fromCharCode(96);

const CATEGORY_LABELS = {
  math: "Math",
  string: "String",
  array: "Array",
  color: "Color",
  money: "Money and currency",
  html: "HTML",
  media: "Media",
  url: "URL and tags",
  font: "Font",
  payment: "Payment",
  customer: "Customer",
  cart: "Cart",
  metafield: "Metafield and structured data",
  localization: "Localization",
  encoding: "Encoding and hashing",
  date: "Date and time",
  measurement: "Measurement",
  misc: "General and utilities",
  casing_aliases: "Casing aliases",
  codes: "QR, PromptPay and barcodes",
  validation_formatting: "Validation and formatting",
  commerce_helpers: "Vendiac commerce helpers",
};

const byCat = new Map();
for (const entry of FILTER_REGISTRY) {
  if (!byCat.has(entry.category)) byCat.set(entry.category, []);
  byCat.get(entry.category).push(entry);
}

const total = FILTER_REGISTRY.filter((f) => f.name !== "handle").length;
const nLiquid = FILTER_REGISTRY.filter((f) => f.origin === "liquid" && f.name !== "handle").length;
const nVendiac = FILTER_REGISTRY.filter((f) => f.origin === "vendiac").length;

let toc = "";
let html = '<p class="note"><strong>' + total + ' canonical filters</strong> (' + nLiquid + ' Liquid-compatible + ' + nVendiac + ' Vendiac-native), plus the Liquid <code>handle</code> alias of <code>handleize</code> (<strong>' + FILTER_REGISTRY.length + ' accepted filter names total</strong>). The <code>date</code> filter accepts both strftime (<code>%B %d, %Y</code>, <code>%Y-%m-%d</code>) and token (<code>MMMM DD, YYYY</code>, <code>DD/MM/YYYY</code>) patterns in UTC.</p>\n';
let md = "# Vendiac Solid 1.0 — Filters\n\n" + total + " filters (" + nLiquid + " Liquid-compatible + " + nVendiac + " Vendiac-native), plus the Liquid `handle` alias of `handleize` (" + FILTER_REGISTRY.length + " accepted filter names total).\n\n> **Date formats:** The `date` filter supports both strftime patterns (`%B %d, %Y`, `%Y-%m-%d`) and token patterns (`MMMM DD, YYYY`, `DD/MM/YYYY`) in UTC.\n\n";

for (const [cat, list] of byCat.entries()) {
  const label = CATEGORY_LABELS[cat] ?? cat;
  const catId = "cat-" + cat;
  toc += '<a href="#' + catId + '">' + esc(label) + " (" + list.length + ")</a>";
  html += '<h2 id="' + catId + '">' + esc(label) + ' <span class="count">' + list.length + "</span></h2>\n";
  html += '<div class="table-wrap"><table><thead><tr><th>Filter</th><th>Origin</th><th>Example</th><th>Verified output</th></tr></thead><tbody>\n';
  md += "## " + label + " (" + list.length + ")\n\n| Filter | Origin | Example | Output |\n|---|---|---|---|\n";
  for (const entry of list) {
    const sampleTpl = (CASES[entry.name] && CASES[entry.name][0]) || "{{ value | " + entry.name + " }}";
    const rawOut = (EXPECTED[entry.name] ?? "").split("\n")[0];
    const shortOut = rawOut.length > 96 ? rawOut.slice(0, 93) + "..." : rawOut;
    const originLabel = entry.origin === "liquid" ? "Liquid" : "Vendiac";
    const aliasNote = entry.aliasOf ? ' <small>(alias of <code>' + esc(entry.aliasOf) + "</code>)</small>" : "";
    html += '<tr id="filter-' + esc(entry.name) + '"><td data-label="Filter"><code>' + esc(entry.name) + "</code>" + aliasNote + '</td><td data-label="Origin">' + originLabel + '</td><td data-label="Example"><code>' + esc(sampleTpl) + '</code></td><td data-label="Output"><code>' + esc(shortOut) + "</code></td></tr>\n";
    md += "| " + BT + entry.name + BT + " | " + originLabel + " | " + BT + sampleTpl.replace(/\|/g, "\\|") + BT + " | " + BT + shortOut.replace(/\|/g, "\\|") + BT + " |\n";
  }
  html += "</tbody></table></div>\n";
  md += "\n";
}

fs.writeFileSync(path.join(DOCS, "reference/filters.md"), md);
fs.writeFileSync("/tmp/filters-body.html", html);
fs.writeFileSync("/tmp/filters-toc.html", toc);
console.log("filters reference:", total, "filters (" + nLiquid + " Liquid + " + nVendiac + " Vendiac-native)");
