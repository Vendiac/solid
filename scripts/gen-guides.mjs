// Builds docs/spec.html and docs/migration-from-liquid.html (+ .md) and verifies the Product Rail example.
import fs from "node:fs";
import * as S from "../dist/index.js";
import { page, esc } from "./docs-shell.mjs";
import { mdToHtml } from "./md-to-html.mjs";

const tocHtml = (toc) => toc.map(([id, t]) => '<li><a href="#' + id + '">' + esc(t) + "</a></li>").join("");

// spec
const spec = mdToHtml(fs.readFileSync("docs/spec.md", "utf8"));
fs.writeFileSync("docs/spec.html", page({
  prefix: "", current: "spec.html",
  title: "Language specification | Vendiac Solid 1.0",
  description: "Vendiac Solid 1.0 language specification: v-let bindings, comments, variable scope, whitespace, auto-escaping, scoped section CSS, compile-time checks, the vendiac CLI and the versioning policy.",
  h1: "Language specification", lead: "Syntax, scoping, whitespace, escaping, scoped CSS, compile-time checks, local tooling and versioning for Vendiac Solid 1.0.",
  toc: tocHtml(spec.toc), body: spec.html,
}));

// migration
const solid = fs.readFileSync("docs/migration/product-rail.solid", "utf8");
const liquid = fs.readFileSync("docs/migration/product-rail.liquid", "utf8");
const c = S.compileSolid(solid);
if (!c.ok) { console.error(c.diagnostics); process.exit(1); }
const mock = JSON.parse(fs.readFileSync("themes/monolith-solid/mock/store.json", "utf8"));
const out = S.renderSolid(c.compiled, { store: mock.store, collection: { products: mock.products }, section: { id: "rail", file: "sections/product-rail.solid", settings: { limit: 3, show_vendor: true } } });
const empty = S.renderSolid(c.compiled, { store: mock.store, collection: { products: [] }, section: { id: "rail", file: "sections/product-rail.solid", settings: {} } });
if (!out.includes("KŌBŌ-01 Monolith Task Lamp") || !empty.includes("No products yet.")) { console.error("rail render check failed"); process.exit(1); }
fs.writeFileSync("docs/migration/product-rail.output.html", out);

const tpl = fs.readFileSync("scripts/migration-from-liquid.template.md", "utf8");
const md = tpl
  .replace("{{SOLID_RAIL}}", solid.trimEnd())
  .replace("{{LIQUID_RAIL}}", liquid.trimEnd())
  .replace("{{RAIL_OUTPUT}}", out.replace(/^\n+/, "").trimEnd())
  .replace("{{RAIL_EMPTY}}", empty.replace(/^\n+/, "").trimEnd());
if (/\{\{[A-Z_]+\}\}/.test(md)) { console.error("unreplaced placeholder"); process.exit(1); }
fs.writeFileSync("docs/migration-from-liquid.md", md);
const mig = mdToHtml(md);
fs.writeFileSync("docs/migration-from-liquid.html", page({
  prefix: "", current: "migration-from-liquid.html",
  title: "Migrate from Liquid | Vendiac Solid 1.0",
  description: "Vendiac Solid migration guide from Liquid: side-by-side mapping of tags, filters, objects, schema, assets and CLI commands, plus a Product Rail section written in both languages.",
  h1: "Migrate from Liquid", lead: "Side-by-side mapping from Liquid to Vendiac Solid, and a complete Product Rail section in both languages.",
  toc: tocHtml(mig.toc), body: mig.html,
}));
console.log("spec + migration written; rail diagnostics:", c.diagnostics.length, "rail output chars:", out.length);
