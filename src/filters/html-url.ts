/** HTML, URL and asset-link filters (Liquid HTML/URL filters + Vendiac-native URL/link helpers). */

import { safe } from "./safe-html.js";
import {
  str, toNum, escapeHtml, escapeAttrValue, safeUrlValue, withParams, assetBase, routeOf, scopeOf, rec, isRecord,
  attrsFromNamed, jsonForHtml, type FilterEnv, type NamedArgs,
} from "./util.js";

type Impl = (val: unknown, args: unknown[], env: FilterEnv, n: NamedArgs) => unknown;

/** Liquid url_escape: percent-encodes everything except A-Z a-z 0-9 and - _ . ! ~ * ' ( ) ; / ? : @ & = + $ , # */
function urlEscape(s: string, escapeAmp: boolean): string {
  const keep = escapeAmp ? /[A-Za-z0-9\-_.!~*'();\/?:@=+,$#]/ : /[A-Za-z0-9\-_.!~*'();\/?:@&=+,$#]/;
  let out = "";
  for (const b of new TextEncoder().encode(s)) {
    const ch = String.fromCharCode(b);
    if (b < 128 && keep.test(ch)) out += ch;
    else out += "%" + b.toString(16).toUpperCase().padStart(2, "0");
  }
  return out;
}

export function encodeQueryValue(s: string): string {
  return encodeURIComponent(s).replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
}

function handleize(s: string): string {
  return s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

function anchor(href: string, text: string, title: string | null, n: NamedArgs, extraSkip: string[] = []): string {
  const url = safeUrlValue(href);
  const cls = n && n.class !== undefined ? ' class="' + escapeAttrValue(str(n.class)) + '"' : "";
  const skip = new Set(["class", ...extraSkip]);
  return "<a" + cls + ' href="' + escapeAttrValue(url) + '"' + (title !== null ? ' title="' + escapeAttrValue(title) + '"' : "") + attrsFromNamed(n, skip) + ">" + escapeHtml(text) + "</a>";
}

/** Current collection/blog URL and active tags from the render scope. */
function tagContext(env: FilterEnv): { base: string; current: string[] } {
  const scope = scopeOf(env);
  const request = rec(scope.request);
  const collection = rec(scope.collection);
  const blog = rec(scope.blog);
  let base = "";
  if (typeof collection.url === "string" && collection.url) base = collection.url;
  else if (typeof collection.handle === "string" && collection.handle) base = routeOf(env, "collections_url", "/collections") + "/" + collection.handle;
  else if (typeof blog.url === "string" && blog.url) base = blog.url;
  else if (typeof blog.handle === "string" && blog.handle) base = "/blogs/" + blog.handle;
  else if (typeof request.path === "string") base = request.path;
  else base = routeOf(env, "collections_url", "/collections") + "/all";
  const raw = Array.isArray(scope.current_tags) ? scope.current_tags : Array.isArray(collection.current_tags) ? collection.current_tags : Array.isArray(blog.current_tags) ? blog.current_tags : [];
  return { base: base.replace(/\/+$/, ""), current: raw.map(str).filter(Boolean) };
}

function tagPath(base: string, tags: string[]): string {
  if (!tags.length) return base;
  return base + "/" + tags.map((t) => encodeQueryValue(handleize(t) || t)).join("+");
}

function filesBase(env: FilterEnv): string {
  const routes = env.routes ?? {};
  if (typeof routes.file_base_url === "string" && routes.file_base_url) return safeUrlValue(routes.file_base_url).replace(/\/+$/, "");
  return "/files";
}

function platformBase(env: FilterEnv): string {
  const routes = env.routes ?? {};
  if (typeof routes.platform_assets_url === "string" && routes.platform_assets_url) return safeUrlValue(routes.platform_assets_url).replace(/\/+$/, "");
  return "/vendiac-assets";
}

const LEGACY_SIZES: Record<string, number | null> = {
  pico: 16, icon: 32, thumb: 50, small: 100, compact: 160, medium: 240, large: 480, grande: 600, original: null, master: null,
};

export function legacyImageSize(url: string, sizeArg: unknown): string {
  if (!url) return "";
  const size = sizeArg === undefined || sizeArg === null || sizeArg === "" ? "small" : str(sizeArg).toLowerCase();
  let width: number | null = null;
  let height: number | null = null;
  if (Object.prototype.hasOwnProperty.call(LEGACY_SIZES, size)) {
    width = LEGACY_SIZES[size];
  } else {
    const m = /^(\d*)x(\d*)$/.exec(size);
    if (m) {
      width = m[1] ? Number(m[1]) : null;
      height = m[2] ? Number(m[2]) : null;
    } else return url;
  }
  if (width === null && height === null) return url;
  return withParams(url, { ...(width ? { width } : {}), ...(height ? { height } : {}) });
}

const PLACEHOLDERS: Record<string, string> = {
  image: '<rect width="100" height="100" fill="#e5e5e5"/><circle cx="35" cy="36" r="9" fill="#bdbdbd"/><path d="M12 82 38 52l16 18 12-12 22 24z" fill="#bdbdbd"/>',
  collection: '<rect width="100" height="100" fill="#e5e5e5"/><rect x="18" y="22" width="28" height="26" rx="2" fill="#bdbdbd"/><rect x="54" y="22" width="28" height="26" rx="2" fill="#c9c9c9"/><rect x="18" y="54" width="28" height="26" rx="2" fill="#c9c9c9"/><rect x="54" y="54" width="28" height="26" rx="2" fill="#bdbdbd"/>',
  product: '<rect width="100" height="100" fill="#e5e5e5"/><path d="M30 34h40l-4 46H34z" fill="#bdbdbd"/><path d="M40 34a10 10 0 0 1 20 0" fill="none" stroke="#9e9e9e" stroke-width="3"/>',
  lifestyle: '<rect width="100" height="100" fill="#e5e5e5"/><circle cx="72" cy="28" r="10" fill="#c9c9c9"/><path d="M0 78 30 46l22 24 14-12 34 30v12H0z" fill="#bdbdbd"/>',
};

function placeholderKind(name: string): string {
  const n = name.toLowerCase();
  if (n.startsWith("collection")) return "collection";
  if (n.startsWith("product")) return "product";
  if (n.startsWith("lifestyle")) return "lifestyle";
  return "image";
}

const ERROR_MESSAGES: Record<string, string> = {
  blank: "can't be blank",
  invalid: "is invalid",
  taken: "has already been taken",
  too_short: "is too short",
  too_long: "is too long",
  not_a_number: "is not a number",
  inclusion: "is not included in the list",
  exclusion: "is reserved",
  confirmation: "doesn't match confirmation",
  accepted: "must be accepted",
  already_enabled: "is already enabled",
  contains_html_tags: "cannot contain HTML tags",
  contains_url: "cannot contain a URL",
  customer_already_enabled: "Customer is already enabled",
  password_too_short: "Password is too short",
};

function humanize(s: string): string {
  const t = s.replace(/[_-]+/g, " ").trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export const htmlUrlFilters: Record<string, Impl> = {
  // ---------------- Liquid: HTML ----------------
  escape_once: (val) => safe(escapeHtml(str(val)).replace(/&amp;(#\d+|#x[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]*);/g, "&$1;")),
  link_to: (val, args, _env, n) => {
    const href = safeUrlValue(str(args[0]));
    const title = n && n.title !== undefined ? str(n.title) : "";
    const cls = n && n.class !== undefined ? ' class="' + escapeAttrValue(str(n.class)) + '"' : "";
    const titleAttr = n && n.class !== undefined && n.title === undefined ? "" : ' title="' + escapeAttrValue(title) + '"';
    return safe("<a" + cls + ' href="' + escapeAttrValue(href) + '"' + titleAttr + ' rel="nofollow"' + attrsFromNamed(n, new Set(["class", "title", "href", "rel"])) + ">" + escapeHtml(str(val)) + "</a>");
  },
  preload_tag: (val, args, _env, n) => {
    const href = safeUrlValue(str(val));
    if (!href) return "";
    const as = n && n.as !== undefined ? str(n.as) : args[0] !== undefined ? str(args[0]) : "";
    const named = n && n.as === undefined && args[0] !== undefined ? { ...n } : n;
    return safe("<link" + (as ? ' as="' + escapeAttrValue(as) + '"' : "") + ' href="' + escapeAttrValue(href) + '" rel="preload"' + attrsFromNamed(named, new Set(["as", "href", "rel"])) + ">");
  },
  placeholder_svg_tag: (val, args, _env, n) => {
    const name = str(val) || "image";
    const cls = args[0] !== undefined ? str(args[0]) : n && n.class !== undefined ? str(n.class) : "";
    const kind = placeholderKind(name);
    return safe('<svg' + (cls ? ' class="' + escapeAttrValue(cls) + '"' : "") + ' xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" role="img" aria-label="' + escapeAttrValue(name) + '" data-placeholder="' + escapeAttrValue(kind) + '">' + PLACEHOLDERS[kind] + "</svg>");
  },
  inline_asset_content: (val, _args, env) => {
    const name = str(val).replace(/^\/+/, "").replace(/^assets\//, "");
    if (!name || name.includes("..")) return "";
    const scope = scopeOf(env);
    const assets = isRecord(scope.__assets) ? scope.__assets : isRecord(rec(scope.store).assets) ? (rec(scope.store).assets as Record<string, unknown>) : isRecord(rec(scope.theme).assets) ? (rec(scope.theme).assets as Record<string, unknown>) : null;
    if (!assets || !Object.prototype.hasOwnProperty.call(assets, name)) return "";
    const content = assets[name];
    if (typeof content !== "string") return "";
    if (/\.svg$/i.test(name)) {
      // Only inline SVG without scripts or event handlers.
      if (/<script[\s\S]*?<\/script>/i.test(content) || /\son[a-z]+\s*=/i.test(content) || /javascript:/i.test(content)) return "";
    }
    if (!/\.(svg|js|css)$/i.test(name)) return "";
    if (/\.js$/i.test(name) && /<\/script/i.test(content)) return "";
    if (/\.css$/i.test(name) && /<\/style/i.test(content)) return "";
    return safe(content);
  },
  default_pagination: (val, args, env, n) => {
    const p = isRecord(val) ? val : rec(scopeOf(env).paginate);
    const pages = Math.max(0, Math.trunc(toNum(p.pages)));
    const current = Math.max(1, Math.trunc(toNum(p.current_page)) || 1);
    if (pages <= 1) return "";
    const prevLabel = n && n.previous !== undefined ? str(n.previous) : "&laquo; Previous";
    const nextLabel = n && n.next !== undefined ? str(n.next) : "Next &raquo;";
    const anchorId = n && n.anchor !== undefined ? "#" + encodeURIComponent(str(n.anchor)) : "";
    const request = rec(scopeOf(env).request);
    const path = typeof request.path === "string" && request.path ? request.path : "";
    const query = isRecord(request.query) ? request.query : {};
    const urlFor = (page: number): string => {
      const params: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(query)) if (k !== "page") params[encodeURIComponent(k)] = encodeURIComponent(str(v));
      if (page > 1) params.page = page;
      return withParams(path || "", params) + anchorId;
    };
    const parts: string[] = [];
    const prev = isRecord(p.previous) ? p.previous : p.previous ? { url: urlFor(current - 1) } : null;
    const next = isRecord(p.next) ? p.next : p.next ? { url: urlFor(current + 1) } : null;
    if (current > 1) parts.push('<span class="prev">' + '<a href="' + escapeAttrValue(safeUrlValue(str(prev?.url ?? urlFor(current - 1)))) + '">' + (n && n.previous !== undefined ? escapeHtml(prevLabel) : prevLabel) + "</a></span>");
    const window: (number | "gap")[] = [];
    for (let i = 1; i <= pages; i++) {
      if (i === 1 || i === pages || Math.abs(i - current) <= 1) window.push(i);
      else if (window[window.length - 1] !== "gap") window.push("gap");
    }
    for (const w of window) {
      if (w === "gap") { parts.push('<span class="deco">&hellip;</span>'); continue; }
      if (w === current) parts.push('<span class="page current">' + w + "</span>");
      else parts.push('<span class="page"><a href="' + escapeAttrValue(safeUrlValue(urlFor(w))) + '" title="">' + w + "</a></span>");
    }
    if (current < pages) parts.push('<span class="next"><a href="' + escapeAttrValue(safeUrlValue(str(next?.url ?? urlFor(current + 1)))) + '">' + (n && n.next !== undefined ? escapeHtml(nextLabel) : nextLabel) + "</a></span>");
    return safe('<div class="pagination">' + parts.join(" ") + "</div>");
  },
  default_errors: (val) => {
    const errs = val;
    const items: string[] = [];
    if (Array.isArray(errs)) {
      for (const e of errs) {
        if (typeof e === "string") items.push(ERROR_MESSAGES[e] ? humanize("error") + " " + ERROR_MESSAGES[e] : e);
        else if (isRecord(e)) items.push(str(e.message ?? e.code ?? ""));
      }
    } else if (isRecord(errs)) {
      const list = Array.isArray(errs.errors) ? errs.errors : null;
      if (list && list.every((x) => typeof x === "string") && !("messages" in errs)) {
        for (const e of list as string[]) items.push(e);
      }
      const messages = isRecord(errs.messages) ? errs.messages : list ? null : errs;
      if (messages) {
        for (const [field, msg] of Object.entries(messages)) {
          if (field === "errors" || field === "translated_fields") continue;
          const m = str(msg);
          if (!m) continue;
          const text = ERROR_MESSAGES[m] ?? m;
          items.push(field === "form" ? text : humanize(field) + " " + text);
        }
      }
    } else if (typeof errs === "string" && errs) {
      items.push(ERROR_MESSAGES[errs] ?? errs);
    }
    if (!items.length) return "";
    return safe('<div class="errors"><ul>' + items.map((x) => "<li>" + escapeHtml(x) + "</li>").join("") + "</ul></div>");
  },

  // ---------------- Liquid: URL and assets ----------------
  url_escape: (val) => urlEscape(str(val), false),
  url_param_escape: (val) => urlEscape(str(val), true),
  file_url: (val, _args, env) => {
    const s = str(val).replace(/^\/+/, "").replace(/^files\//, "");
    if (!s || !safeUrlValue(s)) return "";
    if (/^(https?:)?\/\//.test(s)) return s;
    return filesBase(env) + "/" + s;
  },
  global_asset_url: (val, _args, env) => {
    const s = str(val).replace(/^\/+/, "");
    if (!s || !safeUrlValue(s) || s.includes("..")) return "";
    return platformBase(env) + "/global/" + s;
  },
  storefront_asset_url: (val, _args, env) => {
    // Migration compatibility: resolves to Vendiac platform storefront assets.
    const s = str(val).replace(/^\/+/, "");
    if (!s || !safeUrlValue(s) || s.includes("..")) return "";
    return platformBase(env) + "/storefront/" + s;
  },
  url_for_type: (val) => routeCollectionsTypes(str(val)),
  url_for_vendor: (val) => "/collections/vendors?q=" + encodeQueryValue(str(val)),
  within: (val, args) => {
    const url = str(val);
    const coll = args[0];
    let handle = "";
    if (typeof coll === "string") handle = coll;
    else if (isRecord(coll) && typeof coll.handle === "string") handle = coll.handle;
    if (!url || !handle) return url;
    if (/^\/collections\//.test(url)) return url;
    return "/collections/" + encodeURIComponent(handle) + (url.startsWith("/") ? url : "/" + url);
  },
  link_to_type: (val, _args, _env, n) => safe(anchor("/collections/types?q=" + encodeQueryValue(str(val)), str(val), str(val), n)),
  link_to_vendor: (val, _args, _env, n) => safe(anchor("/collections/vendors?q=" + encodeQueryValue(str(val)), str(val), str(val), n)),
  link_to_tag: (val, _args, env) => {
    const tag = str(val);
    const { base } = tagContext(env);
    return safe('<a href="' + escapeAttrValue(safeUrlValue(tagPath(base, [tag]))) + '" title="Show products matching tag ' + escapeAttrValue(tag) + '">' + escapeHtml(tag) + "</a>");
  },
  link_to_add_tag: (val, _args, env) => {
    const tag = str(val);
    const { base, current } = tagContext(env);
    const tags = current.some((t) => t.toLowerCase() === tag.toLowerCase()) ? current : [...current, tag];
    return safe('<a href="' + escapeAttrValue(safeUrlValue(tagPath(base, tags))) + '" title="Show products matching tag ' + escapeAttrValue(tags.join(" + ")) + '">' + escapeHtml(tag) + "</a>");
  },
  link_to_remove_tag: (val, _args, env) => {
    const tag = str(val);
    const { base, current } = tagContext(env);
    const tags = current.filter((t) => t.toLowerCase() !== tag.toLowerCase());
    return safe('<a href="' + escapeAttrValue(safeUrlValue(tagPath(base, tags))) + '" title="Remove tag ' + escapeAttrValue(tag) + '">' + escapeHtml(tag) + "</a>");
  },
  highlight_active_tag: (val, _args, env) => {
    const tag = str(val);
    const { current } = tagContext(env);
    if (current.some((t) => t.toLowerCase() === tag.toLowerCase())) return safe('<span class="active">' + escapeHtml(tag) + "</span>");
    return safe(escapeHtml(tag));
  },

  // ---------------- Vendiac-native URL helpers ----------------
  url_param: (val, args) => {
    const url = str(val);
    const key = str(args[0]);
    const q = url.indexOf("?");
    if (q < 0 || !key) return null;
    const qs = url.slice(q + 1).split("#")[0];
    for (const part of qs.split("&")) {
      if (!part) continue;
      const eq = part.indexOf("=");
      const k = decodeURIComponentSafe((eq >= 0 ? part.slice(0, eq) : part).replace(/\+/g, " "));
      if (k === key) return eq >= 0 ? decodeURIComponentSafe(part.slice(eq + 1).replace(/\+/g, " ")) : "";
    }
    return null;
  },
  add_query_param: (val, args) => {
    const url = safeUrlValue(str(val));
    const key = str(args[0]);
    if (!url || !key) return url;
    return withParams(url, { [encodeURIComponent(key)]: encodeURIComponent(str(args[1])) });
  },
  remove_query_param: (val, args) => {
    const url = str(val);
    const key = str(args[0]);
    const q = url.indexOf("?");
    if (q < 0 || !key) return url;
    const hashIdx = url.indexOf("#", q);
    const hash = hashIdx >= 0 ? url.slice(hashIdx) : "";
    const qs = url.slice(q + 1, hashIdx >= 0 ? hashIdx : undefined);
    const kept = qs.split("&").filter((part) => {
      if (!part) return false;
      const eq = part.indexOf("=");
      return decodeURIComponentSafe(eq >= 0 ? part.slice(0, eq) : part) !== key;
    });
    return url.slice(0, q) + (kept.length ? "?" + kept.join("&") : "") + hash;
  },
  absolute_url: (val, args, env) => {
    const url = safeUrlValue(str(val));
    if (/^https?:\/\//i.test(url)) return url;
    const store = rec(scopeOf(env).store);
    const shop = rec(scopeOf(env).shop);
    let origin = typeof args[0] === "string" && args[0] ? args[0] : typeof store.url === "string" && store.url ? store.url : typeof shop.url === "string" && shop.url ? shop.url : typeof store.domain === "string" && store.domain ? "https://" + store.domain : "";
    origin = origin.replace(/\/+$/, "");
    if (!origin) return url;
    if (!/^https?:\/\//i.test(origin)) origin = "https://" + origin;
    if (url.startsWith("//")) return origin.split(":")[0] + ":" + url;
    return origin + (url.startsWith("/") ? url : "/" + url);
  },
  share_link: (val, args, env, n) => {
    const url = htmlUrlFilters.absolute_url(val, [], env, undefined) as string;
    const network = str(args[0] ?? "facebook").toLowerCase();
    const text = str(n?.text ?? args[1] ?? "");
    const u = encodeURIComponent(url);
    switch (network) {
      case "facebook": return "https://www.facebook.com/sharer/sharer.php?u=" + u;
      case "x": case "twitter": return "https://twitter.com/intent/tweet?url=" + u + (text ? "&text=" + encodeURIComponent(text) : "");
      case "line": return "https://social-plugins.line.me/lineit/share?url=" + u;
      case "pinterest": return "https://pinterest.com/pin/create/button/?url=" + u + (text ? "&description=" + encodeURIComponent(text) : "");
      case "whatsapp": return "https://wa.me/?text=" + encodeURIComponent((text ? text + " " : "") + url);
      case "telegram": return "https://t.me/share/url?url=" + u + (text ? "&text=" + encodeURIComponent(text) : "");
      case "email": return "mailto:?subject=" + encodeURIComponent(text) + "&body=" + u;
      default: return url;
    }
  },
  line_share_link: (val, _args, env) => "https://social-plugins.line.me/lineit/share?url=" + encodeURIComponent(htmlUrlFilters.absolute_url(val, [], env, undefined) as string),
  tel_link: (val) => {
    const digits = str(val).replace(/[^\d+]/g, "").replace(/(?!^)\+/g, "");
    return digits ? "tel:" + digits : "";
  },
  mailto_link: (val, args, _env, n) => {
    const email = str(val).trim();
    if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email)) return "";
    const params: string[] = [];
    const subject = n?.subject ?? args[0];
    const body = n?.body ?? args[1];
    if (subject !== undefined) params.push("subject=" + encodeURIComponent(str(subject)));
    if (body !== undefined) params.push("body=" + encodeURIComponent(str(body)));
    return "mailto:" + email + (params.length ? "?" + params.join("&") : "");
  },
};

function routeCollectionsTypes(type: string): string {
  return "/collections/types?q=" + encodeQueryValue(type);
}

function decodeURIComponentSafe(s: string): string {
  try { return decodeURIComponent(s); } catch { return s; }
}


