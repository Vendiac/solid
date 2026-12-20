# Vendiac Solid 1.0 — Filters

250 filters (154 Liquid-compatible + 96 Vendiac-native), plus the Liquid `handle` alias of `handleize` (251 accepted filter names total).

> **Date formats:** The `date` filter supports both strftime patterns (`%B %d, %Y`, `%Y-%m-%d`) and token patterns (`MMMM DD, YYYY`, `DD/MM/YYYY`) in UTC.

## Math (20)

| Filter | Origin | Example | Output |
|---|---|---|---|
| `abs` | Liquid | `{{ -3 \| abs }}` | `3` |
| `at_least` | Liquid | `{{ 4 \| at_least: 5 }}` | `5` |
| `at_most` | Liquid | `{{ 6 \| at_most: 5 }}` | `5` |
| `ceil` | Liquid | `{{ 1.2 \| ceil }}` | `2` |
| `divided_by` | Liquid | `{{ 20 \| divided_by: 7.0 }}` | `2.857142857142857` |
| `floor` | Liquid | `{{ 1.2 \| floor }}` | `1` |
| `minus` | Liquid | `{{ 4 \| minus: 2 }}` | `2` |
| `modulo` | Liquid | `{{ 12 \| modulo: 5 }}` | `2` |
| `plus` | Liquid | `{{ 2 \| plus: 2 }}` | `4` |
| `round` | Liquid | `{{ 2.7 \| round }}` | `3` |
| `times` | Liquid | `{{ 2 \| times: 2 }}` | `4` |
| `percent_of` | Vendiac | `{{ 25 \| percent_of: 200 }}` | `12.5` |
| `discount_percent` | Vendiac | `{{ 7500 \| discount_percent: 10000 }}` | `25` |
| `min` | Vendiac | `{{ store.nums \| min }}` | `1` |
| `max` | Vendiac | `{{ store.nums \| max }}` | `4` |
| `average` | Vendiac | `{{ store.nums \| average }}` | `2.5` |
| `median` | Vendiac | `{{ store.nums \| median }}` | `2.5` |
| `clamp` | Vendiac | `{{ 15 \| clamp: 0, 10 }}` | `10` |
| `round_to` | Vendiac | `{{ 3.14159 \| round_to: 3 }}` | `3.142` |
| `to_number` | Vendiac | `{{ '1,234.5' \| to_number }}` | `1234.5` |

## String (50)

