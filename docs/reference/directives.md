# Vendiac Solid 1.0 directives and tags

12 attribute directives and 4 structural tags.

## v-if

`v-if="expression"`

Renders the element only when the expression is truthy. The falsy values are false, null, undefined, 0, NaN, the empty string and empty arrays; every other value is truthy.

```solid
<p v-if="cart.item_count > 0">{{ cart.item_count }} items in cart</p>
<p v-if="product.in_stock == false">Sold out</p>
```

Output:

```html
<p>2 items in cart</p>

```

## v-else-if

`v-else-if="expression"`

Adds a branch to the preceding v-if. It must be the next element; whitespace-only text between branches is allowed. A v-else-if without a preceding v-if is an INVALID_DIRECTIVE error.

```solid
<span v-if="product.price > 5000">Premium</span>
<span v-else-if="product.price > 1000">Standard</span>
<span v-else>Budget</span>
```

Output:

```html
<span>Standard</span>
```

## v-else

`v-else`

The final branch of a v-if chain, rendered when no earlier branch matched.

```solid
<p v-if="product.in_stock == false">Sold out</p>
<p v-else>In stock</p>
```

Output:

```html
<p>In stock</p>
```

## v-for

`v-for="item in list"` or `v-for="(item, index) in list"`

Repeats the element once per item. The index is zero-based. Only arrays iterate; there is no numeric range syntax. A loop renders at most 500 items. When v-for and v-if are on the same element, the loop runs first and the condition is checked for each item. The item and index variables exist only inside the element.

```solid
<ul>
  <li v-for="(item, i) in products">{{ i }}: {{ item.title }} ({{ item.price | money }})</li>
</ul>
<p v-for="p in products" v-if="p.price > 150">{{ p.title }}</p>
```

Output:

```html
<ul>
  <li>0: A ($3.00)</li><li>1: B ($1.00)</li><li>2: C ($2.00)</li>
</ul>
<p>A</p><p>C</p>
```

## v-let

`v-let="name = expression"` or `v-let="a = expression; b = expression"`

Declares local variables on the element. The bindings are visible inside that element and its descendants, not in following siblings or parents. Bindings are evaluated left to right, so a later binding can use an earlier one. Names must be identifiers and cannot be true, false, null, in, __proto__, prototype or constructor. A local may shadow a root object inside its element.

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

## v-switch

`v-switch="expression"`

Selects among the element's child elements that carry v-case or v-default. The first matching v-case is rendered; if none match, v-default is rendered. Children without v-case or v-default are always rendered. Matching uses strict equality.

```solid
<div v-switch="product.tags | first">
  <p v-case="'sale'">On sale</p>
  <p v-case="'new', 'featured'">New arrival</p>
  <p v-default>Regular</p>
</div>
```

Output:

```html
<div><p>New arrival</p></div>
```

## v-case

`v-case="value"` or `v-case="value1, value2"`

A branch of the enclosing v-switch. Accepts one or more comma-separated values.

```solid
<div v-switch="cart.item_count">
  <p v-case="0">Cart is empty</p>
  <p v-case="1, 2, 3">A few items</p>
  <p v-default>Many items</p>
</div>
```

Output:

```html
<div><p>A few items</p></div>
```

## v-default

`v-default`

The fallback branch of the enclosing v-switch, rendered when no v-case matches.

```solid
<div v-switch="product.handle">
  <p v-case="'gift-card'">Gift card</p>
  <p v-default>Standard product</p>
</div>
```

Output:

```html
<div><p>Standard product</p></div>
```

## v-paginate

`v-paginate="list by page_size"`

Paginates a list and defines the paginate object inside the element. The current page comes from request.page (or current_page). Page size defaults to 12 and is capped at 250. Page links use request.path with ?page=N.

```solid
<div v-paginate="products by 1">
  <p v-for="p in paginate.items">{{ p.title }}</p>
  <nav>Page {{ paginate.current_page }} of {{ paginate.pages }} <a v-if="paginate.has_next" :href="paginate.next_url">Next</a></nav>
</div>
```

Output:

```html
<div>
  <p>B</p>
  <nav>Page 2 of 3 <a href="/collections/all?page=3">Next</a></nav>
</div>
```

## v-form

`v-form="'form_type'"`

Turns the element into a storefront <form> with the correct method and action, and defines the form object (type, id, action, method, posted_successfully, errors) inside it. POST forms get hidden form_type and utf8 inputs, plus csrf_token when a token is available. Known form types: cart (post /cart), product (post /cart/add), newsletter (post /contact), contact (post /contact), customer_login (post /account/login), customer_register (post /account/register), recover_customer_password (post /account/recover), reset_customer_password (post /account/reset), activate_customer_password (post /account/activate), customer_address (post /account/addresses), new_comment (post /blogs/comments), localization (post /localization), currency (post /localization), storefront_password (post /password), create_customer (post /account), customer (post /account), search (get /search). An unknown type is a warning.

