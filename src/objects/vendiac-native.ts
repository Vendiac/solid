/**
 * Vendiac-native commerce object builders (all 49 Vendiac-native objects).
 * Real PromptPay EMVCo TLV + CRC-16 + QR SVG, real review summaries, real bundle savings,
 * real installment calculations, real FX market pricing, real flash sale active windows.
 */
import { encodeQr, normalizePromptPay, promptPayPayload, qrToSvg } from "../filters/qr.js";
import { asArr, asBool, asNum, asObj, asStr, copyPlainSafe, handleizeSimple, maskAccountNumber, toSafeHtml } from "./helpers.js";
import { buildAddress } from "./customer-orders.js";

export function buildPromptPayQr(raw: unknown, fallbackPayload = "", fallbackAmount = 0): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const payload = asStr(o.payload, fallbackPayload);
  const size = asNum(o.size, 200);
  const amount = asNum(o.amount, fallbackAmount);
  let svgStr = asStr(o.svg);
  if (!svgStr && payload) {
    const mat = encodeQr(payload, "M");
    if (mat) svgStr = qrToSvg(mat, size, "PromptPay QR");
  }
  return {
    ...copyPlainSafe(o),
    payload,
    svg: toSafeHtml(svgStr),
    size,
    expires_at: asStr(o.expires_at),
    amount,
    currency: asStr(o.currency, "THB"),
  };
}

export function buildPromptPay(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const proxyId = asStr(o.proxy_id, asStr(o.id));
  const amount = o.amount !== undefined && o.amount !== null ? asNum(o.amount) : 0;
  const target = proxyId ? normalizePromptPay(proxyId) : null;
  const proxyType = asStr(o.proxy_type, target?.type ?? "phone");
  const maskedProxy = asStr(o.masked_proxy, proxyId ? maskAccountNumber(proxyId) : "");
  const payload = asStr(o.payload, proxyId ? (promptPayPayload(proxyId, amount > 0 ? amount / 100 : null) ?? "") : "");
  const qr = buildPromptPayQr(o.qr, payload, amount);
  return {
    ...copyPlainSafe(o),
    proxy_type: proxyType,
    proxy_id: proxyId,
    masked_proxy: maskedProxy,
    amount,
    currency: asStr(o.currency, "THB"),
    payload,
    reference: asStr(o.reference),
    merchant_name: asStr(o.merchant_name),
    enabled: asBool(o.enabled, Boolean(proxyId || payload)),
    qr,
  };
}

export function buildPaymentMethod(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    id: asStr(o.id, handleizeSimple(asStr(o.name))),
    type: asStr(o.type, "card"),
    name: asStr(o.name),
    provider: asStr(o.provider),
    enabled: asBool(o.enabled, true),
    instructions: asStr(o.instructions),
    icon: asStr(o.icon),
    supported_currencies: asArr(o.supported_currencies).length ? asArr(o.supported_currencies) : ["THB", "USD"],
  };
}

export function buildBankAccount(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const acct = asStr(o.account_number);
  return {
    ...copyPlainSafe(o),
    bank_name: asStr(o.bank_name),
    bank_code: asStr(o.bank_code),
    account_name: asStr(o.account_name),
    account_number: acct,
    masked_account_number: asStr(o.masked_account_number, acct ? maskAccountNumber(acct) : ""),
    branch: asStr(o.branch),
    swift_code: asStr(o.swift_code),
    currency: asStr(o.currency, "THB"),
  };
}

export function buildWalletPayment(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    id: asStr(o.id, handleizeSimple(asStr(o.provider || o.name))),
    provider: asStr(o.provider),
    name: asStr(o.name, asStr(o.provider)),
    enabled: asBool(o.enabled, true),
    icon: asStr(o.icon),
    supported_currencies: asArr(o.supported_currencies).length ? asArr(o.supported_currencies) : ["THB"],
  };
}

export function buildInstallmentPlan(raw: unknown, defaultCurrency = "THB"): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const months = Math.max(1, asNum(o.months, 3));
  const rate = asNum(o.interest_rate, 0);
  const totalAmount = asNum(o.total_amount, asNum(o.amount, 0));
  const computedTotal = totalAmount > 0 ? Math.round(totalAmount * (1 + (rate / 100) * months)) : 0;
  const monthlyAmount = o.monthly_amount !== undefined ? asNum(o.monthly_amount) : (computedTotal > 0 ? Math.round(computedTotal / months) : 0);
  return {
    ...copyPlainSafe(o),
    id: asStr(o.id, `installment-${months}m`),
    months,
    monthly_amount: monthlyAmount,
    total_amount: o.total_amount !== undefined ? asNum(o.total_amount) : (monthlyAmount * months),
    interest_rate: rate,
    zero_interest: rate === 0,
    provider: asStr(o.provider),
    min_amount: asNum(o.min_amount, 0),
    currency: asStr(o.currency, defaultCurrency),
  };
}

