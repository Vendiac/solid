/**
 * Catalog commerce object builders: product, variant, collection, options, swatches,
 * taxonomy_category, quantity rules/price breaks, unit price measurement, recommendations,
 * closest, store_availability.
 */
import { asArr, asBool, asNum, asObj, asStr, copyPlainSafe, handleizeSimple } from "./helpers.js";

export function buildQuantityRule(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    min: asNum(o.min, 1),
    max: o.max !== undefined && o.max !== null ? asNum(o.max) : null,
    increment: asNum(o.increment, 1),
  };
}

export function buildQuantityPriceBreak(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    minimum_quantity: asNum(o.minimum_quantity, 1),
    price: asNum(o.price, 0),
  };
}

export function buildUnitPriceMeasurement(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    measured_type: asStr(o.measured_type, "weight"),
    quantity_value: asNum(o.quantity_value, 1),
    quantity_unit: asStr(o.quantity_unit, "kg"),
    reference_value: asNum(o.reference_value, 1),
    reference_unit: asStr(o.reference_unit, "kg"),
  };
}

export function buildSwatch(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    color: o.color ?? null,
    image: o.image ?? null,
  };
}

export function buildOptionWithValue(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    name: asStr(o.name),
    value: asStr(o.value),
  };
}

export function buildProductOptionValue(raw: unknown, position = 1): Record<string, unknown> {
  if (typeof raw === "string") {
    return {
      id: handleizeSimple(raw),
      name: raw,
      available: true,
      selected: position === 1,
      variant: null,
      swatch: null,
      product_url: "",
    };
  }
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    id: asStr(o.id, handleizeSimple(asStr(o.name))),
    name: asStr(o.name),
    available: asBool(o.available, true),
    selected: asBool(o.selected, position === 1),
    variant: o.variant ?? null,
    swatch: o.swatch ? buildSwatch(o.swatch) : null,
    product_url: asStr(o.product_url),
  };
}

export function buildProductOption(raw: unknown, position = 1): Record<string, unknown> {
  if (typeof raw === "string") {
    return {
      name: raw,
      position,
      selected_value: "",
      values: [],
    };
  }
  const o = asObj(raw) ?? {};
  const vals = asArr(o.values).map((v, i) => buildProductOptionValue(v, i + 1));
  const selected = vals.find((v) => v.selected === true) ?? vals[0] ?? null;
  return {
    ...copyPlainSafe(o),
    name: asStr(o.name),
    position: asNum(o.position, position),
    selected_value: asStr(o.selected_value, selected ? asStr(selected.name) : ""),
    values: vals,
  };
}

export function buildTaxonomyCategory(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const name = asStr(o.name);
  return {
    ...copyPlainSafe(o),
    id: asStr(o.id, handleizeSimple(name)),
    gid: asStr(o.gid),
    name,
  };
}

export function buildStoreAvailability(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    available: asBool(o.available, false),
    pick_up_enabled: asBool(o.pick_up_enabled, false),
    pick_up_time: asStr(o.pick_up_time),
    location: o.location ?? null,
  };
}