| Filter | Origin | Example | Output |
|---|---|---|---|
| `append` | Liquid | `{{ 'a' \| append: 'b' }}` | `ab` |
| `camelize` | Liquid | `{{ 'variable-name' \| camelize }}` | `VariableName` |
| `capitalize` | Liquid | `{{ 'this sentence should start with a capitalized word.' \| capitalize }}` | `This sentence should start with a capitalized word.` |
| `downcase` | Liquid | `{{ 'Hello WORLD' \| downcase }}` | `hello world` |
| `escape` | Liquid | `{{ store.html_p \| escape }}` | `&lt;p&gt;Text to be escaped.&lt;/p&gt;` |
| `escape_once` | Liquid | `{{ "&lt;p&gt;x & y&lt;/p&gt;" \| escape_once }}` | `&lt;p&gt;x &amp; y&lt;/p&gt;` |
| `handleize` | Liquid | `{{ "Polina's Potent Potions!" \| handleize }}` | `polinas-potent-potions` |
| `highlight` | Liquid | `{{ 'Health potions and love potions' \| highlight: 'potions' }}` | `Health <strong class="highlight">potions</strong> and love <strong class="highlight">potions<...` |
| `lstrip` | Liquid | `{{ '  x  ' \| lstrip }}` | `x  ` |
| `newline_to_br` | Liquid | `{{ 'a
b' \| newline_to_br }}` | `a<br />` |
| `pluralize` | Liquid | `{{ 1 \| pluralize: 'item', 'items' }}` | `item` |
| `prepend` | Liquid | `{{ 'b' \| prepend: 'a' }}` | `ab` |
| `remove` | Liquid | `{{ "I can't do it!" \| remove: "'t" }}` | `I can do it!` |
| `remove_first` | Liquid | `{{ 'a-b-a' \| remove_first: 'a' }}` | `-b-a` |
| `remove_last` | Liquid | `{{ 'a-b-a' \| remove_last: 'a' }}` | `a-b-` |
| `replace` | Liquid | `{{ 'a-b-a' \| replace: 'a', 'x' }}` | `x-b-x` |
| `replace_first` | Liquid | `{{ 'a-b-a' \| replace_first: 'a', 'x' }}` | `x-b-a` |
| `replace_last` | Liquid | `{{ 'a-b-a' \| replace_last: 'a', 'x' }}` | `a-b-x` |
| `rstrip` | Liquid | `{{ '  x  ' \| rstrip }}` | `  x` |
| `slice` | Liquid | `{{ 'abcdef' \| slice: 1, 3 }}` | `bcd` |
| `split` | Liquid | `{{ 'a,b,c' \| split: ',' \| json }}` | `[&quot;a&quot;,&quot;b&quot;,&quot;c&quot;]` |
| `strip` | Liquid | `{{ '  x  ' \| strip }}` | `x` |
| `strip_html` | Liquid | `{{ store.html_hi \| strip_html }}` | `Hi there` |
| `strip_newlines` | Liquid | `{{ 'a
b
c' \| strip_newlines }}` | `abc` |
| `truncate` | Liquid | `{{ 'The quick brown fox' \| truncate: 10 }}` | `The qui...` |
| `truncatewords` | Liquid | `{{ 'one two three four' \| truncatewords: 2 }}` | `one two...` |
| `upcase` | Liquid | `{{ 'Hello world' \| upcase }}` | `HELLO WORLD` |
| `titlecase` | Vendiac | `{{ 'hello brave world' \| titlecase }}` | `Hello Brave World` |
| `trim` | Vendiac | `{{ '  x  ' \| trim }}` | `x` |
| `slugify` | Vendiac | `{{ 'Hello, World! Café' \| slugify }}` | `hello-world-cafe` |
| `kebab_case` | Vendiac | `{{ 'HelloWorld foo_bar' \| kebab_case }}` | `hello-world-foo-bar` |
| `snake_case` | Vendiac | `{{ 'HelloWorld foo-bar' \| snake_case }}` | `hello_world_foo_bar` |
| `pascal_case` | Vendiac | `{{ 'hello world-foo' \| pascal_case }}` | `HelloWorldFoo` |
| `starts_with` | Vendiac | `{{ 'vendiac' \| starts_with: 'ven' }}` | `true` |
| `ends_with` | Vendiac | `{{ 'vendiac' \| ends_with: 'ac' }}` | `true` |
| `contains_text` | Vendiac | `{{ 'Vendiac Solid' \| contains_text: 'SOLID' }}` | `true` |
| `pad_start` | Vendiac | `{{ '42' \| pad_start: 5, '0' }}` | `00042` |
| `pad_end` | Vendiac | `{{ '42' \| pad_end: 5, '.' }}` | `42...` |
| `repeat` | Vendiac | `{{ 'ab' \| repeat: 3 }}` | `ababab` |
| `word_count` | Vendiac | `{{ 'one two three' \| word_count }}` | `3` |
| `reading_time` | Vendiac | `{{ article.content \| reading_time }}` | `3` |
| `initials` | Vendiac | `{{ 'Papattawee Silapanont' \| initials }}` | `PS` |
| `excerpt` | Vendiac | `{{ store.html_about \| excerpt: 30 }}` | `Vendiac is a Thai store...` |
| `smart_truncate` | Vendiac | `{{ 'The quick brown fox jumps' \| smart_truncate: 16 }}` | `The quick...` |
| `regex_replace` | Vendiac | `{{ 'a1b22c333' \| regex_replace: '[0-9]+', '#' }}` | `a#b#c#` |
| `html_decode` | Vendiac | `{{ '&lt;b&gt;Tom &amp; Jerry&#33;&lt;/b&gt;' \| html_decode }}` | `&lt;b&gt;Tom &amp; Jerry!&lt;/b&gt;` |
| `markdown` | Vendiac | `{{ '# Title

Hello **bold** and [link](https://vendiac.com)

- one
- two' \| markdown }}` | `<h1>Title</h1>` |
| `sanitize_html` | Vendiac | `{{ store.dirty_html \| sanitize_html }}` | `<p>Hello <b>world</b></p><a>bad</a><a href="/ok">ok</a>` |
| `parse_json` | Vendiac | `{{ '{"a": [1, 2]}' \| parse_json \| json }}` | `{&quot;a&quot;:[1,2]}` |
| `handle` | Liquid | `{{ "Hello World!" \| handle }}` | `hello-world` |

## Array (33)

