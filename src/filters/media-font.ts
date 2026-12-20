/** Media and font filters: legacy *_img_url, img_tag, video/external video/model/media tags, fonts, srcset. */

import { safe } from "./safe-html.js";
import {
  str, toNum, escapeHtml, escapeAttrValue, safeUrlValue, withParams, assetBase, imageSrcOf, isRecord, rec, scopeOf,
  attrsFromNamed, named, type FilterEnv, type NamedArgs,
} from "./util.js";
import { legacyImageSize } from "./html-url.js";

type Impl = (val: unknown, args: unknown[], env: FilterEnv, n: NamedArgs) => unknown;

function srcOf(val: unknown): string {
  return safeUrlValue(imageSrcOf(val).url);
}

function legacySized(val: unknown, args: unknown[], n: NamedArgs): string {
  const url = srcOf(val);
  if (!url) return "";
  const size = n && n.size !== undefined ? n.size : args[0];
  let out = legacyImageSize(url, size);
  if (n) {
    const extra: Record<string, unknown> = {};
    if (n.crop) extra.crop = encodeURIComponent(str(n.crop));
    if (n.format) extra.format = encodeURIComponent(str(n.format));
    if (n.scale) extra.scale = encodeURIComponent(str(n.scale));
    out = withParams(out, extra);
  }
  return out;
}

function boolAttr(name: string, v: unknown, dflt: boolean): string {
  const on = v === undefined ? dflt : !(v === false || v === "false" || v === 0 || v === null);
  return on ? " " + name : "";
}

function mediaSources(val: unknown): { url: string; mime: string; format: string; height?: number; width?: number }[] {
  if (!isRecord(val)) {
    if (typeof val === "string" && val) return [{ url: safeUrlValue(val), mime: mimeOf(val), format: formatOf(val) }];
    return [];
  }
  const list = Array.isArray(val.sources) ? val.sources : [];
  const out: { url: string; mime: string; format: string; height?: number; width?: number }[] = [];
  for (const s of list) {
    if (typeof s === "string") out.push({ url: safeUrlValue(s), mime: mimeOf(s), format: formatOf(s) });
    else if (isRecord(s)) {
      const url = safeUrlValue(str(s.url ?? s.src ?? ""));
      if (url) out.push({ url, mime: typeof s.mime_type === "string" ? s.mime_type : mimeOf(url), format: typeof s.format === "string" ? s.format : formatOf(url), height: typeof s.height === "number" ? s.height : undefined, width: typeof s.width === "number" ? s.width : undefined });
    }
  }
  if (!out.length) {
    const u = safeUrlValue(str(val.url ?? val.src ?? ""));
    if (u) out.push({ url: u, mime: mimeOf(u), format: formatOf(u) });
  }
  return out;
}

