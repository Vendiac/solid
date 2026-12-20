/** Commerce filters: Liquid payment/customer/cart/metafield/structured data filters + Vendiac-native formatting helpers. */

import { safe, SolidSafeHtml } from "./safe-html.js";
import { formatSolidMoney } from "./format-legacy.js";
import { fnv1a } from "./crypto-encoding.js";
import {
  str, toNum, escapeHtml, escapeAttrValue, safeUrlValue, routeOf, scopeOf, rec, isRecord, attrsFromNamed, jsonForHtml,
  toArray, type FilterEnv, type NamedArgs,
} from "./util.js";
import { toMajor, currencyExponent, intlCurrency } from "./money.js";

type Impl = (val: unknown, args: unknown[], env: FilterEnv, n: NamedArgs) => unknown;

const PAYMENT_LABELS: Record<string, string> = {
  visa: "Visa", master: "Mastercard", mastercard: "Mastercard", american_express: "American Express", amex: "American Express",
  discover: "Discover", jcb: "JCB", diners_club: "Diners Club", unionpay: "UnionPay", maestro: "Maestro", paypal: "PayPal",
  promptpay: "PromptPay", truemoney: "TrueMoney", line_pay: "LINE Pay", shopeepay: "ShopeePay", bank_transfer: "Bank transfer",
  cash_on_delivery: "Cash on delivery", cod: "Cash on delivery", apple_pay: "Apple Pay", google_pay: "Google Pay",
};

