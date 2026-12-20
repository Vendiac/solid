/** Vendiac Solid 1.0 standard filter library (69 filters) + safe-HTML marker. */

import { escapeHtml } from "./section.js";

export { SolidSafeHtml, safe, isSafeHtml } from "./filters/safe-html.js";
import { SolidSafeHtml, safe } from "./filters/safe-html.js";
import type { FilterEnv } from "./filters/util.js";
export type { FilterEnv } from "./filters/util.js";
import { EXTENDED_FILTERS } from "./filters/index.js";
import { LEGACY_STOREFRONT_ASSET_FILTER } from "./filters/registry.js";


import { formatSolidMoney, formatSolidDate } from "./filters/format-legacy.js";
export { formatSolidMoney, formatSolidDate } from "./filters/format-legacy.js";

export function toNum(v: unknown): number {
  if (typeof v === "number") return v;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (v === null || v === undefined || v === "") return 0;
  if (typeof v === "string") {
    const n = Number(v.trim());
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

const str = (v: unknown): string => {
  if (v === null || v === undefined) return "";
  if (v instanceof SolidSafeHtml) return v.html;
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (Array.isArray(v)) return v.map(str).join("");
  if (isMetafieldLike(v)) return formatMetafieldTextValue(v);
  return "";
};

function toArray(v: unknown): unknown[] {
  if (Array.isArray(v)) return v;
  if (v === null || v === undefined) return [];
  if (typeof v === "object") return Object.values(v as Record<string, unknown>);
  return [v];
}

const DANGEROUS = new Set(["__proto__", "prototype", "constructor"]);

/** Reads a dotted property path safely (no prototype access). */
export function getProp(obj: unknown, path: string): unknown {
  if (!path) return obj;
  let cur = obj;
  for (const seg of path.split(".")) {
    if (cur === null || cur === undefined) return undefined;
    if (DANGEROUS.has(seg)) return undefined;
    if (Array.isArray(cur)) {
      if (seg === "length" || seg === "size") { cur = cur.length; continue; }
      const i = Number(seg);
      cur = Number.isInteger(i) ? cur[i < 0 ? cur.length + i : i] : undefined;
      continue;
    }
    if (typeof cur === "object") {
      cur = Object.prototype.hasOwnProperty.call(cur, seg) ? (cur as Record<string, unknown>)[seg] : undefined;
      continue;
    }
    if (typeof cur === "string" && (seg === "length" || seg === "size")) { cur = cur.length; continue; }
    return undefined;
  }
  return cur;
}

function cmpValues(a: unknown, b: unknown): number {
  if (a === null || a === undefined) return b === null || b === undefined ? 0 : 1; // nils last
  if (b === null || b === undefined) return -1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  const an = typeof a === "string" && a.trim() !== "" && Number.isFinite(Number(a)) ? Number(a) : null;
  const bn = typeof b === "string" && b.trim() !== "" && Number.isFinite(Number(b)) ? Number(b) : null;
  if (typeof a === "number" && bn !== null) return a - bn;
  if (typeof b === "number" && an !== null) return an - b;
  const as = str(a);
  const bs = str(b);
  return as < bs ? -1 : as > bs ? 1 : 0;
}

function looseEq(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a == null && b == null) return true;
  if (typeof a === "number" && typeof b === "string" && b.trim() !== "") return a === Number(b);
  if (typeof b === "number" && typeof a === "string" && a.trim() !== "") return b === Number(a);
  return false;
}

function escapeAttrValue(v: string): string {
  return escapeHtml(v);
}

function safeUrlValue(v: string): string {
  const cleaned = v.replace(/[\u0000-\u0020\u007f]+/g, "").toLowerCase();
  if (cleaned.startsWith("javascript:") || cleaned.startsWith("vbscript:") || cleaned.startsWith("data:text/html") || cleaned.startsWith("data:application/xhtml")) return "";
  return v;
}

/** Appends/overrides query params on a URL. */
export function withParams(url: string, params: Record<string, unknown>): string {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "");
  if (entries.length === 0) return url;
  const hashIdx = url.indexOf("#");
  const hash = hashIdx >= 0 ? url.slice(hashIdx) : "";
  let base = hashIdx >= 0 ? url.slice(0, hashIdx) : url;
  const qIdx = base.indexOf("?");
  const existing: [string, string][] = [];
  if (qIdx >= 0) {
    const qs = base.slice(qIdx + 1);
    base = base.slice(0, qIdx);
    for (const part of qs.split("&")) {
      if (!part) continue;
      const eq = part.indexOf("=");
      const k = eq >= 0 ? part.slice(0, eq) : part;
      if (entries.some(([ek]) => ek === k)) continue;
      existing.push([k, eq >= 0 ? part.slice(eq + 1) : ""]);
    }
  }
  const all = [...existing, ...entries.map(([k, v]) => [k, String(v)] as [string, string])];
  return base + "?" + all.map(([k, v]) => k + "=" + v).join("&") + hash;
}

