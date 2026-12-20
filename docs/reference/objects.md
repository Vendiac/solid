# Vendiac Solid 1.0 — Commerce Objects

189 commerce objects (140 Liquid-compatible + 49 Vendiac-native).

## Store and brand (9)

| Object | Origin | Kind | Description |
|---|---|---|---|
| `shop` | Liquid | `nested` | Information about the store, such as the store address, the total number of products, and various settings. |
| `brand` | Liquid | `nested` | The brand assets for the store. |
| `brand_color` | Liquid | `nested` | The colors defined as part of a store's brand assets. |
| `brand_colors` | Liquid | `nested` | The color groups defined as part of a store's brand assets. |
| `settings` | Liquid | `map` | Allows you to access all of the theme's settings from the settings_schema.json file. |
| `theme` | Liquid | `nested` | Information about the current theme. |
| `policy` | Liquid | `nested` | A store policy, such as a privacy or return policy. |
| `location` | Liquid | `nested` | A store location. |
| `images` | Liquid | `map` | All of the images that have been uploaded to a store. |

## Page, layout and request (14)

| Object | Origin | Kind | Description |
|---|---|---|---|
| `canonical_url` | Liquid | `scalar` | The canonical URL for the current page. |
| `content_for_header` | Liquid | `html` | Dynamically returns all scripts required by the storefront platform. |
| `content_for_index` | Liquid | `html` | Dynamically returns the content of sections to be rendered on the home page. |
| `content_for_layout` | Liquid | `html` | Dynamically returns content based on the current template. |
| `handle` | Liquid | `scalar` | The handle of the resource associated with the current template. |
| `page_description` | Liquid | `scalar` | The meta description of the current page. |
| `page_image` | Liquid | `global` | An image to be shown in search engine listings and social media previews for the current page. |
| `page_title` | Liquid | `scalar` | The page title of the current page. |
| `powered_by_link` | Liquid | `html` | Creates an HTML link element that links to a localized version of the platform site, based on the locale of the store. |
| `request` | Liquid | `nested` | Information about the current URL and the associated page. |
| `routes` | Liquid | `nested` | Allows you to generate standard URLs for the storefront. |
| `template` | Liquid | `nested` | Information about the current template. |
| `current_page` | Liquid | `scalar` | The current page number. |
| `self` | Liquid | `global` | The current Liquid scope. |

## Catalog (16)

| Object | Origin | Kind | Description |
|---|---|---|---|
| `all_products` | Liquid | `map` | All of the products on a store. |
| `product` | Liquid | `nested` | A product in the store. |
| `variant` | Liquid | `nested` | A product variant. |
| `collection` | Liquid | `nested` | A collection in a store. |
| `collections` | Liquid | `map` | All of the collections on a store. |
| `product_option` | Liquid | `nested` | A product option, such as size or color. |
| `product_option_value` | Liquid | `nested` | A product option value, such as "red" for the option "color". |
| `option_with_value` | Liquid | `nested` | A product option paired with the value selected for a variant. |
| `swatch` | Liquid | `nested` | Color and image for visual representation. Available for product option values and filter values. |
| `taxonomy_category` | Liquid | `nested` | The taxonomy category for a product |
| `quantity_rule` | Liquid | `nested` | A variant order quantity rule. |
| `quantity_price_break` | Liquid | `nested` | The per-unit price of a variant when purchasing the minimum quantity or more. |
| `unit_price_measurement` | Liquid | `nested` | Information about how units of a product variant are measured. It's used to calculate unit prices. |
| `recommendations` | Liquid | `nested` | Product recommendations for a specific product based on sales data, product descriptions, and collection relationships. |
| `closest` | Liquid | `global` | A drop that holds resources of different types that are the closest to the current context |
| `store_availability` | Liquid | `nested` | A variant's inventory information for a physical store location. |

## Media, files, fonts and colors (15)