| Filter | Origin | Example | Output |
|---|---|---|---|
| `compact` | Liquid | `{{ store.with_nils \| compact \| json }}` | `[&quot;a&quot;,&quot;b&quot;]` |
| `concat` | Liquid | `{{ 'a,b' \| split: ',' \| concat: store.extra \| json }}` | `[&quot;a&quot;,&quot;b&quot;,&quot;b&quot;,&quot;c&quot;,&quot;e&quot;]` |
| `find` | Liquid | `{{ store.items \| find: 'type', 'b' \| json }}` | `{&quot;name&quot;:&quot;A&quot;,&quot;type&quot;:&quot;b&quot;,&quot;price&quot;:30}` |
| `find_index` | Liquid | `{{ store.items \| find_index: 'type', 'c' }}` | `2` |
| `first` | Liquid | `{{ 'a,b,c' \| split: ',' \| first }}` | `a` |
| `has` | Liquid | `{{ store.items \| has: 'type', 'b' }}` | `true` |
| `join` | Liquid | `{{ 'a,b' \| split: ',' \| join: '-' }}` | `a-b` |
| `last` | Liquid | `{{ 'a,b,c' \| split: ',' \| last }}` | `c` |
| `map` | Liquid | `{{ store.items \| map: 'name' \| json }}` | `[&quot;A&quot;,&quot;B&quot;,&quot;C&quot;,&quot;D&quot;]` |
| `reject` | Liquid | `{{ store.items \| reject: 'type', 'b' \| map: 'name' \| json }}` | `[&quot;B&quot;,&quot;C&quot;,&quot;D&quot;]` |
| `reverse` | Liquid | `{{ 'a,b,c' \| split: ',' \| reverse \| json }}` | `[&quot;c&quot;,&quot;b&quot;,&quot;a&quot;]` |
| `size` | Liquid | `{{ 'abcd' \| size }}` | `4` |
| `sort` | Liquid | `{{ 'c,a,b' \| split: ',' \| sort \| join: ',' }}` | `a,b,c` |
| `sort_by` | Liquid | `{{ store.items \| sort_by: 'price' \| map: 'name' \| json }}` | `[&quot;B&quot;,&quot;C&quot;,&quot;A&quot;,&quot;D&quot;]` |
| `sort_natural` | Liquid | `{{ 'banana,Apple,cherry' \| split: ',' \| sort_natural \| join: ',' }}` | `Apple,banana,cherry` |
| `sum` | Liquid | `{{ '0, 1, 1, 2, 3, 5' \| split: ', ' \| sum }}` | `12` |
| `uniq` | Liquid | `{{ 'invisibility, health, love, health, invisibility' \| split: ', ' \| uniq \| join: ', ' }}` | `invisibility, health, love` |
| `where` | Liquid | `{{ store.items \| where: 'type', 'b' \| map: 'name' \| json }}` | `[&quot;A&quot;]` |
| `length` | Vendiac | `{{ 'abcd' \| length }}` | `4` |
| `group_by` | Vendiac | `{{ store.items \| group_by: 'type' \| json }}` | `[{&quot;name&quot;:&quot;b&quot;,&quot;items&quot;:[{&quot;name&quot;:&quot;A&quot;,&quot;typ...` |
| `limit` | Vendiac | `{{ 'a,b,c,d' \| split: ',' \| limit: 2 \| json }}` | `[&quot;a&quot;,&quot;b&quot;]` |
| `offset` | Vendiac | `{{ 'a,b,c,d' \| split: ',' \| offset: 2 \| json }}` | `[&quot;c&quot;,&quot;d&quot;]` |
| `keys` | Vendiac | `{{ store.obj \| keys \| json }}` | `[&quot;a&quot;,&quot;b&quot;]` |
| `values` | Vendiac | `{{ store.obj \| values \| json }}` | `[1,&quot;two&quot;]` |
| `entries` | Vendiac | `{{ store.obj \| entries \| json }}` | `[[&quot;a&quot;,1],[&quot;b&quot;,&quot;two&quot;]]` |
| `flatten` | Vendiac | `{{ store.nested \| flatten \| json }}` | `[1,[2],3]` |
| `chunk` | Vendiac | `{{ 'a,b,c,d,e' \| split: ',' \| chunk: 2 \| json }}` | `[[&quot;a&quot;,&quot;b&quot;],[&quot;c&quot;,&quot;d&quot;],[&quot;e&quot;]]` |
| `zip` | Vendiac | `{{ 'a,b' \| split: ',' \| zip: store.nums \| json }}` | `[[&quot;a&quot;,4],[&quot;b&quot;,1],[null,3],[null,2]]` |
| `index_of` | Vendiac | `{{ 'a,b,c' \| split: ',' \| index_of: 'b' }}` | `1` |
| `includes` | Vendiac | `{{ 'a,b,c' \| split: ',' \| includes: 'c' }}` | `true` |
| `union` | Vendiac | `{{ 'a,b' \| split: ',' \| union: store.extra \| json }}` | `[&quot;a&quot;,&quot;b&quot;,&quot;c&quot;,&quot;e&quot;]` |
| `intersect` | Vendiac | `{{ 'a,b,c' \| split: ',' \| intersect: store.extra \| json }}` | `[&quot;b&quot;,&quot;c&quot;]` |
| `difference` | Vendiac | `{{ 'a,b,c' \| split: ',' \| difference: store.extra \| json }}` | `[&quot;a&quot;]` |

## Color (29)

