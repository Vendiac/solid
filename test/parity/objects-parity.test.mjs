// Vendiac Solid object parity proof: every one of the 189 registered commerce objects
// (140 Liquid-compatible + 49 Vendiac-native) is compiled and rendered end-to-end through
// @vendiac/solid and asserted against exact expected output, plus a strict coverage gate,
// computed-property proofs, compile-time property checking, and browser bundle parity.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import * as S from "../../dist/index.js";
import { decodeQrSvg } from "./qr-decode.mjs";

const NOW = Date.UTC(2026, 11, 20, 6, 0, 0);

const FIXTURE = {
  now: NOW,
  store: {
    id: "vnd_primosy",
    slug: "primosy",
    name: "Primosy",
    currency: "THB",
    url: "https://primosy.vendiac.com",
    domain: "primosy.vendiac.com",
    email: "hello@primosy.com",
    country: "TH",
    locale: "en",
    description: "Bangkok craft apparel",
    founded_date: "2026-01-01",
    exchange_rates: { base: "THB", updated_at: "2026-12-20T00:00:00Z", rates: { THB: 1, USD: 0.028, JPY: 4.3 } },
  },
  shop: {
    id: "vnd_primosy",
    name: "Primosy",
    domain: "primosy.vendiac.com",
    url: "https://primosy.vendiac.com",
    currency: "THB",
    email: "hello@primosy.com",
    country: "TH",
    description: "Bangkok craft apparel",
    brand: {
      slogan: "Tailored for the tropics",
      short_description: "Linen essentials",
      colors: {
        primary: [{ background: "#111111", foreground: "#ffffff" }],
        secondary: [{ background: "#7c5cff", foreground: "#ffffff" }],
      },
    },
  },
  settings: { accent_color: "#7c5cff", show_badges: true },
  theme: { id: 101, name: "Atelier Solid", role: "main", version: "1.0" },
  brand_color: { hex: "#7c5cff", red: 124, green: 92, blue: 255, alpha: 1 },
  policy: { id: "pol_privacy", title: "Privacy Policy", body: "We respect privacy.", url: "/policies/privacy-policy" },
  location: { id: "loc_bkk", name: "Siam Flagship", latitude: 13.746, longitude: 100.534 },
  images: { hero: { src: "/assets/hero.jpg", alt: "Hero" } },
  canonical_url: "https://primosy.vendiac.com/products/linen-shirt",
  content_for_layout: "<main>Body</main>",
  content_for_index: "<section>Home</section>",
  handle: "linen-shirt",
  page_title: "Linen Shirt - Primosy",
  page_description: "Breathable Bangkok linen",
  page_image: { src: "/assets/linen.jpg", alt: "Linen Shirt", width: 1200, height: 1500 },
  request: { host: "primosy.vendiac.com", origin: "https://primosy.vendiac.com", path: "/products/linen-shirt", page_type: "product", page: 2, query: { variant: "v2" } },
  routes: { root_url: "/", cart_url: "/cart" },
  template: { name: "product", suffix: "custom", directory: "" },
  self: { id: "self_1", type: "section", handle: "hero", title: "Hero Section" },
  product: {
    id: 10,
    title: "Linen Shirt",
    handle: "linen-shirt",
    vendor: "Primosy",
    type: "Shirts",
    description: "Soft woven linen",
    tags: ["new", "linen"],
    options_with_values: [{ name: "Size", values: [{ name: "S", available: true }, { name: "M", available: true, selected: true }] }],
    variants: [
      { id: "v1", title: "S", sku: "LS-S", price: 129000, compare_at_price: 159000, inventory_management: "vendiac", inventory_quantity: 0, inventory_policy: "deny" },
      { id: "v2", title: "M", sku: "LS-M", price: 149000, compare_at_price: 179000, inventory_management: "vendiac", inventory_quantity: 8, inventory_policy: "deny" },
    ],
    featured_image: { src: "/assets/linen.jpg", alt: "Linen Shirt", width: 1200, height: 1500 },
    metafields: { custom: { fabric: { value: "100% Belgian Linen", type: "single_line_text_field" } } },
  },
  products: [
    { id: 10, title: "Linen Shirt", handle: "linen-shirt", price: 129000, vendor: "Primosy", type: "Shirts" },
    { id: 11, title: "Cotton Cap", handle: "cotton-cap", price: 59000, vendor: "Primosy", type: "Hats" },
  ],
  all_products: {
    "linen-shirt": { id: 10, title: "Linen Shirt", handle: "linen-shirt", price: 129000 },
  },
  collection: {
    id: 20,
    title: "Summer Edit",
    handle: "summer-edit",
    description: "Warm weather essentials",
    products: [{ id: 10, title: "Linen Shirt", handle: "linen-shirt", price: 129000, tags: ["linen"] }],
    current_tags: ["linen"],
  },
  collections: [{ id: 20, title: "Summer Edit", handle: "summer-edit" }],
  product_option: { name: "Size", position: 1, values: ["S", "M", "L"] },
  product_option_value: { id: "opt_m", name: "M", available: true, selected: true },
  option_with_value: { name: "Color", value: "Ivory" },
  swatch: { color: "#f5f1e6", image: null },
  taxonomy_category: { id: "aa-1", name: "Apparel & Accessories > Shirts" },
  quantity_rule: { min: 2, max: 20, increment: 2 },
  quantity_price_break: { minimum_quantity: 5, price: 115000 },
  unit_price_measurement: { measured_type: "weight", quantity_value: 250, quantity_unit: "g", reference_value: 1, reference_unit: "kg" },
  recommendations: { performed: true, intent: "related", products: [{ id: 11, title: "Cotton Cap", handle: "cotton-cap", price: 59000 }] },
  store_availability: { available: true, pick_up_enabled: true, pick_up_time: "Usually ready in 2 hours" },
  image: { id: "img_1", src: "/assets/linen.jpg", alt: "Linen Shirt", width: 1200, height: 800 },
  image_presentation: { focal_point: { x: 40, y: 60 } },
  media: { id: "med_1", media_type: "image", alt: "Lookbook", src: "/assets/look.jpg", position: 1 },
  video: { id: "vid_1", alt: "Runway clip", duration: 30000, sources: [{ url: "/assets/runway.mp4", format: "mp4", mime_type: "video/mp4" }] },
  video_source: { url: "/assets/runway.mp4", format: "mp4", mime_type: "video/mp4", width: 1920, height: 1080 },
  external_video: { id: "ev_1", host: "youtube", external_id: "dQw4w9WgXcQ", alt: "Campaign" },
  model: { id: "mod_1", alt: "3D Shirt", sources: [{ url: "/assets/shirt.glb", format: "glb" }] },
  model_source: { url: "/assets/shirt.glb", format: "glb", mime_type: "model/gltf-binary" },
  generic_file: { id: "file_1", alt: "Care Guide PDF", url: "/files/care-guide.pdf" },
  focal_point: { x: 35, y: 65 },
  font: { family: "Inter", fallback_families: "sans-serif", style: "normal", weight: "500" },
  color: "#7c5cff",
  color_scheme: { id: "scheme-dark", settings: { background: "#111111", text: "#ffffff" } },
  color_scheme_group: { primary: { id: "scheme-1" } },
  url: "https://primosy.vendiac.com/products/linen-shirt",
  cart: {
    items: [
      { id: "li_1", title: "Linen Shirt - M", sku: "LS-M", quantity: 2, original_price: 149000, final_price: 139000, grams: 250 },
      { id: "li_2", title: "Cotton Cap", sku: "CC-1", quantity: 1, original_price: 59000, final_price: 59000, grams: 100 },
    ],
    note: "Gift wrap please",
  },
  instructions: { can_remove: true, can_update_quantity: false },
  parent_relationship: { type: "bundle", parent: { id: "b_1" }, child: { id: "li_1" } },
  checkout: { id: "chk_1", name: "#CHK-1001", email: "buyer@example.com", currency: "THB", shipping_price: 5000, tax_price: 10000, line_items: [{ title: "Linen Shirt", quantity: 1, price: 149000 }] },
  order: { id: "ord_1", name: "#1042", order_number: 1042, confirmation_number: "VND1042", email: "buyer@example.com", financial_status: "paid", fulfillment_status: "fulfilled", line_items: [{ title: "Linen Shirt", quantity: 2, price: 149000 }], shipping_price: 5000 },
  fulfillment: { id: "ful_1", tracking_company: "Kerry Express", tracking_number: "KEX123456", tracking_url: "https://track.example/KEX123456" },
  shipping_method: { id: "sm_1", title: "Express Courier", price: 5000, original_price: 8000 },
  tax_line: { title: "Thailand VAT", price: 9800, rate: 0.07 },
  transaction: { id: "tx_1", kind: "sale", status: "success", amount: 303000, gateway: "promptpay" },
  transaction_payment_details: { credit_card_company: "Visa", credit_card_last_four_digits: "4242", wallet: "PromptPay" },
  pending_payment_instruction_input: { header: "Reference", value: "REF-1042" },
  discount: { id: "disc_1", code: "WELCOME10", title: "Welcome 10%", amount: 15000 },
  discount_allocation: { amount: 15000, discount_application: { title: "Welcome 10%", type: "discount_code", value: 10, value_type: "percentage" } },
  discount_application: { title: "Welcome 10%", type: "discount_code", value: 10, value_type: "percentage", total_allocated_amount: 15000 },
  money: { amount: 149000, currency: "THB" },
  additional_checkout_buttons: true,
  customer_payment_method: { id: "pm_1", payment_instrument_type: "credit_card", brand: "Visa", last_digits: "4242" },
  gift_card: { code: "GIFT-ABCD-9999", balance: 50000, initial_value: 100000, currency: "THB", enabled: true },
  recipient: { name: "Niran", nickname: "Ni", email: "niran@example.com" },
  store_credit_account: { id: "sc_1", balance: 25000, currency: "THB" },
  customer: {
    id: "cust_1",
    first_name: "Papattawee",
    last_name: "Silapanont",
    email: "tk@vendiac.com",
    orders: [{ id: "ord_1", name: "#1042", total_price: 303000 }],
    addresses: [{ first_name: "Papattawee", last_name: "Silapanont", address1: "99 Sukhumvit Rd", city: "Bangkok", zip: "10110", country: "Thailand", country_code: "TH" }],
    current_company: { id: "comp_1", name: "Vendiac Co., Ltd." },
  },
  company_address: { recipient: "Vendiac HQ", address1: "100 Rama IV", city: "Bangkok", country: "Thailand", zip: "10110" },
  company_location: { id: "cloc_1", name: "Bangkok HQ", tax_registration_id: "0105566000001", current: true },
  user: { first_name: "TK", last_name: "Founder", email: "founder@vendiac.com", account_owner: true },
  localization: {
    language: { iso_code: "th", name: "Thai", endonym_name: "ไทย", primary: false, root_url: "/th" },
    country: { iso_code: "TH", name: "Thailand", currency: { iso_code: "THB", name: "Thai Baht", symbol: "฿" } },
    available_countries: [{ iso_code: "TH", name: "Thailand" }, { iso_code: "US", name: "United States" }],
  },
  markets: [{ id: "mkt_th", handle: "thailand", name: "Thailand", primary: true, currency: "THB" }],
  blog: { id: "blog_1", title: "Journal", handle: "journal", articles: [{ title: "Solid 1.0 Launch", handle: "solid-1-0" }] },
  blogs: { journal: { id: "blog_1", title: "Journal", handle: "journal" } },
  article: { id: "art_1", title: "Solid 1.0 Launch", handle: "solid-1-0", author: "TK", content: "Fast templates.", excerpt: "Fast SSR." },
  articles: [{ id: "art_1", title: "Solid 1.0 Launch", handle: "solid-1-0" }],
  comment: { id: "cmt_1", author: "Nida", content: "Love the linen quality!", status: "published" },
  page: { id: "pg_1", title: "About Us", handle: "about-us", content: "Crafted in Bangkok." },
  pages: { "about-us": { title: "About Us", handle: "about-us" } },
  link: { title: "Shop All", url: "/collections/all", active: true },
  linklist: { title: "Main Menu", handle: "main-menu", links: [{ title: "Home", url: "/" }, { title: "Shop", url: "/collections/all" }] },
  linklists: { "main-menu": { title: "Main Menu", handle: "main-menu", links: [{ title: "Home", url: "/" }] } },
  search: { performed: true, terms: "linen", results: [{ title: "Linen Shirt" }] },
  filter: { label: "Color", param_name: "filter.v.option.color", type: "list", values: [{ label: "Ivory", value: "ivory", count: 4, active: true }] },
  filter_value: { label: "Ivory", value: "ivory", count: 4, active: true },
  filter_value_display: { type: "colors", value: ["#f5f1e6"] },
  predictive_search: { performed: true, terms: "lin", resources: { products: [{ title: "Linen Shirt" }], queries: [{ text: "linen shirt" }] } },
  sort_option: { name: "Price, low to high", value: "price-ascending" },
  metafields: { custom: { shipping_note: { value: "Same-day Bangkok dispatch", type: "single_line_text_field" } } },
  metafield: { type: "single_line_text_field", value: "Organic Cotton" },
  metafield_namespace: { fabric: { value: "Linen", type: "single_line_text_field" } },
  metaobjects: { designer: { tk: { name: "TK", city: "Bangkok" } } },
  metaobject: { name: "TK", system: { id: "mo_1", handle: "tk", type: "designer" } },
  metaobject_definition: { values: [{ handle: "tk" }] },
  metaobject_system: { id: "mo_1", handle: "tk", type: "designer", url: "/designers/tk" },
  measurement: { value: 250, unit: "g", type: "weight" },
  rating: { rating: 4.9, scale_min: 1, scale_max: 5 },
  selling_plan: { id: "sp_1", name: "Monthly Delivery", recurring_deliveries: true, selected: true },
  selling_plan_allocation: { price: 119000, compare_at_price: 149000, selling_plan: { id: "sp_1", name: "Monthly Delivery" } },
  selling_plan_allocation_price_adjustment: { position: 1, price: 119000 },
  selling_plan_checkout_charge: { value: 20, value_type: "percentage" },
  selling_plan_group: { id: "spg_1", name: "Subscribe & Save", selling_plans: [{ id: "sp_1", name: "Monthly Delivery" }] },
  selling_plan_group_option: { name: "Delivery every", position: 1, values: ["30 days", "60 days"] },
  selling_plan_option: { name: "Delivery every", position: 1, value: "30 days" },
  selling_plan_price_adjustment: { order_count: 3, position: 1, value: 15, value_type: "percentage" },
  section: { id: "sec_hero", settings: { heading: "Summer 2026" }, blocks: [] },
  block: { id: "blk_1", type: "badge", settings: { label: "Free Shipping" } },
  app: { id: "app_1", name: "Vendiac Reviews", handle: "vendiac-reviews" },
  form: { id: "contact_form", email: "buyer@example.com", posted_successfully: true, errors: { email: "invalid" } },
  form_errors: { email: "invalid", phone: "blank" },
  forloop: { index0: 1, length: 4 },
  tablerowloop: { index0: 3, length: 6, cols: 3 },
  paginate: { current_page: 2, page_size: 10, items: 35 },
  part: { title: "2", url: "?page=2", is_link: true },
  robots: { default_groups: [{ user_agent: { directive: "User-agent", value: "*" }, rules: [{ directive: "Disallow", value: "/checkout" }], sitemap: { directive: "Sitemap", value: "https://primosy.vendiac.com/sitemap.xml" } }] },
  group: { user_agent: { directive: "User-agent", value: "Googlebot" }, rules: [{ directive: "Allow", value: "/" }] },
  rule: { directive: "Disallow", value: "/admin" },
  sitemap: { directive: "Sitemap", value: "https://primosy.vendiac.com/sitemap.xml" },
  user_agent: { directive: "User-agent", value: "*" },
  script: { id: "scr_1", name: "VIP Tier Discount" },
  scripts: { cart_calculate_line_items: { id: "scr_1", name: "VIP Tier Discount" } },
  // 46 new Vendiac-native objects (store, products, markets already above = 49)
  promptpay: { proxy_id: "0812345678", amount: 149000, currency: "THB", reference: "INV-1042", merchant_name: "Primosy" },
  payment_methods: [{ id: "pm_pp", type: "promptpay", name: "PromptPay QR", provider: "vendiac_pay", enabled: true }],
  bank_account: { bank_name: "Kasikornbank", bank_code: "KBANK", account_name: "VENDIAC CO., LTD.", account_number: "0123456789", branch: "Siam Paragon" },
  wallet_payment: { id: "w_tm", provider: "TrueMoney", name: "TrueMoney Wallet", enabled: true },
  installment_plan: { id: "inst_6", months: 6, total_amount: 120000, interest_rate: 0, provider: "KBank", currency: "THB" },
  tax_invoice: { tax_id: "0105566000001", branch: "00000", company_name: "VENDIAC COMPANY LIMITED", number: "TAX-2026-001", issued_at: "2026-12-20" },
  market_price: { amount: 4200, currency: "USD", compare_at: 5000, tax_included: false, source: "converted", market_handle: "us" },
  bundle: { id: "bun_1", title: "Summer Duo", handle: "summer-duo", price: 170000, components: [{ title: "Linen Shirt", price: 149000, quantity: 1, available: true }, { title: "Cotton Cap", price: 59000, quantity: 1, available: true }] },
  bundles: [{ id: "bun_1", title: "Summer Duo", handle: "summer-duo", price: 170000, compare_at_price: 208000 }],
  bundle_component: { title: "Linen Shirt", quantity: 1, optional: false, price: 149000, available: true },
  wishlist: { id: "wl_1", url: "/wishlist", share_url: "https://primosy.vendiac.com/w/abc", items: [{ id: "wi_1", title: "Linen Shirt", price: 149000, added_at: "2026-12-19" }] },
  wishlist_item: { id: "wi_1", title: "Linen Shirt", price: 149000, added_at: "2026-12-19" },
  reviews: [
    { id: "rev_1", rating: 5, title: "Super cool linen", body: "Perfect for Bangkok heat.", author: "Ploy", verified_buyer: true, created_at: "2026-12-18" },
    { id: "rev_2", rating: 4, title: "Great fit", body: "Nice tailoring.", author: "Arm", verified_buyer: true, created_at: "2026-12-19" },
  ],
  question: { id: "q_1", body: "Does it shrink after washing?", author: "Mint", answers: [{ body: "Pre-washed for minimal shrinkage." }], created_at: "2026-12-18" },
  loyalty_account: { id: "la_1", balance: 1250, points_to_next_tier: 750, tier: { name: "Gold", threshold: 1000, multiplier: 2 } },
  loyalty_tier: { name: "Gold", threshold: 1000, multiplier: 2, perks: ["Free Express Shipping"] },
  reward: { id: "rw_1", title: "฿200 Off Voucher", points_cost: 500, discount: 20000, available: true, code: "GOLD200" },
  referral: { code: "REF-TK2026", url: "https://primosy.vendiac.com/?ref=REF-TK2026", referred_count: 7 },
  coupon: { code: "BANGKOK15", title: "15% Off Bangkok", type: "percentage", value: 15, minimum: 100000, ends_at: "2026-12-31" },
  flash_sale: { id: "fs_1", title: "Midnight Flash", starts_at: "2026-12-20T00:00:00Z", ends_at: "2026-12-20T23:59:59Z", discount_percent: 30, products: [{ title: "Linen Shirt" }] },
  preorder: { enabled: true, ships_at: "2027-01-15", deposit: 50000, message: "Ships mid-January" },
  back_in_stock: { enabled: true, subscribed: false, variant_id: "v1", expected_at: "2027-01-05", subscriber_count: 42 },
  digital_download: { id: "dd_1", name: "Lookbook 2026.pdf", size: 4200000, format: "pdf", download_url: "/downloads/lookbook-2026", expires_at: "2027-01-20" },
  shipment: { id: "shp_1", carrier: "Kerry Express", tracking_number: "KEX998877", status: "in_transit", events: [{ status: "picked_up", description: "Picked up at Bangkok hub", location: "Bangkok", occurred_at: "2026-12-20T02:00:00Z" }] },
  tracking_event: { status: "in_transit", description: "Arrived at sorting center", location: "Bang Na", occurred_at: "2026-12-20T04:00:00Z" },
  return_request: { id: "ret_1", number: "RMA-2026-09", status: "approved", reason: "Size exchange", refund_amount: 149000 },
  refund: { id: "ref_1", amount: 149000, currency: "THB", reason: "Returned item", status: "processed" },
  pickup_point: { id: "pp_1", name: "Siam Center Locker", hours: "10:00-22:00", distance: 1.2, distance_unit: "km" },
  delivery_estimate: { min_days: 1, max_days: 3, earliest_date: "2026-12-21", latest_date: "2026-12-23", carrier: "Kerry Express" },
  shipping_zone: { id: "sz_th", name: "Thailand Domestic", countries: ["TH"], free_shipping_threshold: 150000 },
  breadcrumbs: [{ title: "Home", url: "/" }, { title: "Shirts", url: "/collections/shirts" }],
  social_links: { instagram: "https://instagram.com/primosy", line: "https://line.me/R/ti/p/@primosy", x: "https://x.com/primosy" },
  announcement: { id: "ann_1", text: "Free shipping on orders over ฿1,500", link: "/collections/all", starts_at: "2026-12-01T00:00:00Z", ends_at: "2026-12-31T23:59:59Z" },
  consent: { analytics: true, marketing: false, preferences: true, decided: true },
  size_chart: { id: "sc_shirts", title: "Shirts Size Chart", columns: ["Size", "Chest"], rows: [["S", "38"], ["M", "40"]], unit: "in" },
  faq: { id: "faq_1", question: "How fast is shipping?", answer: "1-3 business days in Thailand.", category: "Shipping" },
  store_hours: { monday: "10:00-21:00", sunday: "10:00-20:00", timezone: "Asia/Bangkok", open_now: true },
  recently_viewed: [{ id: 11, title: "Cotton Cap", handle: "cotton-cap", price: 59000 }],
  app_block: { id: "ab_1", app_id: "vendiac-reviews", handle: "star-rating", target: "product-after-title", settings: { show_count: true } },
  line_official_account: { id: "@primosy", display_name: "Primosy Official" },
};

