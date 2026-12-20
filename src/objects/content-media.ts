/**
 * Media, files, fonts, colors, content/blogs/navigation, search/filtering,
 * and metafield/metaobject/measurement/rating object builders.
 */
import { parseColor, rgbToHsl } from "../filters/color.js";
import { asArr, asBool, asNum, asObj, asStr, copyPlainSafe, handleizeSimple } from "./helpers.js";

export function buildFocalPoint(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    x: asNum(o.x, 50),
    y: asNum(o.y, 50),
  };
}

export function buildImagePresentation(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    focal_point: buildFocalPoint(o.focal_point),
  };
}

export function buildImage(raw: unknown): Record<string, unknown> {
  if (typeof raw === "string") {
    return {
      id: "",
      src: raw,
      url: raw,
      alt: "",
      width: 0,
      height: 0,
      aspect_ratio: 1,
      position: 1,
      attached_to_variant: false,
      variants: [],
      presentation: buildImagePresentation(null),
    };
  }
  const o = asObj(raw) ?? {};
  const w = asNum(o.width, 0);
  const h = asNum(o.height, 0);
  const aspect = o.aspect_ratio !== undefined ? asNum(o.aspect_ratio, 1) : (h > 0 ? Math.round((w / h) * 1000) / 1000 : 1);
  const src = asStr(o.src, asStr(o.url));
  return {
    ...copyPlainSafe(o),
    id: o.id ?? "",
    src,
    url: asStr(o.url, src),
    alt: asStr(o.alt),
    width: w,
    height: h,
    aspect_ratio: aspect,
    position: asNum(o.position, 1),
    product_id: o.product_id ?? null,
    attached_to_variant: asBool(o.attached_to_variant, false),
    variants: asArr(o.variants),
    presentation: buildImagePresentation(o.presentation),
  };
}

export function buildVideoSource(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    url: asStr(o.url),
    format: asStr(o.format, "mp4"),
    mime_type: asStr(o.mime_type, "video/mp4"),
    height: asNum(o.height, 0),
    width: asNum(o.width, 0),
  };
}

export function buildVideo(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    id: o.id ?? "",
    alt: asStr(o.alt),
    aspect_ratio: asNum(o.aspect_ratio, 1.778),
    duration: asNum(o.duration, 0),
    media_type: "video",
    position: asNum(o.position, 1),
    preview_image: o.preview_image ? buildImage(o.preview_image) : null,
    sources: asArr(o.sources).map(buildVideoSource),
  };
}

export function buildExternalVideo(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    id: o.id ?? "",
    alt: asStr(o.alt),
    aspect_ratio: asNum(o.aspect_ratio, 1.778),
    external_id: asStr(o.external_id),
    host: asStr(o.host, "youtube"),
    media_type: "external_video",
    position: asNum(o.position, 1),
    preview_image: o.preview_image ? buildImage(o.preview_image) : null,
  };
}

export function buildModelSource(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    url: asStr(o.url),
    format: asStr(o.format, "glb"),
    mime_type: asStr(o.mime_type, "model/gltf-binary"),
  };
}

export function buildModel(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    id: o.id ?? "",
    alt: asStr(o.alt),
    media_type: "model",
    position: asNum(o.position, 1),
    preview_image: o.preview_image ? buildImage(o.preview_image) : null,
    sources: asArr(o.sources).map(buildModelSource),
  };
}

export function buildMedia(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const mediaType = asStr(o.media_type, "image");
  return {
    ...copyPlainSafe(o),
    id: o.id ?? "",
    alt: asStr(o.alt),
    aspect_ratio: asNum(o.aspect_ratio, 1),
    media_type: mediaType,
    position: asNum(o.position, 1),
    preview_image: o.preview_image ? buildImage(o.preview_image) : (o.src ? buildImage(o) : null),
    src: asStr(o.src, asStr(o.url)),
  };
}

export function buildGenericFile(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    id: asStr(o.id),
    alt: asStr(o.alt),
    media_type: asStr(o.media_type, "generic_file"),
    position: asNum(o.position, 1),
    preview_image: o.preview_image ? buildImage(o.preview_image) : null,
    url: asStr(o.url),
  };
}

export function buildFont(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    family: asStr(o.family, "Inter"),
    fallback_families: asStr(o.fallback_families, "sans-serif"),
    style: asStr(o.style, "normal"),
    weight: asStr(o.weight, "400"),
    baseline_ratio: asNum(o.baseline_ratio, 0.14),
    system: asBool(o.system, false),
    variants: asArr(o.variants),
  };
}