| Filter | Origin | Example | Output |
|---|---|---|---|
| `brightness_difference` | Liquid | `{{ '#E800B0' \| brightness_difference: '#FECEE9' }}` | `134` |
| `color_brightness` | Liquid | `{{ '#EA5AB9' \| color_brightness }}` | `143.89` |
| `color_contrast` | Liquid | `{{ '#E800B0' \| color_contrast: '#D9D8FF' }}` | `3` |
| `color_darken` | Liquid | `{{ '#EA5AB9' \| color_darken: 30 }}` | `#98136b` |
| `color_desaturate` | Liquid | `{{ '#EA5AB9' \| color_desaturate: 30 }}` | `#ce76b0` |
| `color_difference` | Liquid | `{{ '#720955' \| color_difference: '#FFF3F9' }}` | `539` |
| `color_extract` | Liquid | `{{ '#EA5AB9' \| color_extract: 'red' }}` | `234` |
| `color_lighten` | Liquid | `{{ '#EA5AB9' \| color_lighten: 30 }}` | `#fbe2f3` |
| `color_mix` | Liquid | `{{ '#E800B0' \| color_mix: '#00936F', 50 }}` | `#744a90` |
| `color_modify` | Liquid | `{{ '#EA5AB9' \| color_modify: 'red', 255 }}` | `#ff5ab9` |
| `color_saturate` | Liquid | `{{ '#EA5AB9' \| color_saturate: 30 }}` | `#ff45c0` |
| `color_to_hex` | Liquid | `{{ 'rgb(234, 90, 185)' \| color_to_hex }}` | `#ea5ab9` |
| `color_to_hsl` | Liquid | `{{ '#EA5AB9' \| color_to_hsl }}` | `hsl(320, 77%, 64%)` |
| `color_to_oklch` | Liquid | `{{ '#EA5AB9' \| color_to_oklch }}` | `oklch(68% 0.2 343 / 1.0)` |
| `color_to_rgb` | Liquid | `{{ '#EA5AB9' \| color_to_rgb }}` | `rgb(234, 90, 185)` |
| `hex_to_rgba` | Liquid | `{{ '#EA5AB9' \| hex_to_rgba }}` | `rgba(234,90,185,1)` |
| `contrast_ratio` | Vendiac | `{{ '#000' \| contrast_ratio: '#fff' }}` | `21` |
| `wcag_level` | Vendiac | `{{ '#000' \| wcag_level: '#fff' }}` | `AAA` |
| `readable_color` | Vendiac | `{{ '#ffffff' \| readable_color }}` | `#000000` |
| `color_to_oklab` | Vendiac | `{{ '#EA5AB9' \| color_to_oklab }}` | `oklab(68.3% 0.195 -0.058)` |
| `color_alpha` | Vendiac | `{{ 'rgba(0, 0, 0, 0.25)' \| color_alpha }}` | `0.25` |
| `color_opacity` | Vendiac | `{{ '#EA5AB9' \| color_opacity: 0.5 }}` | `rgba(234, 90, 185, 0.5)` |
| `color_invert` | Vendiac | `{{ '#000000' \| color_invert }}` | `#ffffff` |
| `color_grayscale` | Vendiac | `{{ '#EA5AB9' \| color_grayscale }}` | `#909090` |
| `color_complement` | Vendiac | `{{ '#ff0000' \| color_complement }}` | `#00ffff` |
| `color_rotate_hue` | Vendiac | `{{ '#ff0000' \| color_rotate_hue: 120 }}` | `#00ff00` |
| `color_to_hsla` | Vendiac | `{{ '#EA5AB9' \| color_to_hsla }}` | `hsla(320, 77%, 64%, 1)` |
| `color_to_hex8` | Vendiac | `{{ 'rgba(234, 90, 185, 0.5)' \| color_to_hex8 }}` | `#ea5ab980` |
| `hash_color` | Vendiac | `{{ 'Primosy' \| hash_color }}` | `hsl(210, 72%, 86%)` |

## Money and currency (12)

| Filter | Origin | Example | Output |
|---|---|---|---|
| `money` | Liquid | `{{ 129000 \| money }}` | `฿1,290.00` |
| `money_amount` | Liquid | `{{ 129000 \| money_amount }}` | `1290.00` |
| `money_with_currency` | Liquid | `{{ 129000 \| money_with_currency }}` | `฿1,290.00 THB` |
| `money_without_currency` | Liquid | `{{ 129000 \| money_without_currency }}` | `1,290.00` |
| `money_without_trailing_zeros` | Liquid | `{{ 129000 \| money_without_trailing_zeros }}` | `฿1,290` |
| `format_currency` | Vendiac | `{{ 129000 \| format_currency }}` | `THB 1,290.00` |
| `format_number` | Vendiac | `{{ 1234567.891 \| format_number: 2 }}` | `1,234,567.89` |
| `format_percent` | Vendiac | `{{ 12.5 \| format_percent: 1 }}` | `12.5%` |
| `currency_symbol` | Vendiac | `{{ 'THB' \| currency_symbol: 'th-TH' }}` | `฿` |
| `convert_currency` | Vendiac | `{{ 10000 \| convert_currency: 'USD' }}` | `280` |
| `installment_amount` | Vendiac | `{{ 100000 \| installment_amount: 3 }}` | `33334` |
| `savings_amount` | Vendiac | `{{ 7500 \| savings_amount: 10000 }}` | `2500` |