function named(args: unknown[], n: Record<string, unknown> | undefined, index: number, name: string): unknown {
  if (n && Object.prototype.hasOwnProperty.call(n, name)) return n[name];
  return args[index];
}

function lookupTranslation(env: FilterEnv, key: string): unknown {
  const dicts = env.locales;
  if (!dicts || typeof dicts !== "object") return undefined;
  const locale = env.locale || "en";
  const candidates: unknown[] = [];
  const d = dicts as Record<string, unknown>;
  if (d[locale] !== undefined) candidates.push(d[locale]);
  const base = locale.split(/[-_]/)[0];
  if (base !== locale && d[base] !== undefined) candidates.push(d[base]);
  if (d["en"] !== undefined) candidates.push(d["en"]);
  if (d["en.default"] !== undefined) candidates.push(d["en.default"]);
  candidates.push(d); // flat dictionary
  for (const c of candidates) {
    const v = getProp(c, key);
    if (v !== undefined) return v;
  }
  return undefined;
}

function interpolateTranslation(tpl: string, vars: Record<string, unknown>): string {
  return tpl.replace(/\{\{\s*([a-zA-Z_][a-zA-Z0-9_.]*)\s*\}\}/g, (_m, k: string) => {
    const v = getProp(vars, k);
    return v === undefined || v === null ? "" : escapeHtml(str(v));
  });
}

/** Default responsive srcset widths for image_tag. */
const SRCSET_WIDTHS = [360, 720, 1080, 1440];

function parseWidths(v: unknown): number[] | null {
  let list: unknown[] | null = null;
  if (typeof v === "string") list = v.split(",");
  else if (Array.isArray(v)) list = v;
  if (!list) return null;
  const out = [...new Set(list.map((x) => Math.trunc(Number(typeof x === "string" ? x.trim() : x))).filter((x) => Number.isFinite(x) && x > 0))].sort((a, b) => a - b);
  return out.length ? out : null;
}

/** Base URL for theme assets: routes.asset_base_url, store.asset_base_url, routes.assets_url, else "/assets". */
export function assetBase(env: { routes?: Record<string, unknown>; scope?: Record<string, unknown> }): string {
  const routes = env.routes ?? {};
  const store = env.scope && env.scope.store && typeof env.scope.store === "object" ? (env.scope.store as Record<string, unknown>) : {};
  for (const c of [routes.asset_base_url, store.asset_base_url, routes.assets_url]) {
    if (typeof c === "string" && c.trim()) return safeUrlValue(c.trim()).replace(/\/+$/, "") || "/assets";
  }
  return "/assets";
}


function isMetafieldLike(v: unknown): v is { value: unknown; type?: string; __metafield?: boolean } {
  if (!v || typeof v !== "object" || Array.isArray(v) || v instanceof SolidSafeHtml) return false;
  const o = v as Record<string, unknown>;
  return o.__metafield === true || ("value" in o && typeof o.type === "string");
}

