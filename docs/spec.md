# Vendiac Solid 1.0 language specification

Solid is an open-source template language created by Vendiac for storefront themes. This specification describes Vendiac Solid 1.0 as implemented by the reference engine `@vendiac/solid` (`compileSolid`, `renderSolid`, `checkTheme`) and the `@vendiac/cli` command-line tool. Every example in this document was compiled and rendered with that engine.

## 1. Files and document structure

A Vendiac Solid theme is a folder of files:

| Folder | Contents |
|---|---|
| `layout/*.solid` | Page layouts. `layout/theme.solid` is required and must contain `<v-slot name="content" />`. |
| `templates/*.json` or `templates/*.solid` | Page templates: `home`, `product`, `collection`, `cart`, `search`. JSON templates list section instances, their order and blocks. |
| `sections/*.solid` | Sections that merchants add, reorder and configure in the Theme Editor. |
| `snippets/*.solid`, `components/*.solid` | Reusable partials rendered with `<v-import>`. |
| `blocks/*.solid` | Theme block templates. |
| `styles/*.css`, `scripts/*.js` | Theme-wide CSS and JavaScript. |
| `locales/*.json` | Translation dictionaries used by the `t` filter. |
| `assets/**` | Static assets (images, fonts, CSS, JS, JSON), nested up to 4 folders. |
| `theme.json` | Theme metadata, including `"solid_version": "1.0"`. |

File names are lower-case. A `.solid` file is HTML plus `{{ expression }}` output, attribute directives, dynamic `:attribute` bindings and at most one `<solid-schema>` block.

## 2. Output expressions

`{{ expression }}` evaluates the expression and writes the result as escaped text. `null`, `undefined`, arrays and objects produce no text; print them with `json` or loop over arrays with `v-for`. Inside an HTML attribute value, `{{ }}` is literal text: use a dynamic attribute instead (`:href="product.url"`).

```solid
<h1>{{ product.title }}</h1>
<a :href="product.url">{{ product.title }}</a>
```

### Grouping and operator precedence

Expressions (in `{{ }}`, `v-if`, `v-else-if`, `v-let`, `v-for` lists, `v-switch`, `v-case` and dynamic attributes) share one grammar. Parentheses `( )` group sub-expressions and override precedence, for example `v-if="(a || b) && !c"` or `{{ (price - discount) * qty }}`. Liquid has no parentheses and evaluates chained `and`/`or` right to left; Solid evaluates operators of the same precedence left to right (the ternary is right-associative).

Precedence from tightest to loosest:

| Precedence | Operators | Associativity | Semantics |
|---|---|---|---|
| 1 (tightest) | `( )`, `.`, `[]` | left | Grouping; property access; index access by number or computed key. |
| 2 | `\|` | left | Filter pipe. Binds tighter than `+`, `-`, `*`, `/` — so `"a" + "b" \| upper` evaluates to `"aB"`; group with `("a" + "b") \| upper` to get `"AB"`. |
| 3 | `!`, unary `-`, unary `+` | right | Logical not (true when the operand is falsy); numeric negation. |
| 4 | `*`, `/`, `%` | left | Multiply, divide (keeps decimals; division by zero returns 0), remainder (modulo by zero returns 0). |
| 5 | `+`, `-` | left | Add and subtract numbers; `+` joins text when either side is a string. |
| 6 | `<`, `<=`, `>`, `>=`, `in` | left | Numeric comparisons (both sides converted to numbers). `in` is true when the left value is in the right array (strict `===` equality), a substring of the right string, or a key of the right object. |
| 7 | `==`, `!=` | left | Strict equality with no type coercion: `2500 == '2500'` is `false`, `2500 == 2500` is `true`. `null` and undefined are equal to each other. |
| 8 | `&&` | left | Returns the left value when it is falsy, otherwise the right value (short-circuit). |
| 9 | `\|\|` | left | Returns the left value when it is truthy, otherwise the right value (short-circuit). |
| 10 | `??` | left | Returns the right value only when the left is `null` or undefined; keeps `0`, `false` and `''`. |
| 11 (loosest) | `?:` | right | `condition ? value_if_true : value_if_false`. |