export function buildVariant(raw: unknown, productHandle = "", selectedId?: string): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const id = asStr(o.id);
  const qty = o.inventory_quantity !== undefined ? asNum(o.inventory_quantity, 0) : 1;
  const policy = asStr(o.inventory_policy, "deny");
  const managed = o.inventory_management !== undefined && o.inventory_management !== null && o.inventory_management !== "";
  const computedAvailable =
    o.available !== undefined
      ? asBool(o.available, true)
      : !managed || qty > 0 || policy === "continue";
  const opt1 = asStr(o.option1, asArr<string>(o.options)[0] ?? asStr(o.title, "Default Title"));
  const opt2 = o.option2 !== undefined ? asStr(o.option2) : (asArr<string>(o.options)[1] ?? null);
  const opt3 = o.option3 !== undefined ? asStr(o.option3) : (asArr<string>(o.options)[2] ?? null);
  const options = asArr(o.options).length ? asArr(o.options) : [opt1, opt2, opt3].filter((x) => x !== null && x !== "");
  const price = asNum(o.price, 0);
  const compareAt = o.compare_at_price !== undefined && o.compare_at_price !== null ? asNum(o.compare_at_price) : null;
  const url = asStr(o.url, productHandle ? `/products/${productHandle}${id ? `?variant=${id}` : ""}` : "");
  const breaks = asArr(o.quantity_price_breaks).map(buildQuantityPriceBreak);
  const selected = selectedId ? String(id) === String(selectedId) : asBool(o.selected, false);
  const weight = asNum(o.weight, 0);
  const weightUnit = asStr(o.weight_unit, "g");
  const weightInUnit = o.weight_in_unit !== undefined ? asNum(o.weight_in_unit) : (weightUnit === "kg" ? weight / 1000 : weight);
  return {
    ...copyPlainSafe(o),
    id: o.id ?? id,
    title: asStr(o.title, opt1 || "Default Title"),
    public_title: asStr(o.public_title, asStr(o.title, opt1)),
    name: asStr(o.name, asStr(o.title, opt1)),
    sku: asStr(o.sku),
    barcode: asStr(o.barcode),
    price,
    compare_at_price: compareAt,
    available: computedAvailable,
    selected,
    matched: asBool(o.matched, selected),
    inventory_quantity: qty,
    inventory_policy: policy,
    inventory_management: o.inventory_management ?? null,
    incoming: asBool(o.incoming, false),
    next_incoming_date: o.next_incoming_date ?? null,
    requires_shipping: asBool(o.requires_shipping, true),
    taxable: asBool(o.taxable, true),
    weight,
    weight_unit: weightUnit,
    weight_in_unit: weightInUnit,
    option1: opt1,
    option2: opt2,
    option3: opt3,
    options,
    options_with_values: asArr(o.options_with_values).map(buildOptionWithValue),
    image: o.image ?? o.featured_image ?? null,
    featured_image: o.featured_image ?? o.image ?? null,
    featured_media: o.featured_media ?? o.featured_image ?? o.image ?? null,
    url,
    unit_price: o.unit_price !== undefined ? asNum(o.unit_price) : null,
    unit_price_measurement: o.unit_price_measurement ? buildUnitPriceMeasurement(o.unit_price_measurement) : null,
    quantity_rule: buildQuantityRule(o.quantity_rule),
    quantity_price_breaks: breaks,
    quantity_price_breaks_configured: breaks.length > 0,
    store_availabilities: asArr(o.store_availabilities).map(buildStoreAvailability),
    selling_plan_allocations: asArr(o.selling_plan_allocations),
    selected_selling_plan_allocation: o.selected_selling_plan_allocation ?? null,
    requires_selling_plan: asBool(o.requires_selling_plan, false),
    metafields: asObj(o.metafields) ?? {},
  };
}

export function buildProduct(raw: unknown, selectedVariantId?: string): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const title = asStr(o.title);
  const handle = asStr(o.handle, handleizeSimple(title));
  const rawVariants = asArr(o.variants);
  const variants = rawVariants.map((v) => buildVariant(v, handle, selectedVariantId));
  const variantPrices = variants.map((v) => asNum(v.price, 0)).filter((p) => Number.isFinite(p));
  const basePrice = asNum(o.price, variantPrices[0] ?? 0);
  const priceMin = variantPrices.length ? Math.min(...variantPrices) : basePrice;
  const priceMax = variantPrices.length ? Math.max(...variantPrices) : basePrice;
  const priceVaries = variantPrices.length > 1 && priceMin !== priceMax;

  const cmpPrices = variants
    .map((v) => (v.compare_at_price !== null && v.compare_at_price !== undefined ? asNum(v.compare_at_price) : null))
    .filter((p): p is number => p !== null);
  const baseCmp = o.compare_at_price !== undefined && o.compare_at_price !== null ? asNum(o.compare_at_price) : (cmpPrices[0] ?? null);
  const cmpMin = cmpPrices.length ? Math.min(...cmpPrices) : (baseCmp ?? 0);
  const cmpMax = cmpPrices.length ? Math.max(...cmpPrices) : (baseCmp ?? 0);
  const cmpVaries = cmpPrices.length > 1 && cmpMin !== cmpMax;

  const available =
    o.available !== undefined
      ? asBool(o.available)
      : variants.length > 0
        ? variants.some((v) => v.available === true)
        : o.in_stock !== undefined
          ? asBool(o.in_stock, true)
          : true;

  const firstAvailable = variants.find((v) => v.available === true) ?? null;
  const selectedVariant =
    (selectedVariantId ? variants.find((v) => String(v.id) === String(selectedVariantId)) : null) ??
    variants.find((v) => v.selected === true) ??
    null;
  const selectedOrFirst = selectedVariant ?? firstAvailable ?? variants[0] ?? null;

  const hasOnlyDefault =
    o.has_only_default_variant !== undefined
      ? asBool(o.has_only_default_variant)
      : variants.length <= 1 && (variants.length === 0 || asStr(variants[0].title) === "Default Title");

  const optionsWithValues = asArr(o.options_with_values).length
    ? asArr(o.options_with_values).map((opt, i) => buildProductOption(opt, i + 1))
    : asArr(o.options).map((opt, i) => buildProductOption(opt, i + 1));

  const optionsByName: Record<string, unknown> = {};
  for (const opt of optionsWithValues) {
    const n = asStr(opt.name);
    if (n) optionsByName[n] = opt;
  }

  const images = asArr(o.images);
  const featuredImage = o.featured_image ?? o.image ?? images[0] ?? null;
  const media = asArr(o.media).length ? asArr(o.media) : images;
  const featuredMedia = o.featured_media ?? media[0] ?? featuredImage;
  const url = asStr(o.url, handle ? `/products/${handle}` : "");

  return {
    ...copyPlainSafe(o),
    id: o.id ?? handle,
    title,
    handle,
    description: asStr(o.description),
    content: asStr(o.content, asStr(o.description)),
    vendor: asStr(o.vendor),
    type: asStr(o.type),
    url,
    tags: asArr(o.tags),
    available,
    in_stock: o.in_stock !== undefined ? asBool(o.in_stock) : available,
    price: basePrice,
    price_min: priceMin,
    price_max: priceMax,
    price_varies: priceVaries,
    compare_at_price: baseCmp,
    compare_at_price_min: cmpMin,
    compare_at_price_max: cmpMax,
    compare_at_price_varies: cmpVaries,
    variants,
    first_available_variant: firstAvailable,
    selected_variant: selectedVariant,
    selected_or_first_available_variant: selectedOrFirst,
    has_only_default_variant: hasOnlyDefault,
    options: optionsWithValues.map((opt) => asStr(opt.name)),
    options_with_values: optionsWithValues,
    options_by_name: optionsByName,
    images,
    featured_image: featuredImage,
    image: o.image ?? featuredImage,
    media,
    featured_media: featuredMedia,
    collections: asArr(o.collections),
    category: o.category ? buildTaxonomyCategory(o.category) : null,
    gift_card: asBool(o.gift_card, false),
    requires_selling_plan: asBool(o.requires_selling_plan, false),
    selling_plan_groups: asArr(o.selling_plan_groups),
    selected_selling_plan: o.selected_selling_plan ?? null,
    selected_selling_plan_allocation: o.selected_selling_plan_allocation ?? null,
    selected_or_first_available_selling_plan_allocation: o.selected_or_first_available_selling_plan_allocation ?? null,
    quantity_price_breaks_configured: variants.some((v) => v.quantity_price_breaks_configured === true),
    template_suffix: asStr(o.template_suffix),
    created_at: asStr(o.created_at),
    published_at: asStr(o.published_at, asStr(o.created_at)),
    metafields: asObj(o.metafields) ?? {},
  };
}

