/**
 * Cart, checkout, order, fulfillment, discount, transaction, and payment object builders.
 */
import { asArr, asBool, asNum, asObj, asStr, copyPlainSafe, toSafeHtml, withComputedDefaults } from "./helpers.js";
import { buildOptionWithValue, buildUnitPriceMeasurement } from "./catalog.js";

export function buildMoney(raw: unknown, defaultCurrency = "USD"): Record<string, unknown> {
  if (typeof raw === "number") {
    return {
      amount: raw,
      currency: defaultCurrency,
      subunit: raw,
      formatted: `${(raw / 100).toFixed(2)} ${defaultCurrency}`,
    };
  }
  const o = asObj(raw) ?? {};
  const amount = asNum(o.amount, 0);
  const currency = asStr(o.currency, defaultCurrency).toUpperCase();
  return {
    ...copyPlainSafe(o),
    amount,
    currency,
    subunit: asNum(o.subunit, amount),
    formatted: asStr(o.formatted, `${(amount / 100).toFixed(2)} ${currency}`),
  };
}

export function buildDiscount(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const amount = asNum(o.amount, 0);
  return {
    ...copyPlainSafe(o),
    id: asStr(o.id),
    code: asStr(o.code, asStr(o.title)),
    title: asStr(o.title, asStr(o.code)),
    type: asStr(o.type, "FixedAmountDiscount"),
    amount,
    savings: asNum(o.savings, -Math.abs(amount)),
    total_amount: asNum(o.total_amount, amount),
    total_savings: asNum(o.total_savings, -Math.abs(amount)),
  };
}

export function buildDiscountApplication(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    title: asStr(o.title),
    type: asStr(o.type, "discount_code"),
    value: asNum(o.value, 0),
    value_type: asStr(o.value_type, "fixed_amount"),
    target_selection: asStr(o.target_selection, "all"),
    target_type: asStr(o.target_type, "line_item"),
    total_allocated_amount: asNum(o.total_allocated_amount, 0),
  };
}

export function buildDiscountAllocation(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    amount: asNum(o.amount, 0),
    discount_application: buildDiscountApplication(o.discount_application),
  };
}

export function buildInstructions(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    can_remove: asBool(o.can_remove, true),
    can_update_quantity: asBool(o.can_update_quantity, true),
  };
}

export function buildParentRelationship(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    parent: o.parent ?? null,
    child: o.child ?? null,
    type: asStr(o.type, "bundle"),
  };
}

export function buildLineItem(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const quantity = asNum(o.quantity, 1);
  const originalPrice = asNum(o.original_price, asNum(o.price, 0));
  const finalPrice = asNum(o.final_price, asNum(o.discounted_price, originalPrice));
  const originalLinePrice = asNum(o.original_line_price, originalPrice * quantity);
  const finalLinePrice = asNum(o.final_line_price, finalPrice * quantity);
  const lineDiscount = asNum(o.line_level_total_discount, Math.max(0, originalLinePrice - finalLinePrice));
  const allocs = asArr(o.line_level_discount_allocations).map(buildDiscountAllocation);
  return withComputedDefaults(o, {
    id: o.id ?? "",
    key: asStr(o.key, asStr(o.id)),
    title: asStr(o.title),
    product_id: o.product_id ?? null,
    variant_id: o.variant_id ?? null,
    sku: asStr(o.sku),
    vendor: asStr(o.vendor),
    quantity,
    price: finalPrice,
    original_price: originalPrice,
    final_price: finalPrice,
    discounted_price: finalPrice,
    original_line_price: originalLinePrice,
    final_line_price: finalLinePrice,
    line_level_total_discount: lineDiscount,
    line_level_discount_allocations: allocs,
    discount_allocations: allocs,
    grams: asNum(o.grams, 0),
    requires_shipping: asBool(o.requires_shipping, true),
    taxable: asBool(o.taxable, true),
    gift_card: asBool(o.gift_card, false),
    url: asStr(o.url),
    image: o.image ?? null,
    product: o.product ?? null,
    variant: o.variant ?? null,
    variant_title: asStr(o.variant_title),
    properties: asObj(o.properties) ?? {},
    options_with_values: asArr(o.options_with_values).map(buildOptionWithValue),
    unit_price: o.unit_price !== undefined ? asNum(o.unit_price) : null,
    unit_price_measurement: o.unit_price_measurement ? buildUnitPriceMeasurement(o.unit_price_measurement) : null,
    fulfillment: o.fulfillment ?? null,
    fulfillment_service: asStr(o.fulfillment_service, "manual"),
    successfully_fulfilled_quantity: asNum(o.successfully_fulfilled_quantity, 0),
    selling_plan_allocation: o.selling_plan_allocation ?? null,
    instructions: buildInstructions(o.instructions),
    parent_relationship: o.parent_relationship ? buildParentRelationship(o.parent_relationship) : null,
  });
}