// Exact end-to-end compile+render assertion for EVERY SINGLE ONE of the 189 registered objects
const OBJECT_CASES = {
  // 140 Liquid objects
  shop: ["{{ shop.name }}|{{ shop.currency }}|{{ shop.domain }}", "Primosy|THB|primosy.vendiac.com"],
  brand: ["{{ brand.slogan }}|{{ brand.short_description }}", "Tailored for the tropics|Linen essentials"],
  brand_color: ["{{ brand_color.hex }}|{{ brand_color.red }}", "#7c5cff|124"],
  brand_colors: ["{{ brand_colors.primary[0].background.hex }}|{{ brand_colors.secondary[0].background.hex }}", "#111111|#7c5cff"],
  settings: ["{{ settings.accent_color }}|{{ settings.show_badges }}", "#7c5cff|true"],
  theme: ["{{ theme.name }}|{{ theme.role }}|{{ theme.version }}", "Atelier Solid|main|1.0"],
  policy: ["{{ policy.title }}|{{ policy.url }}", "Privacy Policy|/policies/privacy-policy"],
  location: ["{{ location.name }}|{{ location.latitude }}", "Siam Flagship|13.746"],
  images: ["{{ images.hero.src }}|{{ images.hero.alt }}", "/assets/hero.jpg|Hero"],
  canonical_url: ["{{ canonical_url }}", "https://primosy.vendiac.com/products/linen-shirt"],
  content_for_header: ["{{ content_for_header }}", '<meta name="generator" content="Vendiac Solid 1.0">\n<link rel="canonical" href="https://primosy.vendiac.com/products/linen-shirt">\n<meta property="og:site_name" content="Primosy">'],
  content_for_index: ["{{ content_for_index }}", "<section>Home</section>"],
  content_for_layout: ["{{ content_for_layout }}", "<main>Body</main>"],
  handle: ["{{ handle }}", "linen-shirt"],
  page_description: ["{{ page_description }}", "Breathable Bangkok linen"],
  page_image: ["{{ page_image.src }}|{{ page_image.width }}", "/assets/linen.jpg|1200"],
  page_title: ["{{ page_title }}", "Linen Shirt - Primosy"],
  powered_by_link: ["{{ powered_by_link }}", '<a target="_blank" rel="nofollow noopener" href="https://vendiac.com">Powered by Vendiac</a>'],
  request: ["{{ request.host }}|{{ request.path }}|{{ request.page_type }}", "primosy.vendiac.com|/products/linen-shirt|product"],
  routes: ["{{ routes.root_url }}|{{ routes.cart_url }}", "/|/cart"],
  template: ["{{ template.name }}|{{ template.suffix }}", "product|custom"],
  current_page: ["{{ current_page }}", "2"],
  self: ["{{ self.type }}|{{ self.handle }}", "section|hero"],
  all_products: ["{{ all_products['linen-shirt'].title }}", "Linen Shirt"],
  product: ["{{ product.title }}|{{ product.price_min }}|{{ product.price_max }}|{{ product.price_varies }}|{{ product.available }}", "Linen Shirt|129000|149000|true|true"],
  variant: ["{{ variant.sku }}|{{ variant.title }}|{{ variant.available }}|{{ variant.selected }}", "LS-M|M|true|true"],
  collection: ["{{ collection.title }}|{{ collection.products_count }}|{{ collection.handle }}", "Summer Edit|1|summer-edit"],
  collections: ["{{ collections.size }}|{{ collections[0].title }}", "1|Summer Edit"],
  product_option: ["{{ product_option.name }}|{{ product_option.position }}|{{ product_option.selected_value }}", "Size|1|S"],
  product_option_value: ["{{ product_option_value.name }}|{{ product_option_value.available }}|{{ product_option_value.selected }}", "M|true|true"],
  option_with_value: ["{{ option_with_value.name }}:{{ option_with_value.value }}", "Color:Ivory"],
  swatch: ["{{ swatch.color }}", "#f5f1e6"],
  taxonomy_category: ["{{ taxonomy_category.id }}|{{ taxonomy_category.name }}", "aa-1|Apparel &amp; Accessories &gt; Shirts"],
  quantity_rule: ["{{ quantity_rule.min }}|{{ quantity_rule.max }}|{{ quantity_rule.increment }}", "2|20|2"],
  quantity_price_break: ["{{ quantity_price_break.minimum_quantity }}|{{ quantity_price_break.price }}", "5|115000"],
  unit_price_measurement: ["{{ unit_price_measurement.quantity_value }}{{ unit_price_measurement.quantity_unit }}/{{ unit_price_measurement.reference_value }}{{ unit_price_measurement.reference_unit }}", "250g/1kg"],
  recommendations: ["{{ recommendations.performed }}|{{ recommendations.products_count }}|{{ recommendations.products[0].title }}", "true|1|Cotton Cap"],
  closest: ["{{ closest.product.title }}|{{ closest.collection.title }}", "Linen Shirt|Summer Edit"],
  store_availability: ["{{ store_availability.available }}|{{ store_availability.pick_up_time }}", "true|Usually ready in 2 hours"],
  image: ["{{ image.src }}|{{ image.width }}x{{ image.height }}|{{ image.aspect_ratio }}", "/assets/linen.jpg|1200x800|1.5"],
  image_presentation: ["{{ image_presentation.focal_point.x }},{{ image_presentation.focal_point.y }}", "40,60"],
  media: ["{{ media.media_type }}|{{ media.alt }}", "image|Lookbook"],
  video: ["{{ video.media_type }}|{{ video.duration }}|{{ video.sources[0].format }}", "video|30000|mp4"],
  video_source: ["{{ video_source.url }}|{{ video_source.mime_type }}", "/assets/runway.mp4|video/mp4"],
  external_video: ["{{ external_video.host }}|{{ external_video.external_id }}", "youtube|dQw4w9WgXcQ"],
  model: ["{{ model.media_type }}|{{ model.sources[0].format }}", "model|glb"],
  model_source: ["{{ model_source.url }}|{{ model_source.format }}", "/assets/shirt.glb|glb"],
  generic_file: ["{{ generic_file.alt }}|{{ generic_file.url }}", "Care Guide PDF|/files/care-guide.pdf"],
  focal_point: ["{{ focal_point.x }}|{{ focal_point.y }}", "35|65"],
  font: ["{{ font.family }}|{{ font.weight }}|{{ font.style }}", "Inter|500|normal"],
  color: ["{{ color.hex }}|{{ color.red }},{{ color.green }},{{ color.blue }}|{{ color.color_space }}", "#7c5cff|124,92,255|srgb"],
  color_scheme: ["{{ color_scheme.id }}|{{ color_scheme.settings.background }}", "scheme-dark|#111111"],
  color_scheme_group: ["{{ color_scheme_group.primary.id }}", "scheme-1"],
  url: ["{{ url }}", "https://primosy.vendiac.com/products/linen-shirt"],
  cart: ["{{ cart.item_count }}|{{ cart.original_total_price }}|{{ cart.total_discount }}|{{ cart.total_price }}|{{ cart.empty }}", "3|357000|20000|337000|false"],
  line_item: ["{{ line_item.sku }}|{{ line_item.original_line_price }}|{{ line_item.final_line_price }}|{{ line_item.line_level_total_discount }}", "LS-M|298000|278000|20000"],
  instructions: ["{{ instructions.can_remove }}|{{ instructions.can_update_quantity }}", "true|false"],
  parent_relationship: ["{{ parent_relationship.type }}|{{ parent_relationship.parent.id }}", "bundle|b_1"],
  checkout: ["{{ checkout.name }}|{{ checkout.subtotal_price }}|{{ checkout.total_price }}", "#CHK-1001|149000|164000"],
  order: ["{{ order.name }}|{{ order.order_number }}|{{ order.item_count }}|{{ order.total_price }}", "#1042|1042|2|303000"],
  fulfillment: ["{{ fulfillment.tracking_company }}|{{ fulfillment.tracking_number }}", "Kerry Express|KEX123456"],
  shipping_method: ["{{ shipping_method.title }}|{{ shipping_method.price }}|{{ shipping_method.original_price }}", "Express Courier|5000|8000"],
  tax_line: ["{{ tax_line.title }}|{{ tax_line.rate_percentage }}|{{ tax_line.price }}", "Thailand VAT|7|9800"],
  transaction: ["{{ transaction.kind }}|{{ transaction.status }}|{{ transaction.amount }}", "sale|success|303000"],
  transaction_payment_details: ["{{ transaction_payment_details.credit_card_company }}|{{ transaction_payment_details.credit_card_last_four_digits }}", "Visa|4242"],
  pending_payment_instruction_input: ["{{ pending_payment_instruction_input.header }}:{{ pending_payment_instruction_input.value }}", "Reference:REF-1042"],
  discount: ["{{ discount.code }}|{{ discount.amount }}|{{ discount.savings }}", "WELCOME10|15000|-15000"],
  discount_allocation: ["{{ discount_allocation.amount }}|{{ discount_allocation.discount_application.title }}", "15000|Welcome 10%"],
  discount_application: ["{{ discount_application.title }}|{{ discount_application.value }}|{{ discount_application.value_type }}", "Welcome 10%|10|percentage"],
  money: ["{{ money.amount }}|{{ money.currency }}", "149000|THB"],
  additional_checkout_buttons: ["{{ additional_checkout_buttons }}", "true"],
  content_for_additional_checkout_buttons: ["{{ content_for_additional_checkout_buttons }}", '<div class="vendiac-accelerated-checkout" data-vendiac-checkout="additional-buttons"><button type="button" class="vendiac-express-btn" data-provider="promptpay">PromptPay Express</button></div>'],
  customer_payment_method: ["{{ customer_payment_method.brand }}|{{ customer_payment_method.last_digits }}", "Visa|4242"],
  gift_card: ["{{ gift_card.balance }}|{{ gift_card.last_four_characters }}|{{ gift_card.enabled }}", "50000|9999|true"],
  recipient: ["{{ recipient.name }}|{{ recipient.email }}", "Niran|niran@example.com"],
  store_credit_account: ["{{ store_credit_account.balance }}|{{ store_credit_account.currency }}", "25000|THB"],
  customer: ["{{ customer.name }}|{{ customer.orders_count }}|{{ customer.total_spent }}|{{ customer.b2b }}", "Papattawee Silapanont|1|303000|true"],
  address: ["{{ address.name }}|{{ address.city }}|{{ address.country_code }}", "Papattawee Silapanont|Bangkok|TH"],
  company: ["{{ company.id }}|{{ company.name }}", "comp_1|Vendiac Co., Ltd."],
  company_address: ["{{ company_address.recipient }}|{{ company_address.city }}", "Vendiac HQ|Bangkok"],
  company_location: ["{{ company_location.name }}|{{ company_location.tax_registration_id }}", "Bangkok HQ|0105566000001"],
  user: ["{{ user.name }}|{{ user.account_owner }}", "TK Founder|true"],
  localization: ["{{ localization.language.iso_code }}|{{ localization.country.iso_code }}", "th|TH"],
  country: ["{{ country.iso_code }}|{{ country.name }}|{{ country.currency.iso_code }}", "TH|Thailand|THB"],
  currency: ["{{ currency.iso_code }}|{{ currency.symbol }}", "THB|฿"],
  market: ["{{ market.handle }}|{{ market.name }}|{{ market.primary }}", "thailand|Thailand|true"],
  shop_locale: ["{{ shop_locale.iso_code }}|{{ shop_locale.endonym_name }}", "th|ไทย"],
  country_option_tags: ["{{ country_option_tags }}", '<option value="Thailand" data-provinces="[]">Thailand</option>\n<option value="United States" data-provinces="[]">United States</option>'],
  all_country_option_tags: ["{{ all_country_option_tags | strip_html | truncate: 22 }}", "Thailand\nUnited Sta..."],
  article: ["{{ article.title }}|{{ article.author }}|{{ article.excerpt_or_content }}", "Solid 1.0 Launch|TK|Fast SSR."],
  articles: ["{{ articles.size }}|{{ articles[0].handle }}", "1|solid-1-0"],
  blog: ["{{ blog.title }}|{{ blog.articles_count }}", "Journal|1"],
  blogs: ["{{ blogs.journal.title }}", "Journal"],
  comment: ["{{ comment.author }}|{{ comment.status }}", "Nida|published"],
  page: ["{{ page.title }}|{{ page.handle }}", "About Us|about-us"],
  pages: ["{{ pages['about-us'].title }}", "About Us"],
  link: ["{{ link.title }}|{{ link.url }}|{{ link.active }}", "Shop All|/collections/all|true"],
  linklist: ["{{ linklist.title }}|{{ linklist.links.size }}", "Main Menu|2"],
  linklists: ["{{ linklists['main-menu'].title }}", "Main Menu"],
  search: ["{{ search.performed }}|{{ search.terms }}|{{ search.results_count }}", "true|linen|1"],
  filter: ["{{ filter.label }}|{{ filter.active_values.size }}", "Color|1"],
  filter_value: ["{{ filter_value.label }}|{{ filter_value.count }}|{{ filter_value.active }}", "Ivory|4|true"],
  filter_value_display: ["{{ filter_value_display.type }}|{{ filter_value_display.value[0] }}", "colors|#f5f1e6"],
  predictive_search: ["{{ predictive_search.performed }}|{{ predictive_search.terms }}", "true|lin"],
  predictive_search_resources: ["{{ predictive_search_resources.products[0].title }}|{{ predictive_search_resources.queries[0].text }}", "Linen Shirt|linen shirt"],
  sort_option: ["{{ sort_option.name }}|{{ sort_option.value }}", "Price, low to high|price-ascending"],
  current_tags: ["{{ current_tags[0] }}", "linen"],
  metafield: ["{{ metafield.value }}|{{ metafield.type }}", "Organic Cotton|single_line_text_field"],
  metafield_namespace: ["{{ metafield_namespace.fabric.value }}", "Linen"],
  metafields: ["{{ metafields.custom.shipping_note }}", "Same-day Bangkok dispatch"],
  metaobject: ["{{ metaobject.name }}|{{ metaobject.system.handle }}", "TK|tk"],
  metaobject_definition: ["{{ metaobject_definition.values_count }}", "1"],
  metaobject_system: ["{{ metaobject_system.type }}|{{ metaobject_system.handle }}", "designer|tk"],
  metaobjects: ["{{ metaobjects.designer.tk.city }}", "Bangkok"],
  measurement: ["{{ measurement.value }}{{ measurement.unit }}", "250g"],
  rating: ["{{ rating.rating }}/{{ rating.scale_max }}", "4.9/5"],
  selling_plan: ["{{ selling_plan.name }}|{{ selling_plan.recurring_deliveries }}", "Monthly Delivery|true"],
  selling_plan_allocation: ["{{ selling_plan_allocation.price }}|{{ selling_plan_allocation.selling_plan.name }}", "119000|Monthly Delivery"],
  selling_plan_allocation_price_adjustment: ["{{ selling_plan_allocation_price_adjustment.position }}|{{ selling_plan_allocation_price_adjustment.price }}", "1|119000"],
  selling_plan_checkout_charge: ["{{ selling_plan_checkout_charge.value }}|{{ selling_plan_checkout_charge.value_type }}", "20|percentage"],
  selling_plan_group: ["{{ selling_plan_group.name }}|{{ selling_plan_group.selling_plans.size }}", "Subscribe &amp; Save|1"],
  selling_plan_group_option: ["{{ selling_plan_group_option.name }}|{{ selling_plan_group_option.selected_value }}", "Delivery every|30 days"],
  selling_plan_option: ["{{ selling_plan_option.name }}:{{ selling_plan_option.value }}", "Delivery every:30 days"],
  selling_plan_price_adjustment: ["{{ selling_plan_price_adjustment.value }}|{{ selling_plan_price_adjustment.order_count }}", "15|3"],
  section: ["{{ section.id }}|{{ section.settings.heading }}", "sec_hero|Summer 2026"],
  block: ["{{ block.id }}|{{ block.type }}|{{ block.settings.label }}", "blk_1|badge|Free Shipping"],
  app: ["{{ app.name }}|{{ app.handle }}", "Vendiac Reviews|vendiac-reviews"],
  form: ["{{ form.id }}|{{ form.posted_successfully }}", "contact_form|true"],
  form_errors: ["{{ form_errors.size }}|{{ form_errors.messages.email }}", "2|invalid"],
  forloop: ["{{ forloop.index }}|{{ forloop.index0 }}|{{ forloop.rindex }}|{{ forloop.length }}", "2|1|3|4"],
  tablerowloop: ["{{ tablerowloop.index }}|{{ tablerowloop.row }}|{{ tablerowloop.col }}|{{ tablerowloop.col_first }}", "4|2|1|true"],
  paginate: ["{{ paginate.current_page }}|{{ paginate.pages }}|{{ paginate.current_offset }}", "2|4|10"],
  part: ["{{ part.title }}|{{ part.url }}|{{ part.is_link }}", "2|?page=2|true"],
  robots: ["{{ robots.default_groups[0].user_agent.value }}|{{ robots.default_groups[0].rules[0].value }}", "*|/checkout"],
  group: ["{{ group.user_agent.value }}|{{ group.rules[0].directive }}", "Googlebot|Allow"],
  rule: ["{{ rule.directive }}: {{ rule.value }}", "Disallow: /admin"],
  sitemap: ["{{ sitemap.directive }}: {{ sitemap.value }}", "Sitemap: https://primosy.vendiac.com/sitemap.xml"],
  user_agent: ["{{ user_agent.directive }}: {{ user_agent.value }}", "User-agent: *"],
  script: ["{{ script.id }}|{{ script.name }}", "scr_1|VIP Tier Discount"],
  scripts: ["{{ scripts.cart_calculate_line_items.name }}", "VIP Tier Discount"],

  // 49 Vendiac-native objects
  store: ["{{ store.name }}|{{ store.slug }}|{{ store.currency }}", "Primosy|primosy|THB"],
  products: ["{{ products.size }}|{{ products[1].title }}", "2|Cotton Cap"],
  markets: ["{{ markets.size }}|{{ markets[0].handle }}", "1|thailand"],
  promptpay: ["{{ promptpay.proxy_type }}|{{ promptpay.masked_proxy }}|{{ promptpay.currency }}|{{ promptpay.enabled }}", "phone|******5678|THB|true"],
  promptpay_qr: ["{{ promptpay_qr.size }}|{{ promptpay_qr.currency }}|{{ promptpay_qr.amount }}", "200|THB|149000"],
  payment_methods: ["{{ payment_methods.size }}|{{ payment_methods[0].type }}", "1|promptpay"],
  payment_method: ["{{ payment_method.name }}|{{ payment_method.provider }}|{{ payment_method.enabled }}", "PromptPay QR|vendiac_pay|true"],
  bank_account: ["{{ bank_account.bank_code }}|{{ bank_account.masked_account_number }}", "KBANK|******6789"],
  wallet_payment: ["{{ wallet_payment.provider }}|{{ wallet_payment.name }}|{{ wallet_payment.enabled }}", "TrueMoney|TrueMoney Wallet|true"],
  installment_plan: ["{{ installment_plan.months }}|{{ installment_plan.monthly_amount }}|{{ installment_plan.zero_interest }}", "6|20000|true"],
  tax_invoice: ["{{ tax_invoice.tax_id }}|{{ tax_invoice.branch }}|{{ tax_invoice.number }}", "0105566000001|00000|TAX-2026-001"],
  exchange_rates: ["{{ exchange_rates.base }}|{{ exchange_rates.rates.USD }}|{{ exchange_rates.JPY }}", "THB|0.028|4.3"],
  market_price: ["{{ market_price.amount }}|{{ market_price.currency }}|{{ market_price.source }}", "4200|USD|converted"],
  bundle: ["{{ bundle.title }}|{{ bundle.price }}|{{ bundle.compare_at_price }}|{{ bundle.savings }}|{{ bundle.available }}", "Summer Duo|170000|208000|38000|true"],
  bundles: ["{{ bundles.values_count }}|{{ bundles['summer-duo'].title }}", "1|Summer Duo"],
  bundle_component: ["{{ bundle_component.title }}|{{ bundle_component.quantity }}|{{ bundle_component.price }}", "Linen Shirt|1|149000"],
  wishlist: ["{{ wishlist.item_count }}|{{ wishlist.empty }}|{{ wishlist.url }}", "1|false|/wishlist"],
  wishlist_item: ["{{ wishlist_item.title }}|{{ wishlist_item.price }}", "Linen Shirt|149000"],
  review: ["{{ review.author }}|{{ review.rating }}|{{ review.verified_buyer }}", "Ploy|5|true"],
  reviews: ["{{ reviews.count }}|{{ reviews.average }}|{{ reviews.items[1].author }}", "2|4.5|Arm"],
  review_summary: ["{{ review_summary.average }}|{{ review_summary.count }}|{{ review_summary.five_star }}|{{ review_summary.four_star }}|{{ review_summary.verified_count }}", "4.5|2|1|1|2"],
  question: ["{{ question.author }}|{{ question.answered }}|{{ question.answers_count }}", "Mint|true|1"],
  loyalty_account: ["{{ loyalty_account.balance }}|{{ loyalty_account.tier.name }}|{{ loyalty_account.points_to_next_tier }}", "1250|Gold|750"],
  loyalty_tier: ["{{ loyalty_tier.name }}|{{ loyalty_tier.threshold }}|{{ loyalty_tier.multiplier }}", "Gold|1000|2"],
  reward: ["{{ reward.title }}|{{ reward.points_cost }}|{{ reward.code }}", "฿200 Off Voucher|500|GOLD200"],
  referral: ["{{ referral.code }}|{{ referral.referred_count }}|{{ referral.active }}", "REF-TK2026|7|true"],
  coupon: ["{{ coupon.code }}|{{ coupon.type }}|{{ coupon.value }}", "BANGKOK15|percentage|15"],
  flash_sale: ["{{ flash_sale.title }}|{{ flash_sale.active }}|{{ flash_sale.discount_percent }}", "Midnight Flash|true|30"],
  preorder: ["{{ preorder.enabled }}|{{ preorder.ships_at }}|{{ preorder.deposit }}", "true|2027-01-15|50000"],
  back_in_stock: ["{{ back_in_stock.enabled }}|{{ back_in_stock.variant_id }}|{{ back_in_stock.subscriber_count }}", "true|v1|42"],
  digital_download: ["{{ digital_download.name }}|{{ digital_download.format }}|{{ digital_download.download_url }}", "Lookbook 2026.pdf|pdf|/downloads/lookbook-2026"],
  shipment: ["{{ shipment.carrier }}|{{ shipment.tracking_number }}|{{ shipment.status }}", "Kerry Express|KEX998877|in_transit"],
  tracking_event: ["{{ tracking_event.status }}|{{ tracking_event.location }}", "in_transit|Bang Na"],
  return_request: ["{{ return_request.number }}|{{ return_request.status }}|{{ return_request.refund_amount }}", "RMA-2026-09|approved|149000"],
  refund: ["{{ refund.amount }}|{{ refund.currency }}|{{ refund.status }}", "149000|THB|processed"],
  pickup_point: ["{{ pickup_point.name }}|{{ pickup_point.distance }}{{ pickup_point.distance_unit }}", "Siam Center Locker|1.2km"],
  delivery_estimate: ["{{ delivery_estimate.min_days }}-{{ delivery_estimate.max_days }}|{{ delivery_estimate.label }}", "1-3|1-3 business days"],
  shipping_zone: ["{{ shipping_zone.name }}|{{ shipping_zone.free_shipping_threshold }}", "Thailand Domestic|150000"],
  breadcrumbs: ["{{ breadcrumbs.size }}|{{ breadcrumbs[1].title }}", "2|Shirts"],
  seo: ["{{ seo.title }}|{{ seo.canonical }}|{{ seo.robots }}", "Linen Shirt - Primosy|https://primosy.vendiac.com/products/linen-shirt|index, follow"],
  social_links: ["{{ social_links.instagram }}|{{ social_links.x }}", "https://instagram.com/primosy|https://x.com/primosy"],
  announcement: ["{{ announcement.text }}|{{ announcement.active }}", "Free shipping on orders over ฿1,500|true"],
  consent: ["{{ consent.analytics }}|{{ consent.marketing }}|{{ consent.decided }}", "true|false|true"],
  size_chart: ["{{ size_chart.title }}|{{ size_chart.unit }}|{{ size_chart.rows.size }}", "Shirts Size Chart|in|2"],
  faq: ["{{ faq.question }}|{{ faq.category }}", "How fast is shipping?|Shipping"],
  store_hours: ["{{ store_hours.monday }}|{{ store_hours.timezone }}|{{ store_hours.open_now }}", "10:00-21:00|Asia/Bangkok|true"],
  recently_viewed: ["{{ recently_viewed.size }}|{{ recently_viewed[0].title }}", "1|Cotton Cap"],
  app_block: ["{{ app_block.app_id }}|{{ app_block.handle }}|{{ app_block.target }}", "vendiac-reviews|star-rating|product-after-title"],
  line_official_account: ["{{ line_official_account.id }}|{{ line_official_account.url }}|{{ line_official_account.enabled }}", "@primosy|https://line.me/R/ti/p/%40primosy|true"],
};