| Object | Origin | Kind | Description |
|---|---|---|---|
| `image` | Liquid | `nested` | An image, such as a product or collection image. |
| `image_presentation` | Liquid | `nested` | The presentation settings for an image. |
| `media` | Liquid | `nested` | An abstract media object that can represent the following object types: |
| `video` | Liquid | `nested` | Information about a video uploaded as product media or a file_reference metafield. |
| `video_source` | Liquid | `nested` | Information about the source files for a video. |
| `external_video` | Liquid | `nested` | Information about an external video from YouTube or Vimeo. |
| `model` | Liquid | `nested` | A 3D model uploaded as product media. |
| `model_source` | Liquid | `nested` | A model source file. |
| `generic_file` | Liquid | `nested` | A file from a file_reference type metafield that is neither an image or video. |
| `focal_point` | Liquid | `nested` | The focal point for an image. |
| `font` | Liquid | `nested` | A font from a font_picker setting. |
| `color` | Liquid | `nested` | A color from a color setting. |
| `color_scheme` | Liquid | `nested` | A color_scheme from a color_scheme setting. |
| `color_scheme_group` | Liquid | `map` | A color_scheme_group from a color_scheme_group setting. |
| `url` | Liquid | `scalar` | A URL object from a url setting or a url metafield. |

## Cart, checkout and orders (16)

| Object | Origin | Kind | Description |
|---|---|---|---|
| `cart` | Liquid | `nested` | A customer’s cart. |
| `line_item` | Liquid | `nested` | A line in a cart, checkout, or order. Each line item represents a product variant. |
| `instructions` | Liquid | `nested` | The instructions for a nested cart line item. |
| `parent_relationship` | Liquid | `nested` | Information about the parent relationship for a nested cart line item. |
| `checkout` | Liquid | `nested` | A customer's checkout. |
| `order` | Liquid | `nested` | An order. |
| `fulfillment` | Liquid | `nested` | An order fulfillment, which includes information like the line items being fulfilled and shipment tracking. |
| `shipping_method` | Liquid | `nested` | Information about the shipping method for an order. |
| `tax_line` | Liquid | `nested` | Information about a tax line of a checkout or order. |
| `transaction` | Liquid | `nested` | A transaction associated with a checkout or order. |
| `transaction_payment_details` | Liquid | `nested` | Information about the payment methods used for a transaction. |
| `pending_payment_instruction_input` | Liquid | `nested` | Header-value pairs that make up the list of payment information specific to the payment method. This information can be be used by the customer to complete the |
| `discount` | Liquid | `nested` | A discount applied to a cart, line item, or order. |
| `discount_allocation` | Liquid | `nested` | Information about how a discount affects an item. |
| `discount_application` | Liquid | `nested` | Information about the intent of a discount. |
| `money` | Liquid | `nested` | A money value, in the the customer's local (presentment) currency. |

## Payments and gift cards (6)

| Object | Origin | Kind | Description |
|---|---|---|---|
| `additional_checkout_buttons` | Liquid | `scalar` | Returns true if a store has any payment providers with offsite checkouts, such as PayPal Express Checkout. |
| `content_for_additional_checkout_buttons` | Liquid | `html` | Returns checkout buttons for any active payment providers with offsite checkouts. |
| `customer_payment_method` | Liquid | `nested` | A customer's saved payment method. |
| `gift_card` | Liquid | `nested` | A gift card that's been issued to a customer or a recipient. |
| `recipient` | Liquid | `nested` | A recipient that is associated with a gift card. |
| `store_credit_account` | Liquid | `nested` | A store credit account owned by a customer. |

## Customer and B2B (6)

| Object | Origin | Kind | Description |
|---|---|---|---|
| `customer` | Liquid | `nested` | A customer of the store. |
| `address` | Liquid | `nested` | An address, such as a customer address or order shipping address. |
| `company` | Liquid | `nested` | A company that a customer is purchasing for. |
| `company_address` | Liquid | `nested` | The address of a company location. |
| `company_location` | Liquid | `nested` | A location of the company that a customer is purchasing for. |
| `user` | Liquid | `nested` | The author of a blog article. |