## HTML (9)

| Filter | Origin | Example | Output |
|---|---|---|---|
| `link_to` | Liquid | `{{ 'Vendiac' \| link_to: 'https://vendiac.com' }}` | `<a href="https://vendiac.com" title="" rel="nofollow">Vendiac</a>` |
| `script_tag` | Liquid | `{{ 'cart.js' \| asset_url \| script_tag }}` | `<script src="/assets/cart.js" defer></script>` |
| `stylesheet_tag` | Liquid | `{{ 'base.css' \| asset_url \| stylesheet_tag }}` | `<link rel="stylesheet" href="/assets/base.css">` |
| `time_tag` | Liquid | `{{ '2026-12-20T03:04:05Z' \| time_tag: '%B %d, %Y' }}` | `<time datetime="2026-12-20T03:04:05.000Z">December 20, 2026</time>` |
| `preload_tag` | Liquid | `{{ 'cart.js' \| asset_url \| preload_tag: as: 'script' }}` | `<link as="script" href="/assets/cart.js" rel="preload">` |
| `placeholder_svg_tag` | Liquid | `{{ 'collection-1' \| placeholder_svg_tag }}` | `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" role="img" aria-label="collecti...` |
| `inline_asset_content` | Liquid | `{{ 'icon.svg' \| inline_asset_content }}` | `<svg xmlns="http://www.w3.org/2000/svg"/>` |
| `default_pagination` | Liquid | `{{ paginate \| default_pagination }}` | `<div class="pagination"><span class="prev"><a href="/collections/sale?page=1">&laquo; Previou...` |
| `default_errors` | Liquid | `{{ form.errors \| default_errors }}` | `<div class="errors"><ul><li>Email is invalid</li><li>Password can&#39;t be blank</li></ul></div>` |

## Media (16)

| Filter | Origin | Example | Output |
|---|---|---|---|
| `image_url` | Liquid | `{{ store.img \| image_url: width: 450 }}` | `/assets/p.jpg?width=450` |
| `image_tag` | Liquid | `{{ store.img \| image_url: width: 450 \| image_tag }}` | `<img src="/assets/p.jpg?width=1080" srcset="/assets/p.jpg?width=360 360w, /assets/p.jpg?width...` |
| `img_url` | Liquid | `{{ store.img \| img_url: 'large' }}` | `/assets/p.jpg?width=480` |
| `img_tag` | Liquid | `{{ store.img \| img_tag }}` | `<img src="/assets/p.jpg" alt="Potion" width="1200" height="800" />` |
| `media_tag` | Liquid | `{{ store.video \| media_tag }}` | `<video poster="/assets/v.jpg" controls><source src="/assets/v.mp4" type="video/mp4"><img src=...` |
| `video_tag` | Liquid | `{{ store.video \| video_tag: autoplay: true, loop: true, muted: true, controls: true }}` | `<video poster="/assets/v.jpg" controls autoplay loop muted><source src="/assets/v.mp4" type="...` |
| `external_video_tag` | Liquid | `{{ store.ext \| external_video_tag }}` | `<iframe src="https://www.youtube.com/embed/abc123XYZ" title="Demo video" frameborder="0" allo...` |
| `external_video_url` | Liquid | `{{ store.ext \| external_video_url: autoplay: true }}` | `https://www.youtube.com/embed/abc123XYZ?autoplay=1` |
| `model_viewer_tag` | Liquid | `{{ store.model \| model_viewer_tag }}` | `<model-viewer src="/assets/m.glb" ios-src="/assets/m.usdz" poster="/assets/m.jpg" alt="Model"...` |
| `product_img_url` | Liquid | `{{ product \| product_img_url: 'medium' }}` | `/assets/potion.jpg?width=240` |
| `collection_img_url` | Liquid | `{{ collection \| collection_img_url: 'grande' }}` | `/assets/sale.jpg?width=600` |
| `article_img_url` | Liquid | `{{ article \| article_img_url: 'compact' }}` | `/assets/launch.jpg?width=160` |
| `asset_img_url` | Liquid | `{{ 'berries.jpg' \| asset_img_url: 'large' }}` | `/assets/berries.jpg?width=480` |
| `file_img_url` | Liquid | `{{ 'potions-header.png' \| file_img_url: 'large' }}` | `/files/potions-header.png?width=480` |
| `srcset` | Vendiac | `{{ store.img \| srcset: '320, 640' }}` | `/assets/p.jpg?width=320 320w, /assets/p.jpg?width=640 640w` |
| `aspect_ratio` | Vendiac | `{{ store.img \| aspect_ratio }}` | `1.5` |