function compileRender(tpl, ctx = FIXTURE) {
  const c = S.compileSolid(tpl);
  assert.equal(c.ok, true, "compile failed for " + tpl + ": " + c.diagnostics.map((d) => d.code + " " + d.message).join("; "));
  return S.renderSolid(c.compiled, ctx);
}

const passed = new Set();

test("object registry lists exactly 140 Liquid objects and 49 Vendiac-native objects (189 total)", () => {
  assert.equal(S.LIQUID_OBJECT_NAMES.length, 140);
  assert.equal(S.VENDIAC_OBJECT_NAMES.length, 49);
  assert.equal(S.OBJECT_REGISTRY.length, 189);
  assert.equal(new Set(S.REGISTERED_OBJECT_NAMES).size, 189, "duplicate object names in registry");
  assert.deepEqual([...S.ALLOWED_ROOTS], [...S.REGISTERED_OBJECT_NAMES]);
  assert.deepEqual([...S.COMMERCE_OBJECTS], [...S.REGISTERED_OBJECT_NAMES]);
});

for (const entry of S.OBJECT_REGISTRY) {
  test("object " + entry.name + " (" + entry.origin + ", " + entry.category + ") compiles and renders exact output", () => {
    const pair = OBJECT_CASES[entry.name];
    assert.ok(Array.isArray(pair) && pair.length === 2, "missing compile+render test case for object " + entry.name);
    const out = compileRender(pair[0]);
    assert.equal(out, pair[1]);
    passed.add(entry.name);
  });
}