## Localization and markets (7)

| Object | Origin | Kind | Description |
|---|---|---|---|
| `localization` | Liquid | `nested` | Information about the countries and languages that are available on a store. |
| `country` | Liquid | `nested` | A country supported by the store's localization options. |
| `currency` | Liquid | `nested` | Information about a currency, like the ISO code and symbol. |
| `market` | Liquid | `nested` | A group of one or more regions of the world that a merchant is targeting for sales. |
| `shop_locale` | Liquid | `nested` | A language in a store. |
| `all_country_option_tags` | Liquid | `html` | Creates an <option> tag for each country. |
| `country_option_tags` | Liquid | `html` | Creates an <option> tag for each country and region that's included in a shipping zone on the Shipping page of the store admin. |

## Content, blogs and navigation (10)

| Object | Origin | Kind | Description |
|---|---|---|---|
| `article` | Liquid | `nested` | An article, or blog post, in a blog. |
| `articles` | Liquid | `map` | All of the articles across the blogs in the store. |
| `blog` | Liquid | `nested` | Information about a specific blog in the store. |
| `blogs` | Liquid | `map` | All of the blogs in the store. |
| `comment` | Liquid | `nested` | An article comment. |
| `page` | Liquid | `nested` | A page on a store. |
| `pages` | Liquid | `map` | All of the pages on a store. |
| `link` | Liquid | `nested` | A link in a menu. |
| `linklist` | Liquid | `nested` | A menu in a store. |
| `linklists` | Liquid | `map` | All of the menus in a store. |

## Search and collection filtering (8)

| Object | Origin | Kind | Description |
|---|---|---|---|
| `search` | Liquid | `nested` | Information about a storefront search query. |
| `filter` | Liquid | `nested` | A storefront filter. |
| `filter_value` | Liquid | `nested` | A specific value of a filter. |
| `filter_value_display` | Liquid | `nested` | The visual representation of a filter value. |
| `predictive_search` | Liquid | `nested` | Information about the results from a predictive search query through the Predictive Search API. |
| `predictive_search_resources` | Liquid | `nested` | Contains arrays of objects for each resource type that can be returned by a predictive search query. |
| `sort_option` | Liquid | `nested` | A sort option for a collection or search results page. |
| `current_tags` | Liquid | `nested` | The currently applied tags. |

## Metafields and metaobjects (9)

| Object | Origin | Kind | Description |
|---|---|---|---|
| `metafield` | Liquid | `nested` | A metafield attached to a parent object. |
| `metafield_namespace` | Liquid | `map` | The metafields in a namespace. |
| `metafields` | Liquid | `map` | The metafields attached to an object, grouped by namespace. |
| `metaobject` | Liquid | `nested` | A metaobject entry, which includes the values for a set of fields. The set is defined by the parent metaobject_definition. |
| `metaobject_definition` | Liquid | `nested` | A metaobject_definition defines the structure of a metaobject type for the store, which consists of a merchant-defined set of field definitions. |
| `metaobject_system` | Liquid | `nested` | Basic information about a metaobject. These properties are grouped under the system object to avoid collisions between system property names and user-defined me |
| `metaobjects` | Liquid | `map` | All of the metaobjects of the store. |
| `measurement` | Liquid | `nested` | A measurement from one of the following metafield types: |
| `rating` | Liquid | `nested` | Information for a rating type metafield. |

## Selling plans and subscriptions (8)

| Object | Origin | Kind | Description |
|---|---|---|---|
| `selling_plan` | Liquid | `nested` | Information about the intent of how a specific selling plan affects a line item. |
| `selling_plan_allocation` | Liquid | `nested` | Information about how a specific selling plan affects a line item. |
| `selling_plan_allocation_price_adjustment` | Liquid | `nested` | The resulting price from the intent of the associated selling_plan_price_adjustment. |
| `selling_plan_checkout_charge` | Liquid | `nested` | Information about how a specific selling plan affects the amount that a customer needs to pay for a line item at checkout. |
| `selling_plan_group` | Liquid | `nested` | Information about a specific group of selling plans that include any of a product's variants. |
| `selling_plan_group_option` | Liquid | `nested` | Information about a specific option in a selling plan group. |
| `selling_plan_option` | Liquid | `nested` | Information about a selling plan's value for a specific selling_plan_group_option. |
| `selling_plan_price_adjustment` | Liquid | `nested` | Information about how a selling plan changes the price of a variant for a given period of time. |

