// Generates the Vendiac Solid 1.0 <solid-schema> setting types reference from ALLOWED_SCHEMA_TYPES.
import fs from "node:fs";
import * as S from "../dist/index.js";
import { page, esc } from "./docs-shell.mjs";

const T = {
  text: { value: "Single-line text, up to 1,000 characters.", ex: '{ "id": "heading", "type": "text", "label": "Heading", "default": "Featured products" }', use: "{{ section.settings.heading }}" },
  textarea: { value: "Multi-line text, up to 20,000 characters.", ex: '{ "id": "description", "type": "textarea", "label": "Intro copy" }', use: "{{ section.settings.description }}" },
  richtext: { value: "Rich text, up to 20,000 characters. Stored as a string and escaped when printed.", ex: '{ "id": "body", "type": "richtext", "label": "Body" }', use: "{{ section.settings.body }}" },
  number: { value: "A number. Values outside <code>min</code>/<code>max</code> are clamped to the limit.", ex: '{ "id": "columns", "type": "number", "label": "Columns", "min": 2, "max": 6, "default": 4 }', use: "{{ section.settings.columns }}" },
  range: { value: "A number chosen with a slider. Values outside <code>min</code>/<code>max</code> are rejected. Supports <code>step</code> and <code>unit</code>.", ex: '{ "id": "limit", "type": "range", "label": "Products to show", "min": 2, "max": 12, "step": 1, "default": 4 }', use: "{{ section.settings.limit }}" },
  checkbox: { value: "<code>true</code> or <code>false</code>. Defaults to <code>false</code>.", ex: '{ "id": "show_vendor", "type": "checkbox", "label": "Show vendor", "default": false }', use: "<p v-if=\"section.settings.show_vendor\">{{ product.vendor }}</p>" },
  color: { value: "A hex colour such as <code>#1a1a1a</code>, stored in lower case.", ex: '{ "id": "bg", "type": "color", "label": "Background", "default": "#F1F1F1" }', use: "<div :style=\"'background:' + section.settings.bg\"></div>" },
  image: { value: "An image URL or media reference. Same editor control as <code>image_picker</code>.", ex: '{ "id": "image", "type": "image", "label": "Image" }', use: "<img :src=\"section.settings.image\" alt=\"\">" },
  image_picker: { value: "An image URL or media reference chosen in the image picker.", ex: '{ "id": "image", "type": "image_picker", "label": "Image" }', use: "{{ section.settings.image | image_tag(width: 1200) }}" },
  url: { value: "A safe URL. <code>javascript:</code> and other dangerous URLs are rejected.", ex: '{ "id": "link", "type": "url", "label": "Link", "default": "/collections/all" }', use: "<a :href=\"section.settings.link\">Shop</a>" },
  select: { value: "One of the <code>options</code> (<code>{ value, label }</code>). Defaults to the first option.", ex: '{ "id": "align", "type": "select", "label": "Alignment", "default": "left", "options": [{ "value": "left", "label": "Left" }, { "value": "center", "label": "Center" }] }', use: "<div :class=\"'align-' + section.settings.align\"></div>" },
  product: { value: "A product handle or id.", ex: '{ "id": "product", "type": "product", "label": "Product" }', use: "{{ all_products[section.settings.product].title }}" },
  collection: { value: "A collection handle or id.", ex: '{ "id": "collection", "type": "collection", "label": "Collection" }', use: "{{ section.settings.collection }}" },
  font_picker: { value: "A font identifier. Defaults to <code>inter_n4</code>.", ex: '{ "id": "heading_font", "type": "font_picker", "label": "Heading font" }', use: "{{ section.settings.heading_font }}" },
  video: { value: "A video URL or media reference.", ex: '{ "id": "video", "type": "video", "label": "Video" }', use: "<video :src=\"section.settings.video\" controls></video>" },
  video_url: { value: "An external video URL.", ex: '{ "id": "video_url", "type": "video_url", "label": "Video URL" }', use: "{{ section.settings.video_url }}" },
  html: { value: "HTML text, up to 20,000 characters. Printed escaped unless passed through a filter that returns safe HTML.", ex: '{ "id": "embed", "type": "html", "label": "Custom HTML" }', use: "{{ section.settings.embed }}" },
  header: { value: "Sidebar heading in the Theme Editor. Holds no value (<code>id</code> optional; <code>content</code> can replace <code>label</code>).", ex: '{ "type": "header", "content": "Layout" }', use: "" },
  paragraph: { value: "Sidebar help text in the Theme Editor. Holds no value (<code>id</code> optional).", ex: '{ "type": "paragraph", "content": "Shown above the product grid." }', use: "" },
  blog: { value: "A blog handle or id.", ex: '{ "id": "blog", "type": "blog", "label": "Blog" }', use: "{{ blogs[section.settings.blog].title }}" },
  article: { value: "An article handle or id.", ex: '{ "id": "article", "type": "article", "label": "Article" }', use: "{{ section.settings.article }}" },
  page: { value: "A page handle or id.", ex: '{ "id": "page", "type": "page", "label": "Page" }', use: "{{ pages[section.settings.page].title }}" },
  link_list: { value: "A navigation menu handle.", ex: '{ "id": "menu", "type": "link_list", "label": "Menu", "default": "main-menu" }', use: "{{ linklists[section.settings.menu].title }}" },
  color_scheme: { value: "A colour scheme id.", ex: '{ "id": "scheme", "type": "color_scheme", "label": "Colour scheme" }', use: "<section :class=\"'scheme-' + section.settings.scheme\"></section>" },
};
const types = S.ALLOWED_SCHEMA_TYPES;
const miss = types.filter((t) => !T[t]);
const inv = Object.keys(T).filter((t) => !types.includes(t));
if (miss.length || inv.length) { console.error({ miss, inv }); process.exit(1); }