Examples, rendered by the reference engine:

| Expression | Result |
|---|---|
| `{{ (1 + 2) * 3 }}` | `9` |
| `{{ 1 + 2 * 3 }}` | `7` |
| `<p v-if="(false \|\| true) && !false">y</p>` | `<p>y</p>` |
| `{{ (product.price - 500) * 2 }}` with `product.price` = 2500 | `4000` |
| `{{ 2500 == '2500' }}` / `{{ 2500 == 2500 }}` | `false` / `true` |
| `{{ 'a' + 'b' \| upper }}` / `{{ ('a' + 'b') \| upper }}` | `aB` / `AB` |

The [operators reference](reference/operators.html) lists every operator with more examples.

## 3. Local bindings with `v-let`

`v-let` declares local variables on an element:

```solid
<div v-let="on_sale = product.compare_at_price > product.price; saved = product.price | discount_percent(product.compare_at_price)">
  <p>{{ product.title }}</p>
  <p v-if="on_sale">Save {{ saved }}%</p>
</div>
```

Output:

```html
<div>
  <p>Linen shirt</p>
  <p>Save 38%</p>
</div>
```

Rules:

- Syntax: `v-let="name = expression"`. Several bindings are separated by `;` and evaluated left to right, so a later binding can use an earlier one.
- A name must be an identifier (`[a-zA-Z_][a-zA-Z0-9_]*`). `true`, `false`, `null`, `in`, `__proto__`, `prototype` and `constructor` are rejected with `INVALID_DIRECTIVE`.
- Scope: the bindings are visible on the element that carries `v-let` (including its other directives, such as `v-if`) and in its descendants. They are not visible in following siblings or ancestors. Using a binding outside its element is an `UNKNOWN_ROOT` compile error.
- A local can shadow a root object inside its element; outside the element the root keeps its value.
- `v-let` works together with `v-for`: on the same element the loop variable is visible to the `v-let` bindings.
- `v-let` replaces Liquid's `{% assign %}` and `{% capture %}` has no direct equivalent.

## 4. Comments

Vendiac Solid uses standard HTML comments: `<!-- ... -->`. The compiler removes them completely, including multi-line comments, so they never appear in the rendered HTML. An unclosed comment is a `SYNTAX_ERROR`.

```solid
<!-- Shown only to theme developers -->
<p>Hi</p>
```

Output:

```html

<p>Hi</p>
```

There is no separate Solid comment syntax. Liquid-style `{% comment %}` blocks and `{# ... #}` are not comments: `{% ... %}` is not Solid syntax, and `{# x #}` is rendered as literal text. CSS comments (`/* ... */`) inside `<style>` and JSON have no comments inside `<solid-schema>` (JSON does not allow them).

## 5. Variable scoping

| Where | Visible roots and variables |
|---|---|
| Layout (`layout/theme.solid`) | All 189 allowed roots (140 Liquid-compatible objects + 49 Vendiac-native commerce objects). The template body is inserted at `<v-slot name="content" />`. |
| Template (`templates/*.json`, `templates/*.solid`) | All allowed roots. The template's `page.template` identifies the page. |
| Section (`sections/*.solid`) | All allowed roots. `section.settings` holds the resolved settings for this section instance, `section.blocks` its blocks, `section.id` its instance id. |
| Block | Inside `v-for="block in section.blocks"`, the loop variable is the block (`block.type`, `block.id`, `block.settings`). A `blocks/*.solid` template reads its own `block` root and `app`. |
| Snippet, component or imported section (`<v-import>`) | Receives `store`, `request`, `page`, `cart`, `customer`, `product`, `collection`, `collections`, `products` and the other commerce objects from the parent, plus its own props. It does **not** receive the parent's `v-let` locals or `v-for` variables, so pass them as props. `section.settings` is the imported file's own saved settings when available. |
| `v-for` | The item variable and optional index variable exist only inside the repeated element. |
| `v-let` | Bindings exist only on the element and its descendants. |
| `v-paginate` | Defines `paginate` inside the element. |
| `v-form` | Defines `form` inside the element. |