## URL and tags (25)

| Filter | Origin | Example | Output |
|---|---|---|---|
| `asset_url` | Liquid | `{{ 'cart.js' \| asset_url }}` | `/assets/cart.js` |
| `file_url` | Liquid | `{{ 'disclaimer.pdf' \| file_url }}` | `/files/disclaimer.pdf` |
| `global_asset_url` | Liquid | `{{ 'lightbox.js' \| global_asset_url }}` | `/vendiac-assets/global/lightbox.js` |
| `storefront_asset_url` | Liquid | `{{ 'option_selection.js' \| storefront_asset_url }}` | `/vendiac-assets/storefront/option_selection.js` |
| `url_decode` | Liquid | `{{ 'test%40test.com' \| url_decode }}` | `test@test.com` |
| `url_encode` | Liquid | `{{ 'test@test.com' \| url_encode }}` | `test%40test.com` |
| `url_escape` | Liquid | `{{ store.html_love \| url_escape }}` | `%3Cp%3EHealth%20&amp;%20Love%20potions%3C/p%3E` |
| `url_param_escape` | Liquid | `{{ store.html_love \| url_param_escape }}` | `%3Cp%3EHealth%20%26%20Love%20potions%3C/p%3E` |
| `url_for_type` | Liquid | `{{ 'health' \| url_for_type }}` | `/collections/types?q=health` |
| `url_for_vendor` | Liquid | `{{ "Polina's Potent Potions" \| url_for_vendor }}` | `/collections/vendors?q=Polina%27s%20Potent%20Potions` |
| `within` | Liquid | `{{ '/products/glacier-ice' \| within: collection }}` | `/collections/sale/products/glacier-ice` |
| `link_to_add_tag` | Liquid | `{{ 'sale' \| link_to_add_tag }}` | `<a href="/collections/sale/new+sale" title="Show products matching tag new + sale">sale</a>` |
| `link_to_remove_tag` | Liquid | `{{ 'new' \| link_to_remove_tag }}` | `<a href="/collections/sale" title="Remove tag new">new</a>` |
| `link_to_tag` | Liquid | `{{ 'sale' \| link_to_tag }}` | `<a href="/collections/sale/sale" title="Show products matching tag sale">sale</a>` |
| `link_to_type` | Liquid | `{{ 'Health' \| link_to_type }}` | `<a href="/collections/types?q=Health" title="Health">Health</a>` |
| `link_to_vendor` | Liquid | `{{ "Polina's Potent Potions" \| link_to_vendor }}` | `<a href="/collections/vendors?q=Polina%27s%20Potent%20Potions" title="Polina&#39;s Potent Pot...` |
| `highlight_active_tag` | Liquid | `{{ 'new' \| highlight_active_tag }}` | `<span class="active">new</span>` |
| `url_param` | Vendiac | `{{ '/search?q=red+shirt&page=2' \| url_param: 'q' }}` | `red shirt` |
| `add_query_param` | Vendiac | `{{ '/collections/all?page=2' \| add_query_param: 'sort_by', 'price-ascending' }}` | `/collections/all?page=2&amp;sort_by=price-ascending` |
| `remove_query_param` | Vendiac | `{{ '/collections/all?page=2&sort_by=price#top' \| remove_query_param: 'page' }}` | `/collections/all?sort_by=price#top` |
| `absolute_url` | Vendiac | `{{ '/products/potion' \| absolute_url }}` | `https://shop.example/products/potion` |
| `share_link` | Vendiac | `{{ '/products/potion' \| share_link: 'facebook' }}` | `https://www.facebook.com/sharer/sharer.php?u=https%3A%2F%2Fshop.example%2Fproducts%2Fpotion` |
| `line_share_link` | Vendiac | `{{ '/products/potion' \| line_share_link }}` | `https://social-plugins.line.me/lineit/share?url=https%3A%2F%2Fshop.example%2Fproducts%2Fpotion` |
| `tel_link` | Vendiac | `{{ '081-234-5678' \| tel_link }}` | `tel:0812345678` |
| `mailto_link` | Vendiac | `{{ 'hi@example.com' \| mailto_link: 'Hello there' }}` | `mailto:hi@example.com?subject=Hello%20there` |

## Font (3)