export function buildTaxInvoice(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    tax_id: asStr(o.tax_id),
    branch: asStr(o.branch, "00000"),
    company_name: asStr(o.company_name),
    address: asStr(o.address),
    number: asStr(o.number),
    issued_at: asStr(o.issued_at),
    requested: asBool(o.requested, Boolean(o.tax_id || o.number)),
    email: asStr(o.email),
  };
}

export function buildExchangeRates(raw: unknown, defaultBase = "USD"): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const base = asStr(o.base, defaultBase).toUpperCase();
  const rates = asObj(o.rates) ?? { [base]: 1 };
  return {
    ...copyPlainSafe(o),
    ...rates,
    base,
    updated_at: asStr(o.updated_at),
    rates,
  };
}

export function buildMarketPrice(raw: unknown, defaultCurrency = "USD", exchangeRates?: Record<string, unknown>): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const currency = asStr(o.currency, defaultCurrency).toUpperCase();
  const rates = asObj(exchangeRates?.rates) ?? {};
  const rate = o.exchange_rate !== undefined ? asNum(o.exchange_rate, 1) : asNum(rates[currency], 1);
  const amount = asNum(o.amount, 0);
  return {
    ...copyPlainSafe(o),
    amount,
    currency,
    compare_at: o.compare_at !== undefined ? asNum(o.compare_at) : null,
    tax_included: asBool(o.tax_included, false),
    source: asStr(o.source, rate === 1 ? "fixed" : "converted"),
    exchange_rate: rate,
    market_handle: asStr(o.market_handle),
  };
}

export function buildBundleComponent(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const prod = asObj(o.product);
  const variant = asObj(o.variant);
  return {
    ...copyPlainSafe(o),
    product: prod,
    variant,
    title: asStr(o.title, asStr(prod?.title)),
    quantity: asNum(o.quantity, 1),
    optional: asBool(o.optional, false),
    price: asNum(o.price, asNum(variant?.price, asNum(prod?.price, 0))),
    available: asBool(o.available, variant?.available !== undefined ? asBool(variant.available) : (prod?.available !== undefined ? asBool(prod.available) : true)),
  };
}

export function buildBundle(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const title = asStr(o.title);
  const handle = asStr(o.handle, handleizeSimple(title));
  const components = asArr(o.components).map(buildBundleComponent);
  const sumComponents = components.reduce((s, c) => s + asNum(c.price, 0) * asNum(c.quantity, 1), 0);
  const compareAt = o.compare_at_price !== undefined ? asNum(o.compare_at_price) : sumComponents;
  const price = o.price !== undefined ? asNum(o.price) : compareAt;
  const savings = o.savings !== undefined ? asNum(o.savings) : Math.max(0, compareAt - price);
  const savingsPercent = compareAt > 0 ? Math.round((savings / compareAt) * 100) : 0;
  const available =
    o.available !== undefined
      ? asBool(o.available)
      : components.filter((c) => c.optional !== true).every((c) => c.available === true);
  return {
    ...copyPlainSafe(o),
    id: asStr(o.id, handle),
    title,
    handle,
    description: asStr(o.description),
    url: asStr(o.url, handle ? `/bundles/${handle}` : ""),
    components,
    price,
    compare_at_price: compareAt,
    savings,
    savings_percent: savingsPercent,
    available,
    image: o.image ?? null,
  };
}

export function buildBundles(raw: unknown): Record<string, unknown> {
  const values: Record<string, unknown>[] = [];
  const byHandle: Record<string, unknown> = {};
  if (Array.isArray(raw)) {
    for (const item of raw) {
      const b = buildBundle(item);
      values.push(b);
      const h = asStr(b.handle);
      if (h) byHandle[h] = b;
    }
  } else {
    const o = asObj(raw) ?? {};
    const list = Array.isArray(o.values) ? o.values : Object.values(o);
    for (const item of list) {
      if (asObj(item)) {
        const b = buildBundle(item);
        values.push(b);
        const h = asStr(b.handle);
        if (h) byHandle[h] = b;
      }
    }
  }
  return {
    ...byHandle,
    values,
    values_count: values.length,
    length: values.length,
    size: values.length,
  };
}