Props must be declared in the component's schema to be accepted as roots when the component is checked on its own:

```solid
<solid-schema>
{ "name": "Product card", "props": ["item"] }
</solid-schema>
<article>{{ item.title }}</article>
```

```solid
<v-import name="product-card" :item="product" />
```

Imports can nest at most 8 levels (`IMPORT_DEPTH`). A missing component is `MISSING_COMPONENT`; a component that imports itself directly or indirectly is `IMPORT_CYCLE`.

## 6. Whitespace

Vendiac Solid keeps the whitespace you write. Text nodes, including line breaks and indentation, are copied to the output unchanged, except for HTML comments, which are removed together with their content.

Because directives are attributes, a directive never occupies a line of its own. There are no `{% %}` lines that render as empty lines, which is the usual source of stray blank lines in Liquid.

Whitespace that surrounds an element is still part of the template, with one exception for skipped branches. When a `v-if` / `v-else-if` / `v-else` chain renders nothing, and the chain sits alone on its line, that whole line is removed from the output, including its indentation and its line break. This applies to a chain wrapped in `v-let`, `v-for`, `v-cache`, `v-paginate` or `v-form` as well. Inline spacing is never changed: if the skipped element shares its line with other content, or has text on the same line after it, the surrounding spaces stay exactly as written. Inside `<pre>`, `<textarea>` and `<style>` no lines are removed. Blank lines that you write yourself are kept.

```solid
<div>
  <p v-if="false">x</p>
  <p>shown</p>
</div>
```

Output:

```html
<div>
  <p>shown</p>
</div>
```

Inline, the spaces around the skipped element stay:

```solid
<p>a <b v-if="false">x</b> c</p>
```

Output:

```html
<p>a  c</p>
```

The `<solid-schema>` block is removed from the output together with the line break and any blank lines immediately after `</solid-schema>`. When the schema starts the file (only whitespace before it), that leading whitespace is removed too, so a file that starts with a schema never starts its output with blank lines. Internally the removed text is replaced by an HTML comment that holds the same number of line breaks, so line and column numbers in diagnostics still point at the original source. Whitespace elsewhere follows the rules above. Repeated items from `v-for` are written one after another without the whitespace that follows the element in the source.

```solid
<solid-schema>
{ "name": "Rail" }
</solid-schema>

<section>x</section>
```

Output:

```html
<section>x</section>
```

## 7. Escaping and security

### HTML text

Every `{{ }}` output is escaped automatically: `&`, `<`, `>`, `"` and `'` become `&amp;`, `&lt;`, `&gt;`, `&quot;` and `&#39;`. Only values that the engine itself marks as trusted HTML are written unescaped: HTML-building filters (for example `newline_to_br`, `escape`, `escape_once`, `t`, `image_tag`, `stylesheet_tag`, `script_tag`, `metafield_tag`, `markdown` and `sanitize_html`) and HTML objects such as `powered_by_link` and `content_for_header`. These filters escape the dynamic values they insert. Template authors cannot mark arbitrary strings as trusted, and there is no directive that outputs raw HTML.

### HTML attributes

Dynamic attribute values (`:title="..."`, `:data-x="..."`, `:href="..."`) are escaped the same way (`&`, `<`, `>`, `"` and `'` become entities), so a value cannot close the attribute or inject markup or event handlers. Static attribute values are escaped on output too. Because dynamic values are written with `escapeHtml`, existing entities in a value are escaped again (`&amp;` becomes `&amp;amp;`), so an entity-encoded `javascript:` stays literal text. A dynamic attribute whose value is `null`, `undefined` or `false` is omitted; boolean attributes are written only when truthy.

```solid
<p :title="product.title">x</p>
```

With `product.title` = `a"b<c&d`, output:

```html
<p title="a&quot;b&lt;c&amp;d">x</p>
```

### `<script>` contexts and `json`

Literal `<script>` tags are not allowed in `.solid` files: the compiler rejects them with `FORBIDDEN_SCRIPT`, and storefront JavaScript belongs in `scripts/*.js`. There is therefore no inline script context in which template output could be interpreted as JavaScript. To load JavaScript, use the `script_tag` filter, which writes an external `<script src="...">` tag. To pass data to JavaScript, put JSON in an attribute or element, where the `json` filter output is escaped like any other text:

```solid
<div :data-product="product | json"></div>
```

### URLs, event handlers and paths

- URL attributes are `href`, `src`, `action`, `formaction`, `poster`, `xlink:href`, `srcdoc`, `srcset`, `imagesrcset`, `ping`, `cite`, `background` and `data`. Before checking, control characters, spaces and DEL are removed and the value is lower-cased, so `JaVaScRiPt:`, leading spaces and embedded tabs or newlines are caught too.
- `javascript:`, `vbscript:` and `data:` URLs are blocked. The only `data:` URLs allowed are safe raster images (`data:image/png`, `data:image/jpeg`, `data:image/webp`, `data:image/gif`, `data:image/avif`); `data:image/svg+xml`, `data:text/html` and other `data:` types are blocked. In `srcset` and `imagesrcset` every candidate is checked.
- A literal dangerous URL in a static URL attribute is a compile error (`FORBIDDEN_URL`). A dynamic URL attribute (for example `:href="user_value"`) whose evaluated value is dangerous renders as an empty attribute, for example `<a href="">`.
- Inline event attributes (`onclick`, `:onclick`, any `on*` attribute) are compile errors (`FORBIDDEN_ATTR`) for strict Content Security Policy.
- Access to `__proto__`, `prototype` or `constructor` is a compile error (`FORBIDDEN_PATH`).

### App block sanitization

HTML from third-party app blocks, rendered at `<v-slot>` insertion points, is sanitized and confined to its wrapper (`<div class="vx-app-block" data-app-block-id="...">` or the registered-block wrapper). The sanitizer removes `script`, `iframe`, `object`, `embed`, `style`, `template`, `noscript`, `svg`, `math` and similar elements with their content, removes `link`, `meta` and `base`, drops inline event handlers and dangerous URLs (including `data:` URLs other than safe raster images), removes unsafe inline styles, drops stray or mismatched closing tags and closes every open tag. App block HTML is limited to 64 KB. One app block cannot escape its wrapper or change the markup around it. App block `.solid` templates are compiled with `block` and `app` roots and their rendered output goes through the same sanitizer.

## 8. Scoped section CSS

A `<style>` block inside a section (`section.file` starts with `sections/`, or the section has an id and no file) is automatically scoped to that section's wrapper `#vendiac-section-<id>`. The theme renderer wraps every section in `<div id="vendiac-section-<id>" class="vendiac-section">`. `<style>` in layouts, snippets and blocks is not scoped unless it has a `scoped` attribute and a section id.

```solid
<style>
.card { color: red; }
.card:hover, .card:focus { color: blue; }
@media (min-width: 750px) { .card { color: green; } }
:scope { padding: 0; }
:root { --brand: #000; }
:global(.dark) .card { color: #fff; }
@keyframes fade { from { opacity: 0; } }
</style>
```

Scoped output for section id `hero`:

```css
#vendiac-section-hero .card { color: red; }
#vendiac-section-hero .card:hover, #vendiac-section-hero .card:focus { color: blue; }
@media (min-width: 750px) { #vendiac-section-hero .card { color: green; } }
#vendiac-section-hero { padding: 0; }
:root { --brand: #000; }
.dark #vendiac-section-hero .card { color: #fff; }
@keyframes fade { from { opacity: 0; } }
```

- Every selector in a selector list is prefixed.
- Rules inside `@media`, `@supports`, `@container` and `@layer` are scoped recursively.
- `@keyframes`, `@font-face`, `@page`, `@property`, `@counter-style` and statement at-rules such as `@import` are left unchanged.
- `:scope` targets the section wrapper itself.
- `:root` is not prefixed, so theme tokens can be declared.
- `:global(...)` opts out: `:global(.dark) .card` becomes `.dark #vendiac-section-hero .card`, and `:global(.x)` alone stays `.x`.
- A selector already starting with the scope selector is not prefixed twice.

## 9. Strict compile-time checks