| Filter | Origin | Example | Output |
|---|---|---|---|
| `font_face` | Liquid | `{{ 'inter_n4' \| font_face }}` | `@font-face {` |
| `font_modify` | Liquid | `{{ 'inter_n4' \| font_modify: 'weight', 'bold' \| json }}` | `{&quot;family&quot;:&quot;Inter&quot;,&quot;fallback_families&quot;:&quot;sans-serif&quot;,&q...` |
| `font_url` | Liquid | `{{ 'inter_n4' \| font_url }}` | `/assets/fonts/inter_n4.woff2` |

## Payment (4)

| Filter | Origin | Example | Output |
|---|---|---|---|
| `payment_button` | Liquid | `{{ form \| payment_button }}` | `<div class="vendiac-payment-button" data-form="product-form"><button type="submit" name="chec...` |
| `payment_terms` | Liquid | `{{ form \| payment_terms }}` | `<div class="vendiac-payment-terms">Pay in 4 interest-free installments of ฿967.50</div>` |
| `payment_type_img_url` | Liquid | `{{ 'promptpay' \| payment_type_img_url }}` | `/vendiac-assets/payment_types/promptpay.svg` |
| `payment_type_svg_tag` | Liquid | `{{ 'visa' \| payment_type_svg_tag }}` | `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="pi-visa" viewBox="0 0 40 ...` |

## Customer (7)

| Filter | Origin | Example | Output |
|---|---|---|---|
| `customer_login_link` | Liquid | `{{ 'Log in' \| customer_login_link }}` | `<a href="/account/login">Log in</a>` |
| `customer_logout_link` | Liquid | `{{ 'Log out' \| customer_logout_link }}` | `<a href="/account/logout">Log out</a>` |
| `customer_register_link` | Liquid | `{{ 'Create account' \| customer_register_link }}` | `<a href="/account/register">Create account</a>` |
| `login_button` | Liquid | `{{ shop \| login_button }}` | `<a class="vendiac-login-button" href="/account/login">Sign in</a>` |
| `avatar` | Liquid | `{{ customer \| avatar }}` | `<span class="customer-avatar customer-avatar--initials" role="img" aria-label="Papattawee Sil...` |
| `format_address` | Liquid | `{{ store.address \| format_address }}` | `Somchai Jaidee<br>` |
| `currency_selector` | Liquid | `{{ form \| currency_selector }}` | `<select name="currency" aria-label="Currency"><option value="THB" selected>THB</option><optio...` |

## Cart (2)

| Filter | Origin | Example | Output |
|---|---|---|---|
| `item_count_for_variant` | Liquid | `{{ cart \| item_count_for_variant: 11 }}` | `2` |
| `line_items_for` | Liquid | `{{ cart \| line_items_for: 11 \| json }}` | `[{&quot;variant_id&quot;:11,&quot;product_id&quot;:1,&quot;quantity&quot;:2,&quot;price&quot;...` |

## Metafield and structured data (3)

| Filter | Origin | Example | Output |
|---|---|---|---|
| `metafield_tag` | Liquid | `{{ product.metafields.custom.note \| metafield_tag }}` | `<span class="metafield-single_line_text_field">Ships in 2 days</span>` |
| `metafield_text` | Liquid | `{{ product.metafields.custom.note \| metafield_text }}` | `Ships in 2 days` |
| `structured_data` | Liquid | `{{ product \| structured_data }}` | `{"@context":"http://schema.org/","@id":"/products/health-potion#product","@type":"ProductGrou...` |

## Localization (4)

| Filter | Origin | Example | Output |
|---|---|---|---|
| `translate` | Liquid | `{{ 'general.hello' \| translate: name: 'TK' }}` | `Hello TK!` |
| `t` | Vendiac | `{{ 'general.hello' \| t: name: 'TK' }}` | `Hello TK!` |
| `country_name` | Vendiac | `{{ 'JP' \| country_name }}` | `Japan` |
| `language_name` | Vendiac | `{{ 'th' \| language_name: 'en' }}` | `Thai` |

## Encoding and hashing (10)