const failures = [];
let body = "<p>A <code>&lt;solid-schema&gt;</code> block declares the settings a merchant can edit. Vendiac Solid 1.0 supports <strong>" + types.length + " setting types</strong>. Every setting needs <code>type</code> and <code>label</code>; every setting except <code>header</code> and <code>paragraph</code> also needs a unique <code>id</code>. Optional keys: <code>default</code>, <code>info</code>, <code>min</code>, <code>max</code>, <code>step</code>, <code>unit</code>, <code>placeholder</code> and <code>options</code>. A <code>default</code> that does not match its type is a compile-time <code>INVALID_SCHEMA</code> error.</p>\n";
body += '<div class="table-wrap"><table><thead><tr><th>Type</th><th>Theme Editor control</th><th>Value</th><th>Fallback when unset</th></tr></thead><tbody>';
let md = "# Vendiac Solid 1.0 schema setting types\n\n" + types.length + " setting types.\n\n";
const rows = [];
for (const t of types) {
  const schemaSrc = '<solid-schema>\n{ "name": "T", "settings": [' + T[t].ex + '] }\n</solid-schema>';
  const c = S.compileSolid(schemaSrc);
  if (!c.ok) failures.push(t + " schema: " + c.diagnostics.map((d) => d.message).join("; "));
  const resolved = c.schema ? S.resolveSolidSettings(c.schema, {}).values : {};
  const key = Object.keys(resolved)[0];
  let rendered = "";
  if (T[t].use) {
    const src = schemaSrc + "\n" + T[t].use;
    const cc = S.compileSolid(src);
    if (!cc.ok) failures.push(t + " use: " + cc.diagnostics.map((d) => d.message).join("; "));
    else rendered = S.renderSolid(cc.compiled, { section: { id: "t", settings: resolved }, product: { vendor: "Primosy" } }).trim();
  }
  rows.push({ t, fallback: key !== undefined ? resolved[key] : "", rendered });
  body += '<tr><td><a href="#type-' + t + '"><code>' + t + '</code></a></td><td><code>' + esc(S.SCHEMA_EDITOR_CONTROLS[t]) + '</code></td><td>' + T[t].value + '</td><td><code>' + esc(JSON.stringify(key !== undefined ? resolved[key] : "")) + "</code></td></tr>";
}
body += "</tbody></table></div>\n";
body += "<p>The fallback column shows the value from <code>resolveSolidSettings</code> when neither a merchant value nor a schema default exists, using the example setting shown for each type.</p>\n";
for (const r of rows) {
  const t = r.t;
  body += '<section class="ref" id="type-' + t + '"><h3><code>' + t + '</code></h3><p>' + T[t].value + ' Theme Editor control: <code>' + esc(S.SCHEMA_EDITOR_CONTROLS[t]) + '</code>.</p><div class="example"><div class="ex-col"><p class="ex-label">Schema setting</p><pre><code>' + esc(T[t].ex) + '</code></pre></div><div class="ex-col"><p class="ex-label">' + (T[t].use ? "Usage and rendered output" : "Value") + '</p><pre><code>' + esc(T[t].use ? T[t].use + "\n→ " + r.rendered : "(no value)") + "</code></pre></div></div></section>\n";
  md += "\n## " + t + "\n\n" + T[t].value.replace(/<[^>]+>/g, "") + "\n\n```json\n" + T[t].ex + "\n```\n" + (T[t].use ? "\n```solid\n" + T[t].use + "\n```\n\nOutput: `" + r.rendered + "`\n" : "");
}
body += '<h2 id="schema-keys">Other schema keys</h2><div class="table-wrap"><table><thead><tr><th>Key</th><th>Meaning</th></tr></thead><tbody>' +
  '<tr><td><code>name</code></td><td>Required. Name shown in the Theme Editor.</td></tr>' +
  '<tr><td><code>category</code></td><td>Optional grouping in the section picker.</td></tr>' +
  '<tr><td><code>settings</code></td><td>Section (or block) settings.</td></tr>' +
  '<tr><td><code>blocks</code></td><td>Block types the section accepts. A block has <code>type</code>, optional <code>name</code>, <code>limit</code>, <code>settings</code> and nested <code>blocks</code> (at most 4 levels). <code>"@app"</code> accepts app blocks and <code>"@theme"</code> accepts theme blocks.</td></tr>' +
  '<tr><td><code>max_blocks</code></td><td>Maximum number of blocks, 1 to 50.</td></tr>' +
  '<tr><td><code>presets</code></td><td>Presets offered when adding the section, each with <code>name</code> and optional <code>settings</code> and <code>blocks</code>.</td></tr>' +
  '<tr><td><code>enabled_on</code> / <code>disabled_on</code></td><td>Restricts the section to, or excludes it from, <code>templates</code> and <code>groups</code>. Cannot both be set.</td></tr>' +
  '<tr><td><code>props</code></td><td>Prop names a component accepts from <code>&lt;v-import&gt;</code>.</td></tr>' +
  '<tr><td><code>tag</code>, <code>class</code>, <code>limit</code></td><td>Wrapper tag and class for the section, and how many instances a template may contain.</td></tr>' +
  "</tbody></table></div>\n";
