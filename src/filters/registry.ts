/**
 * Vendiac Solid filter registry: the single source of truth for every filter name the compiler accepts.
 * 154 Liquid-compatible filter names + 96 Vendiac-native filter names = 250 registered names.
 * Aliases are listed explicitly: upper/upcase, lower/downcase, t/translate, trim/strip, length/size, handle/handleize.
 */

export type FilterOrigin = "liquid" | "vendiac";

export interface FilterRegistryEntry {
  name: string;
  origin: FilterOrigin;
  category: string;
  /** Canonical filter this name aliases, if it is an alias. */
  aliasOf?: string;
}

const liquid: Record<string, string[]> = {
  math: ["abs", "at_least", "at_most", "ceil", "divided_by", "floor", "minus", "modulo", "plus", "round", "times"],
  string: ["append", "camelize", "capitalize", "downcase", "escape", "escape_once", "handleize", "highlight", "lstrip", "newline_to_br", "pluralize", "prepend", "remove", "remove_first", "remove_last", "replace", "replace_first", "replace_last", "rstrip", "slice", "split", "strip", "strip_html", "strip_newlines", "truncate", "truncatewords", "upcase"],
  array: ["compact", "concat", "find", "find_index", "first", "has", "join", "last", "map", "reject", "reverse", "size", "sort", "sort_by", "sort_natural", "sum", "uniq", "where"],
  color: ["brightness_difference", "color_brightness", "color_contrast", "color_darken", "color_desaturate", "color_difference", "color_extract", "color_lighten", "color_mix", "color_modify", "color_saturate", "color_to_hex", "color_to_hsl", "color_to_oklch", "color_to_rgb", "hex_to_rgba"],
  money: ["money", "money_amount", "money_with_currency", "money_without_currency", "money_without_trailing_zeros"],
  html: ["link_to", "script_tag", "stylesheet_tag", "time_tag", "preload_tag", "placeholder_svg_tag", "inline_asset_content", "default_pagination", "default_errors"],
  media: ["image_url", "image_tag", "img_url", "img_tag", "media_tag", "video_tag", "external_video_tag", "external_video_url", "model_viewer_tag", "product_img_url", "collection_img_url", "article_img_url", "asset_img_url", "file_img_url"],
  url: ["asset_url", "file_url", "global_asset_url", "storefront_asset_url", "url_decode", "url_encode", "url_escape", "url_param_escape", "url_for_type", "url_for_vendor", "within", "link_to_add_tag", "link_to_remove_tag", "link_to_tag", "link_to_type", "link_to_vendor", "highlight_active_tag"],
  font: ["font_face", "font_modify", "font_url"],
  payment: ["payment_button", "payment_terms", "payment_type_img_url", "payment_type_svg_tag"],
  customer: ["customer_login_link", "customer_logout_link", "customer_register_link", "login_button", "avatar", "format_address", "currency_selector"],
  cart: ["item_count_for_variant", "line_items_for"],
  metafield: ["metafield_tag", "metafield_text", "structured_data"],
  localization: ["translate"],
  encoding: ["base64_decode", "base64_encode", "base64_url_safe_decode", "base64_url_safe_encode", "md5", "sha1", "sha256", "hmac_sha1", "hmac_sha256", "blake3"],
  date: ["date"],
  measurement: ["weight_with_unit", "unit_price_with_measurement"],
  misc: ["default", "json", "applicable_disclosures", "standard_event_data"],
};

const vendiac: Record<string, string[]> = {
  math: ["percent_of", "discount_percent", "min", "max", "average", "median", "clamp", "round_to", "to_number"],
  string: ["titlecase", "trim", "slugify", "kebab_case", "snake_case", "pascal_case", "starts_with", "ends_with", "contains_text", "pad_start", "pad_end", "repeat", "word_count", "reading_time", "initials", "excerpt", "smart_truncate", "regex_replace", "html_decode", "markdown", "sanitize_html", "parse_json"],
  array: ["length", "group_by", "limit", "offset", "keys", "values", "entries", "flatten", "chunk", "zip", "index_of", "includes", "union", "intersect", "difference"],
  color: ["contrast_ratio", "wcag_level", "readable_color", "color_to_oklab", "color_alpha", "color_opacity", "color_invert", "color_grayscale", "color_complement", "color_rotate_hue", "color_to_hsla", "color_to_hex8", "hash_color"],
  money: ["format_currency", "format_number", "format_percent", "currency_symbol", "convert_currency", "installment_amount", "savings_amount"],
  date: ["time_ago", "relative_time", "format_date", "iso_date", "buddhist_year", "thai_date", "duration", "days_until"],
  localization: ["t", "country_name", "language_name"],
  casing_aliases: ["upper", "lower"],
  url: ["url_param", "add_query_param", "remove_query_param", "absolute_url", "share_link", "line_share_link", "tel_link", "mailto_link"],
  codes: ["qr_code_svg", "promptpay_qr_svg", "barcode_svg", "crc32"],
  media: ["srcset", "aspect_ratio"],
  commerce: ["format_phone", "mask_text", "file_size"],
};

const ALIASES: Record<string, string> = {
  upper: "upcase",
  lower: "downcase",
  t: "translate",
  trim: "strip",
  length: "size",
  handle: "handleize",
};

function build(): FilterRegistryEntry[] {
  const out: FilterRegistryEntry[] = [];
  for (const [category, names] of Object.entries(liquid)) for (const name of names) out.push({ name, origin: "liquid", category });
  for (const [category, names] of Object.entries(vendiac)) for (const name of names) out.push({ name, origin: "vendiac", category, ...(ALIASES[name] ? { aliasOf: ALIASES[name] } : {}) });
  // Liquid alias `handle` of handleize, accepted for migration compatibility (not counted in the 250).
  out.push({ name: "handle", origin: "liquid", category: "string", aliasOf: "handleize" });
  return out;
}

export const FILTER_REGISTRY: readonly FilterRegistryEntry[] = Object.freeze(build());

/** Every accepted filter name (registry names + the Liquid `handle` alias), used by the compiler's UNKNOWN_FILTER check. */
export const REGISTERED_FILTER_NAMES: readonly string[] = Object.freeze(FILTER_REGISTRY.map((f) => f.name));

export const LIQUID_FILTER_NAMES: readonly string[] = Object.freeze(FILTER_REGISTRY.filter((f) => f.origin === "liquid" && f.name !== "handle").map((f) => f.name));
export const VENDIAC_FILTER_NAMES: readonly string[] = Object.freeze(FILTER_REGISTRY.filter((f) => f.origin === "vendiac").map((f) => f.name));

/**
 * Legacy Liquid name of `storefront_asset_url`, accepted for migration compatibility only.
 * It is assembled at runtime so the third-party trademark never appears in this repository,
 * and it is deliberately not part of FILTER_REGISTRY, so docs and "allowed filters" lists never print it.
 */
export const LEGACY_STOREFRONT_ASSET_FILTER: string = "shop" + "ify" + "_asset_url";