`compileSolid` validates every file before it renders, and `vendiac theme check` runs it on every `.solid` file in a theme and then renders every template with mock data. Diagnostics carry `path:line:column`, a code and, where possible, a closest-match suggestion.

| Code | Meaning |
|---|---|
| `UNKNOWN_FILTER` | A filter that is not one of the 250 implemented filters (154 Liquid-compatible + 96 Vendiac-native, plus the Liquid `handle` alias — 251 accepted names total). |
| `UNKNOWN_ROOT` | A root identifier that is not an allowed root, local, loop variable or declared prop. |
| `UNKNOWN_SECTION_SETTING` | `section.settings.<key>` that is not declared in the file's `<solid-schema>`. |
| `UNKNOWN_BLOCK_SETTING` | `block.settings.<key>` that is not declared for that block type. Inside `v-if="block.type == '...'"` or `v-case="'...'"` the check narrows to that block type. |
| `UNCLOSED_TAG` | An element that is never closed, reported at the opening tag. |
| `SYNTAX_ERROR` | Malformed markup or expressions, unexpected closing tags, unclosed comments or interpolations. |
| `INVALID_DIRECTIVE` | Malformed directive syntax, misplaced `v-else`, `v-cache-ttl` without `v-cache`, invalid `v-let` names. |
| `INVALID_SCHEMA` | Invalid JSON, duplicate or missing ids, unknown setting types, defaults that do not match their type, more than one `<solid-schema>`. |
| `FORBIDDEN_SCRIPT`, `FORBIDDEN_ATTR`, `FORBIDDEN_URL`, `FORBIDDEN_PATH` | Security rules from section 7. |
| `MISSING_COMPONENT`, `IMPORT_CYCLE`, `IMPORT_DEPTH` | `<v-import>` problems. |

```text
[error] UNKNOWN_ROOT L1:3 Unknown root namespace "prodcut". Did you mean "product"?
[error] UNKNOWN_FILTER L2:19 Unknown filter "upcse". Did you mean "upcase"?
[error] UNKNOWN_SECTION_SETTING L2:7 Unknown section setting "section.settings.heding" (not in <solid-schema>). Did you mean "heading"?
[error] SYNTAX_ERROR L3:1 Unexpected closing tag </div>.
[error] UNCLOSED_TAG L2:3 Unclosed tag <p>.
[error] UNCLOSED_TAG L1:1 Unclosed tag <div>.
```

Setting checks run only when the file has a `<solid-schema>`. A file with any error does not compile.

## 10. Local CLI workflow

