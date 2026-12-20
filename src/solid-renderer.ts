/** Vendiac Solid 1.0 SSR renderer: executes immutable CompiledSolid ASTs with strict XSS & CSP safety. */

import { escapeHtml } from "./section.js";
import { scopeSectionCss, cssEscapeSectionId } from "./solid-css.js";
import { compileSolid, isDangerousUrl, isDangerousUrlAttr, normalizeComponentName } from "./solid-compiler.js";
import {
  MAX_IMPORT_DEPTH,
  MAX_LOOP_ITERATIONS,
  type AppBlockInput,
  type CompiledSolid,
  type RenderContext,
  type SolidExpr,
  type SolidNode,
  type SolidPathSegment,
  type SolidAppBlockDefinition,
} from "./solid-types.js";
import { resolveSolidSettings } from "./solid-settings.js";
import { applySolidFilter, isSafeHtml, toNum, withParams } from "./solid-filters.js";
import { buildExtendedObjectsScope, buildForloop } from "./objects/index.js";
import { FORM_TYPES } from "./solid-compiler.js";

const RENDER_URL_ATTRS = new Set([
  "href", "src", "action", "formaction", "poster", "xlink:href", "srcdoc",
  "srcset", "imagesrcset", "ping", "cite", "background", "data",
]);

const BOOLEAN_ATTRS = new Set([
  "disabled", "checked", "selected", "readonly", "required", "multiple",
  "hidden", "open", "autofocus", "autoplay", "controls", "loop", "muted",
  "novalidate", "defer", "async", "ismap",
]);

const ZERO_DECIMAL_CURRENCIES = new Set(["JPY", "KRW", "VND"]);

const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: "$",
  THB: "฿",
  EUR: "€",
  GBP: "£",
  JPY: "¥",
  CNY: "¥",
  KRW: "₩",
  VND: "₫",
  SGD: "S$",
  AUD: "A$",
  CAD: "CA$",
  HKD: "HK$",
};

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function formatNumberWithCommas(absValue: number, decimals: number): string {
  const fixed = absValue.toFixed(decimals);
  const parts = fixed.split(".");
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return parts.length > 1 ? parts[0] + "." + parts[1] : parts[0];
}

function formatSolidMoney(raw: unknown, currencyCode: string, withCurrency: boolean): string {
  const cur = (currencyCode || "USD").toUpperCase();
  const num = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(num)) return "";
  const zeroDec = ZERO_DECIMAL_CURRENCIES.has(cur);
  // Integer inputs are treated as minor units (cents) unless zero-decimal currency; floats with fraction are major units.
  const major = zeroDec ? num : (Number.isInteger(num) ? num / 100 : num);
  const sign = major < 0 ? "-" : "";
  const formatted = formatNumberWithCommas(Math.abs(major), zeroDec ? 0 : 2);
  const sym = CURRENCY_SYMBOLS[cur];
  const base = sym ? `${sign}${sym}${formatted}` : `${sign}${cur} ${formatted}`;
  return withCurrency ? `${base} ${cur}` : base;
}

function formatSolidDate(raw: unknown, fmt: string): string {
  if (raw === null || raw === undefined || raw === "") return "";
  const d = raw instanceof Date ? raw : new Date(typeof raw === "number" ? raw : String(raw));
  if (Number.isNaN(d.getTime())) return String(raw);
  const pad = (n: number) => String(n).padStart(2, "0");
  const yyyy = String(d.getUTCFullYear());
  const mm = pad(d.getUTCMonth() + 1);
  const dd = pad(d.getUTCDate());
  const hh = pad(d.getUTCHours());
  const mi = pad(d.getUTCMinutes());
  const ss = pad(d.getUTCSeconds());
  return fmt
    .replace(/YYYY/g, yyyy)
    .replace(/MMMM/g, MONTHS_LONG[d.getUTCMonth()])
    .replace(/MMM/g, MONTHS_SHORT[d.getUTCMonth()])
    .replace(/MM/g, mm)
    .replace(/DD/g, dd)
    .replace(/HH/g, hh)
    .replace(/mm/g, mi)
    .replace(/ss/g, ss);
}

/** Elements removed from app block HTML together with their content. */
const APP_BLOCK_DROP_WITH_BODY = new Set([
  "script", "iframe", "object", "embed", "style", "template", "noscript", "svg", "math",
  "textarea", "title", "xmp", "noembed", "noframes", "frameset", "frame", "applet", "portal",
]);
/** Elements removed from app block HTML (tag only; they never carry safe content). */
const APP_BLOCK_DROP_TAG = new Set(["link", "meta", "base", "head", "html", "body", "xml", "plaintext"]);
const APP_BLOCK_VOID = new Set([
  "area", "br", "col", "hr", "img", "input", "param", "source", "track", "wbr",
]);
const APP_BLOCK_KNOWN = new Set([
  "a", "abbr", "address", "article", "aside", "b", "bdi", "bdo", "blockquote", "br", "button", "caption",
  "cite", "code", "col", "colgroup", "data", "dd", "del", "details", "dfn", "dialog", "div", "dl", "dt", "em",
  "fieldset", "figcaption", "figure", "footer", "form", "h1", "h2", "h3", "h4", "h5", "h6", "header", "hgroup",
  "hr", "i", "img", "input", "ins", "kbd", "label", "legend", "li", "main", "mark", "menu", "meter", "nav",
  "ol", "optgroup", "option", "output", "p", "picture", "pre", "progress", "q", "rp", "rt", "ruby", "s",
  "samp", "section", "select", "small", "source", "span", "strong", "sub", "summary", "sup", "table",
  "tbody", "td", "tfoot", "th", "thead", "time", "tr", "track", "u", "ul", "var", "wbr", "area",
]);
const APP_BLOCK_URL_ATTRS = new Set([
  "href", "src", "action", "formaction", "poster", "xlink:href", "srcdoc", "cite", "background",
  "data", "formaction", "imagesrcset", "srcset", "ping", "manifest",
]);
const APP_BLOCK_DROP_ATTRS = new Set(["srcdoc", "is", "xmlns", "slot", "part", "exportparts", "nonce"]);
const APP_BLOCK_MAX_BYTES = 64 * 1024;