export function buildCart(raw: unknown, defaultCurrency = "USD"): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const items = asArr(o.items).map(buildLineItem);
  const itemCount = o.item_count !== undefined ? asNum(o.item_count) : items.reduce((s, i) => s + asNum(i.quantity, 0), 0);
  const originalTotal =
    o.original_total_price !== undefined
      ? asNum(o.original_total_price)
      : items.reduce((s, i) => s + asNum(i.original_line_price, 0), 0);
  const itemsSubtotal =
    o.items_subtotal_price !== undefined
      ? asNum(o.items_subtotal_price)
      : items.reduce((s, i) => s + asNum(i.final_line_price, 0), 0);
  const cartDiscounts = asArr(o.cart_level_discount_applications).map(buildDiscountApplication);
  const allDiscounts = asArr(o.discount_applications).length
    ? asArr(o.discount_applications).map(buildDiscountApplication)
    : cartDiscounts;
  const cartDiscountTotal = cartDiscounts.reduce((s, d) => s + asNum(d.total_allocated_amount, 0), 0);
  const totalDiscount =
    o.total_discount !== undefined
      ? asNum(o.total_discount)
      : Math.max(0, originalTotal - itemsSubtotal) + cartDiscountTotal;
  const totalPrice =
    o.total_price !== undefined
      ? asNum(o.total_price)
      : Math.max(0, itemsSubtotal - cartDiscountTotal);
  const totalWeight =
    o.total_weight !== undefined
      ? asNum(o.total_weight)
      : items.reduce((s, i) => s + asNum(i.grams, 0) * asNum(i.quantity, 1), 0);
  const requiresShipping =
    o.requires_shipping !== undefined
      ? asBool(o.requires_shipping)
      : items.some((i) => i.requires_shipping === true);
  return {
    ...copyPlainSafe(o),
    items,
    item_count: itemCount,
    empty: itemCount === 0,
    original_total_price: originalTotal,
    items_subtotal_price: itemsSubtotal,
    total_discount: totalDiscount,
    total_price: totalPrice,
    total_weight: totalWeight,
    requires_shipping: requiresShipping,
    taxes_included: asBool(o.taxes_included, false),
    duties_included: asBool(o.duties_included, false),
    note: asStr(o.note),
    attributes: asObj(o.attributes) ?? {},
    currency: asObj(o.currency) ?? { iso_code: defaultCurrency, name: defaultCurrency, symbol: defaultCurrency === "THB" ? "฿" : "$" },
    cart_level_discount_applications: cartDiscounts,
    discount_applications: allDiscounts,
    checkout_charge_amount: asNum(o.checkout_charge_amount, totalPrice),
  };
}

export function buildShippingMethod(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const originalPrice = asNum(o.original_price, asNum(o.price, 0));
  const price = asNum(o.price, originalPrice);
  return {
    ...copyPlainSafe(o),
    id: asStr(o.id),
    handle: asStr(o.handle),
    title: asStr(o.title),
    price,
    original_price: originalPrice,
    price_with_discounts: asNum(o.price_with_discounts, price),
    discount_allocations: asArr(o.discount_allocations).map(buildDiscountAllocation),
    tax_lines: asArr(o.tax_lines).map(buildTaxLine),
  };
}

export function buildTaxLine(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const rate = asNum(o.rate, 0);
  return {
    ...copyPlainSafe(o),
    title: asStr(o.title, "VAT"),
    price: asNum(o.price, 0),
    rate,
    rate_percentage: asNum(o.rate_percentage, Math.round(rate * 10000) / 100),
  };
}

export function buildTransactionPaymentDetails(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    credit_card_company: asStr(o.credit_card_company),
    credit_card_last_four_digits: asStr(o.credit_card_last_four_digits),
    credit_card_number: asStr(o.credit_card_number),
    credit_card_expiration_month: asNum(o.credit_card_expiration_month, 0),
    credit_card_expiration_year: asNum(o.credit_card_expiration_year, 0),
    gift_card: o.gift_card ?? null,
    wallet: asStr(o.wallet),
  };
}