function srgbToLinear(c: number): number {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

function rgbToOklch(r: number, g: number, b: number): { l: number; c: number; h: number } {
  const lr = srgbToLinear(r);
  const lg = srgbToLinear(g);
  const lb = srgbToLinear(b);
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const C = Math.sqrt(A * A + B * B);
  let H = (Math.atan2(B, A) * 180) / Math.PI;
  if (H < 0) H += 360;
  return {
    l: Math.round(L * 10000) / 10000,
    c: Math.round(C * 10000) / 10000,
    h: Math.round(H * 100) / 100,
  };
}

function toHexByte(n: number): string {
  return Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
}

export function buildColor(raw: unknown): Record<string, unknown> {
  const input = typeof raw === "string" ? raw : asStr(asObj(raw)?.hex || asObj(raw)?.rgba || asObj(raw)?.rgb, "#111111");
  const parsed = parseColor(input) ?? { r: 17, g: 17, b: 17, a: 1 };
  const hsl = rgbToHsl(parsed);
  const oklch = rgbToOklch(parsed.r, parsed.g, parsed.b);
  const hex = `#${toHexByte(parsed.r)}${toHexByte(parsed.g)}${toHexByte(parsed.b)}`;
  return {
    ...(asObj(raw) ? copyPlainSafe(asObj(raw)) : {}),
    red: parsed.r,
    green: parsed.g,
    blue: parsed.b,
    alpha: parsed.a,
    hue: Math.round(hsl.h),
    saturation: Math.round(hsl.s),
    lightness: Math.round(hsl.l),
    chroma: oklch.c,
    hex,
    rgb: `${parsed.r} ${parsed.g} ${parsed.b}`,
    rgba: `${parsed.r} ${parsed.g} ${parsed.b} / ${parsed.a}`,
    oklch: `${oklch.l} ${oklch.c} ${oklch.h}`,
    oklcha: `${oklch.l} ${oklch.c} ${oklch.h} / ${parsed.a}`,
    color_space: "srgb",
  };
}

export function buildColorScheme(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    id: asStr(o.id, "scheme-1"),
    settings: asObj(o.settings) ?? {},
  };
}

export function buildComment(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    id: o.id ?? "",
    author: asStr(o.author),
    email: asStr(o.email),
    content: asStr(o.content),
    status: asStr(o.status, "published"),
    created_at: asStr(o.created_at),
    updated_at: asStr(o.updated_at, asStr(o.created_at)),
    url: asStr(o.url),
  };
}

export function buildArticle(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const title = asStr(o.title);
  const handle = asStr(o.handle, handleizeSimple(title));
  const comments = asArr(o.comments).map(buildComment);
  const content = asStr(o.content);
  const excerpt = asStr(o.excerpt);
  return {
    ...copyPlainSafe(o),
    id: o.id ?? handle,
    title,
    handle,
    author: asStr(o.author),
    content,
    excerpt,
    excerpt_or_content: excerpt || content,
    image: o.image ? buildImage(o.image) : null,
    url: asStr(o.url, handle ? `/blogs/news/${handle}` : ""),
    tags: asArr(o.tags),
    comments,
    comments_count: asNum(o.comments_count, comments.length),
    comments_enabled: asBool(o.comments_enabled, true),
    moderated: asBool(o.moderated, false),
    comment_post_url: asStr(o.comment_post_url, handle ? `/blogs/news/${handle}/comments` : ""),
    created_at: asStr(o.created_at),
    published_at: asStr(o.published_at, asStr(o.created_at)),
    updated_at: asStr(o.updated_at, asStr(o.created_at)),
    user: o.user ?? null,
    metafields: asObj(o.metafields) ?? {},
  };
}

export function buildBlog(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const title = asStr(o.title);
  const handle = asStr(o.handle, handleizeSimple(title));
  const articles = asArr(o.articles).map(buildArticle);
  const tagSet = new Set<string>(asArr<string>(o.all_tags));
  for (const a of articles) {
    for (const t of asArr<string>(a.tags)) tagSet.add(t);
  }
  return {
    ...copyPlainSafe(o),
    id: o.id ?? handle,
    title,
    handle,
    url: asStr(o.url, handle ? `/blogs/${handle}` : "/blogs/news"),
    articles,
    articles_count: asNum(o.articles_count, articles.length),
    tags: asArr(o.tags).length ? asArr(o.tags) : [...tagSet],
    all_tags: [...tagSet],
    comments_enabled: asBool(o.comments_enabled, true),
    moderated: asBool(o.moderated, false),
    next_article: o.next_article ?? null,
    previous_article: o.previous_article ?? null,
    metafields: asObj(o.metafields) ?? {},
  };
}

