import test from "node:test";
import assert from "node:assert/strict";
import * as S from "../dist/index.js";

// ============================================================================
// 1. Scoped Section CSS (<style> auto-scoping)
// ============================================================================

test("scopeSectionCss scopes basic, compound, and comma-separated selectors", () => {
  const css = `.title, h2 { color: #111; }
:is(.card, .tile) > a:hover { opacity: 0.8; }`;
  const out = S.scopeSectionCss(css, "#vendiac-section-hero");
  assert.match(out, /#vendiac-section-hero \.title,\s*#vendiac-section-hero h2 \{ color: #111; \}/);
  assert.match(out, /#vendiac-section-hero :is\(\.card, \.tile\) > a:hover \{ opacity: 0\.8; \}/);
});

test("scopeSectionCss recursively scopes nested @media and @supports blocks", () => {
  const css = `
    .grid { display: block; }
    @media (min-width: 768px) {
      .grid { display: flex; }
      @supports (display: grid) {
        .grid, .item { display: grid; }
      }
    }
  `;
  const out = S.scopeSectionCss(css, "#vendiac-section-featured");
  assert.match(out, /#vendiac-section-featured \.grid \{ display: block; \}/);
  assert.match(out, /@media \(min-width: 768px\) \{/);
  assert.match(out, /#vendiac-section-featured \.grid \{ display: flex; \}/);
  assert.match(out, /@supports \(display: grid\) \{/);
  assert.match(out, /#vendiac-section-featured \.grid,\s*#vendiac-section-featured \.item \{ display: grid; \}/);
});

test("scopeSectionCss preserves @keyframes and @font-face verbatim", () => {
  const css = `
    @font-face { font-family: "VendiacSans"; src: url("/assets/sans.woff2"); }
    @keyframes fadeIn { from { opacity: 0; } 50% { opacity: 0.5; } to { opacity: 1; } }
    .box { animation: fadeIn 300ms ease; }
  `;
  const out = S.scopeSectionCss(css, "#vendiac-section-anim");
  assert.ok(out.includes('@font-face { font-family: "VendiacSans"; src: url("/assets/sans.woff2"); }'));
  assert.ok(out.includes("@keyframes fadeIn { from { opacity: 0; } 50% { opacity: 0.5; } to { opacity: 1; } }"));
  assert.ok(out.includes("#vendiac-section-anim .box { animation: fadeIn 300ms ease; }"));
});

test("scopeSectionCss supports :root, :scope, and :global(...) escape hatches", () => {
  const css = `
    :root { --accent: #7c3aed; }
    :scope { padding: 24px; }
    :global(.modal-backdrop) { z-index: 999; }
    :global(body.dark) .card { background: #111; }
    .card :global(.badge-global) { color: #fff; }
  `;
  const out = S.scopeSectionCss(css, "#vendiac-section-banner");
  assert.ok(out.includes(":root { --accent: #7c3aed; }"));
  assert.ok(!out.includes("#vendiac-section-banner :root"));
  assert.ok(out.includes("#vendiac-section-banner { padding: 24px; }"));
  assert.ok(out.includes(".modal-backdrop { z-index: 999; }"));
  assert.ok(!out.includes("#vendiac-section-banner .modal-backdrop"));
  assert.ok(out.includes("body.dark #vendiac-section-banner .card { background: #111; }"));
  assert.ok(out.includes("#vendiac-section-banner .card .badge-global { color: #fff; }"));
});

test("renderSolid auto-scopes <style> in sections and <style scoped>, stripping scoped attr", () => {
  const tpl = `<style scoped>.hero { color: red; } :global(.outer) { margin: 0; }</style><div class="hero">Hi</div>`;
  const html = S.renderSolid(tpl, { section: { id: "hero-1", file: "sections/hero.solid" } });
  assert.ok(!html.includes("<style scoped>"));
  assert.ok(html.includes("<style>#vendiac-section-hero-1 .hero { color: red; } .outer { margin: 0; }</style>"));

  // Layout <style> without scoped is untouched
  const layoutHtml = S.renderSolid(`<style>body { margin: 0; }</style>`, { section: { file: "layout/theme.solid" } });
  assert.equal(layoutHtml, "<style>body { margin: 0; }</style>");
});

test("renderTheme scopes section <style> to match its #vendiac-section-<id> wrapper", () => {
  const files = {
    "layout/theme.solid": `<html><body><v-slot name="content" /></body></html>`,
    "templates/home.json": JSON.stringify({ sections: { intro: { type: "hero" } }, order: ["intro"] }),
    "sections/hero.solid": `<style>.headline { font-size: 32px; }</style><h1 class="headline">Hello</h1>`,
  };
  const res = S.renderTheme(files, {});
  assert.deepEqual(res.errors, []);
  assert.ok(res.html.includes('id="vendiac-section-intro"'));
  assert.ok(res.html.includes("#vendiac-section-intro .headline { font-size: 32px; }"));
});

// ============================================================================
// 2. Strict Compile-Time Type-Checking
// ============================================================================

test("UNKNOWN_FILTER suggests closest valid filter name", () => {
  const res = S.compileSolid(`<p>{{ product.title | uppr }}</p>`);
  assert.equal(res.ok, false);
  const d = res.diagnostics.find((x) => x.code === "UNKNOWN_FILTER");
  assert.ok(d);
  assert.match(d.message, /Did you mean "upper"\?/);
  assert.equal(d.line, 1);

  const res2 = S.compileSolid(`<p>{{ product.price | mony }}</p>`);
  assert.equal(res2.ok, false);
  assert.match(res2.diagnostics[0].message, /Did you mean "money"\?/);
});

test("invalid section.settings.<key> against <solid-schema> reports UNKNOWN_SECTION_SETTING with line:col and suggestion", () => {
  const src = `<solid-schema>
{
  "name": "Hero",
  "settings": [
    { "id": "heading", "type": "text", "label": "Heading" },
    { "id": "subtext", "type": "text", "label": "Subtext" }
  ]
}
</solid-schema>
<h1>{{ section.settings.heading }}</h1>
<p>{{ section.settings.headng }}</p>`;
  const res = S.compileSolid(src);
  assert.equal(res.ok, false);
  const d = res.diagnostics.find((x) => x.code === "UNKNOWN_SECTION_SETTING");
  assert.ok(d);
  assert.match(d.message, /section\.settings\.headng/);
  assert.match(d.message, /Did you mean "heading"\?/);
  assert.ok(d.line >= 1);
  assert.ok(d.column >= 1);
});

test("invalid block.settings.<key> against block schemas reports UNKNOWN_BLOCK_SETTING (including type narrowing)", () => {
  const src = `<solid-schema>
{
  "name": "Slideshow",
  "settings": [],
  "blocks": [
    { "type": "slide", "name": "Slide", "settings": [{ "id": "title", "type": "text", "label": "Title" }] },
    { "type": "video", "name": "Video", "settings": [{ "id": "video_url", "type": "url", "label": "URL" }] }
  ]
}
</solid-schema>
<div v-for="block in section.blocks">
  <span v-if="block.type == 'slide'">{{ block.settings.video_url }}</span>
  <span>{{ block.settings.titl }}</span>
</div>`;
  const res = S.compileSolid(src);
  assert.equal(res.ok, false);
  const blockErrs = res.diagnostics.filter((x) => x.code === "UNKNOWN_BLOCK_SETTING");
  assert.equal(blockErrs.length, 2);
  assert.match(blockErrs[0].message, /for block type "slide"/);
  assert.match(blockErrs[1].message, /Did you mean "title"\?/);
});

test("standalone block template validates block.settings against schema.settings", () => {
  const src = `<solid-schema>
{ "name": "Badge", "settings": [{ "id": "label", "type": "text", "label": "Label" }] }
</solid-schema>
<span>{{ block.settings.labl }}</span>`;
  const res = S.compileSolid(src, { extraRoots: ["block", "app"], isBlockTemplate: true });
  assert.equal(res.ok, false);
  const d = res.diagnostics.find((x) => x.code === "UNKNOWN_BLOCK_SETTING");
  assert.ok(d);
  assert.match(d.message, /Did you mean "label"\?/);
});

test("unknown top-level object and unclosed tags report exact line:col diagnostics", () => {
  const r1 = S.compileSolid(`<div>\n  {{ prodct.title }}\n</div>`);
  assert.equal(r1.ok, false);
  const d1 = r1.diagnostics.find((x) => x.code === "UNKNOWN_ROOT");
  assert.ok(d1);
  assert.equal(d1.line, 2);
  assert.match(d1.message, /Did you mean "product"\?/);

  const r2 = S.compileSolid(`<div>\n  <section>\n    <p>Hello</p>\n</div>`);
  assert.equal(r2.ok, false);
  const d2 = r2.diagnostics.find((x) => x.code === "UNCLOSED_TAG");
  assert.ok(d2);
  assert.equal(d2.line, 2);
  assert.equal(d2.column, 3);
});

// ============================================================================
// 3. Metafields & Metaobjects Support
// ============================================================================

test("product, collection, shop, and customer metafields support .value, .type, direct output, and safe missing keys", () => {
  const tpl = [
    "{{ product.metafields.custom.fabric.value }}",
    "{{ product.metafields.custom.fabric.type }}",
    "{{ product.metafields.custom.fabric }}",
    "{{ collection.metafields.editorial.season.value }}",
    "{{ shop.metafields.brand.tagline.value }}",
    "{{ customer.metafields.loyalty.tier.value }}",
    "{{ product.metafields.custom.missing.value | default('N/A') }}",
    "{{ product.metafields.nope.missing | default('Safe') }}",
  ].join("|");

  const html = S.renderSolid(tpl, {
    product: {
      title: "Shirt",
      metafields: {
        custom: {
          fabric: { value: "100% Organic Linen", type: "single_line_text_field" },
        },
      },
    },
    collection: {
      title: "Summer",
      metafields: { editorial: { season: "SS26" } },
    },
    shop: {
      name: "Vendiac",
      metafields: { brand: { tagline: { value: "Built for speed", type: "single_line_text_field" } } },
    },
    customer: {
      first_name: "TK",
      metafields: { loyalty: { tier: { value: "Gold", type: "single_line_text_field" } } },
    },
  });

  assert.equal(
    html,
    "100% Organic Linen|single_line_text_field|100% Organic Linen|SS26|Built for speed|Gold|N/A|Safe"
  );
});

test("shop.metaobjects.<type>.values supports iteration, .value, .type, and nested field access", () => {
  const tpl = `<ul><li v-for="d in shop.metaobjects.designer.values" :data-handle="d.handle">{{ d.name.value }} ({{ d.name.type }}) - {{ d.studio.city }}</li></ul><p>{{ shop.metaobjects.designer.kobo.name.value }}</p>`;
  const html = S.renderSolid(tpl, {
    shop: {
      name: "Kobo",
      metaobjects: {
        designer: {
          values: [
            {
              handle: "kobo",
              name: { value: "Kenji Sato", type: "single_line_text_field" },
              studio: { city: "Kyoto" },
            },
            {
              handle: "sora",
              name: { value: "Sora Lin", type: "single_line_text_field" },
              studio: { city: "Bangkok" },
            },
          ],
        },
      },
    },
  });

  assert.ok(html.includes('<li data-handle="kobo">Kenji Sato (single_line_text_field) - Kyoto</li>'));
  assert.ok(html.includes('<li data-handle="sora">Sora Lin (single_line_text_field) - Bangkok</li>'));
  assert.ok(html.includes("<p>Kenji Sato</p>"));
});

test("metafield_text and metafield_tag format all metafield types and strictly escape XSS", () => {
  const ctx = {
    product: {
      metafields: {
        custom: {
          care: { value: "Hand wash cold\nDry flat", type: "multi_line_text_field" },
          materials: { value: ["Linen", "Cotton"], type: "list.single_line_text_field" },
          width: { value: { value: 42, unit: "cm" }, type: "dimension" },
          docs: { value: "https://vendiac.com/care", type: "url" },
          evil_url: { value: "javascript:alert(1)", type: "url" },
          xss: { value: '<script>alert("x")</script>', type: "single_line_text_field" },
          released: { value: "2026-12-20", type: "date" },
          rich: {
            type: "rich_text_field",
            value: {
              type: "root",
              children: [
                { type: "paragraph", children: [{ type: "text", value: "Pure ", bold: true }, { type: "text", value: "<craft>" }] },
              ],
            },
          },
        },
      },
    },
  };

  assert.equal(
    S.renderSolid("{{ product.metafields.custom.materials | metafield_text }}", ctx),
    "Linen, Cotton"
  );
  assert.equal(
    S.renderSolid("{{ product.metafields.custom.width | metafield_text }}", ctx),
    "42 cm"
  );
  assert.equal(
    S.renderSolid("{{ product.metafields.custom.missing | metafield_text }}", ctx),
    ""
  );

  // metafield_tag outputs safe escaped HTML
  assert.equal(
    S.renderSolid("{{ product.metafields.custom.care | metafield_tag }}", ctx),
    '<span class="metafield-multi_line_text_field">Hand wash cold<br>Dry flat</span>'
  );
  assert.equal(
    S.renderSolid("{{ product.metafields.custom.docs | metafield_tag }}", ctx),
    '<a class="metafield-url" href="https://vendiac.com/care">https://vendiac.com/care</a>'
  );
  assert.equal(
    S.renderSolid("{{ product.metafields.custom.evil_url | metafield_tag }}", ctx),
    ""
  );
  assert.equal(
    S.renderSolid("{{ product.metafields.custom.xss | metafield_tag }}", ctx),
    '<span class="metafield-single_line_text_field">&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;</span>'
  );
  assert.equal(
    S.renderSolid("{{ product.metafields.custom.released | metafield_tag }}", ctx),
    '<time class="metafield-date" datetime="2026-12-20">2026-12-20</time>'
  );
  assert.equal(
    S.renderSolid("{{ product.metafields.custom.rich | metafield_tag }}", ctx),
    '<div class="metafield-rich_text_field"><p><strong>Pure </strong>&lt;craft&gt;</p></div>'
  );
  assert.equal(
    S.renderSolid("{{ product.metafields.custom.materials | metafield_tag }}", ctx),
    '<ul class="metafield-list-single_line_text_field"><li><span class="metafield-single_line_text_field">Linen</span></li><li><span class="metafield-single_line_text_field">Cotton</span></li></ul>'
  );
});