## Sections, blocks, forms, loops and pagination (9)

| Object | Origin | Kind | Description |
|---|---|---|---|
| `section` | Liquid | `nested` | The properties and settings of a section. |
| `block` | Liquid | `nested` | The content and settings of a section block. |
| `app` | Liquid | `nested` | An app. This object is usually used to access app-specific information for use with theme app extensions. |
| `form` | Liquid | `nested` | Information about a form created by a form tag. |
| `form_errors` | Liquid | `nested` | The error category strings for errors from a form created by a form tag. |
| `forloop` | Liquid | `nested` | Information about a parent for loop. |
| `tablerowloop` | Liquid | `nested` | Information about a parent tablerow loop. |
| `paginate` | Liquid | `nested` | Information about the pagination inside a set of paginate tags. |
| `part` | Liquid | `nested` | A part in the navigation for pagination. |

## SEO files and scripts (7)

| Object | Origin | Kind | Description |
|---|---|---|---|
| `robots` | Liquid | `nested` | The default rule groups for the robots.txt file. |
| `group` | Liquid | `nested` | A group of rules for the robots.txt file. |
| `rule` | Liquid | `nested` | A rule for the robots.txt file, which tells crawlers which pages can, or can't, be accessed. |
| `sitemap` | Liquid | `nested` | The sitemap for a specific group in the robots.txt file. |
| `user_agent` | Liquid | `nested` | The user-agent, which is the name of the crawler, for a specific group in the robots.txt file. |
| `script` | Liquid | `nested` | Information about a storefront script. |
| `scripts` | Liquid | `nested` | The active scripts, of each script type, on the store. |

## Vendiac core roots (3)

| Object | Origin | Kind | Description |
|---|---|---|---|
| `store` | Vendiac | `global` | Vendiac store record root (sibling of shop). |
| `products` | Vendiac | `global` | Product list for the current page or search results. |
| `markets` | Vendiac | `global` | List of active Vendiac markets for multi-region commerce. |

## Vendiac payments and PromptPay (8)

| Object | Origin | Kind | Description |
|---|---|---|---|
| `promptpay` | Vendiac | `global` | PromptPay merchant QR payment record with real EMVCo TLV payload and CRC-16. |
| `promptpay_qr` | Vendiac | `nested` | Generated scannable PromptPay QR code with payload, inline SVG, size and expiry. |
| `payment_methods` | Vendiac | `global` | Store's enabled checkout payment methods (cards, PromptPay, bank transfer, wallets, COD, installments). |
| `payment_method` | Vendiac | `nested` | Single checkout payment method configuration. |
| `bank_account` | Vendiac | `global` | Bank-transfer account details shown at checkout with masked account number. |
| `wallet_payment` | Vendiac | `nested` | E-wallet payment option (TrueMoney, LINE Pay, ShopeePay, Apple Pay). |
| `installment_plan` | Vendiac | `nested` | Installment payment plan with computed monthly amount and interest rate. |
| `tax_invoice` | Vendiac | `nested` | Thai full tax invoice request and issued invoice record. |

## Vendiac pricing and FX (2)

| Object | Origin | Kind | Description |
|---|---|---|---|
| `exchange_rates` | Vendiac | `global` | Currency conversion table keyed by ISO code with base currency and timestamp. |
| `market_price` | Vendiac | `nested` | Resolved product or variant price for the active market (fixed or FX converted). |

## Vendiac bundles, coupons and merchandising (7)

