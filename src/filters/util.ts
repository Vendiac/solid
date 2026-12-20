/** Shared helpers for the Vendiac Solid filter library. */

import { escapeHtml } from "../section.js";
import { SolidSafeHtml } from "./safe-html.js";

export interface FilterEnv {
  currency: string;
  locale: string;
  /** locales dictionary: { en: {...} } or a flat dictionary for the active locale. */
  locales?: Record<string, unknown>;
  /** routes object (used by asset_url etc.). */
  routes?: Record<string, unknown>;
  /** Current time for time_ago (ms). */
  now?: number;
  scope?: Record<string, unknown>;
}

export type NamedArgs = Record<string, unknown> | undefined;

export const FILTER_DANGEROUS_KEYS = new Set(["__proto__", "prototype", "constructor"]);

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

export function isMetafieldLike(v: unknown): v is { value: unknown; type?: string; __metafield?: boolean } {
  if (!v || typeof v !== "object" || Array.isArray(v) || v instanceof SolidSafeHtml) return false;
  const o = v as Record<string, unknown>;
  return o.__metafield === true || ("value" in o && typeof o.type === "string");
}

export const str = (v: unknown): string => {
  if (v === null || v === undefined) return "";
  if (v instanceof SolidSafeHtml) return v.html;
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (Array.isArray(v)) return v.map(str).join("");
  if (isMetafieldLike(v)) {
    const inner = (v as { value: unknown }).value;
    return inner === v ? "" : str(inner);
  }
  return "";
};

export function toArray(v: unknown): unknown[] {
  if (Array.isArray(v)) return v;
  if (v === null || v === undefined) return [];
  if (typeof v === "object") return Object.values(v as Record<string, unknown>);
  return [v];
}

export function isRecord(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v) && !(v instanceof SolidSafeHtml);
}

export function rec(v: unknown): Record<string, unknown> {
  return isRecord(v) ? v : {};
}

export function own(o: unknown, k: string): unknown {
  if (!isRecord(o) || FILTER_DANGEROUS_KEYS.has(k)) return undefined;
  return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined;
}