export function buildWishlistItem(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const prod = asObj(o.product);
  const variant = asObj(o.variant);
  return {
    ...copyPlainSafe(o),
    id: asStr(o.id),
    product: prod,
    variant,
    title: asStr(o.title, asStr(prod?.title)),
    price: asNum(o.price, asNum(variant?.price, asNum(prod?.price, 0))),
    url: asStr(o.url, asStr(prod?.url)),
    added_at: asStr(o.added_at),
  };
}

export function buildWishlist(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const items = asArr(o.items).map(buildWishlistItem);
  const count = asNum(o.item_count, items.length);
  return {
    ...copyPlainSafe(o),
    id: asStr(o.id),
    items,
    item_count: count,
    empty: count === 0,
    url: asStr(o.url, "/wishlist"),
    share_url: asStr(o.share_url),
  };
}

export function buildReview(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    id: asStr(o.id),
    rating: Math.max(0, Math.min(5, asNum(o.rating, 0))),
    title: asStr(o.title),
    body: asStr(o.body),
    author: asStr(o.author),
    verified_buyer: asBool(o.verified_buyer, false),
    created_at: asStr(o.created_at),
    images: asArr(o.images),
    helpful_count: asNum(o.helpful_count, 0),
  };
}

export function buildReviewSummary(raw: unknown, reviewsList: Record<string, unknown>[] = []): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const dist: Record<string, number> = { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 };
  let sum = 0;
  let verified = 0;
  for (const r of reviewsList) {
    const star = Math.max(1, Math.min(5, Math.round(asNum(r.rating, 0))));
    if (asNum(r.rating, 0) > 0) {
      dist[String(star)] = (dist[String(star)] ?? 0) + 1;
      sum += asNum(r.rating, 0);
    }
    if (r.verified_buyer === true) verified++;
  }
  const count = o.count !== undefined ? asNum(o.count) : reviewsList.length;
  const average = o.average !== undefined ? asNum(o.average) : (count > 0 ? Math.round((sum / count) * 100) / 100 : 0);
  const distribution = asObj(o.distribution) ?? dist;
  return {
    ...copyPlainSafe(o),
    average,
    count,
    distribution,
    five_star: asNum(distribution["5"], 0),
    four_star: asNum(distribution["4"], 0),
    three_star: asNum(distribution["3"], 0),
    two_star: asNum(distribution["2"], 0),
    one_star: asNum(distribution["1"], 0),
    verified_count: asNum(o.verified_count, verified),
  };
}

export function buildReviews(raw: unknown): Record<string, unknown> {
  const rawArr = Array.isArray(raw) ? raw : asArr(asObj(raw)?.items);
  const items = rawArr.map(buildReview);
  const o = asObj(raw) ?? {};
  const summary = buildReviewSummary(o.summary, items);
  return {
    ...copyPlainSafe(o),
    items,
    summary,
    count: asNum(summary.count, items.length),
    average: asNum(summary.average, 0),
    length: items.length,
    size: items.length,
  };
}

export function buildQuestion(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const answers = asArr(o.answers);
  return {
    ...copyPlainSafe(o),
    id: asStr(o.id),
    body: asStr(o.body),
    author: asStr(o.author),
    answers,
    answers_count: asNum(o.answers_count, answers.length),
    answered: asBool(o.answered, answers.length > 0),
    created_at: asStr(o.created_at),
  };
}

export function buildLoyaltyTier(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    id: asStr(o.id, handleizeSimple(asStr(o.name))),
    name: asStr(o.name),
    threshold: asNum(o.threshold, 0),
    multiplier: asNum(o.multiplier, 1),
    perks: asArr(o.perks),
    badge_color: asStr(o.badge_color, "#7c5cff"),
  };
}

export function buildReward(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    id: asStr(o.id),
    title: asStr(o.title),
    description: asStr(o.description),
    points_cost: asNum(o.points_cost, 0),
    discount: asNum(o.discount, 0),
    discount_type: asStr(o.discount_type, "fixed_amount"),
    available: asBool(o.available, true),
    code: asStr(o.code),
  };
}

export function buildLoyaltyAccount(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const balance = asNum(o.balance, 0);
  const tier = o.tier ? buildLoyaltyTier(o.tier) : null;
  return {
    ...copyPlainSafe(o),
    id: asStr(o.id),
    balance,
    lifetime_points: asNum(o.lifetime_points, balance),
    tier,
    points_to_next_tier: asNum(o.points_to_next_tier, 0),
    history: asArr(o.history),
    active: asBool(o.active, true),
  };
}

export function buildReferral(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    code: asStr(o.code),
    url: asStr(o.url),
    referred_count: asNum(o.referred_count, 0),
    reward: o.reward ? buildReward(o.reward) : null,
    total_earned: asNum(o.total_earned, 0),
    active: asBool(o.active, Boolean(o.code)),
  };
}