function decodeEntitiesLite(v: string): string {
  return v
    .replace(/&#x([0-9a-f]+);?/gi, (_m, h: string) => { try { return String.fromCodePoint(parseInt(h, 16)); } catch { return ""; } })
    .replace(/&#([0-9]+);?/g, (_m, d: string) => { try { return String.fromCodePoint(parseInt(d, 10)); } catch { return ""; } })
    .replace(/&colon;/gi, ":")
    .replace(/&tab;|&newline;/gi, " ");
}

function dangerousAppUrl(v: string): boolean {
  const d = decodeEntitiesLite(v);
  if (isDangerousUrl(d)) return true;
  const cleaned = d.replace(/[\u0000-\u0020\u007f]+/g, "").toLowerCase();
  if (/^data:/i.test(cleaned) && !/^data:image\/(png|jpe?g|webp|gif|avif);/i.test(cleaned)) return true;
  return false;
}

function escapeAttr(v: string): string {
  return v.replace(/&(?!(?:[a-zA-Z][a-zA-Z0-9]{1,30}|#[0-9]{1,7}|#x[0-9a-fA-F]{1,6});)/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function sanitizeStyleValue(v: string): string | null {
  const d = decodeEntitiesLite(v).toLowerCase();
  if (/expression\s*\(|javascript:|vbscript:|behaviou?r\s*:|-moz-binding|@import|url\s*\(|[<>]/.test(d)) return null;
  if (/position\s*:\s*fixed/.test(d)) return null;
  return v;
}

function sanitizeAppAttrs(tag: string, raw: string): string {
  const out: string[] = [];
  const re = /([^\s"'<>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
  let m: RegExpExecArray | null;
  const seen = new Set<string>();
  while ((m = re.exec(raw)) !== null) {
    const name = m[1];
    const lower = name.toLowerCase();
    if (seen.has(lower)) continue;
    if (!/^[a-zA-Z_:][a-zA-Z0-9_:.\-]*$/.test(name)) continue;
    if (lower.startsWith("on") || APP_BLOCK_DROP_ATTRS.has(lower)) continue;
    if (lower.startsWith("data-vendiac-app") || lower === "data-app-block-id") continue;
    const hasValue = m[2] !== undefined || m[3] !== undefined || m[4] !== undefined;
    if (!hasValue) {
      seen.add(lower);
      out.push(" " + lower);
      continue;
    }
    let value = m[2] ?? m[3] ?? m[4] ?? "";
    if (APP_BLOCK_URL_ATTRS.has(lower)) {
      if (lower === "srcset" || lower === "imagesrcset") {
        const parts = value.split(",").map((x) => x.trim()).filter((x) => x && !dangerousAppUrl(x.split(/\s+/)[0]));
        value = parts.join(", ");
      } else if (dangerousAppUrl(value)) {
        value = "";
      }
      if (tag === "form" && (lower === "action") && /^\s*$/.test(value)) value = "";
    }
    if (lower === "style") {
      const st = sanitizeStyleValue(value);
      if (st === null) continue;
      value = st;
    }
    seen.add(lower);
    out.push(` ${lower}="${escapeAttr(value)}"`);
  }
  return out.join("");
}

/**
 * Sanitizes and confines third-party app block HTML: removes scripts, frames, styles, inline handlers and
 * dangerous URLs, drops stray or mismatched closing tags and closes every open tag, so a block can never
 * escape its `data-vendiac-app-block` wrapper or change the markup around it.
 */
export function confineAppBlockHtml(html: string): string {
  if (typeof html !== "string" || !html) return "";
  let src = html.length > APP_BLOCK_MAX_BYTES ? html.slice(0, APP_BLOCK_MAX_BYTES) : html;
  src = src.replace(/<!--[\s\S]*?(?:-->|$)/g, "");
  src = src.replace(/<![^>]*>?/g, "");
  src = src.replace(/<\?[^>]*>?/g, "");
  const out: string[] = [];
  const stack: string[] = [];
  let i = 0;
  const n = src.length;
  while (i < n) {
    const lt = src.indexOf("<".charAt(0), i);
    if (lt < 0) {
      out.push(escapeTextLoose(src.slice(i)));
      break;
    }
    if (lt > i) out.push(escapeTextLoose(src.slice(i, lt)));
    const next = src[lt + 1] ?? "";
    if (!/[a-zA-Z\/]/.test(next)) {
      out.push("&lt;");
      i = lt + 1;
      continue;
    }
    // find end of tag, honouring quoted attribute values
    let j = lt + 1;
    let q: string | null = null;
    while (j < n) {
      const c = src[j];
      if (q) {
        if (c === q) q = null;
      } else if (c === '"' || c === "'") {
        q = c;
      } else if (c === ">") {
        break;
      }
      j++;
    }
    if (j >= n) {
      // unterminated tag: drop it entirely
      break;
    }
    const inner = src.slice(lt + 1, j);
    i = j + 1;
    if (inner.startsWith("/")) {
      const name = inner.slice(1).trim().toLowerCase();
      if (APP_BLOCK_DROP_WITH_BODY.has(name)) continue;
      const at = stack.lastIndexOf(name);
      if (at < 0) continue; // stray closing tag: would escape the wrapper
      while (stack.length > at) {
        out.push("</" + stack.pop() + ">");
      }
      continue;
    }
    const mm = /^([a-zA-Z][a-zA-Z0-9\-]*)([\s\S]*?)(\/?)$/.exec(inner);
    if (!mm) continue;
    const tag = mm[1].toLowerCase();
    const selfClosed = mm[3] === "/";
    if (APP_BLOCK_DROP_WITH_BODY.has(tag)) {
      if (!selfClosed) {
        const closeRe = new RegExp("<\\/\\s*" + tag + "\\s*>", "i");
        const rest = src.slice(i);
        const cm = closeRe.exec(rest);
        i = cm ? i + cm.index + cm[0].length : n;
      }
      continue;
    }
    if (APP_BLOCK_DROP_TAG.has(tag)) continue;
    if (!APP_BLOCK_KNOWN.has(tag) && !tag.includes("-")) continue; // unknown HTML element: drop tag, keep text
    if (!APP_BLOCK_KNOWN.has(tag) && !/^[a-z][a-z0-9]*(-[a-z0-9]+)+$/.test(tag)) continue;
    const attrs = sanitizeAppAttrs(tag, mm[2] ?? "");
    if (APP_BLOCK_VOID.has(tag)) {
      out.push("<" + tag + attrs + ">");
      continue;
    }
    out.push("<" + tag + attrs + ">");
    if (!selfClosed) stack.push(tag);
    else out.push("</" + tag + ">");
  }
  while (stack.length > 0) out.push("</" + stack.pop() + ">");
  return out.join("");
}

function escapeTextLoose(t: string): string {
  return t.replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Sanitizes third-party app block HTML for strict CSP compliance and confines it to its wrapper. */
export function sanitizeAppBlockHtml(html: string): string {
  return confineAppBlockHtml(html);
}

const APP_ID_RE = /^[a-zA-Z0-9][a-zA-Z0-9._\-]{0,79}$/;
const SLOT_NAME_RE = /^[a-zA-Z][a-zA-Z0-9_\-]{0,63}$/;

function isAppBlockDefinition(b: unknown): b is SolidAppBlockDefinition {
  return Boolean(b && typeof b === "object" && typeof (b as SolidAppBlockDefinition).appId === "string" && typeof (b as SolidAppBlockDefinition).blockHandle === "string");
}

/** In-memory registry of installed third-party app blocks, routed to `<v-slot>` targets by `target`. */
export class SolidAppBlockRegistry {
  private blocks: SolidAppBlockDefinition[] = [];

  /** Registers (or replaces) an app block. Returns false when appId/blockHandle/target are invalid. */
  register(def: SolidAppBlockDefinition): boolean {
    if (!def || !APP_ID_RE.test(def.appId ?? "") || !APP_ID_RE.test(def.blockHandle ?? "")) return false;
    const target = (def.target ?? "app-blocks").trim() || "app-blocks";
    if (!SLOT_NAME_RE.test(target)) return false;
    if (typeof def.html !== "string" && typeof def.template !== "string") return false;
    this.blocks = this.blocks.filter((b) => !(b.appId === def.appId && b.blockHandle === def.blockHandle && (b.target ?? "app-blocks") === target));
    this.blocks.push({ ...def, target });
    return true;
  }

  unregister(appId: string, blockHandle?: string): void {
    this.blocks = this.blocks.filter((b) => !(b.appId === appId && (blockHandle === undefined || b.blockHandle === blockHandle)));
  }

  list(target?: string): SolidAppBlockDefinition[] {
    const all = this.blocks.filter((b) => b.enabled !== false);
    const picked = target === undefined ? all : all.filter((b) => (b.target ?? "app-blocks") === target);
    return picked.slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  }

  /** Blocks formatted for `RenderContext.registeredAppBlocks`. */
  forRender(): SolidAppBlockDefinition[] {
    return this.list();
  }
}

interface LoopIndexMap {
  [varName: string]: number;
}

interface EvalEnv {
  scope: Record<string, unknown>;
  loopIndices: LoopIndexMap;
  currency: string;
  locale?: string;
  locales?: Record<string, unknown>;
  cache?: Map<string, unknown> | { get(k: string): unknown; set(k: string, v: unknown): unknown };
  csrfToken?: string;
  now?: number;
  /** True inside <pre>, <textarea> and <style>, where whitespace is significant and skipped lines are kept. */
  keepWhitespace?: boolean;
}

function isMetafieldDrop(val: unknown): val is { value: unknown; type?: string; __metafield?: boolean } {
  if (!val || typeof val !== "object" || Array.isArray(val) || isSafeHtml(val)) return false;
  const o = val as Record<string, unknown>;
  return o.__metafield === true || ("value" in o && typeof o.type === "string");
}

function isTruthy(val: unknown): boolean {
  if (isMetafieldDrop(val)) return isTruthy(val.value);
  if (val === null || val === undefined || val === false || val === 0 || val === "") return false;
  if (typeof val === "number" && Number.isNaN(val)) return false;
  if (Array.isArray(val)) return val.length > 0;
  return true;
}

const RENDER_DANGEROUS_KEYS = new Set(["__proto__", "prototype", "constructor"]);

function lookupKey(cur: unknown, seg: string, firstSeg: boolean, root: string, env: EvalEnv): unknown {
  if (cur === null || cur === undefined) return undefined;
  if (RENDER_DANGEROUS_KEYS.has(seg)) return undefined;
  if (Array.isArray(cur)) {
    if (seg === "length" || seg === "size") return cur.length;
    if (seg === "first") return cur.length ? cur[0] : null;
    if (seg === "last") return cur.length ? cur[cur.length - 1] : null;
    const idx = Number(seg);
    if (!Number.isInteger(idx) || seg.trim() === "") return undefined;
    return cur[idx < 0 ? cur.length + idx : idx];
  }
  if (typeof cur === "string") {
    if (seg === "length" || seg === "size") return cur.length;
    const idx = Number(seg);
    if (Number.isInteger(idx) && seg.trim() !== "") return cur[idx < 0 ? cur.length + idx : idx];
    return undefined;
  }
  if (typeof cur === "object") {
    const rec = cur as Record<string, unknown>;
    if (Object.prototype.hasOwnProperty.call(rec, seg)) return rec[seg];
    if (firstSeg && seg === "index" && root in env.loopIndices) return env.loopIndices[root];
    return undefined;
  }
  return undefined;
}

function resolvePath(root: string, segments: readonly SolidPathSegment[], env: EvalEnv): unknown {
  let cur: unknown = root === "" && segments.length > 0 && typeof segments[0] !== "string" ? undefined : env.scope[root];
  if (RENDER_DANGEROUS_KEYS.has(root)) return undefined;
  let startIdx = 0;
  if (root === "" && segments.length > 0 && typeof segments[0] !== "string") {
    cur = evalExpr(segments[0].index, env);
    startIdx = 1;
  }
  if (segments.length === 0) return cur;
  for (let i = startIdx; i < segments.length; i++) {
    const segOrIdx = segments[i];
    if (cur === null || cur === undefined) return undefined;
    if (typeof segOrIdx !== "string") {
      const key = evalExpr(segOrIdx.index, env);
      if (key === null || key === undefined) return undefined;
      if (typeof key === "object") return undefined;
      cur = lookupKey(cur, String(key), false, root, env);
      continue;
    }
    cur = lookupKey(cur, segOrIdx, i === 0, root, env);
  }
  return cur;
}

function filterEnv(env: EvalEnv) {
  const routes = env.scope.routes && typeof env.scope.routes === "object" ? (env.scope.routes as Record<string, unknown>) : undefined;
  return { currency: env.currency, locale: env.locale ?? "en", locales: env.locales, routes, now: env.now, scope: env.scope };
}

function applyFilter(name: string, val: unknown, args: unknown[], env: EvalEnv, namedArgs?: Record<string, unknown>): unknown {
  return applySolidFilter(name, val, args, filterEnv(env), namedArgs);
}

function isNil(v: unknown): boolean {
  return v === null || v === undefined;
}

function concatOrAdd(l: unknown, r: unknown): unknown {
  if (typeof l === "string" || typeof r === "string" || isSafeHtml(l) || isSafeHtml(r)) {
    const toS = (v: unknown) => (isNil(v) ? "" : isSafeHtml(v) ? v.html : typeof v === "object" ? "" : String(v));
    return toS(l) + toS(r);
  }
  return toNum(l) + toNum(r);
}

function looseEquals(l: unknown, r: unknown): boolean {
  const lu = isMetafieldDrop(l) && !isMetafieldDrop(r) ? l.value : l;
  const ru = isMetafieldDrop(r) && !isMetafieldDrop(l) ? r.value : r;
  if (lu === ru || (lu == null && ru == null)) return true;
  return false;
}

function membership(item: unknown, coll: unknown): boolean {
  if (coll === null || coll === undefined) return false;
  if (typeof coll === "string") return typeof item === "string" || typeof item === "number" ? coll.includes(String(item)) : false;
  if (Array.isArray(coll)) return coll.some((x) => looseEquals(x, item) || (typeof x === "object" && x !== null && typeof item === "object" && item !== null && JSON.stringify(x) === JSON.stringify(item)));
  if (typeof coll === "object") {
    if (typeof item !== "string" && typeof item !== "number") return false;
    const k = String(item);
    if (RENDER_DANGEROUS_KEYS.has(k)) return false;
    return Object.prototype.hasOwnProperty.call(coll, k);
  }
  return false;
}

function evalExpr(expr: SolidExpr, env: EvalEnv): unknown {
  switch (expr.kind) {
    case "literal":
      return expr.value;
    case "path":
      return resolvePath(expr.root, expr.segments, env);
    case "unary": {
      const v = evalExpr(expr.operand, env);
      return expr.op === "!" ? !isTruthy(v) : -Number(v);
    }
    case "ternary":
      return isTruthy(evalExpr(expr.cond, env)) ? evalExpr(expr.whenTrue, env) : evalExpr(expr.whenFalse, env);
    case "binary": {
      if (expr.op === "&&") {
        const l = evalExpr(expr.left, env);
        return isTruthy(l) ? evalExpr(expr.right, env) : l;
      }
      if (expr.op === "||") {
        const l = evalExpr(expr.left, env);
        return isTruthy(l) ? l : evalExpr(expr.right, env);
      }
      if (expr.op === "??") {
        const l = evalExpr(expr.left, env);
        return isNil(l) ? evalExpr(expr.right, env) : l;
      }
      const l = evalExpr(expr.left, env);
      const r = evalExpr(expr.right, env);
      switch (expr.op) {
        case "==": return l === r || (l == null && r == null);
        case "!=": return !(l === r || (l == null && r == null));
        case "<": return Number(l) < Number(r);
        case "<=": return Number(l) <= Number(r);
        case ">": return Number(l) > Number(r);
        case ">=": return Number(l) >= Number(r);
        case "+": return concatOrAdd(l, r);
        case "-": return toNum(l) - toNum(r);
        case "*": return toNum(l) * toNum(r);
        case "/": {
          const d = toNum(r);
          return d === 0 ? 0 : toNum(l) / d;
        }
        case "%": {
          const d = toNum(r);
          return d === 0 ? 0 : toNum(l) % d;
        }
        case "in": return membership(l, r);
      }
      return undefined;
    }
    case "filter": {
      const input = evalExpr(expr.input, env);
      const args = expr.args.map((a) => evalExpr(a, env));
      let namedArgs: Record<string, unknown> | undefined;
      if (expr.named) {
        namedArgs = Object.create(null) as Record<string, unknown>;
        for (const [k, v] of Object.entries(expr.named)) {
          if (!RENDER_DANGEROUS_KEYS.has(k)) namedArgs[k] = evalExpr(v, env);
        }
      }
      return applyFilter(expr.name, input, args, env, namedArgs);
    }
  }
}

function toDisplayString(val: unknown): string {
  if (isSafeHtml(val)) return val.html;
  if (isMetafieldDrop(val)) return toDisplayString(val.value);
  if (val === null || val === undefined) return "";
  if (typeof val === "string") return val;
  if (typeof val === "number" || typeof val === "boolean") return String(val);
  return "";
}

function mergeSchemaDefaults(compiled: CompiledSolid, ctx: RenderContext): Record<string, unknown> {
  const defaults: Record<string, unknown> = {};
  if (compiled.schema) {
    for (const s of compiled.schema.settings) {
      if (s.default !== undefined) defaults[s.id] = s.default;
    }
  }
  const provided = ctx.section?.settings && typeof ctx.section.settings === "object" ? ctx.section.settings : {};
  return { ...defaults, ...provided };
}

function importedSectionContext(name: string, ctx: RenderContext): RenderContext {
  const fs = ctx.fileSettings;
  if (!fs) return ctx;
  const saved = fs["sections/" + name + ".solid"] ?? fs["snippets/" + name + ".solid"] ?? fs["components/" + name + ".solid"];
  if (!saved) return ctx;
  return { ...ctx, section: { ...(ctx.section ?? {}), settings: saved } };
}

function resolveSlotBlocks(slotName: string, ctx: RenderContext): AppBlockInput[] {
  const out: AppBlockInput[] = [];
  if (Array.isArray(ctx.registeredAppBlocks)) {
    const reg = ctx.registeredAppBlocks
      .filter((b) => isAppBlockDefinition(b) && b.enabled !== false && ((b.target ?? "app-blocks").trim() || "app-blocks") === slotName)
      .slice()
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    out.push(...reg);
  }
  if (slotName === "app-blocks" && Array.isArray(ctx.appBlocks)) {
    out.push(...ctx.appBlocks);
  }
  if (ctx.slots && Object.prototype.hasOwnProperty.call(ctx.slots, slotName)) {
    const entry = ctx.slots[slotName];
    if (Array.isArray(entry)) out.push(...entry);
    else if (entry !== undefined && entry !== null) out.push(entry);
  }
  return out;
}

function appBlockWrapper(appId: string, handle: string, inner: string, legacyId?: string): string {
  const key = appId + "/" + handle;
  return (
    `<div class="vendiac-app-block vx-app-block" data-vendiac-app-block="${escapeHtml(key)}"` +
    ` data-vendiac-app-id="${escapeHtml(appId)}" data-vendiac-app-block-handle="${escapeHtml(handle)}"` +
    (legacyId ? ` data-app-block-id="${escapeHtml(legacyId)}"` : "") +
    `>${inner}</div>`
  );
}

function renderRegisteredAppBlock(def: SolidAppBlockDefinition, env: EvalEnv, ctx: RenderContext): string {
  if (!APP_ID_RE.test(def.appId) || !APP_ID_RE.test(def.blockHandle)) return "";
  let inner = "";
  if (typeof def.template === "string" && def.template.trim()) {
    const res = compileSolid(def.template, { extraRoots: ["block", "app"] });
    if (!res.ok || !res.compiled) return "";
    const compiled = res.compiled;
    const settings = compiled.schema
      ? resolveSolidSettings(compiled.schema, def.settings ?? {}).values
      : { ...(def.settings ?? {}) };
    if (!compiled.schema && def.schema) Object.assign(settings, resolveSolidSettings(def.schema, def.settings ?? {}).values);
    const block = { app_id: def.appId, handle: def.blockHandle, id: def.appId + "/" + def.blockHandle, settings };
    const scope: Record<string, unknown> = { ...env.scope, block, app: { id: def.appId } };
    const buf: string[] = [];
    // App block templates cannot host nested slots or imports: rendered in isolation with no slots.
    const isolated: RenderContext = { ...ctx, slots: {}, appBlocks: [], registeredAppBlocks: [] };
    renderNodes(compiled.nodes, { scope, loopIndices: {}, currency: env.currency }, compiled, isolated, MAX_IMPORT_DEPTH, new Set(), buf);
    inner = confineAppBlockHtml(buf.join(""));
  } else if (typeof def.html === "string") {
    inner = confineAppBlockHtml(def.html);
  }
  return appBlockWrapper(def.appId, def.blockHandle, inner);
}

function isBlankText(n: SolidNode): boolean {
  return n.kind === "text" && n.value.trim() === "";
}

/** Finds the node that carries v-case / v-default, unwrapping v-let / v-if / v-for / v-cache wrappers. */
function caseOf(n: SolidNode): Extract<SolidNode, { kind: "case" }> | null {
  let cur: SolidNode = n;
  for (let guard = 0; guard < 8; guard++) {
    if (cur.kind === "case") return cur;
    if (cur.kind === "let" || cur.kind === "cache" || cur.kind === "paginate") { cur = cur.body; continue; }
    if (cur.kind === "for") { cur = cur.body; continue; }
    if (cur.kind === "ifChain") {
      for (const b of cur.branches) {
        const c = caseOf(b.node);
        if (c) return c;
      }
      return null;
    }
    return null;
  }
  return null;
}

function pickSwitchChildren(children: readonly SolidNode[], value: SolidExpr extends never ? never : unknown, env: EvalEnv): SolidNode[] {
  const out: SolidNode[] = [];
  let matched = false;
  let def: SolidNode | null = null;
  for (const c of children) {
    if (isBlankText(c)) continue;
    const cs = caseOf(c);
    if (!cs) {
      out.push(c);
      continue;
    }
    if (cs.isDefault) {
      def = c;
      continue;
    }
    if (!matched && cs.values.some((v) => {
      const cv = evalExpr(v, env);
      return cv === value || (cv == null && value == null);
    })) {
      matched = true;
      out.push(c);
    }
  }
  if (!matched && def) out.push(def);
  return out;
}

function renderNodes(
  nodes: readonly SolidNode[],
  env: EvalEnv,
  compiled: CompiledSolid,
  ctx: RenderContext,
  depth: number,
  activeImports: Set<string>,
  out: string[]
): void {
  for (let ni = 0; ni < nodes.length; ni++) {
    const node = nodes[ni];
    if (!env.keepWhitespace && containsConditional(node)) {
      const startOut = out.length;
      renderNode(node, env, compiled, ctx, depth, activeImports, out);
      const rendered = out.slice(startOut).join("") !== "";
      if (!rendered) {
        out.length = startOut;
        const drop = ownLineDrop(nodes, ni, out);
        if (drop) {
          if (drop.trimPrev > 0) {
            const last = out[out.length - 1];
            if (last !== undefined && last.length >= drop.trimPrev && isSpacesTabs(last.slice(last.length - drop.trimPrev))) {
              out[out.length - 1] = last.slice(0, last.length - drop.trimPrev);
            }
          }
          const next = nodes[ni + 1];
          if (drop.skipNext > 0 && next && next.kind === "text") {
            out.push(next.value.slice(drop.skipNext));
            ni++;
          }
        }
      }
      continue;
    }
    renderNode(node, env, compiled, ctx, depth, activeImports, out);
  }
}

/** True for a v-if chain, or a wrapper (v-let, v-for, v-cache, v-paginate, v-form) around one. */
function containsConditional(node: SolidNode): boolean {
  let cur: SolidNode = node;
  for (let g = 0; g < 8; g++) {
    if (cur.kind === "ifChain") return true;
    if (cur.kind === "let" || cur.kind === "cache" || cur.kind === "for" || cur.kind === "paginate" || cur.kind === "form") {
      cur = (cur as unknown as { body: SolidNode }).body;
      continue;
    }
    return false;
  }
  return false;
}

/**
 * When a conditional that rendered nothing sits alone on its line (only spaces/tabs between it and
 * the surrounding line breaks), returns how many indentation characters to drop before it and how
 * many characters (trailing spaces plus the line break) to drop from the following text.
 */
function isSpacesTabs(v: string): boolean {
  for (let i = 0; i < v.length; i++) if (v[i] !== " " && v[i] !== "\t") return false;
  return true;
}

function trailingSpacesTabs(v: string): number {
  let n = 0;
  while (n < v.length && (v[v.length - 1 - n] === " " || v[v.length - 1 - n] === "\t")) n++;
  return n;
}

function ownLineDrop(nodes: readonly SolidNode[], ni: number, out: string[]): { trimPrev: number; skipNext: number } | null {
  const prev = nodes[ni - 1];
  let trimPrev = 0;
  if (ni === 0) {
    const before = out.join("");
    const t = trailingSpacesTabs(before);
    if (before.length !== 0 && (t === before.length || before[before.length - 1 - t] !== "\n")) return null;
    trimPrev = t;
    if (trimPrev > 0) {
      const last = out[out.length - 1];
      if (last === undefined || last.length < trimPrev || !isSpacesTabs(last)) return null;
    }
  } else if (prev && prev.kind === "text") {
    const v = prev.value;
    if (v.length === 0) return null;
    const t = trailingSpacesTabs(v);
    if (t !== v.length && v[v.length - 1 - t] !== "\n") return null;
    trimPrev = t;
  } else {
    return null;
  }
  const next = nodes[ni + 1];
  if (!next || next.kind !== "text") return null;
  const v = next.value;
  let k = 0;
  while (k < v.length && (v[k] === " " || v[k] === "\t")) k++;
  if (v[k] === "\r") k++;
  if (v[k] !== "\n") return null;
  return { trimPrev, skipNext: k + 1 };
}

function renderNode(
  node: SolidNode,
  env: EvalEnv,
  compiled: CompiledSolid,
  ctx: RenderContext,
  depth: number,
  activeImports: Set<string>,
  out: string[]
): void {
  {
    switch (node.kind) {
      case "text":
        out.push(node.value);
        break;
      case "interp": {
        const val = evalExpr(node.expr, env);
        if (isSafeHtml(val)) out.push(val.html);
        else out.push(escapeHtml(toDisplayString(val)));
        break;
      }
      case "let": {
        const childScope: Record<string, unknown> = { ...env.scope };
        const childEnv: EvalEnv = { ...env, scope: childScope };
        for (const b of node.bindings) {
          if (RENDER_DANGEROUS_KEYS.has(b.name)) continue;
          childScope[b.name] = evalExpr(b.expr, childEnv);
        }
        renderNodes([node.body], childEnv, compiled, ctx, depth, activeImports, out);
        break;
      }
      case "switch": {
        const value = evalExpr(node.expr, env);
        const holder = node.body;
        if (holder.kind !== "element") {
          renderNodes([holder], env, compiled, ctx, depth, activeImports, out);
          break;
        }
        const chosen = pickSwitchChildren(holder.children, value, env);
        renderNodes([{ ...holder, children: chosen }], env, compiled, ctx, depth, activeImports, out);
        break;
      }
      case "case":
        // Selected by an enclosing v-switch (see pickSwitchChildren), or rendered inside v-for/v-let wrappers.
        renderNodes([node.body], env, compiled, ctx, depth, activeImports, out);
        break;
      case "paginate": {
        const list = evalExpr(node.items, env);
        const all = Array.isArray(list) ? list : [];
        let size = Math.trunc(toNum(evalExpr(node.size, env)));
        if (!Number.isFinite(size) || size < 1) size = 12;
        size = Math.min(size, 250);
        const req = env.scope.request && typeof env.scope.request === "object" ? (env.scope.request as Record<string, unknown>) : {};
        const pages = Math.max(1, Math.ceil(all.length / size));
        let current = Math.trunc(toNum(req.page ?? env.scope.current_page ?? 1));
        if (!Number.isFinite(current) || current < 1) current = 1;
        if (current > pages) current = pages;
        const items = all.slice((current - 1) * size, current * size);
        const basePath = typeof req.path === "string" && req.path ? req.path : "";
        const urlFor = (pg: number): string => withParams(basePath || "", { page: pg }).replace(/^\?/, "?");
        const parts: Record<string, unknown>[] = [];
        for (let pg = 1; pg <= pages; pg++) {
          parts.push({ title: String(pg), url: urlFor(pg), is_link: pg !== current, is_current: pg === current });
        }
        const paginate: Record<string, unknown> = {
          items,
          current_page: current,
          current_offset: (current - 1) * size,
          pages,
          total_items: all.length,
          page_size: size,
          has_previous: current > 1,
          has_next: current < pages,
          previous_url: current > 1 ? urlFor(current - 1) : null,
          next_url: current < pages ? urlFor(current + 1) : null,
          previous: current > 1 ? { title: "Previous", url: urlFor(current - 1), is_link: true } : null,
          next: current < pages ? { title: "Next", url: urlFor(current + 1), is_link: true } : null,
          parts,
        };
        renderNodes([node.body], { ...env, scope: { ...env.scope, paginate } }, compiled, ctx, depth, activeImports, out);
        break;
      }
      case "form": {
        const ft = node.formType;
        const spec = FORM_TYPES[ft] ?? { method: "post", action: "" };
        const routes = env.scope.routes && typeof env.scope.routes === "object" ? (env.scope.routes as Record<string, unknown>) : {};
        const routeKey = ft === "product" ? "cart_add_url" : ft === "cart" ? "cart_url" : ft === "search" ? "search_url" : "";
        const action = routeKey && typeof routes[routeKey] === "string" ? (routes[routeKey] as string) : spec.action;
        const req = env.scope.request && typeof env.scope.request === "object" ? (env.scope.request as Record<string, unknown>) : {};
        const posted = req.form && typeof req.form === "object" ? (req.form as Record<string, unknown>) : {};
        const postedType = typeof posted.form_type === "string" ? posted.form_type : typeof req.form_type === "string" ? req.form_type : "";
        const errorsRaw = postedType === ft ? posted.errors ?? req.form_errors : undefined;
        const errors = errorsRaw && typeof errorsRaw === "object" ? errorsRaw : null;
        const success = postedType === ft && !errors && (posted.posted_successfully === true || req.posted_successfully === true);
        const formObj: Record<string, unknown> = {
          type: ft,
          id: typeof posted.id === "string" && postedType === ft ? posted.id : ft + "_form",
          action,
          method: spec.method,
          posted_successfully: success,
          errors,
          ...(postedType === ft ? posted : {}),
        };
        const childEnv: EvalEnv = { ...env, scope: { ...env.scope, form: formObj } };
        const body = node.body;
        const buf: string[] = [];
        renderNodes([{ ...body, children: [] }], childEnv, compiled, ctx, depth, activeImports, buf);
        let open = buf.join("");
        if (!body.voidTag) {
          const closeTag = "</" + body.tag + ">";
          if (open.endsWith(closeTag)) open = open.slice(0, -closeTag.length);
        }
        const tagName = "form";
        if (tagName !== body.tag) open = open.replace("<" + body.tag, "<form");
        // Inject / override method, action, and id attributes.
        const setAttr = (html: string, name: string, value: string): string => {
          const re = new RegExp("\\s" + name + '="[^"]*"');
          if (re.test(html)) return html.replace(re, " " + name + '="' + escapeHtml(value) + '"');
          return html.replace(/>$/, " " + name + '="' + escapeHtml(value) + '">');
        };
        open = setAttr(open, "method", spec.method);
        open = setAttr(open, "action", action);
        if (!/\sid="/.test(open)) open = setAttr(open, "id", String(formObj.id));
        if (ft === "product" || ft === "cart") open = setAttr(open, "accept-charset", "UTF-8");
        if (!/\sclass="/.test(open)) open = open;
        out.push(open);
        if (spec.method === "post") {
          out.push('<input type="hidden" name="form_type" value="' + escapeHtml(ft) + '">');
          out.push('<input type="hidden" name="utf8" value="&#x2713;">');
          const token = env.csrfToken ?? (typeof req.csrf_token === "string" ? req.csrf_token : "");
          if (token) out.push('<input type="hidden" name="csrf_token" value="' + escapeHtml(token) + '">');
        }
        if (!body.voidTag) {
          renderNodes(body.children, childEnv, compiled, ctx, depth, activeImports, out);
          out.push("</" + tagName + ">");
        }
        break;
      }
      case "cache": {
        const cache = env.cache;
        if (!cache) {
          renderNodes([node.body], env, compiled, ctx, depth, activeImports, out);
          break;
        }
        const keyVal = evalExpr(node.key, env);
        const key = "solid:" + (env.locale ?? "en") + ":" + toDisplayString(keyVal) + (typeof keyVal === "object" && keyVal !== null ? JSON.stringify(keyVal) : "");
        const now = env.now ?? Date.now();
        const hit = cache.get(key) as { html?: string; expires?: number } | string | undefined;
        if (hit !== undefined) {
          if (typeof hit === "string") { out.push(hit); break; }
          if (hit && typeof hit.html === "string" && (hit.expires === undefined || hit.expires === 0 || hit.expires > now)) { out.push(hit.html); break; }
        }
        const buf: string[] = [];
        renderNodes([node.body], env, compiled, ctx, depth, activeImports, buf);
        const html = buf.join("");
        let ttl = node.ttl ? toNum(evalExpr(node.ttl, env)) : 0;
        if (!Number.isFinite(ttl) || ttl < 0) ttl = 0;
        cache.set(key, { html, expires: ttl > 0 ? now + ttl * 1000 : 0 });
        out.push(html);
        break;
      }
      case "element": {
        if (node.fragment) {
          renderNodes(node.children, env, compiled, ctx, depth, activeImports, out);
          break;
        }
        if (node.tag === "style") {
          const hasScopedAttr = node.attrs.some((a) => a.name.toLowerCase() === "scoped");
          const secObj = env.scope.section && typeof env.scope.section === "object"
            ? (env.scope.section as Record<string, unknown>)
            : null;
          const secId = secObj && typeof secObj.id === "string" ? secObj.id.trim() : "";
          const secFile = secObj && typeof secObj.file === "string" ? secObj.file.trim() : "";
          const isSectionFile = secFile.startsWith("sections/");
          const isSectionCtx = isSectionFile || (secId.length > 0 && !secFile);
          const shouldScope = hasScopedAttr || isSectionCtx;
          let scopeId = secId;
          if (!scopeId && isSectionFile) {
            scopeId = secFile.slice("sections/".length).replace(/\.(?:solid|html)$/, "");
          }

          out.push("<style");
          for (const a of node.attrs) {
            const lower = a.name.toLowerCase();
            if (lower.startsWith("on") || lower === "scoped") continue;
            if (!a.dynamic) {
              if (a.isBoolean) out.push(" " + a.name);
              else out.push(` ${a.name}="${escapeHtml(a.value ?? "")}"`);
            } else if (a.expr) {
              const val = evalExpr(a.expr, env);
              if (val !== null && val !== undefined && val !== false) {
                out.push(` ${lower}="${escapeHtml(toDisplayString(val))}"`);
              }
            }
          }
          out.push(">");
          const rawCss = node.children.map((c) => (c.kind === "text" ? c.value : "")).join("");
          const finalCss = shouldScope && scopeId
            ? scopeSectionCss(rawCss, "#vendiac-section-" + cssEscapeSectionId(scopeId))
            : rawCss;
          out.push(finalCss.replace(/<\/style/gi, "<\\/style"));
          out.push("</style>");
          break;
        }
        out.push("<", node.tag);
        // Merge static + dynamic class attributes cleanly
        let staticClass: string | null = null;
        let dynamicClass: string | null = null;
        const renderedAttrs: string[] = [];

        for (const a of node.attrs) {
          const lower = a.name.toLowerCase();
          if (lower.startsWith("on")) continue; // defense in depth
          if (!a.dynamic) {
            if (lower === "class") {
              staticClass = a.value ?? "";
              continue;
            }
            if (a.isBoolean) {
              renderedAttrs.push(" " + a.name);
            } else {
              const v = a.value ?? "";
              if (RENDER_URL_ATTRS.has(lower) && isDangerousUrlAttr(lower, v)) {
                renderedAttrs.push(` ${a.name}=""`);
              } else {
                renderedAttrs.push(` ${a.name}="${escapeHtml(v)}"`);
              }
            }
          } else if (a.expr) {
            const val = evalExpr(a.expr, env);
            if (lower === "class") {
              const s = toDisplayString(val).trim();
              if (s) dynamicClass = dynamicClass ? dynamicClass + " " + s : s;
              continue;
            }
            if (BOOLEAN_ATTRS.has(lower)) {
              if (isTruthy(val)) renderedAttrs.push(" " + lower);
              continue;
            }
            if (val === null || val === undefined || val === false) continue;
            const strVal = toDisplayString(val);
            if (RENDER_URL_ATTRS.has(lower) && isDangerousUrlAttr(lower, strVal)) {
              renderedAttrs.push(` ${lower}=""`);
            } else {
              renderedAttrs.push(` ${lower}="${escapeHtml(strVal)}"`);
            }
          }
        }

        const mergedClass = [staticClass, dynamicClass].filter((s) => s && s.trim().length > 0).join(" ").trim();
        if (mergedClass) renderedAttrs.unshift(` class="${escapeHtml(mergedClass)}"`);
        for (const ra of renderedAttrs) out.push(ra);
        out.push(">");

        if (!node.voidTag) {
          const childEnv = /^(pre|textarea|style)$/i.test(node.tag) ? { ...env, keepWhitespace: true } : env;
          renderNodes(node.children, childEnv, compiled, ctx, depth, activeImports, out);
          out.push("</", node.tag, ">");
        }
        break;
      }
      case "ifChain": {
        for (const br of node.branches) {
          if (br.cond === null || isTruthy(evalExpr(br.cond, env))) {
            renderNodes([br.node], env, compiled, ctx, depth, activeImports, out);
            break;
          }
        }
        break;
      }
      case "for": {
        const list = evalExpr(node.iterable, env);
        if (!Array.isArray(list) || list.length === 0) break;
        const limit = Math.min(list.length, MAX_LOOP_ITERATIONS);
        for (let idx = 0; idx < limit; idx++) {
          const item = list[idx];
          const childScope: Record<string, unknown> = { ...env.scope, [node.itemVar]: item, forloop: buildForloop(idx, limit, env.scope.forloop ?? null) };
          if (node.indexVar) childScope[node.indexVar] = idx;
          const childLoopIndices: LoopIndexMap = { ...env.loopIndices, [node.itemVar]: idx };
          renderNodes(
            [node.body],
            { ...env, scope: childScope, loopIndices: childLoopIndices },
            compiled,
            ctx,
            depth,
            activeImports,
            out
          );
        }
        break;
      }
      case "import": {
        if (depth >= MAX_IMPORT_DEPTH || activeImports.has(node.name)) break;
        let comp: CompiledSolid | undefined = compiled.components[node.name];
        if (!comp && ctx.components) {
          const entry =
            ctx.components[node.name] ??
            ctx.components[`components/${node.name}.solid`] ??
            ctx.components[`${node.name}.solid`];
          if (typeof entry === "string") {
            const propNames = node.props.map((p) => p.name);
            const res = compileSolid(entry, { extraRoots: propNames });
            if (res.ok && res.compiled) comp = res.compiled;
          } else if (entry && typeof entry === "object") {
            comp = entry;
          }
        }
        if (!comp) break;
        const childScope: Record<string, unknown> = {
          store: env.scope.store,
          request: env.scope.request,
          page: env.scope.page,
          cart: env.scope.cart,
          customer: env.scope.customer,
          // Phase 3: imported sections/snippets see the same commerce data as their parent template.
          product: env.scope.product,
          collection: env.scope.collection,
          collections: env.scope.collections,
          products: env.scope.products,
          section: {
            ...(ctx.section ?? {}),
            settings: mergeSchemaDefaults(comp, importedSectionContext(node.name, ctx)),
          },
        };
        // Solid 1.0 commerce objects flow into imported components unchanged.
        for (const k of IMPORTED_COMMERCE_KEYS) {
          if (k in env.scope && !(k in childScope)) childScope[k] = env.scope[k];
        }
        if (env.scope.section && typeof env.scope.section === "object") {
          const parentSection = env.scope.section as Record<string, unknown>;
          childScope.section = { ...parentSection, ...(childScope.section as Record<string, unknown>) };
        }
        for (const p of node.props) {
          childScope[p.name] = p.dynamic && p.expr ? evalExpr(p.expr, env) : (p.value ?? "");
        }
        const nextActive = new Set(activeImports);
        nextActive.add(node.name);
        renderNodes(
          comp.nodes,
          { ...env, scope: childScope, loopIndices: {} },
          comp,
          ctx,
          depth + 1,
          nextActive,
          out
        );
        break;
      }
      case "slot": {
        const trusted = ctx.trustedSlots && Object.prototype.hasOwnProperty.call(ctx.trustedSlots, node.name) ? ctx.trustedSlots[node.name] : undefined;
        if (typeof trusted === "string") out.push(trusted);
        const blocks = resolveSlotBlocks(node.name, ctx);
        for (const blk of blocks) {
          if (typeof blk === "string") {
            out.push(sanitizeAppBlockHtml(blk));
          } else if (isAppBlockDefinition(blk)) {
            out.push(renderRegisteredAppBlock(blk, env, ctx));
          } else if (blk && typeof blk === "object" && typeof (blk as { html?: unknown }).html === "string") {
            const legacy = blk as { id?: string; html: string };
            const safe = sanitizeAppBlockHtml(legacy.html);
            if (legacy.id) {
              out.push(`<div class="vx-app-block" data-app-block-id="${escapeHtml(legacy.id)}">${safe}</div>`);
            } else {
              out.push(safe);
            }
          }
        }
        break;
        break;
      }
    }
  }
}


const IMPORTED_COMMERCE_KEYS = [
  "shop", "settings", "search", "metafields", "metaobjects", "localization", "markets", "recommendations",
  "routes", "theme", "blogs", "articles", "blog", "article", "pages", "linklists", "template", "block",
  "all_products", "form", "paginate", "current_page",
];

export const DEFAULT_ROUTES: Readonly<Record<string, string>> = Object.freeze({
  root_url: "/",
  cart_url: "/cart",
  cart_add_url: "/cart/add",
  cart_change_url: "/cart/change",
  cart_update_url: "/cart/update",
  collections_url: "/collections",
  all_products_collection_url: "/collections/all",
  search_url: "/search",
  predictive_search_url: "/search/suggest",
  account_url: "/account",
  account_login_url: "/account/login",
  account_logout_url: "/account/logout",
  account_register_url: "/account/register",
  account_addresses_url: "/account/addresses",
  account_recover_url: "/account/recover",
  assets_url: "/assets",
});

function obj(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

/** Builds the full root scope with first-class commerce objects and safe defaults. */
function inferMfType(val: unknown): string {
  if (Array.isArray(val)) return "list.single_line_text_field";
  if (typeof val === "boolean") return "boolean";
  if (typeof val === "number") return Number.isInteger(val) ? "number_integer" : "number_decimal";
  if (val && typeof val === "object") {
    const o = val as Record<string, unknown>;
    if ("unit" in o && ("value" in o || "amount" in o)) return "dimension";
    if ("amount" in o && "currency_code" in o) return "money";
    if ("scale_min" in o && "scale_max" in o) return "rating";
  }
  return "single_line_text_field";
}

function normalizeMetafieldEntry(entry: unknown): unknown {
  if (entry === null || entry === undefined) return null;
  if (typeof entry === "object" && !Array.isArray(entry)) {
    const o = entry as Record<string, unknown>;
    if ("value" in o) {
      return {
        ...o,
        type: typeof o.type === "string" && o.type ? o.type : inferMfType(o.value),
        __metafield: true,
      };
    }
    return o;
  }
  return { value: entry, type: inferMfType(entry), __metafield: true };
}

function normalizeMetafieldsMap(raw: unknown): Record<string, Record<string, unknown>> {
  const out: Record<string, Record<string, unknown>> = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [ns, nsVal] of Object.entries(raw as Record<string, unknown>)) {
    if (RENDER_DANGEROUS_KEYS.has(ns) || !nsVal || typeof nsVal !== "object" || Array.isArray(nsVal)) continue;
    const nsOut: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(nsVal as Record<string, unknown>)) {
      if (RENDER_DANGEROUS_KEYS.has(key)) continue;
      nsOut[key] = normalizeMetafieldEntry(entry);
    }
    out[ns] = nsOut;
  }
  return out;
}

function normalizeMetaobjectEntry(raw: unknown, typeName: string, handleHint?: string): Record<string, unknown> | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const handle = typeof o.handle === "string" ? o.handle : (handleHint ?? "");
  const out: Record<string, unknown> = {
    type: typeof o.type === "string" ? o.type : typeName,
    handle,
    system: {
      handle,
      type: typeof o.type === "string" ? o.type : typeName,
      ...(o.system && typeof o.system === "object" && !Array.isArray(o.system) ? (o.system as Record<string, unknown>) : {}),
    },
  };
  const fieldsObj: Record<string, unknown> = {};
  const sourceFields = o.fields && typeof o.fields === "object" && !Array.isArray(o.fields)
    ? (o.fields as Record<string, unknown>)
    : o;
  for (const [k, v] of Object.entries(sourceFields)) {
    if (RENDER_DANGEROUS_KEYS.has(k)) continue;
    if (sourceFields === o && (k === "handle" || k === "type" || k === "id" || k === "system" || k === "fields")) {
      if (k === "id") out.id = v;
      continue;
    }
    const norm = v && typeof v === "object" && !Array.isArray(v) && "value" in (v as Record<string, unknown>)
      ? normalizeMetafieldEntry(v)
      : v;
    fieldsObj[k] = norm;
    if (!(k in out)) out[k] = norm;
  }
  if ("id" in o && !("id" in out)) out.id = o.id;
  out.fields = fieldsObj;
  return out;
}

function normalizeMetaobjectsMap(raw: unknown): Record<string, Record<string, unknown>> {
  const out: Record<string, Record<string, unknown>> = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [typeName, defVal] of Object.entries(raw as Record<string, unknown>)) {
    if (RENDER_DANGEROUS_KEYS.has(typeName) || !defVal || typeof defVal !== "object") continue;
    const values: Record<string, unknown>[] = [];
    const byHandle: Record<string, Record<string, unknown>> = {};
    if (Array.isArray(defVal)) {
      for (const item of defVal) {
        const entry = normalizeMetaobjectEntry(item, typeName);
        if (entry) {
          values.push(entry);
          if (typeof entry.handle === "string" && entry.handle) byHandle[entry.handle] = entry;
        }
      }
    } else {
      const defObj = defVal as Record<string, unknown>;
      if (Array.isArray(defObj.values)) {
        for (const item of defObj.values) {
          const entry = normalizeMetaobjectEntry(item, typeName);
          if (entry) {
            values.push(entry);
            if (typeof entry.handle === "string" && entry.handle) byHandle[entry.handle] = entry;
          }
        }
      } else {
        for (const [handle, item] of Object.entries(defObj)) {
          if (RENDER_DANGEROUS_KEYS.has(handle) || handle === "values" || handle === "values_count") continue;
          const entry = normalizeMetaobjectEntry(item, typeName, handle);
          if (entry) {
            values.push(entry);
            byHandle[handle] = entry;
          } else {
            byHandle[handle] = item as unknown as Record<string, unknown>;
          }
        }
      }
    }
    const bucket: Record<string, unknown> = {
      ...byHandle,
      values,
      values_count: values.length,
    };
    out[typeName] = bucket;
  }
  return out;
}

function withNormalizedMetafields<T>(entity: T): T {
  if (!entity || typeof entity !== "object" || Array.isArray(entity)) return entity;
  const o = entity as Record<string, unknown>;
  return { ...o, metafields: normalizeMetafieldsMap(o.metafields) } as T;
}

export function buildRootScope(
  compiled: CompiledSolid | null,
  context: RenderContext,
  storeObj: Record<string, unknown>,
  mergedSettings: Record<string, unknown>
): Record<string, unknown> {
  const rawShop = obj(context.shop) ?? storeObj;
  const shopMetafields = normalizeMetafieldsMap(rawShop.metafields ?? storeObj.metafields ?? context.metafields);
  const shopMetaobjects = normalizeMetaobjectsMap(rawShop.metaobjects ?? storeObj.metaobjects ?? context.metaobjects);
  const shop: Record<string, unknown> = {
    ...rawShop,
    metafields: shopMetafields,
    metaobjects: shopMetaobjects,
  };
  const normStore: Record<string, unknown> = {
    ...storeObj,
    metafields: normalizeMetafieldsMap(storeObj.metafields ?? rawShop.metafields ?? context.metafields),
    metaobjects: shopMetaobjects,
  };
  const normProducts = Array.isArray(context.products) ? context.products.map((p) => withNormalizedMetafields(p)) : [];
  const normCollections = Array.isArray(context.collections) ? context.collections.map((c) => withNormalizedMetafields(c)) : [];
  const normAllProducts: Record<string, unknown> = {};
  const rawAllProducts = obj(context.all_products) ?? {};
  for (const [k, v] of Object.entries(rawAllProducts)) {
    if (!RENDER_DANGEROUS_KEYS.has(k)) normAllProducts[k] = withNormalizedMetafields(v);
  }
  const request = obj(context.request) ?? {};
  const localizationIn = obj(context.localization) ?? {};
  const locale =
    (typeof context.locale === "string" && context.locale) ||
    (typeof request.locale === "string" && request.locale) ||
    (typeof localizationIn.language === "string" && localizationIn.language) ||
    (obj(localizationIn.language) && typeof (localizationIn.language as Record<string, unknown>).iso_code === "string"
      ? ((localizationIn.language as Record<string, unknown>).iso_code as string)
      : "") ||
    "en";
  const currency = typeof storeObj.currency === "string" && storeObj.currency.trim() ? storeObj.currency.trim().toUpperCase() : "USD";
  const sectionIn = context.section ?? {};
  const blocks = Array.isArray((sectionIn as Record<string, unknown>).blocks) ? (sectionIn as Record<string, unknown>).blocks : [];
  const scope: Record<string, unknown> = {
    store: normStore,
    shop,
    settings: obj(context.settings) ?? obj(storeObj.settings) ?? {},
    product: context.product ? withNormalizedMetafields(context.product) : null,
    collection: context.collection ? withNormalizedMetafields(context.collection) : null,
    collections: normCollections,
    products: normProducts,
    all_products: normAllProducts,
    cart: context.cart ?? { items: [], item_count: 0, total_price: 0 },
    customer: context.customer ? withNormalizedMetafields(context.customer) : null,
    page: context.page ?? {},
    pages: context.pages ?? {},
    section: {
      id: "",
      blocks,
      ...sectionIn,
      settings: mergedSettings,
    },
    block: context.block ?? null,
    request,
    search: obj(context.search) ?? { terms: "", results: [], results_count: 0, performed: false },
    metafields: shopMetafields,
    metaobjects: shopMetaobjects,
    localization: {
      language: { iso_code: locale },
      country: { iso_code: typeof shop.country === "string" ? shop.country : "" },
      available_languages: [],
      available_countries: [],
      market: null,
      ...localizationIn,
    },
    markets: context.markets ?? [],
    recommendations: obj(context.recommendations) ?? { products: [], performed: false },
    routes: { ...DEFAULT_ROUTES, ...(obj(context.routes) ?? {}) },
    theme: obj(context.theme) ?? { name: "", version: "1.0" },
    blogs: context.blogs ?? {},
    articles: context.articles ?? [],
    blog: context.blog ?? null,
    article: context.article ?? null,
    linklists: obj(context.linklists) ?? {},
    template: context.template ?? { name: "", suffix: "" },
    form: context.form ?? null,
    paginate: context.paginate ?? null,
    current_page: typeof request.page === "number" ? request.page : 1,
  };
  void currency;
  void compiled;
  // Theme asset contents (filename -> text) used by the inline_asset_content filter; not a template root.
  const themeAssets = obj(context.assets) ?? obj(storeObj.assets) ?? obj(obj(context.theme)?.assets);
  if (themeAssets) scope.__assets = themeAssets;
  const extended = buildExtendedObjectsScope({
    rawContext: context as Record<string, unknown>,
    storeObj,
    rawShop,
    shopMetafields,
    shopMetaobjects,
    locale,
    currency,
    baseScope: scope,
  });
  const RESERVED_CONTEXT_KEYS = new Set([
    "slots", "appBlocks", "registeredAppBlocks", "trustedSlots", "fileSettings",
    "components", "locales", "cache", "csrfToken", "now", "assets", "locale", "route", "extra",
  ]);
  for (const [k, v] of Object.entries(context)) {
    if (k in extended || RENDER_DANGEROUS_KEYS.has(k) || RESERVED_CONTEXT_KEYS.has(k)) continue;
    extended[k] = v;
  }
  const extraBag = obj(context.extra);
  if (extraBag) {
    for (const [k, v] of Object.entries(extraBag)) {
      if (k in extended || RENDER_DANGEROUS_KEYS.has(k) || RESERVED_CONTEXT_KEYS.has(k)) continue;
      extended[k] = v;
    }
  }
  if (themeAssets) extended.__assets = themeAssets;
  return extended;
}

function renderEnvExtras(context: RenderContext, scope: Record<string, unknown>): Partial<EvalEnv> {
  const loc = scope.localization as Record<string, unknown>;
  const lang = loc && typeof loc.language === "object" && loc.language ? (loc.language as Record<string, unknown>).iso_code : loc?.language;
  const locale = typeof lang === "string" && lang ? lang : "en";
  const extras: Partial<EvalEnv> = { locale };
  if (context.locales && typeof context.locales === "object") extras.locales = context.locales as Record<string, unknown>;
  if (context.cache && typeof (context.cache as { get?: unknown }).get === "function") extras.cache = context.cache as EvalEnv["cache"];
  if (typeof context.csrfToken === "string") extras.csrfToken = context.csrfToken;
  if (typeof context.now === "number") extras.now = context.now;
  return extras;
}

/** Renders a CompiledSolid AST (or raw .solid template string) to safe, auto-escaped SSR HTML. */
export function renderSolid(compiledOrSource: CompiledSolid | string, context: RenderContext = {}): string {
  let compiled: CompiledSolid;
  if (typeof compiledOrSource === "string") {
    const rawComponents: Record<string, string> = {};
    if (context.components) {
      for (const [k, v] of Object.entries(context.components)) {
        if (typeof v === "string") rawComponents[normalizeComponentName(k)] = v;
      }
    }
    const res = compileSolid(compiledOrSource, {
      components: Object.keys(rawComponents).length > 0 ? rawComponents : undefined,
    });
    if (!res.ok || !res.compiled) {
      const msg = res.diagnostics.map((d) => `[${d.code}] L${d.line}:${d.column} ${d.message}`).join("; ");
      throw new Error(`Solid compile error: ${msg}`);
    }
    compiled = res.compiled;
  } else {
    compiled = compiledOrSource;
  }

  const mergedSettings = mergeSchemaDefaults(compiled, context);
  const storeObj = context.store && typeof context.store === "object" ? context.store : {};
  const currency = typeof storeObj.currency === "string" && storeObj.currency.trim() ? storeObj.currency.trim().toUpperCase() : "USD";

  const scope = buildRootScope(compiled, context, storeObj, mergedSettings);

  const out: string[] = [];
  renderNodes(compiled.nodes, { scope, loopIndices: {}, currency, ...renderEnvExtras(context, scope) }, compiled, context, 0, new Set(), out);
  return out.join("");
}
