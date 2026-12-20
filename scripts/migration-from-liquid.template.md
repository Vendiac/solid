# Migrate from Liquid to Vendiac Solid 1.0

Solid is an open-source template language created by Vendiac for storefront themes. If you know Liquid, most Vendiac Solid concepts are familiar: output with `{{ }}`, filters with `|`, sections with schemas, blocks, snippets, locales and JSON templates. The main differences are that logic is written as HTML attributes instead of `{% %}` tags, output is escaped automatically, expressions support parentheses, ternary and null coalescing, and files are checked at compile time.

The Vendiac Solid examples in this guide were compiled and rendered with `@vendiac/solid`. The Liquid examples follow standard Liquid syntax.

## Tags and directives

| Liquid | Vendiac Solid | Notes |
|---|---|---|
| `{{ product.title }}` | `{{ product.title }}` | Solid escapes output automatically. |
| `href="{{ product.url }}"` | `:href="product.url"` | `{{ }}` inside an attribute value is literal text in Solid; use the `:` dynamic attribute. |
| `{% if x %}…{% elsif y %}…{% else %}…{% endif %}` | `<p v-if="x">…</p>` `<p v-else-if="y">…</p>` `<p v-else>…</p>` | Branches are sibling elements. |
| `{% unless x %}` | `v-if="!x"` or `v-if="x == false"` | No `unless` directive. |
| `{% for item in list %}…{% endfor %}` | `<li v-for="item in list">…</li>` | Only arrays iterate. |
| `{% for item in list %}{{ forloop.index0 }}` | `<li v-for="(item, i) in list">{{ i }}` | The index is zero-based. Solid also supports the `forloop` object inside `v-for` (`forloop.index`, `forloop.index0`, `forloop.first`, `forloop.last`, `forloop.length`, `forloop.rindex`). |
| `{% for i in (1..3) %}` | not available | Loop over an array from data. |
| `{% break %}`, `{% continue %}` | not available | Filter the list first with `where` or `reject`. |
| `{% assign x = y %}` | `v-let="x = y"` | Scoped to the element and its descendants. |
| `{% capture x %}…{% endcapture %}` | not available | Build strings with `+` and filters. |
| `{% case x %}{% when a %}…{% endcase %}` | `<div v-switch="x"><p v-case="a">…</p><p v-default>…</p></div>` | |
| `{% render 'card', item: product %}` | `<v-import name="card" :item="product" />` | Looks up `snippets/card.solid`, `components/card.solid` or `sections/card.solid`. |
| `{% include 'card' %}` | `<v-import name="card" />` | |
| `{% section 'hero' %}` | `<v-import name="hero" />` | |
| `{% sections 'group' %}` | JSON templates (`templates/*.json`) | Section order is defined in the JSON template. |
| `{% comment %}…{% endcomment %}` | `<!-- … -->` | HTML comments are removed from the output. |
| `{% raw %}…{% endraw %}` | not available | |
| `{% paginate list by 12 %}…{% endpaginate %}` | `<div v-paginate="list by 12">…</div>` | Defines `paginate` inside the element. |
| `{% form 'product', product %}` | `<div v-form="'product'">…</div>` | Defines `form` inside the element. |
| `{% liquid … %}` | not needed | Logic lives on elements. |
| `{% style %}` / `{% stylesheet %}` | `<style>…</style>` | Scoped automatically inside sections. |
| `{% javascript %}` | `scripts/*.js` | `<script>` tags are rejected in `.solid` files. |
| `{% schema %}…{% endschema %}` | `<solid-schema>…</solid-schema>` | |
| `{% for block in section.blocks %}{% render block %}` | `<v-for>` over `section.blocks`, or `<v-slot>` for app blocks | App blocks are inserted at `<v-slot name="app-blocks" />`. |
| `{%- … -%}` whitespace trimming | not needed | Directives are attributes and add no lines. See [whitespace](spec.html#6-whitespace). |

## Filters

| Liquid | Vendiac Solid | Notes |
|---|---|---|
| `upcase` | `upper` | |
| `downcase` | `lower` | |
| `capitalize` | `capitalize` | |
| `strip`, `lstrip`, `rstrip` | `strip` (or `trim`), `lstrip`, `rstrip` | |
| `append`, `prepend` | `append`, `prepend` | |
| `replace`, `replace_first`, `remove`, `remove_first` | same names | |
| `split`, `slice` | `split`, `slice` | |
| `truncate`, `truncatewords` | `truncate`, `truncatewords` | |
| `strip_html`, `newline_to_br`, `escape` | same names | |
| `handle`, `handleize` | `handleize` | |
| `url_encode`, `url_decode` | same names | |
| `size` | `size` or `length` | |
| `first`, `last`, `join`, `reverse` | same names | |
| `sort`, `sort_natural` | `sort`, `sort_natural` | |
| `where`, `map`, `uniq`, `compact`, `concat` | same names | |
| `plus`, `minus`, `times`, `divided_by`, `modulo` | same names | `divided_by` keeps decimals in Solid. |
| `round`, `ceil`, `floor`, `abs`, `at_least`, `at_most` | same names | |
| `money`, `money_with_currency`, `money_without_trailing_zeros` | same names | Integer inputs are minor units (cents). |
| `date: '%B %d, %Y'` | `date: '%B %d, %Y'` or `date('MMMM DD, YYYY')` | Solid supports both strftime (`%B %d, %Y`, `%Y-%m-%d`) and token (`MMMM DD, YYYY`, `DD/MM/YYYY`) formats in UTC. |
| `default` | `default` | |
| `t` | `t` | |
| `json` | `json` | |
| `image_url`, `image_tag` | `image_url`, `image_tag` | `image_tag` builds `srcset` itself. |
| `asset_url`, `stylesheet_tag`, `script_tag` | same names | |
| `metafield_tag`, `metafield_text` | same names | |
| `escape_once`, `strip_newlines`, `camelize`, `sum` | same names | All four are implemented. Output is escaped automatically, so `escape_once` is usually not needed. |

Liquid filter arguments use a colon (`truncate: 12`); Solid accepts both the colon form (`truncate: 12`) and parentheses (`truncate(12)`).

## Operators

| Liquid | Vendiac Solid |
|---|---|
| `==`, `!=`, `<`, `<=`, `>`, `>=` | same |
| `and` | `&&` |
| `or` | `\|\|` |
| `contains` | `in` (operands reversed: `'sale' in product.tags`) |
| no grouping | `( )` |
| no ternary | `cond ? a : b` |
| no null coalescing | `a ?? b` |
| no arithmetic in output | `+`, `-`, `*`, `/`, `%` |
| no logical not | `!` |

## Objects

| Liquid | Vendiac Solid |
|---|---|
| `shop` | `shop` (and `store`) |
| `settings` | `settings` |
| `product`, `collection`, `collections` | same, plus `products` and `all_products` |
| `cart`, `customer` | same |
| `pages`, `blogs`, `articles`, `blog`, `article` | same |
| `linklists` | `linklists` |
| `request`, `routes`, `template` | same |
| `localization` | `localization`, `markets` |
| `recommendations` | `recommendations` |
| `search` | `search` |
| `section`, `block` | same |
| `paginate`, `form` | same, defined by `v-paginate` and `v-form` |
| `theme` | `theme` |
| metafields on objects | `product.metafields`, `shop.metafields`, `metafields` |
| `metaobjects` | `metaobjects`, `shop.metaobjects` |
| `content_for_header`, `content_for_layout` | `<v-slot name="head" />`, `<v-slot name="content" />` in the layout |
| `canonical_url`, `powered_by_link` | same names | `powered_by_link` returns trusted HTML and is written unescaped. |

All 189 objects (140 Liquid-compatible + 49 Vendiac-native) are listed in the [objects reference](reference/objects.html), and all 250 filters (154 Liquid-compatible + 96 Vendiac-native) in the [filter reference](reference/filters.html). Every Liquid filter and object named in this guide was checked against those registries.

## Theme structure

| Liquid theme | Vendiac Solid |
|---|---|
| `layout/theme.liquid` | `layout/theme.solid` |
| `templates/*.json`, `templates/*.liquid` | `templates/*.json`, `templates/*.solid` |
| `sections/*.liquid` | `sections/*.solid` |
| `snippets/*.liquid` | `snippets/*.solid` |
| `blocks/*.liquid` | `blocks/*.solid` |
| `assets/*` | `assets/**`, `styles/*.css`, `scripts/*.js` |
| `config/settings_schema.json`, `config/settings_data.json` | theme settings exposed as `settings` |
| `locales/*.json` | `locales/*.json` |

## Schema

| Liquid | Vendiac Solid |
|---|---|
| `{% schema %} { "name": … } {% endschema %}` | `<solid-schema> { "name": … } </solid-schema>` |
| Setting types `text`, `textarea`, `richtext`, `number`, `range`, `checkbox`, `color`, `image_picker`, `url`, `select`, `product`, `collection`, `font_picker`, `video`, `video_url`, `html`, `header`, `paragraph`, `blog`, `article`, `page`, `link_list`, `color_scheme` | Same names are supported (plus `image`, an alias-style image setting). See [setting types](reference/schema.html). |
| `blocks`, `@app`, `@theme`, `presets`, `max_blocks`, `enabled_on`, `disabled_on` | Same keys. |
| Schema defaults are not type-checked by Liquid | A default that does not match its type is a compile error. |

## Section rendering and CSS

| Liquid theme | Vendiac Solid |
|---|---|
| Section wrapper `id="<platform>-section-{{ section.id }}"` | `id="vendiac-section-<id>"` |
| Scope CSS by hand with a `#<platform>-section-{{ section.id }}` prefix | `<style>` in a section is scoped automatically |
| Section Rendering API `?sections=` | `renderThemeSections` (at most 5 sections per request) |

## CLI

The Vendiac CLI is in `packages/cli` of the repository and runs locally with mock store data. See [Getting started](index.html#getting-started) for the clone and build commands.

| Liquid theme CLI | Vendiac CLI |
|---|---|
| `theme init` | `vendiac theme init` |
| `theme check` | `vendiac theme check` |
| `theme dev` | `vendiac theme dev` |
| `theme pull` | `vendiac theme pull --store <store> --token <token>` (optional; needs a Vendiac Business store, currently invite-only) |
| `theme push` | `vendiac theme push --store <store> --token <token>` (optional; needs a Vendiac Business store, currently invite-only) |
| (static build) | `vendiac theme build` |

## Behaviour differences to watch for

- **Escaping.** Liquid leaves output unescaped unless you add `escape`. Solid escapes every `{{ }}` output, and every dynamic attribute.
- **Scripts.** Solid rejects `<script>` in `.solid` files. Move JavaScript to `scripts/*.js` and load it with `script_tag`.
- **Comparisons.** Solid compares `<`, `<=`, `>` and `>=` numerically. `==` is strict: `2500 == '2500'` is false.
- **Scope of locals.** A `v-let` variable exists only inside its element. In Liquid, `assign` is visible for the rest of the template.
- **Snippets.** Imported files do not see the caller's locals or loop variables. Pass them as props.
- **Compile errors.** Unknown roots, filters and setting keys stop compilation instead of rendering empty.

## Example: Product Rail

The same Product Rail section in Liquid and in Vendiac Solid. Both show a heading, up to `limit` products from the collection, sale prices and badges, the vendor when enabled, an empty state, and app blocks.

### Liquid: `sections/product-rail.liquid`

```liquid
{{LIQUID_RAIL}}
```

### Vendiac Solid: `sections/product-rail.solid`

```solid
{{SOLID_RAIL}}
```

### Rendered output of the Vendiac Solid section

Rendered with the Monolith theme mock store, `limit` 3 and `show_vendor` enabled. The compiler reported 0 diagnostics.

```html
{{RAIL_OUTPUT}}
```

With an empty collection:

```html
{{RAIL_EMPTY}}
```

What changed in the port:

- `{% assign %}` became `v-let` on the `<section>`, so `items` is visible to the list and to the empty-state check.
- `{% if %}` / `{% elsif %}` became sibling elements with `v-if` / `v-else-if`.
- `| escape` was removed because Solid escapes output automatically.
- Platform section-id prefixes in CSS were removed because section `<style>` is scoped automatically.
- `{% for block in section.blocks %}{% render block %}` for app blocks became `<v-slot name="app-blocks" />`.
- The manual discount calculation became the `discount_percent` filter.
- `{% schema %}` became `<solid-schema>`.
