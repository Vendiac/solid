/**
 * Selling plans, sections, blocks, apps, forms, loops, pagination, SEO robots, and scripts builders.
 */
import { asArr, asBool, asNum, asObj, asStr, copyPlainSafe } from "./helpers.js";

export function buildSellingPlanPriceAdjustment(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    order_count: o.order_count !== undefined ? asNum(o.order_count) : null,
    position: asNum(o.position, 1),
    value: asNum(o.value, 0),
    value_type: asStr(o.value_type, "percentage"),
  };
}

export function buildSellingPlanAllocationPriceAdjustment(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    position: asNum(o.position, 1),
    price: asNum(o.price, 0),
  };
}

export function buildSellingPlanCheckoutCharge(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    value: asNum(o.value, 0),
    value_type: asStr(o.value_type, "percentage"),
  };
}

export function buildSellingPlanOption(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    name: asStr(o.name),
    position: asNum(o.position, 1),
    value: asStr(o.value),
  };
}

export function buildSellingPlanGroupOption(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const vals = asArr<string>(o.values);
  return {
    ...copyPlainSafe(o),
    name: asStr(o.name),
    position: asNum(o.position, 1),
    selected_value: asStr(o.selected_value, vals[0] ?? ""),
    values: vals,
  };
}

export function buildSellingPlan(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    id: o.id ?? "",
    name: asStr(o.name),
    description: asStr(o.description),
    group_id: asStr(o.group_id),
    options: asArr(o.options).map(buildSellingPlanOption),
    price_adjustments: asArr(o.price_adjustments).map(buildSellingPlanPriceAdjustment),
    recurring_deliveries: asBool(o.recurring_deliveries, false),
    selected: asBool(o.selected, false),
    checkout_charge: buildSellingPlanCheckoutCharge(o.checkout_charge),
  };
}

export function buildSellingPlanGroup(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    id: asStr(o.id),
    app_id: asStr(o.app_id),
    name: asStr(o.name),
    options: asArr(o.options).map(buildSellingPlanGroupOption),
    selling_plans: asArr(o.selling_plans).map(buildSellingPlan),
    selling_plan_selected: asBool(o.selling_plan_selected, false),
  };
}

export function buildSellingPlanAllocation(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const price = asNum(o.price, 0);
  return {
    ...copyPlainSafe(o),
    price,
    compare_at_price: o.compare_at_price !== undefined ? asNum(o.compare_at_price) : price,
    per_delivery_price: asNum(o.per_delivery_price, price),
    checkout_charge_amount: asNum(o.checkout_charge_amount, price),
    remaining_balance_charge_amount: asNum(o.remaining_balance_charge_amount, 0),
    price_adjustments: asArr(o.price_adjustments).map(buildSellingPlanAllocationPriceAdjustment),
    selling_plan: buildSellingPlan(o.selling_plan),
    selling_plan_group_id: asStr(o.selling_plan_group_id),
    unit_price: o.unit_price !== undefined ? asNum(o.unit_price) : null,
  };
}

export function buildApp(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    id: asStr(o.id),
    name: asStr(o.name),
    handle: asStr(o.handle),
    metafields: asObj(o.metafields) ?? {},
  };
}

export function buildFormErrors(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  let messages = asObj(o.messages);
  if (!messages) {
    messages = {};
    for (const [k, v] of Object.entries(o)) {
      if (k !== "messages" && k !== "translated_fields" && k !== "size" && k !== "length" && typeof v === "string") {
        messages[k] = v;
      }
    }
  }
  const translated = asObj(o.translated_fields) ?? {};
  const keys = Object.keys(messages);
  return {
    ...copyPlainSafe(o),
    messages,
    translated_fields: translated,
    size: keys.length,
    length: keys.length,
  };
}

export function buildForm(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    id: asStr(o.id),
    author: asStr(o.author),
    body: asStr(o.body),
    email: asStr(o.email),
    errors: o.errors ? buildFormErrors(o.errors) : null,
    posted_successfully: asBool(o.posted_successfully, false),
    password_needed: asBool(o.password_needed, false),
    address: o.address ?? null,
    set_as_default_checkbox: asStr(o.set_as_default_checkbox),
  };
}