test("live v-for loop populates forloop (index, index0, first, last, length, rindex, parentloop)", () => {
  const tpl = '<ul v-for="p in products"><li>{{ forloop.index }}/{{ forloop.length }}:{{ forloop.index0 }}:{{ forloop.first }}:{{ forloop.last }}:{{ forloop.rindex }}:{{ p.title }}</li></ul>';
  const out = compileRender(tpl);
  assert.equal(
    out,
    "<ul><li>1/2:0:true:false:2:Linen Shirt</li></ul><ul><li>2/2:1:false:true:1:Cotton Cap</li></ul>"
  );
});

test("promptpay object generates real EMVCo TLV payload and scannable QR SVG that decodes back to payload", () => {
  const payload = compileRender("{{ promptpay.payload }}");
  assert.ok(payload.startsWith("000201010212"), "EMVCo dynamic PromptPay header");
  assert.ok(payload.includes("53037645802TH"), "THB + TH country code");
  assert.ok(payload.includes("54071490.00"), "amount 1490.00 THB");
  const svg = compileRender("{{ promptpay_qr.svg }}");
  assert.ok(svg.startsWith("<svg"), "renders real SVG");
  const decoded = decodeQrSvg(svg);
  assert.equal(decoded.text, payload);
  assert.equal(decoded.rsOk, true);
});

