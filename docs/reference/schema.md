# Vendiac Solid 1.0 schema setting types

24 setting types.


## text

Single-line text, up to 1,000 characters.

```json
{ "id": "heading", "type": "text", "label": "Heading", "default": "Featured products" }
```

```solid
{{ section.settings.heading }}
```

Output: `Featured products`

## textarea

Multi-line text, up to 20,000 characters.

```json
{ "id": "description", "type": "textarea", "label": "Intro copy" }
```

```solid
{{ section.settings.description }}
```

Output: ``

## number

A number. Values outside min/max are clamped to the limit.

```json
{ "id": "columns", "type": "number", "label": "Columns", "min": 2, "max": 6, "default": 4 }
```

```solid
{{ section.settings.columns }}
```

Output: `4`

## range

A number chosen with a slider. Values outside min/max are rejected. Supports step and unit.

```json
{ "id": "limit", "type": "range", "label": "Products to show", "min": 2, "max": 12, "step": 1, "default": 4 }
```

```solid
{{ section.settings.limit }}
```

Output: `4`

## checkbox

true or false. Defaults to false.

```json
{ "id": "show_vendor", "type": "checkbox", "label": "Show vendor", "default": false }
```

```solid
<p v-if="section.settings.show_vendor">{{ product.vendor }}</p>
```

Output: ``

## color

A hex colour such as #1a1a1a, stored in lower case.

```json
{ "id": "bg", "type": "color", "label": "Background", "default": "#F1F1F1" }
```

```solid
<div :style="'background:' + section.settings.bg"></div>
```

Output: `<div style="background:#f1f1f1"></div>`

## image

An image URL or media reference. Same editor control as image_picker.

```json
{ "id": "image", "type": "image", "label": "Image" }
```

```solid
<img :src="section.settings.image" alt="">
```

Output: `<img src="" alt="">`

## url

A safe URL. javascript: and other dangerous URLs are rejected.

```json
{ "id": "link", "type": "url", "label": "Link", "default": "/collections/all" }
```

```solid
<a :href="section.settings.link">Shop</a>
```

Output: `<a href="/collections/all">Shop</a>`

## select

One of the options ({ value, label }). Defaults to the first option.

```json
{ "id": "align", "type": "select", "label": "Alignment", "default": "left", "options": [{ "value": "left", "label": "Left" }, { "value": "center", "label": "Center" }] }
```

```solid
<div :class="'align-' + section.settings.align"></div>
```

Output: `<div class="align-left"></div>`

## product

A product handle or id.

```json
{ "id": "product", "type": "product", "label": "Product" }
```

```solid
{{ all_products[section.settings.product].title }}
```

Output: ``

## collection

A collection handle or id.

```json
{ "id": "collection", "type": "collection", "label": "Collection" }
```

```solid
{{ section.settings.collection }}
```

Output: ``

## image_picker

An image URL or media reference chosen in the image picker.

```json
{ "id": "image", "type": "image_picker", "label": "Image" }
```

```solid
{{ section.settings.image | image_tag(width: 1200) }}
```

Output: ``

## richtext

Rich text, up to 20,000 characters. Stored as a string and escaped when printed.

```json
{ "id": "body", "type": "richtext", "label": "Body" }
```

```solid
{{ section.settings.body }}
```

Output: ``

## font_picker

A font identifier. Defaults to inter_n4.

```json
{ "id": "heading_font", "type": "font_picker", "label": "Heading font" }
```

```solid
{{ section.settings.heading_font }}
```

Output: `inter_n4`

## video

A video URL or media reference.

```json
{ "id": "video", "type": "video", "label": "Video" }
```

```solid
<video :src="section.settings.video" controls></video>
```

Output: `<video src="" controls></video>`

## video_url

An external video URL.

```json
{ "id": "video_url", "type": "video_url", "label": "Video URL" }
```

```solid
{{ section.settings.video_url }}
```

Output: ``

## html

HTML text, up to 20,000 characters. Printed escaped unless passed through a filter that returns safe HTML.

```json
{ "id": "embed", "type": "html", "label": "Custom HTML" }
```

```solid
{{ section.settings.embed }}
```

Output: ``

## header

Sidebar heading in the Theme Editor. Holds no value (id optional; content can replace label).

```json
{ "type": "header", "content": "Layout" }
```

## paragraph

Sidebar help text in the Theme Editor. Holds no value (id optional).

```json
{ "type": "paragraph", "content": "Shown above the product grid." }
```

## blog

A blog handle or id.

```json
{ "id": "blog", "type": "blog", "label": "Blog" }
```

```solid
{{ blogs[section.settings.blog].title }}
```

Output: ``

## article

An article handle or id.

```json
{ "id": "article", "type": "article", "label": "Article" }
```

```solid
{{ section.settings.article }}
```

Output: ``

## page

A page handle or id.

```json
{ "id": "page", "type": "page", "label": "Page" }
```

```solid
{{ pages[section.settings.page].title }}
```

Output: ``

## link_list

A navigation menu handle.

```json
{ "id": "menu", "type": "link_list", "label": "Menu", "default": "main-menu" }
```

```solid
{{ linklists[section.settings.menu].title }}
```

Output: ``

## color_scheme

A colour scheme id.

```json
{ "id": "scheme", "type": "color_scheme", "label": "Colour scheme" }
```

```solid
<section :class="'scheme-' + section.settings.scheme"></section>
```

Output: `<section class="scheme-"></section>`