| Object | Origin | Kind | Description |
|---|---|---|---|
| `bundle` | Vendiac | `template` | Product bundle with computed savings and component availability. |
| `bundles` | Vendiac | `global` | All store bundles keyed by handle with a values list. |
| `bundle_component` | Vendiac | `nested` | Single component item inside a product bundle. |
| `coupon` | Vendiac | `nested` | Discount code available to the customer with eligibility details. |
| `flash_sale` | Vendiac | `global` | Timed flash sale with computed active state and featured products. |
| `preorder` | Vendiac | `nested` | Variant preorder availability, ship date, deposit and merchant message. |
| `back_in_stock` | Vendiac | `nested` | Back-in-stock notification signup status for an out-of-stock variant. |

## Vendiac reviews, wishlist and Q&A (6)

| Object | Origin | Kind | Description |
|---|---|---|---|
| `wishlist` | Vendiac | `global` | Current customer's saved wishlist with computed item count and share link. |
| `wishlist_item` | Vendiac | `nested` | Single saved item inside a wishlist. |
| `review` | Vendiac | `nested` | Verified product review with star rating, body, author and images. |
| `reviews` | Vendiac | `global` | Product review list paired with its computed aggregate summary. |
| `review_summary` | Vendiac | `nested` | Computed aggregate rating: average score, total count, and 1-5 star distribution. |
| `question` | Vendiac | `nested` | Product Q&A question with merchant/community answers. |

## Vendiac loyalty and referrals (4)

| Object | Origin | Kind | Description |
|---|---|---|---|
| `loyalty_account` | Vendiac | `global` | Customer loyalty points balance, active tier, next-tier progress and history. |
| `loyalty_tier` | Vendiac | `nested` | Loyalty membership tier definition and benefits. |
| `reward` | Vendiac | `nested` | Redeemable loyalty reward entry. |
| `referral` | Vendiac | `global` | Customer referral program code, share URL, referred count and reward. |

## Vendiac fulfillment, tracking and returns (8)

| Object | Origin | Kind | Description |
|---|---|---|---|
| `digital_download` | Vendiac | `nested` | Digital product file delivered after purchase with secure download URL. |
| `shipment` | Vendiac | `nested` | Order shipment record with carrier, tracking URL, status and timeline events. |
| `tracking_event` | Vendiac | `nested` | Single courier milestone event in a shipment timeline. |
| `return_request` | Vendiac | `nested` | Customer return/RMA request record with line items and status. |
| `refund` | Vendiac | `nested` | Issued refund record on an order. |
| `pickup_point` | Vendiac | `nested` | Retail pickup location or parcel drop-off point. |
| `delivery_estimate` | Vendiac | `global` | Estimated delivery date window for the active destination. |
| `shipping_zone` | Vendiac | `nested` | Configured shipping zone with covered countries and rates. |

## Vendiac storefront, SEO and LINE OA (11)

| Object | Origin | Kind | Description |
|---|---|---|---|
| `breadcrumbs` | Vendiac | `global` | Navigation breadcrumb trail for the current page. |
| `seo` | Vendiac | `global` | Computed SEO metadata for the current page including canonical, OG image and hreflang alternates. |
| `social_links` | Vendiac | `global` | Store social media profile URLs (Facebook, Instagram, TikTok, LINE, YouTube, X). |
| `announcement` | Vendiac | `global` | Active store announcement bar item with schedule and link. |
| `consent` | Vendiac | `global` | Visitor cookie and privacy consent preferences. |
| `size_chart` | Vendiac | `nested` | Structured product size chart with columns, rows and measurement unit. |
| `faq` | Vendiac | `nested` | Structured FAQ item with question, answer and category. |
| `store_hours` | Vendiac | `global` | Weekly opening hours per weekday for a store location. |
| `recently_viewed` | Vendiac | `global` | Recently viewed products for the current visitor. |
| `app_block` | Vendiac | `nested` | Registered Vendiac app block mounted in a theme slot. |
| `line_official_account` | Vendiac | `global` | Store LINE Official Account handle, add-friend URL and scannable QR code. |