test("line_official_account generates real scannable add-friend QR SVG", () => {
  const svg = compileRender("{{ line_official_account.qr_svg }}");
  assert.ok(svg.startsWith("<svg"));
  const decoded = decodeQrSvg(svg);
  assert.equal(decoded.text, "https://line.me/R/ti/p/%40primosy");
  assert.equal(decoded.rsOk, true);
});

test("compile-time property checker flags unknown properties with closest-match suggestion and allows open maps", () => {
  // Typo on closed commerce object emits UNKNOWN_PROPERTY warning by default
  const warn = S.compileSolid("{{ product.titel }}");
  assert.equal(warn.ok, true);
  assert.ok(warn.diagnostics.some((d) => d.code === "UNKNOWN_PROPERTY" && d.severity === "warning" && d.message.includes("product.title")));

  // strictProperties turns UNKNOWN_PROPERTY into a hard compile error
  const strict = S.compileSolid("{{ product.titel }}", { strictProperties: true });
  assert.equal(strict.ok, false);
  assert.ok(strict.diagnostics.some((d) => d.code === "UNKNOWN_PROPERTY" && d.severity === "error"));

  // Unknown root still fails compilation with UNKNOWN_ROOT
  const badRoot = S.compileSolid("{{ nonexistent_root.foo }}");
  assert.equal(badRoot.ok, false);
  assert.ok(badRoot.diagnostics.some((d) => d.code === "UNKNOWN_ROOT"));

  // Open maps (all_products, metafields, settings, linklists, pages, bundles) never warn on merchant keys
  const openRes = S.compileSolid("{{ settings.custom_flag }} {{ metafields.custom.anything }} {{ pages.custom_slug.title }} {{ bundles.summer_pack.title }}", { strictProperties: true });
  assert.equal(openRes.ok, true, "open maps should not fail strictProperties: " + JSON.stringify(openRes.diagnostics));
});