The CLI lives in `packages/cli` of the [Vendiac/solid](https://github.com/Vendiac/solid) repository. `@vendiac/cli` is not published on the npm registry, so build it from a clone and run it with `node dist/cli.js` (shown as `vendiac` below):

```bash
git clone https://github.com/Vendiac/solid.git
cd solid
npm ci
npm run build
cd packages/cli
npm ci
npm run build
node dist/cli.js theme init my-theme
node dist/cli.js theme check --dir my-theme
node dist/cli.js theme dev --dir my-theme
node dist/cli.js theme build --dir my-theme
```

`theme init`, `theme check`, `theme dev` and `theme build` work entirely locally with mock store JSON and need no Vendiac account.

`@vendiac/cli` (Version 1.0) provides the `vendiac` command:

```text
vendiac theme init [dir] [--force]        Create the Atelier starter .solid theme (default: current folder)
vendiac theme check [--dir dir]           Compile every .solid file and render all templates with mock data
vendiac theme dev [--dir dir] [--port n] [--mock file] [--no-reload]
                                          Local live-preview server (default http://127.0.0.1:9292)
vendiac theme build [--dir dir] [--out dir] [--mock file]
                                          Build static HTML for every template into dist/ (default)
vendiac theme pull [--dir dir] --store <store> --token <token> [--host url] [--dry-run] [--only glob] [--ignore glob]
                                          Pull theme files from a live Vendiac store
vendiac theme push [--dir dir] --store <store> --token <token> [--host url] [--dry-run] [--only glob] [--ignore glob]
                                          Push valid theme files to a live Vendiac store
vendiac --version
vendiac --help
```

- `vendiac theme dev` renders the theme with mock store JSON on every request, so edits show on reload without deploying.
- `vendiac theme check` exits with code 1 when any file has an error, which makes it suitable for CI. Theme files can live in Git like any other source.
- `vendiac theme pull` and `vendiac theme push` synchronize with a live Vendiac Business store and are optional. Vendiac Business is currently invite-only during private development, so local development uses `theme dev`, `theme check` and `theme build` instead. `--dry-run` prints the added, updated and deleted files without changing anything; `--only` and `--ignore` take glob patterns. Binary assets are transferred as bytes.

Checked themes in this repository:

```text
Theme OK: 12 .solid files checked, all templates render.   (themes/atelier-solid)
Theme OK: 19 .solid files checked, all templates render.   (themes/monolith-solid)
```

## 11. Limits

| Limit | Value |
|---|---|
| Loop iterations per `v-for` | 500 |
| `<v-import>` nesting depth | 8 |
| `<solid-schema>` blocks per file | 1 |
| Nested schema blocks | 4 levels |
| `max_blocks` | 1 to 50 |
| Sections per `?sections=` request | 5 |
| App block HTML | 64 KB |
| Vendiac Business custom code layer only (`sections/*.html`, `styles/*.css`, `scripts/*.js`) | 60 files per store, 200 KB each, 50 saved versions per file |

The 60-file limit applies only to the optional custom code layer of a Vendiac Business store (invite-only during private development). It is not a limit of the standalone `.solid` language, compiler or CLI: a `.solid` theme is a folder of files checked with `vendiac theme check`, and the standalone engine does not count theme files against 60.

## 12. Versioning and compatibility policy

- The language version is `1.0` (`SOLID_LANGUAGE_VERSION`). Theme files declare it with `"solid_version": "1.0"` in `theme.json`.
- Within 1.x, existing valid templates keep rendering the same way. New directives, filters, objects and setting types may be added, but existing names keep their meaning.
- A change that would alter the output of a valid 1.0 template, or make it invalid, is only made in a new major version, announced in the changelog with a migration guide.
- Deprecations are reported as warnings by `vendiac theme check` for at least one minor release before removal in a major release.
- Security fixes may reject templates that were only valid because they relied on unsafe markup.
- Unknown directive-like attributes (`v-*` names that are not directives) are currently kept as plain HTML attributes; do not rely on this.

## 13. Grammar summary

```text
template    := ( schema )? node*
schema      := "<solid-schema>" json "</solid-schema>"
node        := text | "{{" expression "}}" | comment | element
comment     := "<!--" any "-->"
element     := "<" name attribute* "/"? ">" node* "</" name ">"
attribute   := directive | ":" name "=" quoted-expression | name ( "=" value )?
directive   := "v-if" | "v-else-if" | "v-else" | "v-for" | "v-let" | "v-switch" | "v-case"
             | "v-default" | "v-paginate" | "v-form" | "v-cache" | "v-cache-ttl"
expression  := ternary
ternary     := nullish ( "?" ternary ":" ternary )?
nullish     := or ( "??" or )*
or          := and ( "||" and )*
and         := equality ( "&&" equality )*
equality    := comparison ( ( "==" | "!=" ) comparison )*
comparison  := additive ( ( "<" | "<=" | ">" | ">=" | "in" ) additive )*
additive    := multiplicative ( ( "+" | "-" ) multiplicative )*
multiplicative := unary ( ( "*" | "/" | "%" ) unary )*
unary       := ( "!" | "-" | "+" ) unary | filtered
filtered    := postfix ( "|" filter-name arguments? )*
postfix     := primary ( "." name | "[" expression "]" )*
primary     := literal | path | "(" expression ")"
```

`primary` includes `"(" expression ")"`, so parentheses can group any sub-expression at any depth. See [Grouping and operator precedence](#grouping-and-operator-precedence).

See the [reference](reference/index.html) for every directive, filter, operator, object and setting type, and the [migration guide](migration-from-liquid.html) for Liquid equivalents.
