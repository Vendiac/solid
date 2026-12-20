/**
 * Vendiac Solid commerce object registry: single source of truth for all 189 commerce objects.
 * 140 Liquid-compatible objects + 49 Vendiac-native commerce objects = 189 registered objects.
 */

export type ObjectOrigin = "liquid" | "vendiac";
export type ObjectKind = "global" | "template" | "nested" | "scalar" | "map" | "html";

export interface ObjectSchemaEntry {
  readonly name: string;
  readonly origin: ObjectOrigin;
  readonly category: string;
  readonly kind: ObjectKind;
  readonly description: string;
  readonly open?: boolean;
  readonly deprecated?: boolean;
  readonly properties: Readonly<Record<string, string>>;
}

const RAW_OBJECT_REGISTRY: ObjectSchemaEntry[] = [
  {
    "name": "shop",
    "origin": "liquid",
    "category": "store-and-brand",
    "kind": "nested",
    "description": "Information about the store, such as the store address, the total number of products, and various settings.",
    "open": true,
    "properties": {
      "address": "any",
      "brand": "any",
      "collections_count": "any",
      "country": "any",
      "currency": "any",
      "customer_accounts_enabled": "any",
      "customer_accounts_optional": "any",
      "description": "any",
      "domain": "any",
      "email": "any",
      "enabled_currencies": "any",
      "enabled_payment_types": "any",
      "founded_date": "any",
      "id": "any",
      "locale": "any",
      "metafields": "any",
      "metaobjects": "any",
      "money_format": "any",
      "money_with_currency_format": "any",
      "name": "any",
      "password_message": "any",
      "permanent_domain": "any",
      "phone": "any",
      "policies": "any",
      "privacy_policy": "any",
      "products_count": "any",
      "published_locales": "any",
      "refund_policy": "any",
      "search_types": "any",
      "secure_url": "any",
      "settings": "any",
      "shipping_policy": "any",
      "slug": "any",
      "subscription_policy": "any",
      "taxes_included": "any",
      "terms_of_service": "any",
      "types": "any",
      "url": "any",
      "vendors": "any"
    }
  },
  {
    "name": "brand",
    "origin": "liquid",
    "category": "store-and-brand",
    "kind": "nested",
    "description": "The brand assets for the store.",
    "properties": {
      "cover_image": "any",
      "favicon_url": "any",
      "logo": "any",
      "metafields": "any",
      "short_description": "any",
      "slogan": "any",
      "square_logo": "any"
    }
  },
  {
    "name": "brand_color",
    "origin": "liquid",
    "category": "store-and-brand",
    "kind": "nested",
    "description": "The colors defined as part of a store's brand assets.",
    "properties": {
      "alpha": "any",
      "blue": "any",
      "green": "any",
      "hex": "any",
      "red": "any",
      "rgb": "any",
      "rgba": "any"
    }
  },
  {
    "name": "brand_colors",
    "origin": "liquid",
    "category": "store-and-brand",
    "kind": "nested",
    "description": "The color groups defined as part of a store's brand assets.",
    "properties": {
      "secondary": "any"
    }
  },
  {
    "name": "settings",
    "origin": "liquid",
    "category": "store-and-brand",
    "kind": "map",
    "description": "Allows you to access all of the theme's settings from the settings_schema.json file.",
    "open": true,
    "properties": {}
  },
  {
    "name": "theme",
    "origin": "liquid",
    "category": "store-and-brand",
    "kind": "nested",
    "description": "Information about the current theme.",
    "properties": {
      "id": "any",
      "name": "any",
      "role": "any",
      "schema_name": "any",
      "schema_version": "any",
      "version": "any"
    }
  },
  {
    "name": "policy",
    "origin": "liquid",
    "category": "store-and-brand",
    "kind": "nested",
    "description": "A store policy, such as a privacy or return policy.",
    "properties": {
      "id": "any",
      "title": "any",
      "url": "any"
    }
  },
  {
    "name": "location",
    "origin": "liquid",
    "category": "store-and-brand",
    "kind": "nested",
    "description": "A store location.",
    "properties": {
      "id": "any",
      "latitude": "any",
      "longitude": "any",
      "metafields": "any",
      "name": "any"
    }
  },
  {
    "name": "images",
    "origin": "liquid",
    "category": "store-and-brand",
    "kind": "map",
    "description": "All of the images that have been uploaded to a store.",
    "open": true,
    "properties": {}
  },
  {
    "name": "canonical_url",
    "origin": "liquid",
    "category": "page-and-request",
    "kind": "scalar",
    "description": "The canonical URL for the current page.",
    "properties": {}
  },
  {
    "name": "content_for_header",
    "origin": "liquid",
    "category": "page-and-request",
    "kind": "html",
    "description": "Dynamically returns all scripts required by the storefront platform.",
    "properties": {}
  },
  {
    "name": "content_for_index",
    "origin": "liquid",
    "category": "page-and-request",
    "kind": "html",
    "description": "Dynamically returns the content of sections to be rendered on the home page.",
    "properties": {}
  },
  {
    "name": "content_for_layout",
    "origin": "liquid",
    "category": "page-and-request",
    "kind": "html",
    "description": "Dynamically returns content based on the current template.",
    "properties": {}
  },
  {
    "name": "handle",
    "origin": "liquid",
    "category": "page-and-request",
    "kind": "scalar",
    "description": "The handle of the resource associated with the current template.",
    "properties": {}
  },
  {
    "name": "page_description",
    "origin": "liquid",
    "category": "page-and-request",
    "kind": "scalar",
    "description": "The meta description of the current page.",
    "properties": {}
  },
  {
    "name": "page_image",
    "origin": "liquid",
    "category": "page-and-request",
    "kind": "global",
    "description": "An image to be shown in search engine listings and social media previews for the current page.",
    "properties": {}
  },
  {
    "name": "page_title",
    "origin": "liquid",
    "category": "page-and-request",
    "kind": "scalar",
    "description": "The page title of the current page.",
    "properties": {}
  },
  {
    "name": "powered_by_link",
    "origin": "liquid",
    "category": "page-and-request",
    "kind": "html",
    "description": "Creates an HTML link element that links to a localized version of the platform site, based on the locale of the store.",
    "properties": {}
  },
  {
    "name": "request",
    "origin": "liquid",
    "category": "page-and-request",
    "kind": "nested",
    "description": "Information about the current URL and the associated page.",
    "open": true,
    "properties": {
      "design_mode": "any",
      "headers": "any",
      "host": "any",
      "locale": "any",
      "method": "any",
      "origin": "any",
      "page": "any",
      "page_type": "any",
      "path": "any",
      "query": "any",
      "user_agent": "any",
      "visual_preview_mode": "any"
    }
  },
  {
    "name": "routes",
    "origin": "liquid",
    "category": "page-and-request",
    "kind": "nested",
    "description": "Allows you to generate standard URLs for the storefront.",
    "properties": {
      "account_addresses_url": "any",
      "account_login_url": "any",
      "account_logout_url": "any",
      "account_profile_url": "any",
      "account_recover_url": "any",
      "account_register_url": "any",
      "account_url": "any",
      "all_products_collection_url": "any",
      "cart_add_url": "any",
      "cart_change_url": "any",
      "cart_clear_url": "any",
      "cart_update_url": "any",
      "cart_url": "any",
      "collections_url": "any",
      "predictive_search_url": "any",
      "product_recommendations_url": "any",
      "root_url": "any",
      "search_url": "any",
      "storefront_login_url": "any"
    }
  },
  {
    "name": "template",
    "origin": "liquid",
    "category": "page-and-request",
    "kind": "nested",
    "description": "Information about the current template.",
    "properties": {
      "directory": "any",
      "name": "any",
      "suffix": "any"
    }
  },
  {
    "name": "current_page",
    "origin": "liquid",
    "category": "page-and-request",
    "kind": "scalar",
    "description": "The current page number.",
    "properties": {}
  },
  {
    "name": "self",
    "origin": "liquid",
    "category": "page-and-request",
    "kind": "global",
    "description": "The current Liquid scope.",
    "properties": {
      "handle": "any",
      "id": "any",
      "title": "any",
      "type": "any"
    }
  },
  {
    "name": "all_products",
    "origin": "liquid",
    "category": "catalog",
    "kind": "map",
    "description": "All of the products on a store.",
    "open": true,
    "properties": {}
  },
  {
    "name": "product",
    "origin": "liquid",
    "category": "catalog",
    "kind": "nested",
    "description": "A product in the store.",
    "properties": {
      "available": "any",
      "category": "any",
      "collections": "any",
      "compare_at_price": "any",
      "compare_at_price_max": "any",
      "compare_at_price_min": "any",
      "compare_at_price_varies": "any",
      "content": "any",
      "created_at": "any",
      "currency": "any",
      "description": "any",
      "dimensions": "any",
      "featured_image": "any",
      "featured_media": "any",
      "finish": "any",
      "first_available_variant": "any",
      "gift_card": "any",
      "handle": "any",
      "has_only_default_variant": "any",
      "id": "any",
      "image": "any",
      "images": "any",
      "in_stock": "any",
      "inventory_quantity": "any",
      "material": "any",
      "media": "any",
      "metafields": "any",
      "options": "any",
      "options_by_name": "any",
      "options_with_values": "any",
      "origin": "any",
      "price": "any",
      "price_max": "any",
      "price_min": "any",
      "price_varies": "any",
      "published_at": "any",
      "quantity_price_breaks_configured": "any",
      "requires_selling_plan": "any",
      "selected_or_first_available_selling_plan_allocation": "any",
      "selected_or_first_available_variant": "any",
      "selected_selling_plan": "any",
      "selected_selling_plan_allocation": "any",
      "selected_variant": "any",
      "selling_plan_groups": "any",
      "sizes": "any",
      "sku": "any",
      "tags": "any",
      "template_suffix": "any",
      "title": "any",
      "type": "any",
      "url": "any",
      "variants": "any",
      "variants_count": "any",
      "vendor": "any"
    }
  },
  {
    "name": "variant",
    "origin": "liquid",
    "category": "catalog",
    "kind": "nested",
    "description": "A product variant.",
    "properties": {
      "available": "any",
      "barcode": "any",
      "compare_at_price": "any",
      "featured_image": "any",
      "featured_media": "any",
      "id": "any",
      "image": "any",
      "incoming": "any",
      "inventory_management": "any",
      "inventory_policy": "any",
      "inventory_quantity": "any",
      "matched": "any",
      "metafields": "any",
      "name": "any",
      "next_incoming_date": "any",
      "option1": "any",
      "option2": "any",
      "option3": "any",
      "options": "any",
      "options_with_values": "any",
      "price": "any",
      "product": "any",
      "public_title": "any",
      "quantity_price_breaks": "any",
      "quantity_price_breaks_configured": "any",
      "quantity_rule": "any",
      "requires_selling_plan": "any",
      "requires_shipping": "any",
      "selected": "any",
      "selected_selling_plan_allocation": "any",
      "selling_plan_allocations": "any",
      "sku": "any",
      "store_availabilities": "any",
      "taxable": "any",
      "title": "any",
      "unit_price": "any",
      "unit_price_measurement": "any",
      "url": "any",
      "weight": "any",
      "weight_in_unit": "any",
      "weight_unit": "any"
    }
  },
  {
    "name": "collection",
    "origin": "liquid",
    "category": "catalog",
    "kind": "nested",
    "description": "A collection in a store.",
    "properties": {
      "all_products_count": "any",
      "all_tags": "any",
      "all_types": "any",
      "all_vendors": "any",
      "current_type": "any",
      "current_vendor": "any",
      "default_sort_by": "any",
      "description": "any",
      "featured_image": "any",
      "filters": "any",
      "handle": "any",
      "id": "any",
      "image": "any",
      "metafields": "any",
      "next_product": "any",
      "previous_product": "any",
      "products": "any",
      "products_count": "any",
      "published_at": "any",
      "sort_by": "any",
      "sort_options": "any",
      "tags": "any",
      "template_suffix": "any",
      "title": "any",
      "url": "any"
    }
  },
  {
    "name": "collections",
    "origin": "liquid",
    "category": "catalog",
    "kind": "map",
    "description": "All of the collections on a store.",
    "open": true,
    "properties": {}
  },
  {
    "name": "product_option",
    "origin": "liquid",
    "category": "catalog",
    "kind": "nested",
    "description": "A product option, such as size or color.",
    "properties": {
      "position": "any",
      "selected_value": "any",
      "values": "any"
    }
  },
  {
    "name": "product_option_value",
    "origin": "liquid",
    "category": "catalog",
    "kind": "nested",
    "description": "A product option value, such as \"red\" for the option \"color\".",
    "properties": {
      "id": "any",
      "name": "any",
      "product_url": "any",
      "selected": "any",
      "swatch": "any",
      "variant": "any"
    }
  },
  {
    "name": "option_with_value",
    "origin": "liquid",
    "category": "catalog",
    "kind": "nested",
    "description": "A product option paired with the value selected for a variant.",
    "properties": {
      "value": "any"
    }
  },
  {
    "name": "swatch",
    "origin": "liquid",
    "category": "catalog",
    "kind": "nested",
    "description": "Color and image for visual representation. Available for product option values and filter values.",
    "properties": {
      "image": "any"
    }
  },
  {
    "name": "taxonomy_category",
    "origin": "liquid",
    "category": "catalog",
    "kind": "nested",
    "description": "The taxonomy category for a product",
    "properties": {
      "gid": "any",
      "id": "any",
      "name": "any"
    }
  },
  {
    "name": "quantity_rule",
    "origin": "liquid",
    "category": "catalog",
    "kind": "nested",
    "description": "A variant order quantity rule.",
    "properties": {
      "max": "any",
      "min": "any"
    }
  },
  {
    "name": "quantity_price_break",
    "origin": "liquid",
    "category": "catalog",
    "kind": "nested",
    "description": "The per-unit price of a variant when purchasing the minimum quantity or more.",
    "properties": {
      "price": "any"
    }
  },
  {
    "name": "unit_price_measurement",
    "origin": "liquid",
    "category": "catalog",
    "kind": "nested",
    "description": "Information about how units of a product variant are measured. It's used to calculate unit prices.",
    "properties": {
      "quantity_unit": "any",
      "quantity_value": "any",
      "reference_unit": "any",
      "reference_value": "any"
    }
  },
  {
    "name": "recommendations",
    "origin": "liquid",
    "category": "catalog",
    "kind": "nested",
    "description": "Product recommendations for a specific product based on sales data, product descriptions, and collection relationships.",
    "properties": {
      "performed": "any",
      "products": "any",
      "products_count": "any"
    }
  },
  {
    "name": "closest",
    "origin": "liquid",
    "category": "catalog",
    "kind": "global",
    "description": "A drop that holds resources of different types that are the closest to the current context",
    "properties": {
      "blog": "any",
      "collection": "any",
      "metaobject": "any",
      "page": "any",
      "product": "any"
    }
  },
  {
    "name": "store_availability",
    "origin": "liquid",
    "category": "catalog",
    "kind": "nested",
    "description": "A variant's inventory information for a physical store location.",
    "properties": {
      "location": "any",
      "physical_storefront": "any",
      "pick_up_enabled": "any",
      "pick_up_time": "any"
    }
  },
  {
    "name": "image",
    "origin": "liquid",
    "category": "media-and-design",
    "kind": "nested",
    "description": "An image, such as a product or collection image.",
    "properties": {
      "aspect_ratio": "any",
      "attached_to_variant": "any",
      "height": "any",
      "id": "any",
      "media_type": "any",
      "position": "any",
      "presentation": "any",
      "preview_image": "any",
      "product_id": "any",
      "src": "any",
      "variants": "any",
      "width": "any"
    }
  },
  {
    "name": "image_presentation",
    "origin": "liquid",
    "category": "media-and-design",
    "kind": "nested",
    "description": "The presentation settings for an image.",
    "properties": {
      "focal_point": "any"
    }
  },
  {
    "name": "media",
    "origin": "liquid",
    "category": "media-and-design",
    "kind": "nested",
    "description": "An abstract media object that can represent the following object types:",
    "properties": {
      "id": "any",
      "media_type": "any",
      "position": "any",
      "preview_image": "any"
    }
  },
  {
    "name": "video",
    "origin": "liquid",
    "category": "media-and-design",
    "kind": "nested",
    "description": "Information about a video uploaded as product media or a file_reference metafield.",
    "properties": {
      "aspect_ratio": "any",
      "duration": "any",
      "id": "any",
      "media_type": "any",
      "position": "any",
      "preview_image": "any",
      "sources": "any"
    }
  },
  {
    "name": "video_source",
    "origin": "liquid",
    "category": "media-and-design",
    "kind": "nested",
    "description": "Information about the source files for a video.",
    "properties": {
      "height": "any",
      "mime_type": "any",
      "url": "any",
      "width": "any"
    }
  },
  {
    "name": "external_video",
    "origin": "liquid",
    "category": "media-and-design",
    "kind": "nested",
    "description": "Information about an external video from YouTube or Vimeo.",
    "properties": {
      "aspect_ratio": "any",
      "external_id": "any",
      "host": "any",
      "id": "any",
      "media_type": "any",
      "position": "any",
      "preview_image": "any"
    }
  },
  {
    "name": "model",
    "origin": "liquid",
    "category": "media-and-design",
    "kind": "nested",
    "description": "A 3D model uploaded as product media.",
    "properties": {
      "id": "any",
      "media_type": "any",
      "position": "any",
      "preview_image": "any",
      "sources": "any"
    }
  },
  {
    "name": "model_source",
    "origin": "liquid",
    "category": "media-and-design",
    "kind": "nested",
    "description": "A model source file.",
    "properties": {
      "mime_type": "any",
      "url": "any"
    }
  },
  {
    "name": "generic_file",
    "origin": "liquid",
    "category": "media-and-design",
    "kind": "nested",
    "description": "A file from a file_reference type metafield that is neither an image or video.",
    "properties": {
      "id": "any",
      "media_type": "any",
      "position": "any",
      "preview_image": "any",
      "url": "any"
    }
  },
  {
    "name": "focal_point",
    "origin": "liquid",
    "category": "media-and-design",
    "kind": "nested",
    "description": "The focal point for an image.",
    "properties": {
      "y": "any"
    }
  },
  {
    "name": "font",
    "origin": "liquid",
    "category": "media-and-design",
    "kind": "nested",
    "description": "A font from a font_picker setting.",
    "properties": {
      "fallback_families": "any",
      "family": "any",
      "style": "any",
      "system": "any",
      "variants": "any",
      "weight": "any"
    }
  },
  {
    "name": "color",
    "origin": "liquid",
    "category": "media-and-design",
    "kind": "nested",
    "description": "A color from a color setting.",
    "properties": {
      "alpha": "any",
      "blue": "any",
      "chroma": "any",
      "color_space": "any",
      "green": "any",
      "hex": "any",
      "hue": "any",
      "lightness": "any",
      "oklch": "any",
      "oklcha": "any",
      "red": "any",
      "rgb": "any",
      "rgba": "any",
      "saturation": "any"
    }
  },
  {
    "name": "color_scheme",
    "origin": "liquid",
    "category": "media-and-design",
    "kind": "nested",
    "description": "A color_scheme from a color_scheme setting.",
    "properties": {
      "settings": "any"
    }
  },
  {
    "name": "color_scheme_group",
    "origin": "liquid",
    "category": "media-and-design",
    "kind": "map",
    "description": "A color_scheme_group from a color_scheme_group setting.",
    "open": true,
    "properties": {}
  },
  {
    "name": "url",
    "origin": "liquid",
    "category": "media-and-design",
    "kind": "scalar",
    "description": "A URL object from a url setting or a url metafield.",
    "properties": {
      "type": "any",
      "url": "any"
    }
  },
  {
    "name": "cart",
    "origin": "liquid",
    "category": "cart-and-orders",
    "kind": "nested",
    "description": "A customer’s cart.",
    "properties": {
      "attributes": "any",
      "cart_level_discount_applications": "any",
      "checkout_charge_amount": "any",
      "currency": "any",
      "discount_applications": "any",
      "duties_included": "any",
      "empty": "any",
      "item_count": "any",
      "items": "any",
      "items_subtotal_price": "any",
      "note": "any",
      "original_total_price": "any",
      "requires_shipping": "any",
      "taxes_included": "any",
      "total_discount": "any",
      "total_price": "any",
      "total_weight": "any"
    }
  },
  {
    "name": "line_item",
    "origin": "liquid",
    "category": "cart-and-orders",
    "kind": "nested",
    "description": "A line in a cart, checkout, or order. Each line item represents a product variant.",
    "properties": {
      "available": "any",
      "discounted_price": "any",
      "error_message": "any",
      "final_line_price": "any",
      "final_price": "any",
      "fulfillment": "any",
      "fulfillment_service": "any",
      "gift_card": "any",
      "grams": "any",
      "id": "any",
      "image": "any",
      "instructions": "any",
      "item_components": "any",
      "key": "any",
      "line_level_discount_allocations": "any",
      "line_level_total_discount": "any",
      "line_price": "any",
      "message": "any",
      "options_with_values": "any",
      "original_line_price": "any",
      "original_price": "any",
      "parent_relationship": "any",
      "price": "any",
      "product": "any",
      "product_id": "any",
      "properties": "any",
      "quantity": "any",
      "requires_shipping": "any",
      "selling_plan_allocation": "any",
      "sku": "any",
      "successfully_fulfilled_quantity": "any",
      "tax_lines": "any",
      "taxable": "any",
      "title": "any",
      "total_discount": "any",
      "unit_price": "any",
      "unit_price_measurement": "any",
      "url": "any",
      "url_to_remove": "any",
      "variant": "any",
      "variant_id": "any",
      "vendor": "any"
    }
  },
  {
    "name": "instructions",
    "origin": "liquid",
    "category": "cart-and-orders",
    "kind": "nested",
    "description": "The instructions for a nested cart line item.",
    "properties": {
      "can_update_quantity": "any"
    }
  },
  {
    "name": "parent_relationship",
    "origin": "liquid",
    "category": "cart-and-orders",
    "kind": "nested",
    "description": "Information about the parent relationship for a nested cart line item.",
    "properties": {
      "child": "any",
      "parent": "any",
      "type": "any"
    }
  },
  {
    "name": "checkout",
    "origin": "liquid",
    "category": "cart-and-orders",
    "kind": "nested",
    "description": "A customer's checkout.",
    "deprecated": true,
    "properties": {
      "attributes": "any",
      "billing_address": "any",
      "buyer_accepts_marketing": "any",
      "cart_level_discount_applications": "any",
      "currency": "any",
      "customer": "any",
      "discount": "any",
      "discount_applications": "any",
      "discounts": "any",
      "discounts_amount": "any",
      "discounts_savings": "any",
      "email": "any",
      "financial_status": "any",
      "fulfilled_at": "any",
      "fulfilled_line_items": "any",
      "fulfillment_status": "any",
      "gift_cards_amount": "any",
      "id": "any",
      "item_count": "any",
      "line_items": "any",
      "line_items_subtotal_price": "any",
      "name": "any",
      "note": "any",
      "order": "any",
      "order_id": "any",
      "order_name": "any",
      "order_number": "any",
      "requires_shipping": "any",
      "shipping_address": "any",
      "shipping_method": "any",
      "shipping_price": "any",
      "tax_lines": "any",
      "tax_price": "any",
      "total_price": "any",
      "transactions": "any",
      "unavailable_line_items": "any",
      "unfulfilled_line_items": "any"
    }
  },
  {
    "name": "order",
    "origin": "liquid",
    "category": "cart-and-orders",
    "kind": "nested",
    "description": "An order.",
    "properties": {
      "billing_address": "any",
      "cancel_reason": "any",
      "cancel_reason_label": "any",
      "cancelled": "any",
      "cancelled_at": "any",
      "cart_level_discount_applications": "any",
      "confirmation_number": "any",
      "created_at": "any",
      "customer": "any",
      "customer_order_url": "any",
      "customer_url": "any",
      "discount_applications": "any",
      "email": "any",
      "financial_status": "any",
      "financial_status_label": "any",
      "fulfillment_status": "any",
      "fulfillment_status_label": "any",
      "id": "any",
      "item_count": "any",
      "line_items": "any",
      "line_items_subtotal_price": "any",
      "metafields": "any",
      "name": "any",
      "note": "any",
      "order_number": "any",
      "order_status_url": "any",
      "phone": "any",
      "pickup_in_store": "any",
      "shipping_address": "any",
      "shipping_methods": "any",
      "shipping_price": "any",
      "subtotal_line_items": "any",
      "subtotal_price": "any",
      "tags": "any",
      "tax_lines": "any",
      "tax_price": "any",
      "total_discounts": "any",
      "total_duties": "any",
      "total_net_amount": "any",
      "total_price": "any",
      "total_refunded_amount": "any",
      "transactions": "any"
    }
  },
  {
    "name": "fulfillment",
    "origin": "liquid",
    "category": "cart-and-orders",
    "kind": "nested",
    "description": "An order fulfillment, which includes information like the line items being fulfilled and shipment tracking.",
    "properties": {
      "fulfillment_line_items": "any",
      "item_count": "any",
      "tracking_company": "any",
      "tracking_number": "any",
      "tracking_numbers": "any",
      "tracking_url": "any"
    }
  },
  {
    "name": "shipping_method",
    "origin": "liquid",
    "category": "cart-and-orders",
    "kind": "nested",
    "description": "Information about the shipping method for an order.",
    "properties": {
      "handle": "any",
      "id": "any",
      "original_price": "any",
      "price_with_discounts": "any",
      "tax_lines": "any",
      "title": "any"
    }
  },
  {
    "name": "tax_line",
    "origin": "liquid",
    "category": "cart-and-orders",
    "kind": "nested",
    "description": "Information about a tax line of a checkout or order.",
    "properties": {
      "rate": "any",
      "rate_percentage": "any",
      "title": "any"
    }
  },
  {
    "name": "transaction",
    "origin": "liquid",
    "category": "cart-and-orders",
    "kind": "nested",
    "description": "A transaction associated with a checkout or order.",
    "properties": {
      "buyer_pending_payment_instructions": "any",
      "buyer_pending_payment_notice": "any",
      "created_at": "any",
      "gateway": "any",
      "gateway_display_name": "any",
      "id": "any",
      "kind": "any",
      "name": "any",
      "payment_details": "any",
      "receipt": "any",
      "show_buyer_pending_payment_instructions": "any",
      "status": "any",
      "status_label": "any"
    }
  },
  {
    "name": "transaction_payment_details",
    "origin": "liquid",
    "category": "cart-and-orders",
    "kind": "nested",
    "description": "Information about the payment methods used for a transaction.",
    "properties": {
      "credit_card_last_four_digits": "any",
      "credit_card_number": "any",
      "gift_card": "any"
    }
  },
  {
    "name": "pending_payment_instruction_input",
    "origin": "liquid",
    "category": "cart-and-orders",
    "kind": "nested",
    "description": "Header-value pairs that make up the list of payment information specific to the payment method. This information can be be used by the customer to complete the",
    "properties": {
      "value": "any"
    }
  },
  {
    "name": "discount",
    "origin": "liquid",
    "category": "cart-and-orders",
    "kind": "nested",
    "description": "A discount applied to a cart, line item, or order.",
    "properties": {
      "code": "any",
      "savings": "any",
      "title": "any",
      "total_amount": "any",
      "total_savings": "any",
      "type": "any"
    }
  },
  {
    "name": "discount_allocation",
    "origin": "liquid",
    "category": "cart-and-orders",
    "kind": "nested",
    "description": "Information about how a discount affects an item.",
    "properties": {
      "discount_application": "any"
    }
  },
  {
    "name": "discount_application",
    "origin": "liquid",
    "category": "cart-and-orders",
    "kind": "nested",
    "description": "Information about the intent of a discount.",
    "properties": {
      "target_type": "any",
      "title": "any",
      "total_allocated_amount": "any",
      "type": "any",
      "value": "any",
      "value_type": "any"
    }
  },
  {
    "name": "money",
    "origin": "liquid",
    "category": "cart-and-orders",
    "kind": "nested",
    "description": "A money value, in the the customer's local (presentment) currency.",
    "properties": {
      "amount": "any",
      "currency": "any",
      "formatted": "any",
      "subunit": "any"
    }
  },
  {
    "name": "additional_checkout_buttons",
    "origin": "liquid",
    "category": "payments",
    "kind": "scalar",
    "description": "Returns true if a store has any payment providers with offsite checkouts, such as PayPal Express Checkout.",
    "properties": {}
  },
  {
    "name": "content_for_additional_checkout_buttons",
    "origin": "liquid",
    "category": "payments",
    "kind": "html",
    "description": "Returns checkout buttons for any active payment providers with offsite checkouts.",
    "properties": {}
  },
  {
    "name": "customer_payment_method",
    "origin": "liquid",
    "category": "payments",
    "kind": "nested",
    "description": "A customer's saved payment method.",
    "properties": {
      "token": "any"
    }
  },
  {
    "name": "gift_card",
    "origin": "liquid",
    "category": "payments",
    "kind": "nested",
    "description": "A gift card that's been issued to a customer or a recipient.",
    "properties": {
      "code": "any",
      "currency": "any",
      "customer": "any",
      "enabled": "any",
      "expired": "any",
      "expires_on": "any",
      "initial_value": "any",
      "last_four_characters": "any",
      "message": "any",
      "pass_url": "any",
      "product": "any",
      "properties": "any",
      "qr_identifier": "any",
      "recipient": "any",
      "send_on": "any",
      "template_suffix": "any",
      "url": "any",
      "variant": "any"
    }
  },
  {
    "name": "recipient",
    "origin": "liquid",
    "category": "payments",
    "kind": "nested",
    "description": "A recipient that is associated with a gift card.",
    "properties": {
      "name": "any",
      "nickname": "any"
    }
  },
  {
    "name": "store_credit_account",
    "origin": "liquid",
    "category": "payments",
    "kind": "nested",
    "description": "A store credit account owned by a customer.",
    "properties": {
      "balance": "any",
      "currency": "any",
      "expires_at": "any",
      "id": "any"
    }
  },
  {
    "name": "customer",
    "origin": "liquid",
    "category": "customer-and-b2b",
    "kind": "nested",
    "description": "A customer of the store.",
    "properties": {
      "accepts_marketing": "any",
      "addresses": "any",
      "addresses_count": "any",
      "b2b": "any",
      "company_available_locations": "any",
      "company_available_locations_count": "any",
      "current_company": "any",
      "current_location": "any",
      "default_address": "any",
      "email": "any",
      "first_name": "any",
      "has_account": "any",
      "has_avatar": "any",
      "id": "any",
      "last_name": "any",
      "last_order": "any",
      "metafields": "any",
      "name": "any",
      "orders": "any",
      "orders_count": "any",
      "payment_methods": "any",
      "phone": "any",
      "store_credit_account": "any",
      "tags": "any",
      "tax_exempt": "any",
      "total_spent": "any"
    }
  },
  {
    "name": "address",
    "origin": "liquid",
    "category": "customer-and-b2b",
    "kind": "nested",
    "description": "An address, such as a customer address or order shipping address.",
    "properties": {
      "address2": "any",
      "city": "any",
      "company": "any",
      "country": "any",
      "country_code": "any",
      "first_name": "any",
      "id": "any",
      "last_name": "any",
      "name": "any",
      "phone": "any",
      "province": "any",
      "province_code": "any",
      "street": "any",
      "summary": "any",
      "url": "any",
      "zip": "any"
    }
  },
  {
    "name": "company",
    "origin": "liquid",
    "category": "customer-and-b2b",
    "kind": "nested",
    "description": "A company that a customer is purchasing for.",
    "properties": {
      "available_locations_count": "any",
      "external_id": "any",
      "id": "any",
      "metafields": "any",
      "name": "any"
    }
  },
  {
    "name": "company_address",
    "origin": "liquid",
    "category": "customer-and-b2b",
    "kind": "nested",
    "description": "The address of a company location.",
    "properties": {
      "address2": "any",
      "attention": "any",
      "city": "any",
      "country": "any",
      "country_code": "any",
      "first_name": "any",
      "id": "any",
      "last_name": "any",
      "province": "any",
      "province_code": "any",
      "street": "any",
      "zip": "any"
    }
  },
  {
    "name": "company_location",
    "origin": "liquid",
    "category": "customer-and-b2b",
    "kind": "nested",
    "description": "A location of the company that a customer is purchasing for.",
    "properties": {
      "current": "any",
      "external_id": "any",
      "id": "any",
      "metafields": "any",
      "name": "any",
      "shipping_address": "any",
      "store_credit_account": "any",
      "tax_registration_id": "any",
      "url_to_set_as_current": "any"
    }
  },
  {
    "name": "user",
    "origin": "liquid",
    "category": "customer-and-b2b",
    "kind": "nested",
    "description": "The author of a blog article.",
    "properties": {
      "bio": "any",
      "email": "any",
      "first_name": "any",
      "homepage": "any",
      "image": "any",
      "last_name": "any",
      "name": "any"
    }
  },
  {
    "name": "localization",
    "origin": "liquid",
    "category": "localization",
    "kind": "nested",
    "description": "Information about the countries and languages that are available on a store.",
    "properties": {
      "available_languages": "any",
      "country": "any",
      "language": "any",
      "market": "any"
    }
  },
  {
    "name": "country",
    "origin": "liquid",
    "category": "localization",
    "kind": "nested",
    "description": "A country supported by the store's localization options.",
    "properties": {
      "continent": "any",
      "currency": "any",
      "iso_code": "any",
      "market": "any",
      "name": "any",
      "popular": "any",
      "unit_system": "any"
    }
  },
  {
    "name": "currency",
    "origin": "liquid",
    "category": "localization",
    "kind": "nested",
    "description": "Information about a currency, like the ISO code and symbol.",
    "properties": {
      "name": "any",
      "symbol": "any"
    }
  },
  {
    "name": "market",
    "origin": "liquid",
    "category": "localization",
    "kind": "nested",
    "description": "A group of one or more regions of the world that a merchant is targeting for sales.",
    "properties": {
      "id": "any",
      "metafields": "any"
    }
  },
  {
    "name": "shop_locale",
    "origin": "liquid",
    "category": "localization",
    "kind": "nested",
    "description": "A language in a store.",
    "properties": {
      "endonym_name": "any",
      "iso_code": "any",
      "name": "any",
      "primary": "any",
      "root_url": "any"
    }
  },
  {
    "name": "all_country_option_tags",
    "origin": "liquid",
    "category": "localization",
    "kind": "html",
    "description": "Creates an <option> tag for each country.",
    "properties": {}
  },
  {
    "name": "country_option_tags",
    "origin": "liquid",
    "category": "localization",
    "kind": "html",
    "description": "Creates an <option> tag for each country and region that's included in a shipping zone on the Shipping page of the store admin.",
    "properties": {}
  },
  {
    "name": "article",
    "origin": "liquid",
    "category": "content-and-navigation",
    "kind": "nested",
    "description": "An article, or blog post, in a blog.",
    "properties": {
      "comment_post_url": "any",
      "comments": "any",
      "comments_count": "any",
      "comments_enabled": "any",
      "content": "any",
      "created_at": "any",
      "excerpt": "any",
      "excerpt_or_content": "any",
      "handle": "any",
      "id": "any",
      "image": "any",
      "metafields": "any",
      "moderated": "any",
      "published_at": "any",
      "tags": "any",
      "template_suffix": "any",
      "title": "any",
      "updated_at": "any",
      "url": "any",
      "user": "any"
    }
  },
  {
    "name": "articles",
    "origin": "liquid",
    "category": "content-and-navigation",
    "kind": "map",
    "description": "All of the articles across the blogs in the store.",
    "open": true,
    "properties": {}
  },
  {
    "name": "blog",
    "origin": "liquid",
    "category": "content-and-navigation",
    "kind": "nested",
    "description": "Information about a specific blog in the store.",
    "properties": {
      "articles": "any",
      "articles_count": "any",
      "comments_enabled": "any",
      "handle": "any",
      "id": "any",
      "metafields": "any",
      "moderated": "any",
      "next_article": "any",
      "previous_article": "any",
      "tags": "any",
      "template_suffix": "any",
      "title": "any",
      "url": "any"
    }
  },
  {
    "name": "blogs",
    "origin": "liquid",
    "category": "content-and-navigation",
    "kind": "map",
    "description": "All of the blogs in the store.",
    "open": true,
    "properties": {}
  },
  {
    "name": "comment",
    "origin": "liquid",
    "category": "content-and-navigation",
    "kind": "nested",
    "description": "An article comment.",
    "properties": {
      "content": "any",
      "created_at": "any",
      "email": "any",
      "id": "any",
      "status": "any",
      "updated_at": "any",
      "url": "any"
    }
  },
  {
    "name": "page",
    "origin": "liquid",
    "category": "content-and-navigation",
    "kind": "nested",
    "description": "A page on a store.",
    "open": true,
    "properties": {
      "author": "any",
      "content": "any",
      "handle": "any",
      "id": "any",
      "metafields": "any",
      "published_at": "any",
      "search_performed": "any",
      "search_terms": "any",
      "template": "any",
      "template_suffix": "any",
      "title": "any",
      "url": "any"
    }
  },
  {
    "name": "pages",
    "origin": "liquid",
    "category": "content-and-navigation",
    "kind": "map",
    "description": "All of the pages on a store.",
    "open": true,
    "properties": {}
  },
  {
    "name": "link",
    "origin": "liquid",
    "category": "content-and-navigation",
    "kind": "nested",
    "description": "A link in a menu.",
    "properties": {
      "active": "boolean",
      "child_active": "any",
      "child_current": "any",
      "current": "any",
      "data_sharing_opt_out_icon": "any",
      "handle": "any",
      "levels": "any",
      "links": "any",
      "object": "any",
      "title": "any",
      "type": "any",
      "url": "any"
    }
  },
  {
    "name": "linklist",
    "origin": "liquid",
    "category": "content-and-navigation",
    "kind": "nested",
    "description": "A menu in a store.",
    "properties": {
      "levels": "any",
      "links": "any",
      "title": "any"
    }
  },
  {
    "name": "linklists",
    "origin": "liquid",
    "category": "content-and-navigation",
    "kind": "map",
    "description": "All of the menus in a store.",
    "open": true,
    "properties": {}
  },
  {
    "name": "search",
    "origin": "liquid",
    "category": "search-and-filtering",
    "kind": "nested",
    "description": "Information about a storefront search query.",
    "properties": {
      "filters": "any",
      "performed": "any",
      "results": "any",
      "results_count": "any",
      "sort_by": "any",
      "sort_options": "any",
      "terms": "any",
      "types": "any"
    }
  },
  {
    "name": "filter",
    "origin": "liquid",
    "category": "search-and-filtering",
    "kind": "nested",
    "description": "A storefront filter.",
    "properties": {
      "false_value": "any",
      "inactive_values": "any",
      "label": "any",
      "max_value": "any",
      "min_value": "any",
      "operator": "any",
      "param_name": "any",
      "presentation": "any",
      "range_max": "any",
      "true_value": "any",
      "type": "any",
      "url_to_remove": "any",
      "values": "any"
    }
  },
  {
    "name": "filter_value",
    "origin": "liquid",
    "category": "search-and-filtering",
    "kind": "nested",
    "description": "A specific value of a filter.",
    "properties": {
      "count": "any",
      "image": "any",
      "label": "any",
      "param_name": "any",
      "swatch": "any",
      "url_to_add": "any",
      "url_to_remove": "any",
      "value": "any"
    }
  },
  {
    "name": "filter_value_display",
    "origin": "liquid",
    "category": "search-and-filtering",
    "kind": "nested",
    "description": "The visual representation of a filter value.",
    "properties": {
      "value": "any"
    }
  },
  {
    "name": "predictive_search",
    "origin": "liquid",
    "category": "search-and-filtering",
    "kind": "nested",
    "description": "Information about the results from a predictive search query through the Predictive Search API.",
    "properties": {
      "resources": "any",
      "terms": "any",
      "types": "any"
    }
  },
  {
    "name": "predictive_search_resources",
    "origin": "liquid",
    "category": "search-and-filtering",
    "kind": "nested",
    "description": "Contains arrays of objects for each resource type that can be returned by a predictive search query.",
    "properties": {
      "collections": "any",
      "pages": "any",
      "products": "any"
    }
  },
  {
    "name": "sort_option",
    "origin": "liquid",
    "category": "search-and-filtering",
    "kind": "nested",
    "description": "A sort option for a collection or search results page.",
    "properties": {
      "value": "any"
    }
  },
  {
    "name": "current_tags",
    "origin": "liquid",
    "category": "search-and-filtering",
    "kind": "nested",
    "description": "The currently applied tags.",
    "properties": {}
  },
  {
    "name": "metafield",
    "origin": "liquid",
    "category": "metafields-and-metaobjects",
    "kind": "nested",
    "description": "A metafield attached to a parent object.",
    "properties": {
      "type": "any",
      "value": "any"
    }
  },
  {
    "name": "metafield_namespace",
    "origin": "liquid",
    "category": "metafields-and-metaobjects",
    "kind": "map",
    "description": "The metafields in a namespace.",
    "open": true,
    "properties": {}
  },
  {
    "name": "metafields",
    "origin": "liquid",
    "category": "metafields-and-metaobjects",
    "kind": "map",
    "description": "The metafields attached to an object, grouped by namespace.",
    "open": true,
    "properties": {}
  },
  {
    "name": "metaobject",
    "origin": "liquid",
    "category": "metafields-and-metaobjects",
    "kind": "nested",
    "description": "A metaobject entry, which includes the values for a set of fields. The set is defined by the parent metaobject_definition.",
    "open": true,
    "properties": {
      "system": "any"
    }
  },
  {
    "name": "metaobject_definition",
    "origin": "liquid",
    "category": "metafields-and-metaobjects",
    "kind": "nested",
    "description": "A metaobject_definition defines the structure of a metaobject type for the store, which consists of a merchant-defined set of field definitions.",
    "properties": {
      "values_count": "any"
    }
  },
  {
    "name": "metaobject_system",
    "origin": "liquid",
    "category": "metafields-and-metaobjects",
    "kind": "nested",
    "description": "Basic information about a metaobject. These properties are grouped under the system object to avoid collisions between system property names and user-defined me",
    "properties": {
      "id": "any",
      "template_suffix": "any",
      "type": "any",
      "url": "any"
    }
  },
  {
    "name": "metaobjects",
    "origin": "liquid",
    "category": "metafields-and-metaobjects",
    "kind": "map",
    "description": "All of the metaobjects of the store.",
    "open": true,
    "properties": {}
  },
  {
    "name": "measurement",
    "origin": "liquid",
    "category": "metafields-and-metaobjects",
    "kind": "nested",
    "description": "A measurement from one of the following metafield types:",
    "properties": {
      "unit": "any",
      "value": "any"
    }
  },
  {
    "name": "rating",
    "origin": "liquid",
    "category": "metafields-and-metaobjects",
    "kind": "nested",
    "description": "Information for a rating type metafield.",
    "properties": {
      "scale_max": "any",
      "scale_min": "any"
    }
  },
  {
    "name": "selling_plan",
    "origin": "liquid",
    "category": "selling-plans",
    "kind": "nested",
    "description": "Information about the intent of how a specific selling plan affects a line item.",
    "properties": {
      "description": "any",
      "group_id": "any",
      "id": "any",
      "name": "any",
      "options": "any",
      "price_adjustments": "any",
      "recurring_deliveries": "any",
      "selected": "any"
    }
  },
  {
    "name": "selling_plan_allocation",
    "origin": "liquid",
    "category": "selling-plans",
    "kind": "nested",
    "description": "Information about how a specific selling plan affects a line item.",
    "properties": {
      "compare_at_price": "any",
      "per_delivery_price": "any",
      "price": "any",
      "price_adjustments": "any",
      "remaining_balance_charge_amount": "any",
      "selling_plan": "any",
      "selling_plan_group_id": "any",
      "unit_price": "any"
    }
  },
  {
    "name": "selling_plan_allocation_price_adjustment",
    "origin": "liquid",
    "category": "selling-plans",
    "kind": "nested",
    "description": "The resulting price from the intent of the associated selling_plan_price_adjustment.",
    "properties": {
      "price": "any"
    }
  },
  {
    "name": "selling_plan_checkout_charge",
    "origin": "liquid",
    "category": "selling-plans",
    "kind": "nested",
    "description": "Information about how a specific selling plan affects the amount that a customer needs to pay for a line item at checkout.",
    "properties": {
      "value_type": "any"
    }
  },
  {
    "name": "selling_plan_group",
    "origin": "liquid",
    "category": "selling-plans",
    "kind": "nested",
    "description": "Information about a specific group of selling plans that include any of a product's variants.",
    "properties": {
      "id": "any",
      "name": "any",
      "options": "any",
      "selling_plan_selected": "any",
      "selling_plans": "any"
    }
  },
  {
    "name": "selling_plan_group_option",
    "origin": "liquid",
    "category": "selling-plans",
    "kind": "nested",
    "description": "Information about a specific option in a selling plan group.",
    "properties": {
      "position": "any",
      "selected_value": "any",
      "values": "any"
    }
  },
  {
    "name": "selling_plan_option",
    "origin": "liquid",
    "category": "selling-plans",
    "kind": "nested",
    "description": "Information about a selling plan's value for a specific selling_plan_group_option.",
    "properties": {
      "position": "any",
      "value": "any"
    }
  },
  {
    "name": "selling_plan_price_adjustment",
    "origin": "liquid",
    "category": "selling-plans",
    "kind": "nested",
    "description": "Information about how a selling plan changes the price of a variant for a given period of time.",
    "properties": {
      "position": "any",
      "value": "any",
      "value_type": "any"
    }
  },
  {
    "name": "section",
    "origin": "liquid",
    "category": "sections-and-loops",
    "kind": "nested",
    "description": "The properties and settings of a section.",
    "open": true,
    "properties": {
      "blocks": "any",
      "id": "any",
      "index": "any",
      "index0": "any",
      "location": "any",
      "settings": "any"
    }
  },
  {
    "name": "block",
    "origin": "liquid",
    "category": "sections-and-loops",
    "kind": "nested",
    "description": "The content and settings of a section block.",
    "open": true,
    "properties": {
      "id": "any",
      "settings": "any",
      "type": "any",
      "vendiac_attributes": "any"
    }
  },
  {
    "name": "app",
    "origin": "liquid",
    "category": "sections-and-loops",
    "kind": "nested",
    "description": "An app. This object is usually used to access app-specific information for use with theme app extensions.",
    "properties": {
      "handle": "any",
      "id": "any",
      "metafields": "any",
      "name": "any"
    }
  },
  {
    "name": "form",
    "origin": "liquid",
    "category": "sections-and-loops",
    "kind": "nested",
    "description": "Information about a form created by a form tag.",
    "properties": {
      "address": "any",
      "address2": "any",
      "author": "any",
      "body": "any",
      "city": "any",
      "company": "any",
      "country": "any",
      "email": "any",
      "errors": "any",
      "first_name": "any",
      "id": "any",
      "last_name": "any",
      "message": "any",
      "name": "any",
      "password_needed": "any",
      "phone": "any",
      "posted_successfully": "any",
      "province": "any",
      "set_as_default_checkbox": "any",
      "zip": "any"
    }
  },
  {
    "name": "form_errors",
    "origin": "liquid",
    "category": "sections-and-loops",
    "kind": "nested",
    "description": "The error category strings for errors from a form created by a form tag.",
    "properties": {
      "length": "any",
      "messages": "any",
      "size": "any",
      "translated_fields": "any"
    }
  },
  {
    "name": "forloop",
    "origin": "liquid",
    "category": "sections-and-loops",
    "kind": "nested",
    "description": "Information about a parent for loop.",
    "properties": {
      "first": "any",
      "index": "any",
      "index0": "any",
      "last": "any",
      "length": "any",
      "parentloop": "any",
      "rindex": "any",
      "rindex0": "any"
    }
  },
  {
    "name": "tablerowloop",
    "origin": "liquid",
    "category": "sections-and-loops",
    "kind": "nested",
    "description": "Information about a parent tablerow loop.",
    "properties": {
      "col": "any",
      "col0": "any",
      "col_first": "any",
      "col_last": "any",
      "first": "any",
      "index": "any",
      "index0": "any",
      "last": "any",
      "length": "any",
      "rindex": "any",
      "rindex0": "any",
      "row": "any"
    }
  },
  {
    "name": "paginate",
    "origin": "liquid",
    "category": "sections-and-loops",
    "kind": "nested",
    "description": "Information about the pagination inside a set of paginate tags.",
    "properties": {
      "current_offset": "any",
      "current_page": "any",
      "items": "any",
      "next": "any",
      "page_param": "any",
      "page_size": "any",
      "pages": "any",
      "parts": "any",
      "previous": "any"
    }
  },
  {
    "name": "part",
    "origin": "liquid",
    "category": "sections-and-loops",
    "kind": "nested",
    "description": "A part in the navigation for pagination.",
    "properties": {
      "is_link": "any",
      "title": "any",
      "url": "any"
    }
  },
  {
    "name": "robots",
    "origin": "liquid",
    "category": "seo-and-scripts",
    "kind": "nested",
    "description": "The default rule groups for the robots.txt file.",
    "properties": {
      "default_groups": "any",
      "groups": "any"
    }
  },
  {
    "name": "group",
    "origin": "liquid",
    "category": "seo-and-scripts",
    "kind": "nested",
    "description": "A group of rules for the robots.txt file.",
    "properties": {
      "sitemap": "any",
      "user_agent": "any"
    }
  },
  {
    "name": "rule",
    "origin": "liquid",
    "category": "seo-and-scripts",
    "kind": "nested",
    "description": "A rule for the robots.txt file, which tells crawlers which pages can, or can't, be accessed.",
    "properties": {
      "value": "any"
    }
  },
  {
    "name": "sitemap",
    "origin": "liquid",
    "category": "seo-and-scripts",
    "kind": "nested",
    "description": "The sitemap for a specific group in the robots.txt file.",
    "properties": {
      "value": "any"
    }
  },
  {
    "name": "user_agent",
    "origin": "liquid",
    "category": "seo-and-scripts",
    "kind": "nested",
    "description": "The user-agent, which is the name of the crawler, for a specific group in the robots.txt file.",
    "properties": {
      "value": "any"
    }
  },
  {
    "name": "script",
    "origin": "liquid",
    "category": "seo-and-scripts",
    "kind": "nested",
    "description": "Information about a storefront script.",
    "properties": {
      "name": "any"
    }
  },
  {
    "name": "scripts",
    "origin": "liquid",
    "category": "seo-and-scripts",
    "kind": "nested",
    "description": "The active scripts, of each script type, on the store.",
    "properties": {
      "cart_calculate_line_items": "any"
    }
  },
  {
    "name": "store",
    "category": "vendiac-core",
    "kind": "global",
    "open": true,
    "description": "Vendiac store record root (sibling of shop).",
    "properties": {
      "id": "string",
      "slug": "string",
      "name": "string",
      "currency": "string",
      "url": "string",
      "domain": "string",
      "email": "string",
      "phone": "string",
      "description": "string",
      "country": "string",
      "locale": "string",
      "founded_date": "string",
      "logo": "image",
      "metafields": "metafields",
      "metaobjects": "metaobjects",
      "settings": "settings"
    },
    "origin": "vendiac"
  },
  {
    "name": "products",
    "category": "vendiac-core",
    "kind": "global",
    "description": "Product list for the current page or search results.",
    "properties": {
      "length": "number",
      "size": "number",
      "first": "product",
      "last": "product"
    },
    "origin": "vendiac"
  },
  {
    "name": "markets",
    "category": "vendiac-core",
    "kind": "global",
    "description": "List of active Vendiac markets for multi-region commerce.",
    "properties": {
      "length": "number",
      "size": "number",
      "first": "market",
      "last": "market"
    },
    "origin": "vendiac"
  },
  {
    "name": "promptpay",
    "category": "vendiac-payments",
    "kind": "global",
    "description": "PromptPay merchant QR payment record with real EMVCo TLV payload and CRC-16.",
    "properties": {
      "proxy_type": "string",
      "proxy_id": "string",
      "masked_proxy": "string",
      "amount": "number",
      "currency": "string",
      "payload": "string",
      "reference": "string",
      "merchant_name": "string",
      "enabled": "boolean",
      "qr": "promptpay_qr"
    },
    "origin": "vendiac"
  },
  {
    "name": "promptpay_qr",
    "category": "vendiac-payments",
    "kind": "nested",
    "description": "Generated scannable PromptPay QR code with payload, inline SVG, size and expiry.",
    "properties": {
      "payload": "string",
      "svg": "html",
      "size": "number",
      "expires_at": "string",
      "amount": "number",
      "currency": "string"
    },
    "origin": "vendiac"
  },
  {
    "name": "payment_methods",
    "category": "vendiac-payments",
    "kind": "global",
    "description": "Store's enabled checkout payment methods (cards, PromptPay, bank transfer, wallets, COD, installments).",
    "properties": {
      "length": "number",
      "size": "number",
      "first": "payment_method",
      "last": "payment_method"
    },
    "origin": "vendiac"
  },
  {
    "name": "payment_method",
    "category": "vendiac-payments",
    "kind": "nested",
    "description": "Single checkout payment method configuration.",
    "properties": {
      "id": "string",
      "type": "string",
      "name": "string",
      "provider": "string",
      "enabled": "boolean",
      "instructions": "string",
      "icon": "string",
      "supported_currencies": "array"
    },
    "origin": "vendiac"
  },
  {
    "name": "bank_account",
    "category": "vendiac-payments",
    "kind": "global",
    "description": "Bank-transfer account details shown at checkout with masked account number.",
    "properties": {
      "bank_name": "string",
      "bank_code": "string",
      "account_name": "string",
      "account_number": "string",
      "masked_account_number": "string",
      "branch": "string",
      "swift_code": "string",
      "currency": "string"
    },
    "origin": "vendiac"
  },
  {
    "name": "wallet_payment",
    "category": "vendiac-payments",
    "kind": "nested",
    "description": "E-wallet payment option (TrueMoney, LINE Pay, ShopeePay, Apple Pay).",
    "properties": {
      "id": "string",
      "provider": "string",
      "name": "string",
      "enabled": "boolean",
      "icon": "string",
      "supported_currencies": "array"
    },
    "origin": "vendiac"
  },
  {
    "name": "installment_plan",
    "category": "vendiac-payments",
    "kind": "nested",
    "description": "Installment payment plan with computed monthly amount and interest rate.",
    "properties": {
      "id": "string",
      "months": "number",
      "monthly_amount": "number",
      "total_amount": "number",
      "interest_rate": "number",
      "provider": "string",
      "min_amount": "number",
      "currency": "string",
      "zero_interest": "boolean"
    },
    "origin": "vendiac"
  },
  {
    "name": "tax_invoice",
    "category": "vendiac-payments",
    "kind": "nested",
    "description": "Thai full tax invoice request and issued invoice record.",
    "properties": {
      "tax_id": "string",
      "branch": "string",
      "company_name": "string",
      "address": "string",
      "number": "string",
      "issued_at": "string",
      "requested": "boolean",
      "email": "string"
    },
    "origin": "vendiac"
  },
  {
    "name": "exchange_rates",
    "category": "vendiac-pricing",
    "kind": "global",
    "open": true,
    "description": "Currency conversion table keyed by ISO code with base currency and timestamp.",
    "properties": {
      "base": "string",
      "updated_at": "string",
      "rates": "object"
    },
    "origin": "vendiac"
  },
  {
    "name": "market_price",
    "category": "vendiac-pricing",
    "kind": "nested",
    "description": "Resolved product or variant price for the active market (fixed or FX converted).",
    "properties": {
      "amount": "number",
      "currency": "string",
      "compare_at": "number",
      "tax_included": "boolean",
      "source": "string",
      "exchange_rate": "number",
      "market_handle": "string"
    },
    "origin": "vendiac"
  },
  {
    "name": "bundle",
    "category": "vendiac-merchandising",
    "kind": "template",
    "description": "Product bundle with computed savings and component availability.",
    "properties": {
      "id": "string",
      "title": "string",
      "handle": "string",
      "description": "string",
      "url": "string",
      "components": "array",
      "price": "number",
      "compare_at_price": "number",
      "savings": "number",
      "savings_percent": "number",
      "available": "boolean",
      "image": "image"
    },
    "origin": "vendiac"
  },
  {
    "name": "bundles",
    "category": "vendiac-merchandising",
    "kind": "global",
    "open": true,
    "description": "All store bundles keyed by handle with a values list.",
    "properties": {
      "values": "array",
      "values_count": "number",
      "length": "number",
      "size": "number"
    },
    "origin": "vendiac"
  },
  {
    "name": "bundle_component",
    "category": "vendiac-merchandising",
    "kind": "nested",
    "description": "Single component item inside a product bundle.",
    "properties": {
      "product": "product",
      "variant": "variant",
      "title": "string",
      "quantity": "number",
      "optional": "boolean",
      "price": "number",
      "available": "boolean"
    },
    "origin": "vendiac"
  },
  {
    "name": "wishlist",
    "category": "vendiac-engagement",
    "kind": "global",
    "description": "Current customer's saved wishlist with computed item count and share link.",
    "properties": {
      "id": "string",
      "items": "array",
      "item_count": "number",
      "url": "string",
      "share_url": "string",
      "empty": "boolean"
    },
    "origin": "vendiac"
  },
  {
    "name": "wishlist_item",
    "category": "vendiac-engagement",
    "kind": "nested",
    "description": "Single saved item inside a wishlist.",
    "properties": {
      "id": "string",
      "product": "product",
      "variant": "variant",
      "title": "string",
      "price": "number",
      "url": "string",
      "added_at": "string"
    },
    "origin": "vendiac"
  },
  {
    "name": "review",
    "category": "vendiac-engagement",
    "kind": "nested",
    "description": "Verified product review with star rating, body, author and images.",
    "properties": {
      "id": "string",
      "rating": "number",
      "title": "string",
      "body": "string",
      "author": "string",
      "verified_buyer": "boolean",
      "created_at": "string",
      "images": "array",
      "helpful_count": "number"
    },
    "origin": "vendiac"
  },
  {
    "name": "reviews",
    "category": "vendiac-engagement",
    "kind": "global",
    "description": "Product review list paired with its computed aggregate summary.",
    "properties": {
      "items": "array",
      "count": "number",
      "average": "number",
      "summary": "review_summary",
      "length": "number",
      "size": "number"
    },
    "origin": "vendiac"
  },
  {
    "name": "review_summary",
    "category": "vendiac-engagement",
    "kind": "nested",
    "description": "Computed aggregate rating: average score, total count, and 1-5 star distribution.",
    "properties": {
      "average": "number",
      "count": "number",
      "distribution": "object",
      "five_star": "number",
      "four_star": "number",
      "three_star": "number",
      "two_star": "number",
      "one_star": "number",
      "verified_count": "number"
    },
    "origin": "vendiac"
  },
  {
    "name": "question",
    "category": "vendiac-engagement",
    "kind": "nested",
    "description": "Product Q&A question with merchant/community answers.",
    "properties": {
      "id": "string",
      "body": "string",
      "author": "string",
      "answers": "array",
      "answers_count": "number",
      "created_at": "string",
      "answered": "boolean"
    },
    "origin": "vendiac"
  },
  {
    "name": "loyalty_account",
    "category": "vendiac-loyalty",
    "kind": "global",
    "description": "Customer loyalty points balance, active tier, next-tier progress and history.",
    "properties": {
      "id": "string",
      "balance": "number",
      "lifetime_points": "number",
      "tier": "loyalty_tier",
      "points_to_next_tier": "number",
      "history": "array",
      "active": "boolean"
    },
    "origin": "vendiac"
  },
  {
    "name": "loyalty_tier",
    "category": "vendiac-loyalty",
    "kind": "nested",
    "description": "Loyalty membership tier definition and benefits.",
    "properties": {
      "id": "string",
      "name": "string",
      "threshold": "number",
      "multiplier": "number",
      "perks": "array",
      "badge_color": "string"
    },
    "origin": "vendiac"
  },
  {
    "name": "reward",
    "category": "vendiac-loyalty",
    "kind": "nested",
    "description": "Redeemable loyalty reward entry.",
    "properties": {
      "id": "string",
      "title": "string",
      "description": "string",
      "points_cost": "number",
      "discount": "number",
      "discount_type": "string",
      "available": "boolean",
      "code": "string"
    },
    "origin": "vendiac"
  },
  {
    "name": "referral",
    "category": "vendiac-loyalty",
    "kind": "global",
    "description": "Customer referral program code, share URL, referred count and reward.",
    "properties": {
      "code": "string",
      "url": "string",
      "referred_count": "number",
      "reward": "reward",
      "total_earned": "number",
      "active": "boolean"
    },
    "origin": "vendiac"
  },
  {
    "name": "coupon",
    "category": "vendiac-merchandising",
    "kind": "nested",
    "description": "Discount code available to the customer with eligibility details.",
    "properties": {
      "code": "string",
      "title": "string",
      "description": "string",
      "type": "string",
      "value": "number",
      "ends_at": "string",
      "minimum": "number",
      "active": "boolean",
      "applicable": "boolean"
    },
    "origin": "vendiac"
  },
  {
    "name": "flash_sale",
    "category": "vendiac-merchandising",
    "kind": "global",
    "description": "Timed flash sale with computed active state and featured products.",
    "properties": {
      "id": "string",
      "title": "string",
      "handle": "string",
      "starts_at": "string",
      "ends_at": "string",
      "products": "array",
      "active": "boolean",
      "discount_percent": "number",
      "url": "string"
    },
    "origin": "vendiac"
  },
  {
    "name": "preorder",
    "category": "vendiac-merchandising",
    "kind": "nested",
    "description": "Variant preorder availability, ship date, deposit and merchant message.",
    "properties": {
      "enabled": "boolean",
      "ships_at": "string",
      "deposit": "number",
      "deposit_percent": "number",
      "message": "string",
      "limit": "number",
      "remaining": "number"
    },
    "origin": "vendiac"
  },
  {
    "name": "back_in_stock",
    "category": "vendiac-merchandising",
    "kind": "nested",
    "description": "Back-in-stock notification signup status for an out-of-stock variant.",
    "properties": {
      "enabled": "boolean",
      "subscribed": "boolean",
      "variant_id": "string",
      "expected_at": "string",
      "subscriber_count": "number",
      "form_action": "string"
    },
    "origin": "vendiac"
  },
  {
    "name": "digital_download",
    "category": "vendiac-fulfillment",
    "kind": "nested",
    "description": "Digital product file delivered after purchase with secure download URL.",
    "properties": {
      "id": "string",
      "name": "string",
      "size": "number",
      "format": "string",
      "mime_type": "string",
      "download_url": "string",
      "expires_at": "string",
      "remaining_downloads": "number"
    },
    "origin": "vendiac"
  },
  {
    "name": "shipment",
    "category": "vendiac-fulfillment",
    "kind": "nested",
    "description": "Order shipment record with carrier, tracking URL, status and timeline events.",
    "properties": {
      "id": "string",
      "carrier": "string",
      "service": "string",
      "tracking_number": "string",
      "tracking_url": "string",
      "status": "string",
      "estimated_delivery": "string",
      "shipped_at": "string",
      "delivered_at": "string",
      "events": "array"
    },
    "origin": "vendiac"
  },
  {
    "name": "tracking_event",
    "category": "vendiac-fulfillment",
    "kind": "nested",
    "description": "Single courier milestone event in a shipment timeline.",
    "properties": {
      "status": "string",
      "description": "string",
      "location": "string",
      "occurred_at": "string"
    },
    "origin": "vendiac"
  },
  {
    "name": "return_request",
    "category": "vendiac-fulfillment",
    "kind": "nested",
    "description": "Customer return/RMA request record with line items and status.",
    "properties": {
      "id": "string",
      "number": "string",
      "status": "string",
      "items": "array",
      "reason": "string",
      "created_at": "string",
      "refund_amount": "number",
      "label_url": "string"
    },
    "origin": "vendiac"
  },
  {
    "name": "refund",
    "category": "vendiac-fulfillment",
    "kind": "nested",
    "description": "Issued refund record on an order.",
    "properties": {
      "id": "string",
      "amount": "number",
      "currency": "string",
      "reason": "string",
      "created_at": "string",
      "line_items": "array",
      "status": "string"
    },
    "origin": "vendiac"
  },
  {
    "name": "pickup_point",
    "category": "vendiac-fulfillment",
    "kind": "nested",
    "description": "Retail pickup location or parcel drop-off point.",
    "properties": {
      "id": "string",
      "name": "string",
      "address": "address",
      "hours": "string",
      "distance": "number",
      "distance_unit": "string",
      "phone": "string",
      "available": "boolean"
    },
    "origin": "vendiac"
  },
  {
    "name": "delivery_estimate",
    "category": "vendiac-fulfillment",
    "kind": "global",
    "description": "Estimated delivery date window for the active destination.",
    "properties": {
      "min_days": "number",
      "max_days": "number",
      "earliest_date": "string",
      "latest_date": "string",
      "label": "string",
      "carrier": "string",
      "free_shipping_eligible": "boolean"
    },
    "origin": "vendiac"
  },
  {
    "name": "shipping_zone",
    "category": "vendiac-fulfillment",
    "kind": "nested",
    "description": "Configured shipping zone with covered countries and rates.",
    "properties": {
      "id": "string",
      "name": "string",
      "countries": "array",
      "rates": "array",
      "free_shipping_threshold": "number"
    },
    "origin": "vendiac"
  },
  {
    "name": "breadcrumbs",
    "category": "vendiac-storefront",
    "kind": "global",
    "description": "Navigation breadcrumb trail for the current page.",
    "properties": {
      "length": "number",
      "size": "number",
      "first": "link",
      "last": "link"
    },
    "origin": "vendiac"
  },
  {
    "name": "seo",
    "category": "vendiac-storefront",
    "kind": "global",
    "description": "Computed SEO metadata for the current page including canonical, OG image and hreflang alternates.",
    "properties": {
      "title": "string",
      "description": "string",
      "canonical": "string",
      "og_image": "string",
      "robots": "string",
      "alternates": "array",
      "json_ld": "string"
    },
    "origin": "vendiac"
  },
  {
    "name": "social_links",
    "category": "vendiac-storefront",
    "kind": "global",
    "open": true,
    "description": "Store social media profile URLs (Facebook, Instagram, TikTok, LINE, YouTube, X).",
    "properties": {
      "facebook": "string",
      "instagram": "string",
      "tiktok": "string",
      "line": "string",
      "youtube": "string",
      "x": "string",
      "twitter": "string",
      "pinterest": "string",
      "linkedin": "string"
    },
    "origin": "vendiac"
  },
  {
    "name": "announcement",
    "category": "vendiac-storefront",
    "kind": "global",
    "description": "Active store announcement bar item with schedule and link.",
    "properties": {
      "id": "string",
      "text": "string",
      "link": "string",
      "link_label": "string",
      "starts_at": "string",
      "ends_at": "string",
      "active": "boolean",
      "dismissible": "boolean"
    },
    "origin": "vendiac"
  },
  {
    "name": "consent",
    "category": "vendiac-storefront",
    "kind": "global",
    "description": "Visitor cookie and privacy consent preferences.",
    "properties": {
      "analytics": "boolean",
      "marketing": "boolean",
      "preferences": "boolean",
      "necessary": "boolean",
      "decided": "boolean",
      "updated_at": "string"
    },
    "origin": "vendiac"
  },
  {
    "name": "size_chart",
    "category": "vendiac-storefront",
    "kind": "nested",
    "description": "Structured product size chart with columns, rows and measurement unit.",
    "properties": {
      "id": "string",
      "title": "string",
      "columns": "array",
      "rows": "array",
      "unit": "string",
      "notes": "string"
    },
    "origin": "vendiac"
  },
  {
    "name": "faq",
    "category": "vendiac-storefront",
    "kind": "nested",
    "description": "Structured FAQ item with question, answer and category.",
    "properties": {
      "id": "string",
      "question": "string",
      "answer": "string",
      "category": "string",
      "position": "number"
    },
    "origin": "vendiac"
  },
  {
    "name": "store_hours",
    "category": "vendiac-storefront",
    "kind": "global",
    "open": true,
    "description": "Weekly opening hours per weekday for a store location.",
    "properties": {
      "monday": "string",
      "tuesday": "string",
      "wednesday": "string",
      "thursday": "string",
      "friday": "string",
      "saturday": "string",
      "sunday": "string",
      "timezone": "string",
      "open_now": "boolean"
    },
    "origin": "vendiac"
  },
  {
    "name": "recently_viewed",
    "category": "vendiac-storefront",
    "kind": "global",
    "description": "Recently viewed products for the current visitor.",
    "properties": {
      "length": "number",
      "size": "number",
      "first": "product",
      "last": "product"
    },
    "origin": "vendiac"
  },
  {
    "name": "app_block",
    "category": "vendiac-storefront",
    "kind": "nested",
    "open": true,
    "description": "Registered Vendiac app block mounted in a theme slot.",
    "properties": {
      "id": "string",
      "app_id": "string",
      "handle": "string",
      "target": "string",
      "settings": "object",
      "enabled": "boolean"
    },
    "origin": "vendiac"
  },
  {
    "name": "line_official_account",
    "category": "vendiac-storefront",
    "kind": "global",
    "description": "Store LINE Official Account handle, add-friend URL and scannable QR code.",
    "properties": {
      "id": "string",
      "display_name": "string",
      "url": "string",
      "qr": "html",
      "qr_svg": "html",
      "enabled": "boolean"
    },
    "origin": "vendiac"
  }
];

