/**
 * Store, brand, policy, location, localization, market, country, currency,
 * shop_locale, and page/request/layout global object builders.
 */
import { asArr, asBool, asNum, asObj, asStr, buildCountryOptionTagsHtml, copyPlainSafe, escHtml, toSafeHtml } from "./helpers.js";
import { buildAddress } from "./customer-orders.js";

export function buildCurrency(raw: unknown): Record<string, unknown> {
  if (typeof raw === "string") {
    const code = raw.trim().toUpperCase() || "USD";
    const symbols: Record<string, string> = { USD: "$", THB: "฿", EUR: "€", GBP: "£", JPY: "¥", SGD: "S$" };
    return { iso_code: code, name: code, symbol: symbols[code] ?? code };
  }
  const o = asObj(raw) ?? {};
  const code = asStr(o.iso_code, "USD").toUpperCase();
  const symbols: Record<string, string> = { USD: "$", THB: "฿", EUR: "€", GBP: "£", JPY: "¥", SGD: "S$" };
  return {
    ...copyPlainSafe(o),
    iso_code: code,
    name: asStr(o.name, code),
    symbol: asStr(o.symbol, symbols[code] ?? code),
  };
}

export function buildShopLocale(raw: unknown): Record<string, unknown> {
  if (typeof raw === "string") {
    return {
      iso_code: raw,
      name: raw,
      endonym_name: raw,
      primary: raw === "en",
      root_url: raw === "en" ? "/" : `/${raw}`,
    };
  }
  const o = asObj(raw) ?? {};
  const code = asStr(o.iso_code, "en");
  return {
    ...copyPlainSafe(o),
    iso_code: code,
    name: asStr(o.name, code),
    endonym_name: asStr(o.endonym_name, asStr(o.name, code)),
    primary: asBool(o.primary, code === "en"),
    root_url: asStr(o.root_url, code === "en" ? "/" : `/${code}`),
  };
}

export function buildCountry(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const iso = asStr(o.iso_code, "US").toUpperCase();
  return {
    ...copyPlainSafe(o),
    iso_code: iso,
    name: asStr(o.name, iso),
    currency: buildCurrency(o.currency ?? (iso === "TH" ? "THB" : "USD")),
    continent: asStr(o.continent),
    market: o.market ?? null,
    popular_order: asNum(o.popular_order, 0),
    unit_system: asStr(o.unit_system, iso === "US" ? "imperial" : "metric"),
    available_languages: asArr(o.available_languages).map(buildShopLocale),
  };
}

export function buildMarket(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    id: asStr(o.id),
    handle: asStr(o.handle),
    name: asStr(o.name),
    primary: asBool(o.primary, false),
    currency: buildCurrency(o.currency ?? "USD"),
    countries: asArr(o.countries).map(buildCountry),
    metafields: asObj(o.metafields) ?? {},
  };
}

export function buildBrandColor(raw: unknown): Record<string, unknown> {
  if (typeof raw === "string") {
    return { hex: raw, rgb: raw, rgba: raw, red: 0, green: 0, blue: 0, alpha: 1 };
  }
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    hex: asStr(o.hex, "#111111"),
    rgb: asStr(o.rgb),
    rgba: asStr(o.rgba),
    red: asNum(o.red, 0),
    green: asNum(o.green, 0),
    blue: asNum(o.blue, 0),
    alpha: asNum(o.alpha, 1),
  };
}

export function buildBrandColors(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    primary: asArr(o.primary).map((pair) => {
      const p = asObj(pair) ?? {};
      return { background: buildBrandColor(p.background), foreground: buildBrandColor(p.foreground) };
    }),
    secondary: asArr(o.secondary).map((pair) => {
      const p = asObj(pair) ?? {};
      return { background: buildBrandColor(p.background), foreground: buildBrandColor(p.foreground) };
    }),
  };
}

export function buildBrand(raw: unknown, shopName = ""): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    slogan: asStr(o.slogan),
    short_description: asStr(o.short_description),
    logo: o.logo ?? null,
    square_logo: o.square_logo ?? o.logo ?? null,
    cover_image: o.cover_image ?? null,
    colors: buildBrandColors(o.colors),
    metafields: asObj(o.metafields) ?? {},
    name: asStr(o.name, shopName),
  };
}

export function buildPolicy(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    id: asStr(o.id),
    title: asStr(o.title),
    body: asStr(o.body),
    url: asStr(o.url),
  };
}

export function buildLocation(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    id: asStr(o.id),
    name: asStr(o.name),
    latitude: o.latitude !== undefined ? asNum(o.latitude) : null,
    longitude: o.longitude !== undefined ? asNum(o.longitude) : null,
    address: o.address ? buildAddress(o.address) : null,
    metafields: asObj(o.metafields) ?? {},
  };
}