/** Reads a dotted property path safely (no prototype access). */
export function getProp(obj: unknown, path: string): unknown {
  if (!path) return obj;
  let cur = obj;
  for (const seg of path.split(".")) {
    if (cur === null || cur === undefined) return undefined;
    if (FILTER_DANGEROUS_KEYS.has(seg)) return undefined;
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

export function cmpValues(a: unknown, b: unknown): number {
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

export function looseEq(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a == null && b == null) return true;
  if (typeof a === "number" && typeof b === "string" && b.trim() !== "") return a === Number(b);
  if (typeof b === "number" && typeof a === "string" && a.trim() !== "") return b === Number(a);
  return false;
}

export const escapeAttrValue = (v: string): string => escapeHtml(v);
export { escapeHtml };

export function safeUrlValue(v: string): string {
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

/** Named argument wins over the positional argument at `index`. */
export function named(args: unknown[], n: NamedArgs, index: number, name: string): unknown {
  if (n && Object.prototype.hasOwnProperty.call(n, name)) return n[name];
  return args[index];
}

export function namedOnly(n: NamedArgs, name: string): unknown {
  if (n && Object.prototype.hasOwnProperty.call(n, name)) return n[name];
  return undefined;
}

export function truthy(v: unknown): boolean {
  return !(v === null || v === undefined || v === false || v === "" || (typeof v === "number" && Number.isNaN(v)));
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

export function routeOf(env: FilterEnv, key: string, fallback: string): string {
  const r = env.routes ?? {};
  const v = r[key];
  return typeof v === "string" && v ? v : fallback;
}

export function scopeOf(env: FilterEnv): Record<string, unknown> {
  return env.scope ?? {};
}

export function storeOf(env: FilterEnv): Record<string, unknown> {
  return rec(scopeOf(env).store);
}

export function shopOf(env: FilterEnv): Record<string, unknown> {
  const s = scopeOf(env);
  return isRecord(s.shop) ? s.shop : rec(s.store);
}

/** Serializes a value for JSON output embedded in HTML (escapes <, >, & so it cannot close a <script>). */
export function jsonForHtml(v: unknown): string {
  let s: string;
  try { s = JSON.stringify(v ?? null); } catch { s = "null"; }
  if (s === undefined) s = "null";
  return s.replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}

export function clampInt(v: unknown, min: number, max: number, dflt: number): number {
  if (v === undefined || v === null || v === "") return dflt;
  const n = Math.trunc(toNum(v));
  if (!Number.isFinite(n)) return dflt;
  return Math.min(max, Math.max(min, n));
}

/** Renders HTML attributes from named args, skipping managed ones. Boolean true -> bare attribute. */
export function attrsFromNamed(n: NamedArgs, skip: Set<string>): string {
  if (!n) return "";
  let out = "";
  for (const [k, v] of Object.entries(n)) {
    if (skip.has(k) || FILTER_DANGEROUS_KEYS.has(k)) continue;
    if (!/^[a-zA-Z_:][a-zA-Z0-9_:.-]*$/.test(k)) continue;
    if (/^on/i.test(k)) continue;
    if (v === false || v === null || v === undefined) continue;
    const name = k.replace(/_/g, "-");
    if (v === true) { out += " " + name; continue; }
    let val = str(v);
    if (/^(href|src|action|poster|formaction)$/i.test(name)) val = safeUrlValue(val);
    out += " " + name + '="' + escapeAttrValue(val) + '"';
  }
  return out;
}

const ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0", copy: "\u00a9", reg: "\u00ae", trade: "\u2122",
  hellip: "\u2026", mdash: "\u2014", ndash: "\u2013", lsquo: "\u2018", rsquo: "\u2019", ldquo: "\u201c", rdquo: "\u201d",
  bull: "\u2022", middot: "\u00b7", euro: "\u20ac", pound: "\u00a3", yen: "\u00a5", cent: "\u00a2", times: "\u00d7",
  divide: "\u00f7", deg: "\u00b0", laquo: "\u00ab", raquo: "\u00bb", sbquo: "\u201a", bdquo: "\u201e", dagger: "\u2020",
  permil: "\u2030", prime: "\u2032", larr: "\u2190", rarr: "\u2192", harr: "\u2194", hearts: "\u2665", check: "\u2713",
};

export function decodeHtmlEntities(s: string): string {
  return s.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z][a-zA-Z0-9]*);/g, (m, body: string) => {
    if (body[0] === "#") {
      const cp = body[1] === "x" || body[1] === "X" ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      if (!Number.isFinite(cp) || cp <= 0 || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) return m;
      return String.fromCodePoint(cp);
    }
    return Object.prototype.hasOwnProperty.call(ENTITIES, body) ? ENTITIES[body] : m;
  });
}

export function stripHtmlTags(s: string): string {
  return s.replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<style[\s\S]*?<\/style>/gi, "").replace(/<!--[\s\S]*?-->/g, "").replace(/<[^>]*>/g, "");
}

/** Image source resolution shared by image filters: string, image object, product/collection/article/line_item/variant. */
export function imageSrcOf(val: unknown): { url: string; alt: string; width?: number; height?: number } {
  if (typeof val === "string") return { url: val, alt: "" };
  if (!isRecord(val)) return { url: "", alt: "" };
  const o = val;
  const resource = Array.isArray(o.variants) || typeof o.vendor === "string" || typeof o.handle === "string" || "products_count" in o || "published_at" in o || "author" in o || "product_id" in o;
  const pick = (x: unknown): string => {
    if (typeof x === "string") return x;
    if (isRecord(x)) {
      if (typeof x.src === "string") return x.src;
      if (typeof x.url === "string") return x.url;
    }
    return "";
  };
  let url = pick(o.src) || (resource ? "" : pick(o.url));
  let imgObj: Record<string, unknown> | null = isRecord(o.src) ? o.src : null;
  if (!url) {
    for (const k of ["featured_image", "image", "featured_media", "preview_image"]) {
      const c = o[k];
      const u = pick(c);
      if (u) { url = u; imgObj = isRecord(c) ? (isRecord(c.preview_image) ? c.preview_image : c) : null; break; }
    }
  }
  if (!url && Array.isArray(o.images) && o.images.length) {
    url = pick(o.images[0]);
    imgObj = isRecord(o.images[0]) ? o.images[0] : null;
  }
  const src = imgObj ?? o;
  const alt = typeof o.alt === "string" ? o.alt : typeof src.alt === "string" ? src.alt : typeof o.title === "string" ? o.title : "";
  const width = typeof src.width === "number" ? src.width : undefined;
  const height = typeof src.height === "number" ? src.height : undefined;
  return { url, alt, width, height };
}