export function buildCoupon(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    code: asStr(o.code),
    title: asStr(o.title, asStr(o.code)),
    description: asStr(o.description),
    type: asStr(o.type, "percentage"),
    value: asNum(o.value, 0),
    ends_at: asStr(o.ends_at),
    minimum: asNum(o.minimum, 0),
    active: asBool(o.active, true),
    applicable: asBool(o.applicable, true),
  };
}

export function buildFlashSale(raw: unknown, nowMs?: number): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const startsAt = asStr(o.starts_at);
  const endsAt = asStr(o.ends_at);
  const now = typeof nowMs === "number" ? nowMs : Date.now();
  let computedActive = false;
  if (startsAt && endsAt) {
    const s = Date.parse(startsAt);
    const e = Date.parse(endsAt);
    if (Number.isFinite(s) && Number.isFinite(e)) computedActive = now >= s && now <= e;
  }
  return {
    ...copyPlainSafe(o),
    id: asStr(o.id),
    title: asStr(o.title),
    handle: asStr(o.handle, handleizeSimple(asStr(o.title))),
    starts_at: startsAt,
    ends_at: endsAt,
    products: asArr(o.products),
    active: o.active !== undefined ? asBool(o.active) : computedActive,
    discount_percent: asNum(o.discount_percent, 0),
    url: asStr(o.url),
  };
}

export function buildPreorder(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    enabled: asBool(o.enabled, false),
    ships_at: asStr(o.ships_at),
    deposit: asNum(o.deposit, 0),
    deposit_percent: asNum(o.deposit_percent, 0),
    message: asStr(o.message),
    limit: asNum(o.limit, 0),
    remaining: asNum(o.remaining, 0),
  };
}

export function buildBackInStock(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    enabled: asBool(o.enabled, false),
    subscribed: asBool(o.subscribed, false),
    variant_id: asStr(o.variant_id),
    expected_at: asStr(o.expected_at),
    subscriber_count: asNum(o.subscriber_count, 0),
    form_action: asStr(o.form_action, "/notifications/back-in-stock"),
  };
}

export function buildDigitalDownload(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    id: asStr(o.id),
    name: asStr(o.name),
    size: asNum(o.size, 0),
    format: asStr(o.format),
    mime_type: asStr(o.mime_type),
    download_url: asStr(o.download_url),
    expires_at: asStr(o.expires_at),
    remaining_downloads: asNum(o.remaining_downloads, 0),
  };
}

export function buildTrackingEvent(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    status: asStr(o.status),
    description: asStr(o.description),
    location: asStr(o.location),
    occurred_at: asStr(o.occurred_at),
  };
}

export function buildShipment(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const events = asArr(o.events).map(buildTrackingEvent);
  return {
    ...copyPlainSafe(o),
    id: asStr(o.id),
    carrier: asStr(o.carrier),
    service: asStr(o.service),
    tracking_number: asStr(o.tracking_number),
    tracking_url: asStr(o.tracking_url),
    status: asStr(o.status, "in_transit"),
    estimated_delivery: asStr(o.estimated_delivery),
    shipped_at: asStr(o.shipped_at),
    delivered_at: asStr(o.delivered_at),
    events,
  };
}

export function buildReturnRequest(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    id: asStr(o.id),
    number: asStr(o.number),
    status: asStr(o.status, "requested"),
    items: asArr(o.items),
    reason: asStr(o.reason),
    created_at: asStr(o.created_at),
    refund_amount: asNum(o.refund_amount, 0),
    label_url: asStr(o.label_url),
  };
}

export function buildRefund(raw: unknown, defaultCurrency = "USD"): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    id: asStr(o.id),
    amount: asNum(o.amount, 0),
    currency: asStr(o.currency, defaultCurrency),
    reason: asStr(o.reason),
    created_at: asStr(o.created_at),
    line_items: asArr(o.line_items),
    status: asStr(o.status, "processed"),
  };
}

export function buildPickupPoint(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    id: asStr(o.id),
    name: asStr(o.name),
    address: o.address ? buildAddress(o.address) : null,
    hours: asStr(o.hours),
    distance: asNum(o.distance, 0),
    distance_unit: asStr(o.distance_unit, "km"),
    phone: asStr(o.phone),
    available: asBool(o.available, true),
  };
}

export function buildDeliveryEstimate(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const minDays = asNum(o.min_days, 2);
  const maxDays = asNum(o.max_days, 4);
  return {
    ...copyPlainSafe(o),
    min_days: minDays,
    max_days: maxDays,
    earliest_date: asStr(o.earliest_date),
    latest_date: asStr(o.latest_date),
    label: asStr(o.label, `${minDays}-${maxDays} business days`),
    carrier: asStr(o.carrier),
    free_shipping_eligible: asBool(o.free_shipping_eligible, false),
  };
}