export function buildLink(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const title = asStr(o.title);
  const links = asArr(o.links).map(buildLink);
  const childActive = links.some((l) => l.active === true || l.child_active === true);
  const childCurrent = links.some((l) => l.current === true || l.child_current === true);
  return {
    ...copyPlainSafe(o),
    title,
    handle: asStr(o.handle, handleizeSimple(title)),
    url: asStr(o.url, "#"),
    type: asStr(o.type, "http_link"),
    object: o.object ?? null,
    active: asBool(o.active, false),
    current: asBool(o.current, false),
    child_active: asBool(o.child_active, childActive),
    child_current: asBool(o.child_current, childCurrent),
    levels: asNum(o.levels, links.length ? 1 : 0),
    links,
  };
}

export function buildLinklist(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const title = asStr(o.title);
  const links = asArr(o.links).map(buildLink);
  return {
    ...copyPlainSafe(o),
    title,
    handle: asStr(o.handle, handleizeSimple(title)),
    levels: asNum(o.levels, links.some((l) => asArr(l.links).length > 0) ? 2 : 1),
    links,
  };
}

export function buildFilterValueDisplay(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    type: asStr(o.type, "colors"),
    value: o.value ?? null,
  };
}

export function buildFilterValue(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    label: asStr(o.label),
    value: asStr(o.value),
    param_name: asStr(o.param_name),
    count: asNum(o.count, 0),
    active: asBool(o.active, false),
    url_to_add: asStr(o.url_to_add),
    url_to_remove: asStr(o.url_to_remove),
    swatch: o.swatch ?? null,
    image: o.image ? buildImage(o.image) : null,
    display: o.display ? buildFilterValueDisplay(o.display) : null,
  };
}

export function buildFilter(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const values = asArr(o.values).map(buildFilterValue);
  const activeValues = values.filter((v) => v.active === true);
  return {
    ...copyPlainSafe(o),
    label: asStr(o.label),
    param_name: asStr(o.param_name),
    type: asStr(o.type, "list"),
    operator: asStr(o.operator, "OR"),
    presentation: asStr(o.presentation, "text"),
    values,
    active_values: asArr(o.active_values).length ? asArr(o.active_values).map(buildFilterValue) : activeValues,
    inactive_values: values.filter((v) => v.active !== true),
    min_value: o.min_value ? buildFilterValue(o.min_value) : null,
    max_value: o.max_value ? buildFilterValue(o.max_value) : null,
    range_max: asNum(o.range_max, 0),
    url_to_remove: asStr(o.url_to_remove),
    false_value: o.false_value ? buildFilterValue(o.false_value) : null,
    true_value: o.true_value ? buildFilterValue(o.true_value) : null,
  };
}

export function buildSortOption(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    name: asStr(o.name),
    value: asStr(o.value),
  };
}

export function buildSearch(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const results = asArr(o.results);
  const terms = asStr(o.terms);
  return {
    ...copyPlainSafe(o),
    performed: asBool(o.performed, terms.length > 0),
    terms,
    results,
    results_count: asNum(o.results_count, results.length),
    types: asArr(o.types).length ? asArr(o.types) : ["product", "article", "page"],
    filters: asArr(o.filters).map(buildFilter),
    sort_by: asStr(o.sort_by, "relevance"),
    default_sort_by: asStr(o.default_sort_by, "relevance"),
    sort_options: asArr(o.sort_options).map(buildSortOption),
  };
}

export function buildPredictiveSearchResources(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    products: asArr(o.products),
    collections: asArr(o.collections),
    articles: asArr(o.articles),
    pages: asArr(o.pages),
    queries: asArr(o.queries),
  };
}

export function buildPredictiveSearch(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const terms = asStr(o.terms);
  return {
    ...copyPlainSafe(o),
    performed: asBool(o.performed, terms.length > 0),
    terms,
    types: asArr(o.types).length ? asArr(o.types) : ["product", "collection", "query"],
    resources: buildPredictiveSearchResources(o.resources),
  };
}

export function buildMeasurement(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    value: asNum(o.value, 0),
    unit: asStr(o.unit, "kg"),
    type: asStr(o.type, "weight"),
  };
}

export function buildRating(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    rating: asNum(o.rating, 0),
    scale_min: asNum(o.scale_min, 1),
    scale_max: asNum(o.scale_max, 5),
  };
}

export function buildMetafield(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    type: asStr(o.type, "single_line_text_field"),
    value: o.value ?? null,
    list: asBool(o.list, Array.isArray(o.value)),
    __metafield: true,
  };
}

export function buildMetaobjectSystem(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    id: asStr(o.id),
    handle: asStr(o.handle),
    type: asStr(o.type),
    url: asStr(o.url),
  };
}

export function buildMetaobjectDefinition(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const values = asArr(o.values);
  return {
    ...copyPlainSafe(o),
    values,
    values_count: asNum(o.values_count, values.length),
  };
}