export const OBJECT_REGISTRY: readonly ObjectSchemaEntry[] = Object.freeze(RAW_OBJECT_REGISTRY);

export const OBJECT_REGISTRY_MAP: ReadonlyMap<string, ObjectSchemaEntry> = new Map(
  OBJECT_REGISTRY.map((e) => [e.name, e])
);

export const REGISTERED_OBJECT_NAMES: readonly string[] = Object.freeze(
  OBJECT_REGISTRY.map((e) => e.name)
);

export const LIQUID_OBJECT_NAMES: readonly string[] = Object.freeze(
  OBJECT_REGISTRY.filter((e) => e.origin === "liquid").map((e) => e.name)
);

export const VENDIAC_OBJECT_NAMES: readonly string[] = Object.freeze(
  OBJECT_REGISTRY.filter((e) => e.origin === "vendiac").map((e) => e.name)
);

export const OBJECT_CATEGORIES: readonly string[] = Object.freeze(
  [...new Set(OBJECT_REGISTRY.map((e) => e.category))]
);

export function getObjectSchema(name: string): ObjectSchemaEntry | undefined {
  return OBJECT_REGISTRY_MAP.get(name);
}

export function isValidObjectProperty(objectName: string, propName: string): boolean {
  const schema = OBJECT_REGISTRY_MAP.get(objectName);
  if (!schema) return true;
  if (schema.open) return true;
  if (propName in schema.properties) return true;
  if (propName === "length" || propName === "size" || propName === "first" || propName === "last") return true;
  return false;
}

function editDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[n];
}

export function suggestObjectProperty(objectName: string, propName: string): string | null {
  const schema = OBJECT_REGISTRY_MAP.get(objectName);
  if (!schema) return null;
  const keys = Object.keys(schema.properties);
  let best: string | null = null;
  let bestDist = 4;
  for (const k of keys) {
    const d = editDistance(propName.toLowerCase(), k.toLowerCase());
    if (d < bestDist) {
      bestDist = d;
      best = k;
    }
  }
  return best;
}