export function buildTransaction(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    id: asStr(o.id),
    name: asStr(o.name),
    kind: asStr(o.kind, "sale"),
    status: asStr(o.status, "success"),
    status_label: asStr(o.status_label, "Success"),
    amount: asNum(o.amount, 0),
    gateway: asStr(o.gateway),
    gateway_display_name: asStr(o.gateway_display_name, asStr(o.gateway)),
    created_at: asStr(o.created_at),
    receipt: asStr(o.receipt),
    show_buyer_pending_payment_instructions: asBool(o.show_buyer_pending_payment_instructions, false),
    buyer_pending_payment_notice: asStr(o.buyer_pending_payment_notice),
    buyer_pending_payment_instructions: asArr(o.buyer_pending_payment_instructions).map(buildPendingPaymentInstructionInput),
    payment_details: buildTransactionPaymentDetails(o.payment_details),
  };
}

export function buildPendingPaymentInstructionInput(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    header: asStr(o.header),
    value: asStr(o.value),
  };
}

export function buildFulfillment(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const items = asArr(o.fulfillment_line_items).map(buildLineItem);
  return {
    ...copyPlainSafe(o),
    id: asStr(o.id),
    created_at: asStr(o.created_at),
    item_count: asNum(o.item_count, items.reduce((s, i) => s + asNum(i.quantity, 0), 0)),
    fulfillment_line_items: items,
    tracking_company: asStr(o.tracking_company),
    tracking_number: asStr(o.tracking_number),
    tracking_numbers: asArr(o.tracking_numbers).length ? asArr(o.tracking_numbers) : (o.tracking_number ? [asStr(o.tracking_number)] : []),
    tracking_url: asStr(o.tracking_url),
  };
}

export function buildOrder(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const lineItems = asArr(o.line_items).map(buildLineItem);
  const itemCount = o.item_count !== undefined ? asNum(o.item_count) : lineItems.reduce((s, i) => s + asNum(i.quantity, 0), 0);
  const subtotal = o.subtotal_price !== undefined ? asNum(o.subtotal_price) : lineItems.reduce((s, i) => s + asNum(i.final_line_price, 0), 0);
  const shippingPrice = asNum(o.shipping_price, 0);
  const taxPrice = asNum(o.tax_price, 0);
  const totalDiscounts = asNum(o.total_discounts, 0);
  const totalPrice = o.total_price !== undefined ? asNum(o.total_price) : Math.max(0, subtotal + shippingPrice + taxPrice - totalDiscounts);
  const refunded = asNum(o.total_refunded_amount, 0);
  return {
    ...copyPlainSafe(o),
    id: o.id ?? "",
    name: asStr(o.name),
    order_number: asNum(o.order_number, 0),
    confirmation_number: asStr(o.confirmation_number),
    email: asStr(o.email),
    phone: asStr(o.phone),
    created_at: asStr(o.created_at),
    cancelled: asBool(o.cancelled, false),
    cancelled_at: o.cancelled_at ?? null,
    cancel_reason: o.cancel_reason ?? null,
    cancel_reason_label: asStr(o.cancel_reason_label),
    financial_status: asStr(o.financial_status, "paid"),
    financial_status_label: asStr(o.financial_status_label, "Paid"),
    fulfillment_status: asStr(o.fulfillment_status, "unfulfilled"),
    fulfillment_status_label: asStr(o.fulfillment_status_label, "Unfulfilled"),
    item_count: itemCount,
    line_items: lineItems,
    subtotal_line_items: asArr(o.subtotal_line_items).length ? asArr(o.subtotal_line_items).map(buildLineItem) : lineItems,
    line_items_subtotal_price: asNum(o.line_items_subtotal_price, subtotal),
    subtotal_price: subtotal,
    shipping_price: shippingPrice,
    tax_price: taxPrice,
    total_discounts: totalDiscounts,
    total_price: totalPrice,
    total_refunded_amount: refunded,
    total_net_amount: asNum(o.total_net_amount, Math.max(0, totalPrice - refunded)),
    shipping_methods: asArr(o.shipping_methods).map(buildShippingMethod),
    tax_lines: asArr(o.tax_lines).map(buildTaxLine),
    transactions: asArr(o.transactions).map(buildTransaction),
    discount_applications: asArr(o.discount_applications).map(buildDiscountApplication),
    cart_level_discount_applications: asArr(o.cart_level_discount_applications).map(buildDiscountApplication),
    billing_address: o.billing_address ?? null,
    shipping_address: o.shipping_address ?? null,
    customer: o.customer ?? null,
    customer_url: asStr(o.customer_url),
    customer_order_url: asStr(o.customer_order_url, asStr(o.customer_url)),
    order_status_url: asStr(o.order_status_url),
    note: asStr(o.note),
    tags: asArr(o.tags),
    pickup_in_store: asBool(o.pickup_in_store, false),
    metafields: asObj(o.metafields) ?? {},
  };
}