export function buildCollection(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const title = asStr(o.title);
  const handle = asStr(o.handle, handleizeSimple(title));
  const products = asArr(o.products).map((p) => buildProduct(p));
  const allTagsSet = new Set<string>(asArr<string>(o.all_tags));
  for (const p of products) {
    for (const t of asArr<string>(p.tags)) allTagsSet.add(t);
  }
  const allTypes = [...new Set(products.map((p) => asStr(p.type)).filter(Boolean))];
  const allVendors = [...new Set(products.map((p) => asStr(p.vendor)).filter(Boolean))];
  return {
    ...copyPlainSafe(o),
    id: o.id ?? handle,
    title,
    handle,
    description: asStr(o.description),
    url: asStr(o.url, handle ? `/collections/${handle}` : "/collections/all"),
    image: o.image ?? o.featured_image ?? null,
    featured_image: o.featured_image ?? o.image ?? null,
    products,
    products_count: asNum(o.products_count, products.length),
    all_products_count: asNum(o.all_products_count, products.length),
    tags: asArr(o.tags).length ? asArr(o.tags) : [...allTagsSet],
    all_tags: [...allTagsSet],
    all_types: asArr(o.all_types).length ? asArr(o.all_types) : allTypes,
    all_vendors: asArr(o.all_vendors).length ? asArr(o.all_vendors) : allVendors,
    current_type: o.current_type ?? null,
    current_vendor: o.current_vendor ?? null,
    default_sort_by: asStr(o.default_sort_by, "best-selling"),
    sort_by: asStr(o.sort_by, asStr(o.default_sort_by, "best-selling")),
    sort_options: asArr(o.sort_options),
    filters: asArr(o.filters),
    next_product: o.next_product ?? null,
    previous_product: o.previous_product ?? null,
    published_at: asStr(o.published_at),
    template_suffix: asStr(o.template_suffix),
    metafields: asObj(o.metafields) ?? {},
  };
}

export function buildRecommendations(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const products = asArr(o.products).map((p) => buildProduct(p));
  return {
    ...copyPlainSafe(o),
    performed: asBool(o.performed, products.length > 0),
    intent: asStr(o.intent, "related"),
    products,
    products_count: asNum(o.products_count, products.length),
  };
}

export function buildClosest(raw: unknown, ctx: Record<string, unknown>): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    product: o.product ?? ctx.product ?? null,
    collection: o.collection ?? ctx.collection ?? null,
    article: o.article ?? ctx.article ?? null,
    blog: o.blog ?? ctx.blog ?? null,
    page: o.page ?? ctx.page ?? null,
    metaobject: o.metaobject ?? null,
  };
}
