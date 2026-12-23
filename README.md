<p align="center"><img src="docs/assets/solid-logo-blue.png" alt="Vendiac Solid" width="120" height="120"></p>

# Vendiac Solid

**Vendiac Solid is Vendiac's TypeScript templating language for online store themes, created by VENDIAC COMPANY LIMITED.**

- Documentation and live playground: https://vendiac.github.io/solid/
- Learn Solid step by step: [Vendiac Study](https://vendiac.study/)
- Vendiac developer docs: [Vendiac Dev](https://vendiac.dev/)
- Build a store with Vendiac: [vendiac.com](https://vendiac.com/)

## Your first Solid template in 30 seconds

A `.solid` file is plain HTML plus `{{ }}` output, filters and attribute directives such as `v-if`, `v-for` and `v-let`. Save this as `sections/featured.solid`:

```html
<h2>{{ section.settings.heading }}</h2>
<p v-for="item in collection.products">{{ item.title }}: {{ item.price | money }}</p>
```

Paste it into the [browser playground](https://vendiac.github.io/solid/#playground) with this data to see it render, with no install and no account:

```json
{
  "collection": { "products": [{ "title": "Linen Shirt", "price": 4900 }] },
  "section": { "settings": { "heading": "Featured" } }
}
```

```html
<h2>Featured</h2>
<p>Linen Shirt: $49.00</p>
```

Vendiac Solid is open source under the MIT License. A `.solid` file is plain HTML plus `{{ }}` output, filters and attribute directives such as `v-if`, `v-for` and `v-let`. Solid 1.0 implements **189 commerce objects** (140 Liquid-compatible objects + 49 Vendiac-native) and **250 filters** (154 Liquid-compatible filters + 96 Vendiac-native), and its compiler checks every file before it renders.

Solid is standalone and open-source: you can write, compile and render Solid templates **without a Vendiac account or store**: in the browser playground, with the local CLI against mock store data, or from your own Node.js or browser code.

Documentation and live playground: **https://vendiac.github.io/solid/**

Community Discord: [Vendiac Discord](https://discord.com/invite/vendiac)

## Getting started

None of these three options needs an account, a store or a login.

### 1. Browser playground (nothing to install)

Open [vendiac.github.io/solid/#playground](https://vendiac.github.io/solid/#playground), edit the `.solid` template and the mock store data, and the output recompiles and renders as you type.

### 2. Local CLI (theme development on your computer)

Requires Node.js 20 or newer and Git. The CLI is in [`packages/cli`](packages/cli/README.md); `@vendiac/cli` is not published on the npm registry.

```bash
git clone https://github.com/Vendiac/solid.git
cd solid
npm ci
npm run build
cd packages/cli
npm ci
npm run build

node dist/cli.js --version
node dist/cli.js theme init my-theme                 # Atelier starter .solid theme
node dist/cli.js theme check --dir my-theme          # compile every .solid file, render every template with mock data
node dist/cli.js theme dev --dir my-theme            # live preview at http://127.0.0.1:9292
node dist/cli.js theme build --dir my-theme --out out  # static HTML for home, product, collection, cart, search
```

The mock store data is `packages/cli/mock/store.json`. Pass your own file with `--mock <file>`.

`vendiac theme pull` and `vendiac theme push` synchronize a theme with a live Vendiac Business store. They are optional, and Vendiac Business is currently invite-only during private development. Local development does not need them.

### 3. Node.js or browser project

`@vendiac/solid` is not published on the npm registry yet, so install it from GitHub (the `prepare` script builds it during install):

```bash
npm install github:Vendiac/solid
```

```js
import { compileSolid, renderSolid } from "@vendiac/solid";

const section = compileSolid("<h2>{{ section.settings.heading }}</h2>\n<p v-for=\"item in collection.products\">{{ item.title }}: {{ item.price | money }}</p>");
if (!section.ok) throw new Error(JSON.stringify(section.diagnostics));

console.log(renderSolid(section.compiled, {
  collection: { products: [{ title: "Linen Shirt", price: 4900 }] },
  section: { settings: { heading: "Featured" } },
}));
// <h2>Featured</h2>
// <p>Linen Shirt: $49.00</p>
```

In a browser page without a build step, load the browser build. It exposes the same API, including `compileSolid` and `renderSolid`, on `window.VendiacSolid`:

```html
<script src="https://vendiac.github.io/solid/assets/solid.browser.js"></script>
<script>
  const section = VendiacSolid.compileSolid("<p>{{ product.title | upper }}</p>");
  console.log(VendiacSolid.renderSolid(section.compiled, { product: { title: "Linen Shirt" } }));
  // <p>LINEN SHIRT</p>
</script>
```

### Optional: Vendiac Business stores

Vendiac Business stores also have a custom code layer (`sections/*.html`, `styles/*.css`, `scripts/*.js`) edited in the store admin's Code Editor and delivered with the `window.VendiacStore` storefront SDK. This package also validates those files (`checkPath`, `checkStoreFiles`), prepares sections for the storefront's strict Content Security Policy (`splitSection`, `buildBundle`) and models the SDK (`createStoreApi`). Vendiac Business is currently invite-only during private development, so none of this is needed to use the Solid language.

| Path | Type | Where it runs |
| --- | --- | --- |
| `sections/*.html` | Custom section | Mounted at the end of the page's main content. Inline scripts run from the store's script bundle. |
| `styles/*.css` | Custom CSS | Loaded from the page `<head>` on every storefront page. |
| `scripts/*.js` | Custom JavaScript | Loaded as a same-origin script on every storefront page. |

Rules for this optional Vendiac Business custom code layer only: lowercase file names, no subfolders, at most 200 KB per file, at most 60 files per store. These limits do not apply to standalone <code>.solid</code> themes or to the <code>.solid</code> compiler and CLI.

## API

| Export | Description |
| --- | --- |
| `compileSolid(source, options)` | Compiles a `.solid` template and returns compile diagnostics. |
| `renderSolid(compiled, context)` | Renders a compiled `.solid` template with template data. |
| `checkTheme(files)` | Compiles every `.solid` file of a theme. |
| `renderTheme(files, data, options)` | Renders a full theme page (layout + template) with store data. |
| `validPath(path)` | `true` when the path is a valid custom code path. |
| `kindOf(path)` | `"section"`, `"style"`, `"script"` or `null`. |
| `checkPath(path)` | Validation result with a readable reason. |
| `checkFile(file)` | Checks the path and the 200 KB size limit. |
| `checkStoreFiles(files)` | Checks the 60 file limit and duplicate paths. |
| `deliveryOrder(files)` | Enabled files in delivery order. |
| `splitSection(html)` | Separates section HTML from inline scripts. |
| `buildBundle(files)` | Combines CSS, JavaScript and prepared sections. |
| `createStoreApi(data)` | Builds the frozen `window.VendiacStore` object. |
| `formatMoney(minor, currency, lang)` | Formats a price in minor units. |
| `renderPreviewDocument(files, data)` | Renders a standalone preview document for custom code files. |
| `escapeHtml(value)` | Escapes text for safe HTML insertion. |

## Documentation

The Vendiac Solid 1.0 documentation is in [`docs/`](docs/index.html):

| Page | Contents |
| --- | --- |
| [Overview and playground](docs/index.html) | What Solid is, the three standalone ways to run it, the live `.solid` playground, the language overview and the `window.VendiacStore` SDK. |
| [Reference](docs/reference/index.html) | All 12 attribute directives and 4 structural tags, 250 filters (154 Liquid-compatible + 96 Vendiac-native), 18 operators with precedence, 189 commerce objects (140 Liquid-compatible + 49 Vendiac-native), and 24 `<solid-schema>` setting types. |
| [Language specification](docs/spec.md) ([HTML](docs/spec.html)) | `v-let`, comments, variable scope, whitespace, escaping, scoped section CSS, compile-time checks, CLI workflow and versioning policy. |
| [Migrate from Liquid](docs/migration-from-liquid.md) ([HTML](docs/migration-from-liquid.html)) | Side-by-side mapping and a Product Rail section in Liquid and Vendiac Solid. |
| [Render benchmark](docs/benchmark.html) | Recorded results of `npm run bench`. |

Markdown copies of the reference pages are in [`docs/reference/`](docs/reference/). A plain-text summary for tools and AI assistants is in [`docs/llms.txt`](docs/llms.txt).

## Benchmark

```bash
npm run bench
```

`benchmarks/render-bench.mjs` measures warm compile and render latency (median, p95, p99 and operations per second) of real sections from `themes/atelier-solid` and `themes/monolith-solid` over 2,000 iterations, and prints the Node version and hardware. Recorded output: [`benchmarks/results.txt`](benchmarks/results.txt).

The reference pages are generated from the engine's own registries by `scripts/gen-reference-*.mjs`, which fail if a documented item is missing from, or not present in, the engine.

## Develop

```bash
npm ci
npm test
```

`npm test` compiles the TypeScript, builds `docs/assets/solid.browser.js` and runs the test suite with Node's built-in test runner. CLI tests: `npm test --prefix packages/cli`.

The `docs/` folder is published with GitHub Pages at https://vendiac.github.io/solid/.

## Examples

`examples/` contains the Featured Product Rail starter section and the custom CSS and JavaScript examples for the Vendiac Business custom code layer. `themes/` contains the Atelier and Monolith `.solid` themes.

## License

[MIT](LICENSE) © 2026 VENDIAC COMPANY LIMITED