| Filter | Origin | Example | Output |
|---|---|---|---|
| `base64_decode` | Liquid | `{{ 'b25lIHR3byB0aHJlZQ==' \| base64_decode }}` | `one two three` |
| `base64_encode` | Liquid | `{{ 'one two three' \| base64_encode }}` | `b25lIHR3byB0aHJlZQ==` |
| `base64_url_safe_decode` | Liquid | `{{ 'Pz8_' \| base64_url_safe_decode }}` | `???` |
| `base64_url_safe_encode` | Liquid | `{{ '???' \| base64_url_safe_encode }}` | `Pz8_` |
| `md5` | Liquid | `{{ '' \| md5 }}` | `d41d8cd98f00b204e9800998ecf8427e` |
| `sha1` | Liquid | `{{ 'Polyjuice' \| sha1 }}` | `bd0ca3935467e5238d7662ada4df899f09b70d5a` |
| `sha256` | Liquid | `{{ 'Polyjuice' \| sha256 }}` | `44ac1d7a2936e30a5de07082fd65d6fe9b1fb658a1a98bfe65bc5959beac5dd0` |
| `hmac_sha1` | Liquid | `{{ 'Polyjuice' \| hmac_sha1: 'Polina' }}` | `63304203b005ea4bc80546f1c6fdfe252d2062b2` |
| `hmac_sha256` | Liquid | `{{ 'Polyjuice' \| hmac_sha256: 'Polina' }}` | `8e0d5d65cff1242a4af66c8f4a32854fd5fb80edcc8aabe9b302b29c7c71dc20` |
| `blake3` | Liquid | `{{ '' \| blake3 }}` | `af1349b9f5f9a1a6a0404dea36dcc9499bcb25c9adc112b7cc9a93cae41f3262` |

## Date and time (9)

| Filter | Origin | Example | Output |
|---|---|---|---|
| `date` | Liquid | `{{ '2026-12-20T03:04:05Z' \| date: '%B %d, %Y' }}` | `December 20, 2026` |
| `time_ago` | Vendiac | `{{ '2026-12-17T03:04:05Z' \| time_ago }}` | `3 days ago` |
| `relative_time` | Vendiac | `{{ '2026-12-17T03:04:05Z' \| relative_time }}` | `3 days ago` |
| `format_date` | Vendiac | `{{ '2026-12-20' \| format_date }}` | `December 20, 2026` |
| `iso_date` | Vendiac | `{{ '2026-12-20T03:04:05Z' \| iso_date }}` | `2026-12-20T03:04:05.000Z` |
| `buddhist_year` | Vendiac | `{{ 2026 \| buddhist_year }}` | `2569` |
| `thai_date` | Vendiac | `{{ '2026-12-20' \| thai_date }}` | `20 ธันวาคม 2569` |
| `duration` | Vendiac | `{{ 3723 \| duration }}` | `1:02:03` |
| `days_until` | Vendiac | `{{ '2026-12-25' \| days_until }}` | `5` |

## Measurement (2)

| Filter | Origin | Example | Output |
|---|---|---|---|
| `weight_with_unit` | Liquid | `{{ 1.25 \| weight_with_unit: 'kg' }}` | `1.25 kg` |
| `unit_price_with_measurement` | Liquid | `{{ 5000 \| unit_price_with_measurement: store.measurement }}` | `฿50.00/kg` |

## General and utilities (4)

| Filter | Origin | Example | Output |
|---|---|---|---|
| `default` | Liquid | `{{ '' \| default: 'fallback' }}` | `fallback` |
| `json` | Liquid | `{{ store.items \| json }}` | `[{&quot;name&quot;:&quot;A&quot;,&quot;type&quot;:&quot;b&quot;,&quot;price&quot;:30},{&quot;...` |
| `applicable_disclosures` | Liquid | `{{ store.disclosures \| applicable_disclosures \| map: 'title' \| json }}` | `[&quot;TH only&quot;,&quot;Everyone&quot;]` |
| `standard_event_data` | Liquid | `{{ product \| standard_event_data: 'view', context: 'page' }}` | `{"event":"product_viewed","context":"page","currency":"THB","product":{"id":"1","title":"Heal...` |

## Casing aliases (2)

| Filter | Origin | Example | Output |
|---|---|---|---|
| `upper` | Vendiac | `{{ 'Hello' \| upper }}` | `HELLO` |
| `lower` | Vendiac | `{{ 'Hello' \| lower }}` | `hello` |

## QR, PromptPay and barcodes (4)

| Filter | Origin | Example | Output |
|---|---|---|---|
| `qr_code_svg` | Vendiac | `{{ 'HELLO' \| qr_code_svg: 128 }}` | `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 29 29" width="128" height="128" shape-re...` |
| `promptpay_qr_svg` | Vendiac | `{{ '0812345678' \| promptpay_qr_svg: 10000 }}` | `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 45 45" width="256" height="256" shape-re...` |
| `barcode_svg` | Vendiac | `{{ 'ABC-1234' \| barcode_svg }}` | `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 132 74" width="264" height="148" shape-r...` |
| `crc32` | Vendiac | `{{ '123456789' \| crc32 }}` | `cbf43926` |

## commerce (3)

| Filter | Origin | Example | Output |
|---|---|---|---|
| `format_phone` | Vendiac | `{{ '0812345678' \| format_phone }}` | `081-234-5678` |
| `mask_text` | Vendiac | `{{ '1234567890' \| mask_text }}` | `******7890` |
| `file_size` | Vendiac | `{{ 1536000 \| file_size }}` | `1.5 MB` |