```solid
<div v-form="'product'">
  <input type="hidden" name="id" :value="product.variants[0].title">
  <button type="submit">Add to cart</button>
</div>
```

Output:

```html
<form method="post" action="/cart/add" id="product_form" accept-charset="UTF-8"><input type="hidden" name="form_type" value="product"><input type="hidden" name="utf8" value="&#x2713;">
  <input type="hidden" name="id" value="S">
  <button type="submit">Add to cart</button>
</form>
```

## v-cache

`v-cache="key"`

Caches the rendered HTML of the element under a key, when the host provides a fragment cache in the render context. The cache key also includes the active locale. Without a cache the element renders normally.

```solid
<footer v-cache="'site-footer'">{{ store.name }}</footer>
```

Output:

```html
<footer>Primosy</footer>
```

## v-cache-ttl

`v-cache-ttl="seconds"`

Time to live, in seconds, for the v-cache entry on the same element. Using it without v-cache is an INVALID_DIRECTIVE error. Without a TTL a cached fragment does not expire by time.

```solid
<div v-cache="'promo-banner'" v-cache-ttl="300">Free shipping this week</div>
```

Output:

```html
<div>Free shipping this week</div>
```

## v-import

`<v-import name="component" prop="text" :prop="expression" />`

Renders a snippet, component or section from the theme. name is the file name without folder or .solid extension (for example product-card for snippets/product-card.solid). Attributes become props in the imported file; declare them in the component's <solid-schema> props list. Imported files receive the commerce objects, but not the parent's v-let or v-for variables. Imports nest at most 8 levels; a missing component is MISSING_COMPONENT and a cycle is IMPORT_CYCLE. v-if, v-else-if, v-else and v-for may be used on <v-import>.

```solid
<v-import name="card" :item="product" />
<v-import v-for="item in products" name="card" :item="item" />
```

Output:

```html
<article class="card"><h3>Linen shirt</h3><p>$25.00</p></article>
<article class="card"><h3>A</h3><p>$3.00</p></article><article class="card"><h3>B</h3><p>$1.00</p></article><article class="card"><h3>C</h3><p>$2.00</p></article>
```

## v-slot

`<v-slot name="slot-name" />`

An insertion point filled by the host. In layout/theme.solid, <v-slot name="content" /> receives the rendered template. App blocks are routed to slots by their target (default app-blocks). App block HTML is sanitized and confined to a wrapper element. v-if and v-for may be used on <v-slot>.

```solid
<div class="apps"><v-slot name="app-blocks" /></div>
```

Output:

```html
<div class="apps"><div class="vx-app-block" data-app-block-id="reviews"><div class="reviews">4.8 stars</div></div></div>
```

## solid-schema

`<solid-schema>{ JSON }</solid-schema>`

Declares the section, block or component schema as JSON: name (required), settings, blocks, presets, max_blocks, props, enabled_on, disabled_on, tag, class, limit and category. At most one per file. The block is removed from the output and replaced by the same number of newlines so diagnostic line numbers stay exact. Defaults are type-checked at compile time. See schema setting types.

```solid
<solid-schema>
{
  "name": "Promo",
  "settings": [{ "id": "heading", "type": "text", "label": "Heading", "default": "New season" }]
}
</solid-schema>
<h2>{{ section.settings.heading }}</h2>
```

Output:

```html
<h2>New season</h2>
```

## v-fragment

`<v-fragment>…</v-fragment>`

Groups children without adding an element to the output. Useful as a holder for v-if, v-for, v-let or v-switch when no wrapper element is wanted.

```solid
<v-fragment v-for="p in products"><span>{{ p.title }}</span> </v-fragment>
```

Output:

```html
<span>A</span> <span>B</span> <span>C</span> 
```

## Names that are not directives

`v-show`, `v-html`, `v-raw` and unknown `v-*` attributes are rejected at compile time with `INVALID_DIRECTIVE`.

- `v-show`: `[INVALID_DIRECTIVE] L1:4 Unknown directive "v-show". Did you mean "v-for"?`
- `v-html`: `[INVALID_DIRECTIVE] L1:4 Unknown directive "v-html". Did you mean "v-if"?`
- `v-raw`: `[INVALID_DIRECTIVE] L1:4 Unknown directive "v-raw". Did you mean "v-if"?`
- `v-iff`: `[INVALID_DIRECTIVE] L1:4 Unknown directive "v-iff". Did you mean "v-if"?`