function paymentLabel(type: string): string {
  const k = type.toLowerCase().replace(/[\s-]+/g, "_");
  return PAYMENT_LABELS[k] ?? type.replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function paymentSlug(type: string): string {
  return type.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
}

function loginUrl(env: FilterEnv): string {
  return safeUrlValue(routeOf(env, "account_login_url", "/account/login"));
}

function linkHtml(href: string, text: string): string {
  return '<a href="' + escapeAttrValue(safeUrlValue(href)) + '">' + escapeHtml(text) + "</a>";
}

function currencyList(env: FilterEnv): { code: string; name: string }[] {
  const scope = scopeOf(env);
  const loc = rec(scope.localization);
  const shop = rec(scope.shop);
  const store = rec(scope.store);
  const src = Array.isArray(loc.available_currencies) ? loc.available_currencies
    : Array.isArray(shop.enabled_currencies) ? shop.enabled_currencies
    : Array.isArray(store.enabled_currencies) ? store.enabled_currencies : [];
  const out: { code: string; name: string }[] = [];
  for (const c of src) {
    if (typeof c === "string" && /^[A-Za-z]{3}$/.test(c)) out.push({ code: c.toUpperCase(), name: c.toUpperCase() });
    else if (isRecord(c) && typeof c.iso_code === "string") out.push({ code: c.iso_code.toUpperCase(), name: typeof c.name === "string" ? c.name : c.iso_code.toUpperCase() });
  }
  if (!out.length) out.push({ code: (env.currency || "USD").toUpperCase(), name: (env.currency || "USD").toUpperCase() });
  return out;
}

// ---------------- Address formatting ----------------
const ADDRESS_FORMATS: Record<string, string[]> = {
  TH: ["{first_name} {last_name}", "{company}", "{address1}", "{address2}", "{subdistrict}", "{city} {province} {zip}", "{country}"],
  JP: ["{country}", "〒{zip}", "{province} {city}", "{address1}", "{address2}", "{company}", "{last_name} {first_name}"],
  US: ["{first_name} {last_name}", "{company}", "{address1}", "{address2}", "{city}, {province_code} {zip}", "{country}"],
  GB: ["{first_name} {last_name}", "{company}", "{address1}", "{address2}", "{city}", "{province}", "{zip}", "{country}"],
  DEFAULT: ["{first_name} {last_name}", "{company}", "{address1}", "{address2}", "{city} {province} {zip}", "{country}"],
};

function addressCountryCode(a: Record<string, unknown>): string {
  const c = str(a.country_code ?? "").toUpperCase();
  if (/^[A-Z]{2}$/.test(c)) return c;
  const name = str(a.country ?? "").toLowerCase();
  if (name === "thailand" || name === "ไทย") return "TH";
  if (name === "japan") return "JP";
  if (name === "united states" || name === "usa") return "US";
  if (name === "united kingdom") return "GB";
  return "";
}

export function formatAddressHtml(val: unknown): string {
  if (!isRecord(val)) return "";
  const a = val;
  const code = addressCountryCode(a);
  const lines = ADDRESS_FORMATS[code] ?? ADDRESS_FORMATS.DEFAULT;
  const provinceCode = str(a.province_code ?? "");
  const fields: Record<string, string> = {
    first_name: str(a.first_name ?? ""), last_name: str(a.last_name ?? ""), company: str(a.company ?? ""),
    address1: str(a.address1 ?? ""), address2: str(a.address2 ?? ""),
    subdistrict: str(a.subdistrict ?? a.district ?? ""),
    city: str(a.city ?? ""), province: str(a.province ?? ""), province_code: provinceCode || str(a.province ?? ""),
    zip: str(a.zip ?? a.postal_code ?? ""), country: str(a.country ?? ""),
  };
  if (!fields.first_name && !fields.last_name && typeof a.name === "string") fields.first_name = a.name;
  const rendered: string[] = [];
  for (const tpl of lines) {
    const line = tpl.replace(/\{(\w+)\}/g, (_m, k: string) => fields[k] ?? "").replace(/\s+/g, " ").replace(/^[\s,]+|[\s,]+$/g, "");
    if (line && line !== "〒") rendered.push(escapeHtml(line));
  }
  if (!rendered.length) return "";
  return rendered.join("<br>\n");
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "";
  const first = Array.from(parts[0])[0] ?? "";
  const last = parts.length > 1 ? Array.from(parts[parts.length - 1])[0] ?? "" : "";
  return (first + last).toUpperCase();
}

function customerName(c: Record<string, unknown>): string {
  const n = str(c.name ?? "");
  if (n) return n;
  return [str(c.first_name ?? ""), str(c.last_name ?? "")].filter(Boolean).join(" ");
}

// ---------------- Structured data ----------------
function absUrl(url: string, env: FilterEnv): string {
  if (!url || /^https?:\/\//i.test(url)) return url;
  const store = rec(scopeOf(env).store);
  const shop = rec(scopeOf(env).shop);
  let origin = typeof store.url === "string" && store.url ? store.url : typeof shop.url === "string" && shop.url ? shop.url : typeof store.domain === "string" && store.domain ? "https://" + store.domain : "";
  origin = origin.replace(/\/+$/, "");
  if (!origin) return url;
  if (!/^https?:\/\//.test(origin)) origin = "https://" + origin;
  if (url.startsWith("//")) return "https:" + url;
  return origin + (url.startsWith("/") ? url : "/" + url);
}

function imageList(o: Record<string, unknown>): string[] {
  const out: string[] = [];
  const push = (x: unknown) => {
    const u = typeof x === "string" ? x : isRecord(x) ? str(x.src ?? x.url ?? "") : "";
    if (u && !out.includes(u)) out.push(u);
  };
  if (Array.isArray(o.images)) o.images.forEach(push);
  push(o.featured_image ?? o.image);
  return out;
}

function stripTags(s: string): string {
  return s.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
}

function productStructuredData(p: Record<string, unknown>, env: FilterEnv): Record<string, unknown> {
  const cur = (env.currency || "USD").toUpperCase();
  const handle = str(p.handle ?? "");
  const url = str(p.url ?? (handle ? "/products/" + handle : ""));
  const brand = str(p.vendor ?? p.brand ?? "");
  const variants = Array.isArray(p.variants) ? p.variants.filter(isRecord) : [];
  const offerFor = (price: unknown, available: unknown, sku: unknown, vurl: string) => {
    const major = toMajor(price, cur);
    const offer: Record<string, unknown> = {
      "@type": "Offer",
      url: absUrl(vurl, env),
      priceCurrency: cur,
      price: major === null ? undefined : major.toFixed(currencyExponent(cur)),
      availability: available === false ? "http://schema.org/OutOfStock" : "http://schema.org/InStock",
    };
    if (sku) offer.sku = str(sku);
    return offer;
  };
  const base: Record<string, unknown> = {
    "@context": "http://schema.org/",
    "@id": url + "#product",
    "@type": variants.length > 1 ? "ProductGroup" : "Product",
  };
  if (brand) base.brand = { "@type": "Brand", name: brand };
  base.name = str(p.title ?? "");
  const desc = stripTags(str(p.description ?? p.body_html ?? ""));
  if (desc) base.description = desc;
  const imgs = imageList(p).map((u) => absUrl(u, env));
  if (imgs.length) base.image = imgs;
  base.url = absUrl(url, env);
  if (variants.length > 1) {
    if (handle) base.productGroupID = handle;
    base.hasVariant = variants.map((v) => {
      const vid = str(v.id ?? "");
      const node: Record<string, unknown> = {
        "@id": url + "?variant=" + vid + "#variant",
        "@type": "Product",
        name: str(p.title ?? "") + (v.title && v.title !== "Default Title" ? " - " + str(v.title) : ""),
      };
      if (v.sku) node.sku = str(v.sku);
      const vi = v.featured_image ?? v.image;
      if (vi) node.image = absUrl(typeof vi === "string" ? vi : str(rec(vi).src ?? ""), env);
      node.offers = offerFor(v.price, v.available, v.sku, url + "?variant=" + vid);
      return node;
    });
  } else {
    const v = variants[0] ?? p;
    if (v.sku ?? p.sku) base.sku = str(v.sku ?? p.sku);
    base.offers = [offerFor(v.price ?? p.price, v.available ?? p.available, v.sku ?? p.sku, url)];
  }
  const rating = rec(p.rating ?? p.review_summary);
  const rv = toNum(rating.value ?? rating.average);
  const rc = toNum(rating.count ?? rating.review_count);
  if (rv > 0 && rc > 0) base.aggregateRating = { "@type": "AggregateRating", ratingValue: rv, reviewCount: rc };
  return base;
}

function articleStructuredData(a: Record<string, unknown>, env: FilterEnv): Record<string, unknown> {
  const url = str(a.url ?? "");
  const out: Record<string, unknown> = { "@context": "http://schema.org/", "@type": "Article", headline: str(a.title ?? "") };
  if (url) { out["@id"] = absUrl(url, env) + "#article"; out.mainEntityOfPage = absUrl(url, env); }
  const imgs = imageList(a).map((u) => absUrl(u, env));
  if (imgs.length) out.image = imgs;
  if (a.published_at) out.datePublished = str(a.published_at);
  if (a.updated_at ?? a.modified_at) out.dateModified = str(a.updated_at ?? a.modified_at);
  const author = typeof a.author === "string" ? a.author : str(rec(a.author).name ?? "");
  if (author) out.author = { "@type": "Person", name: author };
  const desc = stripTags(str(a.excerpt ?? a.summary ?? a.content ?? ""));
  if (desc) out.description = desc.length > 300 ? desc.slice(0, 297) + "..." : desc;
  return out;
}

function cartItems(val: unknown, env: FilterEnv): Record<string, unknown>[] {
  const cart = isRecord(val) ? val : rec(scopeOf(env).cart);
  const items = Array.isArray(cart.items) ? cart.items : Array.isArray(cart.lines) ? cart.lines : [];
  return items.filter(isRecord);
}

export const commerceFilters: Record<string, Impl> = {
  // ---------------- Liquid: payment ----------------
  payment_button: (val, _args, env) => {
    const form = isRecord(val) ? val : {};
    const id = str(form.id ?? "product-form");
    return safe('<div class="vendiac-payment-button" data-form="' + escapeAttrValue(id) + '"><button type="submit" name="checkout" class="vendiac-payment-button__button" formaction="' + escapeAttrValue(safeUrlValue(routeOf(env, "checkout_url", "/checkout"))) + '">Buy it now</button></div>');
  },
  payment_terms: (val, _args, env) => {
    const form = isRecord(val) ? val : {};
    const cart = rec(scopeOf(env).cart);
    const product = rec(scopeOf(env).product);
    const amount = form.total_price ?? cart.total_price ?? product.price;
    const cur = (env.currency || "USD").toUpperCase();
    const major = toMajor(amount, cur);
    if (major === null || major <= 0) return "";
    const per = Math.ceil((major / 4) * Math.pow(10, currencyExponent(cur))) / Math.pow(10, currencyExponent(cur));
    return safe('<div class="vendiac-payment-terms">Pay in 4 interest-free installments of ' + escapeHtml(formatSolidMoney(per, cur, false)) + "</div>");
  },
  payment_type_img_url: (val, _args, env) => {
    const slug = paymentSlug(str(val));
    if (!slug) return "";
    const routes = env.routes ?? {};
    const base = typeof routes.platform_assets_url === "string" && routes.platform_assets_url ? routes.platform_assets_url.replace(/\/+$/, "") : "/vendiac-assets";
    return base + "/payment_types/" + slug + ".svg";
  },
  payment_type_svg_tag: (val, args, _env, n) => {
    const type = str(val);
    const slug = paymentSlug(type);
    if (!slug) return "";
    const label = paymentLabel(type);
    const cls = n && n.class !== undefined ? str(n.class) : args[0] !== undefined ? str(args[0]) : "";
    const width = Math.max(40, label.length * 7 + 12);
    return safe('<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="pi-' + escapeAttrValue(slug) + '" viewBox="0 0 ' + width + ' 24" width="' + width + '" height="24"' + (cls ? ' class="' + escapeAttrValue(cls) + '"' : "") + '><title id="pi-' + escapeAttrValue(slug) + '">' + escapeHtml(label) + '</title><rect x="0.5" y="0.5" width="' + (width - 1) + '" height="23" rx="3" fill="#ffffff" stroke="#d9d9d9"/><text x="' + width / 2 + '" y="16" text-anchor="middle" font-family="sans-serif" font-size="10" fill="#1a1a1a">' + escapeHtml(label) + "</text></svg>");
  },

  // ---------------- Liquid: customer and address ----------------
  customer_login_link: (val, _args, env) => safe(linkHtml(loginUrl(env), str(val))),
  customer_logout_link: (val, _args, env) => safe(linkHtml(routeOf(env, "account_logout_url", "/account/logout"), str(val))),
  customer_register_link: (val, _args, env) => safe(linkHtml(routeOf(env, "account_register_url", "/account/register"), str(val))),
  login_button: (_val, _args, env, n) => {
    const action = n && typeof n.action === "string" ? n.action : "";
    return safe('<a class="vendiac-login-button" href="' + escapeAttrValue(loginUrl(env)) + '"' + (action ? ' data-action="' + escapeAttrValue(action) + '"' : "") + ">Sign in</a>");
  },
  avatar: (val, args, _env, n) => {
    if (!isRecord(val)) return "";
    const size = Math.max(16, Math.min(512, Math.trunc(toNum(n?.size ?? args[0] ?? 64)) || 64));
    const name = customerName(val);
    const img = typeof val.avatar === "string" ? val.avatar : isRecord(val.avatar) ? str(val.avatar.src ?? val.avatar.url ?? "") : typeof val.avatar_url === "string" ? val.avatar_url : "";
    const src = safeUrlValue(img);
    if (src) return safe('<img class="customer-avatar" src="' + escapeAttrValue(src) + '" alt="' + escapeAttrValue(name) + '" width="' + size + '" height="' + size + '" loading="lazy">');
    const initials = initialsOf(name) || "?";
    const hue = fnv1a(name || "customer") % 360;
    return safe('<span class="customer-avatar customer-avatar--initials" role="img" aria-label="' + escapeAttrValue(name) + '" style="display:inline-flex;align-items:center;justify-content:center;width:' + size + "px;height:" + size + "px;border-radius:50%;background:hsl(" + hue + ',45%,88%);color:hsl(' + hue + ',40%,28%)">' + escapeHtml(initials) + "</span>");
  },
  format_address: (val) => {
    const html = formatAddressHtml(val);
    return html ? safe(html) : "";
  },
  currency_selector: (val, _args, env, n) => {
    const form = isRecord(val) ? val : {};
    const current = (typeof form.currency === "string" ? form.currency : env.currency || "USD").toUpperCase();
    const cls = n && n.class !== undefined ? ' class="' + escapeAttrValue(str(n.class)) + '"' : "";
    const id = n && n.id !== undefined ? ' id="' + escapeAttrValue(str(n.id)) + '"' : "";
    const opts = currencyList(env).map((c) => '<option value="' + escapeAttrValue(c.code) + '"' + (c.code === current ? " selected" : "") + ">" + escapeHtml(c.code === c.name ? c.code : c.name + " (" + c.code + ")") + "</option>").join("");
    return safe("<select name=\"currency\"" + id + cls + ' aria-label="Currency"' + attrsFromNamed(n, new Set(["class", "id", "name"])) + ">" + opts + "</select>");
  },

  // ---------------- Liquid: cart ----------------
  item_count_for_variant: (val, args, env) => {
    const id = str(args[0]);
    let count = 0;
    for (const item of cartItems(val, env)) {
      const vid = str(item.variant_id ?? rec(item.variant).id ?? "");
      if (vid === id) count += Math.trunc(toNum(item.quantity));
    }
    return count;
  },
  line_items_for: (val, args, env) => {
    const target = args[0];
    const items = cartItems(val, env);
    if (target === null || target === undefined) return [];
    if (isRecord(target) && Array.isArray(target.variants)) {
      const pid = str(target.id ?? "");
      const vids = new Set(target.variants.filter(isRecord).map((v) => str(v.id ?? "")));
      return items.filter((it) => str(it.product_id ?? rec(it.product).id ?? "") === pid || vids.has(str(it.variant_id ?? rec(it.variant).id ?? "")));
    }
    if (isRecord(target)) {
      const vid = str(target.id ?? "");
      return items.filter((it) => str(it.variant_id ?? rec(it.variant).id ?? "") === vid);
    }
    const id = str(target);
    return items.filter((it) => str(it.variant_id ?? rec(it.variant).id ?? "") === id || str(it.product_id ?? rec(it.product).id ?? "") === id);
  },

  // ---------------- Liquid: structured data / disclosures / events ----------------
  structured_data: (val, _args, env) => {
    if (!isRecord(val)) return "";
    let node: Record<string, unknown> | null = null;
    if (Array.isArray(val.variants) || "price" in val || ("handle" in val && "title" in val && !("published_at" in val) && !("author" in val))) node = productStructuredData(val, env);
    else if ("published_at" in val || "author" in val || "blog" in val) node = articleStructuredData(val, env);
    else if ("title" in val) node = productStructuredData(val, env);
    return node ? safe(jsonForHtml(node)) : "";
  },
  applicable_disclosures: (val, _args, env) => {
    const list = Array.isArray(val) ? val : toArray(val);
    const scope = scopeOf(env);
    const loc = rec(scope.localization);
    const country = str(rec(loc.country).iso_code ?? loc.country ?? "").toUpperCase();
    const province = str(rec(loc.country).province_code ?? loc.province_code ?? "").toUpperCase();
    return list.filter((d) => {
      if (!isRecord(d)) return true;
      const dc = str(d.country ?? d.country_code ?? "").toUpperCase();
      const dp = str(d.province ?? d.subdivision ?? d.province_code ?? "").toUpperCase();
      if (!country) return true; // never hide when the buyer's jurisdiction is unknown
      if (dc && dc !== country) return false;
      if (dp && province && dp !== province) return false;
      return true;
    });
  },
  standard_event_data: (val, args, env, n) => {
    const event = str(args[0] ?? "view");
    if (event !== "view" || !isRecord(val)) return "{}";
    const cur = (env.currency || "USD").toUpperCase();
    const context = n && n.context !== undefined ? str(n.context) : args[1] !== undefined ? str(args[1]) : null;
    const o = val;
    let data: Record<string, unknown>;
    if (Array.isArray(o.items) && ("total_price" in o || "item_count" in o)) {
      data = { event: "cart_viewed", currency: cur, total: toMajor(o.total_price, cur), item_count: toNum(o.item_count), items: (o.items as unknown[]).filter(isRecord).map((it) => ({ variant_id: str(it.variant_id ?? rec(it.variant).id ?? ""), product_id: str(it.product_id ?? rec(it.product).id ?? ""), quantity: toNum(it.quantity), price: toMajor(it.final_price ?? it.price, cur) })) };
    } else if (Array.isArray(o.products) && "handle" in o) {
      data = { event: "collection_viewed", context, collection: { id: str(o.id ?? ""), handle: str(o.handle ?? ""), title: str(o.title ?? "") } };
    } else {
      const v = isRecord(o.selected_or_first_available_variant) ? o.selected_or_first_available_variant : Array.isArray(o.variants) && isRecord(o.variants[0]) ? o.variants[0] : o;
      data = { event: "product_viewed", context, currency: cur, product: { id: str(o.id ?? ""), title: str(o.title ?? ""), vendor: str(o.vendor ?? ""), variant_id: str(v.id ?? ""), price: toMajor(v.price ?? o.price, cur) } };
    }
    return safe(jsonForHtml(data));
  },

  // ---------------- Liquid: unit price ----------------
  unit_price_with_measurement: (val, args, env) => {
    const cur = (env.currency || "USD").toUpperCase();
    const price = formatSolidMoney(val, cur, false);
    const m = args[0];
    if (!isRecord(m)) return price;
    const refValue = toNum(m.reference_value ?? 1);
    const refUnit = str(m.reference_unit ?? "");
    const qty = toNum(m.quantity_value ?? 0);
    const qtyUnit = str(m.quantity_unit ?? refUnit);
    const ref = (refValue === 1 || refValue === 0 ? "" : String(refValue)) + refUnit;
    if (!ref) return price;
    if (qty && (qtyUnit !== refUnit || qty !== refValue)) {
      return price + "/" + ref + " (" + String(qty) + " " + qtyUnit + ")";
    }
    return price + "/" + ref;
  },

  // ---------------- Vendiac-native ----------------
  format_phone: (val, args) => {
    const raw = str(val).trim();
    if (!raw) return "";
    const plus = raw.startsWith("+");
    const d = raw.replace(/\D/g, "");
    const region = str(args[0] ?? "").toUpperCase();
    if (/^0\d{9}$/.test(d) && d.startsWith("02") === false && /^0[689]/.test(d)) return d.slice(0, 3) + "-" + d.slice(3, 6) + "-" + d.slice(6);
    if (/^0\d{8}$/.test(d)) return d.startsWith("02") ? d.slice(0, 2) + "-" + d.slice(2, 5) + "-" + d.slice(5) : d.slice(0, 3) + "-" + d.slice(3, 6) + "-" + d.slice(6);
    if (/^66\d{9}$/.test(d)) return "+66 " + d.slice(2, 4) + " " + d.slice(4, 7) + " " + d.slice(7);
    if (/^66\d{8}$/.test(d)) return "+66 " + d.slice(2, 3) + " " + d.slice(3, 6) + " " + d.slice(6);
    if (/^1\d{10}$/.test(d) && (plus || region === "US")) return "+1 (" + d.slice(1, 4) + ") " + d.slice(4, 7) + "-" + d.slice(7);
    if (/^\d{10}$/.test(d) && region === "US") return "(" + d.slice(0, 3) + ") " + d.slice(3, 6) + "-" + d.slice(6);
    if (plus) return "+" + d;
    return d;
  },
  mask_text: (val, args) => {
    const s = str(val);
    const visible = args[0] === undefined ? 4 : Math.max(0, Math.trunc(toNum(args[0])));
    const maskChar = args[1] === undefined ? "*" : str(args[1]).charAt(0) || "*";
    const chars = Array.from(s);
    if (visible >= chars.length) return s;
    return maskChar.repeat(chars.length - visible) + chars.slice(chars.length - visible).join("");
  },
  file_size: (val, args) => {
    const bytes = toNum(val);
    if (!Number.isFinite(bytes) || bytes < 0) return "";
    const decimals = args[0] === undefined ? 1 : Math.max(0, Math.min(6, Math.trunc(toNum(args[0]))));
    const units = ["B", "KB", "MB", "GB", "TB", "PB"];
    let i = 0, v = bytes;
    while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
    const out = i === 0 ? String(Math.round(v)) : String(Math.round(v * Math.pow(10, decimals)) / Math.pow(10, decimals));
    return out + " " + units[i];
  },
  hash_color: (val, args) => {
    const h = fnv1a(str(val));
    const hue = h % 360;
    const sat = 55 + ((h >>> 9) % 20);
    const light = args[0] !== undefined ? Math.max(0, Math.min(100, toNum(args[0]))) : 82 + ((h >>> 18) % 8);
    return "hsl(" + hue + ", " + sat + "%, " + light + "%)";
  },
};
void intlCurrency;
void SolidSafeHtml;