const bad = '<solid-schema>\n{ "name": "T", "settings": [{ "id": "n", "type": "number", "label": "N", "default": "abc" }] }\n</solid-schema>';
body += "<h2 id=\"default-check\">Default type check</h2><div class=\"table-wrap\"><table><thead><tr><th>Schema</th><th>Diagnostic</th></tr></thead><tbody><tr><td><pre><code>" + esc(bad) + "</code></pre></td><td><code>" + esc(S.compileSolid(bad).diagnostics.map((d) => "[" + d.code + "] " + d.message).join("\n")) + "</code></td></tr></tbody></table></div>\n";

fs.writeFileSync("docs/reference/schema.html", page({
  prefix: "../", current: "reference/schema.html",
  title: "Schema setting types | Vendiac Solid 1.0 reference",
  description: "Vendiac Solid schema reference: all " + types.length + " setting types supported by the Vendiac Solid <solid-schema> block, with Theme Editor controls, defaults and examples.",
  h1: "Schema setting types", lead: "All " + types.length + " setting types supported by &lt;solid-schema&gt; in Vendiac Solid 1.0.",
  toc: '<li><a href="#schema-keys">Other schema keys</a></li><li><a href="#default-check">Default type check</a></li>', body,
}));
fs.writeFileSync("docs/reference/schema.md", md);
if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
console.log("schema types:", types.length);
for (const r of rows) console.log(r.t, JSON.stringify(r.fallback), "=>", JSON.stringify(r.rendered));