export function buildPart(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    title: asStr(o.title),
    url: asStr(o.url),
    is_link: asBool(o.is_link, Boolean(o.url)),
  };
}

export function buildPaginate(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const currentPage = Math.max(1, asNum(o.current_page, 1));
  const pageSize = Math.max(1, asNum(o.page_size, 12));
  const items = Math.max(0, asNum(o.items, 0));
  const pages = Math.max(1, asNum(o.pages, Math.ceil(items / pageSize) || 1));
  const currentOffset = asNum(o.current_offset, (currentPage - 1) * pageSize);
  const parts = asArr(o.parts).length
    ? asArr(o.parts).map(buildPart)
    : Array.from({ length: pages }, (_, i) => {
        const p = i + 1;
        return buildPart({ title: String(p), url: p === currentPage ? "" : `?page=${p}`, is_link: p !== currentPage });
      });
  const previous = o.previous !== undefined
    ? (o.previous ? buildPart(o.previous) : null)
    : (currentPage > 1 ? buildPart({ title: "Previous", url: `?page=${currentPage - 1}`, is_link: true }) : null);
  const next = o.next !== undefined
    ? (o.next ? buildPart(o.next) : null)
    : (currentPage < pages ? buildPart({ title: "Next", url: `?page=${currentPage + 1}`, is_link: true }) : null);
  return {
    ...copyPlainSafe(o),
    current_page: currentPage,
    current_offset: currentOffset,
    items,
    page_size: pageSize,
    pages,
    parts,
    previous,
    next,
    page_param: asStr(o.page_param, "page"),
  };
}

export function buildForloop(index0: number, length: number, parentloop: unknown = null): Record<string, unknown> {
  const safeLen = Math.max(0, length);
  const safeIdx = Math.max(0, index0);
  return {
    index: safeIdx + 1,
    index0: safeIdx,
    rindex: Math.max(0, safeLen - safeIdx),
    rindex0: Math.max(0, safeLen - safeIdx - 1),
    first: safeIdx === 0,
    last: safeIdx === safeLen - 1,
    length: safeLen,
    parentloop,
  };
}

export function buildTablerowloop(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const index0 = asNum(o.index0, Math.max(0, asNum(o.index, 1) - 1));
  const length = asNum(o.length, 1);
  const cols = Math.max(1, asNum(o.cols, 3));
  const col0 = asNum(o.col0, index0 % cols);
  const row = asNum(o.row, Math.floor(index0 / cols) + 1);
  return {
    ...copyPlainSafe(o),
    index: index0 + 1,
    index0,
    rindex: Math.max(0, length - index0),
    rindex0: Math.max(0, length - index0 - 1),
    first: index0 === 0,
    last: index0 === length - 1,
    length,
    col: col0 + 1,
    col0,
    col_first: col0 === 0,
    col_last: col0 === cols - 1,
    row,
  };
}

export function buildUserAgent(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    directive: asStr(o.directive, "User-agent"),
    value: asStr(o.value, "*"),
  };
}

export function buildRule(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    directive: asStr(o.directive, "Disallow"),
    value: asStr(o.value, "/admin"),
  };
}

export function buildSitemap(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    directive: asStr(o.directive, "Sitemap"),
    value: asStr(o.value, "/sitemap.xml"),
  };
}

export function buildGroup(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    user_agent: buildUserAgent(o.user_agent),
    rules: asArr(o.rules).map(buildRule),
    sitemap: o.sitemap ? buildSitemap(o.sitemap) : buildSitemap(null),
  };
}

export function buildRobots(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const defaultGroups = asArr(o.default_groups).length
    ? asArr(o.default_groups).map(buildGroup)
    : [buildGroup({ user_agent: { directive: "User-agent", value: "*" }, rules: [{ directive: "Disallow", value: "/admin" }], sitemap: { directive: "Sitemap", value: "/sitemap.xml" } })];
  return {
    ...copyPlainSafe(o),
    default_groups: defaultGroups,
    groups: asArr(o.groups).length ? asArr(o.groups).map(buildGroup) : defaultGroups,
  };
}

export function buildScript(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    id: asStr(o.id),
    name: asStr(o.name),
  };
}

export function buildScripts(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    cart_calculate_line_items: o.cart_calculate_line_items ? buildScript(o.cart_calculate_line_items) : null,
  };
}