export function buildShop(raw: Record<string, unknown>, metafields: Record<string, unknown>, metaobjects: Record<string, unknown>): Record<string, unknown> {
  const currency = asStr(raw.currency, "USD").toUpperCase();
  const url = asStr(raw.url, raw.domain ? `https://${asStr(raw.domain)}` : "");
  const name = asStr(raw.name);
  const enabledCurrencies = asArr(raw.enabled_currencies).length
    ? asArr(raw.enabled_currencies).map(buildCurrency)
    : [buildCurrency(currency)];
  const publishedLocales = asArr(raw.published_locales).length
    ? asArr(raw.published_locales).map(buildShopLocale)
    : [buildShopLocale(asStr(raw.locale, "en"))];
  const policies = asArr(raw.policies).map(buildPolicy);
  return {
    ...copyPlainSafe(raw),
    id: raw.id ?? "",
    name,
    domain: asStr(raw.domain, url.replace(/^https?:\/\//, "").replace(/\/.*$/, "")),
    permanent_domain: asStr(raw.permanent_domain, asStr(raw.domain)),
    url,
    secure_url: asStr(raw.secure_url, url),
    email: asStr(raw.email),
    phone: asStr(raw.phone),
    description: asStr(raw.description),
    currency,
    money_format: asStr(raw.money_format, currency === "THB" ? "฿{{amount}}" : "${{amount}}"),
    money_with_currency_format: asStr(raw.money_with_currency_format, `${currency === "THB" ? "฿" : "$"}{{amount}} ${currency}`),
    enabled_currencies: enabledCurrencies,
    published_locales: publishedLocales,
    enabled_payment_types: asArr(raw.enabled_payment_types),
    accepts_gift_cards: asBool(raw.accepts_gift_cards, true),
    customer_accounts_enabled: asBool(raw.customer_accounts_enabled, true),
    customer_accounts_optional: asBool(raw.customer_accounts_optional, true),
    taxes_included: asBool(raw.taxes_included, false),
    address: raw.address ? buildAddress(raw.address) : null,
    brand: buildBrand(raw.brand, name),
    policies,
    privacy_policy: raw.privacy_policy ? buildPolicy(raw.privacy_policy) : null,
    refund_policy: raw.refund_policy ? buildPolicy(raw.refund_policy) : null,
    shipping_policy: raw.shipping_policy ? buildPolicy(raw.shipping_policy) : null,
    terms_of_service: raw.terms_of_service ? buildPolicy(raw.terms_of_service) : null,
    subscription_policy: raw.subscription_policy ? buildPolicy(raw.subscription_policy) : null,
    metafields,
    metaobjects,
  };
}

export function buildLocalization(raw: unknown, locale: string, shopCountry: string, defaultCurrency: string): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const language = buildShopLocale(o.language ?? locale);
  const country = buildCountry(o.country ?? { iso_code: shopCountry || "US", currency: defaultCurrency });
  const availableLanguages = asArr(o.available_languages).length
    ? asArr(o.available_languages).map(buildShopLocale)
    : [language];
  const availableCountries = asArr(o.available_countries).length
    ? asArr(o.available_countries).map(buildCountry)
    : [country];
  const market = o.market ? buildMarket(o.market) : null;
  return {
    ...copyPlainSafe(o),
    language,
    country,
    available_languages: availableLanguages,
    available_countries: availableCountries,
    market,
  };
}

export function buildContentForHeader(raw: unknown, shopName: string, canonicalUrl: string) {
  if (typeof raw === "string" && raw.trim()) return toSafeHtml(raw);
  const parts = [
    '<meta name="generator" content="Vendiac Solid 1.0">',
    canonicalUrl ? `<link rel="canonical" href="${escHtml(canonicalUrl)}">` : "",
    shopName ? `<meta property="og:site_name" content="${escHtml(shopName)}">` : "",
  ].filter(Boolean);
  return toSafeHtml(parts.join("\n"));
}

export function buildContentForLayout(raw: unknown) {
  return toSafeHtml(asStr(raw));
}

export function buildContentForIndex(raw: unknown) {
  return toSafeHtml(asStr(raw));
}

export function buildPoweredByLink(raw: unknown) {
  if (typeof raw === "string" && raw.trim()) return toSafeHtml(raw);
  return toSafeHtml('<a target="_blank" rel="nofollow noopener" href="https://vendiac.com">Powered by Vendiac</a>');
}

export function buildCountryOptionTags(countriesRaw: unknown) {
  const arr = asArr(countriesRaw).map((c) => {
    const o = asObj(c) ?? {};
    return { name: asStr(o.name), iso_code: asStr(o.iso_code), provinces: asArr<string>(o.provinces) };
  }).filter((c) => c.name);
  return buildCountryOptionTagsHtml(arr);
}