function formatOf(url: string): string {
  const m = /\.([a-z0-9]+)(?:[?#]|$)/i.exec(url);
  return m ? m[1].toLowerCase() : "";
}

function mimeOf(url: string): string {
  switch (formatOf(url)) {
    case "mp4": case "m4v": return "video/mp4";
    case "webm": return "video/webm";
    case "mov": return "video/quicktime";
    case "m3u8": return "application/x-mpegURL";
    case "glb": return "model/gltf-binary";
    case "gltf": return "model/gltf+json";
    case "usdz": return "model/vnd.usdz+zip";
    default: return "";
  }
}

function previewOf(val: unknown): string {
  if (!isRecord(val)) return "";
  const p = val.preview_image;
  if (typeof p === "string") return safeUrlValue(p);
  if (isRecord(p)) return safeUrlValue(str(p.src ?? p.url ?? ""));
  return "";
}

function videoHtml(val: unknown, n: NamedArgs, extraClass = ""): string {
  const sources = mediaSources(val);
  if (!sources.length) return "";
  const poster = n && n.poster !== undefined ? safeUrlValue(str(n.poster)) : previewOf(val);
  const cls = [extraClass, n && n.class !== undefined ? str(n.class) : ""].filter(Boolean).join(" ");
  let html = "<video" + (poster ? ' poster="' + escapeAttrValue(poster) + '"' : "");
  html += boolAttr("controls", n?.controls, true);
  html += boolAttr("autoplay", n?.autoplay, false);
  html += boolAttr("loop", n?.loop, false);
  html += boolAttr("muted", n?.muted, false);
  html += boolAttr("playsinline", n?.playsinline, false);
  if (n && n.preload !== undefined) html += ' preload="' + escapeAttrValue(str(n.preload)) + '"';
  if (cls) html += ' class="' + escapeAttrValue(cls) + '"';
  html += attrsFromNamed(n, new Set(["poster", "controls", "autoplay", "loop", "muted", "playsinline", "preload", "class", "image_size"]));
  html += ">";
  for (const s of sources) html += '<source src="' + escapeAttrValue(s.url) + '"' + (s.mime ? ' type="' + escapeAttrValue(s.mime) + '"' : "") + ">";
  if (poster) html += '<img src="' + escapeAttrValue(poster) + '">';
  html += "</video>";
  return html;
}

function externalInfo(val: unknown): { host: string; id: string; alt: string } {
  if (typeof val === "string") {
    const s = val;
    let m = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/.exec(s);
    if (m) return { host: "youtube", id: m[1], alt: "" };
    m = /vimeo\.com\/(?:video\/)?(\d+)/.exec(s);
    if (m) return { host: "vimeo", id: m[1], alt: "" };
    return { host: "", id: "", alt: "" };
  }
  if (!isRecord(val)) return { host: "", id: "", alt: "" };
  const host = str(val.host ?? "").toLowerCase();
  const id = str(val.external_id ?? val.video_id ?? "");
  if (host && id) return { host, id, alt: str(val.alt ?? "") };
  if (typeof val.url === "string") return { ...externalInfo(val.url), alt: str(val.alt ?? "") };
  return { host, id, alt: str(val.alt ?? "") };
}

const YT_PARAMS = new Set(["autoplay", "color", "controls", "loop", "modestbranding", "rel", "start", "end", "mute", "playsinline", "cc_load_policy", "enablejsapi", "playlist"]);
const VIMEO_PARAMS = new Set(["autoplay", "autopause", "background", "byline", "color", "controls", "loop", "muted", "portrait", "title", "transparent", "quality"]);

function externalUrl(val: unknown, n: NamedArgs): string {
  const info = externalInfo(val);
  if (!info.host || !info.id) return "";
  const params: [string, string][] = [];
  if (n) for (const [k, v] of Object.entries(n)) {
    const allowed = info.host === "youtube" ? YT_PARAMS : VIMEO_PARAMS;
    if (!allowed.has(k) || v === undefined || v === null) continue;
    let sv = typeof v === "boolean" ? (v ? "1" : "0") : str(v);
    if (k === "color" && info.host === "youtube") sv = sv === "white" ? "white" : "red";
    if (k === "color" && info.host === "vimeo") sv = sv.replace(/^#/, "");
    params.push([k, sv]);
  }
  if (info.host === "youtube" && n && n.loop === true && !params.some(([k]) => k === "playlist")) params.push(["playlist", info.id]);
  const qs = params.map(([k, v]) => encodeURIComponent(k) + "=" + encodeURIComponent(v)).join("&");
  const base = info.host === "youtube" ? "https://www.youtube.com/embed/" + encodeURIComponent(info.id) : "https://player.vimeo.com/video/" + encodeURIComponent(info.id);
  return base + (qs ? "?" + qs : "");
}

function modelHtml(val: unknown, n: NamedArgs): string {
  const sources = mediaSources(val).filter((s) => s.format !== "usdz" || true);
  if (!sources.length) return "";
  const glb = sources.find((s) => s.format === "glb") ?? sources[0];
  const usdz = sources.find((s) => s.format === "usdz");
  const poster = previewOf(val);
  const alt = isRecord(val) ? str(val.alt ?? "") : "";
  let html = '<model-viewer src="' + escapeAttrValue(glb.url) + '"';
  if (usdz) html += ' ios-src="' + escapeAttrValue(usdz.url) + '"';
  if (poster) html += ' poster="' + escapeAttrValue(poster) + '"';
  html += ' alt="' + escapeAttrValue(alt) + '"';
  html += boolAttr("camera-controls", n?.camera_controls, true);
  html += boolAttr("auto-rotate", n?.auto_rotate, false);
  html += boolAttr("ar", n?.ar, true);
  if (n && n.class !== undefined) html += ' class="' + escapeAttrValue(str(n.class)) + '"';
  html += attrsFromNamed(n, new Set(["camera_controls", "auto_rotate", "ar", "class", "image_size"]));
  html += "></model-viewer>";
  return html;
}

// ---------------- Fonts ----------------
export interface FontDrop {
  family: string;
  fallback_families: string;
  style: string;
  weight: number;
  system: boolean;
  url?: string;
  variants?: FontDrop[];
  [key: string]: unknown;
}

const SYSTEM_FONTS = new Set(["sans-serif", "serif", "monospace", "system-ui", "ui-sans-serif", "ui-serif", "ui-monospace", "cursive", "fantasy", "-apple-system", "blinkmacsystemfont"]);

function normalizeFamily(s: string): string {
  return s.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim().replace(/\b\w/g, (c) => c.toUpperCase());
}

export function parseFont(val: unknown): FontDrop | null {
  if (typeof val === "string") {
    const s = val.trim();
    if (!s) return null;
    const m = /^([a-z0-9_-]+?)_([ni])([1-9])$/i.exec(s);
    if (m) {
      const family = normalizeFamily(m[1]);
      return { family, fallback_families: SYSTEM_FONTS.has(m[1].toLowerCase()) ? "" : "sans-serif", style: m[2].toLowerCase() === "i" ? "italic" : "normal", weight: Number(m[3]) * 100, system: SYSTEM_FONTS.has(m[1].toLowerCase()) };
    }
    return { family: s, fallback_families: SYSTEM_FONTS.has(s.toLowerCase()) ? "" : "sans-serif", style: "normal", weight: 400, system: SYSTEM_FONTS.has(s.toLowerCase()) };
  }
  if (!isRecord(val)) return null;
  const family = str(val.family ?? val.name ?? "");
  if (!family) return null;
  const weightRaw = val.weight;
  const weight = typeof weightRaw === "number" ? weightRaw : /^\d+$/.test(str(weightRaw)) ? Number(weightRaw) : str(weightRaw) === "bold" ? 700 : 400;
  const variants = Array.isArray(val.variants) ? (val.variants.map(parseFont).filter(Boolean) as FontDrop[]) : undefined;
  return {
    ...val,
    family,
    fallback_families: typeof val.fallback_families === "string" ? val.fallback_families : SYSTEM_FONTS.has(family.toLowerCase()) ? "" : "sans-serif",
    style: str(val.style ?? "normal") || "normal",
    weight,
    system: val.system === true || SYSTEM_FONTS.has(family.toLowerCase()),
    url: typeof val.url === "string" ? val.url : undefined,
    variants,
  };
}

function fontSlug(f: FontDrop): string {
  return f.family.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") + "_" + (f.style === "italic" ? "i" : "n") + Math.round(f.weight / 100);
}

function quoteFamily(f: string): string {
  return /\s/.test(f) ? '"' + f.replace(/"/g, "") + '"' : f.replace(/[^a-zA-Z0-9-]/g, "");
}

function fontsBase(env: FilterEnv): string {
  const routes = env.routes ?? {};
  if (typeof routes.font_base_url === "string" && routes.font_base_url) return safeUrlValue(routes.font_base_url).replace(/\/+$/, "");
  return assetBase(env);
}

export function fontUrlOf(f: FontDrop, env: FilterEnv, format = "woff2"): string {
  if (f.system) return "";
  const fmt = /^(woff2|woff|ttf|otf)$/.test(format) ? format : "woff2";
  if (f.url) {
    const u = safeUrlValue(f.url);
    return fmt === "woff2" ? u : u.replace(/\.woff2(?=([?#]|$))/, "." + fmt);
  }
  return fontsBase(env) + "/fonts/" + fontSlug(f) + "." + fmt;
}

const WEIGHT_NAMES: Record<string, number> = { thin: 100, extralight: 200, light: 300, normal: 400, regular: 400, medium: 500, semibold: 600, bold: 700, extrabold: 800, black: 900 };

function pickVariant(f: FontDrop, style: string, weight: number): FontDrop | null {
  const list = f.variants ?? [];
  return list.find((v) => v.style === style && v.weight === weight) ?? null;
}

export const mediaFontFilters: Record<string, Impl> = {
  // ---------------- Liquid: media ----------------
  img_url: (val, args, _env, n) => legacySized(val, args, n),
  product_img_url: (val, args, _env, n) => legacySized(val, args, n),
  collection_img_url: (val, args, _env, n) => legacySized(val, args, n),
  article_img_url: (val, args, _env, n) => legacySized(val, args, n),
  asset_img_url: (val, args, env, n) => {
    const s = str(val);
    if (!s) return "";
    const url = /^(https?:)?\/\//.test(s) || s.startsWith("/") ? s : assetBase(env) + "/" + s.replace(/^\.?\//, "").replace(/^assets\//, "");
    return legacySized(url, args, n);
  },
  file_img_url: (val, args, env, n) => {
    const s = str(val);
    if (!s) return "";
    const routes = env.routes ?? {};
    const base = typeof routes.file_base_url === "string" && routes.file_base_url ? routes.file_base_url.replace(/\/+$/, "") : "/files";
    const url = /^(https?:)?\/\//.test(s) || s.startsWith("/") ? s : base + "/" + s.replace(/^files\//, "");
    return legacySized(url, args, n);
  },
  img_tag: (val, args, _env, n) => {
    const info = imageSrcOf(val);
    if (!info.url) return "";
    let url = safeUrlValue(info.url);
    if (!url) return "";
    const alt = args[0] !== undefined ? str(args[0]) : info.alt;
    const cls = args[1] !== undefined ? str(args[1]) : "";
    const size = args[2] !== undefined ? str(args[2]) : "";
    let dims = "";
    if (size) {
      url = legacyImageSize(url, size);
      const m = /^(\d*)x(\d*)$/.exec(size.toLowerCase());
      if (m) {
        if (m[1]) dims += ' width="' + Number(m[1]) + '"';
        if (m[2]) dims += ' height="' + Number(m[2]) + '"';
      }
    } else {
      if (info.width) dims += ' width="' + Math.trunc(info.width) + '"';
      if (info.height) dims += ' height="' + Math.trunc(info.height) + '"';
    }
    return safe('<img src="' + escapeAttrValue(url) + '" alt="' + escapeAttrValue(alt) + '"' + (args[1] !== undefined ? ' class="' + escapeAttrValue(cls) + '"' : "") + dims + attrsFromNamed(n, new Set(["src", "alt"])) + " />");
  },
  video_tag: (val, _args, _env, n) => {
    const html = videoHtml(val, n);
    return html ? safe(html) : "";
  },
  external_video_url: (val, args, _env, n) => externalUrl(val, n ?? (args.length ? undefined : undefined)),
  external_video_tag: (val, _args, env, n) => {
    const url = typeof val === "string" && /^https:\/\/(www\.)?(youtube\.com\/embed|player\.vimeo\.com\/video)\//.test(val) ? val : externalUrl(val, undefined);
    const safeSrc = safeUrlValue(url);
    if (!safeSrc) return "";
    let alt = externalInfo(val).alt;
    if (!alt) alt = str(rec(scopeOf(env).product).title ?? "");
    const cls = n && n.class !== undefined ? ' class="' + escapeAttrValue(str(n.class)) + '"' : "";
    return safe('<iframe' + cls + ' src="' + escapeAttrValue(safeSrc) + '" title="' + escapeAttrValue(alt) + '" frameborder="0" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture" allowfullscreen' + attrsFromNamed(n, new Set(["class", "src", "title"])) + "></iframe>");
  },
  model_viewer_tag: (val, _args, _env, n) => {
    const html = modelHtml(val, n);
    return html ? safe(html) : "";
  },
  media_tag: (val, _args, _env, n) => {
    const type = isRecord(val) ? str(val.media_type ?? val.type ?? "") : "";
    let html = "";
    if (type === "video") html = videoHtml(val, n);
    else if (type === "external_video") html = mediaFontFilters.external_video_tag(val, [], _env, n) instanceof Object ? ((mediaFontFilters.external_video_tag(val, [], _env, n) as { html?: string }).html ?? "") : "";
    else if (type === "model") html = modelHtml(val, n);
    else {
      const info = imageSrcOf(val);
      const url = safeUrlValue(info.url);
      if (!url) return "";
      let sized = url;
      if (n && n.image_size !== undefined) sized = legacyImageSize(url, n.image_size);
      html = '<img src="' + escapeAttrValue(sized) + '" alt="' + escapeAttrValue(info.alt) + '"' + (info.width ? ' width="' + info.width + '"' : "") + (info.height ? ' height="' + info.height + '"' : "") + ' loading="lazy">';
    }
    return html ? safe(html) : "";
  },

  // ---------------- Liquid: fonts ----------------
  font_url: (val, args, env) => {
    const f = parseFont(val);
    if (!f) return "";
    return fontUrlOf(f, env, args[0] === undefined ? "woff2" : str(args[0]));
  },
  font_face: (val, args, env, n) => {
    const f = parseFont(val);
    if (!f || f.system) return "";
    const display = n && n.font_display !== undefined ? str(n.font_display) : args[0] !== undefined ? str(args[0]) : "swap";
    const url = fontUrlOf(f, env);
    const format = /\.woff2(\?|$)/.test(url) ? "woff2" : /\.woff(\?|$)/.test(url) ? "woff" : /\.otf(\?|$)/.test(url) ? "opentype" : /\.ttf(\?|$)/.test(url) ? "truetype" : "woff2";
    return safe('@font-face {\n  font-family: ' + quoteFamily(f.family) + ";\n  font-weight: " + f.weight + ";\n  font-style: " + (f.style === "italic" || f.style === "oblique" ? f.style : "normal") + ";\n  font-display: " + (/^(auto|block|swap|fallback|optional)$/.test(display) ? display : "swap") + ';\n  src: url("' + url.replace(/"/g, "%22") + '") format("' + format + '");\n}');
  },
  font_modify: (val, args) => {
    const f = parseFont(val);
    if (!f) return null;
    const prop = str(args[0]).toLowerCase();
    const arg = str(args[1]).toLowerCase();
    let style = f.style;
    let weight = f.weight;
    if (prop === "style") {
      if (arg === "italic" || arg === "oblique") style = "italic";
      else if (arg === "normal") style = "normal";
      else return null;
    } else if (prop === "weight") {
      if (arg === "bold") weight = weight + 300;
      else if (arg === "normal" || arg === "regular") weight = 400;
      else if (arg === "bolder") weight = weight + 100;
      else if (arg === "lighter") weight = weight - 100;
      else if (/^[+-]\d+$/.test(arg)) weight = weight + Number(arg);
      else if (/^\d+$/.test(arg)) weight = Number(arg);
      else if (WEIGHT_NAMES[arg] !== undefined) weight = WEIGHT_NAMES[arg];
      else return null;
      weight = Math.min(900, Math.max(100, Math.round(weight / 100) * 100));
    } else return null;
    const variant = pickVariant(f, style, weight);
    if (variant) return { ...variant, variants: f.variants };
    const out: FontDrop = { ...f, style, weight };
    if (!f.url) delete out.url;
    return out;
  },

  // ---------------- Vendiac-native media ----------------
  srcset: (val, args, _env, n) => {
    const url = srcOf(val);
    if (!url) return "";
    let widths: number[] = [360, 720, 1080, 1440];
    const raw = args[0] ?? n?.widths;
    if (typeof raw === "string") widths = raw.split(",").map((x) => Math.trunc(Number(x.trim())));
    else if (Array.isArray(raw)) widths = raw.map((x) => Math.trunc(Number(x)));
    widths = [...new Set(widths.filter((w) => Number.isFinite(w) && w > 0 && w <= 5760))].sort((a, b) => a - b);
    return widths.map((w) => withParams(url, { width: w }) + " " + w + "w").join(", ");
  },
  aspect_ratio: (val) => {
    if (!isRecord(val)) return null;
    const src = isRecord(val.preview_image) ? val.preview_image : val;
    const w = toNum(src.width ?? val.width);
    const h = toNum(src.height ?? val.height);
    if (!w || !h) return typeof val.aspect_ratio === "number" ? val.aspect_ratio : null;
    return Math.round((w / h) * 10000) / 10000;
  },
};
void named;