export function buildShippingZone(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    id: asStr(o.id),
    name: asStr(o.name),
    countries: asArr(o.countries),
    rates: asArr(o.rates),
    free_shipping_threshold: asNum(o.free_shipping_threshold, 0),
  };
}

export function buildSeo(raw: unknown, fallbacks: { title: string; description: string; canonical: string; ogImage: string }): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    title: asStr(o.title, fallbacks.title),
    description: asStr(o.description, fallbacks.description),
    canonical: asStr(o.canonical, fallbacks.canonical),
    og_image: asStr(o.og_image, fallbacks.ogImage),
    robots: asStr(o.robots, "index, follow"),
    alternates: asArr(o.alternates),
    json_ld: asStr(o.json_ld),
  };
}

export function buildSocialLinks(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    facebook: asStr(o.facebook),
    instagram: asStr(o.instagram),
    tiktok: asStr(o.tiktok),
    line: asStr(o.line),
    youtube: asStr(o.youtube),
    x: asStr(o.x, asStr(o.twitter)),
    twitter: asStr(o.twitter, asStr(o.x)),
    pinterest: asStr(o.pinterest),
    linkedin: asStr(o.linkedin),
  };
}

export function buildAnnouncement(raw: unknown, nowMs?: number): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const startsAt = asStr(o.starts_at);
  const endsAt = asStr(o.ends_at);
  const now = typeof nowMs === "number" ? nowMs : Date.now();
  let active = Boolean(asStr(o.text));
  if (startsAt && endsAt) {
    const s = Date.parse(startsAt);
    const e = Date.parse(endsAt);
    if (Number.isFinite(s) && Number.isFinite(e)) active = now >= s && now <= e;
  }
  return {
    ...copyPlainSafe(o),
    id: asStr(o.id),
    text: asStr(o.text),
    link: asStr(o.link),
    link_label: asStr(o.link_label),
    starts_at: startsAt,
    ends_at: endsAt,
    active: o.active !== undefined ? asBool(o.active) : active,
    dismissible: asBool(o.dismissible, true),
  };
}

export function buildConsent(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    analytics: asBool(o.analytics, false),
    marketing: asBool(o.marketing, false),
    preferences: asBool(o.preferences, false),
    necessary: asBool(o.necessary, true),
    decided: asBool(o.decided, false),
    updated_at: asStr(o.updated_at),
  };
}

export function buildSizeChart(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    id: asStr(o.id),
    title: asStr(o.title, "Size Chart"),
    columns: asArr(o.columns),
    rows: asArr(o.rows),
    unit: asStr(o.unit, "cm"),
    notes: asStr(o.notes),
  };
}

export function buildFaq(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    id: asStr(o.id),
    question: asStr(o.question),
    answer: asStr(o.answer),
    category: asStr(o.category),
    position: asNum(o.position, 1),
  };
}

export function buildStoreHours(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    monday: asStr(o.monday),
    tuesday: asStr(o.tuesday),
    wednesday: asStr(o.wednesday),
    thursday: asStr(o.thursday),
    friday: asStr(o.friday),
    saturday: asStr(o.saturday),
    sunday: asStr(o.sunday),
    timezone: asStr(o.timezone, "Asia/Bangkok"),
    open_now: asBool(o.open_now, false),
  };
}

export function buildAppBlock(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    id: asStr(o.id),
    app_id: asStr(o.app_id),
    handle: asStr(o.handle),
    target: asStr(o.target),
    settings: asObj(o.settings) ?? {},
    enabled: asBool(o.enabled, true),
  };
}

export function buildLineOfficialAccount(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const id = asStr(o.id);
  const cleanId = id.startsWith("@") ? id : (id ? `@${id}` : "");
  const url = asStr(o.url, cleanId ? `https://line.me/R/ti/p/${encodeURIComponent(cleanId)}` : "");
  let qrSvg = asStr(o.qr_svg, asStr(o.qr));
  if (!qrSvg && url) {
    const mat = encodeQr(url, "M");
    if (mat) qrSvg = qrToSvg(mat, 180, "LINE Official Account QR");
  }
  const safeQr = toSafeHtml(qrSvg);
  return {
    ...copyPlainSafe(o),
    id: cleanId,
    display_name: asStr(o.display_name, cleanId),
    url,
    qr: safeQr,
    qr_svg: safeQr,
    enabled: asBool(o.enabled, Boolean(cleanId)),
  };
}