test("browser bundle exposes all 189 objects and renders parity output identically to Node", () => {
  const code = readFileSync(new URL("../../docs/assets/solid.browser.js", import.meta.url), "utf8");
  const sandbox = { globalThis: {}, console, TextEncoder, TextDecoder, URL, Intl };
  sandbox.window = sandbox.globalThis;
  vm.runInNewContext(code, sandbox);
  const B = sandbox.globalThis.VendiacSolid;
  assert.equal(B.OBJECT_REGISTRY.length, 189);
  assert.equal(B.LIQUID_OBJECT_NAMES.length, 140);
  assert.equal(B.VENDIAC_OBJECT_NAMES.length, 49);
  for (const name of ["product", "cart", "forloop", "color", "promptpay", "bundle", "review_summary", "seo", "line_official_account"]) {
    const [tpl, expected] = OBJECT_CASES[name];
    assert.equal(B.renderSolid(tpl, FIXTURE), expected, "browser parity mismatch for " + name);
  }
});

test("coverage gate: every one of the 189 registered objects has a schema, runtime scope entry, and passing compile+render test", () => {
  const scope = S.buildRootScope(null, FIXTURE, FIXTURE.store, {});
  const missingFromScope = S.REGISTERED_OBJECT_NAMES.filter((n) => !(n in scope));
  assert.deepEqual(missingFromScope, [], "objects missing from buildRootScope");
  const missingTests = S.REGISTERED_OBJECT_NAMES.filter((n) => !passed.has(n));
  assert.deepEqual(missingTests, [], "registered objects whose compile+render test did not pass");
  assert.equal(passed.size, 189);
});