function inferMetafieldType(val: unknown): string {
  if (Array.isArray(val)) return "list.single_line_text_field";
  if (typeof val === "boolean") return "boolean";
  if (typeof val === "number") return Number.isInteger(val) ? "number_integer" : "number_decimal";
  if (val && typeof val === "object") {
    const o = val as Record<string, unknown>;
    if ("unit" in o && ("value" in o || "amount" in o)) return "dimension";
    if ("amount" in o && "currency_code" in o) return "money";
    if ("scale_min" in o && "scale_max" in o) return "rating";
  }
  if (typeof val === "string") {
    if (val.includes("\n")) return "multi_line_text_field";
    if (/^https?:\/\//i.test(val)) return "url";
    if (/^#[0-9a-f]{3,8}$/i.test(val)) return "color";
  }
  return "single_line_text_field";
}

function extractRichTextPlain(node: unknown): string {
  if (node === null || node === undefined) return "";
  if (typeof node === "string") return node.replace(/<[^>]*>/g, "");
  if (Array.isArray(node)) return node.map(extractRichTextPlain).filter(Boolean).join(" ");
  if (typeof node === "object") {
    const o = node as Record<string, unknown>;
    if (typeof o.value === "string") return o.value;
    if (Array.isArray(o.children)) {
      const sep = o.type === "root" || o.type === "list" ? "\n" : "";
      return o.children.map(extractRichTextPlain).join(sep);
    }
  }
  return "";
}

function renderRichTextSafeHtml(node: unknown): string {
  if (node === null || node === undefined) return "";
  if (typeof node === "string") return "<p>" + escapeHtml(node).replace(/\r?\n/g, "<br>") + "</p>";
  if (Array.isArray(node)) return node.map(renderRichTextSafeHtml).join("");
  if (typeof node === "object") {
    const o = node as Record<string, unknown>;
    if (o.type === "text" && typeof o.value === "string") {
      let t = escapeHtml(o.value);
      if (o.bold) t = "<strong>" + t + "</strong>";
      if (o.italic) t = "<em>" + t + "</em>";
      return t;
    }
    const inner = Array.isArray(o.children) ? o.children.map(renderRichTextSafeHtml).join("") : "";
    switch (o.type) {
      case "root": return inner;
      case "paragraph": return "<p>" + inner + "</p>";
      case "heading": {
        const lvl = Math.min(6, Math.max(1, Math.trunc(Number(o.level) || 2)));
        return "<h" + lvl + ">" + inner + "</h" + lvl + ">";
      }
      case "list": {
        const tag = o.listType === "ordered" ? "ol" : "ul";
        return "<" + tag + ">" + inner + "</" + tag + ">";
      }
      case "list-item": return "<li>" + inner + "</li>";
      case "link": {
        const href = safeUrlValue(typeof o.url === "string" ? o.url : "");
        if (!href) return inner;
        return '<a href="' + escapeAttrValue(href) + '">' + inner + "</a>";
      }
      default: return inner;
    }
  }
  return "";
}

function formatMetafieldTextValue(raw: unknown, mfType?: string, field?: string): string {
  if (raw === null || raw === undefined) return "";
  let val: unknown = raw;
  let type = mfType ?? "";
  if (isMetafieldLike(raw)) {
    val = raw.value;
    type = typeof raw.type === "string" ? raw.type : type;
  }
  if (val === null || val === undefined) return "";
  if (field && val && typeof val === "object" && !Array.isArray(val)) {
    const picked = getProp(val, field);
    return formatMetafieldTextValue(picked);
  }
  if (Array.isArray(val)) {
    const itemType = type.startsWith("list.") ? type.slice(5) : "";
    return val.map((item) => formatMetafieldTextValue(item, itemType)).filter((s) => s !== "").join(", ");
  }
  if (type === "rich_text_field") {
    if (typeof val === "string") {
      try {
        const parsed = JSON.parse(val);
        if (parsed && typeof parsed === "object") return extractRichTextPlain(parsed).trim();
      } catch { /* plain text */ }
      return val.replace(/<[^>]*>/g, "");
    }
    return extractRichTextPlain(val).trim();
  }
  if (typeof val === "object") {
    const o = val as Record<string, unknown>;
    if ("unit" in o && ("value" in o || "amount" in o)) {
      const num = o.value ?? o.amount;
      return String(num ?? "") + " " + String(o.unit ?? "");
    }
    if ("amount" in o && "currency_code" in o) {
      return String(o.amount ?? "") + " " + String(o.currency_code ?? "");
    }
    if ("value" in o && "scale_max" in o) {
      return String(o.value ?? "");
    }
    if (typeof o.title === "string") return o.title;
    if (typeof o.name === "string") return o.name;
    if (typeof o.handle === "string") return o.handle;
    return "";
  }
  return String(val);
}

function formatMetafieldTagHtml(raw: unknown, mfType?: string, field?: string, extraClass?: string): SolidSafeHtml | string {
  if (raw === null || raw === undefined) return "";
  let val: unknown = raw;
  let type = mfType ?? "";
  if (isMetafieldLike(raw)) {
    val = raw.value;
    type = typeof raw.type === "string" && raw.type ? raw.type : type;
  }
  if (val === null || val === undefined || val === "") return "";
  if (field && val && typeof val === "object" && !Array.isArray(val)) {
    const picked = getProp(val, field);
    return formatMetafieldTagHtml(picked, undefined, undefined, extraClass);
  }
  if (!type) type = inferMetafieldType(val);
  const safeType = type.replace(/[^a-zA-Z0-9._-]/g, "");
  const clsAttr = (base: string) => escapeAttrValue(extraClass ? base + " " + extraClass : base);

  if (Array.isArray(val)) {
    if (val.length === 0) return "";
    const itemType = safeType.startsWith("list.") ? safeType.slice(5) : "";
    const lis = val.map((item) => {
      const inner = formatMetafieldTagHtml(item, itemType);
      const html = inner instanceof SolidSafeHtml ? inner.html : escapeHtml(String(inner));
      return "<li>" + html + "</li>";
    }).join("");
    const ulCls = safeType.startsWith("list.") ? "metafield-" + safeType.replace(/\./g, "-") : "metafield-list";
    return safe('<ul class="' + clsAttr(ulCls) + '">' + lis + "</ul>");
  }

  if (safeType === "multi_line_text_field") {
    const html = escapeHtml(String(val)).replace(/\r?\n/g, "<br>");
    return safe('<span class="' + clsAttr("metafield-multi_line_text_field") + '">' + html + "</span>");
  }

  if (safeType === "rich_text_field") {
    let parsed: unknown = val;
    if (typeof val === "string") {
      try {
        const j = JSON.parse(val);
        if (j && typeof j === "object") parsed = j;
      } catch { /* treat as plain text */ }
    }
    return safe('<div class="' + clsAttr("metafield-rich_text_field") + '">' + renderRichTextSafeHtml(parsed) + "</div>");
  }

  if (safeType === "url") {
    const urlStr = String(val);
    const safeHref = safeUrlValue(urlStr);
    if (!safeHref) return "";
    return safe('<a class="' + clsAttr("metafield-url") + '" href="' + escapeAttrValue(safeHref) + '">' + escapeHtml(safeHref) + "</a>");
  }

  if (safeType === "date" || safeType === "date_time") {
    const s = String(val);
    return safe('<time class="' + clsAttr("metafield-" + safeType) + '" datetime="' + escapeAttrValue(s) + '">' + escapeHtml(s) + "</time>");
  }

  if (val && typeof val === "object") {
    const o = val as Record<string, unknown>;
    if ("unit" in o && ("value" in o || "amount" in o)) {
      const vStr = escapeHtml(String(o.value ?? o.amount ?? ""));
      const uStr = escapeHtml(String(o.unit ?? ""));
      return safe(
        '<span class="' + clsAttr("metafield-" + safeType) + '">' +
        '<span class="metafield-' + escapeAttrValue(safeType) + '-value">' + vStr + "</span> " +
        '<span class="metafield-' + escapeAttrValue(safeType) + '-unit">' + uStr + "</span></span>"
      );
    }
    if ("amount" in o && "currency_code" in o) {
      return safe('<span class="' + clsAttr("metafield-money") + '">' + escapeHtml(String(o.amount ?? "") + " " + String(o.currency_code ?? "")) + "</span>");
    }
    if ("value" in o && "scale_max" in o) {
      return safe('<span class="' + clsAttr("metafield-rating") + '">' + escapeHtml(String(o.value ?? "")) + "</span>");
    }
    const fallbackText = formatMetafieldTextValue(val, safeType);
    if (!fallbackText) return "";
    return safe('<span class="' + clsAttr("metafield-" + safeType) + '">' + escapeHtml(fallbackText) + "</span>");
  }

  return safe('<span class="' + clsAttr("metafield-" + safeType) + '">' + escapeHtml(String(val)) + "</span>");
}

export function applySolidFilter(name: string, val: unknown, args: unknown[], env: FilterEnv, namedArgs?: Record<string, unknown>): unknown {
  const n = namedArgs;
  const a0 = args[0];
  if (name === "upcase") name = "upper";
  else if (name === "downcase") name = "lower";
  // Legacy Liquid asset filter name, kept working for migrated themes.
  else if (name === LEGACY_STOREFRONT_ASSET_FILTER) name = "storefront_asset_url";
  else if (name === LEGACY_STOREFRONT_ASSET_FILTER) name = "storefront_asset_url";
  const extended = Object.prototype.hasOwnProperty.call(EXTENDED_FILTERS, name) ? EXTENDED_FILTERS[name] : undefined;
  if (extended) return extended(val, args, env, n);
  switch (name) {
    // ---------------- Math ----------------
    case "plus": return toNum(val) + toNum(a0);
    case "minus": return toNum(val) - toNum(a0);
    case "times": return toNum(val) * toNum(a0);
    case "divided_by": {
      const d = toNum(a0);
      if (d === 0) return 0;
      return toNum(val) / d;
    }
    case "modulo": {
      const d = toNum(a0);
      return d === 0 ? 0 : toNum(val) % d;
    }
    case "round": {
      const p = a0 === undefined ? 0 : Math.max(0, Math.trunc(toNum(a0)));
      const f = Math.pow(10, p);
      return Math.round((toNum(val) + Number.EPSILON) * f) / f;
    }
    case "ceil": return Math.ceil(toNum(val));
    case "floor": return Math.floor(toNum(val));
    case "abs": return Math.abs(toNum(val));
    case "at_least": return Math.max(toNum(val), toNum(a0));
    case "at_most": return Math.min(toNum(val), toNum(a0));
    case "percent_of": {
      const total = toNum(a0);
      return total === 0 ? 0 : Math.round((toNum(val) / total) * 10000) / 100;
    }
    case "discount_percent": {
      const compare = toNum(a0);
      const price = toNum(val);
      if (compare <= 0 || price >= compare) return 0;
      return Math.round(((compare - price) / compare) * 100);
    }

    // ---------------- String ----------------
    case "upper": return val === null || val === undefined ? "" : String(val).toUpperCase();
    case "lower": return val === null || val === undefined ? "" : String(val).toLowerCase();
    case "capitalize": {
      const s = str(val);
      return s.length ? s.charAt(0).toUpperCase() + s.slice(1) : "";
    }
    case "titlecase":
      return str(val).replace(/\S+/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
    case "trim":
    case "strip":
      return val === null || val === undefined ? "" : String(val).trim();
    case "lstrip": return val === null || val === undefined ? "" : String(val).replace(/^\s+/, "");
    case "rstrip": return val === null || val === undefined ? "" : String(val).replace(/\s+$/, "");
    case "append": return str(val) + str(a0);
    case "prepend": return str(a0) + str(val);
    case "replace": return str(val).split(str(a0)).join(str(args[1]));
    case "replace_first": {
      const s = str(val);
      const needle = str(a0);
      const i = needle ? s.indexOf(needle) : -1;
      return i < 0 ? s : s.slice(0, i) + str(args[1]) + s.slice(i + needle.length);
    }
    case "remove": return str(val).split(str(a0)).join("");
    case "remove_first": {
      const s = str(val);
      const needle = str(a0);
      const i = needle ? s.indexOf(needle) : -1;
      return i < 0 ? s : s.slice(0, i) + s.slice(i + needle.length);
    }
    case "split": {
      const s = str(val);
      const sep = a0 === undefined ? " " : str(a0);
      return sep === "" ? Array.from(s) : s.split(sep);
    }
    case "slice": {
      const start = Math.trunc(toNum(a0));
      const len = args[1] === undefined ? undefined : Math.trunc(toNum(args[1]));
      if (Array.isArray(val)) {
        const s = start < 0 ? Math.max(0, val.length + start) : start;
        return len === undefined ? val.slice(s) : val.slice(s, s + Math.max(0, len));
      }
      const s0 = str(val);
      const s = start < 0 ? Math.max(0, s0.length + start) : start;
      return len === undefined ? s0.slice(s) : s0.slice(s, s + Math.max(0, len));
    }
    case "truncate": {
      const s = str(val);
      const len = a0 === undefined ? 50 : Math.trunc(toNum(a0));
      const ell = args[1] === undefined ? "..." : str(args[1]);
      if (s.length <= len) return s;
      return s.slice(0, Math.max(0, len - ell.length)) + ell;
    }
    case "truncatewords": {
      const words = str(val).trim().split(/\s+/).filter(Boolean);
      const count = a0 === undefined ? 15 : Math.trunc(toNum(a0));
      const ell = args[1] === undefined ? "..." : str(args[1]);
      if (words.length <= count) return words.join(" ");
      return words.slice(0, Math.max(0, count)).join(" ") + ell;
    }
    case "strip_html":
      return str(val).replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<style[\s\S]*?<\/style>/gi, "").replace(/<!--[\s\S]*?-->/g, "").replace(/<[^>]*>/g, "");
    case "newline_to_br":
      return safe(escapeHtml(str(val)).replace(/\r?\n/g, "<br />\n"));
    case "handleize":
    case "handle":
      return str(val).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    case "pluralize": {
      const count = toNum(val);
      const one = a0 === undefined ? "" : str(a0);
      const other = args[1] === undefined ? one + "s" : str(args[1]);
      return count === 1 ? one : other;
    }
    case "escape":
    case "escape_once":
      return safe(escapeHtml(str(val)));
    case "url_encode": return val === null || val === undefined ? "" : encodeURIComponent(String(val));
    case "url_decode": {
      if (val === null || val === undefined) return "";
      try { return decodeURIComponent(String(val).replace(/\+/g, " ")); } catch { return String(val); }
    }

    // ---------------- Array / collection ----------------
    case "length":
    case "size":
      if (typeof val === "string" || Array.isArray(val)) return val.length;
      if (val && typeof val === "object") return Object.keys(val).length;
      return 0;
    case "first": {
      if (typeof val === "string") return val.charAt(0);
      const arr = Array.isArray(val) ? val : null;
      return arr && arr.length ? arr[0] : null;
    }
    case "last": {
      if (typeof val === "string") return val.charAt(val.length - 1);
      const arr = Array.isArray(val) ? val : null;
      return arr && arr.length ? arr[arr.length - 1] : null;
    }
    case "join": {
      const sep = a0 === undefined ? " " : str(a0);
      return toArray(val).map(str).join(sep);
    }
    case "reverse": {
      if (typeof val === "string") return Array.from(val).reverse().join("");
      return toArray(val).slice().reverse();
    }
    case "sort": {
      const arr = toArray(val).slice();
      if (a0 !== undefined && str(a0)) {
        const prop = str(a0);
        return arr.sort((x, y) => cmpValues(getProp(x, prop), getProp(y, prop)));
      }
      return arr.sort((x, y) => {
        const xs = str(x), ys = str(y);
        return xs < ys ? -1 : xs > ys ? 1 : 0;
      });
    }
    case "sort_by": {
      const prop = str(a0);
      const dir = str(args[1]).toLowerCase() === "desc" || (n && str(n.order).toLowerCase() === "desc") ? -1 : 1;
      return toArray(val).slice().sort((x, y) => dir * cmpValues(getProp(x, prop), getProp(y, prop)));
    }
    case "where": {
      const prop = str(a0);
      const hasExpected = args.length > 1 || (n && "value" in n);
      const expected = args.length > 1 ? args[1] : n?.value;
      return toArray(val).filter((item) => {
        const v = getProp(item, prop);
        if (!hasExpected) return !(v === null || v === undefined || v === false || v === "" || v === 0);
        return looseEq(v, expected);
      });
    }
    case "reject": {
      const prop = str(a0);
      const hasExpected = args.length > 1;
      const expected = args[1];
      return toArray(val).filter((item) => {
        const v = getProp(item, prop);
        if (!hasExpected) return v === null || v === undefined || v === false || v === "" || v === 0;
        return !looseEq(v, expected);
      });
    }
    case "map": {
      const prop = str(a0);
      return toArray(val).map((item) => getProp(item, prop));
    }
    case "uniq": {
      const seen = new Set<string>();
      const out: unknown[] = [];
      for (const item of toArray(val)) {
        const k = typeof item === "object" && item !== null ? JSON.stringify(item) : typeof item + ":" + String(item);
        if (!seen.has(k)) { seen.add(k); out.push(item); }
      }
      return out;
    }
    case "compact":
      return toArray(val).filter((x) => x !== null && x !== undefined);
    case "concat": {
      const other = Array.isArray(a0) ? a0 : a0 === undefined || a0 === null ? [] : [a0];
      return [...toArray(val), ...other];
    }
    case "sum": {
      const prop = a0 === undefined ? "" : str(a0);
      let total = 0;
      for (const item of toArray(val)) total += toNum(prop ? getProp(item, prop) : item);
      return total;
    }
    case "group_by": {
      const prop = str(a0);
      const groups = new Map<string, unknown[]>();
      for (const item of toArray(val)) {
        const k = str(getProp(item, prop));
        if (DANGEROUS.has(k)) continue;
        if (!groups.has(k)) groups.set(k, []);
        groups.get(k)!.push(item);
      }
      const out: { name: string; items: unknown[]; size: number }[] = [];
      for (const [k, items] of groups) out.push({ name: k, items, size: items.length });
      return out;
    }
    case "limit": {
      const count = Math.max(0, Math.trunc(toNum(a0)));
      return toArray(val).slice(0, count);
    }
    case "offset": {
      const count = Math.max(0, Math.trunc(toNum(a0)));
      return toArray(val).slice(count);
    }

    // ---------------- Commerce, i18n & media ----------------
    case "money":
      return formatSolidMoney(val, typeof a0 === "string" && a0 ? a0 : env.currency, false);
    case "money_with_currency":
      return formatSolidMoney(val, typeof a0 === "string" && a0 ? a0 : env.currency, true);
    case "money_without_trailing_zeros":
      return formatSolidMoney(val, typeof a0 === "string" && a0 ? a0 : env.currency, false, true);
    case "weight_with_unit": {
      const unit = typeof a0 === "string" && a0 ? a0 : "kg";
      const num = toNum(val);
      return String(Math.round(num * 1000) / 1000) + " " + unit;
    }
    case "date": {
      const fmt = typeof a0 === "string" && a0.length > 0 ? a0 : "YYYY-MM-DD";
      return formatSolidDate(val, fmt);
    }
    case "time_ago": {
      if (val === null || val === undefined || val === "") return "";
      const d = val instanceof Date ? val : typeof val === "number" ? new Date(val) : new Date(String(val));
      if (Number.isNaN(d.getTime())) return "";
      const now = env.now ?? Date.now();
      const diff = Math.round((now - d.getTime()) / 1000);
      const future = diff < 0;
      const s = Math.abs(diff);
      const units: [number, string][] = [[31536000, "year"], [2592000, "month"], [604800, "week"], [86400, "day"], [3600, "hour"], [60, "minute"]];
      if (s < 45) return "just now";
      for (const [secs, label] of units) {
        if (s >= secs || label === "minute") {
          const c = Math.max(1, Math.floor(s / secs));
          const txt = c + " " + label + (c === 1 ? "" : "s");
          return future ? "in " + txt : txt + " ago";
        }
      }
      return "";
    }
    case "json":
      try { return JSON.stringify(val ?? null); } catch { return "null"; }
    case "default": {
      const empty = val === null || val === undefined || val === "" || val === false || (Array.isArray(val) && val.length === 0);
      const allowFalse = n && n.allow_false === true;
      if (allowFalse && val === false) return val;
      return empty ? (a0 ?? "") : val;
    }
    case "t":
    case "translate": {
      const key = str(val);
      const vars: Record<string, unknown> = { ...(n ?? {}) };
      let found = lookupTranslation(env, key);
      if (found && typeof found === "object" && !Array.isArray(found)) {
        const obj = found as Record<string, unknown>;
        const count = vars.count;
        if (count !== undefined) {
          const c = toNum(count);
          const cat = c === 0 && obj.zero !== undefined ? "zero" : c === 1 ? "one" : "other";
          found = obj[cat] ?? obj.other ?? obj.one;
        } else {
          found = obj.other ?? obj.one;
        }
      }
      if (found === undefined || typeof found !== "string") {
        return "translation missing: " + key;
      }
      return safe(interpolateTranslation(found, vars));
    }
    case "image_url": {
      let url = "";
      if (typeof val === "string") url = val;
      else if (val && typeof val === "object") {
        const o = val as Record<string, unknown>;
        url = typeof o.src === "string" ? o.src : typeof o.url === "string" ? o.url : "";
      }
      if (!url) return "";
      url = safeUrlValue(url);
      const params: Record<string, unknown> = {};
      const width = named(args, n, 0, "width");
      const height = named(args, n, 1, "height");
      if (width !== undefined) params.width = Math.max(1, Math.trunc(toNum(width)));
      if (height !== undefined) params.height = Math.max(1, Math.trunc(toNum(height)));
      // Positional order: width, height, format, crop (named arguments win).
      const format = named(args, n, 2, "format");
      const crop = named(args, n, 3, "crop");
      if (crop !== undefined && crop !== null && crop !== "") params.crop = encodeURIComponent(str(crop));
      if (format !== undefined && format !== null && format !== "") params.format = encodeURIComponent(str(format));
      if (n) {
        for (const k of ["quality", "pad_color"]) {
          if (n[k] !== undefined && n[k] !== null && n[k] !== "") params[k] = encodeURIComponent(str(n[k]));
        }
      }
      return withParams(url, params);
    }
    case "image_tag": {
      let url = "";
      let altDefault = "";
      let w0: unknown;
      let h0: unknown;
      if (typeof val === "string") url = val;
      else if (val && typeof val === "object") {
        const o = val as Record<string, unknown>;
        url = typeof o.src === "string" ? o.src : typeof o.url === "string" ? o.url : "";
        altDefault = typeof o.alt === "string" ? o.alt : "";
        w0 = o.width;
        h0 = o.height;
      }
      if (!url) return "";
      url = safeUrlValue(url);
      const width = named(args, n, 0, "width") ?? w0;
      const height = n?.height ?? h0;
      const alt = n?.alt !== undefined ? str(n.alt) : altDefault;
      const sizes = n?.sizes !== undefined ? str(n.sizes) : "100vw";
      const loading = n?.loading !== undefined ? str(n.loading) : "lazy";
      const decoding = n?.decoding !== undefined ? str(n.decoding) : "async";
      const cls = n?.class !== undefined ? str(n.class) : "";
      const fmtParams: Record<string, unknown> = {};
      if (n?.format) fmtParams.format = encodeURIComponent(str(n.format));
      if (n?.quality) fmtParams.quality = encodeURIComponent(str(n.quality));
      if (n?.crop) fmtParams.crop = encodeURIComponent(str(n.crop));
      const widths = parseWidths(n?.widths) ?? SRCSET_WIDTHS;
      const maxW = width !== undefined ? Math.trunc(toNum(width)) : Infinity;
      const srcW = Number.isFinite(maxW) ? maxW : 1080;
      const src = withParams(url, { width: srcW, ...fmtParams });
      const set = widths.filter((w) => w <= maxW || !Number.isFinite(maxW));
      if (Number.isFinite(maxW) && !set.includes(maxW)) set.push(maxW);
      const srcset = set.map((w) => withParams(url, { width: w, ...fmtParams }) + " " + w + "w").join(", ");
      let html = '<img src="' + escapeAttrValue(src) + '" srcset="' + escapeAttrValue(srcset) + '" sizes="' + escapeAttrValue(sizes) + '"';
      if (width !== undefined && Number.isFinite(toNum(width))) html += ' width="' + Math.trunc(toNum(width)) + '"';
      if (height !== undefined && Number.isFinite(toNum(height))) html += ' height="' + Math.trunc(toNum(height)) + '"';
      html += ' loading="' + escapeAttrValue(loading === "eager" ? "eager" : "lazy") + '" decoding="' + escapeAttrValue(["async", "sync", "auto"].includes(decoding) ? decoding : "async") + '"';
      if (cls) html += ' class="' + escapeAttrValue(cls) + '"';
      html += ' alt="' + escapeAttrValue(alt) + '">';
      return safe(html);
    }
    case "asset_url": {
      const s = str(val);
      if (!s) return "";
      if (!safeUrlValue(s)) return "";
      if (/^(https?:)?\/\//.test(s) || s.startsWith("/")) return safeUrlValue(s);
      return safeUrlValue(assetBase(env) + "/" + s.replace(/^\.?\//, "").replace(/^assets\//, ""));
    }
    case "stylesheet_tag": {
      const href = safeUrlValue(str(val));
      if (!href) return "";
      const media = n?.media ? ' media="' + escapeAttrValue(str(n.media)) + '"' : "";
      return safe('<link rel="stylesheet" href="' + escapeAttrValue(href) + '"' + media + ">");
    }
    case "script_tag": {
      const srcUrl = safeUrlValue(str(val));
      if (!srcUrl) return "";
      const defer = n && n.defer === false ? "" : " defer";
      return safe('<script src="' + escapeAttrValue(srcUrl) + '"' + defer + "><\/script>");
    }
    case "metafield_text": {
      const field = named(args, n, 0, "field");
      return formatMetafieldTextValue(val, undefined, field !== undefined ? str(field) : undefined);
    }
    case "metafield_tag": {
      const field = named(args, n, 0, "field");
      const extraClass = n?.class !== undefined ? str(n.class) : undefined;
      return formatMetafieldTagHtml(val, undefined, field !== undefined ? str(field) : undefined, extraClass);
    }
    default:
      return val;
  }
}