export function buildCheckout(raw: unknown, defaultCurrency = "USD"): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const lineItems = asArr(o.line_items).map(buildLineItem);
  const subtotal = o.subtotal_price !== undefined ? asNum(o.subtotal_price) : lineItems.reduce((s, i) => s + asNum(i.final_line_price, 0), 0);
  const shippingPrice = asNum(o.shipping_price, 0);
  const taxPrice = asNum(o.tax_price, 0);
  const totalPrice = o.total_price !== undefined ? asNum(o.total_price) : subtotal + shippingPrice + taxPrice;
  return {
    ...copyPlainSafe(o),
    id: asStr(o.id),
    name: asStr(o.name),
    email: asStr(o.email),
    currency: asStr(o.currency, defaultCurrency),
    note: asStr(o.note),
    attributes: asObj(o.attributes) ?? {},
    buyer_accepts_marketing: asBool(o.buyer_accepts_marketing, false),
    requires_shipping: asBool(o.requires_shipping, true),
    line_items: lineItems,
    line_items_subtotal_price: asNum(o.line_items_subtotal_price, subtotal),
    subtotal_price: subtotal,
    shipping_price: shippingPrice,
    tax_price: taxPrice,
    total_price: totalPrice,
    discounts_amount: asNum(o.discounts_amount, 0),
    discounts_savings: asNum(o.discounts_savings, 0),
    discounts: asArr(o.discounts).map(buildDiscount),
    discount_applications: asArr(o.discount_applications).map(buildDiscountApplication),
    cart_level_discount_applications: asArr(o.cart_level_discount_applications).map(buildDiscountApplication),
    gift_cards_amount: asNum(o.gift_cards_amount, 0),
    applied_gift_cards: asArr(o.applied_gift_cards).map((g) => buildGiftCard(g, defaultCurrency)),
    shipping_address: o.shipping_address ?? null,
    billing_address: o.billing_address ?? null,
    shipping_method: o.shipping_method ? buildShippingMethod(o.shipping_method) : null,
    shipping_methods: asArr(o.shipping_methods).map(buildShippingMethod),
    tax_lines: asArr(o.tax_lines).map(buildTaxLine),
    transactions: asArr(o.transactions).map(buildTransaction),
    customer: o.customer ?? null,
    order: o.order ?? null,
    order_id: o.order_id ?? null,
    order_name: asStr(o.order_name),
    order_number: o.order_number ?? null,
  };
}

export function buildRecipient(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    name: asStr(o.name),
    nickname: asStr(o.nickname),
    email: asStr(o.email),
  };
}

export function buildGiftCard(raw: unknown, defaultCurrency = "USD"): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const code = asStr(o.code);
  return {
    ...copyPlainSafe(o),
    balance: asNum(o.balance, 0),
    initial_value: asNum(o.initial_value, asNum(o.balance, 0)),
    currency: asStr(o.currency, defaultCurrency),
    code,
    last_four_characters: asStr(o.last_four_characters, code.slice(-4)),
    enabled: asBool(o.enabled, true),
    expired: asBool(o.expired, false),
    expires_on: o.expires_on ?? null,
    customer: o.customer ?? null,
    recipient: o.recipient ? buildRecipient(o.recipient) : null,
    product: o.product ?? null,
    properties: asObj(o.properties) ?? {},
    qr_identifier: asStr(o.qr_identifier, code),
    url: asStr(o.url),
    pass_url: asStr(o.pass_url),
    template_suffix: asStr(o.template_suffix),
  };
}

export function buildCustomerPaymentMethod(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    id: asStr(o.id),
    payment_instrument_type: asStr(o.payment_instrument_type, "credit_card"),
    brand: asStr(o.brand),
    last_digits: asStr(o.last_digits),
    expiry_month: asNum(o.expiry_month, 0),
    expiry_year: asNum(o.expiry_year, 0),
  };
}

export function buildStoreCreditAccount(raw: unknown, defaultCurrency = "USD"): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    id: asStr(o.id),
    balance: asNum(o.balance, 0),
    currency: asStr(o.currency, defaultCurrency),
    expires_at: o.expires_at ?? null,
  };
}

export function buildContentForAdditionalCheckoutButtons(enabled: boolean, rawHtml?: unknown) {
  if (typeof rawHtml === "string" && rawHtml.trim()) return toSafeHtml(rawHtml);
  if (!enabled) return toSafeHtml("");
  return toSafeHtml(
    '<div class="vendiac-accelerated-checkout" data-vendiac-checkout="additional-buttons"><button type="button" class="vendiac-express-btn" data-provider="promptpay">PromptPay Express</button></div>'
  );
}
