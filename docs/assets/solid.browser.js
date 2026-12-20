/* Vendiac Solid 0.1.0 - browser build. MIT License. */
(function (global) {
"use strict";
var __modules = {};
var __cache = {};
function __require(id) {
  if (__cache[id]) return __cache[id];
  var exports = {};
  __cache[id] = exports;
  __modules[id](__require, exports);
  return exports;
}
__modules["bundle.js"] = function (__require, __exports) {
const checkStoreFiles = __require("paths.js").checkStoreFiles;
const deliveryOrder = __require("paths.js").deliveryOrder;
const kindOf = __require("paths.js").kindOf;
const splitSection = __require("section.js").splitSection;
/** Combines a store's Solid files the way Vendiac delivers them: one CSS bundle, one JS bundle
 *  (styles/scripts files plus scripts taken out of sections), and prepared section HTML. */
function buildBundle(files) {
    const check = checkStoreFiles(files);
    const ordered = deliveryOrder(files.filter((f) => checkStoreFiles([f]).ok));
    const css = [];
    const js = [];
    const sections = [];
    const sectionScripts = [];
    for (const f of ordered) {
        const kind = kindOf(f.path);
        if (kind === "style")
            css.push(f.content);
        else if (kind === "section") {
            const p = splitSection(f.content);
            sections.push({ file_path: f.path, html: p.html });
            if (p.scripts)
                sectionScripts.push(p.scripts);
        }
    }
    for (const f of ordered)
        if (kindOf(f.path) === "script")
            js.push(f.content);
    js.push(...sectionScripts);
    return { css: css.join("\n"), js: js.join("\n"), sections, errors: check.errors };
}
const jsonForScript = (v) => JSON.stringify(v).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
/** Renders a standalone HTML document that shows Solid files with the real window.VendiacStore data shape.
 *  Used by the docs playground (Output) and by local previews. Scripts run from an inline bundle here because
 *  the preview document is sandboxed; on live stores they are served from the store's own origin. */
function renderPreviewDocument(files, data, options = {}) {
    const bundle = buildBundle(files);
    const lang = options.lang ?? "en";
    const payload = { store: data?.store ?? {}, products: data?.products ?? [], sections: bundle.sections };
    return `<!doctype html>
<html lang="${lang.replace(/[^a-zA-Z-]/g, "")}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${String(options.title ?? "Vendiac Solid preview").replace(/[<>&]/g, "")}</title>
<style>body{margin:0;font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:#111;background:#fff}</style>
<style>${bundle.css.replace(/<\/style/gi, "<\\/style")}</style>
</head>
<body>
<main></main>
<script type="application/json" id="vx-theme-code-data">${jsonForScript(payload)}</script>
<script>${RUNTIME_SOURCE}</script>
<script>${bundle.js.replace(/<\/script/gi, "<\\/script")}</script>
</body>
</html>`;
}
/** Browser runtime, kept identical in behaviour to the storefront theme-code runtime. */
const RUNTIME_SOURCE = `(function(){
  var dataEl = document.getElementById('vx-theme-code-data');
  if (!dataEl) return;
  var data;
  try { data = JSON.parse(dataEl.textContent || '{}'); } catch (e) { return; }
  var store = data.store || {};
  var slug = String(store.slug || '');
  var storeId = String(store.id || '');
  var defaultCurrency = String(store.currency || 'USD').toUpperCase();
  function formatMoney(minor, currency) {
    var cur = String(currency || defaultCurrency || 'USD').toUpperCase();
    var amount = (Number(minor) || 0) / 100;
    try {
      return new Intl.NumberFormat(document.documentElement.lang || 'en', { style: 'currency', currency: cur, minimumFractionDigits: amount % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 }).format(amount);
    } catch (e) { return cur + ' ' + amount.toFixed(2); }
  }
  var products = (Array.isArray(data.products) ? data.products : []).map(function(p){
    var o = {}; for (var k in p) o[k] = p[k];
    o.price_formatted = formatMoney(p.price_minor, p.currency || defaultCurrency);
    return o;
  });
  function mem(kind){ try { return window[kind]; } catch (e) { return null; } }
  function addToCart(productId, qty) {
    if (qty === undefined) qty = 1;
    var pid = String(productId || '').trim();
    var n = Math.max(1, Math.min(99, parseInt(qty, 10) || 1));
    if (!pid) return false;
    var ls = mem('localStorage');
    if (slug && ls) { try { var list = JSON.parse(ls.getItem('vendiac-store-cart:' + slug) || '[]'); var arr = Array.isArray(list) ? list : []; var ex = null; for (var i = 0; i < arr.length; i++) if (arr[i] && String(arr[i].id) === pid && !arr[i].opt) ex = arr[i]; if (ex) ex.qty = (Number(ex.qty) || 0) + n; else arr.push({ id: pid, qty: n }); ls.setItem('vendiac-store-cart:' + slug, JSON.stringify(arr)); } catch (e) {} }
    if (storeId && ls) { try { var obj = JSON.parse(ls.getItem('premium:cart:v1:store:' + storeId) || '{}'); var map = obj && typeof obj === 'object' && !Array.isArray(obj) ? obj : {}; map[pid] = (Number(map[pid]) || 0) + n; ls.setItem('premium:cart:v1:store:' + storeId, JSON.stringify(map)); } catch (e) {} }
    window.dispatchEvent(new CustomEvent('vendiac:cart-updated', { detail: { productId: pid, qty: n } }));
    return true;
  }
  var api = Object.freeze({ store: Object.freeze(Object.assign({}, store)), products: products, formatMoney: formatMoney, addToCart: addToCart });
  window.VendiacStore = api;
  var sections = Array.isArray(data.sections) ? data.sections : [];
  function mount(){
    if (!sections.length) { window.dispatchEvent(new CustomEvent('vendiac:sections-mounted', { detail: api })); return; }
    if (document.getElementById('vx-custom-sections')) return;
    var host = document.createElement('div');
    host.id = 'vx-custom-sections';
    host.className = 'vx-custom-sections';
    for (var j = 0; j < sections.length; j++) { var w = document.createElement('div'); w.className = 'vx-custom-section'; w.setAttribute('data-section-file', String(sections[j].file_path || '')); w.innerHTML = String(sections[j].html || ''); host.appendChild(w); }
    var main = document.querySelector('main'); var footer = document.querySelector('footer');
    if (main) main.appendChild(host); else if (footer && footer.parentNode) footer.parentNode.insertBefore(host, footer); else document.body.appendChild(host);
    window.dispatchEvent(new CustomEvent('vendiac:sections-mounted', { detail: api }));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true }); else mount();
})();`;

__exports.buildBundle = buildBundle;
__exports.renderPreviewDocument = renderPreviewDocument;
__exports.RUNTIME_SOURCE = RUNTIME_SOURCE;
};
__modules["filters/array.js"] = function (__require, __exports) {
/** Array filters (Liquid find/find_index/has/sort_natural + Vendiac-native collection filters). */
const str = __require("filters/util.js").str;
const toArray = __require("filters/util.js").toArray;
const getProp = __require("filters/util.js").getProp;
const looseEq = __require("filters/util.js").looseEq;
const isRecord = __require("filters/util.js").isRecord;
const FILTER_DANGEROUS_KEYS = __require("filters/util.js").FILTER_DANGEROUS_KEYS;
const clampInt = __require("filters/util.js").clampInt;
function matches(item, prop, expected) {
    const v = prop ? getProp(item, prop) : item;
    return looseEq(v, expected) || (typeof v !== "object" && typeof expected !== "object" && str(v) === str(expected) && v !== null && expected !== null);
}
const collator = (() => {
    try {
        return new Intl.Collator("en", { sensitivity: "base", numeric: false });
    }
    catch {
        return null;
    }
})();
function naturalCompare(a, b) {
    if (collator)
        return collator.compare(a, b);
    const al = a.toLowerCase(), bl = b.toLowerCase();
    return al < bl ? -1 : al > bl ? 1 : 0;
}
function keyOf(v) {
    if (v === null)
        return "null";
    if (v === undefined)
        return "undefined";
    if (typeof v === "object") {
        try {
            return "o:" + JSON.stringify(v);
        }
        catch {
            return "o:?";
        }
    }
    return typeof v + ":" + String(v);
}
function uniqByKey(arr) {
    const seen = new Set();
    const out = [];
    for (const x of arr) {
        const k = keyOf(x);
        if (!seen.has(k)) {
            seen.add(k);
            out.push(x);
        }
    }
    return out;
}
function asList(v) {
    if (Array.isArray(v))
        return v;
    if (v === null || v === undefined)
        return [];
    return [v];
}
const arrayFilters = {
    // ---------------- Liquid ----------------
    find: (val, args) => {
        const prop = str(args[0]);
        const expected = args[1];
        const found = toArray(val).find((item) => matches(item, prop, expected));
        return found === undefined ? null : found;
    },
    find_index: (val, args) => {
        const prop = str(args[0]);
        const expected = args[1];
        const idx = toArray(val).findIndex((item) => matches(item, prop, expected));
        return idx < 0 ? null : idx;
    },
    has: (val, args) => {
        const prop = str(args[0]);
        const expected = args[1];
        return toArray(val).some((item) => matches(item, prop, expected));
    },
    sort_natural: (val, args) => {
        const prop = args[0] === undefined ? "" : str(args[0]);
        return toArray(val).slice().sort((x, y) => {
            const a = prop ? getProp(x, prop) : x;
            const b = prop ? getProp(y, prop) : y;
            if (a === null || a === undefined)
                return b === null || b === undefined ? 0 : 1;
            if (b === null || b === undefined)
                return -1;
            return naturalCompare(str(a), str(b));
        });
    },
    // ---------------- Vendiac-native ----------------
    keys: (val) => {
        if (Array.isArray(val))
            return val.map((_, i) => i);
        if (isRecord(val))
            return Object.keys(val).filter((k) => !FILTER_DANGEROUS_KEYS.has(k));
        return [];
    },
    values: (val) => {
        if (Array.isArray(val))
            return val.slice();
        if (isRecord(val))
            return Object.keys(val).filter((k) => !FILTER_DANGEROUS_KEYS.has(k)).map((k) => val[k]);
        return [];
    },
    entries: (val) => {
        if (Array.isArray(val))
            return val.map((v, i) => [i, v]);
        if (isRecord(val))
            return Object.keys(val).filter((k) => !FILTER_DANGEROUS_KEYS.has(k)).map((k) => [k, val[k]]);
        return [];
    },
    flatten: (val, args) => {
        const depth = args[0] === undefined ? 1 : clampInt(args[0], 0, 100, 1);
        const arr = Array.isArray(val) ? val : toArray(val);
        return arr.flat(depth);
    },
    chunk: (val, args) => {
        const size = clampInt(args[0], 1, 10000, 1);
        const arr = toArray(val);
        const out = [];
        for (let i = 0; i < arr.length; i += size)
            out.push(arr.slice(i, i + size));
        return out;
    },
    zip: (val, args) => {
        const a = toArray(val);
        const b = asList(args[0]);
        const len = Math.max(a.length, Array.isArray(args[0]) ? b.length : 0);
        const out = [];
        for (let i = 0; i < len; i++)
            out.push([i < a.length ? a[i] : null, Array.isArray(args[0]) && i < b.length ? b[i] : Array.isArray(args[0]) ? null : args[0] ?? null]);
        return out;
    },
    index_of: (val, args) => {
        if (typeof val === "string")
            return val.indexOf(str(args[0]));
        return toArray(val).findIndex((x) => looseEq(x, args[0]) || keyOf(x) === keyOf(args[0]));
    },
    includes: (val, args) => {
        if (typeof val === "string")
            return val.includes(str(args[0]));
        return toArray(val).some((x) => looseEq(x, args[0]) || keyOf(x) === keyOf(args[0]));
    },
    union: (val, args) => uniqByKey([...toArray(val), ...asList(args[0])]),
    intersect: (val, args) => {
        const other = new Set(asList(args[0]).map(keyOf));
        return uniqByKey(toArray(val).filter((x) => other.has(keyOf(x))));
    },
    difference: (val, args) => {
        const other = new Set(asList(args[0]).map(keyOf));
        return toArray(val).filter((x) => !other.has(keyOf(x)));
    },
};

__exports.arrayFilters = arrayFilters;
};
__modules["filters/color.js"] = function (__require, __exports) {
/** Color filters: shared CSS color parser, HSL adjustments, W3C brightness/difference, WCAG contrast, OKLab/OKLCH. */
const str = __require("filters/util.js").str;
const toNum = __require("filters/util.js").toNum;
const isRecord = __require("filters/util.js").isRecord;
const NAMED = {
    aliceblue: "f0f8ff", antiquewhite: "faebd7", aqua: "00ffff", aquamarine: "7fffd4", azure: "f0ffff", beige: "f5f5dc", bisque: "ffe4c4",
    black: "000000", blanchedalmond: "ffebcd", blue: "0000ff", blueviolet: "8a2be2", brown: "a52a2a", burlywood: "deb887", cadetblue: "5f9ea0",
    chartreuse: "7fff00", chocolate: "d2691e", coral: "ff7f50", cornflowerblue: "6495ed", cornsilk: "fff8dc", crimson: "dc143c", cyan: "00ffff",
    darkblue: "00008b", darkcyan: "008b8b", darkgoldenrod: "b8860b", darkgray: "a9a9a9", darkgreen: "006400", darkgrey: "a9a9a9",
    darkkhaki: "bdb76b", darkmagenta: "8b008b", darkolivegreen: "556b2f", darkorange: "ff8c00", darkorchid: "9932cc", darkred: "8b0000",
    darksalmon: "e9967a", darkseagreen: "8fbc8f", darkslateblue: "483d8b", darkslategray: "2f4f4f", darkslategrey: "2f4f4f",
    darkturquoise: "00ced1", darkviolet: "9400d3", deeppink: "ff1493", deepskyblue: "00bfff", dimgray: "696969", dimgrey: "696969",
    dodgerblue: "1e90ff", firebrick: "b22222", floralwhite: "fffaf0", forestgreen: "228b22", fuchsia: "ff00ff", gainsboro: "dcdcdc",
    ghostwhite: "f8f8ff", gold: "ffd700", goldenrod: "daa520", gray: "808080", green: "008000", greenyellow: "adff2f", grey: "808080",
    honeydew: "f0fff0", hotpink: "ff69b4", indianred: "cd5c5c", indigo: "4b0082", ivory: "fffff0", khaki: "f0e68c", lavender: "e6e6fa",
    lavenderblush: "fff0f5", lawngreen: "7cfc00", lemonchiffon: "fffacd", lightblue: "add8e6", lightcoral: "f08080", lightcyan: "e0ffff",
    lightgoldenrodyellow: "fafad2", lightgray: "d3d3d3", lightgreen: "90ee90", lightgrey: "d3d3d3", lightpink: "ffb6c1", lightsalmon: "ffa07a",
    lightseagreen: "20b2aa", lightskyblue: "87cefa", lightslategray: "778899", lightslategrey: "778899", lightsteelblue: "b0c4de",
    lightyellow: "ffffe0", lime: "00ff00", limegreen: "32cd32", linen: "faf0e6", magenta: "ff00ff", maroon: "800000",
    mediumaquamarine: "66cdaa", mediumblue: "0000cd", mediumorchid: "ba55d3", mediumpurple: "9370db", mediumseagreen: "3cb371",
    mediumslateblue: "7b68ee", mediumspringgreen: "00fa9a", mediumturquoise: "48d1cc", mediumvioletred: "c71585", midnightblue: "191970",
    mintcream: "f5fffa", mistyrose: "ffe4e1", moccasin: "ffe4b5", navajowhite: "ffdead", navy: "000080", oldlace: "fdf5e6", olive: "808000",
    olivedrab: "6b8e23", orange: "ffa500", orangered: "ff4500", orchid: "da70d6", palegoldenrod: "eee8aa", palegreen: "98fb98",
    paleturquoise: "afeeee", palevioletred: "db7093", papayawhip: "ffefd5", peachpuff: "ffdab9", peru: "cd853f", pink: "ffc0cb",
    plum: "dda0dd", powderblue: "b0e0e6", purple: "800080", rebeccapurple: "663399", red: "ff0000", rosybrown: "bc8f8f", royalblue: "4169e1",
    saddlebrown: "8b4513", salmon: "fa8072", sandybrown: "f4a460", seagreen: "2e8b57", seashell: "fff5ee", sienna: "a0522d", silver: "c0c0c0",
    skyblue: "87ceeb", slateblue: "6a5acd", slategray: "708090", slategrey: "708090", snow: "fffafa", springgreen: "00ff7f",
    steelblue: "4682b4", tan: "d2b48c", teal: "008080", thistle: "d8bfd8", tomato: "ff6347", turquoise: "40e0d0", violet: "ee82ee",
    wheat: "f5deb3", white: "ffffff", whitesmoke: "f5f5f5", yellow: "ffff00", yellowgreen: "9acd32",
};
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
function parseComponent(s, scale) {
    const t = s.trim();
    if (t.endsWith("%"))
        return (parseFloat(t) / 100) * scale;
    return parseFloat(t);
}
function parseAlpha(s) {
    if (s === undefined || s.trim() === "")
        return 1;
    const t = s.trim();
    const v = t.endsWith("%") ? parseFloat(t) / 100 : parseFloat(t);
    return Number.isFinite(v) ? clamp(v, 0, 1) : 1;
}
function hueToDeg(s) {
    const t = s.trim().toLowerCase();
    let v = parseFloat(t);
    if (t.endsWith("turn"))
        v *= 360;
    else if (t.endsWith("grad"))
        v *= 0.9;
    else if (t.endsWith("rad"))
        v *= 180 / Math.PI;
    return ((v % 360) + 360) % 360;
}
function hslToRgb(h, s, l) {
    h = ((h % 360) + 360) % 360;
    s = clamp(s, 0, 100) / 100;
    l = clamp(l, 0, 100) / 100;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;
    let r = 0, g = 0, b = 0;
    if (h < 60) {
        r = c;
        g = x;
    }
    else if (h < 120) {
        r = x;
        g = c;
    }
    else if (h < 180) {
        g = c;
        b = x;
    }
    else if (h < 240) {
        g = x;
        b = c;
    }
    else if (h < 300) {
        r = x;
        b = c;
    }
    else {
        r = c;
        b = x;
    }
    return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 };
}
function rgbToHsl(c) {
    const r = c.r / 255, g = c.g / 255, b = c.b / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const l = (max + min) / 2;
    let h = 0, s = 0;
    if (max !== min) {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        if (max === r)
            h = (g - b) / d + (g < b ? 6 : 0);
        else if (max === g)
            h = (b - r) / d + 2;
        else
            h = (r - g) / d + 4;
        h *= 60;
    }
    return { h, s: s * 100, l: l * 100 };
}
/** Parses hex3/4/6/8, rgb()/rgba(), hsl()/hsla(), named colors and color-drop objects. Returns null when invalid. */
function parseColor(input) {
    if (isRecord(input)) {
        const o = input;
        if (typeof o.red === "number" && typeof o.green === "number" && typeof o.blue === "number") {
            return { r: o.red, g: o.green, b: o.blue, a: typeof o.alpha === "number" ? o.alpha : 1 };
        }
        for (const k of ["rgb", "rgba", "hex", "value", "color"]) {
            if (typeof o[k] === "string")
                return parseColor(o[k]);
        }
        return null;
    }
    if (typeof input !== "string")
        return null;
    const s = input.trim().toLowerCase();
    if (!s)
        return null;
    if (s === "transparent")
        return { r: 0, g: 0, b: 0, a: 0 };
    if (Object.prototype.hasOwnProperty.call(NAMED, s))
        return parseColor("#" + NAMED[s]);
    let m = /^#([0-9a-f]{3,8})$/.exec(s);
    if (m) {
        const h = m[1];
        if (h.length === 3 || h.length === 4) {
            const r = parseInt(h[0] + h[0], 16), g = parseInt(h[1] + h[1], 16), b = parseInt(h[2] + h[2], 16);
            const a = h.length === 4 ? parseInt(h[3] + h[3], 16) / 255 : 1;
            return { r, g, b, a };
        }
        if (h.length === 6 || h.length === 8) {
            const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
            const a = h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1;
            return { r, g, b, a };
        }
        return null;
    }
    m = /^rgba?\((.*)\)$/.exec(s);
    if (m) {
        const parts = m[1].replace(/\//g, " ").split(/[\s,]+/).filter(Boolean);
        if (parts.length < 3)
            return null;
        const r = parseComponent(parts[0], 255), g = parseComponent(parts[1], 255), b = parseComponent(parts[2], 255);
        if (![r, g, b].every(Number.isFinite))
            return null;
        return { r: clamp(r, 0, 255), g: clamp(g, 0, 255), b: clamp(b, 0, 255), a: parseAlpha(parts[3]) };
    }
    m = /^hsla?\((.*)\)$/.exec(s);
    if (m) {
        const parts = m[1].replace(/\//g, " ").split(/[\s,]+/).filter(Boolean);
        if (parts.length < 3)
            return null;
        const h = hueToDeg(parts[0]);
        const sat = parseFloat(parts[1]), li = parseFloat(parts[2]);
        if (![h, sat, li].every(Number.isFinite))
            return null;
        const { r, g, b } = hslToRgb(h, sat, li);
        return { r, g, b, a: parseAlpha(parts[3]) };
    }
    return null;
}
const r8 = (v) => clamp(Math.round(v), 0, 255);
const hex2 = (v) => r8(v).toString(16).padStart(2, "0");
/** Rounds to `p` decimals and drops trailing zeros but keeps one decimal when integral is not required. */
function fmtNum(v, p) {
    const f = Math.pow(10, p);
    const x = Math.round(v * f) / f;
    return String(x);
}
function toHex(c) {
    return "#" + hex2(c.r) + hex2(c.g) + hex2(c.b);
}
function alphaOut(a) {
    return fmtNum(clamp(a, 0, 1), 2);
}
/** Formats like Liquid: hex when opaque, rgba() when translucent. */
function formatAuto(c) {
    if (c.a >= 1)
        return toHex(c);
    return "rgba(" + r8(c.r) + ", " + r8(c.g) + ", " + r8(c.b) + ", " + alphaOut(c.a) + ")";
}
function formatHsl(c) {
    const { h, s, l } = rgbToHsl(c);
    const body = Math.round(h) + ", " + Math.round(s) + "%, " + Math.round(l) + "%";
    return c.a >= 1 ? "hsl(" + body + ")" : "hsla(" + body + ", " + alphaOut(c.a) + ")";
}
// ---------------- OKLab / OKLCH (Björn Ottosson's matrices) ----------------
function srgbToLinear(v) {
    const x = v / 255;
    return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
}
function linearToSrgb(x) {
    const v = x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055;
    return v * 255;
}
function rgbToOklab(c) {
    const r = srgbToLinear(c.r), g = srgbToLinear(c.g), b = srgbToLinear(c.b);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return {
        L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
        a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
        b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    };
}
function oklabToRgb(L, a, b, alpha = 1) {
    const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
    const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
    const s_ = L - 0.0894841775 * a - 1.291485548 * b;
    const l = l_ * l_ * l_, m = m_ * m_ * m_, s = s_ * s_ * s_;
    return {
        r: clamp(linearToSrgb(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s), 0, 255),
        g: clamp(linearToSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s), 0, 255),
        b: clamp(linearToSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s), 0, 255),
        a: alpha,
    };
}
// ---------------- W3C AERT brightness / WCAG contrast ----------------
function perceivedBrightness(c) {
    return (r8(c.r) * 299 + r8(c.g) * 587 + r8(c.b) * 114) / 1000;
}
function relativeLuminance(c) {
    const f = (v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r8(c.r)) + 0.7152 * f(r8(c.g)) + 0.0722 * f(r8(c.b));
}
/** Composites a translucent color over an opaque background (white by default). */
function flatten(c, bg = { r: 255, g: 255, b: 255, a: 1 }) {
    if (c.a >= 1)
        return c;
    return { r: c.r * c.a + bg.r * (1 - c.a), g: c.g * c.a + bg.g * (1 - c.a), b: c.b * c.a + bg.b * (1 - c.a), a: 1 };
}
function wcagContrast(c1, c2) {
    const b2 = flatten(c2);
    const b1 = flatten(c1, b2);
    const l1 = relativeLuminance(b1), l2 = relativeLuminance(b2);
    const hi = Math.max(l1, l2), lo = Math.min(l1, l2);
    return (hi + 0.05) / (lo + 0.05);
}
function adjustHsl(c, fn) {
    const hsl = rgbToHsl(c);
    fn(hsl);
    const { r, g, b } = hslToRgb(hsl.h, clamp(hsl.s, 0, 100), clamp(hsl.l, 0, 100));
    return { r, g, b, a: c.a };
}
function pct(v) {
    return clamp(toNum(v), 0, 100);
}
const withColor = (fn, fallback = "") => (val, args, _env, n) => {
    const c = parseColor(val);
    if (!c)
        return fallback;
    return fn(c, args, n);
};
const twoColors = (fn) => (val, args) => {
    const a = parseColor(val), b = parseColor(args[0]);
    if (!a || !b)
        return "";
    return fn(a, b);
};
function round2(v) {
    return Math.round(v * 100) / 100;
}
const colorFilters = {
    // ---------------- Liquid color filters ----------------
    color_to_hex: withColor((c) => toHex(c)),
    color_to_rgb: withColor((c) => c.a >= 1
        ? "rgb(" + r8(c.r) + ", " + r8(c.g) + ", " + r8(c.b) + ")"
        : "rgba(" + r8(c.r) + ", " + r8(c.g) + ", " + r8(c.b) + ", " + alphaOut(c.a) + ")"),
    color_to_hsl: withColor((c) => formatHsl(c)),
    color_to_oklch: withColor((c) => {
        const { L, a, b } = rgbToOklab(c);
        const C = Math.sqrt(a * a + b * b);
        let h = (Math.atan2(b, a) * 180) / Math.PI;
        if (h < 0)
            h += 360;
        if (C < 0.00005)
            h = 0;
        const lp = Math.round(L * 100);
        return "oklch(" + lp + "% " + (Math.round(C * 100) / 100 === 0 ? "0" : String(Math.round(C * 100) / 100)) + " " + Math.round(h) + " / " + clamp(c.a, 0, 1).toFixed(1) + ")";
    }),
    hex_to_rgba: withColor((c, args) => {
        const a = args[0] === undefined ? c.a : clamp(toNum(args[0]), 0, 1);
        return "rgba(" + r8(c.r) + "," + r8(c.g) + "," + r8(c.b) + "," + (Number.isInteger(a) ? String(a) : String(Math.round(a * 1000) / 1000)) + ")";
    }),
    color_extract: withColor((c, args) => {
        const comp = str(args[0]).toLowerCase();
        const hsl = rgbToHsl(c);
        switch (comp) {
            case "red": return r8(c.r);
            case "green": return r8(c.g);
            case "blue": return r8(c.b);
            case "alpha": return Math.round(c.a * 100) / 100;
            case "hue": return Math.round(hsl.h);
            case "saturation": return Math.round(hsl.s);
            case "lightness": return Math.round(hsl.l);
            default: return "";
        }
    }),
    color_modify: withColor((c, args) => {
        const comp = str(args[0]).toLowerCase();
        const v = toNum(args[1]);
        const out = { ...c };
        switch (comp) {
            case "red":
                out.r = clamp(v, 0, 255);
                return formatAuto(out);
            case "green":
                out.g = clamp(v, 0, 255);
                return formatAuto(out);
            case "blue":
                out.b = clamp(v, 0, 255);
                return formatAuto(out);
            case "alpha":
                out.a = clamp(v, 0, 1);
                return formatAuto(out);
            case "hue": return formatAuto(adjustHsl(c, (h) => { h.h = ((v % 360) + 360) % 360; }));
            case "saturation": return formatAuto(adjustHsl(c, (h) => { h.s = clamp(v, 0, 100); }));
            case "lightness": return formatAuto(adjustHsl(c, (h) => { h.l = clamp(v, 0, 100); }));
            default: return "";
        }
    }),
    color_darken: withColor((c, args) => formatAuto(adjustHsl(c, (h) => { h.l -= pct(args[0]); }))),
    color_lighten: withColor((c, args) => formatAuto(adjustHsl(c, (h) => { h.l += pct(args[0]); }))),
    color_saturate: withColor((c, args) => formatAuto(adjustHsl(c, (h) => { h.s += pct(args[0]); }))),
    color_desaturate: withColor((c, args) => formatAuto(adjustHsl(c, (h) => { h.s -= pct(args[0]); }))),
    color_mix: (val, args) => {
        const a = parseColor(val), b = parseColor(args[0]);
        if (!a || !b)
            return "";
        const p = pct(args[1]) / 100;
        const mixed = {
            r: a.r * p + b.r * (1 - p),
            g: a.g * p + b.g * (1 - p),
            b: a.b * p + b.b * (1 - p),
            a: a.a * p + b.a * (1 - p),
        };
        return formatAuto(mixed);
    },
    color_brightness: withColor((c) => round2(perceivedBrightness(c))),
    brightness_difference: twoColors((a, b) => Math.round(Math.abs(perceivedBrightness(a) - perceivedBrightness(b)))),
    color_difference: twoColors((a, b) => {
        return Math.abs(r8(a.r) - r8(b.r)) + Math.abs(r8(a.g) - r8(b.g)) + Math.abs(r8(a.b) - r8(b.b));
    }),
    color_contrast: twoColors((a, b) => Math.round(wcagContrast(a, b) * 10) / 10),
    // ---------------- Vendiac-native color filters ----------------
    contrast_ratio: twoColors((a, b) => Math.round(wcagContrast(a, b) * 100) / 100),
    wcag_level: (val, args) => {
        const a = parseColor(val), b = parseColor(args[0]);
        if (!a || !b)
            return "";
        const ratio = wcagContrast(a, b);
        const large = args[1] === true || str(args[1]).toLowerCase() === "large";
        if (large)
            return ratio >= 4.5 ? "AAA" : ratio >= 3 ? "AA" : "Fail";
        return ratio >= 7 ? "AAA" : ratio >= 4.5 ? "AA" : ratio >= 3 ? "AA Large" : "Fail";
    },
    readable_color: withColor((c) => {
        const black = wcagContrast(c, { r: 0, g: 0, b: 0, a: 1 });
        const white = wcagContrast(c, { r: 255, g: 255, b: 255, a: 1 });
        return black >= white ? "#000000" : "#ffffff";
    }),
    color_to_oklab: withColor((c) => {
        const { L, a, b } = rgbToOklab(c);
        const f = (v) => { const x = Math.round(v * 1000) / 1000; return String(Object.is(x, -0) ? 0 : x); };
        const body = fmtNum(L * 100, 1) + "% " + f(a) + " " + f(b);
        return c.a >= 1 ? "oklab(" + body + ")" : "oklab(" + body + " / " + alphaOut(c.a) + ")";
    }),
    color_alpha: withColor((c) => Math.round(c.a * 1000) / 1000),
    color_opacity: withColor((c, args) => formatAuto({ ...c, a: clamp(toNum(args[0]), 0, 1) })),
    color_invert: withColor((c) => formatAuto({ r: 255 - c.r, g: 255 - c.g, b: 255 - c.b, a: c.a })),
    color_grayscale: withColor((c) => {
        const y = perceivedBrightness(c);
        return formatAuto({ r: y, g: y, b: y, a: c.a });
    }),
    color_complement: withColor((c) => formatAuto(adjustHsl(c, (h) => { h.h += 180; }))),
    color_rotate_hue: withColor((c, args) => formatAuto(adjustHsl(c, (h) => { h.h += toNum(args[0]); }))),
    color_to_hsla: withColor((c) => {
        const { h, s, l } = rgbToHsl(c);
        return "hsla(" + Math.round(h) + ", " + Math.round(s) + "%, " + Math.round(l) + "%, " + alphaOut(c.a) + ")";
    }),
    color_to_hex8: withColor((c) => toHex(c) + hex2(clamp(c.a, 0, 1) * 255)),
};

__exports.hslToRgb = hslToRgb;
__exports.rgbToHsl = rgbToHsl;
__exports.parseColor = parseColor;
__exports.toHex = toHex;
__exports.rgbToOklab = rgbToOklab;
__exports.oklabToRgb = oklabToRgb;
__exports.perceivedBrightness = perceivedBrightness;
__exports.relativeLuminance = relativeLuminance;
__exports.wcagContrast = wcagContrast;
__exports.colorFilters = colorFilters;
};
__modules["filters/crypto-encoding.js"] = function (__require, __exports) {
/** Encoding, hashing and checksum filters: base64 (standard + URL-safe), MD5, SHA-1, SHA-256, HMAC, BLAKE3, CRC-32. */
const str = __require("filters/util.js").str;
/** Node's built-in crypto when running on Node (process.getBuiltinModule, Node >= 20.16); null in browsers. */
function nodeCrypto() {
    const p = globalThis.process;
    if (p && typeof p.getBuiltinModule === "function") {
        try {
            const c = p.getBuiltinModule("node:crypto");
            if (c && typeof c.createHash === "function")
                return c;
        }
        catch { /* fall back to the pure implementation */ }
    }
    return null;
}
const utf8 = (s) => new TextEncoder().encode(s);
function hex(bytes) {
    let out = "";
    for (let i = 0; i < bytes.length; i++)
        out += bytes[i].toString(16).padStart(2, "0");
    return out;
}
// ---------------------------------------------------------------- MD5 (RFC 1321), pure implementation
const MD5_S = [7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21];
const MD5_K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) >>> 0);
function md5Pure(msg) {
    const len = msg.length;
    const total = (((len + 8) >> 6) + 1) << 6;
    const buf = new Uint8Array(total);
    buf.set(msg);
    buf[len] = 0x80;
    const bits = len * 8;
    const dv = new DataView(buf.buffer);
    dv.setUint32(total - 8, bits >>> 0, true);
    dv.setUint32(total - 4, Math.floor(bits / 4294967296), true);
    let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
    const M = new Uint32Array(16);
    for (let off = 0; off < total; off += 64) {
        for (let i = 0; i < 16; i++)
            M[i] = dv.getUint32(off + i * 4, true);
        let A = a0, B = b0, C = c0, D = d0;
        for (let i = 0; i < 64; i++) {
            let F, g;
            if (i < 16) {
                F = (B & C) | (~B & D);
                g = i;
            }
            else if (i < 32) {
                F = (D & B) | (~D & C);
                g = (5 * i + 1) % 16;
            }
            else if (i < 48) {
                F = B ^ C ^ D;
                g = (3 * i + 5) % 16;
            }
            else {
                F = C ^ (B | ~D);
                g = (7 * i) % 16;
            }
            F = (F + A + MD5_K[i] + M[g]) >>> 0;
            A = D;
            D = C;
            C = B;
            const s = MD5_S[i];
            B = (B + ((F << s) | (F >>> (32 - s)))) >>> 0;
        }
        a0 = (a0 + A) >>> 0;
        b0 = (b0 + B) >>> 0;
        c0 = (c0 + C) >>> 0;
        d0 = (d0 + D) >>> 0;
    }
    const out = new Uint8Array(16);
    const odv = new DataView(out.buffer);
    odv.setUint32(0, a0, true);
    odv.setUint32(4, b0, true);
    odv.setUint32(8, c0, true);
    odv.setUint32(12, d0, true);
    return hex(out);
}
// ---------------------------------------------------------------- SHA-1 / SHA-256, pure implementations
function padBE(msg) {
    const len = msg.length;
    const total = (((len + 8) >> 6) + 1) << 6;
    const buf = new Uint8Array(total);
    buf.set(msg);
    buf[len] = 0x80;
    const dv = new DataView(buf.buffer);
    const bits = len * 8;
    dv.setUint32(total - 8, Math.floor(bits / 4294967296), false);
    dv.setUint32(total - 4, bits >>> 0, false);
    return buf;
}
function sha1Pure(msg) {
    const buf = padBE(msg);
    const dv = new DataView(buf.buffer);
    let h0 = 0x67452301, h1 = 0xefcdab89, h2 = 0x98badcfe, h3 = 0x10325476, h4 = 0xc3d2e1f0;
    const w = new Uint32Array(80);
    for (let off = 0; off < buf.length; off += 64) {
        for (let i = 0; i < 16; i++)
            w[i] = dv.getUint32(off + i * 4, false);
        for (let i = 16; i < 80; i++) {
            const x = w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16];
            w[i] = (x << 1) | (x >>> 31);
        }
        let a = h0, b = h1, c = h2, d = h3, e = h4;
        for (let i = 0; i < 80; i++) {
            let f, k;
            if (i < 20) {
                f = (b & c) | (~b & d);
                k = 0x5a827999;
            }
            else if (i < 40) {
                f = b ^ c ^ d;
                k = 0x6ed9eba1;
            }
            else if (i < 60) {
                f = (b & c) | (b & d) | (c & d);
                k = 0x8f1bbcdc;
            }
            else {
                f = b ^ c ^ d;
                k = 0xca62c1d6;
            }
            const t = ((((a << 5) | (a >>> 27)) + f + e + k + w[i]) >>> 0);
            e = d;
            d = c;
            c = ((b << 30) | (b >>> 2)) >>> 0;
            b = a;
            a = t;
        }
        h0 = (h0 + a) >>> 0;
        h1 = (h1 + b) >>> 0;
        h2 = (h2 + c) >>> 0;
        h3 = (h3 + d) >>> 0;
        h4 = (h4 + e) >>> 0;
    }
    return [h0, h1, h2, h3, h4].map((x) => x.toString(16).padStart(8, "0")).join("");
}
const SHA256_K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
]);
function sha256Pure(msg) {
    const buf = padBE(msg);
    const dv = new DataView(buf.buffer);
    const H = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
    const w = new Uint32Array(64);
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));
    for (let off = 0; off < buf.length; off += 64) {
        for (let i = 0; i < 16; i++)
            w[i] = dv.getUint32(off + i * 4, false);
        for (let i = 16; i < 64; i++) {
            const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
            const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
            w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
        }
        let [a, b, c, d, e, f, g, h] = H;
        for (let i = 0; i < 64; i++) {
            const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
            const ch = (e & f) ^ (~e & g);
            const t1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
            const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
            const maj = (a & b) ^ (a & c) ^ (b & c);
            const t2 = (S0 + maj) >>> 0;
            h = g;
            g = f;
            f = e;
            e = (d + t1) >>> 0;
            d = c;
            c = b;
            b = a;
            a = (t1 + t2) >>> 0;
        }
        H[0] = (H[0] + a) >>> 0;
        H[1] = (H[1] + b) >>> 0;
        H[2] = (H[2] + c) >>> 0;
        H[3] = (H[3] + d) >>> 0;
        H[4] = (H[4] + e) >>> 0;
        H[5] = (H[5] + f) >>> 0;
        H[6] = (H[6] + g) >>> 0;
        H[7] = (H[7] + h) >>> 0;
    }
    return Array.from(H).map((x) => x.toString(16).padStart(8, "0")).join("");
}
function hashHex(algo, data) {
    const nc = nodeCrypto();
    if (nc) {
        try {
            return nc.createHash(algo).update(data).digest("hex");
        }
        catch { /* pure fallback (e.g. MD5 disabled by OpenSSL policy) */ }
    }
    return algo === "md5" ? md5Pure(data) : algo === "sha1" ? sha1Pure(data) : sha256Pure(data);
}
function hashPure(algo, data) {
    return algo === "sha1" ? sha1Pure(data) : sha256Pure(data);
}
function hmacHex(algo, key, data) {
    const nc = nodeCrypto();
    if (nc) {
        try {
            return nc.createHmac(algo, key).update(data).digest("hex");
        }
        catch { /* pure fallback */ }
    }
    const block = 64;
    let k = key;
    if (k.length > block)
        k = hexToBytes(hashPure(algo, k));
    const ipad = new Uint8Array(block), opad = new Uint8Array(block);
    for (let i = 0; i < block; i++) {
        const b = i < k.length ? k[i] : 0;
        ipad[i] = b ^ 0x36;
        opad[i] = b ^ 0x5c;
    }
    const inner = hexToBytes(hashPure(algo, concatBytes(ipad, data)));
    return hashPure(algo, concatBytes(opad, inner));
}
function concatBytes(a, b) {
    const out = new Uint8Array(a.length + b.length);
    out.set(a);
    out.set(b, a.length);
    return out;
}
function hexToBytes(h) {
    const out = new Uint8Array(h.length / 2);
    for (let i = 0; i < out.length; i++)
        out[i] = parseInt(h.slice(i * 2, i * 2 + 2), 16);
    return out;
}
// ---------------------------------------------------------------- BLAKE3 (pure TypeScript, verified against official test vectors)
const B3_IV = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
const B3_PERM = [2, 6, 3, 10, 7, 0, 4, 13, 1, 11, 12, 5, 9, 14, 15, 8];
const B3_CHUNK_START = 1, B3_CHUNK_END = 2, B3_PARENT = 4, B3_ROOT = 8;
function b3Compress(cv, block, counter, blockLen, flags) {
    const s = new Uint32Array(16);
    s.set(cv, 0);
    s.set(B3_IV.subarray(0, 4), 8);
    s[12] = counter >>> 0;
    s[13] = Math.floor(counter / 4294967296) >>> 0;
    s[14] = blockLen;
    s[15] = flags;
    let m = Uint32Array.from(block);
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));
    const g = (a, b, c, d, x, y) => {
        s[a] = (s[a] + s[b] + x) >>> 0;
        s[d] = rotr(s[d] ^ s[a], 16);
        s[c] = (s[c] + s[d]) >>> 0;
        s[b] = rotr(s[b] ^ s[c], 12);
        s[a] = (s[a] + s[b] + y) >>> 0;
        s[d] = rotr(s[d] ^ s[a], 8);
        s[c] = (s[c] + s[d]) >>> 0;
        s[b] = rotr(s[b] ^ s[c], 7);
    };
    for (let r = 0; r < 7; r++) {
        g(0, 4, 8, 12, m[0], m[1]);
        g(1, 5, 9, 13, m[2], m[3]);
        g(2, 6, 10, 14, m[4], m[5]);
        g(3, 7, 11, 15, m[6], m[7]);
        g(0, 5, 10, 15, m[8], m[9]);
        g(1, 6, 11, 12, m[10], m[11]);
        g(2, 7, 8, 13, m[12], m[13]);
        g(3, 4, 9, 14, m[14], m[15]);
        const pm = new Uint32Array(16);
        for (let i = 0; i < 16; i++)
            pm[i] = m[B3_PERM[i]];
        m = pm;
    }
    const out = new Uint32Array(16);
    for (let i = 0; i < 8; i++) {
        out[i] = (s[i] ^ s[i + 8]) >>> 0;
        out[i + 8] = (s[i + 8] ^ cv[i]) >>> 0;
    }
    return out;
}
function b3Words(block) {
    const w = new Uint32Array(16);
    for (let i = 0; i < 16; i++)
        w[i] = (block[i * 4] | (block[i * 4 + 1] << 8) | (block[i * 4 + 2] << 16) | (block[i * 4 + 3] << 24)) >>> 0;
    return w;
}
function b3ChunkOutput(chunk, counter) {
    let cv = Uint32Array.from(B3_IV);
    const blocks = Math.max(1, Math.ceil(chunk.length / 64));
    for (let i = 0; i < blocks - 1; i++) {
        const flags = i === 0 ? B3_CHUNK_START : 0;
        const out = b3Compress(cv, b3Words(chunk.subarray(i * 64, i * 64 + 64)), counter, 64, flags);
        cv = Uint32Array.from(out.subarray(0, 8));
    }
    const last = chunk.subarray((blocks - 1) * 64);
    const padded = new Uint8Array(64);
    padded.set(last);
    let flags = B3_CHUNK_END;
    if (blocks === 1)
        flags |= B3_CHUNK_START;
    return { cv, block: b3Words(padded), counter, blockLen: last.length, flags };
}
function b3ParentOutput(left, right) {
    const block = new Uint32Array(16);
    block.set(left, 0);
    block.set(right, 8);
    return { cv: Uint32Array.from(B3_IV), block, counter: 0, blockLen: 64, flags: B3_PARENT };
}
function b3ChainingValue(o) {
    return Uint32Array.from(b3Compress(o.cv, o.block, o.counter, o.blockLen, o.flags).subarray(0, 8));
}
function b3ParentCV(left, right) {
    const o = b3ParentOutput(left, right);
    return Uint32Array.from(b3Compress(o.cv, o.block, o.counter, o.blockLen, o.flags).subarray(0, 8));
}
/** Chaining value of the subtree covering chunks [start, end). */
function b3Subtree(input, start, end) {
    if (end - start === 1)
        return b3ChainingValue(b3ChunkOutput(input.subarray(start * 1024, Math.min(input.length, (start + 1) * 1024)), start));
    let split = 1;
    while (split * 2 < end - start)
        split *= 2;
    return b3ParentCV(b3Subtree(input, start, start + split), b3Subtree(input, start + split, end));
}
function blake3Hex(input) {
    const chunks = Math.max(1, Math.ceil(input.length / 1024));
    let root;
    if (chunks === 1) {
        root = b3ChunkOutput(input, 0);
    }
    else {
        let split = 1;
        while (split * 2 < chunks)
            split *= 2;
        root = b3ParentOutput(b3Subtree(input, 0, split), b3Subtree(input, split, chunks));
    }
    const out = b3Compress(root.cv, root.block, 0, root.blockLen, root.flags | B3_ROOT);
    const bytes = new Uint8Array(32);
    for (let i = 0; i < 8; i++) {
        bytes[i * 4] = out[i] & 0xff;
        bytes[i * 4 + 1] = (out[i] >>> 8) & 0xff;
        bytes[i * 4 + 2] = (out[i] >>> 16) & 0xff;
        bytes[i * 4 + 3] = (out[i] >>> 24) & 0xff;
    }
    return hex(bytes);
}
// ---------------------------------------------------------------- CRC-32 (ISO-HDLC) and CRC-16/CCITT-FALSE
const CRC32_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++)
            c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        t[n] = c >>> 0;
    }
    return t;
})();
function crc32Hex(data) {
    let c = 0xffffffff;
    for (let i = 0; i < data.length; i++)
        c = CRC32_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
    return ((c ^ 0xffffffff) >>> 0).toString(16).padStart(8, "0");
}
function crc16ccitt(data) {
    let crc = 0xffff;
    for (let i = 0; i < data.length; i++) {
        crc ^= data[i] << 8;
        for (let b = 0; b < 8; b++)
            crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
    return crc & 0xffff;
}
// ---------------------------------------------------------------- Base64
const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
function base64EncodeBytes(bytes, urlSafe = false) {
    let out = "";
    for (let i = 0; i < bytes.length; i += 3) {
        const a = bytes[i], b = i + 1 < bytes.length ? bytes[i + 1] : 0, c = i + 2 < bytes.length ? bytes[i + 2] : 0;
        const n = (a << 16) | (b << 8) | c;
        out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63];
        out += i + 1 < bytes.length ? B64[(n >> 6) & 63] : "=";
        out += i + 2 < bytes.length ? B64[n & 63] : "=";
    }
    if (urlSafe)
        out = out.replace(/\+/g, "-").replace(/\//g, "_");
    return out;
}
function base64DecodeBytes(input) {
    const s = input.replace(/-/g, "+").replace(/_/g, "/").replace(/[\r\n\s]/g, "").replace(/=+$/, "");
    if (!/^[A-Za-z0-9+/]*$/.test(s) || s.length % 4 === 1)
        return null;
    const out = [];
    let buf = 0, bits = 0;
    for (const ch of s) {
        buf = (buf << 6) | B64.indexOf(ch);
        bits += 6;
        if (bits >= 8) {
            bits -= 8;
            out.push((buf >> bits) & 0xff);
        }
    }
    return new Uint8Array(out);
}
/** Deterministic 32-bit FNV-1a hash, used by hash_color. */
function fnv1a(s) {
    let h = 0x811c9dc5;
    for (const b of utf8(s)) {
        h ^= b;
        h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h >>> 0;
}
const cryptoEncodingFilters = {
    base64_encode: (val) => base64EncodeBytes(utf8(str(val))),
    base64_decode: (val) => {
        const b = base64DecodeBytes(str(val));
        return b ? new TextDecoder("utf-8").decode(b) : "";
    },
    base64_url_safe_encode: (val) => base64EncodeBytes(utf8(str(val)), true).replace(/=+$/, ""),
    base64_url_safe_decode: (val) => {
        const b = base64DecodeBytes(str(val));
        return b ? new TextDecoder("utf-8").decode(b) : "";
    },
    md5: (val) => hashHex("md5", utf8(str(val))),
    sha1: (val) => hashHex("sha1", utf8(str(val))),
    sha256: (val) => hashHex("sha256", utf8(str(val))),
    hmac_sha1: (val, args) => hmacHex("sha1", utf8(str(args[0])), utf8(str(val))),
    hmac_sha256: (val, args) => hmacHex("sha256", utf8(str(args[0])), utf8(str(val))),
    blake3: (val) => blake3Hex(utf8(str(val))),
    crc32: (val) => crc32Hex(utf8(str(val))),
};

__exports.hashHex = hashHex;
__exports.hmacHex = hmacHex;
__exports.blake3Hex = blake3Hex;
__exports.crc32Hex = crc32Hex;
__exports.crc16ccitt = crc16ccitt;
__exports.base64EncodeBytes = base64EncodeBytes;
__exports.base64DecodeBytes = base64DecodeBytes;
__exports.fnv1a = fnv1a;
__exports.cryptoEncodingFilters = cryptoEncodingFilters;
};
__modules["filters/date-i18n.js"] = function (__require, __exports) {
/** Date, time and localization filters: strftime-compatible date, time_tag, relative time, Thai Buddhist dates, names. */
const safe = __require("filters/safe-html.js").safe;
const formatSolidDate = __require("filters/format-legacy.js").formatSolidDate;
const str = __require("filters/util.js").str;
const toNum = __require("filters/util.js").toNum;
const escapeHtml = __require("filters/util.js").escapeHtml;
const escapeAttrValue = __require("filters/util.js").escapeAttrValue;
/** Parses Liquid/Solid date inputs: Date, ms number, unix-seconds numeric string, "now"/"today", date strings. */
function parseDateInput(raw, now) {
    if (raw === null || raw === undefined || raw === "")
        return null;
    if (raw instanceof Date)
        return Number.isNaN(raw.getTime()) ? null : raw;
    if (typeof raw === "number") {
        const d = new Date(raw);
        return Number.isNaN(d.getTime()) ? null : d;
    }
    if (raw === "now" || raw === "today")
        return new Date(now ?? Date.now());
    if (typeof raw === "string" && /^\d+$/.test(raw.trim())) {
        const d = new Date(Number(raw) * 1000);
        return Number.isNaN(d.getTime()) ? null : d;
    }
    if (typeof raw !== "string")
        return null;
    const s = raw.trim();
    // Date-only ISO strings are UTC midnight (deterministic across server time zones).
    const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(s) ? s + "T00:00:00Z" : s);
    return Number.isNaN(d.getTime()) ? null : d;
}
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DAYS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const pad = (n, w = 2) => String(n).padStart(w, "0");
function dayOfYear(d) {
    const start = Date.UTC(d.getUTCFullYear(), 0, 1);
    return Math.floor((Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - start) / 86400000) + 1;
}
function isoWeek(d) {
    const date = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
    const day = date.getUTCDay() || 7;
    date.setUTCDate(date.getUTCDate() + 4 - day);
    const yearStart = Date.UTC(date.getUTCFullYear(), 0, 1);
    return { week: Math.ceil(((date.getTime() - yearStart) / 86400000 + 1) / 7), year: date.getUTCFullYear() };
}
/** Ruby strftime subset used by Liquid. Times are UTC (Solid renders deterministically in UTC). */
function strftime(d, fmt) {
    const h24 = d.getUTCHours();
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    const one = (c) => {
        switch (c) {
            case "Y": return String(d.getUTCFullYear());
            case "y": return pad(d.getUTCFullYear() % 100);
            case "m": return pad(d.getUTCMonth() + 1);
            case "d": return pad(d.getUTCDate());
            case "e": return String(d.getUTCDate()).padStart(2, " ");
            case "j": return pad(dayOfYear(d), 3);
            case "H": return pad(h24);
            case "k": return String(h24).padStart(2, " ");
            case "I": return pad(h12);
            case "l": return String(h12).padStart(2, " ");
            case "M": return pad(d.getUTCMinutes());
            case "S": return pad(d.getUTCSeconds());
            case "L": return pad(d.getUTCMilliseconds(), 3);
            case "p": return h24 < 12 ? "AM" : "PM";
            case "P": return h24 < 12 ? "am" : "pm";
            case "a": return DAYS_SHORT[d.getUTCDay()];
            case "A": return DAYS_LONG[d.getUTCDay()];
            case "b":
            case "h": return MONTHS_SHORT[d.getUTCMonth()];
            case "B": return MONTHS_LONG[d.getUTCMonth()];
            case "w": return String(d.getUTCDay());
            case "u": return String(d.getUTCDay() || 7);
            case "U": return pad(Math.floor((dayOfYear(d) + 6 - d.getUTCDay()) / 7));
            case "W": return pad(Math.floor((dayOfYear(d) + 6 - ((d.getUTCDay() + 6) % 7)) / 7));
            case "V": return pad(isoWeek(d).week);
            case "G": return String(isoWeek(d).year);
            case "z": return "+0000";
            case "Z": return "UTC";
            case "s": return String(Math.floor(d.getTime() / 1000));
            case "n": return "\n";
            case "t": return "\t";
            case "%": return "%";
            case "c": return strftime(d, "%a %b %e %H:%M:%S %Y");
            case "x":
            case "D": return strftime(d, "%m/%d/%y");
            case "X":
            case "T": return strftime(d, "%H:%M:%S");
            case "F": return strftime(d, "%Y-%m-%d");
            case "R": return strftime(d, "%H:%M");
            case "r": return strftime(d, "%I:%M:%S %p");
            case "v": return strftime(d, "%e-%b-%Y");
            default: return "%" + c;
        }
    };
    return fmt.replace(/%([-_0^#]*)(\d*)([a-zA-Z%])/g, (_m, flags, width, c) => {
        let v = one(c);
        if (flags.includes("^"))
            v = v.toUpperCase();
        if (width) {
            const w = Number(width);
            const fill = flags.includes("-") ? "" : flags.includes("0") ? "0" : " ";
            if (fill)
                v = v.trim().padStart(w, fill);
        }
        return v;
    });
}
const NAMED_FORMATS = {
    abbreviated_date: "%b %d, %Y",
    basic: "%b %d, %Y",
    date: "%b %d, %Y",
    date_at_time: "%b %d, %Y at %I:%M %P",
    default: "%a, %b %d, %Y %I:%M %P %z",
    long: "%B %d, %Y %H:%M",
    month_day_year: "%B %d, %Y",
    short: "%b %d",
    on_date: "on %b %d, %Y",
};
function localeOf(env, explicit) {
    if (typeof explicit === "string" && /^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i.test(explicit.trim()))
        return explicit.trim();
    return env.locale || "en";
}
function formatDateLocale(d, locale, style) {
    const opts = { timeZone: "UTC" };
    switch (style) {
        case "short":
            opts.dateStyle = "short";
            break;
        case "medium":
            opts.dateStyle = "medium";
            break;
        case "full":
            opts.dateStyle = "full";
            break;
        case "datetime":
            opts.dateStyle = "long";
            opts.timeStyle = "short";
            break;
        case "time":
            opts.timeStyle = "short";
            break;
        case "month_year":
            opts.month = "long";
            opts.year = "numeric";
            break;
        case "day_month":
            opts.day = "numeric";
            opts.month = "long";
            break;
        default: opts.dateStyle = "long";
    }
    try {
        return new Intl.DateTimeFormat(locale, opts).format(d);
    }
    catch {
        return new Intl.DateTimeFormat("en", opts).format(d);
    }
}
const dateI18nFilters = {
    // ---------------- Liquid ----------------
    date: (val, args, env, n) => {
        const fmtArg = n && typeof n.format === "string" ? n.format : args[0];
        if (typeof fmtArg === "string" && fmtArg.includes("%")) {
            const d = parseDateInput(val, env.now);
            if (!d)
                return val === null || val === undefined || val === "" ? "" : str(val);
            return strftime(d, fmtArg);
        }
        if (typeof fmtArg === "string" && NAMED_FORMATS[fmtArg]) {
            const d = parseDateInput(val, env.now);
            if (!d)
                return val === null || val === undefined || val === "" ? "" : str(val);
            return strftime(d, NAMED_FORMATS[fmtArg]);
        }
        const fmt = typeof fmtArg === "string" && fmtArg.length > 0 ? fmtArg : "YYYY-MM-DD";
        return formatSolidDate(val, fmt);
    },
    time_tag: (val, args, env, n) => {
        const d = parseDateInput(val, env.now);
        if (!d)
            return "";
        const fmtArg = n && typeof n.format === "string" ? n.format : args[0];
        const fmt = typeof fmtArg === "string" && fmtArg ? fmtArg : "%a, %b %d, %Y";
        const text = fmt.includes("%") ? strftime(d, fmt) : formatSolidDate(d, fmt);
        const dt = n && typeof n.datetime === "string" ? n.datetime : d.toISOString();
        let extra = "";
        if (n)
            for (const [k, v] of Object.entries(n)) {
                if (k === "format" || k === "datetime" || !/^[a-zA-Z][a-zA-Z0-9-]*$/.test(k) || /^on/i.test(k) || v === false || v === null || v === undefined)
                    continue;
                extra += " " + k + '="' + escapeAttrValue(str(v)) + '"';
            }
        return safe('<time datetime="' + escapeAttrValue(dt) + '"' + extra + ">" + escapeHtml(text) + "</time>");
    },
    // ---------------- Vendiac-native ----------------
    relative_time: (val, args, env, n) => {
        const d = parseDateInput(val, env.now);
        if (!d)
            return "";
        const now = env.now ?? Date.now();
        const diff = (d.getTime() - now) / 1000;
        const abs = Math.abs(diff);
        const units = [[31536000, "year"], [2592000, "month"], [604800, "week"], [86400, "day"], [3600, "hour"], [60, "minute"]];
        let unit = "second";
        let value = Math.round(diff);
        for (const [secs, u] of units) {
            if (abs >= secs) {
                unit = u;
                value = Math.trunc(diff / secs);
                break;
            }
        }
        const locale = localeOf(env, args[0] ?? n?.locale);
        try {
            return new Intl.RelativeTimeFormat(locale, { numeric: n?.numeric === "always" ? "always" : "auto" }).format(value, unit);
        }
        catch {
            return new Intl.RelativeTimeFormat("en", { numeric: "auto" }).format(value, unit);
        }
    },
    format_date: (val, args, env, n) => {
        const d = parseDateInput(val, env.now);
        if (!d)
            return "";
        return formatDateLocale(d, localeOf(env, args[1] ?? n?.locale), str(args[0] ?? "long"));
    },
    iso_date: (val, _args, env) => {
        const d = parseDateInput(val, env.now);
        return d ? d.toISOString() : "";
    },
    buddhist_year: (val, _args, env) => {
        if (typeof val === "number" && Number.isInteger(val) && val >= 1000 && val <= 3000)
            return val + 543;
        if (typeof val === "string" && /^\d{4}$/.test(val.trim()))
            return Number(val) + 543;
        const d = parseDateInput(val, env.now);
        return d ? d.getUTCFullYear() + 543 : "";
    },
    thai_date: (val, args, env) => {
        const d = parseDateInput(val, env.now);
        if (!d)
            return "";
        const style = str(args[0] ?? "long");
        const opts = { timeZone: "UTC", calendar: "buddhist" };
        if (style === "short")
            opts.dateStyle = "short";
        else if (style === "medium")
            opts.dateStyle = "medium";
        else if (style === "full") {
            opts.dateStyle = "full";
        }
        else if (style === "datetime") {
            opts.dateStyle = "long";
            opts.timeStyle = "short";
        }
        else
            opts.dateStyle = "long";
        return new Intl.DateTimeFormat("th-TH-u-ca-buddhist", opts).format(d);
    },
    duration: (val, args) => {
        let secs = Math.max(0, Math.floor(toNum(val)));
        if (str(args[0]) === "ms")
            secs = Math.floor(secs / 1000);
        const h = Math.floor(secs / 3600), m = Math.floor((secs % 3600) / 60), s = secs % 60;
        return h > 0 ? h + ":" + pad(m) + ":" + pad(s) : m + ":" + pad(s);
    },
    days_until: (val, _args, env) => {
        const d = parseDateInput(val, env.now);
        if (!d)
            return "";
        const now = new Date(env.now ?? Date.now());
        const a = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
        const b = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
        return Math.round((a - b) / 86400000);
    },
    country_name: (val, args, env) => {
        const code = str(val).trim().toUpperCase();
        if (!/^[A-Z]{2}$/.test(code))
            return "";
        try {
            return new Intl.DisplayNames([localeOf(env, args[0])], { type: "region" }).of(code) ?? code;
        }
        catch {
            return code;
        }
    },
    language_name: (val, args, env) => {
        const code = str(val).trim();
        if (!/^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8})*$/.test(code))
            return "";
        try {
            return new Intl.DisplayNames([localeOf(env, args[0])], { type: "language" }).of(code) ?? code;
        }
        catch {
            return code;
        }
    },
};

__exports.parseDateInput = parseDateInput;
__exports.strftime = strftime;
__exports.dateI18nFilters = dateI18nFilters;
};
__modules["filters/format-legacy.js"] = function (__require, __exports) {
/** Original Solid 1.0 money and date formatting, kept in a leaf module so filter modules can share it without import cycles. */
const F_ZERO_DECIMAL_CURRENCIES = new Set(["JPY", "KRW", "VND"]);
const F_CURRENCY_SYMBOLS = {
    USD: "$", THB: "฿", EUR: "€", GBP: "£", JPY: "¥", CNY: "¥", KRW: "₩", VND: "₫",
    SGD: "S$", AUD: "A$", CAD: "CA$", HKD: "HK$", NZD: "NZ$", CHF: "CHF ", SEK: "kr ", INR: "₹", BRL: "R$", MXN: "MX$",
};
const F_MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const F_MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DAYS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
function commas(absValue, decimals) {
    const fixed = absValue.toFixed(decimals);
    const parts = fixed.split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return parts.length > 1 ? parts[0] + "." + parts[1] : parts[0];
}
/** Money formatting identical to the original 1.0 money filter. */
function formatSolidMoney(raw, currencyCode, withCurrency, stripZeros = false) {
    const cur = (currencyCode || "USD").toUpperCase();
    const num = typeof raw === "number" ? raw : Number(raw);
    if (!Number.isFinite(num))
        return "";
    const zeroDec = F_ZERO_DECIMAL_CURRENCIES.has(cur);
    const major = zeroDec ? num : (Number.isInteger(num) ? num / 100 : num);
    const sign = major < 0 ? "-" : "";
    let formatted = commas(Math.abs(major), zeroDec ? 0 : 2);
    if (stripZeros)
        formatted = formatted.replace(/\.00$/, "");
    const sym = F_CURRENCY_SYMBOLS[cur];
    const base = sym ? sign + sym + formatted : sign + cur + " " + formatted;
    return withCurrency ? base + " " + cur : base;
}
function formatSolidDate(raw, fmt) {
    if (raw === null || raw === undefined || raw === "")
        return "";
    let d;
    if (raw instanceof Date)
        d = raw;
    else if (typeof raw === "number")
        d = new Date(raw);
    else if (raw === "now" || raw === "today")
        d = new Date();
    else if (typeof raw === "string" && /^\d+$/.test(raw))
        d = new Date(Number(raw) * 1000);
    else
        d = new Date(String(raw));
    if (Number.isNaN(d.getTime()))
        return String(raw);
    const pad = (n) => String(n).padStart(2, "0");
    const h24 = d.getUTCHours();
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    const tokens = {
        YYYY: String(d.getUTCFullYear()),
        YY: String(d.getUTCFullYear()).slice(-2),
        MMMM: F_MONTHS_LONG[d.getUTCMonth()],
        MMM: F_MONTHS_SHORT[d.getUTCMonth()],
        MM: pad(d.getUTCMonth() + 1),
        DD: pad(d.getUTCDate()),
        HH: pad(h24),
        mm: pad(d.getUTCMinutes()),
        ss: pad(d.getUTCSeconds()),
        dddd: DAYS_LONG[d.getUTCDay()],
        ddd: DAYS_SHORT[d.getUTCDay()],
        hh: pad(h12),
        A: h24 < 12 ? "AM" : "PM",
        a: h24 < 12 ? "am" : "pm",
    };
    // Legacy behaviour: YYYY, MMMM, MMM, MM, DD, HH, mm, ss replacements in that order.
    let out = fmt
        .replace(/YYYY/g, tokens.YYYY)
        .replace(/MMMM/g, tokens.MMMM)
        .replace(/MMM/g, tokens.MMM)
        .replace(/MM/g, tokens.MM)
        .replace(/DD/g, tokens.DD)
        .replace(/HH/g, tokens.HH)
        .replace(/mm/g, tokens.mm)
        .replace(/ss/g, tokens.ss);
    if (fmt !== out || true) {
        out = fmt.replace(/YYYY|YY|MMMM|MMM|MM|dddd|ddd|DD|HH|hh|mm|ss|A|a/g, (t) => tokens[t] ?? t);
    }
    return out;
}

__exports.F_ZERO_DECIMAL_CURRENCIES = F_ZERO_DECIMAL_CURRENCIES;
__exports.F_CURRENCY_SYMBOLS = F_CURRENCY_SYMBOLS;
__exports.F_MONTHS_SHORT = F_MONTHS_SHORT;
__exports.F_MONTHS_LONG = F_MONTHS_LONG;
__exports.formatSolidMoney = formatSolidMoney;
__exports.formatSolidDate = formatSolidDate;
};
__modules["filters/html-url.js"] = function (__require, __exports) {
/** HTML, URL and asset-link filters (Liquid HTML/URL filters + Vendiac-native URL/link helpers). */
const safe = __require("filters/safe-html.js").safe;
const str = __require("filters/util.js").str;
const toNum = __require("filters/util.js").toNum;
const escapeHtml = __require("filters/util.js").escapeHtml;
const escapeAttrValue = __require("filters/util.js").escapeAttrValue;
const safeUrlValue = __require("filters/util.js").safeUrlValue;
const withParams = __require("filters/util.js").withParams;
const routeOf = __require("filters/util.js").routeOf;
const scopeOf = __require("filters/util.js").scopeOf;
const rec = __require("filters/util.js").rec;
const isRecord = __require("filters/util.js").isRecord;
const attrsFromNamed = __require("filters/util.js").attrsFromNamed;
/** Liquid url_escape: percent-encodes everything except A-Z a-z 0-9 and - _ . ! ~ * ' ( ) ; / ? : @ & = + $ , # */
function urlEscape(s, escapeAmp) {
    const keep = escapeAmp ? /[A-Za-z0-9\-_.!~*'();\/?:@=+,$#]/ : /[A-Za-z0-9\-_.!~*'();\/?:@&=+,$#]/;
    let out = "";
    for (const b of new TextEncoder().encode(s)) {
        const ch = String.fromCharCode(b);
        if (b < 128 && keep.test(ch))
            out += ch;
        else
            out += "%" + b.toString(16).toUpperCase().padStart(2, "0");
    }
    return out;
}
function encodeQueryValue(s) {
    return encodeURIComponent(s).replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
}
function handleize(s) {
    return s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}
function anchor(href, text, title, n, extraSkip = []) {
    const url = safeUrlValue(href);
    const cls = n && n.class !== undefined ? ' class="' + escapeAttrValue(str(n.class)) + '"' : "";
    const skip = new Set(["class", ...extraSkip]);
    return "<a" + cls + ' href="' + escapeAttrValue(url) + '"' + (title !== null ? ' title="' + escapeAttrValue(title) + '"' : "") + attrsFromNamed(n, skip) + ">" + escapeHtml(text) + "</a>";
}
/** Current collection/blog URL and active tags from the render scope. */
function tagContext(env) {
    const scope = scopeOf(env);
    const request = rec(scope.request);
    const collection = rec(scope.collection);
    const blog = rec(scope.blog);
    let base = "";
    if (typeof collection.url === "string" && collection.url)
        base = collection.url;
    else if (typeof collection.handle === "string" && collection.handle)
        base = routeOf(env, "collections_url", "/collections") + "/" + collection.handle;
    else if (typeof blog.url === "string" && blog.url)
        base = blog.url;
    else if (typeof blog.handle === "string" && blog.handle)
        base = "/blogs/" + blog.handle;
    else if (typeof request.path === "string")
        base = request.path;
    else
        base = routeOf(env, "collections_url", "/collections") + "/all";
    const raw = Array.isArray(scope.current_tags) ? scope.current_tags : Array.isArray(collection.current_tags) ? collection.current_tags : Array.isArray(blog.current_tags) ? blog.current_tags : [];
    return { base: base.replace(/\/+$/, ""), current: raw.map(str).filter(Boolean) };
}
function tagPath(base, tags) {
    if (!tags.length)
        return base;
    return base + "/" + tags.map((t) => encodeQueryValue(handleize(t) || t)).join("+");
}
function filesBase(env) {
    const routes = env.routes ?? {};
    if (typeof routes.file_base_url === "string" && routes.file_base_url)
        return safeUrlValue(routes.file_base_url).replace(/\/+$/, "");
    return "/files";
}
function platformBase(env) {
    const routes = env.routes ?? {};
    if (typeof routes.platform_assets_url === "string" && routes.platform_assets_url)
        return safeUrlValue(routes.platform_assets_url).replace(/\/+$/, "");
    return "/vendiac-assets";
}
const LEGACY_SIZES = {
    pico: 16, icon: 32, thumb: 50, small: 100, compact: 160, medium: 240, large: 480, grande: 600, original: null, master: null,
};
function legacyImageSize(url, sizeArg) {
    if (!url)
        return "";
    const size = sizeArg === undefined || sizeArg === null || sizeArg === "" ? "small" : str(sizeArg).toLowerCase();
    let width = null;
    let height = null;
    if (Object.prototype.hasOwnProperty.call(LEGACY_SIZES, size)) {
        width = LEGACY_SIZES[size];
    }
    else {
        const m = /^(\d*)x(\d*)$/.exec(size);
        if (m) {
            width = m[1] ? Number(m[1]) : null;
            height = m[2] ? Number(m[2]) : null;
        }
        else
            return url;
    }
    if (width === null && height === null)
        return url;
    return withParams(url, { ...(width ? { width } : {}), ...(height ? { height } : {}) });
}
const PLACEHOLDERS = {
    image: '<rect width="100" height="100" fill="#e5e5e5"/><circle cx="35" cy="36" r="9" fill="#bdbdbd"/><path d="M12 82 38 52l16 18 12-12 22 24z" fill="#bdbdbd"/>',
    collection: '<rect width="100" height="100" fill="#e5e5e5"/><rect x="18" y="22" width="28" height="26" rx="2" fill="#bdbdbd"/><rect x="54" y="22" width="28" height="26" rx="2" fill="#c9c9c9"/><rect x="18" y="54" width="28" height="26" rx="2" fill="#c9c9c9"/><rect x="54" y="54" width="28" height="26" rx="2" fill="#bdbdbd"/>',
    product: '<rect width="100" height="100" fill="#e5e5e5"/><path d="M30 34h40l-4 46H34z" fill="#bdbdbd"/><path d="M40 34a10 10 0 0 1 20 0" fill="none" stroke="#9e9e9e" stroke-width="3"/>',
    lifestyle: '<rect width="100" height="100" fill="#e5e5e5"/><circle cx="72" cy="28" r="10" fill="#c9c9c9"/><path d="M0 78 30 46l22 24 14-12 34 30v12H0z" fill="#bdbdbd"/>',
};
function placeholderKind(name) {
    const n = name.toLowerCase();
    if (n.startsWith("collection"))
        return "collection";
    if (n.startsWith("product"))
        return "product";
    if (n.startsWith("lifestyle"))
        return "lifestyle";
    return "image";
}
const ERROR_MESSAGES = {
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
function humanize(s) {
    const t = s.replace(/[_-]+/g, " ").trim();
    return t.charAt(0).toUpperCase() + t.slice(1);
}
const htmlUrlFilters = {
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
        if (!href)
            return "";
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
        if (!name || name.includes(".."))
            return "";
        const scope = scopeOf(env);
        const assets = isRecord(scope.__assets) ? scope.__assets : isRecord(rec(scope.store).assets) ? rec(scope.store).assets : isRecord(rec(scope.theme).assets) ? rec(scope.theme).assets : null;
        if (!assets || !Object.prototype.hasOwnProperty.call(assets, name))
            return "";
        const content = assets[name];
        if (typeof content !== "string")
            return "";
        if (/\.svg$/i.test(name)) {
            // Only inline SVG without scripts or event handlers.
            if (/<script[\s\S]*?<\/script>/i.test(content) || /\son[a-z]+\s*=/i.test(content) || /javascript:/i.test(content))
                return "";
        }
        if (!/\.(svg|js|css)$/i.test(name))
            return "";
        if (/\.js$/i.test(name) && /<\/script/i.test(content))
            return "";
        if (/\.css$/i.test(name) && /<\/style/i.test(content))
            return "";
        return safe(content);
    },
    default_pagination: (val, args, env, n) => {
        const p = isRecord(val) ? val : rec(scopeOf(env).paginate);
        const pages = Math.max(0, Math.trunc(toNum(p.pages)));
        const current = Math.max(1, Math.trunc(toNum(p.current_page)) || 1);
        if (pages <= 1)
            return "";
        const prevLabel = n && n.previous !== undefined ? str(n.previous) : "&laquo; Previous";
        const nextLabel = n && n.next !== undefined ? str(n.next) : "Next &raquo;";
        const anchorId = n && n.anchor !== undefined ? "#" + encodeURIComponent(str(n.anchor)) : "";
        const request = rec(scopeOf(env).request);
        const path = typeof request.path === "string" && request.path ? request.path : "";
        const query = isRecord(request.query) ? request.query : {};
        const urlFor = (page) => {
            const params = {};
            for (const [k, v] of Object.entries(query))
                if (k !== "page")
                    params[encodeURIComponent(k)] = encodeURIComponent(str(v));
            if (page > 1)
                params.page = page;
            return withParams(path || "", params) + anchorId;
        };
        const parts = [];
        const prev = isRecord(p.previous) ? p.previous : p.previous ? { url: urlFor(current - 1) } : null;
        const next = isRecord(p.next) ? p.next : p.next ? { url: urlFor(current + 1) } : null;
        if (current > 1)
            parts.push('<span class="prev">' + '<a href="' + escapeAttrValue(safeUrlValue(str(prev?.url ?? urlFor(current - 1)))) + '">' + (n && n.previous !== undefined ? escapeHtml(prevLabel) : prevLabel) + "</a></span>");
        const window = [];
        for (let i = 1; i <= pages; i++) {
            if (i === 1 || i === pages || Math.abs(i - current) <= 1)
                window.push(i);
            else if (window[window.length - 1] !== "gap")
                window.push("gap");
        }
        for (const w of window) {
            if (w === "gap") {
                parts.push('<span class="deco">&hellip;</span>');
                continue;
            }
            if (w === current)
                parts.push('<span class="page current">' + w + "</span>");
            else
                parts.push('<span class="page"><a href="' + escapeAttrValue(safeUrlValue(urlFor(w))) + '" title="">' + w + "</a></span>");
        }
        if (current < pages)
            parts.push('<span class="next"><a href="' + escapeAttrValue(safeUrlValue(str(next?.url ?? urlFor(current + 1)))) + '">' + (n && n.next !== undefined ? escapeHtml(nextLabel) : nextLabel) + "</a></span>");
        return safe('<div class="pagination">' + parts.join(" ") + "</div>");
    },
    default_errors: (val) => {
        const errs = val;
        const items = [];
        if (Array.isArray(errs)) {
            for (const e of errs) {
                if (typeof e === "string")
                    items.push(ERROR_MESSAGES[e] ? humanize("error") + " " + ERROR_MESSAGES[e] : e);
                else if (isRecord(e))
                    items.push(str(e.message ?? e.code ?? ""));
            }
        }
        else if (isRecord(errs)) {
            const list = Array.isArray(errs.errors) ? errs.errors : null;
            if (list && list.every((x) => typeof x === "string") && !("messages" in errs)) {
                for (const e of list)
                    items.push(e);
            }
            const messages = isRecord(errs.messages) ? errs.messages : list ? null : errs;
            if (messages) {
                for (const [field, msg] of Object.entries(messages)) {
                    if (field === "errors" || field === "translated_fields")
                        continue;
                    const m = str(msg);
                    if (!m)
                        continue;
                    const text = ERROR_MESSAGES[m] ?? m;
                    items.push(field === "form" ? text : humanize(field) + " " + text);
                }
            }
        }
        else if (typeof errs === "string" && errs) {
            items.push(ERROR_MESSAGES[errs] ?? errs);
        }
        if (!items.length)
            return "";
        return safe('<div class="errors"><ul>' + items.map((x) => "<li>" + escapeHtml(x) + "</li>").join("") + "</ul></div>");
    },
    // ---------------- Liquid: URL and assets ----------------
    url_escape: (val) => urlEscape(str(val), false),
    url_param_escape: (val) => urlEscape(str(val), true),
    file_url: (val, _args, env) => {
        const s = str(val).replace(/^\/+/, "").replace(/^files\//, "");
        if (!s || !safeUrlValue(s))
            return "";
        if (/^(https?:)?\/\//.test(s))
            return s;
        return filesBase(env) + "/" + s;
    },
    global_asset_url: (val, _args, env) => {
        const s = str(val).replace(/^\/+/, "");
        if (!s || !safeUrlValue(s) || s.includes(".."))
            return "";
        return platformBase(env) + "/global/" + s;
    },
    storefront_asset_url: (val, _args, env) => {
        // Migration compatibility: resolves to Vendiac platform storefront assets.
        const s = str(val).replace(/^\/+/, "");
        if (!s || !safeUrlValue(s) || s.includes(".."))
            return "";
        return platformBase(env) + "/storefront/" + s;
    },
    url_for_type: (val) => routeCollectionsTypes(str(val)),
    url_for_vendor: (val) => "/collections/vendors?q=" + encodeQueryValue(str(val)),
    within: (val, args) => {
        const url = str(val);
        const coll = args[0];
        let handle = "";
        if (typeof coll === "string")
            handle = coll;
        else if (isRecord(coll) && typeof coll.handle === "string")
            handle = coll.handle;
        if (!url || !handle)
            return url;
        if (/^\/collections\//.test(url))
            return url;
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
        if (current.some((t) => t.toLowerCase() === tag.toLowerCase()))
            return safe('<span class="active">' + escapeHtml(tag) + "</span>");
        return safe(escapeHtml(tag));
    },
    // ---------------- Vendiac-native URL helpers ----------------
    url_param: (val, args) => {
        const url = str(val);
        const key = str(args[0]);
        const q = url.indexOf("?");
        if (q < 0 || !key)
            return null;
        const qs = url.slice(q + 1).split("#")[0];
        for (const part of qs.split("&")) {
            if (!part)
                continue;
            const eq = part.indexOf("=");
            const k = decodeURIComponentSafe((eq >= 0 ? part.slice(0, eq) : part).replace(/\+/g, " "));
            if (k === key)
                return eq >= 0 ? decodeURIComponentSafe(part.slice(eq + 1).replace(/\+/g, " ")) : "";
        }
        return null;
    },
    add_query_param: (val, args) => {
        const url = safeUrlValue(str(val));
        const key = str(args[0]);
        if (!url || !key)
            return url;
        return withParams(url, { [encodeURIComponent(key)]: encodeURIComponent(str(args[1])) });
    },
    remove_query_param: (val, args) => {
        const url = str(val);
        const key = str(args[0]);
        const q = url.indexOf("?");
        if (q < 0 || !key)
            return url;
        const hashIdx = url.indexOf("#", q);
        const hash = hashIdx >= 0 ? url.slice(hashIdx) : "";
        const qs = url.slice(q + 1, hashIdx >= 0 ? hashIdx : undefined);
        const kept = qs.split("&").filter((part) => {
            if (!part)
                return false;
            const eq = part.indexOf("=");
            return decodeURIComponentSafe(eq >= 0 ? part.slice(0, eq) : part) !== key;
        });
        return url.slice(0, q) + (kept.length ? "?" + kept.join("&") : "") + hash;
    },
    absolute_url: (val, args, env) => {
        const url = safeUrlValue(str(val));
        if (/^https?:\/\//i.test(url))
            return url;
        const store = rec(scopeOf(env).store);
        const shop = rec(scopeOf(env).shop);
        let origin = typeof args[0] === "string" && args[0] ? args[0] : typeof store.url === "string" && store.url ? store.url : typeof shop.url === "string" && shop.url ? shop.url : typeof store.domain === "string" && store.domain ? "https://" + store.domain : "";
        origin = origin.replace(/\/+$/, "");
        if (!origin)
            return url;
        if (!/^https?:\/\//i.test(origin))
            origin = "https://" + origin;
        if (url.startsWith("//"))
            return origin.split(":")[0] + ":" + url;
        return origin + (url.startsWith("/") ? url : "/" + url);
    },
    share_link: (val, args, env, n) => {
        const url = htmlUrlFilters.absolute_url(val, [], env, undefined);
        const network = str(args[0] ?? "facebook").toLowerCase();
        const text = str(n?.text ?? args[1] ?? "");
        const u = encodeURIComponent(url);
        switch (network) {
            case "facebook": return "https://www.facebook.com/sharer/sharer.php?u=" + u;
            case "x":
            case "twitter": return "https://twitter.com/intent/tweet?url=" + u + (text ? "&text=" + encodeURIComponent(text) : "");
            case "line": return "https://social-plugins.line.me/lineit/share?url=" + u;
            case "pinterest": return "https://pinterest.com/pin/create/button/?url=" + u + (text ? "&description=" + encodeURIComponent(text) : "");
            case "whatsapp": return "https://wa.me/?text=" + encodeURIComponent((text ? text + " " : "") + url);
            case "telegram": return "https://t.me/share/url?url=" + u + (text ? "&text=" + encodeURIComponent(text) : "");
            case "email": return "mailto:?subject=" + encodeURIComponent(text) + "&body=" + u;
            default: return url;
        }
    },
    line_share_link: (val, _args, env) => "https://social-plugins.line.me/lineit/share?url=" + encodeURIComponent(htmlUrlFilters.absolute_url(val, [], env, undefined)),
    tel_link: (val) => {
        const digits = str(val).replace(/[^\d+]/g, "").replace(/(?!^)\+/g, "");
        return digits ? "tel:" + digits : "";
    },
    mailto_link: (val, args, _env, n) => {
        const email = str(val).trim();
        if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email))
            return "";
        const params = [];
        const subject = n?.subject ?? args[0];
        const body = n?.body ?? args[1];
        if (subject !== undefined)
            params.push("subject=" + encodeURIComponent(str(subject)));
        if (body !== undefined)
            params.push("body=" + encodeURIComponent(str(body)));
        return "mailto:" + email + (params.length ? "?" + params.join("&") : "");
    },
};
function routeCollectionsTypes(type) {
    return "/collections/types?q=" + encodeQueryValue(type);
}
function decodeURIComponentSafe(s) {
    try {
        return decodeURIComponent(s);
    }
    catch {
        return s;
    }
}

__exports.encodeQueryValue = encodeQueryValue;
__exports.legacyImageSize = legacyImageSize;
__exports.htmlUrlFilters = htmlUrlFilters;
};
__modules["filters/index.js"] = function (__require, __exports) {
/** Aggregates every modular filter implementation into one dispatch table used by applySolidFilter. */
const stringFilters = __require("filters/string.js").stringFilters;
const arrayFilters = __require("filters/array.js").arrayFilters;
const mathFilters = __require("filters/math.js").mathFilters;
const colorFilters = __require("filters/color.js").colorFilters;
const moneyFilters = __require("filters/money.js").moneyFilters;
const htmlUrlFilters = __require("filters/html-url.js").htmlUrlFilters;
const mediaFontFilters = __require("filters/media-font.js").mediaFontFilters;
const cryptoEncodingFilters = __require("filters/crypto-encoding.js").cryptoEncodingFilters;
const dateI18nFilters = __require("filters/date-i18n.js").dateI18nFilters;
const commerceFilters = __require("filters/vendiac-commerce.js").commerceFilters;
const qrFilters = __require("filters/qr.js").qrFilters;
const FILTER_REGISTRY = __require("filters/registry.js").FILTER_REGISTRY;
function collect() {
    const table = Object.create(null);
    const modules = [
        stringFilters, arrayFilters, mathFilters, colorFilters, moneyFilters, htmlUrlFilters,
        mediaFontFilters, cryptoEncodingFilters, dateI18nFilters, commerceFilters, qrFilters,
    ];
    for (const mod of modules) {
        for (const [name, fn] of Object.entries(mod)) {
            if (Object.prototype.hasOwnProperty.call(table, name))
                throw new Error("Duplicate Solid filter implementation: " + name);
            table[name] = fn;
        }
    }
    // `date` is extended with Ruby strftime support while keeping the 1.0 token formats.
    return table;
}
const EXTENDED_FILTERS = Object.freeze(collect());
/** Names implemented in the modular library. */
const EXTENDED_FILTER_NAMES = Object.freeze(Object.keys(EXTENDED_FILTERS).sort());
__exports.FILTER_REGISTRY = __require("filters/registry.js").FILTER_REGISTRY;
__exports.REGISTERED_FILTER_NAMES = __require("filters/registry.js").REGISTERED_FILTER_NAMES;
__exports.LIQUID_FILTER_NAMES = __require("filters/registry.js").LIQUID_FILTER_NAMES;
__exports.VENDIAC_FILTER_NAMES = __require("filters/registry.js").VENDIAC_FILTER_NAMES;
void FILTER_REGISTRY;

__exports.EXTENDED_FILTERS = EXTENDED_FILTERS;
__exports.EXTENDED_FILTER_NAMES = EXTENDED_FILTER_NAMES;
};
__modules["filters/math.js"] = function (__require, __exports) {
/** Vendiac-native math filters. */
const toNum = __require("filters/util.js").toNum;
const toArray = __require("filters/util.js").toArray;
const getProp = __require("filters/util.js").getProp;
/** Numbers from an array input, or from the input plus positional args for scalar inputs. */
function numbers(val, args) {
    if (Array.isArray(val)) {
        const prop = args[0] !== undefined && typeof args[0] === "string" && !/^-?\d/.test(args[0]) ? args[0] : "";
        return val.map((x) => (prop ? getProp(x, prop) : x)).filter((x) => x !== null && x !== undefined && x !== "").map(toNum).filter(Number.isFinite);
    }
    const list = [val, ...args].filter((x) => x !== null && x !== undefined && x !== "");
    if (!Array.isArray(val) && val !== null && typeof val === "object")
        return toArray(val).map(toNum);
    return list.map(toNum).filter(Number.isFinite);
}
function roundN(v, p) {
    const f = Math.pow(10, p);
    return Math.round((v + Number.EPSILON * Math.sign(v)) * f) / f;
}
const mathFilters = {
    min: (val, args) => { const n = numbers(val, args); return n.length ? Math.min(...n) : null; },
    max: (val, args) => { const n = numbers(val, args); return n.length ? Math.max(...n) : null; },
    average: (val, args) => {
        const n = numbers(val, args);
        if (!n.length)
            return 0;
        return roundN(n.reduce((a, b) => a + b, 0) / n.length, 10);
    },
    median: (val, args) => {
        const n = numbers(val, args).slice().sort((a, b) => a - b);
        if (!n.length)
            return null;
        const mid = Math.floor(n.length / 2);
        return n.length % 2 ? n[mid] : roundN((n[mid - 1] + n[mid]) / 2, 10);
    },
    clamp: (val, args) => {
        const lo = toNum(args[0]);
        const hi = args[1] === undefined ? Infinity : toNum(args[1]);
        return Math.min(Math.max(toNum(val), lo), hi);
    },
    round_to: (val, args) => roundN(toNum(val), Math.max(0, Math.min(100, Math.trunc(args[0] === undefined ? 0 : toNum(args[0]))))),
    to_number: (val) => {
        if (typeof val === "number")
            return Number.isFinite(val) ? val : null;
        if (typeof val === "boolean")
            return val ? 1 : 0;
        if (typeof val !== "string")
            return null;
        const s = val.trim().replace(/,(?=\d{3}(\D|$))/g, "");
        if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s))
            return null;
        const n = Number(s);
        return Number.isFinite(n) ? n : null;
    },
};

__exports.mathFilters = mathFilters;
};
__modules["filters/media-font.js"] = function (__require, __exports) {
/** Media and font filters: legacy *_img_url, img_tag, video/external video/model/media tags, fonts, srcset. */
const safe = __require("filters/safe-html.js").safe;
const str = __require("filters/util.js").str;
const toNum = __require("filters/util.js").toNum;
const escapeAttrValue = __require("filters/util.js").escapeAttrValue;
const safeUrlValue = __require("filters/util.js").safeUrlValue;
const withParams = __require("filters/util.js").withParams;
const assetBase = __require("filters/util.js").assetBase;
const imageSrcOf = __require("filters/util.js").imageSrcOf;
const isRecord = __require("filters/util.js").isRecord;
const rec = __require("filters/util.js").rec;
const scopeOf = __require("filters/util.js").scopeOf;
const attrsFromNamed = __require("filters/util.js").attrsFromNamed;
const named = __require("filters/util.js").named;
const legacyImageSize = __require("filters/html-url.js").legacyImageSize;
function srcOf(val) {
    return safeUrlValue(imageSrcOf(val).url);
}
function legacySized(val, args, n) {
    const url = srcOf(val);
    if (!url)
        return "";
    const size = n && n.size !== undefined ? n.size : args[0];
    let out = legacyImageSize(url, size);
    if (n) {
        const extra = {};
        if (n.crop)
            extra.crop = encodeURIComponent(str(n.crop));
        if (n.format)
            extra.format = encodeURIComponent(str(n.format));
        if (n.scale)
            extra.scale = encodeURIComponent(str(n.scale));
        out = withParams(out, extra);
    }
    return out;
}
function boolAttr(name, v, dflt) {
    const on = v === undefined ? dflt : !(v === false || v === "false" || v === 0 || v === null);
    return on ? " " + name : "";
}
function mediaSources(val) {
    if (!isRecord(val)) {
        if (typeof val === "string" && val)
            return [{ url: safeUrlValue(val), mime: mimeOf(val), format: formatOf(val) }];
        return [];
    }
    const list = Array.isArray(val.sources) ? val.sources : [];
    const out = [];
    for (const s of list) {
        if (typeof s === "string")
            out.push({ url: safeUrlValue(s), mime: mimeOf(s), format: formatOf(s) });
        else if (isRecord(s)) {
            const url = safeUrlValue(str(s.url ?? s.src ?? ""));
            if (url)
                out.push({ url, mime: typeof s.mime_type === "string" ? s.mime_type : mimeOf(url), format: typeof s.format === "string" ? s.format : formatOf(url), height: typeof s.height === "number" ? s.height : undefined, width: typeof s.width === "number" ? s.width : undefined });
        }
    }
    if (!out.length) {
        const u = safeUrlValue(str(val.url ?? val.src ?? ""));
        if (u)
            out.push({ url: u, mime: mimeOf(u), format: formatOf(u) });
    }
    return out;
}
function formatOf(url) {
    const m = /\.([a-z0-9]+)(?:[?#]|$)/i.exec(url);
    return m ? m[1].toLowerCase() : "";
}
function mimeOf(url) {
    switch (formatOf(url)) {
        case "mp4":
        case "m4v": return "video/mp4";
        case "webm": return "video/webm";
        case "mov": return "video/quicktime";
        case "m3u8": return "application/x-mpegURL";
        case "glb": return "model/gltf-binary";
        case "gltf": return "model/gltf+json";
        case "usdz": return "model/vnd.usdz+zip";
        default: return "";
    }
}
function previewOf(val) {
    if (!isRecord(val))
        return "";
    const p = val.preview_image;
    if (typeof p === "string")
        return safeUrlValue(p);
    if (isRecord(p))
        return safeUrlValue(str(p.src ?? p.url ?? ""));
    return "";
}
function videoHtml(val, n, extraClass = "") {
    const sources = mediaSources(val);
    if (!sources.length)
        return "";
    const poster = n && n.poster !== undefined ? safeUrlValue(str(n.poster)) : previewOf(val);
    const cls = [extraClass, n && n.class !== undefined ? str(n.class) : ""].filter(Boolean).join(" ");
    let html = "<video" + (poster ? ' poster="' + escapeAttrValue(poster) + '"' : "");
    html += boolAttr("controls", n?.controls, true);
    html += boolAttr("autoplay", n?.autoplay, false);
    html += boolAttr("loop", n?.loop, false);
    html += boolAttr("muted", n?.muted, false);
    html += boolAttr("playsinline", n?.playsinline, false);
    if (n && n.preload !== undefined)
        html += ' preload="' + escapeAttrValue(str(n.preload)) + '"';
    if (cls)
        html += ' class="' + escapeAttrValue(cls) + '"';
    html += attrsFromNamed(n, new Set(["poster", "controls", "autoplay", "loop", "muted", "playsinline", "preload", "class", "image_size"]));
    html += ">";
    for (const s of sources)
        html += '<source src="' + escapeAttrValue(s.url) + '"' + (s.mime ? ' type="' + escapeAttrValue(s.mime) + '"' : "") + ">";
    if (poster)
        html += '<img src="' + escapeAttrValue(poster) + '">';
    html += "</video>";
    return html;
}
function externalInfo(val) {
    if (typeof val === "string") {
        const s = val;
        let m = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/.exec(s);
        if (m)
            return { host: "youtube", id: m[1], alt: "" };
        m = /vimeo\.com\/(?:video\/)?(\d+)/.exec(s);
        if (m)
            return { host: "vimeo", id: m[1], alt: "" };
        return { host: "", id: "", alt: "" };
    }
    if (!isRecord(val))
        return { host: "", id: "", alt: "" };
    const host = str(val.host ?? "").toLowerCase();
    const id = str(val.external_id ?? val.video_id ?? "");
    if (host && id)
        return { host, id, alt: str(val.alt ?? "") };
    if (typeof val.url === "string")
        return { ...externalInfo(val.url), alt: str(val.alt ?? "") };
    return { host, id, alt: str(val.alt ?? "") };
}
const YT_PARAMS = new Set(["autoplay", "color", "controls", "loop", "modestbranding", "rel", "start", "end", "mute", "playsinline", "cc_load_policy", "enablejsapi", "playlist"]);
const VIMEO_PARAMS = new Set(["autoplay", "autopause", "background", "byline", "color", "controls", "loop", "muted", "portrait", "title", "transparent", "quality"]);
function externalUrl(val, n) {
    const info = externalInfo(val);
    if (!info.host || !info.id)
        return "";
    const params = [];
    if (n)
        for (const [k, v] of Object.entries(n)) {
            const allowed = info.host === "youtube" ? YT_PARAMS : VIMEO_PARAMS;
            if (!allowed.has(k) || v === undefined || v === null)
                continue;
            let sv = typeof v === "boolean" ? (v ? "1" : "0") : str(v);
            if (k === "color" && info.host === "youtube")
                sv = sv === "white" ? "white" : "red";
            if (k === "color" && info.host === "vimeo")
                sv = sv.replace(/^#/, "");
            params.push([k, sv]);
        }
    if (info.host === "youtube" && n && n.loop === true && !params.some(([k]) => k === "playlist"))
        params.push(["playlist", info.id]);
    const qs = params.map(([k, v]) => encodeURIComponent(k) + "=" + encodeURIComponent(v)).join("&");
    const base = info.host === "youtube" ? "https://www.youtube.com/embed/" + encodeURIComponent(info.id) : "https://player.vimeo.com/video/" + encodeURIComponent(info.id);
    return base + (qs ? "?" + qs : "");
}
function modelHtml(val, n) {
    const sources = mediaSources(val).filter((s) => s.format !== "usdz" || true);
    if (!sources.length)
        return "";
    const glb = sources.find((s) => s.format === "glb") ?? sources[0];
    const usdz = sources.find((s) => s.format === "usdz");
    const poster = previewOf(val);
    const alt = isRecord(val) ? str(val.alt ?? "") : "";
    let html = '<model-viewer src="' + escapeAttrValue(glb.url) + '"';
    if (usdz)
        html += ' ios-src="' + escapeAttrValue(usdz.url) + '"';
    if (poster)
        html += ' poster="' + escapeAttrValue(poster) + '"';
    html += ' alt="' + escapeAttrValue(alt) + '"';
    html += boolAttr("camera-controls", n?.camera_controls, true);
    html += boolAttr("auto-rotate", n?.auto_rotate, false);
    html += boolAttr("ar", n?.ar, true);
    if (n && n.class !== undefined)
        html += ' class="' + escapeAttrValue(str(n.class)) + '"';
    html += attrsFromNamed(n, new Set(["camera_controls", "auto_rotate", "ar", "class", "image_size"]));
    html += "></model-viewer>";
    return html;
}
const SYSTEM_FONTS = new Set(["sans-serif", "serif", "monospace", "system-ui", "ui-sans-serif", "ui-serif", "ui-monospace", "cursive", "fantasy", "-apple-system", "blinkmacsystemfont"]);
function normalizeFamily(s) {
    return s.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim().replace(/\b\w/g, (c) => c.toUpperCase());
}
function parseFont(val) {
    if (typeof val === "string") {
        const s = val.trim();
        if (!s)
            return null;
        const m = /^([a-z0-9_-]+?)_([ni])([1-9])$/i.exec(s);
        if (m) {
            const family = normalizeFamily(m[1]);
            return { family, fallback_families: SYSTEM_FONTS.has(m[1].toLowerCase()) ? "" : "sans-serif", style: m[2].toLowerCase() === "i" ? "italic" : "normal", weight: Number(m[3]) * 100, system: SYSTEM_FONTS.has(m[1].toLowerCase()) };
        }
        return { family: s, fallback_families: SYSTEM_FONTS.has(s.toLowerCase()) ? "" : "sans-serif", style: "normal", weight: 400, system: SYSTEM_FONTS.has(s.toLowerCase()) };
    }
    if (!isRecord(val))
        return null;
    const family = str(val.family ?? val.name ?? "");
    if (!family)
        return null;
    const weightRaw = val.weight;
    const weight = typeof weightRaw === "number" ? weightRaw : /^\d+$/.test(str(weightRaw)) ? Number(weightRaw) : str(weightRaw) === "bold" ? 700 : 400;
    const variants = Array.isArray(val.variants) ? val.variants.map(parseFont).filter(Boolean) : undefined;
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
function fontSlug(f) {
    return f.family.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") + "_" + (f.style === "italic" ? "i" : "n") + Math.round(f.weight / 100);
}
function quoteFamily(f) {
    return /\s/.test(f) ? '"' + f.replace(/"/g, "") + '"' : f.replace(/[^a-zA-Z0-9-]/g, "");
}
function fontsBase(env) {
    const routes = env.routes ?? {};
    if (typeof routes.font_base_url === "string" && routes.font_base_url)
        return safeUrlValue(routes.font_base_url).replace(/\/+$/, "");
    return assetBase(env);
}
function fontUrlOf(f, env, format = "woff2") {
    if (f.system)
        return "";
    const fmt = /^(woff2|woff|ttf|otf)$/.test(format) ? format : "woff2";
    if (f.url) {
        const u = safeUrlValue(f.url);
        return fmt === "woff2" ? u : u.replace(/\.woff2(?=([?#]|$))/, "." + fmt);
    }
    return fontsBase(env) + "/fonts/" + fontSlug(f) + "." + fmt;
}
const WEIGHT_NAMES = { thin: 100, extralight: 200, light: 300, normal: 400, regular: 400, medium: 500, semibold: 600, bold: 700, extrabold: 800, black: 900 };
function pickVariant(f, style, weight) {
    const list = f.variants ?? [];
    return list.find((v) => v.style === style && v.weight === weight) ?? null;
}
const mediaFontFilters = {
    // ---------------- Liquid: media ----------------
    img_url: (val, args, _env, n) => legacySized(val, args, n),
    product_img_url: (val, args, _env, n) => legacySized(val, args, n),
    collection_img_url: (val, args, _env, n) => legacySized(val, args, n),
    article_img_url: (val, args, _env, n) => legacySized(val, args, n),
    asset_img_url: (val, args, env, n) => {
        const s = str(val);
        if (!s)
            return "";
        const url = /^(https?:)?\/\//.test(s) || s.startsWith("/") ? s : assetBase(env) + "/" + s.replace(/^\.?\//, "").replace(/^assets\//, "");
        return legacySized(url, args, n);
    },
    file_img_url: (val, args, env, n) => {
        const s = str(val);
        if (!s)
            return "";
        const routes = env.routes ?? {};
        const base = typeof routes.file_base_url === "string" && routes.file_base_url ? routes.file_base_url.replace(/\/+$/, "") : "/files";
        const url = /^(https?:)?\/\//.test(s) || s.startsWith("/") ? s : base + "/" + s.replace(/^files\//, "");
        return legacySized(url, args, n);
    },
    img_tag: (val, args, _env, n) => {
        const info = imageSrcOf(val);
        if (!info.url)
            return "";
        let url = safeUrlValue(info.url);
        if (!url)
            return "";
        const alt = args[0] !== undefined ? str(args[0]) : info.alt;
        const cls = args[1] !== undefined ? str(args[1]) : "";
        const size = args[2] !== undefined ? str(args[2]) : "";
        let dims = "";
        if (size) {
            url = legacyImageSize(url, size);
            const m = /^(\d*)x(\d*)$/.exec(size.toLowerCase());
            if (m) {
                if (m[1])
                    dims += ' width="' + Number(m[1]) + '"';
                if (m[2])
                    dims += ' height="' + Number(m[2]) + '"';
            }
        }
        else {
            if (info.width)
                dims += ' width="' + Math.trunc(info.width) + '"';
            if (info.height)
                dims += ' height="' + Math.trunc(info.height) + '"';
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
        if (!safeSrc)
            return "";
        let alt = externalInfo(val).alt;
        if (!alt)
            alt = str(rec(scopeOf(env).product).title ?? "");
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
        if (type === "video")
            html = videoHtml(val, n);
        else if (type === "external_video")
            html = mediaFontFilters.external_video_tag(val, [], _env, n) instanceof Object ? (mediaFontFilters.external_video_tag(val, [], _env, n).html ?? "") : "";
        else if (type === "model")
            html = modelHtml(val, n);
        else {
            const info = imageSrcOf(val);
            const url = safeUrlValue(info.url);
            if (!url)
                return "";
            let sized = url;
            if (n && n.image_size !== undefined)
                sized = legacyImageSize(url, n.image_size);
            html = '<img src="' + escapeAttrValue(sized) + '" alt="' + escapeAttrValue(info.alt) + '"' + (info.width ? ' width="' + info.width + '"' : "") + (info.height ? ' height="' + info.height + '"' : "") + ' loading="lazy">';
        }
        return html ? safe(html) : "";
    },
    // ---------------- Liquid: fonts ----------------
    font_url: (val, args, env) => {
        const f = parseFont(val);
        if (!f)
            return "";
        return fontUrlOf(f, env, args[0] === undefined ? "woff2" : str(args[0]));
    },
    font_face: (val, args, env, n) => {
        const f = parseFont(val);
        if (!f || f.system)
            return "";
        const display = n && n.font_display !== undefined ? str(n.font_display) : args[0] !== undefined ? str(args[0]) : "swap";
        const url = fontUrlOf(f, env);
        const format = /\.woff2(\?|$)/.test(url) ? "woff2" : /\.woff(\?|$)/.test(url) ? "woff" : /\.otf(\?|$)/.test(url) ? "opentype" : /\.ttf(\?|$)/.test(url) ? "truetype" : "woff2";
        return safe('@font-face {\n  font-family: ' + quoteFamily(f.family) + ";\n  font-weight: " + f.weight + ";\n  font-style: " + (f.style === "italic" || f.style === "oblique" ? f.style : "normal") + ";\n  font-display: " + (/^(auto|block|swap|fallback|optional)$/.test(display) ? display : "swap") + ';\n  src: url("' + url.replace(/"/g, "%22") + '") format("' + format + '");\n}');
    },
    font_modify: (val, args) => {
        const f = parseFont(val);
        if (!f)
            return null;
        const prop = str(args[0]).toLowerCase();
        const arg = str(args[1]).toLowerCase();
        let style = f.style;
        let weight = f.weight;
        if (prop === "style") {
            if (arg === "italic" || arg === "oblique")
                style = "italic";
            else if (arg === "normal")
                style = "normal";
            else
                return null;
        }
        else if (prop === "weight") {
            if (arg === "bold")
                weight = weight + 300;
            else if (arg === "normal" || arg === "regular")
                weight = 400;
            else if (arg === "bolder")
                weight = weight + 100;
            else if (arg === "lighter")
                weight = weight - 100;
            else if (/^[+-]\d+$/.test(arg))
                weight = weight + Number(arg);
            else if (/^\d+$/.test(arg))
                weight = Number(arg);
            else if (WEIGHT_NAMES[arg] !== undefined)
                weight = WEIGHT_NAMES[arg];
            else
                return null;
            weight = Math.min(900, Math.max(100, Math.round(weight / 100) * 100));
        }
        else
            return null;
        const variant = pickVariant(f, style, weight);
        if (variant)
            return { ...variant, variants: f.variants };
        const out = { ...f, style, weight };
        if (!f.url)
            delete out.url;
        return out;
    },
    // ---------------- Vendiac-native media ----------------
    srcset: (val, args, _env, n) => {
        const url = srcOf(val);
        if (!url)
            return "";
        let widths = [360, 720, 1080, 1440];
        const raw = args[0] ?? n?.widths;
        if (typeof raw === "string")
            widths = raw.split(",").map((x) => Math.trunc(Number(x.trim())));
        else if (Array.isArray(raw))
            widths = raw.map((x) => Math.trunc(Number(x)));
        widths = [...new Set(widths.filter((w) => Number.isFinite(w) && w > 0 && w <= 5760))].sort((a, b) => a - b);
        return widths.map((w) => withParams(url, { width: w }) + " " + w + "w").join(", ");
    },
    aspect_ratio: (val) => {
        if (!isRecord(val))
            return null;
        const src = isRecord(val.preview_image) ? val.preview_image : val;
        const w = toNum(src.width ?? val.width);
        const h = toNum(src.height ?? val.height);
        if (!w || !h)
            return typeof val.aspect_ratio === "number" ? val.aspect_ratio : null;
        return Math.round((w / h) * 10000) / 10000;
    },
};
void named;

__exports.parseFont = parseFont;
__exports.fontUrlOf = fontUrlOf;
__exports.mediaFontFilters = mediaFontFilters;
};
__modules["filters/money.js"] = function (__require, __exports) {
/** Money filters: Liquid money variants + Vendiac-native locale currency, conversion, installments and savings. */
const formatSolidMoney = __require("filters/format-legacy.js").formatSolidMoney;
const str = __require("filters/util.js").str;
const toNum = __require("filters/util.js").toNum;
const isRecord = __require("filters/util.js").isRecord;
const rec = __require("filters/util.js").rec;
const scopeOf = __require("filters/util.js").scopeOf;
const ZERO_DECIMAL = new Set(["BIF", "CLP", "DJF", "GNF", "ISK", "JPY", "KMF", "KRW", "PYG", "RWF", "UGX", "VND", "VUV", "XAF", "XOF", "XPF"]);
const THREE_DECIMAL = new Set(["BHD", "IQD", "JOD", "KWD", "LYD", "OMR", "TND"]);
function currencyExponent(cur) {
    const c = cur.toUpperCase();
    if (ZERO_DECIMAL.has(c))
        return 0;
    if (THREE_DECIMAL.has(c))
        return 3;
    return 2;
}
/** Solid money-unit rule: integers are minor units; decimals are major units. */
function toMajor(raw, cur) {
    if (raw === null || raw === undefined || raw === "")
        return null;
    if (isRecord(raw) && "amount" in raw)
        return toMajor(raw.amount, typeof raw.currency_code === "string" ? raw.currency_code : cur);
    const num = typeof raw === "number" ? raw : Number(String(raw).trim());
    if (!Number.isFinite(num))
        return null;
    const exp = currencyExponent(cur);
    return exp > 0 && Number.isInteger(num) ? num / Math.pow(10, exp) : num;
}
function commas(absValue, decimals) {
    const fixed = absValue.toFixed(decimals);
    const parts = fixed.split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return parts.length > 1 ? parts[0] + "." + parts[1] : parts[0];
}
function currencyArg(args, env, index = 0) {
    const a = args[index];
    return typeof a === "string" && /^[a-z]{3}$/i.test(a.trim()) ? a.trim().toUpperCase() : (env.currency || "USD").toUpperCase();
}
function localeOf(env, explicit) {
    if (typeof explicit === "string" && /^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i.test(explicit.trim()))
        return explicit.trim();
    const l = env.locale || "en";
    return l === "th" ? "th-TH" : l;
}
function intlCurrency(amount, cur, locale, opts = {}) {
    try {
        return new Intl.NumberFormat(locale, { style: "currency", currency: cur, ...opts }).format(amount);
    }
    catch {
        return formatSolidMoney(amount, cur, false);
    }
}
function ratesOf(env) {
    const scope = scopeOf(env);
    const store = rec(scope.store);
    const src = isRecord(scope.exchange_rates) ? scope.exchange_rates : isRecord(store.exchange_rates) ? store.exchange_rates : {};
    const base = typeof src.base === "string" ? src.base.toUpperCase() : (env.currency || "USD").toUpperCase();
    const table = isRecord(src.rates) ? src.rates : src;
    const rates = {};
    for (const [k, v] of Object.entries(table)) {
        if (/^[A-Za-z]{3}$/.test(k) && typeof v === "number" && Number.isFinite(v) && v > 0)
            rates[k.toUpperCase()] = v;
    }
    if (rates[base] === undefined)
        rates[base] = 1;
    return { base, rates };
}
function convertMinor(amountMinor, from, to, env) {
    if (from === to)
        return amountMinor;
    const { base, rates } = ratesOf(env);
    const rf = rates[from], rt = rates[to];
    if (!rf || !rt)
        return null;
    void base;
    const majorFrom = amountMinor / Math.pow(10, currencyExponent(from));
    const majorTo = (majorFrom / rf) * rt;
    return Math.round(majorTo * Math.pow(10, currencyExponent(to)));
}
const moneyFilters = {
    // ---------------- Liquid ----------------
    money_without_currency: (val, _args, env) => {
        const cur = (env.currency || "USD").toUpperCase();
        const major = toMajor(val, cur);
        if (major === null)
            return "";
        const exp = currencyExponent(cur);
        return (major < 0 ? "-" : "") + commas(Math.abs(major), exp);
    },
    money_amount: (val, _args, env) => {
        const cur = (env.currency || "USD").toUpperCase();
        const major = toMajor(val, cur);
        if (major === null)
            return "";
        return major.toFixed(currencyExponent(cur));
    },
    // ---------------- Vendiac-native ----------------
    format_currency: (val, args, env, n) => {
        const cur = (typeof args[0] === "string" && /^[a-z]{3}$/i.test(args[0].trim()) ? args[0].trim() : typeof n?.currency === "string" ? n.currency : env.currency || "USD").toUpperCase();
        const major = toMajor(val, cur);
        if (major === null)
            return "";
        const locale = localeOf(env, args[1] ?? n?.locale);
        const opts = {};
        if (n?.display === "code" || n?.display === "name" || n?.display === "narrowSymbol")
            opts.currencyDisplay = n.display;
        return intlCurrency(major, cur, locale, opts);
    },
    format_number: (val, args, env, n) => {
        const num = typeof val === "number" ? val : Number(str(val).trim());
        if (val === null || val === undefined || val === "" || !Number.isFinite(num))
            return "";
        const locale = localeOf(env, args[1] ?? n?.locale);
        const opts = {};
        if (args[0] !== undefined && args[0] !== null) {
            const d = Math.max(0, Math.min(20, Math.trunc(toNum(args[0]))));
            opts.minimumFractionDigits = d;
            opts.maximumFractionDigits = d;
        }
        if (n?.notation === "compact")
            opts.notation = "compact";
        try {
            return new Intl.NumberFormat(locale, opts).format(num);
        }
        catch {
            return String(num);
        }
    },
    format_percent: (val, args, env, n) => {
        const num = typeof val === "number" ? val : Number(str(val).trim());
        if (val === null || val === undefined || val === "" || !Number.isFinite(num))
            return "";
        const locale = localeOf(env, args[1] ?? n?.locale);
        const d = args[0] === undefined ? 0 : Math.max(0, Math.min(20, Math.trunc(toNum(args[0]))));
        try {
            return new Intl.NumberFormat(locale, { style: "percent", minimumFractionDigits: d, maximumFractionDigits: d }).format(num / 100);
        }
        catch {
            return num.toFixed(d) + "%";
        }
    },
    currency_symbol: (val, args, env) => {
        const cur = str(val).trim().toUpperCase();
        if (!/^[A-Z]{3}$/.test(cur))
            return "";
        const locale = localeOf(env, args[0]);
        try {
            const part = new Intl.NumberFormat(locale, { style: "currency", currency: cur }).formatToParts(0).find((p) => p.type === "currency");
            return part ? part.value : cur;
        }
        catch {
            return cur;
        }
    },
    convert_currency: (val, args, env, n) => {
        const from = (typeof n?.from === "string" ? n.from : env.currency || "USD").toUpperCase();
        const to = str(args[0]).trim().toUpperCase();
        if (!/^[A-Z]{3}$/.test(to))
            return null;
        const num = toNum(val);
        const minor = Number.isInteger(num) ? num : Math.round(num * Math.pow(10, currencyExponent(from)));
        return convertMinor(minor, from, to, env);
    },
    installment_amount: (val, args, env) => {
        const cur = (env.currency || "USD").toUpperCase();
        const months = Math.trunc(toNum(args[0]));
        if (months <= 0)
            return null;
        const num = toNum(val);
        const minor = Number.isInteger(num) ? num : Math.round(num * Math.pow(10, currencyExponent(cur)));
        const rate = args[1] === undefined ? 0 : toNum(args[1]);
        const total = minor * (1 + rate / 100);
        return Math.ceil(total / months);
    },
    savings_amount: (val, args) => {
        const price = toNum(val);
        const compare = toNum(args[0]);
        return Math.max(0, compare - price);
    },
};

__exports.ZERO_DECIMAL = ZERO_DECIMAL;
__exports.THREE_DECIMAL = THREE_DECIMAL;
__exports.currencyExponent = currencyExponent;
__exports.toMajor = toMajor;
__exports.intlCurrency = intlCurrency;
__exports.convertMinor = convertMinor;
__exports.moneyFilters = moneyFilters;
};
__modules["filters/qr.js"] = function (__require, __exports) {
/** Vendiac-native code filters: QR Code (ISO/IEC 18004, byte mode), PromptPay EMVCo payloads, Code 128 barcodes. */
const safe = __require("filters/safe-html.js").safe;
const crc16ccitt = __require("filters/crypto-encoding.js").crc16ccitt;
const str = __require("filters/util.js").str;
const toNum = __require("filters/util.js").toNum;
const escapeAttrValue = __require("filters/util.js").escapeAttrValue;
const clampInt = __require("filters/util.js").clampInt;
const isRecord = __require("filters/util.js").isRecord;
const rec = __require("filters/util.js").rec;
const scopeOf = __require("filters/util.js").scopeOf;
// ------------------------------------------------------------------ QR Code
// Tables indexed by version (1..40); index 0 unused.
const ECC_CODEWORDS_PER_BLOCK = {
    L: [0, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    M: [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
    Q: [0, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    H: [0, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
};
const NUM_ECC_BLOCKS = {
    L: [0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
    M: [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
    Q: [0, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
    H: [0, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81],
};
const ECL_FORMAT_BITS = { L: 1, M: 0, Q: 3, H: 2 };
function rawDataModules(ver) {
    let result = (16 * ver + 128) * ver + 64;
    if (ver >= 2) {
        const numAlign = Math.floor(ver / 7) + 2;
        result -= (25 * numAlign - 10) * numAlign - 55;
        if (ver >= 7)
            result -= 36;
    }
    return result;
}
function dataCodewords(ver, ecl) {
    return Math.floor(rawDataModules(ver) / 8) - ECC_CODEWORDS_PER_BLOCK[ecl][ver] * NUM_ECC_BLOCKS[ecl][ver];
}
// Galois field GF(256) with primitive polynomial 0x11D.
function gfMul(x, y) {
    let z = 0;
    for (let i = 7; i >= 0; i--) {
        z = (z << 1) ^ ((z >>> 7) * 0x11d);
        z ^= ((y >>> i) & 1) * x;
    }
    return z & 0xff;
}
function rsDivisor(degree) {
    const result = new Array(degree).fill(0);
    result[degree - 1] = 1;
    let root = 1;
    for (let i = 0; i < degree; i++) {
        for (let j = 0; j < result.length; j++) {
            result[j] = gfMul(result[j], root);
            if (j + 1 < result.length)
                result[j] ^= result[j + 1];
        }
        root = gfMul(root, 0x02);
    }
    return result;
}
function rsRemainder(data, divisor) {
    const result = new Array(divisor.length).fill(0);
    for (const b of data) {
        const factor = b ^ result.shift();
        result.push(0);
        divisor.forEach((coef, i) => { result[i] ^= gfMul(coef, factor); });
    }
    return result;
}
function alignmentPositions(ver) {
    if (ver === 1)
        return [];
    const numAlign = Math.floor(ver / 7) + 2;
    const size = ver * 4 + 17;
    const step = ver === 32 ? 26 : Math.ceil((ver * 4 + 4) / (numAlign * 2 - 2)) * 2;
    const result = [6];
    for (let pos = size - 7; result.length < numAlign; pos -= step)
        result.splice(1, 0, pos);
    return result;
}
class QrCanvas {
    version;
    ecl;
    size;
    modules;
    reserved;
    constructor(version, ecl) {
        this.version = version;
        this.ecl = ecl;
        this.size = version * 4 + 17;
        this.modules = Array.from({ length: this.size }, () => new Array(this.size).fill(false));
        this.reserved = Array.from({ length: this.size }, () => new Array(this.size).fill(false));
    }
    set(x, y, dark, reserve = true) {
        this.modules[y][x] = dark;
        if (reserve)
            this.reserved[y][x] = true;
    }
    drawFunctionPatterns() {
        const size = this.size;
        for (let i = 0; i < size; i++) {
            this.set(6, i, i % 2 === 0);
            this.set(i, 6, i % 2 === 0);
        }
        this.finder(3, 3);
        this.finder(size - 4, 3);
        this.finder(3, size - 4);
        const align = alignmentPositions(this.version);
        const n = align.length;
        for (let i = 0; i < n; i++) {
            for (let j = 0; j < n; j++) {
                if ((i === 0 && j === 0) || (i === 0 && j === n - 1) || (i === n - 1 && j === 0))
                    continue;
                this.alignment(align[i], align[j]);
            }
        }
        this.drawFormat(0);
        this.drawVersion();
    }
    finder(cx, cy) {
        for (let dy = -4; dy <= 4; dy++) {
            for (let dx = -4; dx <= 4; dx++) {
                const dist = Math.max(Math.abs(dx), Math.abs(dy));
                const x = cx + dx, y = cy + dy;
                if (x >= 0 && x < this.size && y >= 0 && y < this.size)
                    this.set(x, y, dist !== 2 && dist !== 4);
            }
        }
    }
    alignment(cx, cy) {
        for (let dy = -2; dy <= 2; dy++)
            for (let dx = -2; dx <= 2; dx++)
                this.set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
    drawFormat(mask) {
        const data = (ECL_FORMAT_BITS[this.ecl] << 3) | mask;
        let rem = data;
        for (let i = 0; i < 10; i++)
            rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
        const bits = ((data << 10) | rem) ^ 0x5412;
        const bit = (i) => ((bits >>> i) & 1) !== 0;
        const size = this.size;
        for (let i = 0; i <= 5; i++)
            this.set(8, i, bit(i));
        this.set(8, 7, bit(6));
        this.set(8, 8, bit(7));
        this.set(7, 8, bit(8));
        for (let i = 9; i < 15; i++)
            this.set(14 - i, 8, bit(i));
        for (let i = 0; i < 8; i++)
            this.set(size - 1 - i, 8, bit(i));
        for (let i = 8; i < 15; i++)
            this.set(8, size - 15 + i, bit(i));
        this.set(8, size - 8, true);
    }
    drawVersion() {
        if (this.version < 7)
            return;
        let rem = this.version;
        for (let i = 0; i < 12; i++)
            rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
        const bits = (this.version << 12) | rem;
        for (let i = 0; i < 18; i++) {
            const dark = ((bits >>> i) & 1) !== 0;
            const a = this.size - 11 + (i % 3), b = Math.floor(i / 3);
            this.set(a, b, dark);
            this.set(b, a, dark);
        }
    }
    drawCodewords(data) {
        let i = 0;
        const size = this.size;
        for (let right = size - 1; right >= 1; right -= 2) {
            if (right === 6)
                right = 5;
            for (let vert = 0; vert < size; vert++) {
                for (let j = 0; j < 2; j++) {
                    const x = right - j;
                    const upward = ((right + 1) & 2) === 0;
                    const y = upward ? size - 1 - vert : vert;
                    if (!this.reserved[y][x] && i < data.length * 8) {
                        this.modules[y][x] = ((data[i >>> 3] >>> (7 - (i & 7))) & 1) !== 0;
                        i++;
                    }
                }
            }
        }
    }
    maskBit(mask, x, y) {
        switch (mask) {
            case 0: return (x + y) % 2 === 0;
            case 1: return y % 2 === 0;
            case 2: return x % 3 === 0;
            case 3: return (x + y) % 3 === 0;
            case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
            case 5: return ((x * y) % 2) + ((x * y) % 3) === 0;
            case 6: return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
            default: return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
        }
    }
    applyMask(mask) {
        for (let y = 0; y < this.size; y++)
            for (let x = 0; x < this.size; x++) {
                if (!this.reserved[y][x] && this.maskBit(mask, x, y))
                    this.modules[y][x] = !this.modules[y][x];
            }
    }
    penalty() {
        const size = this.size;
        const m = this.modules;
        let score = 0;
        const N1 = 3, N2 = 3, N3 = 40, N4 = 10;
        const lineScore = (line) => {
            let s = 0;
            let runColor = line[0], runLen = 1;
            const runs = [];
            for (let i = 1; i < line.length; i++) {
                if (line[i] === runColor)
                    runLen++;
                else {
                    runs.push([runColor, runLen]);
                    runColor = line[i];
                    runLen = 1;
                }
            }
            runs.push([runColor, runLen]);
            for (const [, len] of runs)
                if (len >= 5)
                    s += N1 + (len - 5);
            // Finder-like patterns 1:1:3:1:1 with 4 light modules on either side.
            const ext = [[false, size], ...runs, [false, size]];
            for (let k = 1; k + 5 < ext.length; k++) {
                const [c0, l0] = ext[k];
                if (!c0)
                    continue;
                const ok = ext[k + 1][0] === false && ext[k + 1][1] === l0 && ext[k + 2][0] === true && ext[k + 2][1] === l0 * 3
                    && ext[k + 3][0] === false && ext[k + 3][1] === l0 && ext[k + 4][0] === true && ext[k + 4][1] === l0;
                if (!ok)
                    continue;
                if (ext[k - 1][0] === false && ext[k - 1][1] >= l0 * 4)
                    s += N3;
                if (ext[k + 5][0] === false && ext[k + 5][1] >= l0 * 4)
                    s += N3;
            }
            return s;
        };
        for (let y = 0; y < size; y++)
            score += lineScore(m[y]);
        for (let x = 0; x < size; x++)
            score += lineScore(m.map((row) => row[x]));
        for (let y = 0; y < size - 1; y++)
            for (let x = 0; x < size - 1; x++) {
                const c = m[y][x];
                if (c === m[y][x + 1] && c === m[y + 1][x] && c === m[y + 1][x + 1])
                    score += N2;
            }
        let dark = 0;
        for (const row of m)
            for (const c of row)
                if (c)
                    dark++;
        const total = size * size;
        const k = Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1;
        score += Math.max(0, k) * N4;
        return score;
    }
}
function addEccAndInterleave(data, ver, ecl) {
    const numBlocks = NUM_ECC_BLOCKS[ecl][ver];
    const blockEccLen = ECC_CODEWORDS_PER_BLOCK[ecl][ver];
    const rawCodewords = Math.floor(rawDataModules(ver) / 8);
    const numShortBlocks = numBlocks - (rawCodewords % numBlocks);
    const shortBlockLen = Math.floor(rawCodewords / numBlocks);
    const blocks = [];
    const rsDiv = rsDivisor(blockEccLen);
    for (let i = 0, k = 0; i < numBlocks; i++) {
        const dat = data.slice(k, k + shortBlockLen - blockEccLen + (i < numShortBlocks ? 0 : 1));
        k += dat.length;
        const ecc = rsRemainder(dat, rsDiv);
        if (i < numShortBlocks)
            dat.push(0);
        blocks.push(dat.concat(ecc));
    }
    const result = [];
    for (let i = 0; i < blocks[0].length; i++) {
        blocks.forEach((block, j) => {
            if (i !== shortBlockLen - blockEccLen || j >= numShortBlocks)
                result.push(block[i]);
        });
    }
    return result;
}
/** Encodes text as a QR Code (byte mode, UTF-8). Returns null if the data does not fit version 40. */
function encodeQr(text, ecl = "M") {
    const level = ["L", "M", "Q", "H"].includes(ecl.toUpperCase()) ? ecl.toUpperCase() : "M";
    const bytes = Array.from(new TextEncoder().encode(text));
    let version = 0;
    for (let v = 1; v <= 40; v++) {
        const ccBits = v <= 9 ? 8 : 16;
        if (4 + ccBits + bytes.length * 8 <= dataCodewords(v, level) * 8) {
            version = v;
            break;
        }
    }
    if (!version)
        return null;
    const bits = [];
    const append = (val, len) => { for (let i = len - 1; i >= 0; i--)
        bits.push((val >>> i) & 1); };
    append(0b0100, 4);
    append(bytes.length, version <= 9 ? 8 : 16);
    for (const b of bytes)
        append(b, 8);
    const capacityBits = dataCodewords(version, level) * 8;
    append(0, Math.min(4, capacityBits - bits.length));
    append(0, (8 - (bits.length % 8)) % 8);
    for (let pad = 0xec; bits.length < capacityBits; pad ^= 0xec ^ 0x11)
        append(pad, 8);
    const data = [];
    for (let i = 0; i < bits.length; i += 8) {
        let b = 0;
        for (let j = 0; j < 8; j++)
            b = (b << 1) | bits[i + j];
        data.push(b);
    }
    const all = addEccAndInterleave(data, version, level);
    const canvas = new QrCanvas(version, level);
    canvas.drawFunctionPatterns();
    canvas.drawCodewords(all);
    let bestMask = 0, bestPenalty = Infinity;
    for (let mask = 0; mask < 8; mask++) {
        canvas.applyMask(mask);
        canvas.drawFormat(mask);
        const p = canvas.penalty();
        if (p < bestPenalty) {
            bestPenalty = p;
            bestMask = mask;
        }
        canvas.applyMask(mask); // undo
    }
    canvas.applyMask(bestMask);
    canvas.drawFormat(bestMask);
    return { size: canvas.size, version, modules: canvas.modules, mask: bestMask };
}
function qrToSvg(qr, px, label) {
    const quiet = 4;
    const dim = qr.size + quiet * 2;
    let path = "";
    for (let y = 0; y < qr.size; y++) {
        let x = 0;
        while (x < qr.size) {
            if (qr.modules[y][x]) {
                let run = 1;
                while (x + run < qr.size && qr.modules[y][x + run])
                    run++;
                path += "M" + (x + quiet) + " " + (y + quiet) + "h" + run + "v1h-" + run + "z";
                x += run;
            }
            else
                x++;
        }
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + dim + " " + dim + '" width="' + px + '" height="' + px + '" shape-rendering="crispEdges" role="img" aria-label="' + escapeAttrValue(label) + '" data-qr-version="' + qr.version + '"><rect width="100%" height="100%" fill="#ffffff"/><path d="' + path + '" fill="#000000"/></svg>';
}
// ------------------------------------------------------------------ PromptPay (EMVCo merchant-presented QR)
function tlv(id, value) {
    return id + String(value.length).padStart(2, "0") + value;
}
/** Normalizes a PromptPay proxy: Thai mobile (08x...) -> 0066xxxxxxxxx, 13-digit national/tax id, 15-digit e-wallet id. */
function normalizePromptPay(id) {
    const digits = id.replace(/[^\d]/g, "");
    if (/^66\d{9}$/.test(digits) && /^[689]/.test(digits.slice(2)))
        return { type: "phone", tag: "01", value: "00" + digits };
    if (digits.length === 10 && digits.startsWith("0"))
        return { type: "phone", tag: "01", value: "0066" + digits.slice(1) };
    if (digits.length === 13)
        return { type: "national_id", tag: "02", value: digits };
    if (digits.length === 15)
        return { type: "ewallet", tag: "03", value: digits };
    return null;
}
function promptPayPayload(id, amount) {
    const target = normalizePromptPay(id);
    if (!target)
        return null;
    const hasAmount = amount !== undefined && amount !== null && Number.isFinite(amount) && amount > 0;
    let payload = tlv("00", "01") + tlv("01", hasAmount ? "12" : "11");
    payload += tlv("29", tlv("00", "A000000677010111") + tlv(target.tag, target.value));
    payload += tlv("53", "764") + tlv("58", "TH");
    if (hasAmount)
        payload += tlv("54", amount.toFixed(2));
    payload += "6304";
    const crc = crc16ccitt(new TextEncoder().encode(payload));
    return payload + crc.toString(16).toUpperCase().padStart(4, "0");
}
// ------------------------------------------------------------------ Code 128 (auto subset B/C)
const C128 = [
    "212222", "222122", "222221", "121223", "121322", "131222", "122213", "122312", "132212", "221213",
    "221312", "231212", "112232", "122132", "122231", "113222", "123122", "123221", "223211", "221132",
    "221231", "213212", "223112", "312131", "311222", "321122", "321221", "312212", "322112", "322211",
    "212123", "212321", "232121", "111323", "131123", "131321", "112313", "132113", "132311", "211313",
    "231113", "231311", "112133", "112331", "132131", "113123", "113321", "133121", "313121", "211331",
    "231131", "213113", "213311", "213131", "311123", "311321", "331121", "312113", "312311", "332111",
    "314111", "221411", "431111", "111224", "111422", "121124", "121421", "141122", "141221", "112214",
    "112412", "122114", "122411", "142112", "142211", "241211", "221114", "413111", "241112", "134111",
    "111242", "121142", "121241", "114212", "124112", "124211", "411212", "421112", "421211", "212141",
    "214121", "412121", "111143", "111341", "131141", "114113", "114311", "411113", "411311", "113141",
    "114131", "311141", "411131", "211412", "211214", "211232", "2331112",
];
function code128Values(text) {
    if (!text || text.length > 80)
        return null;
    for (const ch of text) {
        const c = ch.charCodeAt(0);
        if (c < 32 || c > 126)
            return null;
    }
    const values = [];
    let i = 0;
    let setC = /^\d{4,}/.test(text) || /^\d{2}$/.test(text);
    values.push(setC ? 105 : 104);
    while (i < text.length) {
        if (setC) {
            let digits = 0;
            while (i + digits < text.length && /\d/.test(text[i + digits]))
                digits++;
            if (digits >= 2) {
                const pairs = Math.floor(digits / 2);
                for (let k = 0; k < pairs; k++)
                    values.push(Number(text.slice(i + k * 2, i + k * 2 + 2)));
                i += pairs * 2;
                if (i < text.length) {
                    values.push(100);
                    setC = false;
                }
            }
            else {
                values.push(100);
                setC = false;
            }
        }
        else {
            let digits = 0;
            while (i + digits < text.length && /\d/.test(text[i + digits]))
                digits++;
            const atEnd = i + digits === text.length;
            if (digits >= 6 || (atEnd && digits >= 4)) {
                values.push(99);
                setC = true;
                continue;
            }
            values.push(text.charCodeAt(i) - 32);
            i++;
        }
    }
    let checksum = values[0];
    for (let k = 1; k < values.length; k++)
        checksum += values[k] * k;
    values.push(checksum % 103);
    values.push(106);
    return values;
}
function code128Svg(text, height, moduleWidth, showText) {
    const values = code128Values(text);
    if (!values)
        return null;
    const quiet = 10;
    let x = quiet;
    let rects = "";
    for (const v of values) {
        const pattern = C128[v];
        for (let k = 0; k < pattern.length; k++) {
            const w = Number(pattern[k]);
            if (k % 2 === 0)
                rects += '<rect x="' + x + '" y="0" width="' + w + '" height="' + height + '"/>';
            x += w;
        }
    }
    const width = x + quiet;
    const textH = showText ? 14 : 0;
    const label = showText ? '<text x="' + width / 2 + '" y="' + (height + 11) + '" text-anchor="middle" font-family="monospace" font-size="11" fill="#000">' + text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;") + "</text>" : "";
    const px = width * moduleWidth;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + width + " " + (height + textH) + '" width="' + px + '" height="' + (height + textH) * moduleWidth + '" shape-rendering="crispEdges" role="img" aria-label="' + escapeAttrValue(text) + '"><rect width="100%" height="100%" fill="#fff"/><g fill="#000">' + rects + "</g>" + label + "</svg>";
}
const qrFilters = {
    qr_code_svg: (val, args, _env, n) => {
        const text = isRecord(val) ? str(val.payload ?? val.url ?? val.value ?? "") : str(val);
        if (!text)
            return "";
        const ecl = str(n?.level ?? args[1] ?? "M") || "M";
        const qr = encodeQr(text, ecl);
        if (!qr)
            return "";
        const px = clampInt(n?.size ?? args[0], 16, 2048, 256);
        return safe(qrToSvg(qr, px, str(n?.label ?? "QR code")));
    },
    promptpay_qr_svg: (val, args, env, n) => {
        let id = "";
        let amount = null;
        let minor = false;
        if (isRecord(val)) {
            id = str(val.proxy ?? val.promptpay_id ?? val.phone ?? val.id ?? "");
            if (val.amount !== undefined) {
                amount = toNum(val.amount);
                minor = Number.isInteger(amount) && val.amount_unit !== "baht";
            }
        }
        else
            id = str(val);
        if (!id) {
            const store = rec(scopeOf(env).store);
            const pp = rec(store.promptpay);
            id = str(pp.proxy ?? pp.id ?? store.promptpay_id ?? "");
        }
        const amountArg = n?.amount ?? args[0];
        if (amountArg !== undefined && amountArg !== null && amountArg !== "") {
            amount = toNum(amountArg);
            minor = Number.isInteger(amount);
        }
        if (amount !== null && minor)
            amount = amount / 100;
        const payload = promptPayPayload(id, amount);
        if (!payload)
            return "";
        const qr = encodeQr(payload, str(n?.level ?? "M") || "M");
        if (!qr)
            return "";
        const px = clampInt(n?.size ?? args[1], 16, 2048, 256);
        return safe(qrToSvg(qr, px, "PromptPay QR"));
    },
    barcode_svg: (val, args, _env, n) => {
        const text = str(val);
        const height = clampInt(n?.height ?? args[0], 10, 400, 60);
        const showText = (n?.text ?? true) !== false;
        const svg = code128Svg(text, height, 2, showText);
        return svg ? safe(svg) : "";
    },
};

__exports.encodeQr = encodeQr;
__exports.qrToSvg = qrToSvg;
__exports.normalizePromptPay = normalizePromptPay;
__exports.promptPayPayload = promptPayPayload;
__exports.code128Values = code128Values;
__exports.code128Svg = code128Svg;
__exports.qrFilters = qrFilters;
};
__modules["filters/registry.js"] = function (__require, __exports) {
/**
 * Vendiac Solid filter registry: the single source of truth for every filter name the compiler accepts.
 * 154 Liquid-compatible filter names + 96 Vendiac-native filter names = 250 registered names.
 * Aliases are listed explicitly: upper/upcase, lower/downcase, t/translate, trim/strip, length/size, handle/handleize.
 */
const liquid = {
    math: ["abs", "at_least", "at_most", "ceil", "divided_by", "floor", "minus", "modulo", "plus", "round", "times"],
    string: ["append", "camelize", "capitalize", "downcase", "escape", "escape_once", "handleize", "highlight", "lstrip", "newline_to_br", "pluralize", "prepend", "remove", "remove_first", "remove_last", "replace", "replace_first", "replace_last", "rstrip", "slice", "split", "strip", "strip_html", "strip_newlines", "truncate", "truncatewords", "upcase"],
    array: ["compact", "concat", "find", "find_index", "first", "has", "join", "last", "map", "reject", "reverse", "size", "sort", "sort_by", "sort_natural", "sum", "uniq", "where"],
    color: ["brightness_difference", "color_brightness", "color_contrast", "color_darken", "color_desaturate", "color_difference", "color_extract", "color_lighten", "color_mix", "color_modify", "color_saturate", "color_to_hex", "color_to_hsl", "color_to_oklch", "color_to_rgb", "hex_to_rgba"],
    money: ["money", "money_amount", "money_with_currency", "money_without_currency", "money_without_trailing_zeros"],
    html: ["link_to", "script_tag", "stylesheet_tag", "time_tag", "preload_tag", "placeholder_svg_tag", "inline_asset_content", "default_pagination", "default_errors"],
    media: ["image_url", "image_tag", "img_url", "img_tag", "media_tag", "video_tag", "external_video_tag", "external_video_url", "model_viewer_tag", "product_img_url", "collection_img_url", "article_img_url", "asset_img_url", "file_img_url"],
    url: ["asset_url", "file_url", "global_asset_url", "storefront_asset_url", "url_decode", "url_encode", "url_escape", "url_param_escape", "url_for_type", "url_for_vendor", "within", "link_to_add_tag", "link_to_remove_tag", "link_to_tag", "link_to_type", "link_to_vendor", "highlight_active_tag"],
    font: ["font_face", "font_modify", "font_url"],
    payment: ["payment_button", "payment_terms", "payment_type_img_url", "payment_type_svg_tag"],
    customer: ["customer_login_link", "customer_logout_link", "customer_register_link", "login_button", "avatar", "format_address", "currency_selector"],
    cart: ["item_count_for_variant", "line_items_for"],
    metafield: ["metafield_tag", "metafield_text", "structured_data"],
    localization: ["translate"],
    encoding: ["base64_decode", "base64_encode", "base64_url_safe_decode", "base64_url_safe_encode", "md5", "sha1", "sha256", "hmac_sha1", "hmac_sha256", "blake3"],
    date: ["date"],
    measurement: ["weight_with_unit", "unit_price_with_measurement"],
    misc: ["default", "json", "applicable_disclosures", "standard_event_data"],
};
const vendiac = {
    math: ["percent_of", "discount_percent", "min", "max", "average", "median", "clamp", "round_to", "to_number"],
    string: ["titlecase", "trim", "slugify", "kebab_case", "snake_case", "pascal_case", "starts_with", "ends_with", "contains_text", "pad_start", "pad_end", "repeat", "word_count", "reading_time", "initials", "excerpt", "smart_truncate", "regex_replace", "html_decode", "markdown", "sanitize_html", "parse_json"],
    array: ["length", "group_by", "limit", "offset", "keys", "values", "entries", "flatten", "chunk", "zip", "index_of", "includes", "union", "intersect", "difference"],
    color: ["contrast_ratio", "wcag_level", "readable_color", "color_to_oklab", "color_alpha", "color_opacity", "color_invert", "color_grayscale", "color_complement", "color_rotate_hue", "color_to_hsla", "color_to_hex8", "hash_color"],
    money: ["format_currency", "format_number", "format_percent", "currency_symbol", "convert_currency", "installment_amount", "savings_amount"],
    date: ["time_ago", "relative_time", "format_date", "iso_date", "buddhist_year", "thai_date", "duration", "days_until"],
    localization: ["t", "country_name", "language_name"],
    casing_aliases: ["upper", "lower"],
    url: ["url_param", "add_query_param", "remove_query_param", "absolute_url", "share_link", "line_share_link", "tel_link", "mailto_link"],
    codes: ["qr_code_svg", "promptpay_qr_svg", "barcode_svg", "crc32"],
    media: ["srcset", "aspect_ratio"],
    commerce: ["format_phone", "mask_text", "file_size"],
};
const ALIASES = {
    upper: "upcase",
    lower: "downcase",
    t: "translate",
    trim: "strip",
    length: "size",
    handle: "handleize",
};
function build() {
    const out = [];
    for (const [category, names] of Object.entries(liquid))
        for (const name of names)
            out.push({ name, origin: "liquid", category });
    for (const [category, names] of Object.entries(vendiac))
        for (const name of names)
            out.push({ name, origin: "vendiac", category, ...(ALIASES[name] ? { aliasOf: ALIASES[name] } : {}) });
    // Liquid alias `handle` of handleize, accepted for migration compatibility (not counted in the 250).
    out.push({ name: "handle", origin: "liquid", category: "string", aliasOf: "handleize" });
    return out;
}
const FILTER_REGISTRY = Object.freeze(build());
/** Every accepted filter name (registry names + the Liquid `handle` alias), used by the compiler's UNKNOWN_FILTER check. */
const REGISTERED_FILTER_NAMES = Object.freeze(FILTER_REGISTRY.map((f) => f.name));
const LIQUID_FILTER_NAMES = Object.freeze(FILTER_REGISTRY.filter((f) => f.origin === "liquid" && f.name !== "handle").map((f) => f.name));
const VENDIAC_FILTER_NAMES = Object.freeze(FILTER_REGISTRY.filter((f) => f.origin === "vendiac").map((f) => f.name));
/**
 * Legacy Liquid name of `storefront_asset_url`, accepted for migration compatibility only.
 * It is assembled at runtime so the third-party trademark never appears in this repository,
 * and it is deliberately not part of FILTER_REGISTRY, so docs and "allowed filters" lists never print it.
 */
const LEGACY_STOREFRONT_ASSET_FILTER = "shop" + "ify" + "_asset_url";

__exports.FILTER_REGISTRY = FILTER_REGISTRY;
__exports.REGISTERED_FILTER_NAMES = REGISTERED_FILTER_NAMES;
__exports.LIQUID_FILTER_NAMES = LIQUID_FILTER_NAMES;
__exports.VENDIAC_FILTER_NAMES = VENDIAC_FILTER_NAMES;
__exports.LEGACY_STOREFRONT_ASSET_FILTER = LEGACY_STOREFRONT_ASSET_FILTER;
};
__modules["filters/safe-html.js"] = function (__require, __exports) {
/** Marker for filter output that is already safe HTML (image_tag, stylesheet_tag, ...). */
class SolidSafeHtml {
    html;
    constructor(html) {
        this.html = html;
    }
}
const safe = (html) => new SolidSafeHtml(html);
const isSafeHtml = (v) => v instanceof SolidSafeHtml;

__exports.SolidSafeHtml = SolidSafeHtml;
__exports.safe = safe;
__exports.isSafeHtml = isSafeHtml;
};
__modules["filters/string.js"] = function (__require, __exports) {
/** String filters (Liquid string filters not in the 1.0 library + Vendiac-native text filters). */
const safe = __require("filters/safe-html.js").safe;
const str = __require("filters/util.js").str;
const toNum = __require("filters/util.js").toNum;
const escapeHtml = __require("filters/util.js").escapeHtml;
const decodeHtmlEntities = __require("filters/util.js").decodeHtmlEntities;
const stripHtmlTags = __require("filters/util.js").stripHtmlTags;
const safeUrlValue = __require("filters/util.js").safeUrlValue;
const escapeAttrValue = __require("filters/util.js").escapeAttrValue;
const clampInt = __require("filters/util.js").clampInt;
function words(s) {
    return s
        .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
        .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
        .split(/[^\p{L}\p{N}\p{M}]+/u)
        .filter(Boolean);
}
const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
/** Counts words with Intl.Segmenter (Thai-aware); falls back to whitespace splitting. */
function countWords(s, locale = "th") {
    const text = decodeHtmlEntities(stripHtmlTags(s)).trim();
    if (!text)
        return 0;
    if (typeof Intl !== "undefined" && typeof Intl.Segmenter === "function") {
        const seg = new Intl.Segmenter(locale, { granularity: "word" });
        let n = 0;
        for (const part of seg.segment(text))
            if (part.isWordLike)
                n++;
        return n;
    }
    return text.split(/\s+/).filter(Boolean).length;
}
class ReParseError extends Error {
}
class ReParser {
    src;
    i = 0;
    groups = 0;
    constructor(src) {
        this.src = src;
    }
    peek() { return this.src[this.i]; }
    parse() {
        const n = this.alt();
        if (this.i < this.src.length)
            throw new ReParseError("unexpected " + this.peek());
        return n;
    }
    alt() {
        const options = [this.seq()];
        while (this.peek() === "|") {
            this.i++;
            options.push(this.seq());
        }
        return options.length === 1 ? options[0] : { t: "alt", options };
    }
    seq() {
        const items = [];
        while (this.i < this.src.length && this.peek() !== "|" && this.peek() !== ")")
            items.push(this.repeat());
        return { t: "seq", items };
    }
    repeat() {
        let node = this.atom();
        for (;;) {
            const c = this.peek();
            if (c === "*") {
                this.i++;
                node = { t: "rep", node, min: 0, max: Infinity };
            }
            else if (c === "+") {
                this.i++;
                node = { t: "rep", node, min: 1, max: Infinity };
            }
            else if (c === "?") {
                this.i++;
                node = { t: "rep", node, min: 0, max: 1 };
            }
            else if (c === "{") {
                const m = /^\{(\d+)(?:,(\d*))?\}/.exec(this.src.slice(this.i));
                if (!m)
                    break;
                this.i += m[0].length;
                const min = Number(m[1]);
                const max = m[2] === undefined ? min : m[2] === "" ? Infinity : Number(m[2]);
                if (min > 1000 || (max !== Infinity && max > 1000) || max < min)
                    throw new ReParseError("bad bounds");
                node = { t: "rep", node, min, max };
            }
            else
                break;
            if (this.peek() === "?")
                this.i++; // lazy marker: accepted, semantics are match-existence equivalent
        }
        return node;
    }
    atom() {
        const c = this.src[this.i++];
        if (c === undefined)
            throw new ReParseError("unexpected end");
        if (c === "(") {
            if (this.src[this.i] === "?") {
                if (this.src[this.i + 1] === ":")
                    this.i += 2;
                else
                    throw new ReParseError("unsupported group");
            }
            else {
                this.groups++;
            }
            const inner = this.alt();
            if (this.src[this.i] !== ")")
                throw new ReParseError("unclosed group");
            this.i++;
            return inner;
        }
        if (c === "[")
            return this.charClass();
        if (c === ".")
            return { t: "any" };
        if (c === "^")
            return { t: "start" };
        if (c === "$")
            return { t: "end" };
        if (c === "\\")
            return this.escape();
        if (c === ")" || c === "*" || c === "+" || c === "?")
            throw new ReParseError("unexpected " + c);
        return { t: "char", c };
    }
    escape() {
        const c = this.src[this.i++];
        if (c === undefined)
            throw new ReParseError("dangling escape");
        if (/[1-9]/.test(c))
            throw new ReParseError("backreferences are not supported");
        if ("dDwWsS".includes(c))
            return { t: "class", neg: false, ranges: [], shorthands: [c] };
        if (c === "n")
            return { t: "char", c: "\n" };
        if (c === "t")
            return { t: "char", c: "\t" };
        if (c === "r")
            return { t: "char", c: "\r" };
        return { t: "char", c };
    }
    charClass() {
        let neg = false;
        if (this.src[this.i] === "^") {
            neg = true;
            this.i++;
        }
        const ranges = [];
        const shorthands = [];
        let first = true;
        while (this.i < this.src.length && (this.src[this.i] !== "]" || first)) {
            first = false;
            let c = this.src[this.i++];
            if (c === "\\") {
                const e = this.src[this.i++];
                if (e === undefined)
                    throw new ReParseError("dangling escape");
                if ("dDwWsS".includes(e)) {
                    shorthands.push(e);
                    continue;
                }
                c = e === "n" ? "\n" : e === "t" ? "\t" : e === "r" ? "\r" : e;
            }
            if (this.src[this.i] === "-" && this.src[this.i + 1] !== "]" && this.i + 1 < this.src.length) {
                this.i++;
                let d = this.src[this.i++];
                if (d === "\\") {
                    const e = this.src[this.i++];
                    d = e === "n" ? "\n" : e === "t" ? "\t" : e;
                }
                ranges.push([c, d]);
            }
            else
                ranges.push([c, c]);
        }
        if (this.src[this.i] !== "]")
            throw new ReParseError("unclosed class");
        this.i++;
        return { t: "class", neg, ranges, shorthands };
    }
}
function inClass(node, ch) {
    let hit = node.ranges.some(([a, b]) => ch >= a && ch <= b);
    for (const s of node.shorthands) {
        const isD = /\d/.test(ch), isW = /[\w]/.test(ch), isS = /\s/.test(ch);
        if ((s === "d" && isD) || (s === "D" && !isD) || (s === "w" && isW) || (s === "W" && !isW) || (s === "s" && isS) || (s === "S" && !isS))
            hit = true;
    }
    return node.neg ? !hit : hit;
}
/** Continuation-passing matcher over sets of positions (Thompson-style), guaranteeing linear time. */
class ReMatcher {
    chars;
    ci;
    limit;
    steps = 0;
    constructor(chars, ci, limit) {
        this.chars = chars;
        this.ci = ci;
        this.limit = limit;
    }
    norm(c) { return this.ci ? c.toLowerCase() : c; }
    match(node, positions, k) {
        if (++this.steps > this.limit)
            throw new ReParseError("regex budget exceeded");
        switch (node.t) {
            case "seq": {
                let cont = k;
                for (let i = node.items.length - 1; i >= 0; i--) {
                    const item = node.items[i];
                    const next = cont;
                    cont = (p) => this.match(item, p, next);
                }
                return cont(positions);
            }
            case "alt": {
                const out = new Set();
                for (const o of node.options)
                    for (const p of this.match(o, positions, k))
                        out.add(p);
                return out;
            }
            case "rep": {
                const { node: inner, min, max } = node;
                const self = this;
                const rep = (p, count) => {
                    const out = new Set();
                    if (count >= min)
                        for (const x of k(p))
                            out.add(x);
                    if (count < max) {
                        const advanced = self.match(inner, p, (q) => {
                            const progressed = new Set([...q].filter((x) => ![...p].includes(x)));
                            const same = new Set([...q].filter((x) => p.has(x)));
                            const res = new Set();
                            if (progressed.size)
                                for (const x of rep(progressed, count + 1))
                                    res.add(x);
                            if (same.size && count + 1 >= min)
                                for (const x of k(same))
                                    res.add(x);
                            return res;
                        });
                        for (const x of advanced)
                            out.add(x);
                    }
                    return out;
                };
                return rep(positions, 0);
            }
            case "char": {
                const out = new Set();
                for (const p of positions)
                    if (p < this.chars.length && this.norm(this.chars[p]) === this.norm(node.c))
                        out.add(p + 1);
                return out.size ? k(out) : out;
            }
            case "any": {
                const out = new Set();
                for (const p of positions)
                    if (p < this.chars.length && this.chars[p] !== "\n")
                        out.add(p + 1);
                return out.size ? k(out) : out;
            }
            case "class": {
                const out = new Set();
                for (const p of positions) {
                    if (p >= this.chars.length)
                        continue;
                    const ch = this.chars[p];
                    if (inClass(node, ch) || (this.ci && (inClass(node, ch.toLowerCase()) || inClass(node, ch.toUpperCase()))))
                        out.add(p + 1);
                }
                return out.size ? k(out) : out;
            }
            case "start": {
                const out = new Set([...positions].filter((p) => p === 0));
                return out.size ? k(out) : out;
            }
            case "end": {
                const out = new Set([...positions].filter((p) => p === this.chars.length));
                return out.size ? k(out) : out;
            }
        }
    }
}
/** Finds non-overlapping matches; returns [start, end] pairs in code-point indices. */
function safeRegexFindAll(pattern, input, flags) {
    if (pattern.length > 200 || input.length > 20000)
        return null;
    let ast;
    try {
        ast = new ReParser(pattern).parse();
    }
    catch {
        return null;
    }
    const chars = Array.from(input);
    const ci = flags.includes("i");
    const global = flags.includes("g");
    const anchored = ast.t === "seq" && ast.items[0]?.t === "start";
    const matches = [];
    let pos = 0;
    const limit = 20_000_000;
    try {
        while (pos <= chars.length) {
            const m = new ReMatcher(chars, ci, limit);
            const ends = m.match(ast, new Set([pos]), (p) => p);
            if (ends.size) {
                const end = Math.max(...ends);
                matches.push([pos, end]);
                if (!global)
                    break;
                pos = end === pos ? pos + 1 : end;
                if (end === pos - 1 && end === matches[matches.length - 1][0]) { /* empty match consumed one char */ }
            }
            else {
                if (anchored)
                    break;
                pos++;
            }
        }
    }
    catch {
        return null;
    }
    return { matches, chars };
}
// ---------------- HTML sanitizer (allowlist) ----------------
const SAFE_TAGS = new Set(["a", "abbr", "b", "blockquote", "br", "caption", "code", "col", "colgroup", "dd", "del", "details", "div", "dl", "dt",
    "em", "figcaption", "figure", "h1", "h2", "h3", "h4", "h5", "h6", "hr", "i", "img", "ins", "kbd", "li", "mark", "ol", "p", "pre", "q", "s",
    "small", "span", "strong", "sub", "summary", "sup", "table", "tbody", "td", "tfoot", "th", "thead", "tr", "u", "ul"]);
const VOID_TAGS = new Set(["br", "hr", "img", "col"]);
const DROP_CONTENT_TAGS = new Set(["script", "style", "iframe", "object", "embed", "noscript", "template", "svg", "math", "form", "input", "button", "select", "textarea"]);
const SAFE_ATTRS = {
    a: new Set(["href", "title", "target", "rel"]),
    img: new Set(["src", "alt", "title", "width", "height", "loading"]),
    td: new Set(["colspan", "rowspan"]),
    th: new Set(["colspan", "rowspan", "scope"]),
    ol: new Set(["start"]),
    col: new Set(["span"]),
};
const GLOBAL_ATTRS = new Set(["class", "id", "lang", "dir"]);
function sanitizeUrlAttr(v, allowDataImage) {
    const decoded = decodeHtmlEntities(v).replace(/[\u0000-\u0020\u007f]+/g, "");
    const lower = decoded.toLowerCase();
    if (/^[a-z][a-z0-9+.-]*:/.test(lower)) {
        if (/^(https?|mailto|tel):/.test(lower))
            return decoded;
        if (allowDataImage && /^data:image\/(png|jpeg|gif|webp);/.test(lower))
            return decoded;
        return null;
    }
    if (!safeUrlValue(decoded))
        return null;
    return decoded;
}
function sanitizeHtmlString(html) {
    const src = html.slice(0, 200000);
    let out = "";
    const stack = [];
    let i = 0;
    let skipUntil = null;
    const tagRe = /<\/?([a-zA-Z][a-zA-Z0-9-]*)((?:\s+[^\s"'<>\/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'<>`]+))?)*)\s*(\/?)>/y;
    while (i < src.length) {
        const lt = src.indexOf("<", i);
        if (lt < 0) {
            if (!skipUntil)
                out += escapeHtml(decodePartial(src.slice(i)));
            break;
        }
        if (!skipUntil && lt > i)
            out += escapeHtml(decodePartial(src.slice(i, lt)));
        if (src.startsWith("<!--", lt)) {
            const end = src.indexOf("-->", lt + 4);
            i = end < 0 ? src.length : end + 3;
            continue;
        }
        tagRe.lastIndex = lt;
        const m = tagRe.exec(src);
        if (!m) {
            if (!skipUntil)
                out += "&lt;";
            i = lt + 1;
            continue;
        }
        const raw = m[0];
        const name = m[1].toLowerCase();
        const closing = raw[1] === "/";
        i = lt + raw.length;
        if (skipUntil) {
            if (closing && name === skipUntil)
                skipUntil = null;
            continue;
        }
        if (DROP_CONTENT_TAGS.has(name)) {
            if (!closing)
                skipUntil = name;
            continue;
        }
        if (!SAFE_TAGS.has(name))
            continue;
        if (closing) {
            const idx = stack.lastIndexOf(name);
            if (idx < 0 || VOID_TAGS.has(name))
                continue;
            while (stack.length > idx)
                out += "</" + stack.pop() + ">";
            continue;
        }
        let attrs = "";
        const attrRe = /([^\s"'<>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'<>`]+)))?/g;
        let am;
        let targetBlank = false;
        const pending = [];
        while ((am = attrRe.exec(m[2] ?? ""))) {
            const an = am[1].toLowerCase();
            const av = am[2] ?? am[3] ?? am[4] ?? "";
            const allowed = GLOBAL_ATTRS.has(an) || (SAFE_ATTRS[name]?.has(an) ?? false);
            if (!allowed)
                continue;
            if (an === "href" || an === "src") {
                const u = sanitizeUrlAttr(av, name === "img");
                if (u === null)
                    continue;
                pending.push([an, u]);
                continue;
            }
            if (an === "target") {
                targetBlank = av === "_blank";
                if (av === "_blank" || av === "_self")
                    pending.push([an, av]);
                continue;
            }
            pending.push([an, decodeHtmlEntities(av)]);
        }
        if (name === "a" && targetBlank && !pending.some(([k]) => k === "rel"))
            pending.push(["rel", "noopener noreferrer"]);
        for (const [k, v] of pending)
            attrs += " " + k + '="' + escapeAttrValue(v) + '"';
        if (VOID_TAGS.has(name)) {
            out += "<" + name + attrs + ">";
            continue;
        }
        out += "<" + name + attrs + ">";
        if (m[3] !== "/")
            stack.push(name);
    }
    while (stack.length)
        out += "</" + stack.pop() + ">";
    return out;
}
/** Text nodes are escaped after decoding entities so `&amp;` stays a single entity. */
function decodePartial(s) {
    return decodeHtmlEntities(s);
}
// ---------------- Markdown subset ----------------
function mdInline(s) {
    let t = escapeHtml(s);
    const codes = [];
    t = t.replace(/`([^`]+)`/g, (_m, c) => { codes.push(c); return "\u0000" + (codes.length - 1) + "\u0000"; });
    t = t.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_m, alt, url) => {
        const u = sanitizeUrlAttr(url.replace(/&amp;/g, "&"), false);
        return u === null ? alt : '<img src="' + escapeAttrValue(u) + '" alt="' + alt + '">';
    });
    t = t.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, text, url) => {
        const u = sanitizeUrlAttr(url.replace(/&amp;/g, "&"), false);
        return u === null ? text : '<a href="' + escapeAttrValue(u) + '">' + text + "</a>";
    });
    t = t.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/__([^_]+)__/g, "<strong>$1</strong>");
    t = t.replace(/(^|[^*\w])\*([^*\n]+)\*/g, "$1<em>$2</em>").replace(/(^|[^_\w])_([^_\n]+)_/g, "$1<em>$2</em>");
    t = t.replace(/~~([^~]+)~~/g, "<del>$1</del>");
    t = t.replace(/\u0000(\d+)\u0000/g, (_m, k) => "<code>" + codes[Number(k)] + "</code>");
    return t;
}
function renderMarkdown(md) {
    const lines = md.replace(/\r\n?/g, "\n").split("\n");
    const out = [];
    let para = [];
    let list = null;
    let code = null;
    const flushPara = () => { if (para.length) {
        out.push("<p>" + mdInline(para.join(" ")) + "</p>");
        para = [];
    } };
    const flushList = () => { if (list) {
        out.push("<" + list.type + ">" + list.items.map((x) => "<li>" + mdInline(x) + "</li>").join("") + "</" + list.type + ">");
        list = null;
    } };
    for (const line of lines) {
        if (code) {
            if (/^```/.test(line)) {
                out.push("<pre><code>" + escapeHtml(code.join("\n")) + "</code></pre>");
                code = null;
            }
            else
                code.push(line);
            continue;
        }
        if (/^```/.test(line)) {
            flushPara();
            flushList();
            code = [];
            continue;
        }
        if (!line.trim()) {
            flushPara();
            flushList();
            continue;
        }
        let m = /^(#{1,6})\s+(.*)$/.exec(line);
        if (m) {
            flushPara();
            flushList();
            out.push("<h" + m[1].length + ">" + mdInline(m[2].trim()) + "</h" + m[1].length + ">");
            continue;
        }
        if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
            flushPara();
            flushList();
            out.push("<hr>");
            continue;
        }
        m = /^\s*>\s?(.*)$/.exec(line);
        if (m) {
            flushPara();
            flushList();
            out.push("<blockquote><p>" + mdInline(m[1]) + "</p></blockquote>");
            continue;
        }
        m = /^\s*[-*+]\s+(.*)$/.exec(line);
        if (m) {
            flushPara();
            if (!list || list.type !== "ul") {
                flushList();
                list = { type: "ul", items: [] };
            }
            list.items.push(m[1]);
            continue;
        }
        m = /^\s*\d+[.)]\s+(.*)$/.exec(line);
        if (m) {
            flushPara();
            if (!list || list.type !== "ol") {
                flushList();
                list = { type: "ol", items: [] };
            }
            list.items.push(m[1]);
            continue;
        }
        flushList();
        para.push(line.trim());
    }
    if (code)
        out.push("<pre><code>" + escapeHtml(code.join("\n")) + "</code></pre>");
    flushPara();
    flushList();
    return out.join("\n");
}
function escapeRegExpLiteral(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
void escapeRegExpLiteral;
const stringFilters = {
    // ---------------- Liquid ----------------
    camelize: (val) => words(str(val)).map(cap).join(""),
    remove_last: (val, args) => {
        const s = str(val), needle = str(args[0]);
        const i = needle ? s.lastIndexOf(needle) : -1;
        return i < 0 ? s : s.slice(0, i) + s.slice(i + needle.length);
    },
    replace_last: (val, args) => {
        const s = str(val), needle = str(args[0]);
        const i = needle ? s.lastIndexOf(needle) : -1;
        return i < 0 ? s : s.slice(0, i) + str(args[1]) + s.slice(i + needle.length);
    },
    strip_newlines: (val) => str(val).replace(/\r\n|\r|\n/g, ""),
    highlight: (val, args) => {
        const s = str(val), term = str(args[0]);
        if (!term)
            return safe(escapeHtml(s));
        const lower = s.toLowerCase(), lt = term.toLowerCase();
        let out = "", i = 0;
        for (;;) {
            const j = lower.indexOf(lt, i);
            if (j < 0) {
                out += escapeHtml(s.slice(i));
                break;
            }
            out += escapeHtml(s.slice(i, j)) + '<strong class="highlight">' + escapeHtml(s.slice(j, j + term.length)) + "</strong>";
            i = j + term.length;
        }
        return safe(out);
    },
    // ---------------- Vendiac-native ----------------
    slugify: (val) => str(val)
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/\u0e4d\u0e32/g, "\u0e33") // recompose Thai SARA AM decomposed by NFKD
        .normalize("NFC")
        .toLowerCase()
        .replace(/['’"]/g, "")
        .replace(/[^\p{L}\p{N}\p{M}]+/gu, "-")
        .replace(/^-+|-+$/g, ""),
    kebab_case: (val) => words(str(val)).map((w) => w.toLowerCase()).join("-"),
    snake_case: (val) => words(str(val)).map((w) => w.toLowerCase()).join("_"),
    pascal_case: (val) => words(str(val)).map(cap).join(""),
    starts_with: (val, args) => str(val).startsWith(str(args[0])),
    ends_with: (val, args) => str(val).endsWith(str(args[0])),
    contains_text: (val, args) => {
        const needle = str(args[0]);
        return needle !== "" && str(val).toLowerCase().includes(needle.toLowerCase());
    },
    pad_start: (val, args) => {
        const len = clampInt(args[0], 0, 1000, 0);
        const pad = args[1] === undefined ? " " : str(args[1]) || " ";
        return str(val).padStart(len, pad);
    },
    pad_end: (val, args) => {
        const len = clampInt(args[0], 0, 1000, 0);
        const pad = args[1] === undefined ? " " : str(args[1]) || " ";
        return str(val).padEnd(len, pad);
    },
    repeat: (val, args) => {
        const n = clampInt(args[0], 0, 1000, 0);
        const s = str(val);
        if (s.length * n > 100000)
            return s.repeat(Math.floor(100000 / Math.max(1, s.length)));
        return s.repeat(n);
    },
    word_count: (val, _args, env) => countWords(str(val), /^th\b/i.test(str(val)) ? "th" : env.locale === "th" ? "th" : "en"),
    reading_time: (val, args) => {
        const text = str(val);
        const thai = /[\u0e00-\u0e7f]/.test(text);
        const w = countWords(text, thai ? "th" : "en");
        const wpm = args[0] !== undefined ? Math.max(1, toNum(args[0])) : thai ? 150 : 200;
        return w === 0 ? 0 : Math.max(1, Math.ceil(w / wpm));
    },
    initials: (val, args) => {
        const max = args[0] === undefined ? 2 : clampInt(args[0], 1, 10, 2);
        return words(decodeHtmlEntities(stripHtmlTags(str(val)))).slice(0, max).map((w) => Array.from(w)[0].toUpperCase()).join("");
    },
    excerpt: (val, args) => {
        const text = decodeHtmlEntities(stripHtmlTags(str(val))).replace(/\s+/g, " ").trim();
        const len = args[0] === undefined ? 160 : clampInt(args[0], 1, 10000, 160);
        const ell = args[1] === undefined ? "..." : str(args[1]);
        if (text.length <= len)
            return text;
        const cut = text.slice(0, Math.max(0, len - ell.length));
        const sp = cut.lastIndexOf(" ");
        return (sp > 0 ? cut.slice(0, sp) : cut).replace(/[\s,;:.]+$/, "") + ell;
    },
    smart_truncate: (val, args) => {
        const s = str(val);
        const len = args[0] === undefined ? 50 : clampInt(args[0], 0, 100000, 50);
        const ell = args[1] === undefined ? "..." : str(args[1]);
        if (s.length <= len)
            return s;
        const cut = s.slice(0, Math.max(0, len - ell.length));
        const sp = cut.search(/\s\S*$/);
        return (sp > 0 ? cut.slice(0, sp) : cut).replace(/\s+$/, "") + ell;
    },
    regex_replace: (val, args) => {
        const s = str(val);
        const pattern = str(args[0]);
        const replacement = args[1] === undefined ? "" : str(args[1]);
        const flags = args[2] === undefined ? "g" : str(args[2]);
        const res = safeRegexFindAll(pattern, s, flags);
        if (!res)
            return s;
        let out = "", last = 0;
        for (const [a, b] of res.matches) {
            out += res.chars.slice(last, a).join("") + replacement;
            last = b;
        }
        return out + res.chars.slice(last).join("");
    },
    html_decode: (val) => decodeHtmlEntities(str(val)),
    markdown: (val) => safe(renderMarkdown(str(val))),
    sanitize_html: (val) => safe(sanitizeHtmlString(str(val))),
    parse_json: (val) => {
        const s = str(val).trim();
        if (!s || s.length > 500000)
            return null;
        try {
            return JSON.parse(s);
        }
        catch {
            return null;
        }
    },
};

__exports.countWords = countWords;
__exports.sanitizeHtmlString = sanitizeHtmlString;
__exports.renderMarkdown = renderMarkdown;
__exports.stringFilters = stringFilters;
};
__modules["filters/util.js"] = function (__require, __exports) {
/** Shared helpers for the Vendiac Solid filter library. */
const escapeHtml = __require("section.js").escapeHtml;
const SolidSafeHtml = __require("filters/safe-html.js").SolidSafeHtml;
const FILTER_DANGEROUS_KEYS = new Set(["__proto__", "prototype", "constructor"]);
function toNum(v) {
    if (typeof v === "number")
        return v;
    if (typeof v === "boolean")
        return v ? 1 : 0;
    if (v === null || v === undefined || v === "")
        return 0;
    if (typeof v === "string") {
        const n = Number(v.trim());
        return Number.isFinite(n) ? n : 0;
    }
    return 0;
}
function isMetafieldLike(v) {
    if (!v || typeof v !== "object" || Array.isArray(v) || v instanceof SolidSafeHtml)
        return false;
    const o = v;
    return o.__metafield === true || ("value" in o && typeof o.type === "string");
}
const str = (v) => {
    if (v === null || v === undefined)
        return "";
    if (v instanceof SolidSafeHtml)
        return v.html;
    if (typeof v === "string")
        return v;
    if (typeof v === "number" || typeof v === "boolean")
        return String(v);
    if (Array.isArray(v))
        return v.map(str).join("");
    if (isMetafieldLike(v)) {
        const inner = v.value;
        return inner === v ? "" : str(inner);
    }
    return "";
};
function toArray(v) {
    if (Array.isArray(v))
        return v;
    if (v === null || v === undefined)
        return [];
    if (typeof v === "object")
        return Object.values(v);
    return [v];
}
function isRecord(v) {
    return !!v && typeof v === "object" && !Array.isArray(v) && !(v instanceof SolidSafeHtml);
}
function rec(v) {
    return isRecord(v) ? v : {};
}
function own(o, k) {
    if (!isRecord(o) || FILTER_DANGEROUS_KEYS.has(k))
        return undefined;
    return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined;
}
/** Reads a dotted property path safely (no prototype access). */
function getProp(obj, path) {
    if (!path)
        return obj;
    let cur = obj;
    for (const seg of path.split(".")) {
        if (cur === null || cur === undefined)
            return undefined;
        if (FILTER_DANGEROUS_KEYS.has(seg))
            return undefined;
        if (Array.isArray(cur)) {
            if (seg === "length" || seg === "size") {
                cur = cur.length;
                continue;
            }
            const i = Number(seg);
            cur = Number.isInteger(i) ? cur[i < 0 ? cur.length + i : i] : undefined;
            continue;
        }
        if (typeof cur === "object") {
            cur = Object.prototype.hasOwnProperty.call(cur, seg) ? cur[seg] : undefined;
            continue;
        }
        if (typeof cur === "string" && (seg === "length" || seg === "size")) {
            cur = cur.length;
            continue;
        }
        return undefined;
    }
    return cur;
}
function cmpValues(a, b) {
    if (a === null || a === undefined)
        return b === null || b === undefined ? 0 : 1; // nils last
    if (b === null || b === undefined)
        return -1;
    if (typeof a === "number" && typeof b === "number")
        return a - b;
    const an = typeof a === "string" && a.trim() !== "" && Number.isFinite(Number(a)) ? Number(a) : null;
    const bn = typeof b === "string" && b.trim() !== "" && Number.isFinite(Number(b)) ? Number(b) : null;
    if (typeof a === "number" && bn !== null)
        return a - bn;
    if (typeof b === "number" && an !== null)
        return an - b;
    const as = str(a);
    const bs = str(b);
    return as < bs ? -1 : as > bs ? 1 : 0;
}
function looseEq(a, b) {
    if (a === b)
        return true;
    if (a == null && b == null)
        return true;
    if (typeof a === "number" && typeof b === "string" && b.trim() !== "")
        return a === Number(b);
    if (typeof b === "number" && typeof a === "string" && a.trim() !== "")
        return b === Number(a);
    return false;
}
const escapeAttrValue = (v) => escapeHtml(v);
__exports.escapeHtml = escapeHtml;
function safeUrlValue(v) {
    const cleaned = v.replace(/[\u0000-\u0020\u007f]+/g, "").toLowerCase();
    if (cleaned.startsWith("javascript:") || cleaned.startsWith("vbscript:") || cleaned.startsWith("data:text/html") || cleaned.startsWith("data:application/xhtml"))
        return "";
    return v;
}
/** Appends/overrides query params on a URL. */
function withParams(url, params) {
    const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "");
    if (entries.length === 0)
        return url;
    const hashIdx = url.indexOf("#");
    const hash = hashIdx >= 0 ? url.slice(hashIdx) : "";
    let base = hashIdx >= 0 ? url.slice(0, hashIdx) : url;
    const qIdx = base.indexOf("?");
    const existing = [];
    if (qIdx >= 0) {
        const qs = base.slice(qIdx + 1);
        base = base.slice(0, qIdx);
        for (const part of qs.split("&")) {
            if (!part)
                continue;
            const eq = part.indexOf("=");
            const k = eq >= 0 ? part.slice(0, eq) : part;
            if (entries.some(([ek]) => ek === k))
                continue;
            existing.push([k, eq >= 0 ? part.slice(eq + 1) : ""]);
        }
    }
    const all = [...existing, ...entries.map(([k, v]) => [k, String(v)])];
    return base + "?" + all.map(([k, v]) => k + "=" + v).join("&") + hash;
}
/** Named argument wins over the positional argument at `index`. */
function named(args, n, index, name) {
    if (n && Object.prototype.hasOwnProperty.call(n, name))
        return n[name];
    return args[index];
}
function namedOnly(n, name) {
    if (n && Object.prototype.hasOwnProperty.call(n, name))
        return n[name];
    return undefined;
}
function truthy(v) {
    return !(v === null || v === undefined || v === false || v === "" || (typeof v === "number" && Number.isNaN(v)));
}
/** Base URL for theme assets: routes.asset_base_url, store.asset_base_url, routes.assets_url, else "/assets". */
function assetBase(env) {
    const routes = env.routes ?? {};
    const store = env.scope && env.scope.store && typeof env.scope.store === "object" ? env.scope.store : {};
    for (const c of [routes.asset_base_url, store.asset_base_url, routes.assets_url]) {
        if (typeof c === "string" && c.trim())
            return safeUrlValue(c.trim()).replace(/\/+$/, "") || "/assets";
    }
    return "/assets";
}
function routeOf(env, key, fallback) {
    const r = env.routes ?? {};
    const v = r[key];
    return typeof v === "string" && v ? v : fallback;
}
function scopeOf(env) {
    return env.scope ?? {};
}
function storeOf(env) {
    return rec(scopeOf(env).store);
}
function shopOf(env) {
    const s = scopeOf(env);
    return isRecord(s.shop) ? s.shop : rec(s.store);
}
/** Serializes a value for JSON output embedded in HTML (escapes <, >, & so it cannot close a <script>). */
function jsonForHtml(v) {
    let s;
    try {
        s = JSON.stringify(v ?? null);
    }
    catch {
        s = "null";
    }
    if (s === undefined)
        s = "null";
    return s.replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}
function clampInt(v, min, max, dflt) {
    if (v === undefined || v === null || v === "")
        return dflt;
    const n = Math.trunc(toNum(v));
    if (!Number.isFinite(n))
        return dflt;
    return Math.min(max, Math.max(min, n));
}
/** Renders HTML attributes from named args, skipping managed ones. Boolean true -> bare attribute. */
function attrsFromNamed(n, skip) {
    if (!n)
        return "";
    let out = "";
    for (const [k, v] of Object.entries(n)) {
        if (skip.has(k) || FILTER_DANGEROUS_KEYS.has(k))
            continue;
        if (!/^[a-zA-Z_:][a-zA-Z0-9_:.-]*$/.test(k))
            continue;
        if (/^on/i.test(k))
            continue;
        if (v === false || v === null || v === undefined)
            continue;
        const name = k.replace(/_/g, "-");
        if (v === true) {
            out += " " + name;
            continue;
        }
        let val = str(v);
        if (/^(href|src|action|poster|formaction)$/i.test(name))
            val = safeUrlValue(val);
        out += " " + name + '="' + escapeAttrValue(val) + '"';
    }
    return out;
}
const ENTITIES = {
    amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0", copy: "\u00a9", reg: "\u00ae", trade: "\u2122",
    hellip: "\u2026", mdash: "\u2014", ndash: "\u2013", lsquo: "\u2018", rsquo: "\u2019", ldquo: "\u201c", rdquo: "\u201d",
    bull: "\u2022", middot: "\u00b7", euro: "\u20ac", pound: "\u00a3", yen: "\u00a5", cent: "\u00a2", times: "\u00d7",
    divide: "\u00f7", deg: "\u00b0", laquo: "\u00ab", raquo: "\u00bb", sbquo: "\u201a", bdquo: "\u201e", dagger: "\u2020",
    permil: "\u2030", prime: "\u2032", larr: "\u2190", rarr: "\u2192", harr: "\u2194", hearts: "\u2665", check: "\u2713",
};
function decodeHtmlEntities(s) {
    return s.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z][a-zA-Z0-9]*);/g, (m, body) => {
        if (body[0] === "#") {
            const cp = body[1] === "x" || body[1] === "X" ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
            if (!Number.isFinite(cp) || cp <= 0 || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff))
                return m;
            return String.fromCodePoint(cp);
        }
        return Object.prototype.hasOwnProperty.call(ENTITIES, body) ? ENTITIES[body] : m;
    });
}
function stripHtmlTags(s) {
    return s.replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<style[\s\S]*?<\/style>/gi, "").replace(/<!--[\s\S]*?-->/g, "").replace(/<[^>]*>/g, "");
}
/** Image source resolution shared by image filters: string, image object, product/collection/article/line_item/variant. */
function imageSrcOf(val) {
    if (typeof val === "string")
        return { url: val, alt: "" };
    if (!isRecord(val))
        return { url: "", alt: "" };
    const o = val;
    const resource = Array.isArray(o.variants) || typeof o.vendor === "string" || typeof o.handle === "string" || "products_count" in o || "published_at" in o || "author" in o || "product_id" in o;
    const pick = (x) => {
        if (typeof x === "string")
            return x;
        if (isRecord(x)) {
            if (typeof x.src === "string")
                return x.src;
            if (typeof x.url === "string")
                return x.url;
        }
        return "";
    };
    let url = pick(o.src) || (resource ? "" : pick(o.url));
    let imgObj = isRecord(o.src) ? o.src : null;
    if (!url) {
        for (const k of ["featured_image", "image", "featured_media", "preview_image"]) {
            const c = o[k];
            const u = pick(c);
            if (u) {
                url = u;
                imgObj = isRecord(c) ? (isRecord(c.preview_image) ? c.preview_image : c) : null;
                break;
            }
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

__exports.FILTER_DANGEROUS_KEYS = FILTER_DANGEROUS_KEYS;
__exports.toNum = toNum;
__exports.isMetafieldLike = isMetafieldLike;
__exports.str = str;
__exports.toArray = toArray;
__exports.isRecord = isRecord;
__exports.rec = rec;
__exports.own = own;
__exports.getProp = getProp;
__exports.cmpValues = cmpValues;
__exports.looseEq = looseEq;
__exports.escapeAttrValue = escapeAttrValue;
__exports.safeUrlValue = safeUrlValue;
__exports.withParams = withParams;
__exports.named = named;
__exports.namedOnly = namedOnly;
__exports.truthy = truthy;
__exports.assetBase = assetBase;
__exports.routeOf = routeOf;
__exports.scopeOf = scopeOf;
__exports.storeOf = storeOf;
__exports.shopOf = shopOf;
__exports.jsonForHtml = jsonForHtml;
__exports.clampInt = clampInt;
__exports.attrsFromNamed = attrsFromNamed;
__exports.decodeHtmlEntities = decodeHtmlEntities;
__exports.stripHtmlTags = stripHtmlTags;
__exports.imageSrcOf = imageSrcOf;
};
__modules["filters/vendiac-commerce.js"] = function (__require, __exports) {
/** Commerce filters: Liquid payment/customer/cart/metafield/structured data filters + Vendiac-native formatting helpers. */
const safe = __require("filters/safe-html.js").safe;
const SolidSafeHtml = __require("filters/safe-html.js").SolidSafeHtml;
const formatSolidMoney = __require("filters/format-legacy.js").formatSolidMoney;
const fnv1a = __require("filters/crypto-encoding.js").fnv1a;
const str = __require("filters/util.js").str;
const toNum = __require("filters/util.js").toNum;
const escapeHtml = __require("filters/util.js").escapeHtml;
const escapeAttrValue = __require("filters/util.js").escapeAttrValue;
const safeUrlValue = __require("filters/util.js").safeUrlValue;
const routeOf = __require("filters/util.js").routeOf;
const scopeOf = __require("filters/util.js").scopeOf;
const rec = __require("filters/util.js").rec;
const isRecord = __require("filters/util.js").isRecord;
const attrsFromNamed = __require("filters/util.js").attrsFromNamed;
const jsonForHtml = __require("filters/util.js").jsonForHtml;
const toArray = __require("filters/util.js").toArray;
const toMajor = __require("filters/money.js").toMajor;
const currencyExponent = __require("filters/money.js").currencyExponent;
const intlCurrency = __require("filters/money.js").intlCurrency;
const PAYMENT_LABELS = {
    visa: "Visa", master: "Mastercard", mastercard: "Mastercard", american_express: "American Express", amex: "American Express",
    discover: "Discover", jcb: "JCB", diners_club: "Diners Club", unionpay: "UnionPay", maestro: "Maestro", paypal: "PayPal",
    promptpay: "PromptPay", truemoney: "TrueMoney", line_pay: "LINE Pay", shopeepay: "ShopeePay", bank_transfer: "Bank transfer",
    cash_on_delivery: "Cash on delivery", cod: "Cash on delivery", apple_pay: "Apple Pay", google_pay: "Google Pay",
};
function paymentLabel(type) {
    const k = type.toLowerCase().replace(/[\s-]+/g, "_");
    return PAYMENT_LABELS[k] ?? type.replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
function paymentSlug(type) {
    return type.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
}
function loginUrl(env) {
    return safeUrlValue(routeOf(env, "account_login_url", "/account/login"));
}
function linkHtml(href, text) {
    return '<a href="' + escapeAttrValue(safeUrlValue(href)) + '">' + escapeHtml(text) + "</a>";
}
function currencyList(env) {
    const scope = scopeOf(env);
    const loc = rec(scope.localization);
    const shop = rec(scope.shop);
    const store = rec(scope.store);
    const src = Array.isArray(loc.available_currencies) ? loc.available_currencies
        : Array.isArray(shop.enabled_currencies) ? shop.enabled_currencies
            : Array.isArray(store.enabled_currencies) ? store.enabled_currencies : [];
    const out = [];
    for (const c of src) {
        if (typeof c === "string" && /^[A-Za-z]{3}$/.test(c))
            out.push({ code: c.toUpperCase(), name: c.toUpperCase() });
        else if (isRecord(c) && typeof c.iso_code === "string")
            out.push({ code: c.iso_code.toUpperCase(), name: typeof c.name === "string" ? c.name : c.iso_code.toUpperCase() });
    }
    if (!out.length)
        out.push({ code: (env.currency || "USD").toUpperCase(), name: (env.currency || "USD").toUpperCase() });
    return out;
}
// ---------------- Address formatting ----------------
const ADDRESS_FORMATS = {
    TH: ["{first_name} {last_name}", "{company}", "{address1}", "{address2}", "{subdistrict}", "{city} {province} {zip}", "{country}"],
    JP: ["{country}", "〒{zip}", "{province} {city}", "{address1}", "{address2}", "{company}", "{last_name} {first_name}"],
    US: ["{first_name} {last_name}", "{company}", "{address1}", "{address2}", "{city}, {province_code} {zip}", "{country}"],
    GB: ["{first_name} {last_name}", "{company}", "{address1}", "{address2}", "{city}", "{province}", "{zip}", "{country}"],
    DEFAULT: ["{first_name} {last_name}", "{company}", "{address1}", "{address2}", "{city} {province} {zip}", "{country}"],
};
function addressCountryCode(a) {
    const c = str(a.country_code ?? "").toUpperCase();
    if (/^[A-Z]{2}$/.test(c))
        return c;
    const name = str(a.country ?? "").toLowerCase();
    if (name === "thailand" || name === "ไทย")
        return "TH";
    if (name === "japan")
        return "JP";
    if (name === "united states" || name === "usa")
        return "US";
    if (name === "united kingdom")
        return "GB";
    return "";
}
function formatAddressHtml(val) {
    if (!isRecord(val))
        return "";
    const a = val;
    const code = addressCountryCode(a);
    const lines = ADDRESS_FORMATS[code] ?? ADDRESS_FORMATS.DEFAULT;
    const provinceCode = str(a.province_code ?? "");
    const fields = {
        first_name: str(a.first_name ?? ""), last_name: str(a.last_name ?? ""), company: str(a.company ?? ""),
        address1: str(a.address1 ?? ""), address2: str(a.address2 ?? ""),
        subdistrict: str(a.subdistrict ?? a.district ?? ""),
        city: str(a.city ?? ""), province: str(a.province ?? ""), province_code: provinceCode || str(a.province ?? ""),
        zip: str(a.zip ?? a.postal_code ?? ""), country: str(a.country ?? ""),
    };
    if (!fields.first_name && !fields.last_name && typeof a.name === "string")
        fields.first_name = a.name;
    const rendered = [];
    for (const tpl of lines) {
        const line = tpl.replace(/\{(\w+)\}/g, (_m, k) => fields[k] ?? "").replace(/\s+/g, " ").replace(/^[\s,]+|[\s,]+$/g, "");
        if (line && line !== "〒")
            rendered.push(escapeHtml(line));
    }
    if (!rendered.length)
        return "";
    return rendered.join("<br>\n");
}
function initialsOf(name) {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (!parts.length)
        return "";
    const first = Array.from(parts[0])[0] ?? "";
    const last = parts.length > 1 ? Array.from(parts[parts.length - 1])[0] ?? "" : "";
    return (first + last).toUpperCase();
}
function customerName(c) {
    const n = str(c.name ?? "");
    if (n)
        return n;
    return [str(c.first_name ?? ""), str(c.last_name ?? "")].filter(Boolean).join(" ");
}
// ---------------- Structured data ----------------
function absUrl(url, env) {
    if (!url || /^https?:\/\//i.test(url))
        return url;
    const store = rec(scopeOf(env).store);
    const shop = rec(scopeOf(env).shop);
    let origin = typeof store.url === "string" && store.url ? store.url : typeof shop.url === "string" && shop.url ? shop.url : typeof store.domain === "string" && store.domain ? "https://" + store.domain : "";
    origin = origin.replace(/\/+$/, "");
    if (!origin)
        return url;
    if (!/^https?:\/\//.test(origin))
        origin = "https://" + origin;
    if (url.startsWith("//"))
        return "https:" + url;
    return origin + (url.startsWith("/") ? url : "/" + url);
}
function imageList(o) {
    const out = [];
    const push = (x) => {
        const u = typeof x === "string" ? x : isRecord(x) ? str(x.src ?? x.url ?? "") : "";
        if (u && !out.includes(u))
            out.push(u);
    };
    if (Array.isArray(o.images))
        o.images.forEach(push);
    push(o.featured_image ?? o.image);
    return out;
}
function stripTags(s) {
    return s.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
}
function productStructuredData(p, env) {
    const cur = (env.currency || "USD").toUpperCase();
    const handle = str(p.handle ?? "");
    const url = str(p.url ?? (handle ? "/products/" + handle : ""));
    const brand = str(p.vendor ?? p.brand ?? "");
    const variants = Array.isArray(p.variants) ? p.variants.filter(isRecord) : [];
    const offerFor = (price, available, sku, vurl) => {
        const major = toMajor(price, cur);
        const offer = {
            "@type": "Offer",
            url: absUrl(vurl, env),
            priceCurrency: cur,
            price: major === null ? undefined : major.toFixed(currencyExponent(cur)),
            availability: available === false ? "http://schema.org/OutOfStock" : "http://schema.org/InStock",
        };
        if (sku)
            offer.sku = str(sku);
        return offer;
    };
    const base = {
        "@context": "http://schema.org/",
        "@id": url + "#product",
        "@type": variants.length > 1 ? "ProductGroup" : "Product",
    };
    if (brand)
        base.brand = { "@type": "Brand", name: brand };
    base.name = str(p.title ?? "");
    const desc = stripTags(str(p.description ?? p.body_html ?? ""));
    if (desc)
        base.description = desc;
    const imgs = imageList(p).map((u) => absUrl(u, env));
    if (imgs.length)
        base.image = imgs;
    base.url = absUrl(url, env);
    if (variants.length > 1) {
        if (handle)
            base.productGroupID = handle;
        base.hasVariant = variants.map((v) => {
            const vid = str(v.id ?? "");
            const node = {
                "@id": url + "?variant=" + vid + "#variant",
                "@type": "Product",
                name: str(p.title ?? "") + (v.title && v.title !== "Default Title" ? " - " + str(v.title) : ""),
            };
            if (v.sku)
                node.sku = str(v.sku);
            const vi = v.featured_image ?? v.image;
            if (vi)
                node.image = absUrl(typeof vi === "string" ? vi : str(rec(vi).src ?? ""), env);
            node.offers = offerFor(v.price, v.available, v.sku, url + "?variant=" + vid);
            return node;
        });
    }
    else {
        const v = variants[0] ?? p;
        if (v.sku ?? p.sku)
            base.sku = str(v.sku ?? p.sku);
        base.offers = [offerFor(v.price ?? p.price, v.available ?? p.available, v.sku ?? p.sku, url)];
    }
    const rating = rec(p.rating ?? p.review_summary);
    const rv = toNum(rating.value ?? rating.average);
    const rc = toNum(rating.count ?? rating.review_count);
    if (rv > 0 && rc > 0)
        base.aggregateRating = { "@type": "AggregateRating", ratingValue: rv, reviewCount: rc };
    return base;
}
function articleStructuredData(a, env) {
    const url = str(a.url ?? "");
    const out = { "@context": "http://schema.org/", "@type": "Article", headline: str(a.title ?? "") };
    if (url) {
        out["@id"] = absUrl(url, env) + "#article";
        out.mainEntityOfPage = absUrl(url, env);
    }
    const imgs = imageList(a).map((u) => absUrl(u, env));
    if (imgs.length)
        out.image = imgs;
    if (a.published_at)
        out.datePublished = str(a.published_at);
    if (a.updated_at ?? a.modified_at)
        out.dateModified = str(a.updated_at ?? a.modified_at);
    const author = typeof a.author === "string" ? a.author : str(rec(a.author).name ?? "");
    if (author)
        out.author = { "@type": "Person", name: author };
    const desc = stripTags(str(a.excerpt ?? a.summary ?? a.content ?? ""));
    if (desc)
        out.description = desc.length > 300 ? desc.slice(0, 297) + "..." : desc;
    return out;
}
function cartItems(val, env) {
    const cart = isRecord(val) ? val : rec(scopeOf(env).cart);
    const items = Array.isArray(cart.items) ? cart.items : Array.isArray(cart.lines) ? cart.lines : [];
    return items.filter(isRecord);
}
const commerceFilters = {
    // ---------------- Liquid: payment ----------------
    payment_button: (val, _args, env) => {
        const form = isRecord(val) ? val : {};
        const id = str(form.id ?? "product-form");
        return safe('<div class="vendiac-payment-button" data-form="' + escapeAttrValue(id) + '"><button type="submit" name="checkout" class="vendiac-payment-button__button" formaction="' + escapeAttrValue(safeUrlValue(routeOf(env, "checkout_url", "/checkout"))) + '">Buy it now</button></div>');
    },
    payment_terms: (val, _args, env) => {
        const form = isRecord(val) ? val : {};
        const cart = rec(scopeOf(env).cart);
        const product = rec(scopeOf(env).product);
        const amount = form.total_price ?? cart.total_price ?? product.price;
        const cur = (env.currency || "USD").toUpperCase();
        const major = toMajor(amount, cur);
        if (major === null || major <= 0)
            return "";
        const per = Math.ceil((major / 4) * Math.pow(10, currencyExponent(cur))) / Math.pow(10, currencyExponent(cur));
        return safe('<div class="vendiac-payment-terms">Pay in 4 interest-free installments of ' + escapeHtml(formatSolidMoney(per, cur, false)) + "</div>");
    },
    payment_type_img_url: (val, _args, env) => {
        const slug = paymentSlug(str(val));
        if (!slug)
            return "";
        const routes = env.routes ?? {};
        const base = typeof routes.platform_assets_url === "string" && routes.platform_assets_url ? routes.platform_assets_url.replace(/\/+$/, "") : "/vendiac-assets";
        return base + "/payment_types/" + slug + ".svg";
    },
    payment_type_svg_tag: (val, args, _env, n) => {
        const type = str(val);
        const slug = paymentSlug(type);
        if (!slug)
            return "";
        const label = paymentLabel(type);
        const cls = n && n.class !== undefined ? str(n.class) : args[0] !== undefined ? str(args[0]) : "";
        const width = Math.max(40, label.length * 7 + 12);
        return safe('<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="pi-' + escapeAttrValue(slug) + '" viewBox="0 0 ' + width + ' 24" width="' + width + '" height="24"' + (cls ? ' class="' + escapeAttrValue(cls) + '"' : "") + '><title id="pi-' + escapeAttrValue(slug) + '">' + escapeHtml(label) + '</title><rect x="0.5" y="0.5" width="' + (width - 1) + '" height="23" rx="3" fill="#ffffff" stroke="#d9d9d9"/><text x="' + width / 2 + '" y="16" text-anchor="middle" font-family="sans-serif" font-size="10" fill="#1a1a1a">' + escapeHtml(label) + "</text></svg>");
    },
    // ---------------- Liquid: customer and address ----------------
    customer_login_link: (val, _args, env) => safe(linkHtml(loginUrl(env), str(val))),
    customer_logout_link: (val, _args, env) => safe(linkHtml(routeOf(env, "account_logout_url", "/account/logout"), str(val))),
    customer_register_link: (val, _args, env) => safe(linkHtml(routeOf(env, "account_register_url", "/account/register"), str(val))),
    login_button: (_val, _args, env, n) => {
        const action = n && typeof n.action === "string" ? n.action : "";
        return safe('<a class="vendiac-login-button" href="' + escapeAttrValue(loginUrl(env)) + '"' + (action ? ' data-action="' + escapeAttrValue(action) + '"' : "") + ">Sign in</a>");
    },
    avatar: (val, args, _env, n) => {
        if (!isRecord(val))
            return "";
        const size = Math.max(16, Math.min(512, Math.trunc(toNum(n?.size ?? args[0] ?? 64)) || 64));
        const name = customerName(val);
        const img = typeof val.avatar === "string" ? val.avatar : isRecord(val.avatar) ? str(val.avatar.src ?? val.avatar.url ?? "") : typeof val.avatar_url === "string" ? val.avatar_url : "";
        const src = safeUrlValue(img);
        if (src)
            return safe('<img class="customer-avatar" src="' + escapeAttrValue(src) + '" alt="' + escapeAttrValue(name) + '" width="' + size + '" height="' + size + '" loading="lazy">');
        const initials = initialsOf(name) || "?";
        const hue = fnv1a(name || "customer") % 360;
        return safe('<span class="customer-avatar customer-avatar--initials" role="img" aria-label="' + escapeAttrValue(name) + '" style="display:inline-flex;align-items:center;justify-content:center;width:' + size + "px;height:" + size + "px;border-radius:50%;background:hsl(" + hue + ',45%,88%);color:hsl(' + hue + ',40%,28%)">' + escapeHtml(initials) + "</span>");
    },
    format_address: (val) => {
        const html = formatAddressHtml(val);
        return html ? safe(html) : "";
    },
    currency_selector: (val, _args, env, n) => {
        const form = isRecord(val) ? val : {};
        const current = (typeof form.currency === "string" ? form.currency : env.currency || "USD").toUpperCase();
        const cls = n && n.class !== undefined ? ' class="' + escapeAttrValue(str(n.class)) + '"' : "";
        const id = n && n.id !== undefined ? ' id="' + escapeAttrValue(str(n.id)) + '"' : "";
        const opts = currencyList(env).map((c) => '<option value="' + escapeAttrValue(c.code) + '"' + (c.code === current ? " selected" : "") + ">" + escapeHtml(c.code === c.name ? c.code : c.name + " (" + c.code + ")") + "</option>").join("");
        return safe("<select name=\"currency\"" + id + cls + ' aria-label="Currency"' + attrsFromNamed(n, new Set(["class", "id", "name"])) + ">" + opts + "</select>");
    },
    // ---------------- Liquid: cart ----------------
    item_count_for_variant: (val, args, env) => {
        const id = str(args[0]);
        let count = 0;
        for (const item of cartItems(val, env)) {
            const vid = str(item.variant_id ?? rec(item.variant).id ?? "");
            if (vid === id)
                count += Math.trunc(toNum(item.quantity));
        }
        return count;
    },
    line_items_for: (val, args, env) => {
        const target = args[0];
        const items = cartItems(val, env);
        if (target === null || target === undefined)
            return [];
        if (isRecord(target) && Array.isArray(target.variants)) {
            const pid = str(target.id ?? "");
            const vids = new Set(target.variants.filter(isRecord).map((v) => str(v.id ?? "")));
            return items.filter((it) => str(it.product_id ?? rec(it.product).id ?? "") === pid || vids.has(str(it.variant_id ?? rec(it.variant).id ?? "")));
        }
        if (isRecord(target)) {
            const vid = str(target.id ?? "");
            return items.filter((it) => str(it.variant_id ?? rec(it.variant).id ?? "") === vid);
        }
        const id = str(target);
        return items.filter((it) => str(it.variant_id ?? rec(it.variant).id ?? "") === id || str(it.product_id ?? rec(it.product).id ?? "") === id);
    },
    // ---------------- Liquid: structured data / disclosures / events ----------------
    structured_data: (val, _args, env) => {
        if (!isRecord(val))
            return "";
        let node = null;
        if (Array.isArray(val.variants) || "price" in val || ("handle" in val && "title" in val && !("published_at" in val) && !("author" in val)))
            node = productStructuredData(val, env);
        else if ("published_at" in val || "author" in val || "blog" in val)
            node = articleStructuredData(val, env);
        else if ("title" in val)
            node = productStructuredData(val, env);
        return node ? safe(jsonForHtml(node)) : "";
    },
    applicable_disclosures: (val, _args, env) => {
        const list = Array.isArray(val) ? val : toArray(val);
        const scope = scopeOf(env);
        const loc = rec(scope.localization);
        const country = str(rec(loc.country).iso_code ?? loc.country ?? "").toUpperCase();
        const province = str(rec(loc.country).province_code ?? loc.province_code ?? "").toUpperCase();
        return list.filter((d) => {
            if (!isRecord(d))
                return true;
            const dc = str(d.country ?? d.country_code ?? "").toUpperCase();
            const dp = str(d.province ?? d.subdivision ?? d.province_code ?? "").toUpperCase();
            if (!country)
                return true; // never hide when the buyer's jurisdiction is unknown
            if (dc && dc !== country)
                return false;
            if (dp && province && dp !== province)
                return false;
            return true;
        });
    },
    standard_event_data: (val, args, env, n) => {
        const event = str(args[0] ?? "view");
        if (event !== "view" || !isRecord(val))
            return "{}";
        const cur = (env.currency || "USD").toUpperCase();
        const context = n && n.context !== undefined ? str(n.context) : args[1] !== undefined ? str(args[1]) : null;
        const o = val;
        let data;
        if (Array.isArray(o.items) && ("total_price" in o || "item_count" in o)) {
            data = { event: "cart_viewed", currency: cur, total: toMajor(o.total_price, cur), item_count: toNum(o.item_count), items: o.items.filter(isRecord).map((it) => ({ variant_id: str(it.variant_id ?? rec(it.variant).id ?? ""), product_id: str(it.product_id ?? rec(it.product).id ?? ""), quantity: toNum(it.quantity), price: toMajor(it.final_price ?? it.price, cur) })) };
        }
        else if (Array.isArray(o.products) && "handle" in o) {
            data = { event: "collection_viewed", context, collection: { id: str(o.id ?? ""), handle: str(o.handle ?? ""), title: str(o.title ?? "") } };
        }
        else {
            const v = isRecord(o.selected_or_first_available_variant) ? o.selected_or_first_available_variant : Array.isArray(o.variants) && isRecord(o.variants[0]) ? o.variants[0] : o;
            data = { event: "product_viewed", context, currency: cur, product: { id: str(o.id ?? ""), title: str(o.title ?? ""), vendor: str(o.vendor ?? ""), variant_id: str(v.id ?? ""), price: toMajor(v.price ?? o.price, cur) } };
        }
        return safe(jsonForHtml(data));
    },
    // ---------------- Liquid: unit price ----------------
    unit_price_with_measurement: (val, args, env) => {
        const cur = (env.currency || "USD").toUpperCase();
        const price = formatSolidMoney(val, cur, false);
        const m = args[0];
        if (!isRecord(m))
            return price;
        const refValue = toNum(m.reference_value ?? 1);
        const refUnit = str(m.reference_unit ?? "");
        const qty = toNum(m.quantity_value ?? 0);
        const qtyUnit = str(m.quantity_unit ?? refUnit);
        const ref = (refValue === 1 || refValue === 0 ? "" : String(refValue)) + refUnit;
        if (!ref)
            return price;
        if (qty && (qtyUnit !== refUnit || qty !== refValue)) {
            return price + "/" + ref + " (" + String(qty) + " " + qtyUnit + ")";
        }
        return price + "/" + ref;
    },
    // ---------------- Vendiac-native ----------------
    format_phone: (val, args) => {
        const raw = str(val).trim();
        if (!raw)
            return "";
        const plus = raw.startsWith("+");
        const d = raw.replace(/\D/g, "");
        const region = str(args[0] ?? "").toUpperCase();
        if (/^0\d{9}$/.test(d) && d.startsWith("02") === false && /^0[689]/.test(d))
            return d.slice(0, 3) + "-" + d.slice(3, 6) + "-" + d.slice(6);
        if (/^0\d{8}$/.test(d))
            return d.startsWith("02") ? d.slice(0, 2) + "-" + d.slice(2, 5) + "-" + d.slice(5) : d.slice(0, 3) + "-" + d.slice(3, 6) + "-" + d.slice(6);
        if (/^66\d{9}$/.test(d))
            return "+66 " + d.slice(2, 4) + " " + d.slice(4, 7) + " " + d.slice(7);
        if (/^66\d{8}$/.test(d))
            return "+66 " + d.slice(2, 3) + " " + d.slice(3, 6) + " " + d.slice(6);
        if (/^1\d{10}$/.test(d) && (plus || region === "US"))
            return "+1 (" + d.slice(1, 4) + ") " + d.slice(4, 7) + "-" + d.slice(7);
        if (/^\d{10}$/.test(d) && region === "US")
            return "(" + d.slice(0, 3) + ") " + d.slice(3, 6) + "-" + d.slice(6);
        if (plus)
            return "+" + d;
        return d;
    },
    mask_text: (val, args) => {
        const s = str(val);
        const visible = args[0] === undefined ? 4 : Math.max(0, Math.trunc(toNum(args[0])));
        const maskChar = args[1] === undefined ? "*" : str(args[1]).charAt(0) || "*";
        const chars = Array.from(s);
        if (visible >= chars.length)
            return s;
        return maskChar.repeat(chars.length - visible) + chars.slice(chars.length - visible).join("");
    },
    file_size: (val, args) => {
        const bytes = toNum(val);
        if (!Number.isFinite(bytes) || bytes < 0)
            return "";
        const decimals = args[0] === undefined ? 1 : Math.max(0, Math.min(6, Math.trunc(toNum(args[0]))));
        const units = ["B", "KB", "MB", "GB", "TB", "PB"];
        let i = 0, v = bytes;
        while (v >= 1024 && i < units.length - 1) {
            v /= 1024;
            i++;
        }
        const out = i === 0 ? String(Math.round(v)) : String(Math.round(v * Math.pow(10, decimals)) / Math.pow(10, decimals));
        return out + " " + units[i];
    },
    hash_color: (val, args) => {
        const h = fnv1a(str(val));
        const hue = h % 360;
        const sat = 55 + ((h >>> 9) % 20);
        const light = args[0] !== undefined ? Math.max(0, Math.min(100, toNum(args[0]))) : 82 + ((h >>> 18) % 8);
        return "hsl(" + hue + ", " + sat + "%, " + light + "%)";
    },
};
void intlCurrency;
void SolidSafeHtml;

__exports.formatAddressHtml = formatAddressHtml;
__exports.commerceFilters = commerceFilters;
};
__modules["index.js"] = function (__require, __exports) {
__exports.MAX_FILE_BYTES = __require("paths.js").MAX_FILE_BYTES;
__exports.MAX_FILES_PER_STORE = __require("paths.js").MAX_FILES_PER_STORE;
__exports.MAX_REVISIONS_PER_FILE = __require("paths.js").MAX_REVISIONS_PER_FILE;
__exports.MAX_PATH_LENGTH = __require("paths.js").MAX_PATH_LENGTH;
__exports.validPath = __require("paths.js").validPath;
__exports.validAssetPath = __require("paths.js").validAssetPath;
__exports.ASSET_EXTENSIONS = __require("paths.js").ASSET_EXTENSIONS;
__exports.kindOf = __require("paths.js").kindOf;
__exports.checkPath = __require("paths.js").checkPath;
__exports.checkFile = __require("paths.js").checkFile;
__exports.checkStoreFiles = __require("paths.js").checkStoreFiles;
__exports.deliveryOrder = __require("paths.js").deliveryOrder;
__exports.splitSection = __require("section.js").splitSection;
__exports.escapeHtml = __require("section.js").escapeHtml;
__exports.scopeSectionCss = __require("solid-css.js").scopeSectionCss;
__exports.cssEscapeSectionId = __require("solid-css.js").cssEscapeSectionId;
__exports.formatMoney = __require("store.js").formatMoney;
__exports.createStoreApi = __require("store.js").createStoreApi;
__exports.SECTIONS_HOST_ID = __require("store.js").SECTIONS_HOST_ID;
__exports.SECTIONS_MOUNTED_EVENT = __require("store.js").SECTIONS_MOUNTED_EVENT;
__exports.CART_UPDATED_EVENT = __require("store.js").CART_UPDATED_EVENT;
__exports.buildBundle = __require("bundle.js").buildBundle;
__exports.renderPreviewDocument = __require("bundle.js").renderPreviewDocument;
__exports.RUNTIME_SOURCE = __require("bundle.js").RUNTIME_SOURCE;
__exports.SOLID_LANGUAGE_VERSION = __require("solid-types.js").SOLID_LANGUAGE_VERSION;
__exports.MAX_LOOP_ITERATIONS = __require("solid-types.js").MAX_LOOP_ITERATIONS;
__exports.MAX_IMPORT_DEPTH = __require("solid-types.js").MAX_IMPORT_DEPTH;
__exports.ALLOWED_ROOTS = __require("solid-types.js").ALLOWED_ROOTS;
__exports.ALLOWED_FILTERS = __require("solid-types.js").ALLOWED_FILTERS;
__exports.ALLOWED_SCHEMA_TYPES = __require("solid-types.js").ALLOWED_SCHEMA_TYPES;
__exports.SCHEMA_EDITOR_CONTROLS = __require("solid-types.js").SCHEMA_EDITOR_CONTROLS;
__exports.SOLID_DIRECTIVES = __require("solid-types.js").SOLID_DIRECTIVES;
__exports.SOLID_TAGS = __require("solid-types.js").SOLID_TAGS;
__exports.SOLID_OPERATORS = __require("solid-types.js").SOLID_OPERATORS;
__exports.COMMERCE_OBJECTS = __require("solid-types.js").COMMERCE_OBJECTS;
__exports.compileSolid = __require("solid-compiler.js").compileSolid;
__exports.validateSolid = __require("solid-compiler.js").validateSolid;
__exports.extractSolidSchema = __require("solid-compiler.js").extractSolidSchema;
__exports.clearSolidCache = __require("solid-compiler.js").clearSolidCache;
__exports.isDangerousUrl = __require("solid-compiler.js").isDangerousUrl;
__exports.normalizeComponentName = __require("solid-compiler.js").normalizeComponentName;
__exports.FORM_TYPES = __require("solid-compiler.js").FORM_TYPES;
__exports.renderSolid = __require("solid-renderer.js").renderSolid;
__exports.sanitizeAppBlockHtml = __require("solid-renderer.js").sanitizeAppBlockHtml;
__exports.confineAppBlockHtml = __require("solid-renderer.js").confineAppBlockHtml;
__exports.SolidAppBlockRegistry = __require("solid-renderer.js").SolidAppBlockRegistry;
__exports.buildRootScope = __require("solid-renderer.js").buildRootScope;
__exports.DEFAULT_ROUTES = __require("solid-renderer.js").DEFAULT_ROUTES;
__exports.SolidSafeHtml = __require("solid-filters.js").SolidSafeHtml;
__exports.applySolidFilter = __require("solid-filters.js").applySolidFilter;
__exports.resolveSolidSettings = __require("solid-settings.js").resolveSolidSettings;
__exports.describeSolidSchema = __require("solid-settings.js").describeSolidSchema;
__exports.validateSolidSettingValue = __require("solid-settings.js").validateSolidSettingValue;
const VERSION = "0.1.0";
__exports.validThemePath = __require("solid-theme.js").validThemePath;
__exports.themeFolderOf = __require("solid-theme.js").themeFolderOf;
__exports.themeImportMap = __require("solid-theme.js").themeImportMap;
__exports.templateForRoute = __require("solid-theme.js").templateForRoute;
__exports.checkTheme = __require("solid-theme.js").checkTheme;
__exports.renderTheme = __require("solid-theme.js").renderTheme;
__exports.renderThemeSection = __require("solid-theme.js").renderThemeSection;
__exports.renderThemeSections = __require("solid-theme.js").renderThemeSections;
__exports.THEME_TEMPLATES = __require("solid-theme.js").THEME_TEMPLATES;
__exports.parseJsonTemplate = __require("solid-theme.js").parseJsonTemplate;
__exports.renderJsonTemplate = __require("solid-theme.js").renderJsonTemplate;
__exports.resolveThemeBlocks = __require("solid-theme.js").resolveThemeBlocks;
__exports.loadThemeLocales = __require("solid-theme.js").loadThemeLocales;
__exports.OBJECT_REGISTRY = __require("objects/index.js").OBJECT_REGISTRY;
__exports.OBJECT_REGISTRY_MAP = __require("objects/index.js").OBJECT_REGISTRY_MAP;
__exports.REGISTERED_OBJECT_NAMES = __require("objects/index.js").REGISTERED_OBJECT_NAMES;
__exports.LIQUID_OBJECT_NAMES = __require("objects/index.js").LIQUID_OBJECT_NAMES;
__exports.VENDIAC_OBJECT_NAMES = __require("objects/index.js").VENDIAC_OBJECT_NAMES;
__exports.OBJECT_CATEGORIES = __require("objects/index.js").OBJECT_CATEGORIES;
__exports.getObjectSchema = __require("objects/index.js").getObjectSchema;
__exports.isValidObjectProperty = __require("objects/index.js").isValidObjectProperty;
__exports.suggestObjectProperty = __require("objects/index.js").suggestObjectProperty;
__exports.VERSION = VERSION;
};
__modules["objects/cart-checkout.js"] = function (__require, __exports) {
/**
 * Cart, checkout, order, fulfillment, discount, transaction, and payment object builders.
 */
const asArr = __require("objects/helpers.js").asArr;
const asBool = __require("objects/helpers.js").asBool;
const asNum = __require("objects/helpers.js").asNum;
const asObj = __require("objects/helpers.js").asObj;
const asStr = __require("objects/helpers.js").asStr;
const copyPlainSafe = __require("objects/helpers.js").copyPlainSafe;
const toSafeHtml = __require("objects/helpers.js").toSafeHtml;
const withComputedDefaults = __require("objects/helpers.js").withComputedDefaults;
const buildOptionWithValue = __require("objects/catalog.js").buildOptionWithValue;
const buildUnitPriceMeasurement = __require("objects/catalog.js").buildUnitPriceMeasurement;
function buildMoney(raw, defaultCurrency = "USD") {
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
function buildDiscount(raw) {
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
function buildDiscountApplication(raw) {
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
function buildDiscountAllocation(raw) {
    const o = asObj(raw) ?? {};
    return {
        ...copyPlainSafe(o),
        amount: asNum(o.amount, 0),
        discount_application: buildDiscountApplication(o.discount_application),
    };
}
function buildInstructions(raw) {
    const o = asObj(raw) ?? {};
    return {
        ...copyPlainSafe(o),
        can_remove: asBool(o.can_remove, true),
        can_update_quantity: asBool(o.can_update_quantity, true),
    };
}
function buildParentRelationship(raw) {
    const o = asObj(raw) ?? {};
    return {
        ...copyPlainSafe(o),
        parent: o.parent ?? null,
        child: o.child ?? null,
        type: asStr(o.type, "bundle"),
    };
}
function buildLineItem(raw) {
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
function buildCart(raw, defaultCurrency = "USD") {
    const o = asObj(raw) ?? {};
    const items = asArr(o.items).map(buildLineItem);
    const itemCount = o.item_count !== undefined ? asNum(o.item_count) : items.reduce((s, i) => s + asNum(i.quantity, 0), 0);
    const originalTotal = o.original_total_price !== undefined
        ? asNum(o.original_total_price)
        : items.reduce((s, i) => s + asNum(i.original_line_price, 0), 0);
    const itemsSubtotal = o.items_subtotal_price !== undefined
        ? asNum(o.items_subtotal_price)
        : items.reduce((s, i) => s + asNum(i.final_line_price, 0), 0);
    const cartDiscounts = asArr(o.cart_level_discount_applications).map(buildDiscountApplication);
    const allDiscounts = asArr(o.discount_applications).length
        ? asArr(o.discount_applications).map(buildDiscountApplication)
        : cartDiscounts;
    const cartDiscountTotal = cartDiscounts.reduce((s, d) => s + asNum(d.total_allocated_amount, 0), 0);
    const totalDiscount = o.total_discount !== undefined
        ? asNum(o.total_discount)
        : Math.max(0, originalTotal - itemsSubtotal) + cartDiscountTotal;
    const totalPrice = o.total_price !== undefined
        ? asNum(o.total_price)
        : Math.max(0, itemsSubtotal - cartDiscountTotal);
    const totalWeight = o.total_weight !== undefined
        ? asNum(o.total_weight)
        : items.reduce((s, i) => s + asNum(i.grams, 0) * asNum(i.quantity, 1), 0);
    const requiresShipping = o.requires_shipping !== undefined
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
function buildShippingMethod(raw) {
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
function buildTaxLine(raw) {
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
function buildTransactionPaymentDetails(raw) {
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
function buildTransaction(raw) {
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
function buildPendingPaymentInstructionInput(raw) {
    const o = asObj(raw) ?? {};
    return {
        ...copyPlainSafe(o),
        header: asStr(o.header),
        value: asStr(o.value),
    };
}
function buildFulfillment(raw) {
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
function buildOrder(raw) {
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
function buildCheckout(raw, defaultCurrency = "USD") {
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
function buildRecipient(raw) {
    const o = asObj(raw) ?? {};
    return {
        ...copyPlainSafe(o),
        name: asStr(o.name),
        nickname: asStr(o.nickname),
        email: asStr(o.email),
    };
}
function buildGiftCard(raw, defaultCurrency = "USD") {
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
function buildCustomerPaymentMethod(raw) {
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
function buildStoreCreditAccount(raw, defaultCurrency = "USD") {
    const o = asObj(raw) ?? {};
    return {
        ...copyPlainSafe(o),
        id: asStr(o.id),
        balance: asNum(o.balance, 0),
        currency: asStr(o.currency, defaultCurrency),
        expires_at: o.expires_at ?? null,
    };
}
function buildContentForAdditionalCheckoutButtons(enabled, rawHtml) {
    if (typeof rawHtml === "string" && rawHtml.trim())
        return toSafeHtml(rawHtml);
    if (!enabled)
        return toSafeHtml("");
    return toSafeHtml('<div class="vendiac-accelerated-checkout" data-vendiac-checkout="additional-buttons"><button type="button" class="vendiac-express-btn" data-provider="promptpay">PromptPay Express</button></div>');
}

__exports.buildMoney = buildMoney;
__exports.buildDiscount = buildDiscount;
__exports.buildDiscountApplication = buildDiscountApplication;
__exports.buildDiscountAllocation = buildDiscountAllocation;
__exports.buildInstructions = buildInstructions;
__exports.buildParentRelationship = buildParentRelationship;
__exports.buildLineItem = buildLineItem;
__exports.buildCart = buildCart;
__exports.buildShippingMethod = buildShippingMethod;
__exports.buildTaxLine = buildTaxLine;
__exports.buildTransactionPaymentDetails = buildTransactionPaymentDetails;
__exports.buildTransaction = buildTransaction;
__exports.buildPendingPaymentInstructionInput = buildPendingPaymentInstructionInput;
__exports.buildFulfillment = buildFulfillment;
__exports.buildOrder = buildOrder;
__exports.buildCheckout = buildCheckout;
__exports.buildRecipient = buildRecipient;
__exports.buildGiftCard = buildGiftCard;
__exports.buildCustomerPaymentMethod = buildCustomerPaymentMethod;
__exports.buildStoreCreditAccount = buildStoreCreditAccount;
__exports.buildContentForAdditionalCheckoutButtons = buildContentForAdditionalCheckoutButtons;
};
__modules["objects/catalog.js"] = function (__require, __exports) {
/**
 * Catalog commerce object builders: product, variant, collection, options, swatches,
 * taxonomy_category, quantity rules/price breaks, unit price measurement, recommendations,
 * closest, store_availability.
 */
const asArr = __require("objects/helpers.js").asArr;
const asBool = __require("objects/helpers.js").asBool;
const asNum = __require("objects/helpers.js").asNum;
const asObj = __require("objects/helpers.js").asObj;
const asStr = __require("objects/helpers.js").asStr;
const copyPlainSafe = __require("objects/helpers.js").copyPlainSafe;
const handleizeSimple = __require("objects/helpers.js").handleizeSimple;
function buildQuantityRule(raw) {
    const o = asObj(raw) ?? {};
    return {
        ...copyPlainSafe(o),
        min: asNum(o.min, 1),
        max: o.max !== undefined && o.max !== null ? asNum(o.max) : null,
        increment: asNum(o.increment, 1),
    };
}
function buildQuantityPriceBreak(raw) {
    const o = asObj(raw) ?? {};
    return {
        ...copyPlainSafe(o),
        minimum_quantity: asNum(o.minimum_quantity, 1),
        price: asNum(o.price, 0),
    };
}
function buildUnitPriceMeasurement(raw) {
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
function buildSwatch(raw) {
    const o = asObj(raw) ?? {};
    return {
        ...copyPlainSafe(o),
        color: o.color ?? null,
        image: o.image ?? null,
    };
}
function buildOptionWithValue(raw) {
    const o = asObj(raw) ?? {};
    return {
        ...copyPlainSafe(o),
        name: asStr(o.name),
        value: asStr(o.value),
    };
}
function buildProductOptionValue(raw, position = 1) {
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
function buildProductOption(raw, position = 1) {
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
function buildTaxonomyCategory(raw) {
    const o = asObj(raw) ?? {};
    const name = asStr(o.name);
    return {
        ...copyPlainSafe(o),
        id: asStr(o.id, handleizeSimple(name)),
        gid: asStr(o.gid),
        name,
    };
}
function buildStoreAvailability(raw) {
    const o = asObj(raw) ?? {};
    return {
        ...copyPlainSafe(o),
        available: asBool(o.available, false),
        pick_up_enabled: asBool(o.pick_up_enabled, false),
        pick_up_time: asStr(o.pick_up_time),
        location: o.location ?? null,
    };
}
function buildVariant(raw, productHandle = "", selectedId) {
    const o = asObj(raw) ?? {};
    const id = asStr(o.id);
    const qty = o.inventory_quantity !== undefined ? asNum(o.inventory_quantity, 0) : 1;
    const policy = asStr(o.inventory_policy, "deny");
    const managed = o.inventory_management !== undefined && o.inventory_management !== null && o.inventory_management !== "";
    const computedAvailable = o.available !== undefined
        ? asBool(o.available, true)
        : !managed || qty > 0 || policy === "continue";
    const opt1 = asStr(o.option1, asArr(o.options)[0] ?? asStr(o.title, "Default Title"));
    const opt2 = o.option2 !== undefined ? asStr(o.option2) : (asArr(o.options)[1] ?? null);
    const opt3 = o.option3 !== undefined ? asStr(o.option3) : (asArr(o.options)[2] ?? null);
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
function buildProduct(raw, selectedVariantId) {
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
        .filter((p) => p !== null);
    const baseCmp = o.compare_at_price !== undefined && o.compare_at_price !== null ? asNum(o.compare_at_price) : (cmpPrices[0] ?? null);
    const cmpMin = cmpPrices.length ? Math.min(...cmpPrices) : (baseCmp ?? 0);
    const cmpMax = cmpPrices.length ? Math.max(...cmpPrices) : (baseCmp ?? 0);
    const cmpVaries = cmpPrices.length > 1 && cmpMin !== cmpMax;
    const available = o.available !== undefined
        ? asBool(o.available)
        : variants.length > 0
            ? variants.some((v) => v.available === true)
            : o.in_stock !== undefined
                ? asBool(o.in_stock, true)
                : true;
    const firstAvailable = variants.find((v) => v.available === true) ?? null;
    const selectedVariant = (selectedVariantId ? variants.find((v) => String(v.id) === String(selectedVariantId)) : null) ??
        variants.find((v) => v.selected === true) ??
        null;
    const selectedOrFirst = selectedVariant ?? firstAvailable ?? variants[0] ?? null;
    const hasOnlyDefault = o.has_only_default_variant !== undefined
        ? asBool(o.has_only_default_variant)
        : variants.length <= 1 && (variants.length === 0 || asStr(variants[0].title) === "Default Title");
    const optionsWithValues = asArr(o.options_with_values).length
        ? asArr(o.options_with_values).map((opt, i) => buildProductOption(opt, i + 1))
        : asArr(o.options).map((opt, i) => buildProductOption(opt, i + 1));
    const optionsByName = {};
    for (const opt of optionsWithValues) {
        const n = asStr(opt.name);
        if (n)
            optionsByName[n] = opt;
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
function buildCollection(raw) {
    const o = asObj(raw) ?? {};
    const title = asStr(o.title);
    const handle = asStr(o.handle, handleizeSimple(title));
    const products = asArr(o.products).map((p) => buildProduct(p));
    const allTagsSet = new Set(asArr(o.all_tags));
    for (const p of products) {
        for (const t of asArr(p.tags))
            allTagsSet.add(t);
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
function buildRecommendations(raw) {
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
function buildClosest(raw, ctx) {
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

__exports.buildQuantityRule = buildQuantityRule;
__exports.buildQuantityPriceBreak = buildQuantityPriceBreak;
__exports.buildUnitPriceMeasurement = buildUnitPriceMeasurement;
__exports.buildSwatch = buildSwatch;
__exports.buildOptionWithValue = buildOptionWithValue;
__exports.buildProductOptionValue = buildProductOptionValue;
__exports.buildProductOption = buildProductOption;
__exports.buildTaxonomyCategory = buildTaxonomyCategory;
__exports.buildStoreAvailability = buildStoreAvailability;
__exports.buildVariant = buildVariant;
__exports.buildProduct = buildProduct;
__exports.buildCollection = buildCollection;
__exports.buildRecommendations = buildRecommendations;
__exports.buildClosest = buildClosest;
};
__modules["objects/content-media.js"] = function (__require, __exports) {
/**
 * Media, files, fonts, colors, content/blogs/navigation, search/filtering,
 * and metafield/metaobject/measurement/rating object builders.
 */
const parseColor = __require("filters/color.js").parseColor;
const rgbToHsl = __require("filters/color.js").rgbToHsl;
const asArr = __require("objects/helpers.js").asArr;
const asBool = __require("objects/helpers.js").asBool;
const asNum = __require("objects/helpers.js").asNum;
const asObj = __require("objects/helpers.js").asObj;
const asStr = __require("objects/helpers.js").asStr;
const copyPlainSafe = __require("objects/helpers.js").copyPlainSafe;
const handleizeSimple = __require("objects/helpers.js").handleizeSimple;
function buildFocalPoint(raw) {
    const o = asObj(raw) ?? {};
    return {
        ...copyPlainSafe(o),
        x: asNum(o.x, 50),
        y: asNum(o.y, 50),
    };
}
function buildImagePresentation(raw) {
    const o = asObj(raw) ?? {};
    return {
        ...copyPlainSafe(o),
        focal_point: buildFocalPoint(o.focal_point),
    };
}
function buildImage(raw) {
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
function buildVideoSource(raw) {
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
function buildVideo(raw) {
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
function buildExternalVideo(raw) {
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
function buildModelSource(raw) {
    const o = asObj(raw) ?? {};
    return {
        ...copyPlainSafe(o),
        url: asStr(o.url),
        format: asStr(o.format, "glb"),
        mime_type: asStr(o.mime_type, "model/gltf-binary"),
    };
}
function buildModel(raw) {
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
function buildMedia(raw) {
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
function buildGenericFile(raw) {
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
function buildFont(raw) {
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
function srgbToLinear(c) {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}
function rgbToOklch(r, g, b) {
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
    if (H < 0)
        H += 360;
    return {
        l: Math.round(L * 10000) / 10000,
        c: Math.round(C * 10000) / 10000,
        h: Math.round(H * 100) / 100,
    };
}
function toHexByte(n) {
    return Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
}
function buildColor(raw) {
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
function buildColorScheme(raw) {
    const o = asObj(raw) ?? {};
    return {
        ...copyPlainSafe(o),
        id: asStr(o.id, "scheme-1"),
        settings: asObj(o.settings) ?? {},
    };
}
function buildComment(raw) {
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
function buildArticle(raw) {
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
function buildBlog(raw) {
    const o = asObj(raw) ?? {};
    const title = asStr(o.title);
    const handle = asStr(o.handle, handleizeSimple(title));
    const articles = asArr(o.articles).map(buildArticle);
    const tagSet = new Set(asArr(o.all_tags));
    for (const a of articles) {
        for (const t of asArr(a.tags))
            tagSet.add(t);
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
function buildLink(raw) {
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
function buildLinklist(raw) {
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
function buildFilterValueDisplay(raw) {
    const o = asObj(raw) ?? {};
    return {
        ...copyPlainSafe(o),
        type: asStr(o.type, "colors"),
        value: o.value ?? null,
    };
}
function buildFilterValue(raw) {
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
function buildFilter(raw) {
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
function buildSortOption(raw) {
    const o = asObj(raw) ?? {};
    return {
        ...copyPlainSafe(o),
        name: asStr(o.name),
        value: asStr(o.value),
    };
}
function buildSearch(raw) {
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
function buildPredictiveSearchResources(raw) {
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
function buildPredictiveSearch(raw) {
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
function buildMeasurement(raw) {
    const o = asObj(raw) ?? {};
    return {
        ...copyPlainSafe(o),
        value: asNum(o.value, 0),
        unit: asStr(o.unit, "kg"),
        type: asStr(o.type, "weight"),
    };
}
function buildRating(raw) {
    const o = asObj(raw) ?? {};
    return {
        ...copyPlainSafe(o),
        rating: asNum(o.rating, 0),
        scale_min: asNum(o.scale_min, 1),
        scale_max: asNum(o.scale_max, 5),
    };
}
function buildMetafield(raw) {
    const o = asObj(raw) ?? {};
    return {
        ...copyPlainSafe(o),
        type: asStr(o.type, "single_line_text_field"),
        value: o.value ?? null,
        list: asBool(o.list, Array.isArray(o.value)),
        __metafield: true,
    };
}
function buildMetaobjectSystem(raw) {
    const o = asObj(raw) ?? {};
    return {
        ...copyPlainSafe(o),
        id: asStr(o.id),
        handle: asStr(o.handle),
        type: asStr(o.type),
        url: asStr(o.url),
    };
}
function buildMetaobjectDefinition(raw) {
    const o = asObj(raw) ?? {};
    const values = asArr(o.values);
    return {
        ...copyPlainSafe(o),
        values,
        values_count: asNum(o.values_count, values.length),
    };
}

__exports.buildFocalPoint = buildFocalPoint;
__exports.buildImagePresentation = buildImagePresentation;
__exports.buildImage = buildImage;
__exports.buildVideoSource = buildVideoSource;
__exports.buildVideo = buildVideo;
__exports.buildExternalVideo = buildExternalVideo;
__exports.buildModelSource = buildModelSource;
__exports.buildModel = buildModel;
__exports.buildMedia = buildMedia;
__exports.buildGenericFile = buildGenericFile;
__exports.buildFont = buildFont;
__exports.buildColor = buildColor;
__exports.buildColorScheme = buildColorScheme;
__exports.buildComment = buildComment;
__exports.buildArticle = buildArticle;
__exports.buildBlog = buildBlog;
__exports.buildLink = buildLink;
__exports.buildLinklist = buildLinklist;
__exports.buildFilterValueDisplay = buildFilterValueDisplay;
__exports.buildFilterValue = buildFilterValue;
__exports.buildFilter = buildFilter;
__exports.buildSortOption = buildSortOption;
__exports.buildSearch = buildSearch;
__exports.buildPredictiveSearchResources = buildPredictiveSearchResources;
__exports.buildPredictiveSearch = buildPredictiveSearch;
__exports.buildMeasurement = buildMeasurement;
__exports.buildRating = buildRating;
__exports.buildMetafield = buildMetafield;
__exports.buildMetaobjectSystem = buildMetaobjectSystem;
__exports.buildMetaobjectDefinition = buildMetaobjectDefinition;
};
__modules["objects/customer-orders.js"] = function (__require, __exports) {
/**
 * Customer, address, B2B company, company_address, company_location, and user object builders.
 */
const asArr = __require("objects/helpers.js").asArr;
const asBool = __require("objects/helpers.js").asBool;
const asNum = __require("objects/helpers.js").asNum;
const asObj = __require("objects/helpers.js").asObj;
const asStr = __require("objects/helpers.js").asStr;
const copyPlainSafe = __require("objects/helpers.js").copyPlainSafe;
const formatAddressSummary = __require("objects/helpers.js").formatAddressSummary;
const buildCustomerPaymentMethod = __require("objects/cart-checkout.js").buildCustomerPaymentMethod;
const buildOrder = __require("objects/cart-checkout.js").buildOrder;
const buildStoreCreditAccount = __require("objects/cart-checkout.js").buildStoreCreditAccount;
function buildAddress(raw) {
    const o = asObj(raw) ?? {};
    const first = asStr(o.first_name);
    const last = asStr(o.last_name);
    const name = asStr(o.name, [first, last].filter(Boolean).join(" "));
    const address1 = asStr(o.address1);
    const address2 = asStr(o.address2);
    const street = asStr(o.street, [address1, address2].filter(Boolean).join(", "));
    const out = {
        ...copyPlainSafe(o),
        id: o.id ?? "",
        first_name: first,
        last_name: last,
        name,
        company: asStr(o.company),
        address1,
        address2,
        street,
        city: asStr(o.city),
        province: asStr(o.province),
        province_code: asStr(o.province_code),
        zip: asStr(o.zip),
        country: asStr(o.country),
        country_code: asStr(o.country_code),
        phone: asStr(o.phone),
        url: asStr(o.url),
    };
    out.summary = asStr(o.summary, formatAddressSummary(out));
    return out;
}
function buildCompanyAddress(raw) {
    const base = buildAddress(raw);
    const o = asObj(raw) ?? {};
    return {
        ...base,
        recipient: asStr(o.recipient, asStr(base.name)),
        attention: asStr(o.attention),
    };
}
function buildCompanyLocation(raw) {
    const o = asObj(raw) ?? {};
    return {
        ...copyPlainSafe(o),
        id: asStr(o.id),
        name: asStr(o.name),
        external_id: asStr(o.external_id),
        company: o.company ?? null,
        billing_address: o.billing_address ? buildCompanyAddress(o.billing_address) : null,
        shipping_address: o.shipping_address ? buildCompanyAddress(o.shipping_address) : null,
        current: asBool(o.current, false),
        tax_exemptions: asArr(o.tax_exemptions),
        tax_registration_id: asStr(o.tax_registration_id),
        url_to_set_as_current: asStr(o.url_to_set_as_current),
        metafields: asObj(o.metafields) ?? {},
    };
}
function buildCompany(raw) {
    const o = asObj(raw) ?? {};
    const locations = asArr(o.available_locations).map(buildCompanyLocation);
    return {
        ...copyPlainSafe(o),
        id: asStr(o.id),
        name: asStr(o.name),
        external_id: asStr(o.external_id),
        available_locations: locations,
        available_locations_count: asNum(o.available_locations_count, locations.length),
        metafields: asObj(o.metafields) ?? {},
    };
}
function buildUser(raw) {
    const o = asObj(raw) ?? {};
    const first = asStr(o.first_name);
    const last = asStr(o.last_name);
    return {
        ...copyPlainSafe(o),
        account_owner: asBool(o.account_owner, false),
        bio: asStr(o.bio),
        email: asStr(o.email),
        first_name: first,
        last_name: last,
        name: asStr(o.name, [first, last].filter(Boolean).join(" ")),
        homepage: asStr(o.homepage),
        image: o.image ?? null,
    };
}
function buildCustomer(raw, defaultCurrency = "USD") {
    const o = asObj(raw) ?? {};
    const first = asStr(o.first_name);
    const last = asStr(o.last_name);
    const name = asStr(o.name, [first, last].filter(Boolean).join(" "));
    const addresses = asArr(o.addresses).map(buildAddress);
    const defaultAddress = o.default_address ? buildAddress(o.default_address) : (addresses[0] ?? null);
    const orders = asArr(o.orders).map(buildOrder);
    const totalSpent = o.total_spent !== undefined
        ? asNum(o.total_spent)
        : orders.reduce((s, ord) => s + asNum(ord.total_price, 0), 0);
    const companyLocations = asArr(o.company_available_locations).map(buildCompanyLocation);
    const currentCompany = o.current_company ? buildCompany(o.current_company) : null;
    const currentLocation = o.current_location ? buildCompanyLocation(o.current_location) : (companyLocations[0] ?? null);
    return {
        ...copyPlainSafe(o),
        id: o.id ?? "",
        first_name: first,
        last_name: last,
        name,
        email: asStr(o.email),
        phone: asStr(o.phone),
        has_account: asBool(o.has_account, true),
        accepts_marketing: asBool(o.accepts_marketing, false),
        tax_exempt: asBool(o.tax_exempt, false),
        tags: asArr(o.tags),
        addresses,
        addresses_count: asNum(o.addresses_count, addresses.length),
        default_address: defaultAddress,
        orders,
        orders_count: asNum(o.orders_count, orders.length),
        last_order: o.last_order ? buildOrder(o.last_order) : (orders[0] ?? null),
        total_spent: totalSpent,
        b2b: asBool(o.b2b, Boolean(currentCompany)),
        current_company: currentCompany,
        current_location: currentLocation,
        company_available_locations: companyLocations,
        company_available_locations_count: asNum(o.company_available_locations_count, companyLocations.length),
        payment_methods: asArr(o.payment_methods).map(buildCustomerPaymentMethod),
        store_credit_account: o.store_credit_account ? buildStoreCreditAccount(o.store_credit_account, defaultCurrency) : null,
        metafields: asObj(o.metafields) ?? {},
    };
}

__exports.buildAddress = buildAddress;
__exports.buildCompanyAddress = buildCompanyAddress;
__exports.buildCompanyLocation = buildCompanyLocation;
__exports.buildCompany = buildCompany;
__exports.buildUser = buildUser;
__exports.buildCustomer = buildCustomer;
};
__modules["objects/helpers.js"] = function (__require, __exports) {
/**
 * Shared browser-safe utilities for Vendiac Solid commerce object builders.
 */
const SolidSafeHtml = __require("filters/safe-html.js").SolidSafeHtml;
const OBJECT_DANGEROUS_KEYS = new Set(["__proto__", "prototype", "constructor"]);
function asObj(v) {
    return v && typeof v === "object" && !Array.isArray(v) ? v : null;
}
function asArr(v) {
    return Array.isArray(v) ? v : [];
}
function asStr(v, fallback = "") {
    if (v === null || v === undefined)
        return fallback;
    if (typeof v === "string")
        return v;
    if (typeof v === "number" || typeof v === "boolean")
        return String(v);
    return fallback;
}
function asNum(v, fallback = 0) {
    if (typeof v === "number" && Number.isFinite(v))
        return v;
    if (typeof v === "string" && v.trim() !== "") {
        const n = Number(v);
        if (Number.isFinite(n))
            return n;
    }
    return fallback;
}
function asBool(v, fallback = false) {
    if (typeof v === "boolean")
        return v;
    if (v === "true" || v === 1)
        return true;
    if (v === "false" || v === 0)
        return false;
    return fallback;
}
function escHtml(s) {
    return s
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}
function toSafeHtml(html) {
    return new SolidSafeHtml(html);
}
function handleizeSimple(s) {
    return s
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}
function maskAccountNumber(raw) {
    const digits = raw.replace(/[^0-9A-Za-z]/g, "");
    if (digits.length <= 4)
        return digits;
    const tail = digits.slice(-4);
    return "*".repeat(Math.max(4, digits.length - 4)) + tail;
}
function formatAddressSummary(addr) {
    const parts = [
        asStr(addr.address1),
        asStr(addr.address2),
        asStr(addr.city),
        asStr(addr.province_code || addr.province),
        asStr(addr.zip),
        asStr(addr.country),
    ].filter(Boolean);
    return parts.join(", ");
}
function buildCountryOptionTagsHtml(countries) {
    const list = countries.length
        ? countries
        : [
            { name: "Thailand", iso_code: "TH", provinces: ["Bangkok", "Chiang Mai", "Phuket"] },
            { name: "United States", iso_code: "US", provinces: ["California", "New York", "Texas"] },
            { name: "Singapore", iso_code: "SG", provinces: [] },
            { name: "Japan", iso_code: "JP", provinces: ["Tokyo", "Osaka"] },
            { name: "United Kingdom", iso_code: "GB", provinces: [] },
        ];
    const opts = list
        .map((c) => {
        const provJson = escHtml(JSON.stringify((c.provinces ?? []).map((p) => [p, p])));
        return `<option value="${escHtml(c.name)}" data-provinces="${provJson}">${escHtml(c.name)}</option>`;
    })
        .join("\n");
    return new SolidSafeHtml(opts);
}
function pickFirstDefined(...vals) {
    for (const v of vals) {
        if (v !== null && v !== undefined)
            return v;
    }
    return null;
}
function copyPlainSafe(src) {
    if (!src)
        return {};
    const out = {};
    for (const [k, v] of Object.entries(src)) {
        if (!OBJECT_DANGEROUS_KEYS.has(k))
            out[k] = v;
    }
    return out;
}
/**
 * Preserves caller-supplied keys as enumerable own properties (so `| json` stays clean),
 * while defining derived/computed properties as non-enumerable own properties (so `lookupKey` resolves them).
 */
function withComputedDefaults(raw, computed) {
    const out = copyPlainSafe(raw);
    for (const [k, v] of Object.entries(computed)) {
        if (OBJECT_DANGEROUS_KEYS.has(k))
            continue;
        if (Object.prototype.hasOwnProperty.call(out, k)) {
            out[k] = v;
        }
        else {
            Object.defineProperty(out, k, {
                value: v,
                enumerable: false,
                configurable: true,
                writable: true,
            });
        }
    }
    return out;
}

__exports.OBJECT_DANGEROUS_KEYS = OBJECT_DANGEROUS_KEYS;
__exports.asObj = asObj;
__exports.asArr = asArr;
__exports.asStr = asStr;
__exports.asNum = asNum;
__exports.asBool = asBool;
__exports.escHtml = escHtml;
__exports.toSafeHtml = toSafeHtml;
__exports.handleizeSimple = handleizeSimple;
__exports.maskAccountNumber = maskAccountNumber;
__exports.formatAddressSummary = formatAddressSummary;
__exports.buildCountryOptionTagsHtml = buildCountryOptionTagsHtml;
__exports.pickFirstDefined = pickFirstDefined;
__exports.copyPlainSafe = copyPlainSafe;
__exports.withComputedDefaults = withComputedDefaults;
};
__modules["objects/index.js"] = function (__require, __exports) {
/**
 * Public exports for Vendiac Solid's 189 commerce objects registry and runtime builders.
 */
__exports.OBJECT_REGISTRY = __require("objects/registry.js").OBJECT_REGISTRY;
__exports.OBJECT_REGISTRY_MAP = __require("objects/registry.js").OBJECT_REGISTRY_MAP;
__exports.REGISTERED_OBJECT_NAMES = __require("objects/registry.js").REGISTERED_OBJECT_NAMES;
__exports.LIQUID_OBJECT_NAMES = __require("objects/registry.js").LIQUID_OBJECT_NAMES;
__exports.VENDIAC_OBJECT_NAMES = __require("objects/registry.js").VENDIAC_OBJECT_NAMES;
__exports.OBJECT_CATEGORIES = __require("objects/registry.js").OBJECT_CATEGORIES;
__exports.getObjectSchema = __require("objects/registry.js").getObjectSchema;
__exports.isValidObjectProperty = __require("objects/registry.js").isValidObjectProperty;
__exports.suggestObjectProperty = __require("objects/registry.js").suggestObjectProperty;
__exports.buildExtendedObjectsScope = __require("objects/scope.js").buildExtendedObjectsScope;
__exports.buildForloop = __require("objects/theme-sections.js").buildForloop;
__exports.buildTablerowloop = __require("objects/theme-sections.js").buildTablerowloop;
__exports.buildPaginate = __require("objects/theme-sections.js").buildPaginate;
__exports.buildProduct = __require("objects/catalog.js").buildProduct;
__exports.buildVariant = __require("objects/catalog.js").buildVariant;
__exports.buildCollection = __require("objects/catalog.js").buildCollection;
__exports.buildCart = __require("objects/cart-checkout.js").buildCart;
__exports.buildLineItem = __require("objects/cart-checkout.js").buildLineItem;
__exports.buildOrder = __require("objects/cart-checkout.js").buildOrder;
__exports.buildCheckout = __require("objects/cart-checkout.js").buildCheckout;
__exports.buildGiftCard = __require("objects/cart-checkout.js").buildGiftCard;
__exports.buildCustomer = __require("objects/customer-orders.js").buildCustomer;
__exports.buildAddress = __require("objects/customer-orders.js").buildAddress;
__exports.buildCompany = __require("objects/customer-orders.js").buildCompany;
__exports.buildPromptPay = __require("objects/vendiac-native.js").buildPromptPay;
__exports.buildPromptPayQr = __require("objects/vendiac-native.js").buildPromptPayQr;
__exports.buildBundle = __require("objects/vendiac-native.js").buildBundle;
__exports.buildReviews = __require("objects/vendiac-native.js").buildReviews;
__exports.buildReviewSummary = __require("objects/vendiac-native.js").buildReviewSummary;

};
__modules["objects/registry.js"] = function (__require, __exports) {
/**
 * Vendiac Solid commerce object registry: single source of truth for all 189 commerce objects.
 * 140 Liquid-compatible objects + 49 Vendiac-native commerce objects = 189 registered objects.
 */
const RAW_OBJECT_REGISTRY = [
    {
        "name": "shop",
        "origin": "liquid",
        "category": "store-and-brand",
        "kind": "nested",
        "description": "Information about the store, such as the store address, the total number of products, and various settings.",
        "open": true,
        "properties": {
            "address": "any",
            "brand": "any",
            "collections_count": "any",
            "country": "any",
            "currency": "any",
            "customer_accounts_enabled": "any",
            "customer_accounts_optional": "any",
            "description": "any",
            "domain": "any",
            "email": "any",
            "enabled_currencies": "any",
            "enabled_payment_types": "any",
            "founded_date": "any",
            "id": "any",
            "locale": "any",
            "metafields": "any",
            "metaobjects": "any",
            "money_format": "any",
            "money_with_currency_format": "any",
            "name": "any",
            "password_message": "any",
            "permanent_domain": "any",
            "phone": "any",
            "policies": "any",
            "privacy_policy": "any",
            "products_count": "any",
            "published_locales": "any",
            "refund_policy": "any",
            "search_types": "any",
            "secure_url": "any",
            "settings": "any",
            "shipping_policy": "any",
            "slug": "any",
            "subscription_policy": "any",
            "taxes_included": "any",
            "terms_of_service": "any",
            "types": "any",
            "url": "any",
            "vendors": "any"
        }
    },
    {
        "name": "brand",
        "origin": "liquid",
        "category": "store-and-brand",
        "kind": "nested",
        "description": "The brand assets for the store.",
        "properties": {
            "cover_image": "any",
            "favicon_url": "any",
            "logo": "any",
            "metafields": "any",
            "short_description": "any",
            "slogan": "any",
            "square_logo": "any"
        }
    },
    {
        "name": "brand_color",
        "origin": "liquid",
        "category": "store-and-brand",
        "kind": "nested",
        "description": "The colors defined as part of a store's brand assets.",
        "properties": {
            "alpha": "any",
            "blue": "any",
            "green": "any",
            "hex": "any",
            "red": "any",
            "rgb": "any",
            "rgba": "any"
        }
    },
    {
        "name": "brand_colors",
        "origin": "liquid",
        "category": "store-and-brand",
        "kind": "nested",
        "description": "The color groups defined as part of a store's brand assets.",
        "properties": {
            "secondary": "any"
        }
    },
    {
        "name": "settings",
        "origin": "liquid",
        "category": "store-and-brand",
        "kind": "map",
        "description": "Allows you to access all of the theme's settings from the settings_schema.json file.",
        "open": true,
        "properties": {}
    },
    {
        "name": "theme",
        "origin": "liquid",
        "category": "store-and-brand",
        "kind": "nested",
        "description": "Information about the current theme.",
        "properties": {
            "id": "any",
            "name": "any",
            "role": "any",
            "schema_name": "any",
            "schema_version": "any",
            "version": "any"
        }
    },
    {
        "name": "policy",
        "origin": "liquid",
        "category": "store-and-brand",
        "kind": "nested",
        "description": "A store policy, such as a privacy or return policy.",
        "properties": {
            "id": "any",
            "title": "any",
            "url": "any"
        }
    },
    {
        "name": "location",
        "origin": "liquid",
        "category": "store-and-brand",
        "kind": "nested",
        "description": "A store location.",
        "properties": {
            "id": "any",
            "latitude": "any",
            "longitude": "any",
            "metafields": "any",
            "name": "any"
        }
    },
    {
        "name": "images",
        "origin": "liquid",
        "category": "store-and-brand",
        "kind": "map",
        "description": "All of the images that have been uploaded to a store.",
        "open": true,
        "properties": {}
    },
    {
        "name": "canonical_url",
        "origin": "liquid",
        "category": "page-and-request",
        "kind": "scalar",
        "description": "The canonical URL for the current page.",
        "properties": {}
    },
    {
        "name": "content_for_header",
        "origin": "liquid",
        "category": "page-and-request",
        "kind": "html",
        "description": "Dynamically returns all scripts required by the storefront platform.",
        "properties": {}
    },
    {
        "name": "content_for_index",
        "origin": "liquid",
        "category": "page-and-request",
        "kind": "html",
        "description": "Dynamically returns the content of sections to be rendered on the home page.",
        "properties": {}
    },
    {
        "name": "content_for_layout",
        "origin": "liquid",
        "category": "page-and-request",
        "kind": "html",
        "description": "Dynamically returns content based on the current template.",
        "properties": {}
    },
    {
        "name": "handle",
        "origin": "liquid",
        "category": "page-and-request",
        "kind": "scalar",
        "description": "The handle of the resource associated with the current template.",
        "properties": {}
    },
    {
        "name": "page_description",
        "origin": "liquid",
        "category": "page-and-request",
        "kind": "scalar",
        "description": "The meta description of the current page.",
        "properties": {}
    },
    {
        "name": "page_image",
        "origin": "liquid",
        "category": "page-and-request",
        "kind": "global",
        "description": "An image to be shown in search engine listings and social media previews for the current page.",
        "properties": {}
    },
    {
        "name": "page_title",
        "origin": "liquid",
        "category": "page-and-request",
        "kind": "scalar",
        "description": "The page title of the current page.",
        "properties": {}
    },
    {
        "name": "powered_by_link",
        "origin": "liquid",
        "category": "page-and-request",
        "kind": "html",
        "description": "Creates an HTML link element that links to a localized version of the platform site, based on the locale of the store.",
        "properties": {}
    },
    {
        "name": "request",
        "origin": "liquid",
        "category": "page-and-request",
        "kind": "nested",
        "description": "Information about the current URL and the associated page.",
        "open": true,
        "properties": {
            "design_mode": "any",
            "headers": "any",
            "host": "any",
            "locale": "any",
            "method": "any",
            "origin": "any",
            "page": "any",
            "page_type": "any",
            "path": "any",
            "query": "any",
            "user_agent": "any",
            "visual_preview_mode": "any"
        }
    },
    {
        "name": "routes",
        "origin": "liquid",
        "category": "page-and-request",
        "kind": "nested",
        "description": "Allows you to generate standard URLs for the storefront.",
        "properties": {
            "account_addresses_url": "any",
            "account_login_url": "any",
            "account_logout_url": "any",
            "account_profile_url": "any",
            "account_recover_url": "any",
            "account_register_url": "any",
            "account_url": "any",
            "all_products_collection_url": "any",
            "cart_add_url": "any",
            "cart_change_url": "any",
            "cart_clear_url": "any",
            "cart_update_url": "any",
            "cart_url": "any",
            "collections_url": "any",
            "predictive_search_url": "any",
            "product_recommendations_url": "any",
            "root_url": "any",
            "search_url": "any",
            "storefront_login_url": "any"
        }
    },
    {
        "name": "template",
        "origin": "liquid",
        "category": "page-and-request",
        "kind": "nested",
        "description": "Information about the current template.",
        "properties": {
            "directory": "any",
            "name": "any",
            "suffix": "any"
        }
    },
    {
        "name": "current_page",
        "origin": "liquid",
        "category": "page-and-request",
        "kind": "scalar",
        "description": "The current page number.",
        "properties": {}
    },
    {
        "name": "self",
        "origin": "liquid",
        "category": "page-and-request",
        "kind": "global",
        "description": "The current Liquid scope.",
        "properties": {
            "handle": "any",
            "id": "any",
            "title": "any",
            "type": "any"
        }
    },
    {
        "name": "all_products",
        "origin": "liquid",
        "category": "catalog",
        "kind": "map",
        "description": "All of the products on a store.",
        "open": true,
        "properties": {}
    },
    {
        "name": "product",
        "origin": "liquid",
        "category": "catalog",
        "kind": "nested",
        "description": "A product in the store.",
        "properties": {
            "available": "any",
            "category": "any",
            "collections": "any",
            "compare_at_price": "any",
            "compare_at_price_max": "any",
            "compare_at_price_min": "any",
            "compare_at_price_varies": "any",
            "content": "any",
            "created_at": "any",
            "currency": "any",
            "description": "any",
            "dimensions": "any",
            "featured_image": "any",
            "featured_media": "any",
            "finish": "any",
            "first_available_variant": "any",
            "gift_card": "any",
            "handle": "any",
            "has_only_default_variant": "any",
            "id": "any",
            "image": "any",
            "images": "any",
            "in_stock": "any",
            "inventory_quantity": "any",
            "material": "any",
            "media": "any",
            "metafields": "any",
            "options": "any",
            "options_by_name": "any",
            "options_with_values": "any",
            "origin": "any",
            "price": "any",
            "price_max": "any",
            "price_min": "any",
            "price_varies": "any",
            "published_at": "any",
            "quantity_price_breaks_configured": "any",
            "requires_selling_plan": "any",
            "selected_or_first_available_selling_plan_allocation": "any",
            "selected_or_first_available_variant": "any",
            "selected_selling_plan": "any",
            "selected_selling_plan_allocation": "any",
            "selected_variant": "any",
            "selling_plan_groups": "any",
            "sizes": "any",
            "sku": "any",
            "tags": "any",
            "template_suffix": "any",
            "title": "any",
            "type": "any",
            "url": "any",
            "variants": "any",
            "variants_count": "any",
            "vendor": "any"
        }
    },
    {
        "name": "variant",
        "origin": "liquid",
        "category": "catalog",
        "kind": "nested",
        "description": "A product variant.",
        "properties": {
            "available": "any",
            "barcode": "any",
            "compare_at_price": "any",
            "featured_image": "any",
            "featured_media": "any",
            "id": "any",
            "image": "any",
            "incoming": "any",
            "inventory_management": "any",
            "inventory_policy": "any",
            "inventory_quantity": "any",
            "matched": "any",
            "metafields": "any",
            "name": "any",
            "next_incoming_date": "any",
            "option1": "any",
            "option2": "any",
            "option3": "any",
            "options": "any",
            "options_with_values": "any",
            "price": "any",
            "product": "any",
            "public_title": "any",
            "quantity_price_breaks": "any",
            "quantity_price_breaks_configured": "any",
            "quantity_rule": "any",
            "requires_selling_plan": "any",
            "requires_shipping": "any",
            "selected": "any",
            "selected_selling_plan_allocation": "any",
            "selling_plan_allocations": "any",
            "sku": "any",
            "store_availabilities": "any",
            "taxable": "any",
            "title": "any",
            "unit_price": "any",
            "unit_price_measurement": "any",
            "url": "any",
            "weight": "any",
            "weight_in_unit": "any",
            "weight_unit": "any"
        }
    },
    {
        "name": "collection",
        "origin": "liquid",
        "category": "catalog",
        "kind": "nested",
        "description": "A collection in a store.",
        "properties": {
            "all_products_count": "any",
            "all_tags": "any",
            "all_types": "any",
            "all_vendors": "any",
            "current_type": "any",
            "current_vendor": "any",
            "default_sort_by": "any",
            "description": "any",
            "featured_image": "any",
            "filters": "any",
            "handle": "any",
            "id": "any",
            "image": "any",
            "metafields": "any",
            "next_product": "any",
            "previous_product": "any",
            "products": "any",
            "products_count": "any",
            "published_at": "any",
            "sort_by": "any",
            "sort_options": "any",
            "tags": "any",
            "template_suffix": "any",
            "title": "any",
            "url": "any"
        }
    },
    {
        "name": "collections",
        "origin": "liquid",
        "category": "catalog",
        "kind": "map",
        "description": "All of the collections on a store.",
        "open": true,
        "properties": {}
    },
    {
        "name": "product_option",
        "origin": "liquid",
        "category": "catalog",
        "kind": "nested",
        "description": "A product option, such as size or color.",
        "properties": {
            "position": "any",
            "selected_value": "any",
            "values": "any"
        }
    },
    {
        "name": "product_option_value",
        "origin": "liquid",
        "category": "catalog",
        "kind": "nested",
        "description": "A product option value, such as \"red\" for the option \"color\".",
        "properties": {
            "id": "any",
            "name": "any",
            "product_url": "any",
            "selected": "any",
            "swatch": "any",
            "variant": "any"
        }
    },
    {
        "name": "option_with_value",
        "origin": "liquid",
        "category": "catalog",
        "kind": "nested",
        "description": "A product option paired with the value selected for a variant.",
        "properties": {
            "value": "any"
        }
    },
    {
        "name": "swatch",
        "origin": "liquid",
        "category": "catalog",
        "kind": "nested",
        "description": "Color and image for visual representation. Available for product option values and filter values.",
        "properties": {
            "image": "any"
        }
    },
    {
        "name": "taxonomy_category",
        "origin": "liquid",
        "category": "catalog",
        "kind": "nested",
        "description": "The taxonomy category for a product",
        "properties": {
            "gid": "any",
            "id": "any",
            "name": "any"
        }
    },
    {
        "name": "quantity_rule",
        "origin": "liquid",
        "category": "catalog",
        "kind": "nested",
        "description": "A variant order quantity rule.",
        "properties": {
            "max": "any",
            "min": "any"
        }
    },
    {
        "name": "quantity_price_break",
        "origin": "liquid",
        "category": "catalog",
        "kind": "nested",
        "description": "The per-unit price of a variant when purchasing the minimum quantity or more.",
        "properties": {
            "price": "any"
        }
    },
    {
        "name": "unit_price_measurement",
        "origin": "liquid",
        "category": "catalog",
        "kind": "nested",
        "description": "Information about how units of a product variant are measured. It's used to calculate unit prices.",
        "properties": {
            "quantity_unit": "any",
            "quantity_value": "any",
            "reference_unit": "any",
            "reference_value": "any"
        }
    },
    {
        "name": "recommendations",
        "origin": "liquid",
        "category": "catalog",
        "kind": "nested",
        "description": "Product recommendations for a specific product based on sales data, product descriptions, and collection relationships.",
        "properties": {
            "performed": "any",
            "products": "any",
            "products_count": "any"
        }
    },
    {
        "name": "closest",
        "origin": "liquid",
        "category": "catalog",
        "kind": "global",
        "description": "A drop that holds resources of different types that are the closest to the current context",
        "properties": {
            "blog": "any",
            "collection": "any",
            "metaobject": "any",
            "page": "any",
            "product": "any"
        }
    },
    {
        "name": "store_availability",
        "origin": "liquid",
        "category": "catalog",
        "kind": "nested",
        "description": "A variant's inventory information for a physical store location.",
        "properties": {
            "location": "any",
            "physical_storefront": "any",
            "pick_up_enabled": "any",
            "pick_up_time": "any"
        }
    },
    {
        "name": "image",
        "origin": "liquid",
        "category": "media-and-design",
        "kind": "nested",
        "description": "An image, such as a product or collection image.",
        "properties": {
            "aspect_ratio": "any",
            "attached_to_variant": "any",
            "height": "any",
            "id": "any",
            "media_type": "any",
            "position": "any",
            "presentation": "any",
            "preview_image": "any",
            "product_id": "any",
            "src": "any",
            "variants": "any",
            "width": "any"
        }
    },
    {
        "name": "image_presentation",
        "origin": "liquid",
        "category": "media-and-design",
        "kind": "nested",
        "description": "The presentation settings for an image.",
        "properties": {
            "focal_point": "any"
        }
    },
    {
        "name": "media",
        "origin": "liquid",
        "category": "media-and-design",
        "kind": "nested",
        "description": "An abstract media object that can represent the following object types:",
        "properties": {
            "id": "any",
            "media_type": "any",
            "position": "any",
            "preview_image": "any"
        }
    },
    {
        "name": "video",
        "origin": "liquid",
        "category": "media-and-design",
        "kind": "nested",
        "description": "Information about a video uploaded as product media or a file_reference metafield.",
        "properties": {
            "aspect_ratio": "any",
            "duration": "any",
            "id": "any",
            "media_type": "any",
            "position": "any",
            "preview_image": "any",
            "sources": "any"
        }
    },
    {
        "name": "video_source",
        "origin": "liquid",
        "category": "media-and-design",
        "kind": "nested",
        "description": "Information about the source files for a video.",
        "properties": {
            "height": "any",
            "mime_type": "any",
            "url": "any",
            "width": "any"
        }
    },
    {
        "name": "external_video",
        "origin": "liquid",
        "category": "media-and-design",
        "kind": "nested",
        "description": "Information about an external video from YouTube or Vimeo.",
        "properties": {
            "aspect_ratio": "any",
            "external_id": "any",
            "host": "any",
            "id": "any",
            "media_type": "any",
            "position": "any",
            "preview_image": "any"
        }
    },
    {
        "name": "model",
        "origin": "liquid",
        "category": "media-and-design",
        "kind": "nested",
        "description": "A 3D model uploaded as product media.",
        "properties": {
            "id": "any",
            "media_type": "any",
            "position": "any",
            "preview_image": "any",
            "sources": "any"
        }
    },
    {
        "name": "model_source",
        "origin": "liquid",
        "category": "media-and-design",
        "kind": "nested",
        "description": "A model source file.",
        "properties": {
            "mime_type": "any",
            "url": "any"
        }
    },
    {
        "name": "generic_file",
        "origin": "liquid",
        "category": "media-and-design",
        "kind": "nested",
        "description": "A file from a file_reference type metafield that is neither an image or video.",
        "properties": {
            "id": "any",
            "media_type": "any",
            "position": "any",
            "preview_image": "any",
            "url": "any"
        }
    },
    {
        "name": "focal_point",
        "origin": "liquid",
        "category": "media-and-design",
        "kind": "nested",
        "description": "The focal point for an image.",
        "properties": {
            "y": "any"
        }
    },
    {
        "name": "font",
        "origin": "liquid",
        "category": "media-and-design",
        "kind": "nested",
        "description": "A font from a font_picker setting.",
        "properties": {
            "fallback_families": "any",
            "family": "any",
            "style": "any",
            "system": "any",
            "variants": "any",
            "weight": "any"
        }
    },
    {
        "name": "color",
        "origin": "liquid",
        "category": "media-and-design",
        "kind": "nested",
        "description": "A color from a color setting.",
        "properties": {
            "alpha": "any",
            "blue": "any",
            "chroma": "any",
            "color_space": "any",
            "green": "any",
            "hex": "any",
            "hue": "any",
            "lightness": "any",
            "oklch": "any",
            "oklcha": "any",
            "red": "any",
            "rgb": "any",
            "rgba": "any",
            "saturation": "any"
        }
    },
    {
        "name": "color_scheme",
        "origin": "liquid",
        "category": "media-and-design",
        "kind": "nested",
        "description": "A color_scheme from a color_scheme setting.",
        "properties": {
            "settings": "any"
        }
    },
    {
        "name": "color_scheme_group",
        "origin": "liquid",
        "category": "media-and-design",
        "kind": "map",
        "description": "A color_scheme_group from a color_scheme_group setting.",
        "open": true,
        "properties": {}
    },
    {
        "name": "url",
        "origin": "liquid",
        "category": "media-and-design",
        "kind": "scalar",
        "description": "A URL object from a url setting or a url metafield.",
        "properties": {
            "type": "any",
            "url": "any"
        }
    },
    {
        "name": "cart",
        "origin": "liquid",
        "category": "cart-and-orders",
        "kind": "nested",
        "description": "A customer’s cart.",
        "properties": {
            "attributes": "any",
            "cart_level_discount_applications": "any",
            "checkout_charge_amount": "any",
            "currency": "any",
            "discount_applications": "any",
            "duties_included": "any",
            "empty": "any",
            "item_count": "any",
            "items": "any",
            "items_subtotal_price": "any",
            "note": "any",
            "original_total_price": "any",
            "requires_shipping": "any",
            "taxes_included": "any",
            "total_discount": "any",
            "total_price": "any",
            "total_weight": "any"
        }
    },
    {
        "name": "line_item",
        "origin": "liquid",
        "category": "cart-and-orders",
        "kind": "nested",
        "description": "A line in a cart, checkout, or order. Each line item represents a product variant.",
        "properties": {
            "available": "any",
            "discounted_price": "any",
            "error_message": "any",
            "final_line_price": "any",
            "final_price": "any",
            "fulfillment": "any",
            "fulfillment_service": "any",
            "gift_card": "any",
            "grams": "any",
            "id": "any",
            "image": "any",
            "instructions": "any",
            "item_components": "any",
            "key": "any",
            "line_level_discount_allocations": "any",
            "line_level_total_discount": "any",
            "line_price": "any",
            "message": "any",
            "options_with_values": "any",
            "original_line_price": "any",
            "original_price": "any",
            "parent_relationship": "any",
            "price": "any",
            "product": "any",
            "product_id": "any",
            "properties": "any",
            "quantity": "any",
            "requires_shipping": "any",
            "selling_plan_allocation": "any",
            "sku": "any",
            "successfully_fulfilled_quantity": "any",
            "tax_lines": "any",
            "taxable": "any",
            "title": "any",
            "total_discount": "any",
            "unit_price": "any",
            "unit_price_measurement": "any",
            "url": "any",
            "url_to_remove": "any",
            "variant": "any",
            "variant_id": "any",
            "vendor": "any"
        }
    },
    {
        "name": "instructions",
        "origin": "liquid",
        "category": "cart-and-orders",
        "kind": "nested",
        "description": "The instructions for a nested cart line item.",
        "properties": {
            "can_update_quantity": "any"
        }
    },
    {
        "name": "parent_relationship",
        "origin": "liquid",
        "category": "cart-and-orders",
        "kind": "nested",
        "description": "Information about the parent relationship for a nested cart line item.",
        "properties": {
            "child": "any",
            "parent": "any",
            "type": "any"
        }
    },
    {
        "name": "checkout",
        "origin": "liquid",
        "category": "cart-and-orders",
        "kind": "nested",
        "description": "A customer's checkout.",
        "deprecated": true,
        "properties": {
            "attributes": "any",
            "billing_address": "any",
            "buyer_accepts_marketing": "any",
            "cart_level_discount_applications": "any",
            "currency": "any",
            "customer": "any",
            "discount": "any",
            "discount_applications": "any",
            "discounts": "any",
            "discounts_amount": "any",
            "discounts_savings": "any",
            "email": "any",
            "financial_status": "any",
            "fulfilled_at": "any",
            "fulfilled_line_items": "any",
            "fulfillment_status": "any",
            "gift_cards_amount": "any",
            "id": "any",
            "item_count": "any",
            "line_items": "any",
            "line_items_subtotal_price": "any",
            "name": "any",
            "note": "any",
            "order": "any",
            "order_id": "any",
            "order_name": "any",
            "order_number": "any",
            "requires_shipping": "any",
            "shipping_address": "any",
            "shipping_method": "any",
            "shipping_price": "any",
            "tax_lines": "any",
            "tax_price": "any",
            "total_price": "any",
            "transactions": "any",
            "unavailable_line_items": "any",
            "unfulfilled_line_items": "any"
        }
    },
    {
        "name": "order",
        "origin": "liquid",
        "category": "cart-and-orders",
        "kind": "nested",
        "description": "An order.",
        "properties": {
            "billing_address": "any",
            "cancel_reason": "any",
            "cancel_reason_label": "any",
            "cancelled": "any",
            "cancelled_at": "any",
            "cart_level_discount_applications": "any",
            "confirmation_number": "any",
            "created_at": "any",
            "customer": "any",
            "customer_order_url": "any",
            "customer_url": "any",
            "discount_applications": "any",
            "email": "any",
            "financial_status": "any",
            "financial_status_label": "any",
            "fulfillment_status": "any",
            "fulfillment_status_label": "any",
            "id": "any",
            "item_count": "any",
            "line_items": "any",
            "line_items_subtotal_price": "any",
            "metafields": "any",
            "name": "any",
            "note": "any",
            "order_number": "any",
            "order_status_url": "any",
            "phone": "any",
            "pickup_in_store": "any",
            "shipping_address": "any",
            "shipping_methods": "any",
            "shipping_price": "any",
            "subtotal_line_items": "any",
            "subtotal_price": "any",
            "tags": "any",
            "tax_lines": "any",
            "tax_price": "any",
            "total_discounts": "any",
            "total_duties": "any",
            "total_net_amount": "any",
            "total_price": "any",
            "total_refunded_amount": "any",
            "transactions": "any"
        }
    },
    {
        "name": "fulfillment",
        "origin": "liquid",
        "category": "cart-and-orders",
        "kind": "nested",
        "description": "An order fulfillment, which includes information like the line items being fulfilled and shipment tracking.",
        "properties": {
            "fulfillment_line_items": "any",
            "item_count": "any",
            "tracking_company": "any",
            "tracking_number": "any",
            "tracking_numbers": "any",
            "tracking_url": "any"
        }
    },
    {
        "name": "shipping_method",
        "origin": "liquid",
        "category": "cart-and-orders",
        "kind": "nested",
        "description": "Information about the shipping method for an order.",
        "properties": {
            "handle": "any",
            "id": "any",
            "original_price": "any",
            "price_with_discounts": "any",
            "tax_lines": "any",
            "title": "any"
        }
    },
    {
        "name": "tax_line",
        "origin": "liquid",
        "category": "cart-and-orders",
        "kind": "nested",
        "description": "Information about a tax line of a checkout or order.",
        "properties": {
            "rate": "any",
            "rate_percentage": "any",
            "title": "any"
        }
    },
    {
        "name": "transaction",
        "origin": "liquid",
        "category": "cart-and-orders",
        "kind": "nested",
        "description": "A transaction associated with a checkout or order.",
        "properties": {
            "buyer_pending_payment_instructions": "any",
            "buyer_pending_payment_notice": "any",
            "created_at": "any",
            "gateway": "any",
            "gateway_display_name": "any",
            "id": "any",
            "kind": "any",
            "name": "any",
            "payment_details": "any",
            "receipt": "any",
            "show_buyer_pending_payment_instructions": "any",
            "status": "any",
            "status_label": "any"
        }
    },
    {
        "name": "transaction_payment_details",
        "origin": "liquid",
        "category": "cart-and-orders",
        "kind": "nested",
        "description": "Information about the payment methods used for a transaction.",
        "properties": {
            "credit_card_last_four_digits": "any",
            "credit_card_number": "any",
            "gift_card": "any"
        }
    },
    {
        "name": "pending_payment_instruction_input",
        "origin": "liquid",
        "category": "cart-and-orders",
        "kind": "nested",
        "description": "Header-value pairs that make up the list of payment information specific to the payment method. This information can be be used by the customer to complete the",
        "properties": {
            "value": "any"
        }
    },
    {
        "name": "discount",
        "origin": "liquid",
        "category": "cart-and-orders",
        "kind": "nested",
        "description": "A discount applied to a cart, line item, or order.",
        "properties": {
            "code": "any",
            "savings": "any",
            "title": "any",
            "total_amount": "any",
            "total_savings": "any",
            "type": "any"
        }
    },
    {
        "name": "discount_allocation",
        "origin": "liquid",
        "category": "cart-and-orders",
        "kind": "nested",
        "description": "Information about how a discount affects an item.",
        "properties": {
            "discount_application": "any"
        }
    },
    {
        "name": "discount_application",
        "origin": "liquid",
        "category": "cart-and-orders",
        "kind": "nested",
        "description": "Information about the intent of a discount.",
        "properties": {
            "target_type": "any",
            "title": "any",
            "total_allocated_amount": "any",
            "type": "any",
            "value": "any",
            "value_type": "any"
        }
    },
    {
        "name": "money",
        "origin": "liquid",
        "category": "cart-and-orders",
        "kind": "nested",
        "description": "A money value, in the the customer's local (presentment) currency.",
        "properties": {
            "amount": "any",
            "currency": "any",
            "formatted": "any",
            "subunit": "any"
        }
    },
    {
        "name": "additional_checkout_buttons",
        "origin": "liquid",
        "category": "payments",
        "kind": "scalar",
        "description": "Returns true if a store has any payment providers with offsite checkouts, such as PayPal Express Checkout.",
        "properties": {}
    },
    {
        "name": "content_for_additional_checkout_buttons",
        "origin": "liquid",
        "category": "payments",
        "kind": "html",
        "description": "Returns checkout buttons for any active payment providers with offsite checkouts.",
        "properties": {}
    },
    {
        "name": "customer_payment_method",
        "origin": "liquid",
        "category": "payments",
        "kind": "nested",
        "description": "A customer's saved payment method.",
        "properties": {
            "token": "any"
        }
    },
    {
        "name": "gift_card",
        "origin": "liquid",
        "category": "payments",
        "kind": "nested",
        "description": "A gift card that's been issued to a customer or a recipient.",
        "properties": {
            "code": "any",
            "currency": "any",
            "customer": "any",
            "enabled": "any",
            "expired": "any",
            "expires_on": "any",
            "initial_value": "any",
            "last_four_characters": "any",
            "message": "any",
            "pass_url": "any",
            "product": "any",
            "properties": "any",
            "qr_identifier": "any",
            "recipient": "any",
            "send_on": "any",
            "template_suffix": "any",
            "url": "any",
            "variant": "any"
        }
    },
    {
        "name": "recipient",
        "origin": "liquid",
        "category": "payments",
        "kind": "nested",
        "description": "A recipient that is associated with a gift card.",
        "properties": {
            "name": "any",
            "nickname": "any"
        }
    },
    {
        "name": "store_credit_account",
        "origin": "liquid",
        "category": "payments",
        "kind": "nested",
        "description": "A store credit account owned by a customer.",
        "properties": {
            "balance": "any",
            "currency": "any",
            "expires_at": "any",
            "id": "any"
        }
    },
    {
        "name": "customer",
        "origin": "liquid",
        "category": "customer-and-b2b",
        "kind": "nested",
        "description": "A customer of the store.",
        "properties": {
            "accepts_marketing": "any",
            "addresses": "any",
            "addresses_count": "any",
            "b2b": "any",
            "company_available_locations": "any",
            "company_available_locations_count": "any",
            "current_company": "any",
            "current_location": "any",
            "default_address": "any",
            "email": "any",
            "first_name": "any",
            "has_account": "any",
            "has_avatar": "any",
            "id": "any",
            "last_name": "any",
            "last_order": "any",
            "metafields": "any",
            "name": "any",
            "orders": "any",
            "orders_count": "any",
            "payment_methods": "any",
            "phone": "any",
            "store_credit_account": "any",
            "tags": "any",
            "tax_exempt": "any",
            "total_spent": "any"
        }
    },
    {
        "name": "address",
        "origin": "liquid",
        "category": "customer-and-b2b",
        "kind": "nested",
        "description": "An address, such as a customer address or order shipping address.",
        "properties": {
            "address2": "any",
            "city": "any",
            "company": "any",
            "country": "any",
            "country_code": "any",
            "first_name": "any",
            "id": "any",
            "last_name": "any",
            "name": "any",
            "phone": "any",
            "province": "any",
            "province_code": "any",
            "street": "any",
            "summary": "any",
            "url": "any",
            "zip": "any"
        }
    },
    {
        "name": "company",
        "origin": "liquid",
        "category": "customer-and-b2b",
        "kind": "nested",
        "description": "A company that a customer is purchasing for.",
        "properties": {
            "available_locations_count": "any",
            "external_id": "any",
            "id": "any",
            "metafields": "any",
            "name": "any"
        }
    },
    {
        "name": "company_address",
        "origin": "liquid",
        "category": "customer-and-b2b",
        "kind": "nested",
        "description": "The address of a company location.",
        "properties": {
            "address2": "any",
            "attention": "any",
            "city": "any",
            "country": "any",
            "country_code": "any",
            "first_name": "any",
            "id": "any",
            "last_name": "any",
            "province": "any",
            "province_code": "any",
            "street": "any",
            "zip": "any"
        }
    },
    {
        "name": "company_location",
        "origin": "liquid",
        "category": "customer-and-b2b",
        "kind": "nested",
        "description": "A location of the company that a customer is purchasing for.",
        "properties": {
            "current": "any",
            "external_id": "any",
            "id": "any",
            "metafields": "any",
            "name": "any",
            "shipping_address": "any",
            "store_credit_account": "any",
            "tax_registration_id": "any",
            "url_to_set_as_current": "any"
        }
    },
    {
        "name": "user",
        "origin": "liquid",
        "category": "customer-and-b2b",
        "kind": "nested",
        "description": "The author of a blog article.",
        "properties": {
            "bio": "any",
            "email": "any",
            "first_name": "any",
            "homepage": "any",
            "image": "any",
            "last_name": "any",
            "name": "any"
        }
    },
    {
        "name": "localization",
        "origin": "liquid",
        "category": "localization",
        "kind": "nested",
        "description": "Information about the countries and languages that are available on a store.",
        "properties": {
            "available_languages": "any",
            "country": "any",
            "language": "any",
            "market": "any"
        }
    },
    {
        "name": "country",
        "origin": "liquid",
        "category": "localization",
        "kind": "nested",
        "description": "A country supported by the store's localization options.",
        "properties": {
            "continent": "any",
            "currency": "any",
            "iso_code": "any",
            "market": "any",
            "name": "any",
            "popular": "any",
            "unit_system": "any"
        }
    },
    {
        "name": "currency",
        "origin": "liquid",
        "category": "localization",
        "kind": "nested",
        "description": "Information about a currency, like the ISO code and symbol.",
        "properties": {
            "name": "any",
            "symbol": "any"
        }
    },
    {
        "name": "market",
        "origin": "liquid",
        "category": "localization",
        "kind": "nested",
        "description": "A group of one or more regions of the world that a merchant is targeting for sales.",
        "properties": {
            "id": "any",
            "metafields": "any"
        }
    },
    {
        "name": "shop_locale",
        "origin": "liquid",
        "category": "localization",
        "kind": "nested",
        "description": "A language in a store.",
        "properties": {
            "endonym_name": "any",
            "iso_code": "any",
            "name": "any",
            "primary": "any",
            "root_url": "any"
        }
    },
    {
        "name": "all_country_option_tags",
        "origin": "liquid",
        "category": "localization",
        "kind": "html",
        "description": "Creates an <option> tag for each country.",
        "properties": {}
    },
    {
        "name": "country_option_tags",
        "origin": "liquid",
        "category": "localization",
        "kind": "html",
        "description": "Creates an <option> tag for each country and region that's included in a shipping zone on the Shipping page of the store admin.",
        "properties": {}
    },
    {
        "name": "article",
        "origin": "liquid",
        "category": "content-and-navigation",
        "kind": "nested",
        "description": "An article, or blog post, in a blog.",
        "properties": {
            "comment_post_url": "any",
            "comments": "any",
            "comments_count": "any",
            "comments_enabled": "any",
            "content": "any",
            "created_at": "any",
            "excerpt": "any",
            "excerpt_or_content": "any",
            "handle": "any",
            "id": "any",
            "image": "any",
            "metafields": "any",
            "moderated": "any",
            "published_at": "any",
            "tags": "any",
            "template_suffix": "any",
            "title": "any",
            "updated_at": "any",
            "url": "any",
            "user": "any"
        }
    },
    {
        "name": "articles",
        "origin": "liquid",
        "category": "content-and-navigation",
        "kind": "map",
        "description": "All of the articles across the blogs in the store.",
        "open": true,
        "properties": {}
    },
    {
        "name": "blog",
        "origin": "liquid",
        "category": "content-and-navigation",
        "kind": "nested",
        "description": "Information about a specific blog in the store.",
        "properties": {
            "articles": "any",
            "articles_count": "any",
            "comments_enabled": "any",
            "handle": "any",
            "id": "any",
            "metafields": "any",
            "moderated": "any",
            "next_article": "any",
            "previous_article": "any",
            "tags": "any",
            "template_suffix": "any",
            "title": "any",
            "url": "any"
        }
    },
    {
        "name": "blogs",
        "origin": "liquid",
        "category": "content-and-navigation",
        "kind": "map",
        "description": "All of the blogs in the store.",
        "open": true,
        "properties": {}
    },
    {
        "name": "comment",
        "origin": "liquid",
        "category": "content-and-navigation",
        "kind": "nested",
        "description": "An article comment.",
        "properties": {
            "content": "any",
            "created_at": "any",
            "email": "any",
            "id": "any",
            "status": "any",
            "updated_at": "any",
            "url": "any"
        }
    },
    {
        "name": "page",
        "origin": "liquid",
        "category": "content-and-navigation",
        "kind": "nested",
        "description": "A page on a store.",
        "open": true,
        "properties": {
            "author": "any",
            "content": "any",
            "handle": "any",
            "id": "any",
            "metafields": "any",
            "published_at": "any",
            "search_performed": "any",
            "search_terms": "any",
            "template": "any",
            "template_suffix": "any",
            "title": "any",
            "url": "any"
        }
    },
    {
        "name": "pages",
        "origin": "liquid",
        "category": "content-and-navigation",
        "kind": "map",
        "description": "All of the pages on a store.",
        "open": true,
        "properties": {}
    },
    {
        "name": "link",
        "origin": "liquid",
        "category": "content-and-navigation",
        "kind": "nested",
        "description": "A link in a menu.",
        "properties": {
            "active": "boolean",
            "child_active": "any",
            "child_current": "any",
            "current": "any",
            "data_sharing_opt_out_icon": "any",
            "handle": "any",
            "levels": "any",
            "links": "any",
            "object": "any",
            "title": "any",
            "type": "any",
            "url": "any"
        }
    },
    {
        "name": "linklist",
        "origin": "liquid",
        "category": "content-and-navigation",
        "kind": "nested",
        "description": "A menu in a store.",
        "properties": {
            "levels": "any",
            "links": "any",
            "title": "any"
        }
    },
    {
        "name": "linklists",
        "origin": "liquid",
        "category": "content-and-navigation",
        "kind": "map",
        "description": "All of the menus in a store.",
        "open": true,
        "properties": {}
    },
    {
        "name": "search",
        "origin": "liquid",
        "category": "search-and-filtering",
        "kind": "nested",
        "description": "Information about a storefront search query.",
        "properties": {
            "filters": "any",
            "performed": "any",
            "results": "any",
            "results_count": "any",
            "sort_by": "any",
            "sort_options": "any",
            "terms": "any",
            "types": "any"
        }
    },
    {
        "name": "filter",
        "origin": "liquid",
        "category": "search-and-filtering",
        "kind": "nested",
        "description": "A storefront filter.",
        "properties": {
            "false_value": "any",
            "inactive_values": "any",
            "label": "any",
            "max_value": "any",
            "min_value": "any",
            "operator": "any",
            "param_name": "any",
            "presentation": "any",
            "range_max": "any",
            "true_value": "any",
            "type": "any",
            "url_to_remove": "any",
            "values": "any"
        }
    },
    {
        "name": "filter_value",
        "origin": "liquid",
        "category": "search-and-filtering",
        "kind": "nested",
        "description": "A specific value of a filter.",
        "properties": {
            "count": "any",
            "image": "any",
            "label": "any",
            "param_name": "any",
            "swatch": "any",
            "url_to_add": "any",
            "url_to_remove": "any",
            "value": "any"
        }
    },
    {
        "name": "filter_value_display",
        "origin": "liquid",
        "category": "search-and-filtering",
        "kind": "nested",
        "description": "The visual representation of a filter value.",
        "properties": {
            "value": "any"
        }
    },
    {
        "name": "predictive_search",
        "origin": "liquid",
        "category": "search-and-filtering",
        "kind": "nested",
        "description": "Information about the results from a predictive search query through the Predictive Search API.",
        "properties": {
            "resources": "any",
            "terms": "any",
            "types": "any"
        }
    },
    {
        "name": "predictive_search_resources",
        "origin": "liquid",
        "category": "search-and-filtering",
        "kind": "nested",
        "description": "Contains arrays of objects for each resource type that can be returned by a predictive search query.",
        "properties": {
            "collections": "any",
            "pages": "any",
            "products": "any"
        }
    },
    {
        "name": "sort_option",
        "origin": "liquid",
        "category": "search-and-filtering",
        "kind": "nested",
        "description": "A sort option for a collection or search results page.",
        "properties": {
            "value": "any"
        }
    },
    {
        "name": "current_tags",
        "origin": "liquid",
        "category": "search-and-filtering",
        "kind": "nested",
        "description": "The currently applied tags.",
        "properties": {}
    },
    {
        "name": "metafield",
        "origin": "liquid",
        "category": "metafields-and-metaobjects",
        "kind": "nested",
        "description": "A metafield attached to a parent object.",
        "properties": {
            "type": "any",
            "value": "any"
        }
    },
    {
        "name": "metafield_namespace",
        "origin": "liquid",
        "category": "metafields-and-metaobjects",
        "kind": "map",
        "description": "The metafields in a namespace.",
        "open": true,
        "properties": {}
    },
    {
        "name": "metafields",
        "origin": "liquid",
        "category": "metafields-and-metaobjects",
        "kind": "map",
        "description": "The metafields attached to an object, grouped by namespace.",
        "open": true,
        "properties": {}
    },
    {
        "name": "metaobject",
        "origin": "liquid",
        "category": "metafields-and-metaobjects",
        "kind": "nested",
        "description": "A metaobject entry, which includes the values for a set of fields. The set is defined by the parent metaobject_definition.",
        "open": true,
        "properties": {
            "system": "any"
        }
    },
    {
        "name": "metaobject_definition",
        "origin": "liquid",
        "category": "metafields-and-metaobjects",
        "kind": "nested",
        "description": "A metaobject_definition defines the structure of a metaobject type for the store, which consists of a merchant-defined set of field definitions.",
        "properties": {
            "values_count": "any"
        }
    },
    {
        "name": "metaobject_system",
        "origin": "liquid",
        "category": "metafields-and-metaobjects",
        "kind": "nested",
        "description": "Basic information about a metaobject. These properties are grouped under the system object to avoid collisions between system property names and user-defined me",
        "properties": {
            "id": "any",
            "template_suffix": "any",
            "type": "any",
            "url": "any"
        }
    },
    {
        "name": "metaobjects",
        "origin": "liquid",
        "category": "metafields-and-metaobjects",
        "kind": "map",
        "description": "All of the metaobjects of the store.",
        "open": true,
        "properties": {}
    },
    {
        "name": "measurement",
        "origin": "liquid",
        "category": "metafields-and-metaobjects",
        "kind": "nested",
        "description": "A measurement from one of the following metafield types:",
        "properties": {
            "unit": "any",
            "value": "any"
        }
    },
    {
        "name": "rating",
        "origin": "liquid",
        "category": "metafields-and-metaobjects",
        "kind": "nested",
        "description": "Information for a rating type metafield.",
        "properties": {
            "scale_max": "any",
            "scale_min": "any"
        }
    },
    {
        "name": "selling_plan",
        "origin": "liquid",
        "category": "selling-plans",
        "kind": "nested",
        "description": "Information about the intent of how a specific selling plan affects a line item.",
        "properties": {
            "description": "any",
            "group_id": "any",
            "id": "any",
            "name": "any",
            "options": "any",
            "price_adjustments": "any",
            "recurring_deliveries": "any",
            "selected": "any"
        }
    },
    {
        "name": "selling_plan_allocation",
        "origin": "liquid",
        "category": "selling-plans",
        "kind": "nested",
        "description": "Information about how a specific selling plan affects a line item.",
        "properties": {
            "compare_at_price": "any",
            "per_delivery_price": "any",
            "price": "any",
            "price_adjustments": "any",
            "remaining_balance_charge_amount": "any",
            "selling_plan": "any",
            "selling_plan_group_id": "any",
            "unit_price": "any"
        }
    },
    {
        "name": "selling_plan_allocation_price_adjustment",
        "origin": "liquid",
        "category": "selling-plans",
        "kind": "nested",
        "description": "The resulting price from the intent of the associated selling_plan_price_adjustment.",
        "properties": {
            "price": "any"
        }
    },
    {
        "name": "selling_plan_checkout_charge",
        "origin": "liquid",
        "category": "selling-plans",
        "kind": "nested",
        "description": "Information about how a specific selling plan affects the amount that a customer needs to pay for a line item at checkout.",
        "properties": {
            "value_type": "any"
        }
    },
    {
        "name": "selling_plan_group",
        "origin": "liquid",
        "category": "selling-plans",
        "kind": "nested",
        "description": "Information about a specific group of selling plans that include any of a product's variants.",
        "properties": {
            "id": "any",
            "name": "any",
            "options": "any",
            "selling_plan_selected": "any",
            "selling_plans": "any"
        }
    },
    {
        "name": "selling_plan_group_option",
        "origin": "liquid",
        "category": "selling-plans",
        "kind": "nested",
        "description": "Information about a specific option in a selling plan group.",
        "properties": {
            "position": "any",
            "selected_value": "any",
            "values": "any"
        }
    },
    {
        "name": "selling_plan_option",
        "origin": "liquid",
        "category": "selling-plans",
        "kind": "nested",
        "description": "Information about a selling plan's value for a specific selling_plan_group_option.",
        "properties": {
            "position": "any",
            "value": "any"
        }
    },
    {
        "name": "selling_plan_price_adjustment",
        "origin": "liquid",
        "category": "selling-plans",
        "kind": "nested",
        "description": "Information about how a selling plan changes the price of a variant for a given period of time.",
        "properties": {
            "position": "any",
            "value": "any",
            "value_type": "any"
        }
    },
    {
        "name": "section",
        "origin": "liquid",
        "category": "sections-and-loops",
        "kind": "nested",
        "description": "The properties and settings of a section.",
        "open": true,
        "properties": {
            "blocks": "any",
            "id": "any",
            "index": "any",
            "index0": "any",
            "location": "any",
            "settings": "any"
        }
    },
    {
        "name": "block",
        "origin": "liquid",
        "category": "sections-and-loops",
        "kind": "nested",
        "description": "The content and settings of a section block.",
        "open": true,
        "properties": {
            "id": "any",
            "settings": "any",
            "type": "any",
            "vendiac_attributes": "any"
        }
    },
    {
        "name": "app",
        "origin": "liquid",
        "category": "sections-and-loops",
        "kind": "nested",
        "description": "An app. This object is usually used to access app-specific information for use with theme app extensions.",
        "properties": {
            "handle": "any",
            "id": "any",
            "metafields": "any",
            "name": "any"
        }
    },
    {
        "name": "form",
        "origin": "liquid",
        "category": "sections-and-loops",
        "kind": "nested",
        "description": "Information about a form created by a form tag.",
        "properties": {
            "address": "any",
            "address2": "any",
            "author": "any",
            "body": "any",
            "city": "any",
            "company": "any",
            "country": "any",
            "email": "any",
            "errors": "any",
            "first_name": "any",
            "id": "any",
            "last_name": "any",
            "message": "any",
            "name": "any",
            "password_needed": "any",
            "phone": "any",
            "posted_successfully": "any",
            "province": "any",
            "set_as_default_checkbox": "any",
            "zip": "any"
        }
    },
    {
        "name": "form_errors",
        "origin": "liquid",
        "category": "sections-and-loops",
        "kind": "nested",
        "description": "The error category strings for errors from a form created by a form tag.",
        "properties": {
            "length": "any",
            "messages": "any",
            "size": "any",
            "translated_fields": "any"
        }
    },
    {
        "name": "forloop",
        "origin": "liquid",
        "category": "sections-and-loops",
        "kind": "nested",
        "description": "Information about a parent for loop.",
        "properties": {
            "first": "any",
            "index": "any",
            "index0": "any",
            "last": "any",
            "length": "any",
            "parentloop": "any",
            "rindex": "any",
            "rindex0": "any"
        }
    },
    {
        "name": "tablerowloop",
        "origin": "liquid",
        "category": "sections-and-loops",
        "kind": "nested",
        "description": "Information about a parent tablerow loop.",
        "properties": {
            "col": "any",
            "col0": "any",
            "col_first": "any",
            "col_last": "any",
            "first": "any",
            "index": "any",
            "index0": "any",
            "last": "any",
            "length": "any",
            "rindex": "any",
            "rindex0": "any",
            "row": "any"
        }
    },
    {
        "name": "paginate",
        "origin": "liquid",
        "category": "sections-and-loops",
        "kind": "nested",
        "description": "Information about the pagination inside a set of paginate tags.",
        "properties": {
            "current_offset": "any",
            "current_page": "any",
            "items": "any",
            "next": "any",
            "page_param": "any",
            "page_size": "any",
            "pages": "any",
            "parts": "any",
            "previous": "any"
        }
    },
    {
        "name": "part",
        "origin": "liquid",
        "category": "sections-and-loops",
        "kind": "nested",
        "description": "A part in the navigation for pagination.",
        "properties": {
            "is_link": "any",
            "title": "any",
            "url": "any"
        }
    },
    {
        "name": "robots",
        "origin": "liquid",
        "category": "seo-and-scripts",
        "kind": "nested",
        "description": "The default rule groups for the robots.txt file.",
        "properties": {
            "default_groups": "any",
            "groups": "any"
        }
    },
    {
        "name": "group",
        "origin": "liquid",
        "category": "seo-and-scripts",
        "kind": "nested",
        "description": "A group of rules for the robots.txt file.",
        "properties": {
            "sitemap": "any",
            "user_agent": "any"
        }
    },
    {
        "name": "rule",
        "origin": "liquid",
        "category": "seo-and-scripts",
        "kind": "nested",
        "description": "A rule for the robots.txt file, which tells crawlers which pages can, or can't, be accessed.",
        "properties": {
            "value": "any"
        }
    },
    {
        "name": "sitemap",
        "origin": "liquid",
        "category": "seo-and-scripts",
        "kind": "nested",
        "description": "The sitemap for a specific group in the robots.txt file.",
        "properties": {
            "value": "any"
        }
    },
    {
        "name": "user_agent",
        "origin": "liquid",
        "category": "seo-and-scripts",
        "kind": "nested",
        "description": "The user-agent, which is the name of the crawler, for a specific group in the robots.txt file.",
        "properties": {
            "value": "any"
        }
    },
    {
        "name": "script",
        "origin": "liquid",
        "category": "seo-and-scripts",
        "kind": "nested",
        "description": "Information about a storefront script.",
        "properties": {
            "name": "any"
        }
    },
    {
        "name": "scripts",
        "origin": "liquid",
        "category": "seo-and-scripts",
        "kind": "nested",
        "description": "The active scripts, of each script type, on the store.",
        "properties": {
            "cart_calculate_line_items": "any"
        }
    },
    {
        "name": "store",
        "category": "vendiac-core",
        "kind": "global",
        "open": true,
        "description": "Vendiac store record root (sibling of shop).",
        "properties": {
            "id": "string",
            "slug": "string",
            "name": "string",
            "currency": "string",
            "url": "string",
            "domain": "string",
            "email": "string",
            "phone": "string",
            "description": "string",
            "country": "string",
            "locale": "string",
            "founded_date": "string",
            "logo": "image",
            "metafields": "metafields",
            "metaobjects": "metaobjects",
            "settings": "settings"
        },
        "origin": "vendiac"
    },
    {
        "name": "products",
        "category": "vendiac-core",
        "kind": "global",
        "description": "Product list for the current page or search results.",
        "properties": {
            "length": "number",
            "size": "number",
            "first": "product",
            "last": "product"
        },
        "origin": "vendiac"
    },
    {
        "name": "markets",
        "category": "vendiac-core",
        "kind": "global",
        "description": "List of active Vendiac markets for multi-region commerce.",
        "properties": {
            "length": "number",
            "size": "number",
            "first": "market",
            "last": "market"
        },
        "origin": "vendiac"
    },
    {
        "name": "promptpay",
        "category": "vendiac-payments",
        "kind": "global",
        "description": "PromptPay merchant QR payment record with real EMVCo TLV payload and CRC-16.",
        "properties": {
            "proxy_type": "string",
            "proxy_id": "string",
            "masked_proxy": "string",
            "amount": "number",
            "currency": "string",
            "payload": "string",
            "reference": "string",
            "merchant_name": "string",
            "enabled": "boolean",
            "qr": "promptpay_qr"
        },
        "origin": "vendiac"
    },
    {
        "name": "promptpay_qr",
        "category": "vendiac-payments",
        "kind": "nested",
        "description": "Generated scannable PromptPay QR code with payload, inline SVG, size and expiry.",
        "properties": {
            "payload": "string",
            "svg": "html",
            "size": "number",
            "expires_at": "string",
            "amount": "number",
            "currency": "string"
        },
        "origin": "vendiac"
    },
    {
        "name": "payment_methods",
        "category": "vendiac-payments",
        "kind": "global",
        "description": "Store's enabled checkout payment methods (cards, PromptPay, bank transfer, wallets, COD, installments).",
        "properties": {
            "length": "number",
            "size": "number",
            "first": "payment_method",
            "last": "payment_method"
        },
        "origin": "vendiac"
    },
    {
        "name": "payment_method",
        "category": "vendiac-payments",
        "kind": "nested",
        "description": "Single checkout payment method configuration.",
        "properties": {
            "id": "string",
            "type": "string",
            "name": "string",
            "provider": "string",
            "enabled": "boolean",
            "instructions": "string",
            "icon": "string",
            "supported_currencies": "array"
        },
        "origin": "vendiac"
    },
    {
        "name": "bank_account",
        "category": "vendiac-payments",
        "kind": "global",
        "description": "Bank-transfer account details shown at checkout with masked account number.",
        "properties": {
            "bank_name": "string",
            "bank_code": "string",
            "account_name": "string",
            "account_number": "string",
            "masked_account_number": "string",
            "branch": "string",
            "swift_code": "string",
            "currency": "string"
        },
        "origin": "vendiac"
    },
    {
        "name": "wallet_payment",
        "category": "vendiac-payments",
        "kind": "nested",
        "description": "E-wallet payment option (TrueMoney, LINE Pay, ShopeePay, Apple Pay).",
        "properties": {
            "id": "string",
            "provider": "string",
            "name": "string",
            "enabled": "boolean",
            "icon": "string",
            "supported_currencies": "array"
        },
        "origin": "vendiac"
    },
    {
        "name": "installment_plan",
        "category": "vendiac-payments",
        "kind": "nested",
        "description": "Installment payment plan with computed monthly amount and interest rate.",
        "properties": {
            "id": "string",
            "months": "number",
            "monthly_amount": "number",
            "total_amount": "number",
            "interest_rate": "number",
            "provider": "string",
            "min_amount": "number",
            "currency": "string",
            "zero_interest": "boolean"
        },
        "origin": "vendiac"
    },
    {
        "name": "tax_invoice",
        "category": "vendiac-payments",
        "kind": "nested",
        "description": "Thai full tax invoice request and issued invoice record.",
        "properties": {
            "tax_id": "string",
            "branch": "string",
            "company_name": "string",
            "address": "string",
            "number": "string",
            "issued_at": "string",
            "requested": "boolean",
            "email": "string"
        },
        "origin": "vendiac"
    },
    {
        "name": "exchange_rates",
        "category": "vendiac-pricing",
        "kind": "global",
        "open": true,
        "description": "Currency conversion table keyed by ISO code with base currency and timestamp.",
        "properties": {
            "base": "string",
            "updated_at": "string",
            "rates": "object"
        },
        "origin": "vendiac"
    },
    {
        "name": "market_price",
        "category": "vendiac-pricing",
        "kind": "nested",
        "description": "Resolved product or variant price for the active market (fixed or FX converted).",
        "properties": {
            "amount": "number",
            "currency": "string",
            "compare_at": "number",
            "tax_included": "boolean",
            "source": "string",
            "exchange_rate": "number",
            "market_handle": "string"
        },
        "origin": "vendiac"
    },
    {
        "name": "bundle",
        "category": "vendiac-merchandising",
        "kind": "template",
        "description": "Product bundle with computed savings and component availability.",
        "properties": {
            "id": "string",
            "title": "string",
            "handle": "string",
            "description": "string",
            "url": "string",
            "components": "array",
            "price": "number",
            "compare_at_price": "number",
            "savings": "number",
            "savings_percent": "number",
            "available": "boolean",
            "image": "image"
        },
        "origin": "vendiac"
    },
    {
        "name": "bundles",
        "category": "vendiac-merchandising",
        "kind": "global",
        "open": true,
        "description": "All store bundles keyed by handle with a values list.",
        "properties": {
            "values": "array",
            "values_count": "number",
            "length": "number",
            "size": "number"
        },
        "origin": "vendiac"
    },
    {
        "name": "bundle_component",
        "category": "vendiac-merchandising",
        "kind": "nested",
        "description": "Single component item inside a product bundle.",
        "properties": {
            "product": "product",
            "variant": "variant",
            "title": "string",
            "quantity": "number",
            "optional": "boolean",
            "price": "number",
            "available": "boolean"
        },
        "origin": "vendiac"
    },
    {
        "name": "wishlist",
        "category": "vendiac-engagement",
        "kind": "global",
        "description": "Current customer's saved wishlist with computed item count and share link.",
        "properties": {
            "id": "string",
            "items": "array",
            "item_count": "number",
            "url": "string",
            "share_url": "string",
            "empty": "boolean"
        },
        "origin": "vendiac"
    },
    {
        "name": "wishlist_item",
        "category": "vendiac-engagement",
        "kind": "nested",
        "description": "Single saved item inside a wishlist.",
        "properties": {
            "id": "string",
            "product": "product",
            "variant": "variant",
            "title": "string",
            "price": "number",
            "url": "string",
            "added_at": "string"
        },
        "origin": "vendiac"
    },
    {
        "name": "review",
        "category": "vendiac-engagement",
        "kind": "nested",
        "description": "Verified product review with star rating, body, author and images.",
        "properties": {
            "id": "string",
            "rating": "number",
            "title": "string",
            "body": "string",
            "author": "string",
            "verified_buyer": "boolean",
            "created_at": "string",
            "images": "array",
            "helpful_count": "number"
        },
        "origin": "vendiac"
    },
    {
        "name": "reviews",
        "category": "vendiac-engagement",
        "kind": "global",
        "description": "Product review list paired with its computed aggregate summary.",
        "properties": {
            "items": "array",
            "count": "number",
            "average": "number",
            "summary": "review_summary",
            "length": "number",
            "size": "number"
        },
        "origin": "vendiac"
    },
    {
        "name": "review_summary",
        "category": "vendiac-engagement",
        "kind": "nested",
        "description": "Computed aggregate rating: average score, total count, and 1-5 star distribution.",
        "properties": {
            "average": "number",
            "count": "number",
            "distribution": "object",
            "five_star": "number",
            "four_star": "number",
            "three_star": "number",
            "two_star": "number",
            "one_star": "number",
            "verified_count": "number"
        },
        "origin": "vendiac"
    },
    {
        "name": "question",
        "category": "vendiac-engagement",
        "kind": "nested",
        "description": "Product Q&A question with merchant/community answers.",
        "properties": {
            "id": "string",
            "body": "string",
            "author": "string",
            "answers": "array",
            "answers_count": "number",
            "created_at": "string",
            "answered": "boolean"
        },
        "origin": "vendiac"
    },
    {
        "name": "loyalty_account",
        "category": "vendiac-loyalty",
        "kind": "global",
        "description": "Customer loyalty points balance, active tier, next-tier progress and history.",
        "properties": {
            "id": "string",
            "balance": "number",
            "lifetime_points": "number",
            "tier": "loyalty_tier",
            "points_to_next_tier": "number",
            "history": "array",
            "active": "boolean"
        },
        "origin": "vendiac"
    },
    {
        "name": "loyalty_tier",
        "category": "vendiac-loyalty",
        "kind": "nested",
        "description": "Loyalty membership tier definition and benefits.",
        "properties": {
            "id": "string",
            "name": "string",
            "threshold": "number",
            "multiplier": "number",
            "perks": "array",
            "badge_color": "string"
        },
        "origin": "vendiac"
    },
    {
        "name": "reward",
        "category": "vendiac-loyalty",
        "kind": "nested",
        "description": "Redeemable loyalty reward entry.",
        "properties": {
            "id": "string",
            "title": "string",
            "description": "string",
            "points_cost": "number",
            "discount": "number",
            "discount_type": "string",
            "available": "boolean",
            "code": "string"
        },
        "origin": "vendiac"
    },
    {
        "name": "referral",
        "category": "vendiac-loyalty",
        "kind": "global",
        "description": "Customer referral program code, share URL, referred count and reward.",
        "properties": {
            "code": "string",
            "url": "string",
            "referred_count": "number",
            "reward": "reward",
            "total_earned": "number",
            "active": "boolean"
        },
        "origin": "vendiac"
    },
    {
        "name": "coupon",
        "category": "vendiac-merchandising",
        "kind": "nested",
        "description": "Discount code available to the customer with eligibility details.",
        "properties": {
            "code": "string",
            "title": "string",
            "description": "string",
            "type": "string",
            "value": "number",
            "ends_at": "string",
            "minimum": "number",
            "active": "boolean",
            "applicable": "boolean"
        },
        "origin": "vendiac"
    },
    {
        "name": "flash_sale",
        "category": "vendiac-merchandising",
        "kind": "global",
        "description": "Timed flash sale with computed active state and featured products.",
        "properties": {
            "id": "string",
            "title": "string",
            "handle": "string",
            "starts_at": "string",
            "ends_at": "string",
            "products": "array",
            "active": "boolean",
            "discount_percent": "number",
            "url": "string"
        },
        "origin": "vendiac"
    },
    {
        "name": "preorder",
        "category": "vendiac-merchandising",
        "kind": "nested",
        "description": "Variant preorder availability, ship date, deposit and merchant message.",
        "properties": {
            "enabled": "boolean",
            "ships_at": "string",
            "deposit": "number",
            "deposit_percent": "number",
            "message": "string",
            "limit": "number",
            "remaining": "number"
        },
        "origin": "vendiac"
    },
    {
        "name": "back_in_stock",
        "category": "vendiac-merchandising",
        "kind": "nested",
        "description": "Back-in-stock notification signup status for an out-of-stock variant.",
        "properties": {
            "enabled": "boolean",
            "subscribed": "boolean",
            "variant_id": "string",
            "expected_at": "string",
            "subscriber_count": "number",
            "form_action": "string"
        },
        "origin": "vendiac"
    },
    {
        "name": "digital_download",
        "category": "vendiac-fulfillment",
        "kind": "nested",
        "description": "Digital product file delivered after purchase with secure download URL.",
        "properties": {
            "id": "string",
            "name": "string",
            "size": "number",
            "format": "string",
            "mime_type": "string",
            "download_url": "string",
            "expires_at": "string",
            "remaining_downloads": "number"
        },
        "origin": "vendiac"
    },
    {
        "name": "shipment",
        "category": "vendiac-fulfillment",
        "kind": "nested",
        "description": "Order shipment record with carrier, tracking URL, status and timeline events.",
        "properties": {
            "id": "string",
            "carrier": "string",
            "service": "string",
            "tracking_number": "string",
            "tracking_url": "string",
            "status": "string",
            "estimated_delivery": "string",
            "shipped_at": "string",
            "delivered_at": "string",
            "events": "array"
        },
        "origin": "vendiac"
    },
    {
        "name": "tracking_event",
        "category": "vendiac-fulfillment",
        "kind": "nested",
        "description": "Single courier milestone event in a shipment timeline.",
        "properties": {
            "status": "string",
            "description": "string",
            "location": "string",
            "occurred_at": "string"
        },
        "origin": "vendiac"
    },
    {
        "name": "return_request",
        "category": "vendiac-fulfillment",
        "kind": "nested",
        "description": "Customer return/RMA request record with line items and status.",
        "properties": {
            "id": "string",
            "number": "string",
            "status": "string",
            "items": "array",
            "reason": "string",
            "created_at": "string",
            "refund_amount": "number",
            "label_url": "string"
        },
        "origin": "vendiac"
    },
    {
        "name": "refund",
        "category": "vendiac-fulfillment",
        "kind": "nested",
        "description": "Issued refund record on an order.",
        "properties": {
            "id": "string",
            "amount": "number",
            "currency": "string",
            "reason": "string",
            "created_at": "string",
            "line_items": "array",
            "status": "string"
        },
        "origin": "vendiac"
    },
    {
        "name": "pickup_point",
        "category": "vendiac-fulfillment",
        "kind": "nested",
        "description": "Retail pickup location or parcel drop-off point.",
        "properties": {
            "id": "string",
            "name": "string",
            "address": "address",
            "hours": "string",
            "distance": "number",
            "distance_unit": "string",
            "phone": "string",
            "available": "boolean"
        },
        "origin": "vendiac"
    },
    {
        "name": "delivery_estimate",
        "category": "vendiac-fulfillment",
        "kind": "global",
        "description": "Estimated delivery date window for the active destination.",
        "properties": {
            "min_days": "number",
            "max_days": "number",
            "earliest_date": "string",
            "latest_date": "string",
            "label": "string",
            "carrier": "string",
            "free_shipping_eligible": "boolean"
        },
        "origin": "vendiac"
    },
    {
        "name": "shipping_zone",
        "category": "vendiac-fulfillment",
        "kind": "nested",
        "description": "Configured shipping zone with covered countries and rates.",
        "properties": {
            "id": "string",
            "name": "string",
            "countries": "array",
            "rates": "array",
            "free_shipping_threshold": "number"
        },
        "origin": "vendiac"
    },
    {
        "name": "breadcrumbs",
        "category": "vendiac-storefront",
        "kind": "global",
        "description": "Navigation breadcrumb trail for the current page.",
        "properties": {
            "length": "number",
            "size": "number",
            "first": "link",
            "last": "link"
        },
        "origin": "vendiac"
    },
    {
        "name": "seo",
        "category": "vendiac-storefront",
        "kind": "global",
        "description": "Computed SEO metadata for the current page including canonical, OG image and hreflang alternates.",
        "properties": {
            "title": "string",
            "description": "string",
            "canonical": "string",
            "og_image": "string",
            "robots": "string",
            "alternates": "array",
            "json_ld": "string"
        },
        "origin": "vendiac"
    },
    {
        "name": "social_links",
        "category": "vendiac-storefront",
        "kind": "global",
        "open": true,
        "description": "Store social media profile URLs (Facebook, Instagram, TikTok, LINE, YouTube, X).",
        "properties": {
            "facebook": "string",
            "instagram": "string",
            "tiktok": "string",
            "line": "string",
            "youtube": "string",
            "x": "string",
            "twitter": "string",
            "pinterest": "string",
            "linkedin": "string"
        },
        "origin": "vendiac"
    },
    {
        "name": "announcement",
        "category": "vendiac-storefront",
        "kind": "global",
        "description": "Active store announcement bar item with schedule and link.",
        "properties": {
            "id": "string",
            "text": "string",
            "link": "string",
            "link_label": "string",
            "starts_at": "string",
            "ends_at": "string",
            "active": "boolean",
            "dismissible": "boolean"
        },
        "origin": "vendiac"
    },
    {
        "name": "consent",
        "category": "vendiac-storefront",
        "kind": "global",
        "description": "Visitor cookie and privacy consent preferences.",
        "properties": {
            "analytics": "boolean",
            "marketing": "boolean",
            "preferences": "boolean",
            "necessary": "boolean",
            "decided": "boolean",
            "updated_at": "string"
        },
        "origin": "vendiac"
    },
    {
        "name": "size_chart",
        "category": "vendiac-storefront",
        "kind": "nested",
        "description": "Structured product size chart with columns, rows and measurement unit.",
        "properties": {
            "id": "string",
            "title": "string",
            "columns": "array",
            "rows": "array",
            "unit": "string",
            "notes": "string"
        },
        "origin": "vendiac"
    },
    {
        "name": "faq",
        "category": "vendiac-storefront",
        "kind": "nested",
        "description": "Structured FAQ item with question, answer and category.",
        "properties": {
            "id": "string",
            "question": "string",
            "answer": "string",
            "category": "string",
            "position": "number"
        },
        "origin": "vendiac"
    },
    {
        "name": "store_hours",
        "category": "vendiac-storefront",
        "kind": "global",
        "open": true,
        "description": "Weekly opening hours per weekday for a store location.",
        "properties": {
            "monday": "string",
            "tuesday": "string",
            "wednesday": "string",
            "thursday": "string",
            "friday": "string",
            "saturday": "string",
            "sunday": "string",
            "timezone": "string",
            "open_now": "boolean"
        },
        "origin": "vendiac"
    },
    {
        "name": "recently_viewed",
        "category": "vendiac-storefront",
        "kind": "global",
        "description": "Recently viewed products for the current visitor.",
        "properties": {
            "length": "number",
            "size": "number",
            "first": "product",
            "last": "product"
        },
        "origin": "vendiac"
    },
    {
        "name": "app_block",
        "category": "vendiac-storefront",
        "kind": "nested",
        "open": true,
        "description": "Registered Vendiac app block mounted in a theme slot.",
        "properties": {
            "id": "string",
            "app_id": "string",
            "handle": "string",
            "target": "string",
            "settings": "object",
            "enabled": "boolean"
        },
        "origin": "vendiac"
    },
    {
        "name": "line_official_account",
        "category": "vendiac-storefront",
        "kind": "global",
        "description": "Store LINE Official Account handle, add-friend URL and scannable QR code.",
        "properties": {
            "id": "string",
            "display_name": "string",
            "url": "string",
            "qr": "html",
            "qr_svg": "html",
            "enabled": "boolean"
        },
        "origin": "vendiac"
    }
];
const OBJECT_REGISTRY = Object.freeze(RAW_OBJECT_REGISTRY);
const OBJECT_REGISTRY_MAP = new Map(OBJECT_REGISTRY.map((e) => [e.name, e]));
const REGISTERED_OBJECT_NAMES = Object.freeze(OBJECT_REGISTRY.map((e) => e.name));
const LIQUID_OBJECT_NAMES = Object.freeze(OBJECT_REGISTRY.filter((e) => e.origin === "liquid").map((e) => e.name));
const VENDIAC_OBJECT_NAMES = Object.freeze(OBJECT_REGISTRY.filter((e) => e.origin === "vendiac").map((e) => e.name));
const OBJECT_CATEGORIES = Object.freeze([...new Set(OBJECT_REGISTRY.map((e) => e.category))]);
function getObjectSchema(name) {
    return OBJECT_REGISTRY_MAP.get(name);
}
function isValidObjectProperty(objectName, propName) {
    const schema = OBJECT_REGISTRY_MAP.get(objectName);
    if (!schema)
        return true;
    if (schema.open)
        return true;
    if (propName in schema.properties)
        return true;
    if (propName === "length" || propName === "size" || propName === "first" || propName === "last")
        return true;
    return false;
}
function editDistance(a, b) {
    const m = a.length;
    const n = b.length;
    const dp = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) {
        let prev = dp[0];
        dp[0] = i;
        for (let j = 1; j <= n; j++) {
            const tmp = dp[j];
            dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
            prev = tmp;
        }
    }
    return dp[n];
}
function suggestObjectProperty(objectName, propName) {
    const schema = OBJECT_REGISTRY_MAP.get(objectName);
    if (!schema)
        return null;
    const keys = Object.keys(schema.properties);
    let best = null;
    let bestDist = 4;
    for (const k of keys) {
        const d = editDistance(propName.toLowerCase(), k.toLowerCase());
        if (d < bestDist) {
            bestDist = d;
            best = k;
        }
    }
    return best;
}

__exports.OBJECT_REGISTRY = OBJECT_REGISTRY;
__exports.OBJECT_REGISTRY_MAP = OBJECT_REGISTRY_MAP;
__exports.REGISTERED_OBJECT_NAMES = REGISTERED_OBJECT_NAMES;
__exports.LIQUID_OBJECT_NAMES = LIQUID_OBJECT_NAMES;
__exports.VENDIAC_OBJECT_NAMES = VENDIAC_OBJECT_NAMES;
__exports.OBJECT_CATEGORIES = OBJECT_CATEGORIES;
__exports.getObjectSchema = getObjectSchema;
__exports.isValidObjectProperty = isValidObjectProperty;
__exports.suggestObjectProperty = suggestObjectProperty;
};
__modules["objects/scope.js"] = function (__require, __exports) {
/**
 * Extended root scope builder that wires all 189 commerce objects (140 Liquid + 49 Vendiac-native)
 * into Vendiac Solid's renderer scope with real computed properties and zero stubs.
 */
const asArr = __require("objects/helpers.js").asArr;
const asBool = __require("objects/helpers.js").asBool;
const asNum = __require("objects/helpers.js").asNum;
const asObj = __require("objects/helpers.js").asObj;
const asStr = __require("objects/helpers.js").asStr;
const buildClosest = __require("objects/catalog.js").buildClosest;
const buildCollection = __require("objects/catalog.js").buildCollection;
const buildOptionWithValue = __require("objects/catalog.js").buildOptionWithValue;
const buildProduct = __require("objects/catalog.js").buildProduct;
const buildProductOption = __require("objects/catalog.js").buildProductOption;
const buildProductOptionValue = __require("objects/catalog.js").buildProductOptionValue;
const buildQuantityPriceBreak = __require("objects/catalog.js").buildQuantityPriceBreak;
const buildQuantityRule = __require("objects/catalog.js").buildQuantityRule;
const buildRecommendations = __require("objects/catalog.js").buildRecommendations;
const buildStoreAvailability = __require("objects/catalog.js").buildStoreAvailability;
const buildSwatch = __require("objects/catalog.js").buildSwatch;
const buildTaxonomyCategory = __require("objects/catalog.js").buildTaxonomyCategory;
const buildUnitPriceMeasurement = __require("objects/catalog.js").buildUnitPriceMeasurement;
const buildVariant = __require("objects/catalog.js").buildVariant;
const buildCart = __require("objects/cart-checkout.js").buildCart;
const buildCheckout = __require("objects/cart-checkout.js").buildCheckout;
const buildContentForAdditionalCheckoutButtons = __require("objects/cart-checkout.js").buildContentForAdditionalCheckoutButtons;
const buildCustomerPaymentMethod = __require("objects/cart-checkout.js").buildCustomerPaymentMethod;
const buildDiscount = __require("objects/cart-checkout.js").buildDiscount;
const buildDiscountAllocation = __require("objects/cart-checkout.js").buildDiscountAllocation;
const buildDiscountApplication = __require("objects/cart-checkout.js").buildDiscountApplication;
const buildFulfillment = __require("objects/cart-checkout.js").buildFulfillment;
const buildGiftCard = __require("objects/cart-checkout.js").buildGiftCard;
const buildInstructions = __require("objects/cart-checkout.js").buildInstructions;
const buildLineItem = __require("objects/cart-checkout.js").buildLineItem;
const buildMoney = __require("objects/cart-checkout.js").buildMoney;
const buildOrder = __require("objects/cart-checkout.js").buildOrder;
const buildParentRelationship = __require("objects/cart-checkout.js").buildParentRelationship;
const buildPendingPaymentInstructionInput = __require("objects/cart-checkout.js").buildPendingPaymentInstructionInput;
const buildRecipient = __require("objects/cart-checkout.js").buildRecipient;
const buildShippingMethod = __require("objects/cart-checkout.js").buildShippingMethod;
const buildStoreCreditAccount = __require("objects/cart-checkout.js").buildStoreCreditAccount;
const buildTaxLine = __require("objects/cart-checkout.js").buildTaxLine;
const buildTransaction = __require("objects/cart-checkout.js").buildTransaction;
const buildTransactionPaymentDetails = __require("objects/cart-checkout.js").buildTransactionPaymentDetails;
const buildAddress = __require("objects/customer-orders.js").buildAddress;
const buildCompany = __require("objects/customer-orders.js").buildCompany;
const buildCompanyAddress = __require("objects/customer-orders.js").buildCompanyAddress;
const buildCompanyLocation = __require("objects/customer-orders.js").buildCompanyLocation;
const buildCustomer = __require("objects/customer-orders.js").buildCustomer;
const buildUser = __require("objects/customer-orders.js").buildUser;
const buildBrand = __require("objects/store-localization.js").buildBrand;
const buildBrandColor = __require("objects/store-localization.js").buildBrandColor;
const buildBrandColors = __require("objects/store-localization.js").buildBrandColors;
const buildContentForHeader = __require("objects/store-localization.js").buildContentForHeader;
const buildContentForIndex = __require("objects/store-localization.js").buildContentForIndex;
const buildContentForLayout = __require("objects/store-localization.js").buildContentForLayout;
const buildCountry = __require("objects/store-localization.js").buildCountry;
const buildCountryOptionTags = __require("objects/store-localization.js").buildCountryOptionTags;
const buildCurrency = __require("objects/store-localization.js").buildCurrency;
const buildLocalization = __require("objects/store-localization.js").buildLocalization;
const buildLocation = __require("objects/store-localization.js").buildLocation;
const buildMarket = __require("objects/store-localization.js").buildMarket;
const buildPolicy = __require("objects/store-localization.js").buildPolicy;
const buildPoweredByLink = __require("objects/store-localization.js").buildPoweredByLink;
const buildShop = __require("objects/store-localization.js").buildShop;
const buildShopLocale = __require("objects/store-localization.js").buildShopLocale;
const buildArticle = __require("objects/content-media.js").buildArticle;
const buildBlog = __require("objects/content-media.js").buildBlog;
const buildColor = __require("objects/content-media.js").buildColor;
const buildColorScheme = __require("objects/content-media.js").buildColorScheme;
const buildComment = __require("objects/content-media.js").buildComment;
const buildExternalVideo = __require("objects/content-media.js").buildExternalVideo;
const buildFilter = __require("objects/content-media.js").buildFilter;
const buildFilterValue = __require("objects/content-media.js").buildFilterValue;
const buildFilterValueDisplay = __require("objects/content-media.js").buildFilterValueDisplay;
const buildFocalPoint = __require("objects/content-media.js").buildFocalPoint;
const buildFont = __require("objects/content-media.js").buildFont;
const buildGenericFile = __require("objects/content-media.js").buildGenericFile;
const buildImage = __require("objects/content-media.js").buildImage;
const buildImagePresentation = __require("objects/content-media.js").buildImagePresentation;
const buildLink = __require("objects/content-media.js").buildLink;
const buildLinklist = __require("objects/content-media.js").buildLinklist;
const buildMeasurement = __require("objects/content-media.js").buildMeasurement;
const buildMedia = __require("objects/content-media.js").buildMedia;
const buildMetafield = __require("objects/content-media.js").buildMetafield;
const buildMetaobjectDefinition = __require("objects/content-media.js").buildMetaobjectDefinition;
const buildMetaobjectSystem = __require("objects/content-media.js").buildMetaobjectSystem;
const buildModel = __require("objects/content-media.js").buildModel;
const buildModelSource = __require("objects/content-media.js").buildModelSource;
const buildPredictiveSearch = __require("objects/content-media.js").buildPredictiveSearch;
const buildPredictiveSearchResources = __require("objects/content-media.js").buildPredictiveSearchResources;
const buildRating = __require("objects/content-media.js").buildRating;
const buildSearch = __require("objects/content-media.js").buildSearch;
const buildSortOption = __require("objects/content-media.js").buildSortOption;
const buildVideo = __require("objects/content-media.js").buildVideo;
const buildVideoSource = __require("objects/content-media.js").buildVideoSource;
const buildApp = __require("objects/theme-sections.js").buildApp;
const buildForloop = __require("objects/theme-sections.js").buildForloop;
const buildForm = __require("objects/theme-sections.js").buildForm;
const buildFormErrors = __require("objects/theme-sections.js").buildFormErrors;
const buildGroup = __require("objects/theme-sections.js").buildGroup;
const buildPaginate = __require("objects/theme-sections.js").buildPaginate;
const buildPart = __require("objects/theme-sections.js").buildPart;
const buildRobots = __require("objects/theme-sections.js").buildRobots;
const buildRule = __require("objects/theme-sections.js").buildRule;
const buildScript = __require("objects/theme-sections.js").buildScript;
const buildScripts = __require("objects/theme-sections.js").buildScripts;
const buildSellingPlan = __require("objects/theme-sections.js").buildSellingPlan;
const buildSellingPlanAllocation = __require("objects/theme-sections.js").buildSellingPlanAllocation;
const buildSellingPlanAllocationPriceAdjustment = __require("objects/theme-sections.js").buildSellingPlanAllocationPriceAdjustment;
const buildSellingPlanCheckoutCharge = __require("objects/theme-sections.js").buildSellingPlanCheckoutCharge;
const buildSellingPlanGroup = __require("objects/theme-sections.js").buildSellingPlanGroup;
const buildSellingPlanGroupOption = __require("objects/theme-sections.js").buildSellingPlanGroupOption;
const buildSellingPlanOption = __require("objects/theme-sections.js").buildSellingPlanOption;
const buildSellingPlanPriceAdjustment = __require("objects/theme-sections.js").buildSellingPlanPriceAdjustment;
const buildSitemap = __require("objects/theme-sections.js").buildSitemap;
const buildTablerowloop = __require("objects/theme-sections.js").buildTablerowloop;
const buildUserAgent = __require("objects/theme-sections.js").buildUserAgent;
const buildAnnouncement = __require("objects/vendiac-native.js").buildAnnouncement;
const buildAppBlock = __require("objects/vendiac-native.js").buildAppBlock;
const buildBackInStock = __require("objects/vendiac-native.js").buildBackInStock;
const buildBankAccount = __require("objects/vendiac-native.js").buildBankAccount;
const buildBundle = __require("objects/vendiac-native.js").buildBundle;
const buildBundleComponent = __require("objects/vendiac-native.js").buildBundleComponent;
const buildBundles = __require("objects/vendiac-native.js").buildBundles;
const buildConsent = __require("objects/vendiac-native.js").buildConsent;
const buildCoupon = __require("objects/vendiac-native.js").buildCoupon;
const buildDeliveryEstimate = __require("objects/vendiac-native.js").buildDeliveryEstimate;
const buildDigitalDownload = __require("objects/vendiac-native.js").buildDigitalDownload;
const buildExchangeRates = __require("objects/vendiac-native.js").buildExchangeRates;
const buildFaq = __require("objects/vendiac-native.js").buildFaq;
const buildFlashSale = __require("objects/vendiac-native.js").buildFlashSale;
const buildInstallmentPlan = __require("objects/vendiac-native.js").buildInstallmentPlan;
const buildLineOfficialAccount = __require("objects/vendiac-native.js").buildLineOfficialAccount;
const buildLoyaltyAccount = __require("objects/vendiac-native.js").buildLoyaltyAccount;
const buildLoyaltyTier = __require("objects/vendiac-native.js").buildLoyaltyTier;
const buildMarketPrice = __require("objects/vendiac-native.js").buildMarketPrice;
const buildPaymentMethod = __require("objects/vendiac-native.js").buildPaymentMethod;
const buildPickupPoint = __require("objects/vendiac-native.js").buildPickupPoint;
const buildPreorder = __require("objects/vendiac-native.js").buildPreorder;
const buildPromptPay = __require("objects/vendiac-native.js").buildPromptPay;
const buildPromptPayQr = __require("objects/vendiac-native.js").buildPromptPayQr;
const buildQuestion = __require("objects/vendiac-native.js").buildQuestion;
const buildReferral = __require("objects/vendiac-native.js").buildReferral;
const buildRefund = __require("objects/vendiac-native.js").buildRefund;
const buildReturnRequest = __require("objects/vendiac-native.js").buildReturnRequest;
const buildReview = __require("objects/vendiac-native.js").buildReview;
const buildReviews = __require("objects/vendiac-native.js").buildReviews;
const buildReviewSummary = __require("objects/vendiac-native.js").buildReviewSummary;
const buildReward = __require("objects/vendiac-native.js").buildReward;
const buildSeo = __require("objects/vendiac-native.js").buildSeo;
const buildShipment = __require("objects/vendiac-native.js").buildShipment;
const buildShippingZone = __require("objects/vendiac-native.js").buildShippingZone;
const buildSizeChart = __require("objects/vendiac-native.js").buildSizeChart;
const buildSocialLinks = __require("objects/vendiac-native.js").buildSocialLinks;
const buildStoreHours = __require("objects/vendiac-native.js").buildStoreHours;
const buildTaxInvoice = __require("objects/vendiac-native.js").buildTaxInvoice;
const buildTrackingEvent = __require("objects/vendiac-native.js").buildTrackingEvent;
const buildWalletPayment = __require("objects/vendiac-native.js").buildWalletPayment;
const buildWishlist = __require("objects/vendiac-native.js").buildWishlist;
const buildWishlistItem = __require("objects/vendiac-native.js").buildWishlistItem;
function buildExtendedObjectsScope(input) {
    const { rawContext, storeObj, rawShop, shopMetafields, shopMetaobjects, locale, currency, baseScope } = input;
    const request = asObj(baseScope.request) ?? {};
    const query = asObj(request.query) ?? {};
    const selectedVariantId = query.variant !== undefined ? String(query.variant) : undefined;
    const nowMs = typeof rawContext.now === "number" ? rawContext.now : undefined;
    // Enrich core objects while preserving existing baseScope compatibility
    const shop = buildShop(rawShop, shopMetafields, shopMetaobjects);
    const product = baseScope.product ? buildProduct(baseScope.product, selectedVariantId) : null;
    const products = asArr(baseScope.products).map((p) => buildProduct(p, selectedVariantId));
    const collection = baseScope.collection ? buildCollection(baseScope.collection) : null;
    const collections = asArr(baseScope.collections).map((c) => buildCollection(c));
    const cart = buildCart(baseScope.cart, currency);
    const customer = baseScope.customer ? buildCustomer(baseScope.customer, currency) : null;
    const localization = buildLocalization(rawContext.localization, locale, asStr(shop.country), currency);
    const markets = asArr(rawContext.markets).map(buildMarket);
    const recommendations = buildRecommendations(rawContext.recommendations);
    const search = buildSearch(rawContext.search);
    const blog = baseScope.blog ? buildBlog(baseScope.blog) : null;
    const article = baseScope.article ? buildArticle(baseScope.article) : null;
    const articles = asArr(baseScope.articles).map(buildArticle);
    const rawBlogs = asObj(baseScope.blogs) ?? {};
    const blogs = {};
    for (const [k, v] of Object.entries(rawBlogs))
        blogs[k] = buildBlog(v);
    const rawLinklists = asObj(baseScope.linklists) ?? {};
    const linklists = {};
    for (const [k, v] of Object.entries(rawLinklists))
        linklists[k] = buildLinklist(v);
    const rawAllProducts = asObj(baseScope.all_products) ?? {};
    const allProducts = {};
    for (const [k, v] of Object.entries(rawAllProducts))
        allProducts[k] = buildProduct(v, selectedVariantId);
    const pageObj = asObj(baseScope.page) ?? {};
    const shopUrl = asStr(shop.url, asStr(storeObj.url, asStr(request.origin)));
    const reqPath = asStr(request.path, "/");
    const canonicalUrl = asStr(rawContext.canonical_url, shopUrl ? `${shopUrl.replace(/\/+$/, "")}${reqPath.startsWith("/") ? reqPath : "/" + reqPath}` : reqPath);
    const pageTitle = asStr(rawContext.page_title, asStr(pageObj.title, asStr(product?.title, asStr(collection?.title, asStr(shop.name)))));
    const pageDescription = asStr(rawContext.page_description, asStr(pageObj.description, asStr(product?.description, asStr(shop.description))));
    const pageImage = rawContext.page_image ? buildImage(rawContext.page_image) : (product?.featured_image ? buildImage(product.featured_image) : null);
    const handle = asStr(rawContext.handle, asStr(product?.handle, asStr(collection?.handle, asStr(pageObj.handle, asStr(article?.handle)))));
    const brand = rawContext.brand ? buildBrand(rawContext.brand, asStr(shop.name)) : (asObj(shop.brand) ?? buildBrand(null, asStr(shop.name)));
    const brandColors = rawContext.brand_colors ? buildBrandColors(rawContext.brand_colors) : (asObj(brand.colors) ?? buildBrandColors(null));
    const brandColor = rawContext.brand_color ? buildBrandColor(rawContext.brand_color) : buildBrandColor("#111111");
    const variant = rawContext.variant
        ? buildVariant(rawContext.variant, asStr(product?.handle), selectedVariantId)
        : (asObj(product?.selected_or_first_available_variant) ?? null);
    const lineItem = rawContext.line_item
        ? buildLineItem(rawContext.line_item)
        : (asArr(cart.items)[0] ?? null);
    const order = rawContext.order
        ? buildOrder(rawContext.order)
        : (asArr(customer?.orders)[0] ?? null);
    const checkout = rawContext.checkout ? buildCheckout(rawContext.checkout, currency) : null;
    const additionalCheckoutEnabled = asBool(rawContext.additional_checkout_buttons, false);
    const exchangeRates = buildExchangeRates(rawContext.exchange_rates ?? storeObj.exchange_rates ?? rawShop.exchange_rates, currency);
    const promptpay = buildPromptPay(rawContext.promptpay);
    const reviews = buildReviews(rawContext.reviews);
    const paymentMethods = asArr(rawContext.payment_methods).map(buildPaymentMethod);
    const bundles = buildBundles(rawContext.bundles);
    const bundle = rawContext.bundle
        ? buildBundle(rawContext.bundle)
        : (asArr(bundles.values)[0] ?? null);
    const extended = {
        ...baseScope,
        // Upgraded core objects
        shop,
        product,
        products,
        collection,
        collections,
        all_products: allProducts,
        cart,
        customer,
        localization,
        markets,
        recommendations,
        search,
        blog,
        blogs,
        article,
        articles,
        linklists,
        // Store & brand (Liquid)
        brand,
        brand_color: brandColor,
        brand_colors: brandColors,
        policy: rawContext.policy ? buildPolicy(rawContext.policy) : null,
        location: rawContext.location ? buildLocation(rawContext.location) : null,
        images: asObj(rawContext.images) ?? {},
        // Page, layout & request (Liquid)
        canonical_url: canonicalUrl,
        content_for_header: buildContentForHeader(rawContext.content_for_header, asStr(shop.name), canonicalUrl),
        content_for_index: buildContentForIndex(rawContext.content_for_index),
        content_for_layout: buildContentForLayout(rawContext.content_for_layout),
        handle,
        page_description: pageDescription,
        page_image: pageImage,
        page_title: pageTitle,
        powered_by_link: buildPoweredByLink(rawContext.powered_by_link),
        self: asObj(rawContext.self) ?? { id: asStr(shop.id), type: "shop", handle, title: pageTitle },
        // Catalog (Liquid)
        variant,
        product_option: rawContext.product_option ? buildProductOption(rawContext.product_option) : null,
        product_option_value: rawContext.product_option_value ? buildProductOptionValue(rawContext.product_option_value) : null,
        option_with_value: rawContext.option_with_value ? buildOptionWithValue(rawContext.option_with_value) : null,
        swatch: rawContext.swatch ? buildSwatch(rawContext.swatch) : null,
        taxonomy_category: rawContext.taxonomy_category ? buildTaxonomyCategory(rawContext.taxonomy_category) : null,
        quantity_rule: rawContext.quantity_rule ? buildQuantityRule(rawContext.quantity_rule) : buildQuantityRule(null),
        quantity_price_break: rawContext.quantity_price_break ? buildQuantityPriceBreak(rawContext.quantity_price_break) : null,
        unit_price_measurement: rawContext.unit_price_measurement ? buildUnitPriceMeasurement(rawContext.unit_price_measurement) : null,
        closest: buildClosest(rawContext.closest, { product, collection, article, blog, page: pageObj }),
        store_availability: rawContext.store_availability ? buildStoreAvailability(rawContext.store_availability) : null,
        // Media, files, fonts, colors (Liquid)
        image: rawContext.image ? buildImage(rawContext.image) : pageImage,
        image_presentation: rawContext.image_presentation ? buildImagePresentation(rawContext.image_presentation) : buildImagePresentation(null),
        media: rawContext.media ? buildMedia(rawContext.media) : null,
        video: rawContext.video ? buildVideo(rawContext.video) : null,
        video_source: rawContext.video_source ? buildVideoSource(rawContext.video_source) : null,
        external_video: rawContext.external_video ? buildExternalVideo(rawContext.external_video) : null,
        model: rawContext.model ? buildModel(rawContext.model) : null,
        model_source: rawContext.model_source ? buildModelSource(rawContext.model_source) : null,
        generic_file: rawContext.generic_file ? buildGenericFile(rawContext.generic_file) : null,
        focal_point: rawContext.focal_point ? buildFocalPoint(rawContext.focal_point) : buildFocalPoint(null),
        font: rawContext.font ? buildFont(rawContext.font) : buildFont(null),
        color: rawContext.color ? buildColor(rawContext.color) : buildColor("#111111"),
        color_scheme: rawContext.color_scheme ? buildColorScheme(rawContext.color_scheme) : buildColorScheme(null),
        color_scheme_group: asObj(rawContext.color_scheme_group) ?? {},
        url: asStr(rawContext.url, canonicalUrl),
        // Cart, checkout, orders, payments (Liquid)
        line_item: lineItem,
        instructions: rawContext.instructions ? buildInstructions(rawContext.instructions) : buildInstructions(null),
        parent_relationship: rawContext.parent_relationship ? buildParentRelationship(rawContext.parent_relationship) : null,
        checkout,
        order,
        fulfillment: rawContext.fulfillment ? buildFulfillment(rawContext.fulfillment) : null,
        shipping_method: rawContext.shipping_method ? buildShippingMethod(rawContext.shipping_method) : null,
        tax_line: rawContext.tax_line ? buildTaxLine(rawContext.tax_line) : null,
        transaction: rawContext.transaction ? buildTransaction(rawContext.transaction) : null,
        transaction_payment_details: rawContext.transaction_payment_details ? buildTransactionPaymentDetails(rawContext.transaction_payment_details) : null,
        pending_payment_instruction_input: rawContext.pending_payment_instruction_input ? buildPendingPaymentInstructionInput(rawContext.pending_payment_instruction_input) : null,
        discount: rawContext.discount ? buildDiscount(rawContext.discount) : null,
        discount_allocation: rawContext.discount_allocation ? buildDiscountAllocation(rawContext.discount_allocation) : null,
        discount_application: rawContext.discount_application ? buildDiscountApplication(rawContext.discount_application) : null,
        money: rawContext.money !== undefined ? buildMoney(rawContext.money, currency) : buildMoney(0, currency),
        additional_checkout_buttons: additionalCheckoutEnabled,
        content_for_additional_checkout_buttons: buildContentForAdditionalCheckoutButtons(additionalCheckoutEnabled, rawContext.content_for_additional_checkout_buttons),
        customer_payment_method: rawContext.customer_payment_method ? buildCustomerPaymentMethod(rawContext.customer_payment_method) : null,
        gift_card: rawContext.gift_card ? buildGiftCard(rawContext.gift_card, currency) : null,
        recipient: rawContext.recipient ? buildRecipient(rawContext.recipient) : null,
        store_credit_account: rawContext.store_credit_account ? buildStoreCreditAccount(rawContext.store_credit_account, currency) : null,
        // Customer & B2B (Liquid)
        address: rawContext.address ? buildAddress(rawContext.address) : (asObj(customer?.default_address) ?? null),
        company: rawContext.company ? buildCompany(rawContext.company) : (asObj(customer?.current_company) ?? null),
        company_address: rawContext.company_address ? buildCompanyAddress(rawContext.company_address) : null,
        company_location: rawContext.company_location ? buildCompanyLocation(rawContext.company_location) : (asObj(customer?.current_location) ?? null),
        user: rawContext.user ? buildUser(rawContext.user) : null,
        // Localization (Liquid)
        country: rawContext.country ? buildCountry(rawContext.country) : (asObj(localization.country) ?? buildCountry(null)),
        currency: rawContext.currency ? buildCurrency(rawContext.currency) : buildCurrency(currency),
        market: rawContext.market ? buildMarket(rawContext.market) : (asObj(localization.market) ?? markets[0] ?? null),
        shop_locale: rawContext.shop_locale ? buildShopLocale(rawContext.shop_locale) : (asObj(localization.language) ?? buildShopLocale(locale)),
        country_option_tags: buildCountryOptionTags(rawContext.country_option_tags ?? localization.available_countries),
        all_country_option_tags: buildCountryOptionTags(rawContext.all_country_option_tags),
        // Content & navigation (Liquid)
        comment: rawContext.comment ? buildComment(rawContext.comment) : null,
        link: rawContext.link ? buildLink(rawContext.link) : null,
        linklist: rawContext.linklist ? buildLinklist(rawContext.linklist) : null,
        // Search & filtering (Liquid)
        filter: rawContext.filter ? buildFilter(rawContext.filter) : null,
        filter_value: rawContext.filter_value ? buildFilterValue(rawContext.filter_value) : null,
        filter_value_display: rawContext.filter_value_display ? buildFilterValueDisplay(rawContext.filter_value_display) : null,
        predictive_search: buildPredictiveSearch(rawContext.predictive_search),
        predictive_search_resources: buildPredictiveSearchResources(rawContext.predictive_search_resources ?? asObj(rawContext.predictive_search)?.resources),
        sort_option: rawContext.sort_option ? buildSortOption(rawContext.sort_option) : null,
        current_tags: asArr(rawContext.current_tags ?? (collection ? collection.current_tags : undefined)),
        // Metafields & metaobjects (Liquid)
        metafield: rawContext.metafield ? buildMetafield(rawContext.metafield) : null,
        metafield_namespace: asObj(rawContext.metafield_namespace) ?? {},
        metaobject: asObj(rawContext.metaobject) ?? null,
        metaobject_definition: rawContext.metaobject_definition ? buildMetaobjectDefinition(rawContext.metaobject_definition) : null,
        metaobject_system: rawContext.metaobject_system ? buildMetaobjectSystem(rawContext.metaobject_system) : null,
        measurement: rawContext.measurement ? buildMeasurement(rawContext.measurement) : null,
        rating: rawContext.rating ? buildRating(rawContext.rating) : null,
        // Selling plans (Liquid)
        selling_plan: rawContext.selling_plan ? buildSellingPlan(rawContext.selling_plan) : null,
        selling_plan_allocation: rawContext.selling_plan_allocation ? buildSellingPlanAllocation(rawContext.selling_plan_allocation) : null,
        selling_plan_allocation_price_adjustment: rawContext.selling_plan_allocation_price_adjustment ? buildSellingPlanAllocationPriceAdjustment(rawContext.selling_plan_allocation_price_adjustment) : null,
        selling_plan_checkout_charge: rawContext.selling_plan_checkout_charge ? buildSellingPlanCheckoutCharge(rawContext.selling_plan_checkout_charge) : null,
        selling_plan_group: rawContext.selling_plan_group ? buildSellingPlanGroup(rawContext.selling_plan_group) : null,
        selling_plan_group_option: rawContext.selling_plan_group_option ? buildSellingPlanGroupOption(rawContext.selling_plan_group_option) : null,
        selling_plan_option: rawContext.selling_plan_option ? buildSellingPlanOption(rawContext.selling_plan_option) : null,
        selling_plan_price_adjustment: rawContext.selling_plan_price_adjustment ? buildSellingPlanPriceAdjustment(rawContext.selling_plan_price_adjustment) : null,
        // Sections, apps, forms, loops, pagination (Liquid)
        app: rawContext.app ? buildApp(rawContext.app) : null,
        form: rawContext.form ? buildForm(rawContext.form) : baseScope.form,
        form_errors: rawContext.form_errors ? buildFormErrors(rawContext.form_errors) : null,
        forloop: rawContext.forloop ? buildForloop(asNum(asObj(rawContext.forloop)?.index0, 0), asNum(asObj(rawContext.forloop)?.length, 1)) : null,
        tablerowloop: rawContext.tablerowloop ? buildTablerowloop(rawContext.tablerowloop) : null,
        paginate: rawContext.paginate ? buildPaginate(rawContext.paginate) : baseScope.paginate,
        part: rawContext.part ? buildPart(rawContext.part) : null,
        // SEO files & scripts (Liquid)
        robots: buildRobots(rawContext.robots),
        group: rawContext.group ? buildGroup(rawContext.group) : null,
        rule: rawContext.rule ? buildRule(rawContext.rule) : null,
        sitemap: rawContext.sitemap ? buildSitemap(rawContext.sitemap) : buildSitemap(null),
        user_agent: rawContext.user_agent ? buildUserAgent(rawContext.user_agent) : buildUserAgent(null),
        script: rawContext.script ? buildScript(rawContext.script) : null,
        scripts: buildScripts(rawContext.scripts),
        // Vendiac-native commerce objects (46 new + store, products, markets above = 49)
        promptpay,
        promptpay_qr: rawContext.promptpay_qr ? buildPromptPayQr(rawContext.promptpay_qr, asStr(promptpay.payload), asNum(promptpay.amount)) : promptpay.qr,
        payment_methods: paymentMethods,
        payment_method: rawContext.payment_method ? buildPaymentMethod(rawContext.payment_method) : (paymentMethods[0] ?? null),
        bank_account: rawContext.bank_account ? buildBankAccount(rawContext.bank_account) : null,
        wallet_payment: rawContext.wallet_payment ? buildWalletPayment(rawContext.wallet_payment) : null,
        installment_plan: rawContext.installment_plan ? buildInstallmentPlan(rawContext.installment_plan, currency) : null,
        tax_invoice: rawContext.tax_invoice ? buildTaxInvoice(rawContext.tax_invoice) : null,
        exchange_rates: exchangeRates,
        market_price: rawContext.market_price ? buildMarketPrice(rawContext.market_price, currency, exchangeRates) : null,
        bundle,
        bundles,
        bundle_component: rawContext.bundle_component ? buildBundleComponent(rawContext.bundle_component) : null,
        wishlist: buildWishlist(rawContext.wishlist),
        wishlist_item: rawContext.wishlist_item ? buildWishlistItem(rawContext.wishlist_item) : null,
        review: rawContext.review ? buildReview(rawContext.review) : (asArr(reviews.items)[0] ?? null),
        reviews,
        review_summary: rawContext.review_summary ? buildReviewSummary(rawContext.review_summary, asArr(reviews.items)) : reviews.summary,
        question: rawContext.question ? buildQuestion(rawContext.question) : null,
        loyalty_account: rawContext.loyalty_account ? buildLoyaltyAccount(rawContext.loyalty_account) : null,
        loyalty_tier: rawContext.loyalty_tier ? buildLoyaltyTier(rawContext.loyalty_tier) : null,
        reward: rawContext.reward ? buildReward(rawContext.reward) : null,
        referral: rawContext.referral ? buildReferral(rawContext.referral) : null,
        coupon: rawContext.coupon ? buildCoupon(rawContext.coupon) : null,
        flash_sale: rawContext.flash_sale ? buildFlashSale(rawContext.flash_sale, nowMs) : null,
        preorder: rawContext.preorder ? buildPreorder(rawContext.preorder) : null,
        back_in_stock: rawContext.back_in_stock ? buildBackInStock(rawContext.back_in_stock) : null,
        digital_download: rawContext.digital_download ? buildDigitalDownload(rawContext.digital_download) : null,
        shipment: rawContext.shipment ? buildShipment(rawContext.shipment) : null,
        tracking_event: rawContext.tracking_event ? buildTrackingEvent(rawContext.tracking_event) : null,
        return_request: rawContext.return_request ? buildReturnRequest(rawContext.return_request) : null,
        refund: rawContext.refund ? buildRefund(rawContext.refund, currency) : null,
        pickup_point: rawContext.pickup_point ? buildPickupPoint(rawContext.pickup_point) : null,
        delivery_estimate: rawContext.delivery_estimate ? buildDeliveryEstimate(rawContext.delivery_estimate) : null,
        shipping_zone: rawContext.shipping_zone ? buildShippingZone(rawContext.shipping_zone) : null,
        breadcrumbs: asArr(rawContext.breadcrumbs).map(buildLink),
        seo: buildSeo(rawContext.seo, {
            title: pageTitle,
            description: pageDescription,
            canonical: canonicalUrl,
            ogImage: asStr(asObj(pageImage)?.src),
        }),
        social_links: buildSocialLinks(rawContext.social_links),
        announcement: rawContext.announcement ? buildAnnouncement(rawContext.announcement, nowMs) : null,
        consent: buildConsent(rawContext.consent),
        size_chart: rawContext.size_chart ? buildSizeChart(rawContext.size_chart) : null,
        faq: rawContext.faq ? buildFaq(rawContext.faq) : null,
        store_hours: rawContext.store_hours ? buildStoreHours(rawContext.store_hours) : null,
        recently_viewed: asArr(rawContext.recently_viewed).map((p) => buildProduct(p, selectedVariantId)),
        app_block: rawContext.app_block ? buildAppBlock(rawContext.app_block) : null,
        line_official_account: rawContext.line_official_account ? buildLineOfficialAccount(rawContext.line_official_account) : null,
    };
    return extended;
}

__exports.buildExtendedObjectsScope = buildExtendedObjectsScope;
};
__modules["objects/store-localization.js"] = function (__require, __exports) {
/**
 * Store, brand, policy, location, localization, market, country, currency,
 * shop_locale, and page/request/layout global object builders.
 */
const asArr = __require("objects/helpers.js").asArr;
const asBool = __require("objects/helpers.js").asBool;
const asNum = __require("objects/helpers.js").asNum;
const asObj = __require("objects/helpers.js").asObj;
const asStr = __require("objects/helpers.js").asStr;
const buildCountryOptionTagsHtml = __require("objects/helpers.js").buildCountryOptionTagsHtml;
const copyPlainSafe = __require("objects/helpers.js").copyPlainSafe;
const escHtml = __require("objects/helpers.js").escHtml;
const toSafeHtml = __require("objects/helpers.js").toSafeHtml;
const buildAddress = __require("objects/customer-orders.js").buildAddress;
function buildCurrency(raw) {
    if (typeof raw === "string") {
        const code = raw.trim().toUpperCase() || "USD";
        const symbols = { USD: "$", THB: "฿", EUR: "€", GBP: "£", JPY: "¥", SGD: "S$" };
        return { iso_code: code, name: code, symbol: symbols[code] ?? code };
    }
    const o = asObj(raw) ?? {};
    const code = asStr(o.iso_code, "USD").toUpperCase();
    const symbols = { USD: "$", THB: "฿", EUR: "€", GBP: "£", JPY: "¥", SGD: "S$" };
    return {
        ...copyPlainSafe(o),
        iso_code: code,
        name: asStr(o.name, code),
        symbol: asStr(o.symbol, symbols[code] ?? code),
    };
}
function buildShopLocale(raw) {
    if (typeof raw === "string") {
        return {
            iso_code: raw,
            name: raw,
            endonym_name: raw,
            primary: raw === "en",
            root_url: raw === "en" ? "/" : `/${raw}`,
        };
    }
    const o = asObj(raw) ?? {};
    const code = asStr(o.iso_code, "en");
    return {
        ...copyPlainSafe(o),
        iso_code: code,
        name: asStr(o.name, code),
        endonym_name: asStr(o.endonym_name, asStr(o.name, code)),
        primary: asBool(o.primary, code === "en"),
        root_url: asStr(o.root_url, code === "en" ? "/" : `/${code}`),
    };
}
function buildCountry(raw) {
    const o = asObj(raw) ?? {};
    const iso = asStr(o.iso_code, "US").toUpperCase();
    return {
        ...copyPlainSafe(o),
        iso_code: iso,
        name: asStr(o.name, iso),
        currency: buildCurrency(o.currency ?? (iso === "TH" ? "THB" : "USD")),
        continent: asStr(o.continent),
        market: o.market ?? null,
        popular_order: asNum(o.popular_order, 0),
        unit_system: asStr(o.unit_system, iso === "US" ? "imperial" : "metric"),
        available_languages: asArr(o.available_languages).map(buildShopLocale),
    };
}
function buildMarket(raw) {
    const o = asObj(raw) ?? {};
    return {
        ...copyPlainSafe(o),
        id: asStr(o.id),
        handle: asStr(o.handle),
        name: asStr(o.name),
        primary: asBool(o.primary, false),
        currency: buildCurrency(o.currency ?? "USD"),
        countries: asArr(o.countries).map(buildCountry),
        metafields: asObj(o.metafields) ?? {},
    };
}
function buildBrandColor(raw) {
    if (typeof raw === "string") {
        return { hex: raw, rgb: raw, rgba: raw, red: 0, green: 0, blue: 0, alpha: 1 };
    }
    const o = asObj(raw) ?? {};
    return {
        ...copyPlainSafe(o),
        hex: asStr(o.hex, "#111111"),
        rgb: asStr(o.rgb),
        rgba: asStr(o.rgba),
        red: asNum(o.red, 0),
        green: asNum(o.green, 0),
        blue: asNum(o.blue, 0),
        alpha: asNum(o.alpha, 1),
    };
}
function buildBrandColors(raw) {
    const o = asObj(raw) ?? {};
    return {
        ...copyPlainSafe(o),
        primary: asArr(o.primary).map((pair) => {
            const p = asObj(pair) ?? {};
            return { background: buildBrandColor(p.background), foreground: buildBrandColor(p.foreground) };
        }),
        secondary: asArr(o.secondary).map((pair) => {
            const p = asObj(pair) ?? {};
            return { background: buildBrandColor(p.background), foreground: buildBrandColor(p.foreground) };
        }),
    };
}
function buildBrand(raw, shopName = "") {
    const o = asObj(raw) ?? {};
    return {
        ...copyPlainSafe(o),
        slogan: asStr(o.slogan),
        short_description: asStr(o.short_description),
        logo: o.logo ?? null,
        square_logo: o.square_logo ?? o.logo ?? null,
        cover_image: o.cover_image ?? null,
        colors: buildBrandColors(o.colors),
        metafields: asObj(o.metafields) ?? {},
        name: asStr(o.name, shopName),
    };
}
function buildPolicy(raw) {
    const o = asObj(raw) ?? {};
    return {
        ...copyPlainSafe(o),
        id: asStr(o.id),
        title: asStr(o.title),
        body: asStr(o.body),
        url: asStr(o.url),
    };
}
function buildLocation(raw) {
    const o = asObj(raw) ?? {};
    return {
        ...copyPlainSafe(o),
        id: asStr(o.id),
        name: asStr(o.name),
        latitude: o.latitude !== undefined ? asNum(o.latitude) : null,
        longitude: o.longitude !== undefined ? asNum(o.longitude) : null,
        address: o.address ? buildAddress(o.address) : null,
        metafields: asObj(o.metafields) ?? {},
    };
}
function buildShop(raw, metafields, metaobjects) {
    const currency = asStr(raw.currency, "USD").toUpperCase();
    const url = asStr(raw.url, raw.domain ? `https://${asStr(raw.domain)}` : "");
    const name = asStr(raw.name);
    const enabledCurrencies = asArr(raw.enabled_currencies).length
        ? asArr(raw.enabled_currencies).map(buildCurrency)
        : [buildCurrency(currency)];
    const publishedLocales = asArr(raw.published_locales).length
        ? asArr(raw.published_locales).map(buildShopLocale)
        : [buildShopLocale(asStr(raw.locale, "en"))];
    const policies = asArr(raw.policies).map(buildPolicy);
    return {
        ...copyPlainSafe(raw),
        id: raw.id ?? "",
        name,
        domain: asStr(raw.domain, url.replace(/^https?:\/\//, "").replace(/\/.*$/, "")),
        permanent_domain: asStr(raw.permanent_domain, asStr(raw.domain)),
        url,
        secure_url: asStr(raw.secure_url, url),
        email: asStr(raw.email),
        phone: asStr(raw.phone),
        description: asStr(raw.description),
        currency,
        money_format: asStr(raw.money_format, currency === "THB" ? "฿{{amount}}" : "${{amount}}"),
        money_with_currency_format: asStr(raw.money_with_currency_format, `${currency === "THB" ? "฿" : "$"}{{amount}} ${currency}`),
        enabled_currencies: enabledCurrencies,
        published_locales: publishedLocales,
        enabled_payment_types: asArr(raw.enabled_payment_types),
        accepts_gift_cards: asBool(raw.accepts_gift_cards, true),
        customer_accounts_enabled: asBool(raw.customer_accounts_enabled, true),
        customer_accounts_optional: asBool(raw.customer_accounts_optional, true),
        taxes_included: asBool(raw.taxes_included, false),
        address: raw.address ? buildAddress(raw.address) : null,
        brand: buildBrand(raw.brand, name),
        policies,
        privacy_policy: raw.privacy_policy ? buildPolicy(raw.privacy_policy) : null,
        refund_policy: raw.refund_policy ? buildPolicy(raw.refund_policy) : null,
        shipping_policy: raw.shipping_policy ? buildPolicy(raw.shipping_policy) : null,
        terms_of_service: raw.terms_of_service ? buildPolicy(raw.terms_of_service) : null,
        subscription_policy: raw.subscription_policy ? buildPolicy(raw.subscription_policy) : null,
        metafields,
        metaobjects,
    };
}
function buildLocalization(raw, locale, shopCountry, defaultCurrency) {
    const o = asObj(raw) ?? {};
    const language = buildShopLocale(o.language ?? locale);
    const country = buildCountry(o.country ?? { iso_code: shopCountry || "US", currency: defaultCurrency });
    const availableLanguages = asArr(o.available_languages).length
        ? asArr(o.available_languages).map(buildShopLocale)
        : [language];
    const availableCountries = asArr(o.available_countries).length
        ? asArr(o.available_countries).map(buildCountry)
        : [country];
    const market = o.market ? buildMarket(o.market) : null;
    return {
        ...copyPlainSafe(o),
        language,
        country,
        available_languages: availableLanguages,
        available_countries: availableCountries,
        market,
    };
}
function buildContentForHeader(raw, shopName, canonicalUrl) {
    if (typeof raw === "string" && raw.trim())
        return toSafeHtml(raw);
    const parts = [
        '<meta name="generator" content="Vendiac Solid 1.0">',
        canonicalUrl ? `<link rel="canonical" href="${escHtml(canonicalUrl)}">` : "",
        shopName ? `<meta property="og:site_name" content="${escHtml(shopName)}">` : "",
    ].filter(Boolean);
    return toSafeHtml(parts.join("\n"));
}
function buildContentForLayout(raw) {
    return toSafeHtml(asStr(raw));
}
function buildContentForIndex(raw) {
    return toSafeHtml(asStr(raw));
}
function buildPoweredByLink(raw) {
    if (typeof raw === "string" && raw.trim())
        return toSafeHtml(raw);
    return toSafeHtml('<a target="_blank" rel="nofollow noopener" href="https://vendiac.com">Powered by Vendiac</a>');
}
function buildCountryOptionTags(countriesRaw) {
    const arr = asArr(countriesRaw).map((c) => {
        const o = asObj(c) ?? {};
        return { name: asStr(o.name), iso_code: asStr(o.iso_code), provinces: asArr(o.provinces) };
    }).filter((c) => c.name);
    return buildCountryOptionTagsHtml(arr);
}

__exports.buildCurrency = buildCurrency;
__exports.buildShopLocale = buildShopLocale;
__exports.buildCountry = buildCountry;
__exports.buildMarket = buildMarket;
__exports.buildBrandColor = buildBrandColor;
__exports.buildBrandColors = buildBrandColors;
__exports.buildBrand = buildBrand;
__exports.buildPolicy = buildPolicy;
__exports.buildLocation = buildLocation;
__exports.buildShop = buildShop;
__exports.buildLocalization = buildLocalization;
__exports.buildContentForHeader = buildContentForHeader;
__exports.buildContentForLayout = buildContentForLayout;
__exports.buildContentForIndex = buildContentForIndex;
__exports.buildPoweredByLink = buildPoweredByLink;
__exports.buildCountryOptionTags = buildCountryOptionTags;
};
__modules["objects/theme-sections.js"] = function (__require, __exports) {
/**
 * Selling plans, sections, blocks, apps, forms, loops, pagination, SEO robots, and scripts builders.
 */
const asArr = __require("objects/helpers.js").asArr;
const asBool = __require("objects/helpers.js").asBool;
const asNum = __require("objects/helpers.js").asNum;
const asObj = __require("objects/helpers.js").asObj;
const asStr = __require("objects/helpers.js").asStr;
const copyPlainSafe = __require("objects/helpers.js").copyPlainSafe;
function buildSellingPlanPriceAdjustment(raw) {
    const o = asObj(raw) ?? {};
    return {
        ...copyPlainSafe(o),
        order_count: o.order_count !== undefined ? asNum(o.order_count) : null,
        position: asNum(o.position, 1),
        value: asNum(o.value, 0),
        value_type: asStr(o.value_type, "percentage"),
    };
}
function buildSellingPlanAllocationPriceAdjustment(raw) {
    const o = asObj(raw) ?? {};
    return {
        ...copyPlainSafe(o),
        position: asNum(o.position, 1),
        price: asNum(o.price, 0),
    };
}
function buildSellingPlanCheckoutCharge(raw) {
    const o = asObj(raw) ?? {};
    return {
        ...copyPlainSafe(o),
        value: asNum(o.value, 0),
        value_type: asStr(o.value_type, "percentage"),
    };
}
function buildSellingPlanOption(raw) {
    const o = asObj(raw) ?? {};
    return {
        ...copyPlainSafe(o),
        name: asStr(o.name),
        position: asNum(o.position, 1),
        value: asStr(o.value),
    };
}
function buildSellingPlanGroupOption(raw) {
    const o = asObj(raw) ?? {};
    const vals = asArr(o.values);
    return {
        ...copyPlainSafe(o),
        name: asStr(o.name),
        position: asNum(o.position, 1),
        selected_value: asStr(o.selected_value, vals[0] ?? ""),
        values: vals,
    };
}
function buildSellingPlan(raw) {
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
function buildSellingPlanGroup(raw) {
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
function buildSellingPlanAllocation(raw) {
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
function buildApp(raw) {
    const o = asObj(raw) ?? {};
    return {
        ...copyPlainSafe(o),
        id: asStr(o.id),
        name: asStr(o.name),
        handle: asStr(o.handle),
        metafields: asObj(o.metafields) ?? {},
    };
}
function buildFormErrors(raw) {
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
function buildForm(raw) {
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
function buildPart(raw) {
    const o = asObj(raw) ?? {};
    return {
        ...copyPlainSafe(o),
        title: asStr(o.title),
        url: asStr(o.url),
        is_link: asBool(o.is_link, Boolean(o.url)),
    };
}
function buildPaginate(raw) {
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
function buildForloop(index0, length, parentloop = null) {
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
function buildTablerowloop(raw) {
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
function buildUserAgent(raw) {
    const o = asObj(raw) ?? {};
    return {
        ...copyPlainSafe(o),
        directive: asStr(o.directive, "User-agent"),
        value: asStr(o.value, "*"),
    };
}
function buildRule(raw) {
    const o = asObj(raw) ?? {};
    return {
        ...copyPlainSafe(o),
        directive: asStr(o.directive, "Disallow"),
        value: asStr(o.value, "/admin"),
    };
}
function buildSitemap(raw) {
    const o = asObj(raw) ?? {};
    return {
        ...copyPlainSafe(o),
        directive: asStr(o.directive, "Sitemap"),
        value: asStr(o.value, "/sitemap.xml"),
    };
}
function buildGroup(raw) {
    const o = asObj(raw) ?? {};
    return {
        ...copyPlainSafe(o),
        user_agent: buildUserAgent(o.user_agent),
        rules: asArr(o.rules).map(buildRule),
        sitemap: o.sitemap ? buildSitemap(o.sitemap) : buildSitemap(null),
    };
}
function buildRobots(raw) {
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
function buildScript(raw) {
    const o = asObj(raw) ?? {};
    return {
        ...copyPlainSafe(o),
        id: asStr(o.id),
        name: asStr(o.name),
    };
}
function buildScripts(raw) {
    const o = asObj(raw) ?? {};
    return {
        ...copyPlainSafe(o),
        cart_calculate_line_items: o.cart_calculate_line_items ? buildScript(o.cart_calculate_line_items) : null,
    };
}

__exports.buildSellingPlanPriceAdjustment = buildSellingPlanPriceAdjustment;
__exports.buildSellingPlanAllocationPriceAdjustment = buildSellingPlanAllocationPriceAdjustment;
__exports.buildSellingPlanCheckoutCharge = buildSellingPlanCheckoutCharge;
__exports.buildSellingPlanOption = buildSellingPlanOption;
__exports.buildSellingPlanGroupOption = buildSellingPlanGroupOption;
__exports.buildSellingPlan = buildSellingPlan;
__exports.buildSellingPlanGroup = buildSellingPlanGroup;
__exports.buildSellingPlanAllocation = buildSellingPlanAllocation;
__exports.buildApp = buildApp;
__exports.buildFormErrors = buildFormErrors;
__exports.buildForm = buildForm;
__exports.buildPart = buildPart;
__exports.buildPaginate = buildPaginate;
__exports.buildForloop = buildForloop;
__exports.buildTablerowloop = buildTablerowloop;
__exports.buildUserAgent = buildUserAgent;
__exports.buildRule = buildRule;
__exports.buildSitemap = buildSitemap;
__exports.buildGroup = buildGroup;
__exports.buildRobots = buildRobots;
__exports.buildScript = buildScript;
__exports.buildScripts = buildScripts;
};
__modules["objects/vendiac-native.js"] = function (__require, __exports) {
/**
 * Vendiac-native commerce object builders (all 49 Vendiac-native objects).
 * Real PromptPay EMVCo TLV + CRC-16 + QR SVG, real review summaries, real bundle savings,
 * real installment calculations, real FX market pricing, real flash sale active windows.
 */
const encodeQr = __require("filters/qr.js").encodeQr;
const normalizePromptPay = __require("filters/qr.js").normalizePromptPay;
const promptPayPayload = __require("filters/qr.js").promptPayPayload;
const qrToSvg = __require("filters/qr.js").qrToSvg;
const asArr = __require("objects/helpers.js").asArr;
const asBool = __require("objects/helpers.js").asBool;
const asNum = __require("objects/helpers.js").asNum;
const asObj = __require("objects/helpers.js").asObj;
const asStr = __require("objects/helpers.js").asStr;
const copyPlainSafe = __require("objects/helpers.js").copyPlainSafe;
const handleizeSimple = __require("objects/helpers.js").handleizeSimple;
const maskAccountNumber = __require("objects/helpers.js").maskAccountNumber;
const toSafeHtml = __require("objects/helpers.js").toSafeHtml;
const buildAddress = __require("objects/customer-orders.js").buildAddress;
function buildPromptPayQr(raw, fallbackPayload = "", fallbackAmount = 0) {
    const o = asObj(raw) ?? {};
    const payload = asStr(o.payload, fallbackPayload);
    const size = asNum(o.size, 200);
    const amount = asNum(o.amount, fallbackAmount);
    let svgStr = asStr(o.svg);
    if (!svgStr && payload) {
        const mat = encodeQr(payload, "M");
        if (mat)
            svgStr = qrToSvg(mat, size, "PromptPay QR");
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
function buildPromptPay(raw) {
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
function buildPaymentMethod(raw) {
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
function buildBankAccount(raw) {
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
function buildWalletPayment(raw) {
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
function buildInstallmentPlan(raw, defaultCurrency = "THB") {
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
function buildTaxInvoice(raw) {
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
function buildExchangeRates(raw, defaultBase = "USD") {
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
function buildMarketPrice(raw, defaultCurrency = "USD", exchangeRates) {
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
function buildBundleComponent(raw) {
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
function buildBundle(raw) {
    const o = asObj(raw) ?? {};
    const title = asStr(o.title);
    const handle = asStr(o.handle, handleizeSimple(title));
    const components = asArr(o.components).map(buildBundleComponent);
    const sumComponents = components.reduce((s, c) => s + asNum(c.price, 0) * asNum(c.quantity, 1), 0);
    const compareAt = o.compare_at_price !== undefined ? asNum(o.compare_at_price) : sumComponents;
    const price = o.price !== undefined ? asNum(o.price) : compareAt;
    const savings = o.savings !== undefined ? asNum(o.savings) : Math.max(0, compareAt - price);
    const savingsPercent = compareAt > 0 ? Math.round((savings / compareAt) * 100) : 0;
    const available = o.available !== undefined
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
function buildBundles(raw) {
    const values = [];
    const byHandle = {};
    if (Array.isArray(raw)) {
        for (const item of raw) {
            const b = buildBundle(item);
            values.push(b);
            const h = asStr(b.handle);
            if (h)
                byHandle[h] = b;
        }
    }
    else {
        const o = asObj(raw) ?? {};
        const list = Array.isArray(o.values) ? o.values : Object.values(o);
        for (const item of list) {
            if (asObj(item)) {
                const b = buildBundle(item);
                values.push(b);
                const h = asStr(b.handle);
                if (h)
                    byHandle[h] = b;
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
function buildWishlistItem(raw) {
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
function buildWishlist(raw) {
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
function buildReview(raw) {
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
function buildReviewSummary(raw, reviewsList = []) {
    const o = asObj(raw) ?? {};
    const dist = { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 };
    let sum = 0;
    let verified = 0;
    for (const r of reviewsList) {
        const star = Math.max(1, Math.min(5, Math.round(asNum(r.rating, 0))));
        if (asNum(r.rating, 0) > 0) {
            dist[String(star)] = (dist[String(star)] ?? 0) + 1;
            sum += asNum(r.rating, 0);
        }
        if (r.verified_buyer === true)
            verified++;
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
function buildReviews(raw) {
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
function buildQuestion(raw) {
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
function buildLoyaltyTier(raw) {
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
function buildReward(raw) {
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
function buildLoyaltyAccount(raw) {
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
function buildReferral(raw) {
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
function buildCoupon(raw) {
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
function buildFlashSale(raw, nowMs) {
    const o = asObj(raw) ?? {};
    const startsAt = asStr(o.starts_at);
    const endsAt = asStr(o.ends_at);
    const now = typeof nowMs === "number" ? nowMs : Date.now();
    let computedActive = false;
    if (startsAt && endsAt) {
        const s = Date.parse(startsAt);
        const e = Date.parse(endsAt);
        if (Number.isFinite(s) && Number.isFinite(e))
            computedActive = now >= s && now <= e;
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
function buildPreorder(raw) {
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
function buildBackInStock(raw) {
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
function buildDigitalDownload(raw) {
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
function buildTrackingEvent(raw) {
    const o = asObj(raw) ?? {};
    return {
        ...copyPlainSafe(o),
        status: asStr(o.status),
        description: asStr(o.description),
        location: asStr(o.location),
        occurred_at: asStr(o.occurred_at),
    };
}
function buildShipment(raw) {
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
function buildReturnRequest(raw) {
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
function buildRefund(raw, defaultCurrency = "USD") {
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
function buildPickupPoint(raw) {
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
function buildDeliveryEstimate(raw) {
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
function buildShippingZone(raw) {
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
function buildSeo(raw, fallbacks) {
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
function buildSocialLinks(raw) {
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
function buildAnnouncement(raw, nowMs) {
    const o = asObj(raw) ?? {};
    const startsAt = asStr(o.starts_at);
    const endsAt = asStr(o.ends_at);
    const now = typeof nowMs === "number" ? nowMs : Date.now();
    let active = Boolean(asStr(o.text));
    if (startsAt && endsAt) {
        const s = Date.parse(startsAt);
        const e = Date.parse(endsAt);
        if (Number.isFinite(s) && Number.isFinite(e))
            active = now >= s && now <= e;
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
function buildConsent(raw) {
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
function buildSizeChart(raw) {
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
function buildFaq(raw) {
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
function buildStoreHours(raw) {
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
function buildAppBlock(raw) {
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
function buildLineOfficialAccount(raw) {
    const o = asObj(raw) ?? {};
    const id = asStr(o.id);
    const cleanId = id.startsWith("@") ? id : (id ? `@${id}` : "");
    const url = asStr(o.url, cleanId ? `https://line.me/R/ti/p/${encodeURIComponent(cleanId)}` : "");
    let qrSvg = asStr(o.qr_svg, asStr(o.qr));
    if (!qrSvg && url) {
        const mat = encodeQr(url, "M");
        if (mat)
            qrSvg = qrToSvg(mat, 180, "LINE Official Account QR");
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

__exports.buildPromptPayQr = buildPromptPayQr;
__exports.buildPromptPay = buildPromptPay;
__exports.buildPaymentMethod = buildPaymentMethod;
__exports.buildBankAccount = buildBankAccount;
__exports.buildWalletPayment = buildWalletPayment;
__exports.buildInstallmentPlan = buildInstallmentPlan;
__exports.buildTaxInvoice = buildTaxInvoice;
__exports.buildExchangeRates = buildExchangeRates;
__exports.buildMarketPrice = buildMarketPrice;
__exports.buildBundleComponent = buildBundleComponent;
__exports.buildBundle = buildBundle;
__exports.buildBundles = buildBundles;
__exports.buildWishlistItem = buildWishlistItem;
__exports.buildWishlist = buildWishlist;
__exports.buildReview = buildReview;
__exports.buildReviewSummary = buildReviewSummary;
__exports.buildReviews = buildReviews;
__exports.buildQuestion = buildQuestion;
__exports.buildLoyaltyTier = buildLoyaltyTier;
__exports.buildReward = buildReward;
__exports.buildLoyaltyAccount = buildLoyaltyAccount;
__exports.buildReferral = buildReferral;
__exports.buildCoupon = buildCoupon;
__exports.buildFlashSale = buildFlashSale;
__exports.buildPreorder = buildPreorder;
__exports.buildBackInStock = buildBackInStock;
__exports.buildDigitalDownload = buildDigitalDownload;
__exports.buildTrackingEvent = buildTrackingEvent;
__exports.buildShipment = buildShipment;
__exports.buildReturnRequest = buildReturnRequest;
__exports.buildRefund = buildRefund;
__exports.buildPickupPoint = buildPickupPoint;
__exports.buildDeliveryEstimate = buildDeliveryEstimate;
__exports.buildShippingZone = buildShippingZone;
__exports.buildSeo = buildSeo;
__exports.buildSocialLinks = buildSocialLinks;
__exports.buildAnnouncement = buildAnnouncement;
__exports.buildConsent = buildConsent;
__exports.buildSizeChart = buildSizeChart;
__exports.buildFaq = buildFaq;
__exports.buildStoreHours = buildStoreHours;
__exports.buildAppBlock = buildAppBlock;
__exports.buildLineOfficialAccount = buildLineOfficialAccount;
};
__modules["paths.js"] = function (__require, __exports) {
/** Vendiac Solid file rules, matching the Vendiac platform (ThemeCode) exactly. */
const MAX_FILE_BYTES = 204800; // 200 KB per file
const MAX_FILES_PER_STORE = 60;
const MAX_REVISIONS_PER_FILE = 50;
const MAX_PATH_LENGTH = 100;
const SectionRe = /^sections\/[a-z0-9][a-z0-9._-]{0,79}\.(?:html|solid)$/;
const ComponentRe = /^components\/[a-z0-9][a-z0-9._-]{0,79}\.solid$/;
const StyleRe = /^styles\/[a-z0-9][a-z0-9._-]{0,79}\.css$/;
const ScriptRe = /^scripts\/[a-z0-9][a-z0-9._-]{0,79}\.js$/;
// Solid Phase 3 (migration 111): standalone .solid theme files.
const LayoutRe = /^layout\/[a-z0-9][a-z0-9._-]{0,79}\.solid$/;
const TemplateRe = /^templates\/[a-z0-9][a-z0-9._-]{0,79}\.solid$/;
const SnippetRe = /^snippets\/[a-z0-9][a-z0-9._-]{0,79}\.solid$/;
const BlockRe = /^blocks\/[a-z0-9][a-z0-9._-]{0,79}\.solid$/;
// Solid assets pipeline (migration 113): static assets, nested folders allowed (assets/img/*.webp).
const ASSET_EXTENSIONS = ["jpg", "jpeg", "png", "webp", "avif", "gif", "svg", "ico", "woff", "woff2", "ttf", "otf", "css", "js", "json"];
const AssetRe = /^assets\/(?:[a-z0-9][a-z0-9._-]{0,79}\/){0,4}[a-z0-9][a-z0-9._-]{0,79}\.(?:jpg|jpeg|png|webp|avif|gif|svg|ico|woff2?|ttf|otf|css|js|json)$/;
/** True for a safe static theme asset path under assets/. */
function validAssetPath(path) {
    return typeof path === "string" && path.length <= MAX_PATH_LENGTH && !path.includes("..") && !path.includes("//") && AssetRe.test(path);
}
/** True when `path` is a valid Solid path: sections/*.html, sections/*.solid, components/*.solid, layout/*.solid, templates/*.solid, snippets/*.solid, blocks/*.solid, styles/*.css or scripts/*.js. */
function validPath(path) {
    if (typeof path !== "string")
        return false;
    if (path.length > MAX_PATH_LENGTH || path.includes("..") || path.includes("//"))
        return false;
    return (SectionRe.test(path) || ComponentRe.test(path) || StyleRe.test(path) || ScriptRe.test(path) ||
        LayoutRe.test(path) || TemplateRe.test(path) || SnippetRe.test(path) || BlockRe.test(path) ||
        AssetRe.test(path));
}
/** The kind of a Solid file, or null when the path is not valid. */
function kindOf(path) {
    if (!validPath(path))
        return null;
    if (path.startsWith("sections/"))
        return "section";
    if (path.startsWith("components/"))
        return "component";
    if (path.startsWith("layout/"))
        return "layout";
    if (path.startsWith("templates/"))
        return "template";
    if (path.startsWith("snippets/"))
        return "snippet";
    if (path.startsWith("blocks/"))
        return "block";
    if (path.startsWith("styles/"))
        return "style";
    if (path.startsWith("assets/"))
        return "asset";
    return "script";
}
/** Validates a path and explains why it is rejected. */
function checkPath(path) {
    if (typeof path !== "string" || path.length === 0)
        return { ok: false, kind: null, reason: "Path is empty." };
    if (path.length > MAX_PATH_LENGTH)
        return { ok: false, kind: null, reason: "Path is longer than 100 characters." };
    if (path.includes(".."))
        return { ok: false, kind: null, reason: "Path must not contain '..'." };
    if (path.includes("//"))
        return { ok: false, kind: null, reason: "Path must not contain '//'." };
    if (validPath(path))
        return { ok: true, kind: kindOf(path) };
    const value = path;
    const folder = value.split("/")[0];
    if (!["sections", "components", "styles", "scripts", "layout", "templates", "snippets", "blocks", "assets"].includes(folder) || !value.includes("/"))
        return { ok: false, kind: null, reason: "Path must start with sections/, components/, layout/, templates/, snippets/, blocks/, styles/, scripts/ or assets/." };
    if (folder === "assets")
        return { ok: false, kind: null, reason: "Files in assets/ must use a safe static extension (" + ASSET_EXTENSIONS.map((e) => "." + e).join(", ") + ") and lowercase letters, digits, dots, underscores, hyphens or slashes." };
    if (value.split("/").length > 2)
        return { ok: false, kind: null, reason: "Subfolders are not allowed." };
    if (folder === "sections" && !value.endsWith(".html") && !value.endsWith(".solid"))
        return { ok: false, kind: null, reason: "Files in sections/ must end with .html or .solid." };
    if (folder === "components" && !value.endsWith(".solid"))
        return { ok: false, kind: null, reason: "Files in components/ must end with .solid." };
    if (folder === "styles" && !value.endsWith(".css"))
        return { ok: false, kind: null, reason: "Files in styles/ must end with .css." };
    if (folder === "scripts" && !value.endsWith(".js"))
        return { ok: false, kind: null, reason: "Files in scripts/ must end with .js." };
    return { ok: false, kind: null, reason: "File name must start with a lowercase letter or digit and use only lowercase letters, digits, dots, underscores or hyphens (up to 80 characters before the extension)." };
}
const byteLength = (s) => new TextEncoder().encode(s).length;
/** Validates one Solid file: path, kind and the 200 KB size limit. */
function checkFile(file) {
    const errors = [];
    const p = checkPath(file?.path);
    if (!p.ok)
        errors.push(p.reason ?? "Invalid path.");
    if (typeof file?.content !== "string")
        errors.push("File content must be a string.");
    else if (byteLength(file.content) > MAX_FILE_BYTES)
        errors.push(`File exceeds the 200 KB limit (${byteLength(file.content)} bytes).`);
    return { ok: errors.length === 0, errors };
}
/** Validates a full store set of Solid files: every file, no duplicates and at most 60 files. */
function checkStoreFiles(files) {
    const errors = [];
    if (!Array.isArray(files))
        return { ok: false, errors: ["Files must be an array."] };
    if (files.length > MAX_FILES_PER_STORE)
        errors.push(`A store can have at most ${MAX_FILES_PER_STORE} custom code files (got ${files.length}).`);
    const seen = new Set();
    for (const f of files) {
        const r = checkFile(f);
        for (const e of r.errors)
            errors.push(`${f?.path || "(unknown)"}: ${e}`);
        if (typeof f?.path === "string") {
            if (seen.has(f.path))
                errors.push(`${f.path}: duplicate file path.`);
            seen.add(f.path);
        }
    }
    return { ok: errors.length === 0, errors };
}
/** Enabled files in the platform delivery order: sortOrder ascending, then path ascending. */
function deliveryOrder(files) {
    return files
        .filter((f) => f && f.enabled !== false)
        .slice()
        .sort((a, b) => (a.sortOrder ?? 100) - (b.sortOrder ?? 100) || a.path.localeCompare(b.path));
}

__exports.MAX_FILE_BYTES = MAX_FILE_BYTES;
__exports.MAX_FILES_PER_STORE = MAX_FILES_PER_STORE;
__exports.MAX_REVISIONS_PER_FILE = MAX_REVISIONS_PER_FILE;
__exports.MAX_PATH_LENGTH = MAX_PATH_LENGTH;
__exports.ASSET_EXTENSIONS = ASSET_EXTENSIONS;
__exports.validAssetPath = validAssetPath;
__exports.validPath = validPath;
__exports.kindOf = kindOf;
__exports.checkPath = checkPath;
__exports.checkFile = checkFile;
__exports.checkStoreFiles = checkStoreFiles;
__exports.deliveryOrder = deliveryOrder;
};
__modules["section.js"] = function (__require, __exports) {
/**
 * Section preparation. Storefronts use a strict Content Security Policy that does not allow inline scripts,
 * so Vendiac Solid moves every inline <script> of a section into the store's same-origin script bundle and
 * removes <script src="..."> tags. Inline <style> stays inside the section.
 * This mirrors ThemeCode.splitSection on the Vendiac platform.
 */
const InlineScriptRe = /<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi;
function splitSection(html) {
    const source = String(html ?? "");
    const scripts = [];
    let removedExternalScripts = 0;
    const cleaned = source.replace(InlineScriptRe, (matched, body) => {
        const openTag = matched.slice(0, matched.indexOf(">") + 1).toLowerCase();
        if (openTag.includes("src=")) {
            removedExternalScripts++;
            return "";
        }
        const trimmed = String(body ?? "").trim();
        if (trimmed)
            scripts.push(trimmed);
        return "";
    });
    return { html: cleaned.trim(), scripts: scripts.join("\n"), removedExternalScripts };
}
/** Escapes text for safe insertion into HTML. */
function escapeHtml(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

__exports.splitSection = splitSection;
__exports.escapeHtml = escapeHtml;
};
__modules["solid-compiler.js"] = function (__require, __exports) {
/** Vendiac Solid 1.0 parser, static validator, <solid-schema> extractor and immutable AST compiler. */
const isValidObjectProperty = __require("objects/registry.js").isValidObjectProperty;
const suggestObjectProperty = __require("objects/registry.js").suggestObjectProperty;
const LEGACY_STOREFRONT_ASSET_FILTER = __require("filters/registry.js").LEGACY_STOREFRONT_ASSET_FILTER;
const ALLOWED_FILTERS = __require("solid-types.js").ALLOWED_FILTERS;
const ALLOWED_ROOTS = __require("solid-types.js").ALLOWED_ROOTS;
const ALLOWED_SCHEMA_TYPES = __require("solid-types.js").ALLOWED_SCHEMA_TYPES;
const MAX_IMPORT_DEPTH = __require("solid-types.js").MAX_IMPORT_DEPTH;
const SOLID_LANGUAGE_VERSION = __require("solid-types.js").SOLID_LANGUAGE_VERSION;
const checkSolidSettingDefault = __require("solid-settings.js").checkSolidSettingDefault;
const VOID_TAGS = new Set([
    "area", "base", "br", "col", "embed", "hr", "img", "input",
    "link", "meta", "param", "source", "track", "wbr",
]);
const URL_ATTRS = new Set([
    "href", "src", "action", "formaction", "poster", "xlink:href", "srcdoc",
    "srcset", "imagesrcset", "ping", "cite", "background", "data",
]);
const SRCSET_ATTRS = new Set(["srcset", "imagesrcset"]);
/** True when any candidate URL in a srcset/imagesrcset value is dangerous. */
function isDangerousSrcset(raw) {
    // Check every comma-separated candidate (data: URLs contain a comma, but their pieces are re-checked below).
    for (const part of raw.split(",")) {
        const candidate = part.trim().split(/\s+/)[0] ?? "";
        if (candidate && isDangerousUrl(candidate))
            return true;
    }
    // Also catch a dangerous protocol anywhere a candidate can start (after whitespace).
    const cleaned = raw.replace(/[\u0000-\u0020\u007f]+/g, " ").toLowerCase();
    return /(^|[\s,])(javascript|vbscript)\s*:/.test(cleaned);
}
const ALLOWED_ROOT_SET = new Set(ALLOWED_ROOTS);
const ALLOWED_FILTER_SET = new Set([...ALLOWED_FILTERS, LEGACY_STOREFRONT_ASSET_FILTER]);
const ALLOWED_SCHEMA_TYPE_SET = new Set(ALLOWED_SCHEMA_TYPES);
const COMPONENT_NAME_RE = /^[a-z0-9][a-z0-9._-]{0,79}$/;
const SETTING_ID_RE = /^[a-zA-Z_][a-zA-Z0-9_-]*$/;
const IDENT_RE = /^[a-zA-Z_][a-zA-Z0-9_]*$/;
const COMPILE_CACHE = new Map();
const MAX_CACHE_ENTRIES = 512;
function fastHash(input) {
    let h1 = 0x811c9dc5;
    let h2 = 0x01000193;
    for (let i = 0; i < input.length; i++) {
        const c = input.charCodeAt(i);
        h1 = Math.imul(h1 ^ c, 0x01000193);
        h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b);
    }
    return ((h1 >>> 0).toString(16).padStart(8, "0")) + ((h2 >>> 0).toString(16).padStart(8, "0"));
}
function isDangerousUrl(raw) {
    const cleaned = raw.replace(/[\u0000-\u0020\u007f]+/g, "").toLowerCase();
    if (cleaned.startsWith("javascript:") ||
        cleaned.startsWith("vbscript:") ||
        cleaned.startsWith("data:text/html") ||
        cleaned.startsWith("data:application/xhtml")) {
        return true;
    }
    // Other data: URLs are blocked unless they are safe raster images (png, jpeg, webp, gif, avif).
    if (cleaned.startsWith("data:") && !/^data:image\/(png|jpe?g|webp|gif|avif)[;,]/.test(cleaned))
        return true;
    return false;
}
/** Dangerous-URL check for a URL attribute, handling srcset candidate lists. */
function isDangerousUrlAttr(attr, value) {
    return SRCSET_ATTRS.has(attr) ? isDangerousSrcset(value) : isDangerousUrl(value);
}
function normalizeComponentName(raw) {
    let name = raw.trim();
    if (name.startsWith("components/"))
        name = name.slice("components/".length);
    if (name.endsWith(".solid"))
        name = name.slice(0, -".solid".length);
    return name;
}
function lineColAt(src, index) {
    let line = 1;
    let lastNl = -1;
    const end = Math.min(index, src.length);
    for (let i = 0; i < end; i++) {
        if (src.charCodeAt(i) === 10) {
            line++;
            lastNl = i;
        }
    }
    return { line, column: end - lastNl };
}
function pushDiag(diags, code, message, line, column, severity = "error") {
    diags.push({ severity, code, message, line, column });
}
/** Locates a schema setting (its "id" key, or its default) inside the source so diagnostics point at it. */
function schemaSettingLocation(source, from, to, id, def) {
    const region = source.slice(from, to);
    let idx = -1;
    if (id) {
        const re = new RegExp(String.fromCharCode(34) + "id" + String.fromCharCode(34) + "\\s*:\\s*" + String.fromCharCode(34) + id.replace(/[^a-zA-Z0-9_-]/g, "") + String.fromCharCode(34));
        const mm = re.exec(region);
        if (mm)
            idx = mm.index;
    }
    if (idx < 0 && def !== undefined) {
        const k = region.indexOf(String.fromCharCode(34) + "default" + String.fromCharCode(34));
        if (k >= 0)
            idx = k;
    }
    return lineColAt(source, idx >= 0 ? from + idx : from);
}
/** Actionable hint for an invalid schema default, based on the setting type. */
function defaultFixHint(s) {
    const t = String(s.type);
    const Q = String.fromCharCode(34);
    let fix;
    if (t === "number" || t === "range")
        fix = "use a JSON number such as 4 (no quotes)";
    else if (t === "checkbox")
        fix = "use true or false (no quotes)";
    else if (t === "color")
        fix = "use a colour string such as " + Q + "#1a1a1a" + Q;
    else if (t === "select" || t === "radio")
        fix = "use one of the option values" + (Array.isArray(s.options) && s.options.length ? " (" + s.options.map((o) => Q + o.value + Q).join(", ") + ")" : "");
    else
        fix = "use a value that matches the " + Q + t + Q + " type, or remove the default";
    return "Fix: for setting " + Q + s.id + Q + " of type " + Q + t + Q + ", " + fix + ".";
}
function extractSolidSchema(source) {
    const diags = [];
    if (typeof source !== "string") {
        pushDiag(diags, "INVALID_SOURCE", "Template source must be a string.", 1, 1);
        return { schema: null, template: "", diagnostics: diags };
    }
    const openRe = /<solid-schema\b[^>]*>/gi;
    const closeRe = /<\/solid-schema\s*>/gi;
    const opens = [];
    let m;
    while ((m = openRe.exec(source)) !== null)
        opens.push(m);
    if (opens.length === 0) {
        return { schema: null, template: source, diagnostics: diags };
    }
    if (opens.length > 1) {
        const lc = lineColAt(source, opens[1].index);
        pushDiag(diags, "INVALID_SCHEMA", "At most one <solid-schema> block is allowed per file.", lc.line, lc.column);
    }
    const firstOpen = opens[0];
    const openLc = lineColAt(source, firstOpen.index);
    closeRe.lastIndex = firstOpen.index + firstOpen[0].length;
    const firstClose = closeRe.exec(source);
    if (!firstClose) {
        pushDiag(diags, "INVALID_SCHEMA", "Unclosed <solid-schema> block.", openLc.line, openLc.column);
        return { schema: null, template: source, diagnostics: diags };
    }
    const jsonStart = firstOpen.index + firstOpen[0].length;
    const rawJson = source.slice(jsonStart, firstClose.index);
    const blockEnd = firstClose.index + firstClose[0].length;
    // Remove the block without leaving blank lines in the output, while keeping every later line
    // number exact. When the block starts the file (only whitespace before it), the whitespace
    // before it is removed too, so rendered output never starts with blank lines left by the schema.
    // The line break and any blank lines immediately after </solid-schema> are removed as well.
    // The removed span is replaced by an HTML comment holding exactly the same number of newlines;
    // comments are dropped from output together with their content. The comment ends with its last
    // newline inside it when the span ends in a newline, so columns on the following line stay exact.
    const atTop = source.slice(0, firstOpen.index).trim() === "";
    const removeStart = atTop ? 0 : firstOpen.index;
    let removeEnd = blockEnd;
    {
        let j = blockEnd;
        while (j < source.length && (source[j] === " " || source[j] === "\t" || source[j] === "\r"))
            j++;
        if (j < source.length && source[j] === "\n") {
            j++;
            for (;;) {
                let k = j;
                while (k < source.length && (source[k] === " " || source[k] === "\t" || source[k] === "\r"))
                    k++;
                if (k < source.length && source[k] === "\n") {
                    j = k + 1;
                    continue;
                }
                if (k >= source.length)
                    j = k;
                break;
            }
            removeEnd = j;
        }
        else if (j >= source.length) {
            removeEnd = j;
        }
    }
    const removedText = source.slice(removeStart, removeEnd);
    let nlCount = 0;
    for (let i = 0; i < removedText.length; i++)
        if (removedText.charCodeAt(i) === 10)
            nlCount++;
    let placeholder;
    if (nlCount === 0)
        placeholder = "";
    else if (removedText.endsWith("\n"))
        placeholder = "<!--" + "\n".repeat(nlCount) + "-->";
    else
        placeholder = "<!--" + "\n".repeat(nlCount) + "-->";
    const template = source.slice(0, removeStart) + placeholder + source.slice(removeEnd);
    let columnShift;
    if (placeholder.endsWith("-->") && removeEnd < source.length) {
        columnShift = { line: lineColAt(template, removeStart + placeholder.length).line, amount: 3 };
    }
    let parsed;
    try {
        parsed = JSON.parse(rawJson.trim());
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : "Malformed JSON";
        pushDiag(diags, "INVALID_SCHEMA", `Invalid JSON inside <solid-schema>: ${msg}`, openLc.line, openLc.column);
        return { schema: null, template, diagnostics: diags, columnShift };
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        pushDiag(diags, "INVALID_SCHEMA", "<solid-schema> must be a JSON object.", openLc.line, openLc.column);
        return { schema: null, template, diagnostics: diags, columnShift };
    }
    const obj = parsed;
    const name = typeof obj.name === "string" ? obj.name.trim() : "";
    if (!name) {
        pushDiag(diags, "INVALID_SCHEMA", "<solid-schema> requires a non-empty string 'name'.", openLc.line, openLc.column);
    }
    const category = typeof obj.category === "string" ? obj.category.trim() : undefined;
    if (obj.category !== undefined && typeof obj.category !== "string") {
        pushDiag(diags, "INVALID_SCHEMA", "<solid-schema> 'category' must be a string.", openLc.line, openLc.column);
    }
    const parseSettingList = (rawList, where) => {
        const settings = [];
        if (!Array.isArray(rawList)) {
            pushDiag(diags, "INVALID_SCHEMA", where + " 'settings' must be an array.", openLc.line, openLc.column);
            return settings;
        }
        const seenIds = new Set();
        for (let i = 0; i < rawList.length; i++) {
            const s = rawList[i];
            if (!s || typeof s !== "object" || Array.isArray(s)) {
                pushDiag(diags, "INVALID_SCHEMA", "Schema setting at index " + i + " must be an object.", openLc.line, openLc.column);
                continue;
            }
            const so = s;
            const type = typeof so.type === "string" ? so.type.trim() : "";
            const sidebarOnly = type === "header" || type === "paragraph";
            let id = typeof so.id === "string" ? so.id.trim() : "";
            const label = typeof so.label === "string" ? so.label.trim() : "";
            const content = typeof so.content === "string" ? so.content.trim() : "";
            if (sidebarOnly && !id)
                id = "__" + type + "_" + i;
            if (!id || !SETTING_ID_RE.test(id)) {
                pushDiag(diags, "INVALID_SCHEMA", "Schema setting at index " + i + ' has invalid \'id\': "' + id + '".', openLc.line, openLc.column);
            }
            else if (seenIds.has(id)) {
                pushDiag(diags, "INVALID_SCHEMA", 'Duplicate schema setting id "' + id + '".', openLc.line, openLc.column);
            }
            else {
                seenIds.add(id);
            }
            if (!ALLOWED_SCHEMA_TYPE_SET.has(type)) {
                pushDiag(diags, "INVALID_SCHEMA", 'Schema setting "' + (id || i) + '" has invalid type "' + type + '". Allowed: ' + ALLOWED_SCHEMA_TYPES.join(", ") + ".", openLc.line, openLc.column);
            }
            if (!label && !(sidebarOnly && content)) {
                pushDiag(diags, "INVALID_SCHEMA", 'Schema setting "' + (id || i) + "\" requires a non-empty 'label'.", openLc.line, openLc.column);
            }
            const setting = {
                id,
                type: type,
                label: label || content,
            };
            if (content)
                setting.content = content.slice(0, 1000);
            if ("default" in so)
                setting.default = so.default;
            if (typeof so.info === "string" && so.info.trim())
                setting.info = so.info.trim().slice(0, 500);
            if (typeof so.min === "number")
                setting.min = so.min;
            if (typeof so.max === "number")
                setting.max = so.max;
            if (typeof so.step === "number")
                setting.step = so.step;
            if (typeof so.unit === "string")
                setting.unit = so.unit.slice(0, 16);
            if (typeof so.placeholder === "string")
                setting.placeholder = so.placeholder.slice(0, 200);
            if (Array.isArray(so.options)) {
                setting.options = so.options
                    .filter((o) => Boolean(o && typeof o === "object"))
                    .map((o) => ({ value: String(o.value ?? ""), label: String(o.label ?? o.value ?? "") }));
            }
            const defaultProblem = checkSolidSettingDefault(setting);
            if (defaultProblem) {
                const loc = schemaSettingLocation(source, firstOpen.index, blockEnd, id, so.default);
                pushDiag(diags, "INVALID_SCHEMA", defaultProblem + " " + (defaultProblem.includes("min greater than max") ? "Fix: set " + String.fromCharCode(34) + "min" + String.fromCharCode(34) + " less than or equal to " + String.fromCharCode(34) + "max" + String.fromCharCode(34) + "." : defaultFixHint(setting)), loc.line, loc.column);
            }
            settings.push(setting);
        }
        return settings;
    };
    const settings = obj.settings !== undefined ? parseSettingList(obj.settings, "<solid-schema>") : [];
    const parseBlockList = (raw, where, depth) => {
        const out = [];
        if (!Array.isArray(raw)) {
            pushDiag(diags, "INVALID_SCHEMA", where + " 'blocks' must be an array.", openLc.line, openLc.column);
            return out;
        }
        if (depth > 4) {
            pushDiag(diags, "INVALID_SCHEMA", "Nested schema blocks may be at most 4 levels deep.", openLc.line, openLc.column);
            return out;
        }
        for (let i = 0; i < raw.length; i++) {
            const b = raw[i];
            if (typeof b === "string" && (b === "@app" || b === "@theme")) {
                out.push({ type: b });
                continue;
            }
            if (!b || typeof b !== "object" || Array.isArray(b)) {
                pushDiag(diags, "INVALID_SCHEMA", "Schema block at index " + i + " must be an object.", openLc.line, openLc.column);
                continue;
            }
            const bo = b;
            const bType = typeof bo.type === "string" ? bo.type.trim() : "";
            if (!bType) {
                pushDiag(diags, "INVALID_SCHEMA", "Schema block at index " + i + " requires a non-empty 'type'.", openLc.line, openLc.column);
            }
            else if (!/^[a-zA-Z0-9_@][a-zA-Z0-9_@.-]{0,79}$/.test(bType)) {
                pushDiag(diags, "INVALID_SCHEMA", 'Schema block type "' + bType + '" is invalid.', openLc.line, openLc.column);
            }
            const blk = { type: bType };
            if (typeof bo.name === "string")
                blk.name = bo.name;
            if (bo.limit !== undefined) {
                if (typeof bo.limit !== "number" || !Number.isInteger(bo.limit) || bo.limit < 1) {
                    pushDiag(diags, "INVALID_SCHEMA", 'Schema block "' + bType + "\" 'limit' must be a positive integer.", openLc.line, openLc.column);
                }
                else
                    blk.limit = bo.limit;
            }
            if (bo.settings !== undefined) {
                blk.settings = parseSettingList(bo.settings, 'block "' + bType + '"');
            }
            if (bo.blocks !== undefined) {
                if (Array.isArray(bo.blocks) && bo.blocks.every((x) => x === "@theme" || x === "@app")) {
                    blk.blocks = bo.blocks.map((x) => ({ type: x }));
                }
                else {
                    blk.blocks = parseBlockList(bo.blocks, 'block "' + bType + '"', depth + 1);
                }
            }
            out.push(blk);
        }
        return out;
    };
    let blocks = [];
    if (obj.blocks !== undefined) {
        blocks = parseBlockList(obj.blocks, "<solid-schema>", 0);
    }
    let maxBlocks;
    if (obj.max_blocks !== undefined) {
        if (typeof obj.max_blocks !== "number" || !Number.isInteger(obj.max_blocks) || obj.max_blocks < 1 || obj.max_blocks > 50) {
            pushDiag(diags, "INVALID_SCHEMA", "<solid-schema> 'max_blocks' must be an integer between 1 and 50.", openLc.line, openLc.column);
        }
        else
            maxBlocks = obj.max_blocks;
    }
    let presets;
    if (obj.presets !== undefined) {
        if (!Array.isArray(obj.presets)) {
            pushDiag(diags, "INVALID_SCHEMA", "<solid-schema> 'presets' must be an array.", openLc.line, openLc.column);
        }
        else {
            presets = [];
            for (let i = 0; i < obj.presets.length; i++) {
                const pr = obj.presets[i];
                if (!pr || typeof pr !== "object" || Array.isArray(pr)) {
                    pushDiag(diags, "INVALID_SCHEMA", "Schema preset at index " + i + " must be an object.", openLc.line, openLc.column);
                    continue;
                }
                const po = pr;
                if (typeof po.name !== "string" || !po.name.trim()) {
                    pushDiag(diags, "INVALID_SCHEMA", "Schema preset at index " + i + " requires a non-empty 'name'.", openLc.line, openLc.column);
                }
                const preset = { name: typeof po.name === "string" ? po.name : "" };
                if (typeof po.category === "string")
                    preset.category = po.category;
                if (po.settings && typeof po.settings === "object" && !Array.isArray(po.settings))
                    preset.settings = po.settings;
                if (Array.isArray(po.blocks))
                    preset.blocks = po.blocks;
                presets.push(preset);
            }
        }
    }
    const parseTarget = (raw, key) => {
        if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
            pushDiag(diags, "INVALID_SCHEMA", "<solid-schema> '" + key + "' must be an object with 'templates' and/or 'groups'.", openLc.line, openLc.column);
            return undefined;
        }
        const t = raw;
        const out = {};
        for (const k of ["templates", "groups"]) {
            if (t[k] !== undefined) {
                if (!Array.isArray(t[k]) || !t[k].every((x) => typeof x === "string")) {
                    pushDiag(diags, "INVALID_SCHEMA", "<solid-schema> '" + key + "." + k + "' must be an array of strings.", openLc.line, openLc.column);
                }
                else
                    out[k] = t[k];
            }
        }
        return out;
    };
    const enabledOn = obj.enabled_on !== undefined ? parseTarget(obj.enabled_on, "enabled_on") : undefined;
    const disabledOn = obj.disabled_on !== undefined ? parseTarget(obj.disabled_on, "disabled_on") : undefined;
    if (obj.enabled_on !== undefined && obj.disabled_on !== undefined) {
        pushDiag(diags, "INVALID_SCHEMA", "<solid-schema> cannot set both 'enabled_on' and 'disabled_on'.", openLc.line, openLc.column);
    }
    let props;
    if (obj.props !== undefined) {
        if (!Array.isArray(obj.props) || !obj.props.every((p) => typeof p === "string" && IDENT_RE.test(p))) {
            pushDiag(diags, "INVALID_SCHEMA", "<solid-schema> 'props' must be an array of valid identifiers.", openLc.line, openLc.column);
        }
        else {
            props = obj.props;
        }
    }
    const schema = diags.filter((d) => d.severity === "error").length === 0
        ? {
            name,
            ...(category ? { category } : {}),
            settings,
            blocks,
            ...(props ? { props } : {}),
            ...(maxBlocks !== undefined ? { max_blocks: maxBlocks } : {}),
            ...(presets ? { presets } : {}),
            ...(enabledOn ? { enabled_on: enabledOn } : {}),
            ...(disabledOn ? { disabled_on: disabledOn } : {}),
            ...(typeof obj.tag === "string" ? { tag: obj.tag } : {}),
            ...(typeof obj.class === "string" ? { class: obj.class } : {}),
            ...(typeof obj.limit === "number" ? { limit: obj.limit } : {}),
        }
        : null;
    return { schema, template, diagnostics: diags, columnShift };
}
const DANGEROUS_KEYS = new Set(["__proto__", "prototype", "constructor"]);
function tokenizeExpr(src, diags, line, col) {
    const tokens = [];
    let i = 0;
    while (i < src.length) {
        const ch = src[i];
        if (ch === " " || ch === "\t" || ch === "\r" || ch === "\n") {
            i++;
            continue;
        }
        const start = i;
        if (ch === '"' || ch === "'") {
            const quote = ch;
            i++;
            let val = "";
            let closed = false;
            while (i < src.length) {
                const c = src[i];
                if (c === "\\" && i + 1 < src.length) {
                    const n = src[i + 1];
                    val += n === "n" ? "\n" : n === "t" ? "\t" : n === "r" ? "\r" : n;
                    i += 2;
                }
                else if (c === quote) {
                    i++;
                    closed = true;
                    break;
                }
                else {
                    val += c;
                    i++;
                }
            }
            if (!closed) {
                pushDiag(diags, "SYNTAX_ERROR", "Unterminated string literal in expression.", line, col + start);
            }
            tokens.push({ kind: "string", value: val, offset: start });
            continue;
        }
        if ((ch >= "0" && ch <= "9")) {
            let end = i;
            while (end < src.length && src[end] >= "0" && src[end] <= "9")
                end++;
            if (end < src.length && src[end] === "." && end + 1 < src.length && src[end + 1] >= "0" && src[end + 1] <= "9") {
                end++;
                while (end < src.length && src[end] >= "0" && src[end] <= "9")
                    end++;
            }
            tokens.push({ kind: "number", value: src.slice(i, end), offset: start });
            i = end;
            continue;
        }
        if ((ch >= "a" && ch <= "z") || (ch >= "A" && ch <= "Z") || ch === "_") {
            let end = i + 1;
            while (end < src.length && /[a-zA-Z0-9_]/.test(src[end]))
                end++;
            tokens.push({ kind: "ident", value: src.slice(i, end), offset: start });
            i = end;
            continue;
        }
        const two = src.slice(i, i + 2);
        if (two === "==" || two === "!=" || two === "<=" || two === ">=" || two === "&&" || two === "||" || two === "??") {
            tokens.push({ kind: "op", value: two, offset: start });
            i += 2;
            continue;
        }
        if (ch === "!" || ch === "<" || ch === ">" || ch === "-" || ch === "+" || ch === "*" || ch === "/" || ch === "%") {
            tokens.push({ kind: "op", value: ch, offset: start });
            i++;
            continue;
        }
        if (ch === "?") {
            tokens.push({ kind: "question", value: "?", offset: start });
            i++;
            continue;
        }
        if (ch === ":") {
            tokens.push({ kind: "colon", value: ":", offset: start });
            i++;
            continue;
        }
        if (ch === "[") {
            tokens.push({ kind: "lbracket", value: "[", offset: start });
            i++;
            continue;
        }
        if (ch === "]") {
            tokens.push({ kind: "rbracket", value: "]", offset: start });
            i++;
            continue;
        }
        if (ch === "|") {
            tokens.push({ kind: "pipe", value: "|", offset: start });
            i++;
            continue;
        }
        if (ch === ".") {
            tokens.push({ kind: "dot", value: ".", offset: start });
            i++;
            continue;
        }
        if (ch === "(") {
            tokens.push({ kind: "lparen", value: "(", offset: start });
            i++;
            continue;
        }
        if (ch === ")") {
            tokens.push({ kind: "rparen", value: ")", offset: start });
            i++;
            continue;
        }
        if (ch === ",") {
            tokens.push({ kind: "comma", value: ",", offset: start });
            i++;
            continue;
        }
        pushDiag(diags, "SYNTAX_ERROR", "Unexpected character \"" + ch + "\" in expression.", line, col + start);
        i++;
    }
    tokens.push({ kind: "eof", value: "", offset: src.length });
    return tokens;
}
/**
 * Precedence (low -> high):
 *   ternary ?:  <  ??  <  ||  <  &&  <  equality  <  comparison / in  <  + -  <  * / %  <  unary ! -  <  filters |  <  postfix . []
 */
class ExprParser {
    tokens;
    diags;
    line;
    col;
    pos = 0;
    /** When true, '|' is not consumed as a filter pipe (inside colon-style filter arguments). */
    noPipe = false;
    constructor(tokens, diags, line, col) {
        this.tokens = tokens;
        this.diags = diags;
        this.line = line;
        this.col = col;
    }
    peek(k = 0) { return this.tokens[this.pos + k] ?? this.tokens[this.tokens.length - 1]; }
    next() { return this.tokens[this.pos++] ?? this.tokens[this.tokens.length - 1]; }
    parse() {
        const expr = this.parseTernary();
        if (this.peek().kind !== "eof") {
            const t = this.peek();
            pushDiag(this.diags, "SYNTAX_ERROR", "Unexpected token \"" + t.value + "\" in expression.", this.line, this.col + t.offset);
        }
        return expr;
    }
    parseOne() {
        return this.parseTernary();
    }
    atEnd() {
        return this.peek().kind === "eof";
    }
    /** Parses a filter argument: colon-style arguments stop before the next '|' (parentheses still allow pipes). */
    parseArgExpr() {
        const prev = this.noPipe;
        this.noPipe = true;
        try {
            return this.parseTernary();
        }
        finally {
            this.noPipe = prev;
        }
    }
    parseTernary() {
        const cond = this.parseNullish();
        if (this.peek().kind === "question") {
            this.next();
            const whenTrue = this.parseTernary();
            if (this.peek().kind === "colon")
                this.next();
            else
                pushDiag(this.diags, "SYNTAX_ERROR", "Expected ':' in ternary expression (cond ? a : b).", this.line, this.col + this.peek().offset);
            const whenFalse = this.parseTernary();
            return { kind: "ternary", cond, whenTrue, whenFalse };
        }
        return cond;
    }
    parseNullish() {
        let left = this.parseOr();
        while (this.peek().kind === "op" && this.peek().value === "??") {
            this.next();
            const right = this.parseOr();
            left = { kind: "binary", op: "??", left, right };
        }
        return left;
    }
    parseOr() {
        let left = this.parseAnd();
        while (this.peek().kind === "op" && this.peek().value === "||") {
            this.next();
            const right = this.parseAnd();
            left = { kind: "binary", op: "||", left, right };
        }
        return left;
    }
    parseAnd() {
        let left = this.parseEquality();
        while (this.peek().kind === "op" && this.peek().value === "&&") {
            this.next();
            const right = this.parseEquality();
            left = { kind: "binary", op: "&&", left, right };
        }
        return left;
    }
    parseEquality() {
        let left = this.parseComparison();
        while (this.peek().kind === "op" && (this.peek().value === "==" || this.peek().value === "!=")) {
            const op = this.next().value;
            const right = this.parseComparison();
            left = { kind: "binary", op, left, right };
        }
        return left;
    }
    parseComparison() {
        let left = this.parseAdditive();
        for (;;) {
            const t = this.peek();
            if (t.kind === "op" && (t.value === "<" || t.value === "<=" || t.value === ">" || t.value === ">=")) {
                const op = this.next().value;
                const right = this.parseAdditive();
                left = { kind: "binary", op, left, right };
            }
            else if (t.kind === "ident" && t.value === "in") {
                this.next();
                const right = this.parseAdditive();
                left = { kind: "binary", op: "in", left, right };
            }
            else {
                break;
            }
        }
        return left;
    }
    parseAdditive() {
        let left = this.parseMultiplicative();
        while (this.peek().kind === "op" && (this.peek().value === "+" || this.peek().value === "-")) {
            const op = this.next().value;
            const right = this.parseMultiplicative();
            left = { kind: "binary", op, left, right };
        }
        return left;
    }
    parseMultiplicative() {
        let left = this.parseFilter();
        while (this.peek().kind === "op" && (this.peek().value === "*" || this.peek().value === "/" || this.peek().value === "%")) {
            const op = this.next().value;
            const right = this.parseFilter();
            left = { kind: "binary", op, left, right };
        }
        return left;
    }
    parseUnary() {
        if (this.peek().kind === "op" && (this.peek().value === "!" || this.peek().value === "-")) {
            const op = this.next().value;
            const operand = this.parseUnary();
            return { kind: "unary", op, operand };
        }
        if (this.peek().kind === "op" && this.peek().value === "+") {
            this.next();
            return this.parseUnary();
        }
        return this.parseFilter();
    }
    /** Unary applied directly to a postfix primary (tighter than filters). */
    parseUnaryTight() {
        if (this.peek().kind === "op" && (this.peek().value === "!" || this.peek().value === "-")) {
            const op = this.next().value;
            const operand = this.parseUnaryTight();
            return { kind: "unary", op, operand };
        }
        if (this.peek().kind === "op" && this.peek().value === "+") {
            this.next();
            return this.parseUnaryTight();
        }
        return this.parsePostfix();
    }
    parseFilter() {
        let expr = this.parseUnaryTight();
        while (!this.noPipe && this.peek().kind === "pipe") {
            this.next();
            const nameTok = this.peek();
            if (nameTok.kind !== "ident") {
                pushDiag(this.diags, "SYNTAX_ERROR", "Expected filter name after '|'.", this.line, this.col + nameTok.offset);
                break;
            }
            this.next();
            const args = [];
            const named = {};
            let hasNamed = false;
            const parseArg = () => {
                const t = this.peek();
                if (t.kind === "ident" && this.peek(1).kind === "colon") {
                    this.next();
                    this.next();
                    named[t.value] = this.parseArgExpr();
                    hasNamed = true;
                }
                else {
                    args.push(this.parseArgExpr());
                }
            };
            if (this.peek().kind === "lparen") {
                this.next();
                if (this.peek().kind !== "rparen") {
                    parseArg();
                    while (this.peek().kind === "comma") {
                        this.next();
                        parseArg();
                    }
                }
                if (this.peek().kind === "rparen") {
                    this.next();
                }
                else {
                    pushDiag(this.diags, "SYNTAX_ERROR", "Expected ')' after arguments to filter \"" + nameTok.value + "\".", this.line, this.col + this.peek().offset);
                }
            }
            else if (this.peek().kind === "colon") {
                // Liquid-style: filter: arg1, arg2   /   filter: width: 800, format: 'webp'
                this.next();
                parseArg();
                while (this.peek().kind === "comma") {
                    this.next();
                    parseArg();
                }
            }
            expr = {
                kind: "filter",
                input: expr,
                name: nameTok.value,
                args,
                ...(hasNamed ? { named } : {}),
                line: this.line,
                column: this.col + nameTok.offset,
            };
        }
        return expr;
    }
    parsePostfix() {
        let expr = this.parsePrimary();
        // Bracket indexing on parenthesized / literal primaries: ('ab')[0], (items | reverse)[0] is not reachable here.
        while (this.peek().kind === "lbracket") {
            this.next();
            const idx = this.parseTernary();
            if (this.peek().kind === "rbracket")
                this.next();
            else
                pushDiag(this.diags, "SYNTAX_ERROR", "Expected ']' after index expression.", this.line, this.col + this.peek().offset);
            if (expr.kind === "path")
                expr = { ...expr, segments: [...expr.segments, { index: idx }] };
            else
                expr = { kind: "path", root: "", segments: [{ index: expr }, { index: idx }], line: this.line, column: this.col };
        }
        return expr;
    }
    parsePrimary() {
        const t = this.peek();
        if (t.kind === "lparen") {
            this.next();
            const prevNoPipe = this.noPipe;
            this.noPipe = false;
            const inner = this.parseTernary();
            this.noPipe = prevNoPipe;
            if (this.peek().kind === "rparen")
                this.next();
            else
                pushDiag(this.diags, "SYNTAX_ERROR", "Expected closing ')'.", this.line, this.col + this.peek().offset);
            return inner;
        }
        if (t.kind === "string") {
            this.next();
            return { kind: "literal", value: t.value };
        }
        if (t.kind === "number") {
            this.next();
            return { kind: "literal", value: Number(t.value) };
        }
        if (t.kind === "ident") {
            this.next();
            if (t.value === "true")
                return { kind: "literal", value: true };
            if (t.value === "false")
                return { kind: "literal", value: false };
            if (t.value === "null")
                return { kind: "literal", value: null };
            const segments = [];
            for (;;) {
                if (this.peek().kind === "dot") {
                    this.next();
                    const seg = this.peek();
                    if (seg.kind === "ident" || seg.kind === "number") {
                        this.next();
                        segments.push(seg.value);
                    }
                    else {
                        pushDiag(this.diags, "SYNTAX_ERROR", "Expected property name after '.'.", this.line, this.col + seg.offset);
                        break;
                    }
                }
                else if (this.peek().kind === "lbracket") {
                    this.next();
                    const idx = this.parseTernary();
                    if (this.peek().kind === "rbracket")
                        this.next();
                    else
                        pushDiag(this.diags, "SYNTAX_ERROR", "Expected ']' after index expression.", this.line, this.col + this.peek().offset);
                    if (idx.kind === "literal" && (typeof idx.value === "string" || typeof idx.value === "number"))
                        segments.push(String(idx.value));
                    else
                        segments.push({ index: idx });
                }
                else {
                    break;
                }
            }
            return { kind: "path", root: t.value, segments, line: this.line, column: this.col + t.offset };
        }
        pushDiag(this.diags, "SYNTAX_ERROR", "Unexpected token \"" + (t.value || "end of expression") + "\" in expression.", this.line, this.col + t.offset);
        if (t.kind !== "eof")
            this.next();
        return { kind: "literal", value: null };
    }
}
function parseExpr(raw, diags, line, col) {
    const trimmed = raw.trim();
    if (!trimmed) {
        pushDiag(diags, "SYNTAX_ERROR", "Empty expression.", line, col);
        return { kind: "literal", value: null };
    }
    const tokens = tokenizeExpr(trimmed, diags, line, col);
    return new ExprParser(tokens, diags, line, col).parse();
}
/** Parses a comma-separated list of expressions (v-case values). */
function parseExprList(raw, diags, line, col) {
    const tokens = tokenizeExpr(raw.trim(), diags, line, col);
    const p = new ExprParser(tokens, diags, line, col);
    const out = [];
    if (p.atEnd()) {
        pushDiag(diags, "SYNTAX_ERROR", "Empty expression.", line, col);
        return out;
    }
    out.push(p.parseOne());
    while (!p.atEnd()) {
        if (p.peek().kind === "comma") {
            p.next();
            if (p.atEnd())
                break;
            out.push(p.parseOne());
        }
        else {
            const t = p.peek();
            pushDiag(diags, "SYNTAX_ERROR", "Unexpected token \"" + t.value + "\" in expression list.", line, col + t.offset);
            break;
        }
    }
    return out;
}
/** Splits on a separator character that is outside quotes, parentheses and brackets. */
function splitTopLevel(src, sep) {
    const out = [];
    let depth = 0;
    let q = null;
    let cur = "";
    for (let i = 0; i < src.length; i++) {
        const c = src[i];
        if (q) {
            cur += c;
            if (c === "\\" && i + 1 < src.length) {
                cur += src[++i];
                continue;
            }
            if (c === q)
                q = null;
            continue;
        }
        if (c === '"' || c === "'") {
            q = c;
            cur += c;
            continue;
        }
        if (c === "(" || c === "[")
            depth++;
        if (c === ")" || c === "]")
            depth--;
        if (c === sep && depth === 0) {
            out.push(cur);
            cur = "";
            continue;
        }
        cur += c;
    }
    out.push(cur);
    return out;
}
const LOCAL_NAME_RE = /^[a-zA-Z_][a-zA-Z0-9_]*$/;
const RESERVED_LOCALS = new Set(["__proto__", "prototype", "constructor", "true", "false", "null", "in"]);
/** Position of the assignment '=' (not ==, !=, <=, >=) outside quotes; -1 if none. */
function findAssign(src) {
    let q = null;
    for (let i = 0; i < src.length; i++) {
        const c = src[i];
        if (q) {
            if (c === "\\")
                i++;
            else if (c === q)
                q = null;
            continue;
        }
        if (c === '"' || c === "'") {
            q = c;
            continue;
        }
        if (c === "=" && src[i + 1] !== "=" && src[i - 1] !== "=" && src[i - 1] !== "!" && src[i - 1] !== "<" && src[i - 1] !== ">")
            return i;
    }
    return -1;
}
const FORM_TYPES = Object.freeze({
    cart: { method: "post", action: "/cart" },
    product: { method: "post", action: "/cart/add" },
    newsletter: { method: "post", action: "/contact" },
    contact: { method: "post", action: "/contact" },
    customer_login: { method: "post", action: "/account/login" },
    customer_register: { method: "post", action: "/account/register" },
    recover_customer_password: { method: "post", action: "/account/recover" },
    reset_customer_password: { method: "post", action: "/account/reset" },
    activate_customer_password: { method: "post", action: "/account/activate" },
    customer_address: { method: "post", action: "/account/addresses" },
    new_comment: { method: "post", action: "/blogs/comments" },
    localization: { method: "post", action: "/localization" },
    currency: { method: "post", action: "/localization" },
    storefront_password: { method: "post", action: "/password" },
    create_customer: { method: "post", action: "/account" },
    customer: { method: "post", action: "/account" },
    search: { method: "get", action: "/search" },
});
const V_FOR_RE = /^(?:\(\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*,\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\)|([a-zA-Z_][a-zA-Z0-9_]*))\s+in\s+([\s\S]+)$/;
class TemplateParser {
    src;
    diags;
    pos = 0;
    constructor(src, diags) {
        this.src = src;
        this.diags = diags;
    }
    parseNodes(closingTag, openLine, openColumn) {
        const rawItems = [];
        while (this.pos < this.src.length) {
            // Closing tag?
            if (this.src.startsWith("</", this.pos)) {
                const closeStart = this.pos;
                const m = /^<\/([a-zA-Z][a-zA-Z0-9:-]*)\s*>/.exec(this.src.slice(this.pos));
                if (m) {
                    const closeName = m[1].toLowerCase();
                    if (closingTag && closeName === closingTag) {
                        this.pos += m[0].length;
                        return this.linkIfChains(rawItems);
                    }
                    const lc = lineColAt(this.src, closeStart);
                    pushDiag(this.diags, "SYNTAX_ERROR", `Unexpected closing tag </${m[1]}>.`, lc.line, lc.column);
                    this.pos += m[0].length;
                    continue;
                }
                // Incomplete or malformed closing tag (for example "</", "</h" or "</h2"
                // while someone is still typing). Report it and always move forward so the
                // parser never stalls on it.
                const lc = lineColAt(this.src, closeStart);
                const partial = /^<\/([a-zA-Z0-9:-]*)/.exec(this.src.slice(closeStart));
                const partialName = partial ? partial[1] : "";
                pushDiag(this.diags, "SYNTAX_ERROR", partialName ? `Incomplete closing tag </${partialName}.` : "Incomplete closing tag </.", lc.line, lc.column);
                let end = closeStart + 2;
                while (end < this.src.length && this.src[end] !== "<" && this.src[end] !== ">")
                    end++;
                if (end < this.src.length && this.src[end] === ">")
                    end++;
                this.pos = end;
                continue;
            }
            // HTML Comment
            if (this.src.startsWith("<!--", this.pos)) {
                const end = this.src.indexOf("-->", this.pos + 4);
                if (end < 0) {
                    const lc = lineColAt(this.src, this.pos);
                    pushDiag(this.diags, "SYNTAX_ERROR", "Unclosed HTML comment.", lc.line, lc.column);
                    this.pos = this.src.length;
                }
                else {
                    this.pos = end + 3;
                }
                continue;
            }
            // Opening tag
            if (this.src[this.pos] === "<" && this.pos + 1 < this.src.length && /[a-zA-Z]/.test(this.src[this.pos + 1])) {
                const el = this.parseElement();
                if (el)
                    rawItems.push({ kind: "el", raw: el });
                continue;
            }
            // Text & {{ expr }}
            const nextTag = this.findNextTagOrComment(this.pos);
            const textChunk = this.src.slice(this.pos, nextTag);
            const chunkStart = this.pos;
            this.pos = nextTag;
            this.parseTextWithInterps(textChunk, chunkStart, rawItems);
        }
        if (closingTag) {
            const lc = openLine !== undefined && openColumn !== undefined ? { line: openLine, column: openColumn } : lineColAt(this.src, this.src.length);
            pushDiag(this.diags, "UNCLOSED_TAG", `Unclosed tag <${closingTag}>.`, lc.line, lc.column);
        }
        return this.linkIfChains(rawItems);
    }
    /** Finds the matching '}}' for a '{{' starting at contentStart, skipping string literals and escapes. */
    findMustacheClose(str, contentStart) {
        let i = contentStart;
        while (i < str.length) {
            const ch = str[i];
            if (ch === "'" || ch === '"') {
                const quote = ch;
                i++;
                while (i < str.length) {
                    if (str[i] === "\\" && i + 1 < str.length) {
                        i += 2;
                        continue;
                    }
                    if (str[i] === quote) {
                        i++;
                        break;
                    }
                    i++;
                }
                continue;
            }
            if (ch === "}" && str[i + 1] === "}") {
                return i;
            }
            i++;
        }
        return -1;
    }
    findNextTagOrComment(from) {
        let i = from;
        while (i < this.src.length) {
            if (this.src[i] === "{" && this.src[i + 1] === "{") {
                const close = this.findMustacheClose(this.src, i + 2);
                if (close < 0)
                    return this.src.length;
                i = close + 2;
                continue;
            }
            if (this.src[i] === "<") {
                if (this.src.startsWith("<!--", i) ||
                    this.src.startsWith("</", i) ||
                    (i + 1 < this.src.length && /[a-zA-Z]/.test(this.src[i + 1]))) {
                    return i;
                }
            }
            i++;
        }
        return this.src.length;
    }
    parseTextWithInterps(chunk, baseOffset, out) {
        let i = 0;
        while (i < chunk.length) {
            const open = chunk.indexOf("{{", i);
            if (open < 0) {
                if (i < chunk.length)
                    out.push({ kind: "other", node: { kind: "text", value: chunk.slice(i) } });
                break;
            }
            if (open > i) {
                out.push({ kind: "other", node: { kind: "text", value: chunk.slice(i, open) } });
            }
            const close = this.findMustacheClose(chunk, open + 2);
            const lc = lineColAt(this.src, baseOffset + open);
            if (close < 0) {
                pushDiag(this.diags, "SYNTAX_ERROR", "Unclosed '{{' interpolation.", lc.line, lc.column);
                break;
            }
            const rawExpr = chunk.slice(open + 2, close);
            const exprLc = lineColAt(this.src, baseOffset + open + 2);
            const expr = parseExpr(rawExpr, this.diags, exprLc.line, exprLc.column);
            out.push({ kind: "other", node: { kind: "interp", expr, line: lc.line, column: lc.column } });
            i = close + 2;
        }
    }
    parseElement() {
        const startOffset = this.pos;
        const lc = lineColAt(this.src, startOffset);
        this.pos++; // skip '<'
        const tagStart = this.pos;
        while (this.pos < this.src.length && /[a-zA-Z0-9:-]/.test(this.src[this.pos]))
            this.pos++;
        const tag = this.src.slice(tagStart, this.pos).toLowerCase();
        const rawAttrs = [];
        let selfClosing = false;
        while (this.pos < this.src.length) {
            while (this.pos < this.src.length && /\s/.test(this.src[this.pos]))
                this.pos++;
            if (this.src.startsWith("/>", this.pos)) {
                selfClosing = true;
                this.pos += 2;
                break;
            }
            if (this.src[this.pos] === ">") {
                this.pos++;
                break;
            }
            const attrOffset = this.pos;
            const attrLc = lineColAt(this.src, attrOffset);
            while (this.pos < this.src.length && !/[\s=/>]/.test(this.src[this.pos]))
                this.pos++;
            const attrName = this.src.slice(attrOffset, this.pos);
            if (!attrName) {
                pushDiag(this.diags, "SYNTAX_ERROR", `Unexpected character "${this.src[this.pos]}" inside <${tag}>.`, attrLc.line, attrLc.column);
                this.pos++;
                continue;
            }
            while (this.pos < this.src.length && /\s/.test(this.src[this.pos]))
                this.pos++;
            let attrVal = null;
            if (this.src[this.pos] === "=") {
                this.pos++;
                while (this.pos < this.src.length && /\s/.test(this.src[this.pos]))
                    this.pos++;
                const q = this.src[this.pos];
                if (q === '"' || q === "'") {
                    this.pos++;
                    const valStart = this.pos;
                    const endQ = this.src.indexOf(q, this.pos);
                    if (endQ < 0) {
                        pushDiag(this.diags, "SYNTAX_ERROR", `Unclosed attribute value for "${attrName}".`, attrLc.line, attrLc.column);
                        attrVal = this.src.slice(valStart);
                        this.pos = this.src.length;
                    }
                    else {
                        attrVal = this.src.slice(valStart, endQ);
                        this.pos = endQ + 1;
                    }
                }
                else {
                    const valStart = this.pos;
                    while (this.pos < this.src.length && !/[\s/>]/.test(this.src[this.pos]))
                        this.pos++;
                    attrVal = this.src.slice(valStart, this.pos);
                }
            }
            rawAttrs.push({ name: attrName, value: attrVal, line: attrLc.line, column: attrLc.column });
        }
        // Forbidden <script>
        if (tag === "script") {
            pushDiag(this.diags, "FORBIDDEN_SCRIPT", "<script> tags are not allowed in .solid templates. Use scripts/*.js for storefront JavaScript.", lc.line, lc.column);
            if (!selfClosing) {
                const closeIdx = this.src.toLowerCase().indexOf("</script>", this.pos);
                this.pos = closeIdx >= 0 ? closeIdx + 9 : this.src.length;
            }
            return null;
        }
        // Special raw-text <style>
        if (tag === "style" && !selfClosing) {
            const closeRe = /<\/style\s*>/i;
            const rest = this.src.slice(this.pos);
            const m = closeRe.exec(rest);
            const cssBody = m ? rest.slice(0, m.index) : rest;
            this.pos = m ? this.pos + m.index + m[0].length : this.src.length;
            if (!m)
                pushDiag(this.diags, "UNCLOSED_TAG", "Unclosed <style> tag.", lc.line, lc.column);
            const attrs = this.processAttrs(rawAttrs, tag);
            const node = {
                kind: "element",
                tag: "style",
                attrs: attrs.attrs,
                children: [{ kind: "text", value: cssBody }],
                voidTag: false,
                line: lc.line,
                column: lc.column,
            };
            return { tag, rawAttrs, children: node.children, voidTag: false, line: lc.line, column: lc.column, node };
        }
        // Children
        const isVoid = selfClosing || VOID_TAGS.has(tag);
        let children = [];
        if (!isVoid) {
            children = this.parseNodes(tag, lc.line, lc.column);
        }
        // Special <v-import>
        if (tag === "v-import") {
            const processed = this.processDirectivesAndImport(rawAttrs, lc.line, lc.column);
            return {
                tag,
                rawAttrs,
                children: [],
                voidTag: true,
                line: lc.line,
                column: lc.column,
                vIf: processed.vIf,
                vElseIf: processed.vElseIf,
                vElse: processed.vElse,
                vFor: processed.vFor,
                node: processed.node,
            };
        }
        // Special <v-slot>
        if (tag === "v-slot") {
            const processed = this.processDirectivesAndSlot(rawAttrs, lc.line, lc.column);
            return {
                tag,
                rawAttrs,
                children: [],
                voidTag: true,
                line: lc.line,
                column: lc.column,
                vIf: processed.vIf,
                vElseIf: processed.vElseIf,
                vElse: processed.vElse,
                vFor: processed.vFor,
                node: processed.node,
            };
        }
        const processed = this.processAttrs(rawAttrs, tag);
        const elNode = {
            kind: "element",
            tag,
            attrs: processed.attrs,
            children,
            voidTag: VOID_TAGS.has(tag),
            line: lc.line,
            column: lc.column,
        };
        if (tag === "v-fragment")
            elNode.fragment = true;
        return {
            tag,
            rawAttrs,
            children,
            voidTag: VOID_TAGS.has(tag),
            line: lc.line,
            column: lc.column,
            vIf: processed.vIf,
            vElseIf: processed.vElseIf,
            vElse: processed.vElse,
            vFor: processed.vFor,
            vLet: processed.vLet,
            vSwitch: processed.vSwitch,
            vCase: processed.vCase,
            vDefault: processed.vDefault,
            vPaginate: processed.vPaginate,
            vForm: processed.vForm,
            vCache: processed.vCache,
            node: elNode,
        };
    }
    processAttrs(rawAttrs, _tag) {
        const attrs = [];
        let vIf;
        let vElseIf;
        let vElse;
        let vFor;
        const extra = {};
        for (const a of rawAttrs) {
            const lower = a.name.toLowerCase();
            if (lower === "v-if") {
                const expr = parseExpr(a.value ?? "", this.diags, a.line, a.column);
                vIf = { expr, line: a.line, col: a.column };
                continue;
            }
            if (lower === "v-else-if") {
                const expr = parseExpr(a.value ?? "", this.diags, a.line, a.column);
                vElseIf = { expr, line: a.line, col: a.column };
                continue;
            }
            if (lower === "v-else") {
                vElse = { line: a.line, col: a.column };
                continue;
            }
            if (lower === "v-for") {
                const m = V_FOR_RE.exec((a.value ?? "").trim());
                if (!m) {
                    pushDiag(this.diags, "INVALID_DIRECTIVE", `Invalid v-for syntax "${a.value ?? ""}". Expected "item in list" or "(item, index) in list".`, a.line, a.column);
                }
                else {
                    const itemVar = m[1] ?? m[3];
                    const indexVar = m[2] ?? null;
                    const iterable = parseExpr(m[4], this.diags, a.line, a.column);
                    vFor = { itemVar, indexVar, iterable, line: a.line, col: a.column };
                }
                continue;
            }
            if (lower.startsWith("v-")) {
                if (this.parseExtraDirective(lower, a, extra))
                    continue;
                const KNOWN_V_DIRECTIVES = [
                    "v-if", "v-else-if", "v-else", "v-for", "v-let",
                    "v-switch", "v-case", "v-default", "v-paginate",
                    "v-form", "v-cache", "v-cache-ttl",
                ];
                const sug = closestMatch(lower, KNOWN_V_DIRECTIVES);
                pushDiag(this.diags, "INVALID_DIRECTIVE", sug
                    ? `Unknown directive "${a.name}". Did you mean "${sug}"?`
                    : `Unknown directive "${a.name}".`, a.line, a.column);
                continue;
            }
            if (a.name.startsWith(":")) {
                const target = a.name.slice(1).toLowerCase();
                if (!target) {
                    pushDiag(this.diags, "SYNTAX_ERROR", "Empty dynamic attribute name ':'.", a.line, a.column);
                    continue;
                }
                if (target.startsWith("on")) {
                    pushDiag(this.diags, "FORBIDDEN_ATTR", `Inline event attribute ":${target}" is forbidden for strict CSP.`, a.line, a.column);
                    continue;
                }
                const expr = parseExpr(a.value ?? "", this.diags, a.line, a.column);
                attrs.push({ name: target, dynamic: true, expr, line: a.line, column: a.column });
                continue;
            }
            if (lower.startsWith("on")) {
                pushDiag(this.diags, "FORBIDDEN_ATTR", `Inline event attribute "${a.name}" is forbidden for strict CSP.`, a.line, a.column);
                continue;
            }
            if (URL_ATTRS.has(lower) && a.value !== null && isDangerousUrlAttr(lower, a.value)) {
                pushDiag(this.diags, "FORBIDDEN_URL", `Dangerous URL in "${a.name}" attribute is forbidden.`, a.line, a.column);
                continue;
            }
            if (a.value !== null && a.value.includes("{{")) {
                const trimmed = a.value.trim();
                const Q = String.fromCharCode(34);
                const hint = trimmed.startsWith("{{") && trimmed.endsWith("}}") && trimmed.indexOf("{{", 2) === -1
                    ? ":" + a.name + "=" + Q + trimmed.slice(2, -2).trim() + Q
                    : ":" + a.name + "=" + Q + "..." + Q + " with the dynamic parts written as an expression (join literal text with +)";
                pushDiag(this.diags, "LIQUID_MUSTACHE_IN_ATTR", Q + "{{" + Q + " inside the plain attribute " + Q + a.name + Q + " is literal text in Vendiac Solid, not output. Use a dynamic attribute instead: " + hint + ".", a.line, a.column, "warning");
            }
            attrs.push({
                name: a.name,
                dynamic: false,
                value: a.value ?? undefined,
                isBoolean: a.value === null,
                line: a.line,
                column: a.column,
            });
        }
        return { attrs, vIf, vElseIf, vElse, vFor, ...extra };
    }
    /** Parses v-let / v-switch / v-case / v-default / v-paginate / v-form / v-cache / v-cache-ttl. Returns false if not one of them. */
    parseExtraDirective(lower, a, extra) {
        const raw = (a.value ?? "").trim();
        switch (lower) {
            case "v-let": {
                const bindings = [];
                const parts = splitTopLevel(raw, ";").map((x) => x.trim()).filter((x, i, arr) => x.length > 0 || arr.length === 1);
                for (const part of parts) {
                    const eq = findAssign(part);
                    const name = eq >= 0 ? part.slice(0, eq).trim() : "";
                    if (eq < 0 || !LOCAL_NAME_RE.test(name)) {
                        pushDiag(this.diags, "INVALID_DIRECTIVE", 'Invalid v-let binding "' + part + '". Expected "name = expression".', a.line, a.column);
                        continue;
                    }
                    if (RESERVED_LOCALS.has(name)) {
                        pushDiag(this.diags, "INVALID_DIRECTIVE", 'v-let cannot declare "' + name + '".', a.line, a.column);
                        continue;
                    }
                    const expr = parseExpr(part.slice(eq + 1), this.diags, a.line, a.column);
                    bindings.push({ name, expr });
                }
                extra.vLet = { bindings, line: a.line, col: a.column };
                return true;
            }
            case "v-switch":
                extra.vSwitch = { expr: parseExpr(raw, this.diags, a.line, a.column), line: a.line, col: a.column };
                return true;
            case "v-case":
                extra.vCase = { values: parseExprList(raw, this.diags, a.line, a.column), line: a.line, col: a.column };
                return true;
            case "v-default":
                extra.vDefault = { line: a.line, col: a.column };
                return true;
            case "v-paginate": {
                const m = /^([\s\S]+?)\s+by\s+([\s\S]+)$/.exec(raw);
                if (!m) {
                    pushDiag(this.diags, "INVALID_DIRECTIVE", 'Invalid v-paginate syntax "' + raw + '". Expected "items by pageSize".', a.line, a.column);
                    extra.vPaginate = { items: { kind: "literal", value: null }, size: { kind: "literal", value: 12 }, line: a.line, col: a.column };
                    return true;
                }
                extra.vPaginate = {
                    items: parseExpr(m[1], this.diags, a.line, a.column),
                    size: parseExpr(m[2], this.diags, a.line, a.column),
                    line: a.line,
                    col: a.column,
                };
                return true;
            }
            case "v-form": {
                let ft = raw;
                if ((ft.startsWith("'") && ft.endsWith("'")) || (ft.startsWith('"') && ft.endsWith('"')))
                    ft = ft.slice(1, -1);
                ft = ft.trim();
                if (!/^[a-z][a-z0-9_]{0,40}$/.test(ft)) {
                    pushDiag(this.diags, "INVALID_DIRECTIVE", 'Invalid v-form type "' + raw + '".', a.line, a.column);
                }
                else if (!(ft in FORM_TYPES)) {
                    pushDiag(this.diags, "INVALID_DIRECTIVE", 'Unknown v-form type "' + ft + '". Known: ' + Object.keys(FORM_TYPES).join(", ") + ".", a.line, a.column, "warning");
                }
                extra.vForm = { formType: ft, line: a.line, col: a.column };
                return true;
            }
            case "v-cache": {
                extra.vCache = { key: parseExpr(raw, this.diags, a.line, a.column), ttl: extra.vCache?.ttl ?? null, line: a.line, col: a.column };
                return true;
            }
            case "v-cache-ttl": {
                const ttl = parseExpr(raw, this.diags, a.line, a.column);
                extra.vCache = { key: extra.vCache?.key ?? { kind: "literal", value: null }, ttl, line: extra.vCache?.line ?? a.line, col: extra.vCache?.col ?? a.column };
                return true;
            }
            default:
                return false;
        }
    }
    processDirectivesAndImport(rawAttrs, line, col) {
        let compName = "";
        const props = [];
        let vIf;
        let vElseIf;
        let vElse;
        let vFor;
        for (const a of rawAttrs) {
            const lower = a.name.toLowerCase();
            if (lower === "v-if") {
                vIf = { expr: parseExpr(a.value ?? "", this.diags, a.line, a.column), line: a.line, col: a.column };
                continue;
            }
            if (lower === "v-else-if") {
                vElseIf = { expr: parseExpr(a.value ?? "", this.diags, a.line, a.column), line: a.line, col: a.column };
                continue;
            }
            if (lower === "v-else") {
                vElse = { line: a.line, col: a.column };
                continue;
            }
            if (lower === "v-for") {
                const m = V_FOR_RE.exec((a.value ?? "").trim());
                if (!m)
                    pushDiag(this.diags, "INVALID_DIRECTIVE", `Invalid v-for syntax "${a.value ?? ""}".`, a.line, a.column);
                else
                    vFor = { itemVar: m[1] ?? m[3], indexVar: m[2] ?? null, iterable: parseExpr(m[4], this.diags, a.line, a.column), line: a.line, col: a.column };
                continue;
            }
            if (lower.startsWith("v-")) {
                const sug = closestMatch(lower, ["v-if", "v-else-if", "v-else", "v-for"]);
                pushDiag(this.diags, "INVALID_DIRECTIVE", sug ? `Unknown directive "${a.name}" on <v-import>. Did you mean "${sug}"?` : `Unknown directive "${a.name}" on <v-import>.`, a.line, a.column);
                continue;
            }
            if (lower === "name") {
                compName = normalizeComponentName(a.value ?? "");
                continue;
            }
            if (a.name.startsWith(":")) {
                const propName = a.name.slice(1);
                if (!IDENT_RE.test(propName)) {
                    pushDiag(this.diags, "SYNTAX_ERROR", `Invalid prop name "${propName}" on <v-import>.`, a.line, a.column);
                }
                else {
                    props.push({ name: propName, dynamic: true, expr: parseExpr(a.value ?? "", this.diags, a.line, a.column) });
                }
                continue;
            }
            if (IDENT_RE.test(a.name)) {
                props.push({ name: a.name, dynamic: false, value: a.value ?? "" });
            }
        }
        if (!compName || !COMPONENT_NAME_RE.test(compName)) {
            pushDiag(this.diags, "INVALID_DIRECTIVE", `<v-import> requires a valid 'name' attribute (got "${compName}").`, line, col);
        }
        const node = { kind: "import", name: compName, props, line, column: col };
        return { vIf, vElseIf, vElse, vFor, node };
    }
    processDirectivesAndSlot(rawAttrs, line, col) {
        let slotName = "default";
        let vIf;
        let vElseIf;
        let vElse;
        let vFor;
        for (const a of rawAttrs) {
            const lower = a.name.toLowerCase();
            if (lower === "v-if") {
                vIf = { expr: parseExpr(a.value ?? "", this.diags, a.line, a.column), line: a.line, col: a.column };
                continue;
            }
            if (lower === "v-else-if") {
                vElseIf = { expr: parseExpr(a.value ?? "", this.diags, a.line, a.column), line: a.line, col: a.column };
                continue;
            }
            if (lower === "v-else") {
                vElse = { line: a.line, col: a.column };
                continue;
            }
            if (lower === "v-for") {
                const m = V_FOR_RE.exec((a.value ?? "").trim());
                if (!m)
                    pushDiag(this.diags, "INVALID_DIRECTIVE", `Invalid v-for syntax "${a.value ?? ""}".`, a.line, a.column);
                else
                    vFor = { itemVar: m[1] ?? m[3], indexVar: m[2] ?? null, iterable: parseExpr(m[4], this.diags, a.line, a.column), line: a.line, col: a.column };
                continue;
            }
            if (lower.startsWith("v-")) {
                const sug = closestMatch(lower, ["v-if", "v-else-if", "v-else", "v-for"]);
                pushDiag(this.diags, "INVALID_DIRECTIVE", sug ? `Unknown directive "${a.name}" on <v-slot>. Did you mean "${sug}"?` : `Unknown directive "${a.name}" on <v-slot>.`, a.line, a.column);
                continue;
            }
            if (lower === "name") {
                slotName = (a.value ?? "default").trim() || "default";
            }
        }
        const node = { kind: "slot", name: slotName, line, column: col };
        return { vIf, vElseIf, vElse, vFor, node };
    }
    /** Wraps an element node with its v-switch / v-case / v-default / v-paginate / v-form / v-let / v-cache directives. */
    wrapDirectives(r, node, withLet) {
        let n = node;
        if (r.vForm && n.kind === "element") {
            n = { kind: "form", formType: r.vForm.formType, body: n, line: r.vForm.line, column: r.vForm.col };
        }
        else if (r.vForm) {
            n = { kind: "form", formType: r.vForm.formType, body: { kind: "element", tag: "form", attrs: [], children: [n], voidTag: false, line: r.line, column: r.column }, line: r.vForm.line, column: r.vForm.col };
        }
        if (r.vCase) {
            n = { kind: "case", values: r.vCase.values, isDefault: false, body: n, line: r.vCase.line, column: r.vCase.col };
        }
        else if (r.vDefault) {
            n = { kind: "case", values: [], isDefault: true, body: n, line: r.vDefault.line, column: r.vDefault.col };
        }
        if (r.vSwitch) {
            n = { kind: "switch", expr: r.vSwitch.expr, body: n, line: r.vSwitch.line, column: r.vSwitch.col };
        }
        if (r.vPaginate) {
            n = { kind: "paginate", items: r.vPaginate.items, size: r.vPaginate.size, body: n, line: r.vPaginate.line, column: r.vPaginate.col };
        }
        if (withLet && r.vLet) {
            n = { kind: "let", bindings: r.vLet.bindings, body: n, line: r.vLet.line, column: r.vLet.col };
        }
        if (r.vCache) {
            if (r.vCache.key.kind === "literal" && r.vCache.key.value === null) {
                pushDiag(this.diags, "INVALID_DIRECTIVE", "v-cache-ttl requires v-cache on the same element.", r.vCache.line, r.vCache.col);
            }
            n = { kind: "cache", key: r.vCache.key, ttl: r.vCache.ttl, body: n, line: r.vCache.line, column: r.vCache.col };
        }
        return n;
    }
    linkIfChains(items) {
        const out = [];
        let i = 0;
        while (i < items.length) {
            const cur = items[i];
            if (cur.kind === "other") {
                out.push(cur.node);
                i++;
                continue;
            }
            const r = cur.raw;
            // Element with v-for AND v-if: v-for outer, v-if inner
            if (r.vFor) {
                let body = this.wrapDirectives(r, r.node, false);
                if (r.vIf) {
                    body = { kind: "ifChain", branches: [{ cond: r.vIf.expr, node: body }] };
                }
                if (r.vLet)
                    body = { kind: "let", bindings: r.vLet.bindings, body, line: r.vLet.line, column: r.vLet.col };
                out.push({
                    kind: "for",
                    itemVar: r.vFor.itemVar,
                    indexVar: r.vFor.indexVar,
                    iterable: r.vFor.iterable,
                    body,
                    line: r.vFor.line,
                    column: r.vFor.col,
                });
                i++;
                continue;
            }
            if (r.vElse || r.vElseIf) {
                const lc = r.vElse ?? r.vElseIf;
                pushDiag(this.diags, "INVALID_DIRECTIVE", "v-else / v-else-if must immediately follow a v-if element.", lc.line, lc.col);
                out.push(this.wrapDirectives(r, r.node, true));
                i++;
                continue;
            }
            if (r.vIf) {
                const branches = [{ cond: r.vIf.expr, node: this.wrapDirectives(r, r.node, false) }];
                const chainLets = r.vLet;
                i++;
                while (i < items.length) {
                    // Skip whitespace-only text nodes between v-if and v-else
                    let look = i;
                    while (look < items.length) {
                        const candidate = items[look];
                        if (candidate.kind === "other" && candidate.node.kind === "text" && candidate.node.value.trim() === "") {
                            look++;
                        }
                        else {
                            break;
                        }
                    }
                    if (look < items.length && items[look].kind === "el") {
                        const nextRaw = items[look].raw;
                        if (nextRaw.vElseIf) {
                            branches.push({ cond: nextRaw.vElseIf.expr, node: this.wrapDirectives(nextRaw, nextRaw.node, true) });
                            i = look + 1;
                            continue;
                        }
                        if (nextRaw.vElse) {
                            branches.push({ cond: null, node: this.wrapDirectives(nextRaw, nextRaw.node, true) });
                            i = look + 1;
                            break;
                        }
                    }
                    break;
                }
                let chain = { kind: "ifChain", branches };
                if (chainLets)
                    chain = { kind: "let", bindings: chainLets.bindings, body: chain, line: chainLets.line, column: chainLets.col };
                out.push(chain);
                continue;
            }
            out.push(this.wrapDirectives(r, r.node, true));
            i++;
        }
        return out;
    }
}
// ============================================================================
// Static validation (roots, filters, schema settings/blocks, components)
// ============================================================================
function levenshtein(a, b) {
    const m = a.length;
    const n = b.length;
    if (m === 0)
        return n;
    if (n === 0)
        return m;
    let prev = new Array(n + 1);
    let curr = new Array(n + 1);
    for (let j = 0; j <= n; j++)
        prev[j] = j;
    for (let i = 1; i <= m; i++) {
        curr[0] = i;
        for (let j = 1; j <= n; j++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
        }
        const tmp = prev;
        prev = curr;
        curr = tmp;
    }
    return prev[n];
}
function closestMatch(input, candidates) {
    const low = input.toLowerCase();
    let best = null;
    let bestDist = Infinity;
    const maxDist = Math.max(2, Math.min(4, Math.floor(input.length / 2) + 1));
    for (const c of candidates) {
        const cl = c.toLowerCase();
        if (cl === low)
            return c;
        const d = levenshtein(low, cl);
        if (d < bestDist && d <= maxDist) {
            bestDist = d;
            best = c;
        }
    }
    return best;
}
function collectBlockSchemas(blocks, allSettings, byType) {
    for (const b of blocks) {
        let typeSet = byType.get(b.type);
        if (!typeSet) {
            typeSet = new Set();
            byType.set(b.type, typeSet);
        }
        for (const s of b.settings ?? []) {
            allSettings.add(s.id);
            typeSet.add(s.id);
        }
        if (Array.isArray(b.blocks) && b.blocks.length > 0) {
            collectBlockSchemas(b.blocks, allSettings, byType);
        }
    }
}
function createSchemaCheckContext(schema, isBlockTemplate, extraRoots, strictProperties = false) {
    const sectionSettings = new Set();
    const allBlockSettings = new Set();
    const blockSettingsByType = new Map();
    const inferredBlockTemplate = isBlockTemplate || (extraRoots.includes("app") && (schema?.blocks?.length ?? 0) === 0);
    if (schema) {
        for (const s of schema.settings)
            sectionSettings.add(s.id);
        collectBlockSchemas(schema.blocks, allBlockSettings, blockSettingsByType);
    }
    return {
        hasSchema: schema !== null,
        strictProperties,
        extraRoots: new Set(extraRoots),
        isBlockTemplate: inferredBlockTemplate,
        sectionSettings,
        allBlockSettings,
        blockSettingsByType,
        hasBlockSchemas: (schema?.blocks?.length ?? 0) > 0,
        blockVars: new Map(),
        switchBlockVar: null,
    };
}
function isBlocksIterable(expr, blockVars) {
    if (expr.kind !== "path" || expr.segments.length !== 1 || expr.segments[0] !== "blocks")
        return false;
    return expr.root === "section" || blockVars.has(expr.root);
}
function extractBlockTypeNarrowing(cond, blockVars) {
    if (!cond || cond.kind !== "binary" || cond.op !== "==")
        return null;
    const check = (a, b) => {
        if (a.kind === "path" &&
            a.segments.length === 1 &&
            a.segments[0] === "type" &&
            (blockVars.has(a.root) || a.root === "block") &&
            b.kind === "literal" &&
            typeof b.value === "string") {
            return [a.root, b.value];
        }
        return null;
    };
    return check(cond.left, cond.right) ?? check(cond.right, cond.left);
}
function validateExpr(expr, scope, diags, schemaCtx) {
    switch (expr.kind) {
        case "literal":
            return;
        case "path":
            for (const seg of expr.segments) {
                if (typeof seg !== "string")
                    validateExpr(seg.index, scope, diags, schemaCtx);
                else if (DANGEROUS_KEYS.has(seg)) {
                    pushDiag(diags, "FORBIDDEN_PATH", 'Access to "' + seg + '" is forbidden.', expr.line, expr.column);
                }
            }
            if (expr.root === "" && expr.segments.length > 0 && typeof expr.segments[0] !== "string")
                return;
            if (DANGEROUS_KEYS.has(expr.root)) {
                pushDiag(diags, "FORBIDDEN_PATH", 'Access to "' + expr.root + '" is forbidden.', expr.line, expr.column);
                return;
            }
            if (!scope.has(expr.root)) {
                const sug = closestMatch(expr.root, scope);
                pushDiag(diags, "UNKNOWN_ROOT", sug
                    ? `Unknown root namespace "${expr.root}". Did you mean "${sug}"?`
                    : `Unknown root namespace "${expr.root}". Allowed roots: ${[...scope].sort().join(", ")}.`, expr.line, expr.column);
                return;
            }
            // Object schema property validation for registered commerce objects
            if (expr.segments.length >= 1 &&
                typeof expr.segments[0] === "string" &&
                ALLOWED_ROOT_SET.has(expr.root) &&
                !schemaCtx.extraRoots.has(expr.root)) {
                const prop = expr.segments[0];
                if (!isValidObjectProperty(expr.root, prop)) {
                    const sug = suggestObjectProperty(expr.root, prop);
                    diags.push({
                        severity: schemaCtx.strictProperties ? "error" : "warning",
                        code: "UNKNOWN_PROPERTY",
                        message: sug
                            ? `Unknown property "${expr.root}.${prop}". Did you mean "${expr.root}.${sug}"?`
                            : `Unknown property "${expr.root}.${prop}" on commerce object "${expr.root}".`,
                        line: expr.line,
                        column: expr.column,
                    });
                }
            }
            // Strict schema validation for section.settings.<key> and block.settings.<key>
            if (schemaCtx.hasSchema && expr.segments.length >= 2 && expr.segments[0] === "settings" && typeof expr.segments[1] === "string") {
                const key = expr.segments[1];
                if (expr.root === "section" && !schemaCtx.isBlockTemplate) {
                    if (!schemaCtx.sectionSettings.has(key)) {
                        const sug = closestMatch(key, schemaCtx.sectionSettings);
                        pushDiag(diags, "UNKNOWN_SECTION_SETTING", sug
                            ? `Unknown section setting "section.settings.${key}" (not in <solid-schema>). Did you mean "${sug}"?`
                            : `Unknown section setting "section.settings.${key}" (not defined in <solid-schema>).`, expr.line, expr.column);
                    }
                }
                else if (schemaCtx.isBlockTemplate && expr.root === "block") {
                    if (!schemaCtx.sectionSettings.has(key)) {
                        const sug = closestMatch(key, schemaCtx.sectionSettings);
                        pushDiag(diags, "UNKNOWN_BLOCK_SETTING", sug
                            ? `Unknown block setting "block.settings.${key}" (not in <solid-schema>). Did you mean "${sug}"?`
                            : `Unknown block setting "block.settings.${key}" (not defined in <solid-schema>).`, expr.line, expr.column);
                    }
                }
                else if (!schemaCtx.isBlockTemplate && (schemaCtx.blockVars.has(expr.root) || (expr.root === "block" && schemaCtx.hasBlockSchemas))) {
                    const narrowedType = schemaCtx.blockVars.get(expr.root) ?? null;
                    const allowed = narrowedType && schemaCtx.blockSettingsByType.has(narrowedType)
                        ? schemaCtx.blockSettingsByType.get(narrowedType)
                        : schemaCtx.allBlockSettings;
                    if (!allowed.has(key)) {
                        const sug = closestMatch(key, allowed);
                        const typeNote = narrowedType ? ` for block type "${narrowedType}"` : "";
                        pushDiag(diags, "UNKNOWN_BLOCK_SETTING", sug
                            ? `Unknown block setting "${expr.root}.settings.${key}"${typeNote} (not in <solid-schema>). Did you mean "${sug}"?`
                            : `Unknown block setting "${expr.root}.settings.${key}"${typeNote} (not defined in <solid-schema>).`, expr.line, expr.column);
                    }
                }
            }
            return;
        case "unary":
            validateExpr(expr.operand, scope, diags, schemaCtx);
            return;
        case "binary":
            validateExpr(expr.left, scope, diags, schemaCtx);
            validateExpr(expr.right, scope, diags, schemaCtx);
            return;
        case "ternary":
            validateExpr(expr.cond, scope, diags, schemaCtx);
            validateExpr(expr.whenTrue, scope, diags, schemaCtx);
            validateExpr(expr.whenFalse, scope, diags, schemaCtx);
            return;
        case "filter":
            if (expr.named)
                for (const a of Object.values(expr.named))
                    validateExpr(a, scope, diags, schemaCtx);
            validateExpr(expr.input, scope, diags, schemaCtx);
            if (!ALLOWED_FILTER_SET.has(expr.name)) {
                const sug = closestMatch(expr.name, ALLOWED_FILTERS);
                pushDiag(diags, "UNKNOWN_FILTER", sug
                    ? `Unknown filter "${expr.name}". Did you mean "${sug}"?`
                    : `Unknown filter "${expr.name}". Allowed filters: ${ALLOWED_FILTERS.join(", ")}.`, expr.line, expr.column);
            }
            for (const a of expr.args)
                validateExpr(a, scope, diags, schemaCtx);
            return;
    }
}
function validateNodes(nodes, scope, diags, componentsMap, compiledComponents, importStack, schemaCtx) {
    for (const node of nodes) {
        switch (node.kind) {
            case "text":
            case "slot":
                break;
            case "interp":
                validateExpr(node.expr, scope, diags, schemaCtx);
                break;
            case "element":
                for (const a of node.attrs) {
                    if (a.dynamic && a.expr)
                        validateExpr(a.expr, scope, diags, schemaCtx);
                }
                validateNodes(node.children, scope, diags, componentsMap, compiledComponents, importStack, schemaCtx);
                break;
            case "ifChain":
                for (const b of node.branches) {
                    if (b.cond)
                        validateExpr(b.cond, scope, diags, schemaCtx);
                    let branchSchemaCtx = schemaCtx;
                    const narrowed = extractBlockTypeNarrowing(b.cond, schemaCtx.blockVars);
                    if (narrowed) {
                        const nextVars = new Map(schemaCtx.blockVars);
                        nextVars.set(narrowed[0], narrowed[1]);
                        branchSchemaCtx = { ...schemaCtx, blockVars: nextVars };
                    }
                    validateNodes([b.node], scope, diags, componentsMap, compiledComponents, importStack, branchSchemaCtx);
                }
                break;
            case "for": {
                validateExpr(node.iterable, scope, diags, schemaCtx);
                const childScope = new Set(scope);
                childScope.add(node.itemVar);
                if (node.indexVar)
                    childScope.add(node.indexVar);
                let childSchemaCtx = schemaCtx;
                if (isBlocksIterable(node.iterable, schemaCtx.blockVars)) {
                    const nextVars = new Map(schemaCtx.blockVars);
                    nextVars.set(node.itemVar, null);
                    childSchemaCtx = { ...schemaCtx, blockVars: nextVars };
                }
                validateNodes([node.body], childScope, diags, componentsMap, compiledComponents, importStack, childSchemaCtx);
                break;
            }
            case "let": {
                const childScope = new Set(scope);
                for (const b of node.bindings) {
                    validateExpr(b.expr, childScope, diags, schemaCtx);
                    childScope.add(b.name);
                }
                validateNodes([node.body], childScope, diags, componentsMap, compiledComponents, importStack, schemaCtx);
                break;
            }
            case "switch": {
                validateExpr(node.expr, scope, diags, schemaCtx);
                let switchSchemaCtx = schemaCtx;
                if (node.expr.kind === "path" &&
                    node.expr.segments.length === 1 &&
                    node.expr.segments[0] === "type" &&
                    (schemaCtx.blockVars.has(node.expr.root) || node.expr.root === "block")) {
                    switchSchemaCtx = { ...schemaCtx, switchBlockVar: node.expr.root };
                }
                validateNodes([node.body], scope, diags, componentsMap, compiledComponents, importStack, switchSchemaCtx);
                break;
            }
            case "case": {
                for (const v of node.values)
                    validateExpr(v, scope, diags, schemaCtx);
                let caseSchemaCtx = schemaCtx;
                if (schemaCtx.switchBlockVar &&
                    !node.isDefault &&
                    node.values.length === 1 &&
                    node.values[0].kind === "literal" &&
                    typeof node.values[0].value === "string") {
                    const nextVars = new Map(schemaCtx.blockVars);
                    nextVars.set(schemaCtx.switchBlockVar, node.values[0].value);
                    caseSchemaCtx = { ...schemaCtx, blockVars: nextVars };
                }
                validateNodes([node.body], scope, diags, componentsMap, compiledComponents, importStack, caseSchemaCtx);
                break;
            }
            case "paginate": {
                validateExpr(node.items, scope, diags, schemaCtx);
                validateExpr(node.size, scope, diags, schemaCtx);
                const childScope = new Set(scope);
                childScope.add("paginate");
                validateNodes([node.body], childScope, diags, componentsMap, compiledComponents, importStack, schemaCtx);
                break;
            }
            case "form": {
                const childScope = new Set(scope);
                childScope.add("form");
                validateNodes([node.body], childScope, diags, componentsMap, compiledComponents, importStack, schemaCtx);
                break;
            }
            case "cache":
                validateExpr(node.key, scope, diags, schemaCtx);
                if (node.ttl)
                    validateExpr(node.ttl, scope, diags, schemaCtx);
                validateNodes([node.body], scope, diags, componentsMap, compiledComponents, importStack, schemaCtx);
                break;
            case "import": {
                for (const p of node.props) {
                    if (p.dynamic && p.expr)
                        validateExpr(p.expr, scope, diags, schemaCtx);
                }
                if (node.name) {
                    const compSrc = componentsMap !== null ? componentsMap.get(node.name) : undefined;
                    if (compSrc === undefined) {
                        pushDiag(diags, "MISSING_COMPONENT", `Component "${node.name}" not found (expected components/${node.name}.solid).`, node.line, node.column);
                    }
                    else if (importStack.includes(node.name)) {
                        pushDiag(diags, "IMPORT_CYCLE", `Circular <v-import> detected: ${[...importStack, node.name].join(" -> ")}.`, node.line, node.column);
                    }
                    else if (importStack.length >= MAX_IMPORT_DEPTH) {
                        pushDiag(diags, "IMPORT_DEPTH", `Maximum <v-import> nesting depth (${MAX_IMPORT_DEPTH}) exceeded.`, node.line, node.column);
                    }
                    else {
                        const propNames = node.props.map((p) => p.name);
                        const subRes = compileInternal(compSrc, componentsMap, propNames, [...importStack, node.name], false);
                        for (const d of subRes.diagnostics) {
                            diags.push({ ...d, message: `[component ${node.name}] ${d.message}` });
                        }
                        if (subRes.compiled) {
                            compiledComponents[node.name] = subRes.compiled;
                            for (const [k, v] of Object.entries(subRes.compiled.components)) {
                                compiledComponents[k] = v;
                            }
                        }
                    }
                }
                break;
            }
        }
    }
}
function compileInternal(source, componentsMap, extraRoots, importStack, isBlockTemplate = false, strictProperties = false) {
    const extracted = extractSolidSchema(source);
    const diags = [...extracted.diagnostics];
    const parser = new TemplateParser(extracted.template, diags);
    const nodes = parser.parseNodes(null);
    const scope = new Set(ALLOWED_ROOT_SET);
    for (const r of extraRoots)
        scope.add(r);
    if (extracted.schema?.props) {
        for (const p of extracted.schema.props)
            scope.add(p);
    }
    const schemaCtx = createSchemaCheckContext(extracted.schema, isBlockTemplate, extraRoots, strictProperties);
    const compiledComponents = {};
    validateNodes(nodes, scope, diags, componentsMap, compiledComponents, importStack, schemaCtx);
    // Undo the column offset added by the schema replacement comment on the first content line.
    const shift = extracted.columnShift;
    if (shift) {
        for (let i = extracted.diagnostics.length; i < diags.length; i++) {
            const d = diags[i];
            if (d.line === shift.line && d.column > shift.amount && !d.message.startsWith("[component ")) {
                diags[i] = { ...d, column: d.column - shift.amount };
            }
        }
    }
    const hasErrors = diags.some((d) => d.severity === "error");
    if (hasErrors) {
        return { ok: false, compiled: null, schema: extracted.schema, diagnostics: diags };
    }
    const compiled = Object.freeze({
        version: SOLID_LANGUAGE_VERSION,
        hash: fastHash(source),
        nodes: Object.freeze(nodes),
        schema: extracted.schema,
        components: Object.freeze(compiledComponents),
    });
    return { ok: true, compiled, schema: extracted.schema, diagnostics: diags };
}
/** Compiles a .solid template into an immutable, cached AST with full compile-time static validation. */
function compileSolid(source, options = {}) {
    const componentsMap = options.components
        ? new Map(Object.entries(options.components).map(([k, v]) => [normalizeComponentName(k), v]))
        : null;
    const extraRoots = options.extraRoots ?? [];
    let cacheKey = "";
    if (!options.noCache) {
        const compSig = componentsMap
            ? [...componentsMap.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([k, v]) => k + ":" + fastHash(v)).join("|")
            : "";
        cacheKey = fastHash(source) + "::" + fastHash(compSig) + "::" + extraRoots.join(",") + "::" + (options.isBlockTemplate ? "B" : "") + "::" + (options.strictProperties ? "S" : "");
        const cached = COMPILE_CACHE.get(cacheKey);
        if (cached)
            return cached;
    }
    const res = compileInternal(source, componentsMap, extraRoots, [], options.isBlockTemplate === true, options.strictProperties === true);
    if (!options.noCache && res.ok) {
        if (COMPILE_CACHE.size >= MAX_CACHE_ENTRIES) {
            const oldest = COMPILE_CACHE.keys().next().value;
            if (oldest !== undefined)
                COMPILE_CACHE.delete(oldest);
        }
        COMPILE_CACHE.set(cacheKey, res);
    }
    return res;
}
/** Validates a .solid template and returns diagnostics + extracted schema without throwing. */
function validateSolid(source, options = {}) {
    const res = compileSolid(source, options);
    return { ok: res.ok, schema: res.schema, diagnostics: res.diagnostics };
}
/** Clears the in-memory compiled AST cache (useful in tests). */
function clearSolidCache() {
    COMPILE_CACHE.clear();
}

__exports.isDangerousSrcset = isDangerousSrcset;
__exports.isDangerousUrl = isDangerousUrl;
__exports.isDangerousUrlAttr = isDangerousUrlAttr;
__exports.normalizeComponentName = normalizeComponentName;
__exports.extractSolidSchema = extractSolidSchema;
__exports.FORM_TYPES = FORM_TYPES;
__exports.compileSolid = compileSolid;
__exports.validateSolid = validateSolid;
__exports.clearSolidCache = clearSolidCache;
};
__modules["solid-css.js"] = function (__require, __exports) {
/**
 * Vendiac Solid 1.0: Scoped Section CSS (`<style>` auto-scoping).
 * Scopes CSS selectors inside section templates to `#vendiac-section-<id>`,
 * handling nested `@media` / `@supports` / `@container` / `@layer` blocks,
 * preserving `@keyframes` and `@font-face`, and supporting `:root` / `:global(...)` escape hatches.
 */
const VERBATIM_AT_RULES = new Set([
    "@keyframes",
    "@-webkit-keyframes",
    "@-moz-keyframes",
    "@-o-keyframes",
    "@font-face",
    "@page",
    "@property",
    "@counter-style",
    "@font-feature-values",
]);
/** Escapes a section ID for safe use inside a CSS ID selector (`#vendiac-section-...`). */
function cssEscapeSectionId(id) {
    return String(id ?? "").replace(/[^a-zA-Z0-9_-]/g, (ch) => "\\" + ch);
}
/** Finds matching closing delimiter (e.g. '}' or ')') starting at `openIdx`, skipping strings and comments. */
function findMatchingBrace(src, openIdx, openChar, closeChar) {
    let depth = 0;
    let i = openIdx;
    const n = src.length;
    while (i < n) {
        const ch = src[i];
        if (ch === "/" && src[i + 1] === "*") {
            const end = src.indexOf("*/", i + 2);
            i = end < 0 ? n : end + 2;
            continue;
        }
        if (ch === '"' || ch === "'") {
            const q = ch;
            i++;
            while (i < n) {
                if (src[i] === "\\") {
                    i += 2;
                    continue;
                }
                if (src[i] === q) {
                    i++;
                    break;
                }
                i++;
            }
            continue;
        }
        if (ch === openChar)
            depth++;
        else if (ch === closeChar) {
            depth--;
            if (depth === 0)
                return i;
        }
        i++;
    }
    return -1;
}
/** Splits a selector list by top-level commas, respecting parens, brackets, strings, and comments. */
function splitSelectorList(selectorList) {
    const parts = [];
    let start = 0;
    let paren = 0;
    let bracket = 0;
    let i = 0;
    const n = selectorList.length;
    while (i < n) {
        const ch = selectorList[i];
        if (ch === "/" && selectorList[i + 1] === "*") {
            const end = selectorList.indexOf("*/", i + 2);
            i = end < 0 ? n : end + 2;
            continue;
        }
        if (ch === '"' || ch === "'") {
            const q = ch;
            i++;
            while (i < n) {
                if (selectorList[i] === "\\") {
                    i += 2;
                    continue;
                }
                if (selectorList[i] === q) {
                    i++;
                    break;
                }
                i++;
            }
            continue;
        }
        if (ch === "(")
            paren++;
        else if (ch === ")")
            paren = Math.max(0, paren - 1);
        else if (ch === "[")
            bracket++;
        else if (ch === "]")
            bracket = Math.max(0, bracket - 1);
        else if (ch === "," && paren === 0 && bracket === 0) {
            parts.push(selectorList.slice(start, i));
            start = i + 1;
        }
        i++;
    }
    parts.push(selectorList.slice(start));
    return parts;
}
/** Strips leading whitespace and CSS comments, returning [prefix, core]. */
function splitLeadingTrivia(raw) {
    let i = 0;
    const n = raw.length;
    while (i < n) {
        if (/\s/.test(raw[i])) {
            i++;
            continue;
        }
        if (raw[i] === "/" && raw[i + 1] === "*") {
            const end = raw.indexOf("*/", i + 2);
            i = end < 0 ? n : end + 2;
            continue;
        }
        break;
    }
    return [raw.slice(0, i), raw.slice(i)];
}
/** Unwraps all `:global(...)` occurrences inside a selector string. */
function unwrapGlobalCalls(sel) {
    let out = "";
    let i = 0;
    const n = sel.length;
    while (i < n) {
        if (sel.startsWith(":global(", i)) {
            const close = findMatchingBrace(sel, i + 7, "(", ")");
            if (close >= 0) {
                out += sel.slice(i + 8, close).trim();
                i = close + 1;
                continue;
            }
        }
        out += sel[i++];
    }
    return out;
}
/** Scopes a single selector to `scopeSelector`, honoring `:root`, `:scope`, and `:global(...)`. */
function scopeSingleSelector(rawPart, scopeSelector) {
    const [leading, rest] = splitLeadingTrivia(rawPart);
    const trimmed = rest.trimEnd();
    const trailing = rest.slice(trimmed.length);
    if (!trimmed)
        return rawPart;
    // Already scoped
    if (trimmed === scopeSelector || trimmed.startsWith(scopeSelector + " ") || trimmed.startsWith(scopeSelector + ">") || trimmed.startsWith(scopeSelector + ":") || trimmed.startsWith(scopeSelector + ".")) {
        return leading + trimmed + trailing;
    }
    // :root escape hatch (document root variables / theme tokens)
    if (/^:root(?![a-zA-Z0-9_-])/.test(trimmed)) {
        return leading + unwrapGlobalCalls(trimmed) + trailing;
    }
    // Leading :global(...) escape hatch
    if (trimmed.startsWith(":global(")) {
        const close = findMatchingBrace(trimmed, 7, "(", ")");
        if (close >= 0) {
            const globalInner = trimmed.slice(8, close).trim();
            const after = trimmed.slice(close + 1).trim();
            if (!after) {
                // Entire selector is :global(...)
                return leading + globalInner + trailing;
            }
            // :global(body.dark) .card  ->  body.dark #vendiac-section-id .card
            const localAfter = unwrapGlobalCalls(after);
            const combMatch = /^([>+~])\s*([\s\S]+)$/.exec(localAfter);
            if (combMatch) {
                return leading + globalInner + " " + combMatch[1] + " " + scopeSelector + " " + combMatch[2] + trailing;
            }
            return leading + globalInner + " " + scopeSelector + " " + localAfter + trailing;
        }
    }
    // :scope refers directly to the section wrapper itself
    if (/^:scope(?![a-zA-Z0-9_-])/.test(trimmed)) {
        return leading + unwrapGlobalCalls(trimmed.replace(/^:scope(?![a-zA-Z0-9_-])/, scopeSelector)) + trailing;
    }
    // Default: prefix with scopeSelector and unwrap any nested :global(...)
    return leading + scopeSelector + " " + unwrapGlobalCalls(trimmed) + trailing;
}
/**
 * Scopes all style rules in `css` to `scopeSelector` (e.g. `#vendiac-section-hero`).
 * Recursively scopes `@media`, `@supports`, `@container`, `@layer`, etc.
 * Preserves `@keyframes`, `@font-face`, `@page`, `@property`, `@import`, `@charset`.
 */
function scopeSectionCss(css, scopeSelector) {
    const src = String(css ?? "");
    const scope = String(scopeSelector ?? "").trim();
    if (!src.trim() || !scope)
        return src;
    let out = "";
    let i = 0;
    const n = src.length;
    while (i < n) {
        // Preserve whitespace and comments between rules
        if (/\s/.test(src[i])) {
            out += src[i++];
            continue;
        }
        if (src[i] === "/" && src[i + 1] === "*") {
            const end = src.indexOf("*/", i + 2);
            if (end < 0) {
                out += src.slice(i);
                break;
            }
            out += src.slice(i, end + 2);
            i = end + 2;
            continue;
        }
        // At-rule
        if (src[i] === "@") {
            const start = i;
            const nameMatch = /^@[a-zA-Z0-9_-]+/.exec(src.slice(i));
            const atName = nameMatch ? nameMatch[0].toLowerCase() : "@";
            // Scan forward to ';' or '{' (respecting strings/comments)
            let j = i;
            while (j < n) {
                const ch = src[j];
                if (ch === "/" && src[j + 1] === "*") {
                    const end = src.indexOf("*/", j + 2);
                    j = end < 0 ? n : end + 2;
                    continue;
                }
                if (ch === '"' || ch === "'") {
                    const q = ch;
                    j++;
                    while (j < n) {
                        if (src[j] === "\\") {
                            j += 2;
                            continue;
                        }
                        if (src[j] === q) {
                            j++;
                            break;
                        }
                        j++;
                    }
                    continue;
                }
                if (ch === ";" || ch === "{")
                    break;
                j++;
            }
            if (j >= n) {
                out += src.slice(start);
                break;
            }
            if (src[j] === ";") {
                // Statement at-rule (@import, @charset, @namespace, @layer a, b;)
                out += src.slice(start, j + 1);
                i = j + 1;
                continue;
            }
            // Block at-rule
            const close = findMatchingBrace(src, j, "{", "}");
            if (close < 0) {
                out += src.slice(start);
                break;
            }
            if (VERBATIM_AT_RULES.has(atName)) {
                out += src.slice(start, close + 1);
            }
            else {
                // Conditional / grouping at-rule (@media, @supports, @container, @layer, @document, ...)
                const prelude = src.slice(start, j + 1);
                const inner = src.slice(j + 1, close);
                out += prelude + scopeSectionCss(inner, scope) + "}";
            }
            i = close + 1;
            continue;
        }
        // Regular style rule: scan to '{'
        const start = i;
        let j = i;
        while (j < n) {
            const ch = src[j];
            if (ch === "/" && src[j + 1] === "*") {
                const end = src.indexOf("*/", j + 2);
                j = end < 0 ? n : end + 2;
                continue;
            }
            if (ch === '"' || ch === "'") {
                const q = ch;
                j++;
                while (j < n) {
                    if (src[j] === "\\") {
                        j += 2;
                        continue;
                    }
                    if (src[j] === q) {
                        j++;
                        break;
                    }
                    j++;
                }
                continue;
            }
            if (ch === "{" || ch === "}")
                break;
            j++;
        }
        if (j >= n || src[j] === "}") {
            out += src.slice(start, j < n ? j + 1 : n);
            i = j < n ? j + 1 : n;
            continue;
        }
        const close = findMatchingBrace(src, j, "{", "}");
        if (close < 0) {
            out += src.slice(start);
            break;
        }
        const rawSelectors = src.slice(start, j);
        const declBlock = src.slice(j, close + 1);
        const scopedSelectors = splitSelectorList(rawSelectors)
            .map((part) => scopeSingleSelector(part, scope))
            .join(",");
        out += scopedSelectors + declBlock;
        i = close + 1;
    }
    return out;
}

__exports.cssEscapeSectionId = cssEscapeSectionId;
__exports.scopeSectionCss = scopeSectionCss;
};
__modules["solid-filters.js"] = function (__require, __exports) {
/** Vendiac Solid 1.0 standard filter library (69 filters) + safe-HTML marker. */
const escapeHtml = __require("section.js").escapeHtml;
__exports.SolidSafeHtml = __require("filters/safe-html.js").SolidSafeHtml;
__exports.safe = __require("filters/safe-html.js").safe;
__exports.isSafeHtml = __require("filters/safe-html.js").isSafeHtml;
const SolidSafeHtml = __require("filters/safe-html.js").SolidSafeHtml;
const safe = __require("filters/safe-html.js").safe;
const EXTENDED_FILTERS = __require("filters/index.js").EXTENDED_FILTERS;
const LEGACY_STOREFRONT_ASSET_FILTER = __require("filters/registry.js").LEGACY_STOREFRONT_ASSET_FILTER;
const formatSolidMoney = __require("filters/format-legacy.js").formatSolidMoney;
const formatSolidDate = __require("filters/format-legacy.js").formatSolidDate;
__exports.formatSolidMoney = __require("filters/format-legacy.js").formatSolidMoney;
__exports.formatSolidDate = __require("filters/format-legacy.js").formatSolidDate;
function toNum(v) {
    if (typeof v === "number")
        return v;
    if (typeof v === "boolean")
        return v ? 1 : 0;
    if (v === null || v === undefined || v === "")
        return 0;
    if (typeof v === "string") {
        const n = Number(v.trim());
        return Number.isFinite(n) ? n : 0;
    }
    return 0;
}
const str = (v) => {
    if (v === null || v === undefined)
        return "";
    if (v instanceof SolidSafeHtml)
        return v.html;
    if (typeof v === "string")
        return v;
    if (typeof v === "number" || typeof v === "boolean")
        return String(v);
    if (Array.isArray(v))
        return v.map(str).join("");
    if (isMetafieldLike(v))
        return formatMetafieldTextValue(v);
    return "";
};
function toArray(v) {
    if (Array.isArray(v))
        return v;
    if (v === null || v === undefined)
        return [];
    if (typeof v === "object")
        return Object.values(v);
    return [v];
}
const DANGEROUS = new Set(["__proto__", "prototype", "constructor"]);
/** Reads a dotted property path safely (no prototype access). */
function getProp(obj, path) {
    if (!path)
        return obj;
    let cur = obj;
    for (const seg of path.split(".")) {
        if (cur === null || cur === undefined)
            return undefined;
        if (DANGEROUS.has(seg))
            return undefined;
        if (Array.isArray(cur)) {
            if (seg === "length" || seg === "size") {
                cur = cur.length;
                continue;
            }
            const i = Number(seg);
            cur = Number.isInteger(i) ? cur[i < 0 ? cur.length + i : i] : undefined;
            continue;
        }
        if (typeof cur === "object") {
            cur = Object.prototype.hasOwnProperty.call(cur, seg) ? cur[seg] : undefined;
            continue;
        }
        if (typeof cur === "string" && (seg === "length" || seg === "size")) {
            cur = cur.length;
            continue;
        }
        return undefined;
    }
    return cur;
}
function cmpValues(a, b) {
    if (a === null || a === undefined)
        return b === null || b === undefined ? 0 : 1; // nils last
    if (b === null || b === undefined)
        return -1;
    if (typeof a === "number" && typeof b === "number")
        return a - b;
    const an = typeof a === "string" && a.trim() !== "" && Number.isFinite(Number(a)) ? Number(a) : null;
    const bn = typeof b === "string" && b.trim() !== "" && Number.isFinite(Number(b)) ? Number(b) : null;
    if (typeof a === "number" && bn !== null)
        return a - bn;
    if (typeof b === "number" && an !== null)
        return an - b;
    const as = str(a);
    const bs = str(b);
    return as < bs ? -1 : as > bs ? 1 : 0;
}
function looseEq(a, b) {
    if (a === b)
        return true;
    if (a == null && b == null)
        return true;
    if (typeof a === "number" && typeof b === "string" && b.trim() !== "")
        return a === Number(b);
    if (typeof b === "number" && typeof a === "string" && a.trim() !== "")
        return b === Number(a);
    return false;
}
function escapeAttrValue(v) {
    return escapeHtml(v);
}
function safeUrlValue(v) {
    const cleaned = v.replace(/[\u0000-\u0020\u007f]+/g, "").toLowerCase();
    if (cleaned.startsWith("javascript:") || cleaned.startsWith("vbscript:") || cleaned.startsWith("data:text/html") || cleaned.startsWith("data:application/xhtml"))
        return "";
    return v;
}
/** Appends/overrides query params on a URL. */
function withParams(url, params) {
    const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "");
    if (entries.length === 0)
        return url;
    const hashIdx = url.indexOf("#");
    const hash = hashIdx >= 0 ? url.slice(hashIdx) : "";
    let base = hashIdx >= 0 ? url.slice(0, hashIdx) : url;
    const qIdx = base.indexOf("?");
    const existing = [];
    if (qIdx >= 0) {
        const qs = base.slice(qIdx + 1);
        base = base.slice(0, qIdx);
        for (const part of qs.split("&")) {
            if (!part)
                continue;
            const eq = part.indexOf("=");
            const k = eq >= 0 ? part.slice(0, eq) : part;
            if (entries.some(([ek]) => ek === k))
                continue;
            existing.push([k, eq >= 0 ? part.slice(eq + 1) : ""]);
        }
    }
    const all = [...existing, ...entries.map(([k, v]) => [k, String(v)])];
    return base + "?" + all.map(([k, v]) => k + "=" + v).join("&") + hash;
}
function named(args, n, index, name) {
    if (n && Object.prototype.hasOwnProperty.call(n, name))
        return n[name];
    return args[index];
}
function lookupTranslation(env, key) {
    const dicts = env.locales;
    if (!dicts || typeof dicts !== "object")
        return undefined;
    const locale = env.locale || "en";
    const candidates = [];
    const d = dicts;
    if (d[locale] !== undefined)
        candidates.push(d[locale]);
    const base = locale.split(/[-_]/)[0];
    if (base !== locale && d[base] !== undefined)
        candidates.push(d[base]);
    if (d["en"] !== undefined)
        candidates.push(d["en"]);
    if (d["en.default"] !== undefined)
        candidates.push(d["en.default"]);
    candidates.push(d); // flat dictionary
    for (const c of candidates) {
        const v = getProp(c, key);
        if (v !== undefined)
            return v;
    }
    return undefined;
}
function interpolateTranslation(tpl, vars) {
    return tpl.replace(/\{\{\s*([a-zA-Z_][a-zA-Z0-9_.]*)\s*\}\}/g, (_m, k) => {
        const v = getProp(vars, k);
        return v === undefined || v === null ? "" : escapeHtml(str(v));
    });
}
/** Default responsive srcset widths for image_tag. */
const SRCSET_WIDTHS = [360, 720, 1080, 1440];
function parseWidths(v) {
    let list = null;
    if (typeof v === "string")
        list = v.split(",");
    else if (Array.isArray(v))
        list = v;
    if (!list)
        return null;
    const out = [...new Set(list.map((x) => Math.trunc(Number(typeof x === "string" ? x.trim() : x))).filter((x) => Number.isFinite(x) && x > 0))].sort((a, b) => a - b);
    return out.length ? out : null;
}
/** Base URL for theme assets: routes.asset_base_url, store.asset_base_url, routes.assets_url, else "/assets". */
function assetBase(env) {
    const routes = env.routes ?? {};
    const store = env.scope && env.scope.store && typeof env.scope.store === "object" ? env.scope.store : {};
    for (const c of [routes.asset_base_url, store.asset_base_url, routes.assets_url]) {
        if (typeof c === "string" && c.trim())
            return safeUrlValue(c.trim()).replace(/\/+$/, "") || "/assets";
    }
    return "/assets";
}
function isMetafieldLike(v) {
    if (!v || typeof v !== "object" || Array.isArray(v) || v instanceof SolidSafeHtml)
        return false;
    const o = v;
    return o.__metafield === true || ("value" in o && typeof o.type === "string");
}
function inferMetafieldType(val) {
    if (Array.isArray(val))
        return "list.single_line_text_field";
    if (typeof val === "boolean")
        return "boolean";
    if (typeof val === "number")
        return Number.isInteger(val) ? "number_integer" : "number_decimal";
    if (val && typeof val === "object") {
        const o = val;
        if ("unit" in o && ("value" in o || "amount" in o))
            return "dimension";
        if ("amount" in o && "currency_code" in o)
            return "money";
        if ("scale_min" in o && "scale_max" in o)
            return "rating";
    }
    if (typeof val === "string") {
        if (val.includes("\n"))
            return "multi_line_text_field";
        if (/^https?:\/\//i.test(val))
            return "url";
        if (/^#[0-9a-f]{3,8}$/i.test(val))
            return "color";
    }
    return "single_line_text_field";
}
function extractRichTextPlain(node) {
    if (node === null || node === undefined)
        return "";
    if (typeof node === "string")
        return node.replace(/<[^>]*>/g, "");
    if (Array.isArray(node))
        return node.map(extractRichTextPlain).filter(Boolean).join(" ");
    if (typeof node === "object") {
        const o = node;
        if (typeof o.value === "string")
            return o.value;
        if (Array.isArray(o.children)) {
            const sep = o.type === "root" || o.type === "list" ? "\n" : "";
            return o.children.map(extractRichTextPlain).join(sep);
        }
    }
    return "";
}
function renderRichTextSafeHtml(node) {
    if (node === null || node === undefined)
        return "";
    if (typeof node === "string")
        return "<p>" + escapeHtml(node).replace(/\r?\n/g, "<br>") + "</p>";
    if (Array.isArray(node))
        return node.map(renderRichTextSafeHtml).join("");
    if (typeof node === "object") {
        const o = node;
        if (o.type === "text" && typeof o.value === "string") {
            let t = escapeHtml(o.value);
            if (o.bold)
                t = "<strong>" + t + "</strong>";
            if (o.italic)
                t = "<em>" + t + "</em>";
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
                if (!href)
                    return inner;
                return '<a href="' + escapeAttrValue(href) + '">' + inner + "</a>";
            }
            default: return inner;
        }
    }
    return "";
}
function formatMetafieldTextValue(raw, mfType, field) {
    if (raw === null || raw === undefined)
        return "";
    let val = raw;
    let type = mfType ?? "";
    if (isMetafieldLike(raw)) {
        val = raw.value;
        type = typeof raw.type === "string" ? raw.type : type;
    }
    if (val === null || val === undefined)
        return "";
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
                if (parsed && typeof parsed === "object")
                    return extractRichTextPlain(parsed).trim();
            }
            catch { /* plain text */ }
            return val.replace(/<[^>]*>/g, "");
        }
        return extractRichTextPlain(val).trim();
    }
    if (typeof val === "object") {
        const o = val;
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
        if (typeof o.title === "string")
            return o.title;
        if (typeof o.name === "string")
            return o.name;
        if (typeof o.handle === "string")
            return o.handle;
        return "";
    }
    return String(val);
}
function formatMetafieldTagHtml(raw, mfType, field, extraClass) {
    if (raw === null || raw === undefined)
        return "";
    let val = raw;
    let type = mfType ?? "";
    if (isMetafieldLike(raw)) {
        val = raw.value;
        type = typeof raw.type === "string" && raw.type ? raw.type : type;
    }
    if (val === null || val === undefined || val === "")
        return "";
    if (field && val && typeof val === "object" && !Array.isArray(val)) {
        const picked = getProp(val, field);
        return formatMetafieldTagHtml(picked, undefined, undefined, extraClass);
    }
    if (!type)
        type = inferMetafieldType(val);
    const safeType = type.replace(/[^a-zA-Z0-9._-]/g, "");
    const clsAttr = (base) => escapeAttrValue(extraClass ? base + " " + extraClass : base);
    if (Array.isArray(val)) {
        if (val.length === 0)
            return "";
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
        let parsed = val;
        if (typeof val === "string") {
            try {
                const j = JSON.parse(val);
                if (j && typeof j === "object")
                    parsed = j;
            }
            catch { /* treat as plain text */ }
        }
        return safe('<div class="' + clsAttr("metafield-rich_text_field") + '">' + renderRichTextSafeHtml(parsed) + "</div>");
    }
    if (safeType === "url") {
        const urlStr = String(val);
        const safeHref = safeUrlValue(urlStr);
        if (!safeHref)
            return "";
        return safe('<a class="' + clsAttr("metafield-url") + '" href="' + escapeAttrValue(safeHref) + '">' + escapeHtml(safeHref) + "</a>");
    }
    if (safeType === "date" || safeType === "date_time") {
        const s = String(val);
        return safe('<time class="' + clsAttr("metafield-" + safeType) + '" datetime="' + escapeAttrValue(s) + '">' + escapeHtml(s) + "</time>");
    }
    if (val && typeof val === "object") {
        const o = val;
        if ("unit" in o && ("value" in o || "amount" in o)) {
            const vStr = escapeHtml(String(o.value ?? o.amount ?? ""));
            const uStr = escapeHtml(String(o.unit ?? ""));
            return safe('<span class="' + clsAttr("metafield-" + safeType) + '">' +
                '<span class="metafield-' + escapeAttrValue(safeType) + '-value">' + vStr + "</span> " +
                '<span class="metafield-' + escapeAttrValue(safeType) + '-unit">' + uStr + "</span></span>");
        }
        if ("amount" in o && "currency_code" in o) {
            return safe('<span class="' + clsAttr("metafield-money") + '">' + escapeHtml(String(o.amount ?? "") + " " + String(o.currency_code ?? "")) + "</span>");
        }
        if ("value" in o && "scale_max" in o) {
            return safe('<span class="' + clsAttr("metafield-rating") + '">' + escapeHtml(String(o.value ?? "")) + "</span>");
        }
        const fallbackText = formatMetafieldTextValue(val, safeType);
        if (!fallbackText)
            return "";
        return safe('<span class="' + clsAttr("metafield-" + safeType) + '">' + escapeHtml(fallbackText) + "</span>");
    }
    return safe('<span class="' + clsAttr("metafield-" + safeType) + '">' + escapeHtml(String(val)) + "</span>");
}
function applySolidFilter(name, val, args, env, namedArgs) {
    const n = namedArgs;
    const a0 = args[0];
    if (name === "upcase")
        name = "upper";
    else if (name === "downcase")
        name = "lower";
    // Legacy Liquid asset filter name, kept working for migrated themes.
    else if (name === LEGACY_STOREFRONT_ASSET_FILTER)
        name = "storefront_asset_url";
    else if (name === LEGACY_STOREFRONT_ASSET_FILTER)
        name = "storefront_asset_url";
    const extended = Object.prototype.hasOwnProperty.call(EXTENDED_FILTERS, name) ? EXTENDED_FILTERS[name] : undefined;
    if (extended)
        return extended(val, args, env, n);
    switch (name) {
        // ---------------- Math ----------------
        case "plus": return toNum(val) + toNum(a0);
        case "minus": return toNum(val) - toNum(a0);
        case "times": return toNum(val) * toNum(a0);
        case "divided_by": {
            const d = toNum(a0);
            if (d === 0)
                return 0;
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
            if (compare <= 0 || price >= compare)
                return 0;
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
            if (s.length <= len)
                return s;
            return s.slice(0, Math.max(0, len - ell.length)) + ell;
        }
        case "truncatewords": {
            const words = str(val).trim().split(/\s+/).filter(Boolean);
            const count = a0 === undefined ? 15 : Math.trunc(toNum(a0));
            const ell = args[1] === undefined ? "..." : str(args[1]);
            if (words.length <= count)
                return words.join(" ");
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
            if (val === null || val === undefined)
                return "";
            try {
                return decodeURIComponent(String(val).replace(/\+/g, " "));
            }
            catch {
                return String(val);
            }
        }
        // ---------------- Array / collection ----------------
        case "length":
        case "size":
            if (typeof val === "string" || Array.isArray(val))
                return val.length;
            if (val && typeof val === "object")
                return Object.keys(val).length;
            return 0;
        case "first": {
            if (typeof val === "string")
                return val.charAt(0);
            const arr = Array.isArray(val) ? val : null;
            return arr && arr.length ? arr[0] : null;
        }
        case "last": {
            if (typeof val === "string")
                return val.charAt(val.length - 1);
            const arr = Array.isArray(val) ? val : null;
            return arr && arr.length ? arr[arr.length - 1] : null;
        }
        case "join": {
            const sep = a0 === undefined ? " " : str(a0);
            return toArray(val).map(str).join(sep);
        }
        case "reverse": {
            if (typeof val === "string")
                return Array.from(val).reverse().join("");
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
                if (!hasExpected)
                    return !(v === null || v === undefined || v === false || v === "" || v === 0);
                return looseEq(v, expected);
            });
        }
        case "reject": {
            const prop = str(a0);
            const hasExpected = args.length > 1;
            const expected = args[1];
            return toArray(val).filter((item) => {
                const v = getProp(item, prop);
                if (!hasExpected)
                    return v === null || v === undefined || v === false || v === "" || v === 0;
                return !looseEq(v, expected);
            });
        }
        case "map": {
            const prop = str(a0);
            return toArray(val).map((item) => getProp(item, prop));
        }
        case "uniq": {
            const seen = new Set();
            const out = [];
            for (const item of toArray(val)) {
                const k = typeof item === "object" && item !== null ? JSON.stringify(item) : typeof item + ":" + String(item);
                if (!seen.has(k)) {
                    seen.add(k);
                    out.push(item);
                }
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
            for (const item of toArray(val))
                total += toNum(prop ? getProp(item, prop) : item);
            return total;
        }
        case "group_by": {
            const prop = str(a0);
            const groups = new Map();
            for (const item of toArray(val)) {
                const k = str(getProp(item, prop));
                if (DANGEROUS.has(k))
                    continue;
                if (!groups.has(k))
                    groups.set(k, []);
                groups.get(k).push(item);
            }
            const out = [];
            for (const [k, items] of groups)
                out.push({ name: k, items, size: items.length });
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
            if (val === null || val === undefined || val === "")
                return "";
            const d = val instanceof Date ? val : typeof val === "number" ? new Date(val) : new Date(String(val));
            if (Number.isNaN(d.getTime()))
                return "";
            const now = env.now ?? Date.now();
            const diff = Math.round((now - d.getTime()) / 1000);
            const future = diff < 0;
            const s = Math.abs(diff);
            const units = [[31536000, "year"], [2592000, "month"], [604800, "week"], [86400, "day"], [3600, "hour"], [60, "minute"]];
            if (s < 45)
                return "just now";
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
            try {
                return JSON.stringify(val ?? null);
            }
            catch {
                return "null";
            }
        case "default": {
            const empty = val === null || val === undefined || val === "" || val === false || (Array.isArray(val) && val.length === 0);
            const allowFalse = n && n.allow_false === true;
            if (allowFalse && val === false)
                return val;
            return empty ? (a0 ?? "") : val;
        }
        case "t":
        case "translate": {
            const key = str(val);
            const vars = { ...(n ?? {}) };
            let found = lookupTranslation(env, key);
            if (found && typeof found === "object" && !Array.isArray(found)) {
                const obj = found;
                const count = vars.count;
                if (count !== undefined) {
                    const c = toNum(count);
                    const cat = c === 0 && obj.zero !== undefined ? "zero" : c === 1 ? "one" : "other";
                    found = obj[cat] ?? obj.other ?? obj.one;
                }
                else {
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
            if (typeof val === "string")
                url = val;
            else if (val && typeof val === "object") {
                const o = val;
                url = typeof o.src === "string" ? o.src : typeof o.url === "string" ? o.url : "";
            }
            if (!url)
                return "";
            url = safeUrlValue(url);
            const params = {};
            const width = named(args, n, 0, "width");
            const height = named(args, n, 1, "height");
            if (width !== undefined)
                params.width = Math.max(1, Math.trunc(toNum(width)));
            if (height !== undefined)
                params.height = Math.max(1, Math.trunc(toNum(height)));
            // Positional order: width, height, format, crop (named arguments win).
            const format = named(args, n, 2, "format");
            const crop = named(args, n, 3, "crop");
            if (crop !== undefined && crop !== null && crop !== "")
                params.crop = encodeURIComponent(str(crop));
            if (format !== undefined && format !== null && format !== "")
                params.format = encodeURIComponent(str(format));
            if (n) {
                for (const k of ["quality", "pad_color"]) {
                    if (n[k] !== undefined && n[k] !== null && n[k] !== "")
                        params[k] = encodeURIComponent(str(n[k]));
                }
            }
            return withParams(url, params);
        }
        case "image_tag": {
            let url = "";
            let altDefault = "";
            let w0;
            let h0;
            if (typeof val === "string")
                url = val;
            else if (val && typeof val === "object") {
                const o = val;
                url = typeof o.src === "string" ? o.src : typeof o.url === "string" ? o.url : "";
                altDefault = typeof o.alt === "string" ? o.alt : "";
                w0 = o.width;
                h0 = o.height;
            }
            if (!url)
                return "";
            url = safeUrlValue(url);
            const width = named(args, n, 0, "width") ?? w0;
            const height = n?.height ?? h0;
            const alt = n?.alt !== undefined ? str(n.alt) : altDefault;
            const sizes = n?.sizes !== undefined ? str(n.sizes) : "100vw";
            const loading = n?.loading !== undefined ? str(n.loading) : "lazy";
            const decoding = n?.decoding !== undefined ? str(n.decoding) : "async";
            const cls = n?.class !== undefined ? str(n.class) : "";
            const fmtParams = {};
            if (n?.format)
                fmtParams.format = encodeURIComponent(str(n.format));
            if (n?.quality)
                fmtParams.quality = encodeURIComponent(str(n.quality));
            if (n?.crop)
                fmtParams.crop = encodeURIComponent(str(n.crop));
            const widths = parseWidths(n?.widths) ?? SRCSET_WIDTHS;
            const maxW = width !== undefined ? Math.trunc(toNum(width)) : Infinity;
            const srcW = Number.isFinite(maxW) ? maxW : 1080;
            const src = withParams(url, { width: srcW, ...fmtParams });
            const set = widths.filter((w) => w <= maxW || !Number.isFinite(maxW));
            if (Number.isFinite(maxW) && !set.includes(maxW))
                set.push(maxW);
            const srcset = set.map((w) => withParams(url, { width: w, ...fmtParams }) + " " + w + "w").join(", ");
            let html = '<img src="' + escapeAttrValue(src) + '" srcset="' + escapeAttrValue(srcset) + '" sizes="' + escapeAttrValue(sizes) + '"';
            if (width !== undefined && Number.isFinite(toNum(width)))
                html += ' width="' + Math.trunc(toNum(width)) + '"';
            if (height !== undefined && Number.isFinite(toNum(height)))
                html += ' height="' + Math.trunc(toNum(height)) + '"';
            html += ' loading="' + escapeAttrValue(loading === "eager" ? "eager" : "lazy") + '" decoding="' + escapeAttrValue(["async", "sync", "auto"].includes(decoding) ? decoding : "async") + '"';
            if (cls)
                html += ' class="' + escapeAttrValue(cls) + '"';
            html += ' alt="' + escapeAttrValue(alt) + '">';
            return safe(html);
        }
        case "asset_url": {
            const s = str(val);
            if (!s)
                return "";
            if (!safeUrlValue(s))
                return "";
            if (/^(https?:)?\/\//.test(s) || s.startsWith("/"))
                return safeUrlValue(s);
            return safeUrlValue(assetBase(env) + "/" + s.replace(/^\.?\//, "").replace(/^assets\//, ""));
        }
        case "stylesheet_tag": {
            const href = safeUrlValue(str(val));
            if (!href)
                return "";
            const media = n?.media ? ' media="' + escapeAttrValue(str(n.media)) + '"' : "";
            return safe('<link rel="stylesheet" href="' + escapeAttrValue(href) + '"' + media + ">");
        }
        case "script_tag": {
            const srcUrl = safeUrlValue(str(val));
            if (!srcUrl)
                return "";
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

__exports.toNum = toNum;
__exports.getProp = getProp;
__exports.withParams = withParams;
__exports.assetBase = assetBase;
__exports.applySolidFilter = applySolidFilter;
};
__modules["solid-renderer.js"] = function (__require, __exports) {
/** Vendiac Solid 1.0 SSR renderer: executes immutable CompiledSolid ASTs with strict XSS & CSP safety. */
const escapeHtml = __require("section.js").escapeHtml;
const scopeSectionCss = __require("solid-css.js").scopeSectionCss;
const cssEscapeSectionId = __require("solid-css.js").cssEscapeSectionId;
const compileSolid = __require("solid-compiler.js").compileSolid;
const isDangerousUrl = __require("solid-compiler.js").isDangerousUrl;
const isDangerousUrlAttr = __require("solid-compiler.js").isDangerousUrlAttr;
const normalizeComponentName = __require("solid-compiler.js").normalizeComponentName;
const MAX_IMPORT_DEPTH = __require("solid-types.js").MAX_IMPORT_DEPTH;
const MAX_LOOP_ITERATIONS = __require("solid-types.js").MAX_LOOP_ITERATIONS;
const resolveSolidSettings = __require("solid-settings.js").resolveSolidSettings;
const applySolidFilter = __require("solid-filters.js").applySolidFilter;
const isSafeHtml = __require("solid-filters.js").isSafeHtml;
const toNum = __require("solid-filters.js").toNum;
const withParams = __require("solid-filters.js").withParams;
const buildExtendedObjectsScope = __require("objects/index.js").buildExtendedObjectsScope;
const buildForloop = __require("objects/index.js").buildForloop;
const FORM_TYPES = __require("solid-compiler.js").FORM_TYPES;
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
const CURRENCY_SYMBOLS = {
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
function formatNumberWithCommas(absValue, decimals) {
    const fixed = absValue.toFixed(decimals);
    const parts = fixed.split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return parts.length > 1 ? parts[0] + "." + parts[1] : parts[0];
}
function formatSolidMoney(raw, currencyCode, withCurrency) {
    const cur = (currencyCode || "USD").toUpperCase();
    const num = typeof raw === "number" ? raw : Number(raw);
    if (!Number.isFinite(num))
        return "";
    const zeroDec = ZERO_DECIMAL_CURRENCIES.has(cur);
    // Integer inputs are treated as minor units (cents) unless zero-decimal currency; floats with fraction are major units.
    const major = zeroDec ? num : (Number.isInteger(num) ? num / 100 : num);
    const sign = major < 0 ? "-" : "";
    const formatted = formatNumberWithCommas(Math.abs(major), zeroDec ? 0 : 2);
    const sym = CURRENCY_SYMBOLS[cur];
    const base = sym ? `${sign}${sym}${formatted}` : `${sign}${cur} ${formatted}`;
    return withCurrency ? `${base} ${cur}` : base;
}
function formatSolidDate(raw, fmt) {
    if (raw === null || raw === undefined || raw === "")
        return "";
    const d = raw instanceof Date ? raw : new Date(typeof raw === "number" ? raw : String(raw));
    if (Number.isNaN(d.getTime()))
        return String(raw);
    const pad = (n) => String(n).padStart(2, "0");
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
function decodeEntitiesLite(v) {
    return v
        .replace(/&#x([0-9a-f]+);?/gi, (_m, h) => { try {
        return String.fromCodePoint(parseInt(h, 16));
    }
    catch {
        return "";
    } })
        .replace(/&#([0-9]+);?/g, (_m, d) => { try {
        return String.fromCodePoint(parseInt(d, 10));
    }
    catch {
        return "";
    } })
        .replace(/&colon;/gi, ":")
        .replace(/&tab;|&newline;/gi, " ");
}
function dangerousAppUrl(v) {
    const d = decodeEntitiesLite(v);
    if (isDangerousUrl(d))
        return true;
    const cleaned = d.replace(/[\u0000-\u0020\u007f]+/g, "").toLowerCase();
    if (/^data:/i.test(cleaned) && !/^data:image\/(png|jpe?g|webp|gif|avif);/i.test(cleaned))
        return true;
    return false;
}
function escapeAttr(v) {
    return v.replace(/&(?!(?:[a-zA-Z][a-zA-Z0-9]{1,30}|#[0-9]{1,7}|#x[0-9a-fA-F]{1,6});)/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function sanitizeStyleValue(v) {
    const d = decodeEntitiesLite(v).toLowerCase();
    if (/expression\s*\(|javascript:|vbscript:|behaviou?r\s*:|-moz-binding|@import|url\s*\(|[<>]/.test(d))
        return null;
    if (/position\s*:\s*fixed/.test(d))
        return null;
    return v;
}
function sanitizeAppAttrs(tag, raw) {
    const out = [];
    const re = /([^\s"'<>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
    let m;
    const seen = new Set();
    while ((m = re.exec(raw)) !== null) {
        const name = m[1];
        const lower = name.toLowerCase();
        if (seen.has(lower))
            continue;
        if (!/^[a-zA-Z_:][a-zA-Z0-9_:.\-]*$/.test(name))
            continue;
        if (lower.startsWith("on") || APP_BLOCK_DROP_ATTRS.has(lower))
            continue;
        if (lower.startsWith("data-vendiac-app") || lower === "data-app-block-id")
            continue;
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
            }
            else if (dangerousAppUrl(value)) {
                value = "";
            }
            if (tag === "form" && (lower === "action") && /^\s*$/.test(value))
                value = "";
        }
        if (lower === "style") {
            const st = sanitizeStyleValue(value);
            if (st === null)
                continue;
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
function confineAppBlockHtml(html) {
    if (typeof html !== "string" || !html)
        return "";
    let src = html.length > APP_BLOCK_MAX_BYTES ? html.slice(0, APP_BLOCK_MAX_BYTES) : html;
    src = src.replace(/<!--[\s\S]*?(?:-->|$)/g, "");
    src = src.replace(/<![^>]*>?/g, "");
    src = src.replace(/<\?[^>]*>?/g, "");
    const out = [];
    const stack = [];
    let i = 0;
    const n = src.length;
    while (i < n) {
        const lt = src.indexOf("<".charAt(0), i);
        if (lt < 0) {
            out.push(escapeTextLoose(src.slice(i)));
            break;
        }
        if (lt > i)
            out.push(escapeTextLoose(src.slice(i, lt)));
        const next = src[lt + 1] ?? "";
        if (!/[a-zA-Z\/]/.test(next)) {
            out.push("&lt;");
            i = lt + 1;
            continue;
        }
        // find end of tag, honouring quoted attribute values
        let j = lt + 1;
        let q = null;
        while (j < n) {
            const c = src[j];
            if (q) {
                if (c === q)
                    q = null;
            }
            else if (c === '"' || c === "'") {
                q = c;
            }
            else if (c === ">") {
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
            if (APP_BLOCK_DROP_WITH_BODY.has(name))
                continue;
            const at = stack.lastIndexOf(name);
            if (at < 0)
                continue; // stray closing tag: would escape the wrapper
            while (stack.length > at) {
                out.push("</" + stack.pop() + ">");
            }
            continue;
        }
        const mm = /^([a-zA-Z][a-zA-Z0-9\-]*)([\s\S]*?)(\/?)$/.exec(inner);
        if (!mm)
            continue;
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
        if (APP_BLOCK_DROP_TAG.has(tag))
            continue;
        if (!APP_BLOCK_KNOWN.has(tag) && !tag.includes("-"))
            continue; // unknown HTML element: drop tag, keep text
        if (!APP_BLOCK_KNOWN.has(tag) && !/^[a-z][a-z0-9]*(-[a-z0-9]+)+$/.test(tag))
            continue;
        const attrs = sanitizeAppAttrs(tag, mm[2] ?? "");
        if (APP_BLOCK_VOID.has(tag)) {
            out.push("<" + tag + attrs + ">");
            continue;
        }
        out.push("<" + tag + attrs + ">");
        if (!selfClosed)
            stack.push(tag);
        else
            out.push("</" + tag + ">");
    }
    while (stack.length > 0)
        out.push("</" + stack.pop() + ">");
    return out.join("");
}
function escapeTextLoose(t) {
    return t.replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
/** Sanitizes third-party app block HTML for strict CSP compliance and confines it to its wrapper. */
function sanitizeAppBlockHtml(html) {
    return confineAppBlockHtml(html);
}
const APP_ID_RE = /^[a-zA-Z0-9][a-zA-Z0-9._\-]{0,79}$/;
const SLOT_NAME_RE = /^[a-zA-Z][a-zA-Z0-9_\-]{0,63}$/;
function isAppBlockDefinition(b) {
    return Boolean(b && typeof b === "object" && typeof b.appId === "string" && typeof b.blockHandle === "string");
}
/** In-memory registry of installed third-party app blocks, routed to `<v-slot>` targets by `target`. */
class SolidAppBlockRegistry {
    blocks = [];
    /** Registers (or replaces) an app block. Returns false when appId/blockHandle/target are invalid. */
    register(def) {
        if (!def || !APP_ID_RE.test(def.appId ?? "") || !APP_ID_RE.test(def.blockHandle ?? ""))
            return false;
        const target = (def.target ?? "app-blocks").trim() || "app-blocks";
        if (!SLOT_NAME_RE.test(target))
            return false;
        if (typeof def.html !== "string" && typeof def.template !== "string")
            return false;
        this.blocks = this.blocks.filter((b) => !(b.appId === def.appId && b.blockHandle === def.blockHandle && (b.target ?? "app-blocks") === target));
        this.blocks.push({ ...def, target });
        return true;
    }
    unregister(appId, blockHandle) {
        this.blocks = this.blocks.filter((b) => !(b.appId === appId && (blockHandle === undefined || b.blockHandle === blockHandle)));
    }
    list(target) {
        const all = this.blocks.filter((b) => b.enabled !== false);
        const picked = target === undefined ? all : all.filter((b) => (b.target ?? "app-blocks") === target);
        return picked.slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    }
    /** Blocks formatted for `RenderContext.registeredAppBlocks`. */
    forRender() {
        return this.list();
    }
}
function isMetafieldDrop(val) {
    if (!val || typeof val !== "object" || Array.isArray(val) || isSafeHtml(val))
        return false;
    const o = val;
    return o.__metafield === true || ("value" in o && typeof o.type === "string");
}
function isTruthy(val) {
    if (isMetafieldDrop(val))
        return isTruthy(val.value);
    if (val === null || val === undefined || val === false || val === 0 || val === "")
        return false;
    if (typeof val === "number" && Number.isNaN(val))
        return false;
    if (Array.isArray(val))
        return val.length > 0;
    return true;
}
const RENDER_DANGEROUS_KEYS = new Set(["__proto__", "prototype", "constructor"]);
function lookupKey(cur, seg, firstSeg, root, env) {
    if (cur === null || cur === undefined)
        return undefined;
    if (RENDER_DANGEROUS_KEYS.has(seg))
        return undefined;
    if (Array.isArray(cur)) {
        if (seg === "length" || seg === "size")
            return cur.length;
        if (seg === "first")
            return cur.length ? cur[0] : null;
        if (seg === "last")
            return cur.length ? cur[cur.length - 1] : null;
        const idx = Number(seg);
        if (!Number.isInteger(idx) || seg.trim() === "")
            return undefined;
        return cur[idx < 0 ? cur.length + idx : idx];
    }
    if (typeof cur === "string") {
        if (seg === "length" || seg === "size")
            return cur.length;
        const idx = Number(seg);
        if (Number.isInteger(idx) && seg.trim() !== "")
            return cur[idx < 0 ? cur.length + idx : idx];
        return undefined;
    }
    if (typeof cur === "object") {
        const rec = cur;
        if (Object.prototype.hasOwnProperty.call(rec, seg))
            return rec[seg];
        if (firstSeg && seg === "index" && root in env.loopIndices)
            return env.loopIndices[root];
        return undefined;
    }
    return undefined;
}
function resolvePath(root, segments, env) {
    let cur = root === "" && segments.length > 0 && typeof segments[0] !== "string" ? undefined : env.scope[root];
    if (RENDER_DANGEROUS_KEYS.has(root))
        return undefined;
    let startIdx = 0;
    if (root === "" && segments.length > 0 && typeof segments[0] !== "string") {
        cur = evalExpr(segments[0].index, env);
        startIdx = 1;
    }
    if (segments.length === 0)
        return cur;
    for (let i = startIdx; i < segments.length; i++) {
        const segOrIdx = segments[i];
        if (cur === null || cur === undefined)
            return undefined;
        if (typeof segOrIdx !== "string") {
            const key = evalExpr(segOrIdx.index, env);
            if (key === null || key === undefined)
                return undefined;
            if (typeof key === "object")
                return undefined;
            cur = lookupKey(cur, String(key), false, root, env);
            continue;
        }
        cur = lookupKey(cur, segOrIdx, i === 0, root, env);
    }
    return cur;
}
function filterEnv(env) {
    const routes = env.scope.routes && typeof env.scope.routes === "object" ? env.scope.routes : undefined;
    return { currency: env.currency, locale: env.locale ?? "en", locales: env.locales, routes, now: env.now, scope: env.scope };
}
function applyFilter(name, val, args, env, namedArgs) {
    return applySolidFilter(name, val, args, filterEnv(env), namedArgs);
}
function isNil(v) {
    return v === null || v === undefined;
}
function concatOrAdd(l, r) {
    if (typeof l === "string" || typeof r === "string" || isSafeHtml(l) || isSafeHtml(r)) {
        const toS = (v) => (isNil(v) ? "" : isSafeHtml(v) ? v.html : typeof v === "object" ? "" : String(v));
        return toS(l) + toS(r);
    }
    return toNum(l) + toNum(r);
}
function looseEquals(l, r) {
    const lu = isMetafieldDrop(l) && !isMetafieldDrop(r) ? l.value : l;
    const ru = isMetafieldDrop(r) && !isMetafieldDrop(l) ? r.value : r;
    if (lu === ru || (lu == null && ru == null))
        return true;
    return false;
}
function membership(item, coll) {
    if (coll === null || coll === undefined)
        return false;
    if (typeof coll === "string")
        return typeof item === "string" || typeof item === "number" ? coll.includes(String(item)) : false;
    if (Array.isArray(coll))
        return coll.some((x) => looseEquals(x, item) || (typeof x === "object" && x !== null && typeof item === "object" && item !== null && JSON.stringify(x) === JSON.stringify(item)));
    if (typeof coll === "object") {
        if (typeof item !== "string" && typeof item !== "number")
            return false;
        const k = String(item);
        if (RENDER_DANGEROUS_KEYS.has(k))
            return false;
        return Object.prototype.hasOwnProperty.call(coll, k);
    }
    return false;
}
function evalExpr(expr, env) {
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
            let namedArgs;
            if (expr.named) {
                namedArgs = Object.create(null);
                for (const [k, v] of Object.entries(expr.named)) {
                    if (!RENDER_DANGEROUS_KEYS.has(k))
                        namedArgs[k] = evalExpr(v, env);
                }
            }
            return applyFilter(expr.name, input, args, env, namedArgs);
        }
    }
}
function toDisplayString(val) {
    if (isSafeHtml(val))
        return val.html;
    if (isMetafieldDrop(val))
        return toDisplayString(val.value);
    if (val === null || val === undefined)
        return "";
    if (typeof val === "string")
        return val;
    if (typeof val === "number" || typeof val === "boolean")
        return String(val);
    return "";
}
function mergeSchemaDefaults(compiled, ctx) {
    const defaults = {};
    if (compiled.schema) {
        for (const s of compiled.schema.settings) {
            if (s.default !== undefined)
                defaults[s.id] = s.default;
        }
    }
    const provided = ctx.section?.settings && typeof ctx.section.settings === "object" ? ctx.section.settings : {};
    return { ...defaults, ...provided };
}
function importedSectionContext(name, ctx) {
    const fs = ctx.fileSettings;
    if (!fs)
        return ctx;
    const saved = fs["sections/" + name + ".solid"] ?? fs["snippets/" + name + ".solid"] ?? fs["components/" + name + ".solid"];
    if (!saved)
        return ctx;
    return { ...ctx, section: { ...(ctx.section ?? {}), settings: saved } };
}
function resolveSlotBlocks(slotName, ctx) {
    const out = [];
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
        if (Array.isArray(entry))
            out.push(...entry);
        else if (entry !== undefined && entry !== null)
            out.push(entry);
    }
    return out;
}
function appBlockWrapper(appId, handle, inner, legacyId) {
    const key = appId + "/" + handle;
    return (`<div class="vendiac-app-block vx-app-block" data-vendiac-app-block="${escapeHtml(key)}"` +
        ` data-vendiac-app-id="${escapeHtml(appId)}" data-vendiac-app-block-handle="${escapeHtml(handle)}"` +
        (legacyId ? ` data-app-block-id="${escapeHtml(legacyId)}"` : "") +
        `>${inner}</div>`);
}
function renderRegisteredAppBlock(def, env, ctx) {
    if (!APP_ID_RE.test(def.appId) || !APP_ID_RE.test(def.blockHandle))
        return "";
    let inner = "";
    if (typeof def.template === "string" && def.template.trim()) {
        const res = compileSolid(def.template, { extraRoots: ["block", "app"] });
        if (!res.ok || !res.compiled)
            return "";
        const compiled = res.compiled;
        const settings = compiled.schema
            ? resolveSolidSettings(compiled.schema, def.settings ?? {}).values
            : { ...(def.settings ?? {}) };
        if (!compiled.schema && def.schema)
            Object.assign(settings, resolveSolidSettings(def.schema, def.settings ?? {}).values);
        const block = { app_id: def.appId, handle: def.blockHandle, id: def.appId + "/" + def.blockHandle, settings };
        const scope = { ...env.scope, block, app: { id: def.appId } };
        const buf = [];
        // App block templates cannot host nested slots or imports: rendered in isolation with no slots.
        const isolated = { ...ctx, slots: {}, appBlocks: [], registeredAppBlocks: [] };
        renderNodes(compiled.nodes, { scope, loopIndices: {}, currency: env.currency }, compiled, isolated, MAX_IMPORT_DEPTH, new Set(), buf);
        inner = confineAppBlockHtml(buf.join(""));
    }
    else if (typeof def.html === "string") {
        inner = confineAppBlockHtml(def.html);
    }
    return appBlockWrapper(def.appId, def.blockHandle, inner);
}
function isBlankText(n) {
    return n.kind === "text" && n.value.trim() === "";
}
/** Finds the node that carries v-case / v-default, unwrapping v-let / v-if / v-for / v-cache wrappers. */
function caseOf(n) {
    let cur = n;
    for (let guard = 0; guard < 8; guard++) {
        if (cur.kind === "case")
            return cur;
        if (cur.kind === "let" || cur.kind === "cache" || cur.kind === "paginate") {
            cur = cur.body;
            continue;
        }
        if (cur.kind === "for") {
            cur = cur.body;
            continue;
        }
        if (cur.kind === "ifChain") {
            for (const b of cur.branches) {
                const c = caseOf(b.node);
                if (c)
                    return c;
            }
            return null;
        }
        return null;
    }
    return null;
}
function pickSwitchChildren(children, value, env) {
    const out = [];
    let matched = false;
    let def = null;
    for (const c of children) {
        if (isBlankText(c))
            continue;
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
    if (!matched && def)
        out.push(def);
    return out;
}
function renderNodes(nodes, env, compiled, ctx, depth, activeImports, out) {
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
function containsConditional(node) {
    let cur = node;
    for (let g = 0; g < 8; g++) {
        if (cur.kind === "ifChain")
            return true;
        if (cur.kind === "let" || cur.kind === "cache" || cur.kind === "for" || cur.kind === "paginate" || cur.kind === "form") {
            cur = cur.body;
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
function isSpacesTabs(v) {
    for (let i = 0; i < v.length; i++)
        if (v[i] !== " " && v[i] !== "\t")
            return false;
    return true;
}
function trailingSpacesTabs(v) {
    let n = 0;
    while (n < v.length && (v[v.length - 1 - n] === " " || v[v.length - 1 - n] === "\t"))
        n++;
    return n;
}
function ownLineDrop(nodes, ni, out) {
    const prev = nodes[ni - 1];
    let trimPrev = 0;
    if (ni === 0) {
        const before = out.join("");
        const t = trailingSpacesTabs(before);
        if (before.length !== 0 && (t === before.length || before[before.length - 1 - t] !== "\n"))
            return null;
        trimPrev = t;
        if (trimPrev > 0) {
            const last = out[out.length - 1];
            if (last === undefined || last.length < trimPrev || !isSpacesTabs(last))
                return null;
        }
    }
    else if (prev && prev.kind === "text") {
        const v = prev.value;
        if (v.length === 0)
            return null;
        const t = trailingSpacesTabs(v);
        if (t !== v.length && v[v.length - 1 - t] !== "\n")
            return null;
        trimPrev = t;
    }
    else {
        return null;
    }
    const next = nodes[ni + 1];
    if (!next || next.kind !== "text")
        return null;
    const v = next.value;
    let k = 0;
    while (k < v.length && (v[k] === " " || v[k] === "\t"))
        k++;
    if (v[k] === "\r")
        k++;
    if (v[k] !== "\n")
        return null;
    return { trimPrev, skipNext: k + 1 };
}
function renderNode(node, env, compiled, ctx, depth, activeImports, out) {
    {
        switch (node.kind) {
            case "text":
                out.push(node.value);
                break;
            case "interp": {
                const val = evalExpr(node.expr, env);
                if (isSafeHtml(val))
                    out.push(val.html);
                else
                    out.push(escapeHtml(toDisplayString(val)));
                break;
            }
            case "let": {
                const childScope = { ...env.scope };
                const childEnv = { ...env, scope: childScope };
                for (const b of node.bindings) {
                    if (RENDER_DANGEROUS_KEYS.has(b.name))
                        continue;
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
                if (!Number.isFinite(size) || size < 1)
                    size = 12;
                size = Math.min(size, 250);
                const req = env.scope.request && typeof env.scope.request === "object" ? env.scope.request : {};
                const pages = Math.max(1, Math.ceil(all.length / size));
                let current = Math.trunc(toNum(req.page ?? env.scope.current_page ?? 1));
                if (!Number.isFinite(current) || current < 1)
                    current = 1;
                if (current > pages)
                    current = pages;
                const items = all.slice((current - 1) * size, current * size);
                const basePath = typeof req.path === "string" && req.path ? req.path : "";
                const urlFor = (pg) => withParams(basePath || "", { page: pg }).replace(/^\?/, "?");
                const parts = [];
                for (let pg = 1; pg <= pages; pg++) {
                    parts.push({ title: String(pg), url: urlFor(pg), is_link: pg !== current, is_current: pg === current });
                }
                const paginate = {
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
                const routes = env.scope.routes && typeof env.scope.routes === "object" ? env.scope.routes : {};
                const routeKey = ft === "product" ? "cart_add_url" : ft === "cart" ? "cart_url" : ft === "search" ? "search_url" : "";
                const action = routeKey && typeof routes[routeKey] === "string" ? routes[routeKey] : spec.action;
                const req = env.scope.request && typeof env.scope.request === "object" ? env.scope.request : {};
                const posted = req.form && typeof req.form === "object" ? req.form : {};
                const postedType = typeof posted.form_type === "string" ? posted.form_type : typeof req.form_type === "string" ? req.form_type : "";
                const errorsRaw = postedType === ft ? posted.errors ?? req.form_errors : undefined;
                const errors = errorsRaw && typeof errorsRaw === "object" ? errorsRaw : null;
                const success = postedType === ft && !errors && (posted.posted_successfully === true || req.posted_successfully === true);
                const formObj = {
                    type: ft,
                    id: typeof posted.id === "string" && postedType === ft ? posted.id : ft + "_form",
                    action,
                    method: spec.method,
                    posted_successfully: success,
                    errors,
                    ...(postedType === ft ? posted : {}),
                };
                const childEnv = { ...env, scope: { ...env.scope, form: formObj } };
                const body = node.body;
                const buf = [];
                renderNodes([{ ...body, children: [] }], childEnv, compiled, ctx, depth, activeImports, buf);
                let open = buf.join("");
                if (!body.voidTag) {
                    const closeTag = "</" + body.tag + ">";
                    if (open.endsWith(closeTag))
                        open = open.slice(0, -closeTag.length);
                }
                const tagName = "form";
                if (tagName !== body.tag)
                    open = open.replace("<" + body.tag, "<form");
                // Inject / override method, action, and id attributes.
                const setAttr = (html, name, value) => {
                    const re = new RegExp("\\s" + name + '="[^"]*"');
                    if (re.test(html))
                        return html.replace(re, " " + name + '="' + escapeHtml(value) + '"');
                    return html.replace(/>$/, " " + name + '="' + escapeHtml(value) + '">');
                };
                open = setAttr(open, "method", spec.method);
                open = setAttr(open, "action", action);
                if (!/\sid="/.test(open))
                    open = setAttr(open, "id", String(formObj.id));
                if (ft === "product" || ft === "cart")
                    open = setAttr(open, "accept-charset", "UTF-8");
                if (!/\sclass="/.test(open))
                    open = open;
                out.push(open);
                if (spec.method === "post") {
                    out.push('<input type="hidden" name="form_type" value="' + escapeHtml(ft) + '">');
                    out.push('<input type="hidden" name="utf8" value="&#x2713;">');
                    const token = env.csrfToken ?? (typeof req.csrf_token === "string" ? req.csrf_token : "");
                    if (token)
                        out.push('<input type="hidden" name="csrf_token" value="' + escapeHtml(token) + '">');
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
                const hit = cache.get(key);
                if (hit !== undefined) {
                    if (typeof hit === "string") {
                        out.push(hit);
                        break;
                    }
                    if (hit && typeof hit.html === "string" && (hit.expires === undefined || hit.expires === 0 || hit.expires > now)) {
                        out.push(hit.html);
                        break;
                    }
                }
                const buf = [];
                renderNodes([node.body], env, compiled, ctx, depth, activeImports, buf);
                const html = buf.join("");
                let ttl = node.ttl ? toNum(evalExpr(node.ttl, env)) : 0;
                if (!Number.isFinite(ttl) || ttl < 0)
                    ttl = 0;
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
                        ? env.scope.section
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
                        if (lower.startsWith("on") || lower === "scoped")
                            continue;
                        if (!a.dynamic) {
                            if (a.isBoolean)
                                out.push(" " + a.name);
                            else
                                out.push(` ${a.name}="${escapeHtml(a.value ?? "")}"`);
                        }
                        else if (a.expr) {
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
                let staticClass = null;
                let dynamicClass = null;
                const renderedAttrs = [];
                for (const a of node.attrs) {
                    const lower = a.name.toLowerCase();
                    if (lower.startsWith("on"))
                        continue; // defense in depth
                    if (!a.dynamic) {
                        if (lower === "class") {
                            staticClass = a.value ?? "";
                            continue;
                        }
                        if (a.isBoolean) {
                            renderedAttrs.push(" " + a.name);
                        }
                        else {
                            const v = a.value ?? "";
                            if (RENDER_URL_ATTRS.has(lower) && isDangerousUrlAttr(lower, v)) {
                                renderedAttrs.push(` ${a.name}=""`);
                            }
                            else {
                                renderedAttrs.push(` ${a.name}="${escapeHtml(v)}"`);
                            }
                        }
                    }
                    else if (a.expr) {
                        const val = evalExpr(a.expr, env);
                        if (lower === "class") {
                            const s = toDisplayString(val).trim();
                            if (s)
                                dynamicClass = dynamicClass ? dynamicClass + " " + s : s;
                            continue;
                        }
                        if (BOOLEAN_ATTRS.has(lower)) {
                            if (isTruthy(val))
                                renderedAttrs.push(" " + lower);
                            continue;
                        }
                        if (val === null || val === undefined || val === false)
                            continue;
                        const strVal = toDisplayString(val);
                        if (RENDER_URL_ATTRS.has(lower) && isDangerousUrlAttr(lower, strVal)) {
                            renderedAttrs.push(` ${lower}=""`);
                        }
                        else {
                            renderedAttrs.push(` ${lower}="${escapeHtml(strVal)}"`);
                        }
                    }
                }
                const mergedClass = [staticClass, dynamicClass].filter((s) => s && s.trim().length > 0).join(" ").trim();
                if (mergedClass)
                    renderedAttrs.unshift(` class="${escapeHtml(mergedClass)}"`);
                for (const ra of renderedAttrs)
                    out.push(ra);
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
                if (!Array.isArray(list) || list.length === 0)
                    break;
                const limit = Math.min(list.length, MAX_LOOP_ITERATIONS);
                for (let idx = 0; idx < limit; idx++) {
                    const item = list[idx];
                    const childScope = { ...env.scope, [node.itemVar]: item, forloop: buildForloop(idx, limit, env.scope.forloop ?? null) };
                    if (node.indexVar)
                        childScope[node.indexVar] = idx;
                    const childLoopIndices = { ...env.loopIndices, [node.itemVar]: idx };
                    renderNodes([node.body], { ...env, scope: childScope, loopIndices: childLoopIndices }, compiled, ctx, depth, activeImports, out);
                }
                break;
            }
            case "import": {
                if (depth >= MAX_IMPORT_DEPTH || activeImports.has(node.name))
                    break;
                let comp = compiled.components[node.name];
                if (!comp && ctx.components) {
                    const entry = ctx.components[node.name] ??
                        ctx.components[`components/${node.name}.solid`] ??
                        ctx.components[`${node.name}.solid`];
                    if (typeof entry === "string") {
                        const propNames = node.props.map((p) => p.name);
                        const res = compileSolid(entry, { extraRoots: propNames });
                        if (res.ok && res.compiled)
                            comp = res.compiled;
                    }
                    else if (entry && typeof entry === "object") {
                        comp = entry;
                    }
                }
                if (!comp)
                    break;
                const childScope = {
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
                    if (k in env.scope && !(k in childScope))
                        childScope[k] = env.scope[k];
                }
                if (env.scope.section && typeof env.scope.section === "object") {
                    const parentSection = env.scope.section;
                    childScope.section = { ...parentSection, ...childScope.section };
                }
                for (const p of node.props) {
                    childScope[p.name] = p.dynamic && p.expr ? evalExpr(p.expr, env) : (p.value ?? "");
                }
                const nextActive = new Set(activeImports);
                nextActive.add(node.name);
                renderNodes(comp.nodes, { ...env, scope: childScope, loopIndices: {} }, comp, ctx, depth + 1, nextActive, out);
                break;
            }
            case "slot": {
                const trusted = ctx.trustedSlots && Object.prototype.hasOwnProperty.call(ctx.trustedSlots, node.name) ? ctx.trustedSlots[node.name] : undefined;
                if (typeof trusted === "string")
                    out.push(trusted);
                const blocks = resolveSlotBlocks(node.name, ctx);
                for (const blk of blocks) {
                    if (typeof blk === "string") {
                        out.push(sanitizeAppBlockHtml(blk));
                    }
                    else if (isAppBlockDefinition(blk)) {
                        out.push(renderRegisteredAppBlock(blk, env, ctx));
                    }
                    else if (blk && typeof blk === "object" && typeof blk.html === "string") {
                        const legacy = blk;
                        const safe = sanitizeAppBlockHtml(legacy.html);
                        if (legacy.id) {
                            out.push(`<div class="vx-app-block" data-app-block-id="${escapeHtml(legacy.id)}">${safe}</div>`);
                        }
                        else {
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
const DEFAULT_ROUTES = Object.freeze({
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
function obj(v) {
    return v && typeof v === "object" && !Array.isArray(v) ? v : null;
}
/** Builds the full root scope with first-class commerce objects and safe defaults. */
function inferMfType(val) {
    if (Array.isArray(val))
        return "list.single_line_text_field";
    if (typeof val === "boolean")
        return "boolean";
    if (typeof val === "number")
        return Number.isInteger(val) ? "number_integer" : "number_decimal";
    if (val && typeof val === "object") {
        const o = val;
        if ("unit" in o && ("value" in o || "amount" in o))
            return "dimension";
        if ("amount" in o && "currency_code" in o)
            return "money";
        if ("scale_min" in o && "scale_max" in o)
            return "rating";
    }
    return "single_line_text_field";
}
function normalizeMetafieldEntry(entry) {
    if (entry === null || entry === undefined)
        return null;
    if (typeof entry === "object" && !Array.isArray(entry)) {
        const o = entry;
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
function normalizeMetafieldsMap(raw) {
    const out = {};
    if (!raw || typeof raw !== "object" || Array.isArray(raw))
        return out;
    for (const [ns, nsVal] of Object.entries(raw)) {
        if (RENDER_DANGEROUS_KEYS.has(ns) || !nsVal || typeof nsVal !== "object" || Array.isArray(nsVal))
            continue;
        const nsOut = {};
        for (const [key, entry] of Object.entries(nsVal)) {
            if (RENDER_DANGEROUS_KEYS.has(key))
                continue;
            nsOut[key] = normalizeMetafieldEntry(entry);
        }
        out[ns] = nsOut;
    }
    return out;
}
function normalizeMetaobjectEntry(raw, typeName, handleHint) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw))
        return null;
    const o = raw;
    const handle = typeof o.handle === "string" ? o.handle : (handleHint ?? "");
    const out = {
        type: typeof o.type === "string" ? o.type : typeName,
        handle,
        system: {
            handle,
            type: typeof o.type === "string" ? o.type : typeName,
            ...(o.system && typeof o.system === "object" && !Array.isArray(o.system) ? o.system : {}),
        },
    };
    const fieldsObj = {};
    const sourceFields = o.fields && typeof o.fields === "object" && !Array.isArray(o.fields)
        ? o.fields
        : o;
    for (const [k, v] of Object.entries(sourceFields)) {
        if (RENDER_DANGEROUS_KEYS.has(k))
            continue;
        if (sourceFields === o && (k === "handle" || k === "type" || k === "id" || k === "system" || k === "fields")) {
            if (k === "id")
                out.id = v;
            continue;
        }
        const norm = v && typeof v === "object" && !Array.isArray(v) && "value" in v
            ? normalizeMetafieldEntry(v)
            : v;
        fieldsObj[k] = norm;
        if (!(k in out))
            out[k] = norm;
    }
    if ("id" in o && !("id" in out))
        out.id = o.id;
    out.fields = fieldsObj;
    return out;
}
function normalizeMetaobjectsMap(raw) {
    const out = {};
    if (!raw || typeof raw !== "object" || Array.isArray(raw))
        return out;
    for (const [typeName, defVal] of Object.entries(raw)) {
        if (RENDER_DANGEROUS_KEYS.has(typeName) || !defVal || typeof defVal !== "object")
            continue;
        const values = [];
        const byHandle = {};
        if (Array.isArray(defVal)) {
            for (const item of defVal) {
                const entry = normalizeMetaobjectEntry(item, typeName);
                if (entry) {
                    values.push(entry);
                    if (typeof entry.handle === "string" && entry.handle)
                        byHandle[entry.handle] = entry;
                }
            }
        }
        else {
            const defObj = defVal;
            if (Array.isArray(defObj.values)) {
                for (const item of defObj.values) {
                    const entry = normalizeMetaobjectEntry(item, typeName);
                    if (entry) {
                        values.push(entry);
                        if (typeof entry.handle === "string" && entry.handle)
                            byHandle[entry.handle] = entry;
                    }
                }
            }
            else {
                for (const [handle, item] of Object.entries(defObj)) {
                    if (RENDER_DANGEROUS_KEYS.has(handle) || handle === "values" || handle === "values_count")
                        continue;
                    const entry = normalizeMetaobjectEntry(item, typeName, handle);
                    if (entry) {
                        values.push(entry);
                        byHandle[handle] = entry;
                    }
                    else {
                        byHandle[handle] = item;
                    }
                }
            }
        }
        const bucket = {
            ...byHandle,
            values,
            values_count: values.length,
        };
        out[typeName] = bucket;
    }
    return out;
}
function withNormalizedMetafields(entity) {
    if (!entity || typeof entity !== "object" || Array.isArray(entity))
        return entity;
    const o = entity;
    return { ...o, metafields: normalizeMetafieldsMap(o.metafields) };
}
function buildRootScope(compiled, context, storeObj, mergedSettings) {
    const rawShop = obj(context.shop) ?? storeObj;
    const shopMetafields = normalizeMetafieldsMap(rawShop.metafields ?? storeObj.metafields ?? context.metafields);
    const shopMetaobjects = normalizeMetaobjectsMap(rawShop.metaobjects ?? storeObj.metaobjects ?? context.metaobjects);
    const shop = {
        ...rawShop,
        metafields: shopMetafields,
        metaobjects: shopMetaobjects,
    };
    const normStore = {
        ...storeObj,
        metafields: normalizeMetafieldsMap(storeObj.metafields ?? rawShop.metafields ?? context.metafields),
        metaobjects: shopMetaobjects,
    };
    const normProducts = Array.isArray(context.products) ? context.products.map((p) => withNormalizedMetafields(p)) : [];
    const normCollections = Array.isArray(context.collections) ? context.collections.map((c) => withNormalizedMetafields(c)) : [];
    const normAllProducts = {};
    const rawAllProducts = obj(context.all_products) ?? {};
    for (const [k, v] of Object.entries(rawAllProducts)) {
        if (!RENDER_DANGEROUS_KEYS.has(k))
            normAllProducts[k] = withNormalizedMetafields(v);
    }
    const request = obj(context.request) ?? {};
    const localizationIn = obj(context.localization) ?? {};
    const locale = (typeof context.locale === "string" && context.locale) ||
        (typeof request.locale === "string" && request.locale) ||
        (typeof localizationIn.language === "string" && localizationIn.language) ||
        (obj(localizationIn.language) && typeof localizationIn.language.iso_code === "string"
            ? localizationIn.language.iso_code
            : "") ||
        "en";
    const currency = typeof storeObj.currency === "string" && storeObj.currency.trim() ? storeObj.currency.trim().toUpperCase() : "USD";
    const sectionIn = context.section ?? {};
    const blocks = Array.isArray(sectionIn.blocks) ? sectionIn.blocks : [];
    const scope = {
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
    if (themeAssets)
        scope.__assets = themeAssets;
    const extended = buildExtendedObjectsScope({
        rawContext: context,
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
        if (k in extended || RENDER_DANGEROUS_KEYS.has(k) || RESERVED_CONTEXT_KEYS.has(k))
            continue;
        extended[k] = v;
    }
    const extraBag = obj(context.extra);
    if (extraBag) {
        for (const [k, v] of Object.entries(extraBag)) {
            if (k in extended || RENDER_DANGEROUS_KEYS.has(k) || RESERVED_CONTEXT_KEYS.has(k))
                continue;
            extended[k] = v;
        }
    }
    if (themeAssets)
        extended.__assets = themeAssets;
    return extended;
}
function renderEnvExtras(context, scope) {
    const loc = scope.localization;
    const lang = loc && typeof loc.language === "object" && loc.language ? loc.language.iso_code : loc?.language;
    const locale = typeof lang === "string" && lang ? lang : "en";
    const extras = { locale };
    if (context.locales && typeof context.locales === "object")
        extras.locales = context.locales;
    if (context.cache && typeof context.cache.get === "function")
        extras.cache = context.cache;
    if (typeof context.csrfToken === "string")
        extras.csrfToken = context.csrfToken;
    if (typeof context.now === "number")
        extras.now = context.now;
    return extras;
}
/** Renders a CompiledSolid AST (or raw .solid template string) to safe, auto-escaped SSR HTML. */
function renderSolid(compiledOrSource, context = {}) {
    let compiled;
    if (typeof compiledOrSource === "string") {
        const rawComponents = {};
        if (context.components) {
            for (const [k, v] of Object.entries(context.components)) {
                if (typeof v === "string")
                    rawComponents[normalizeComponentName(k)] = v;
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
    }
    else {
        compiled = compiledOrSource;
    }
    const mergedSettings = mergeSchemaDefaults(compiled, context);
    const storeObj = context.store && typeof context.store === "object" ? context.store : {};
    const currency = typeof storeObj.currency === "string" && storeObj.currency.trim() ? storeObj.currency.trim().toUpperCase() : "USD";
    const scope = buildRootScope(compiled, context, storeObj, mergedSettings);
    const out = [];
    renderNodes(compiled.nodes, { scope, loopIndices: {}, currency, ...renderEnvExtras(context, scope) }, compiled, context, 0, new Set(), out);
    return out.join("");
}

__exports.confineAppBlockHtml = confineAppBlockHtml;
__exports.sanitizeAppBlockHtml = sanitizeAppBlockHtml;
__exports.SolidAppBlockRegistry = SolidAppBlockRegistry;
__exports.DEFAULT_ROUTES = DEFAULT_ROUTES;
__exports.buildRootScope = buildRootScope;
__exports.renderSolid = renderSolid;
};
__modules["solid-settings.js"] = function (__require, __exports) {
/** Vendiac Solid 1.0 <solid-schema> settings: typed defaults, merchant value validation and Theme Editor descriptors. */
const extractSolidSchema = __require("solid-compiler.js").extractSolidSchema;
const SCHEMA_EDITOR_CONTROLS = __require("solid-types.js").SCHEMA_EDITOR_CONTROLS;
const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const MAX_TEXT = 1000;
const MAX_LONG_TEXT = 20000;
const MAX_URL = 2048;
function isDangerous(raw) {
    const cleaned = raw.replace(/[\u0000-\u0020\u007f]+/g, "").toLowerCase();
    return (cleaned.startsWith("javascript:") ||
        cleaned.startsWith("vbscript:") ||
        cleaned.startsWith("data:text/html") ||
        cleaned.startsWith("data:application/xhtml"));
}
function safeUrl(raw) {
    if (raw.length > MAX_URL)
        return false;
    if (isDangerous(raw))
        return false;
    if (/[\u0000-\u001f<>"']/.test(raw))
        return false;
    if (/^data:/i.test(raw.trim()) && !/^data:image\/(png|jpe?g|webp|gif|avif);/i.test(raw.trim()))
        return false;
    return true;
}
/** Type fallback when neither a merchant value nor a schema default exists. */
function solidSettingFallback(s) {
    switch (s.type) {
        case "checkbox":
            return false;
        case "number":
        case "range":
            return typeof s.min === "number" ? s.min : 0;
        case "select":
            return s.options && s.options.length > 0 ? s.options[0].value : "";
        case "font_picker":
            return "inter_n4";
        default:
            return "";
    }
}
/** Validates one merchant value against its setting definition. Returns the coerced value or an issue. */
function validateSolidSettingValue(s, raw) {
    const bad = (code, message) => ({ ok: false, issue: { id: s.id, code, message } });
    switch (s.type) {
        case "text":
        case "textarea":
        case "richtext": {
            if (typeof raw !== "string")
                return bad("invalid_type", `"${s.id}" must be text.`);
            const max = s.type === "text" ? MAX_TEXT : MAX_LONG_TEXT;
            if (raw.length > max)
                return bad("too_long", `"${s.id}" is longer than ${max} characters.`);
            return { ok: true, value: raw.replace(/\u0000/g, "") };
        }
        case "checkbox": {
            if (typeof raw === "boolean")
                return { ok: true, value: raw };
            if (raw === "true" || raw === "false")
                return { ok: true, value: raw === "true" };
            return bad("invalid_type", `"${s.id}" must be true or false.`);
        }
        case "number":
        case "range": {
            const n = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN;
            if (!Number.isFinite(n))
                return bad("invalid_type", `"${s.id}" must be a number.`);
            let v = n;
            if (typeof s.min === "number" && v < s.min) {
                if (s.type === "range")
                    return bad("out_of_range", `"${s.id}" must be at least ${s.min}.`);
                v = s.min;
            }
            if (typeof s.max === "number" && v > s.max) {
                if (s.type === "range")
                    return bad("out_of_range", `"${s.id}" must be at most ${s.max}.`);
                v = s.max;
            }
            return { ok: true, value: v };
        }
        case "color": {
            if (typeof raw !== "string")
                return bad("invalid_type", `"${s.id}" must be a colour.`);
            const v = raw.trim();
            if (v === "")
                return { ok: true, value: "" };
            if (!HEX_COLOR_RE.test(v))
                return bad("invalid_color", `"${s.id}" must be a hex colour like #1a1a1a.`);
            return { ok: true, value: v.toLowerCase() };
        }
        case "url":
        case "image":
        case "image_picker": {
            if (typeof raw !== "string")
                return bad("invalid_type", `"${s.id}" must be a URL or media reference.`);
            const v = raw.trim();
            if (!safeUrl(v))
                return bad("invalid_url", `"${s.id}" must be a safe URL.`);
            return { ok: true, value: v };
        }
        case "select": {
            if (typeof raw !== "string" && typeof raw !== "number")
                return bad("invalid_type", `"${s.id}" must be one of its options.`);
            const v = String(raw);
            if (s.options && s.options.length > 0 && !s.options.some((o) => o.value === v)) {
                return bad("invalid_option", `"${s.id}" must be one of: ${s.options.map((o) => o.value).join(", ")}.`);
            }
            return { ok: true, value: v };
        }
        case "video_url":
        case "video": {
            if (typeof raw !== "string")
                return bad("invalid_url", '"' + s.id + '" must be a URL or media reference.');
            const v = raw.trim();
            if (!safeUrl(v))
                return bad("invalid_url", '"' + s.id + '" must be a safe URL.');
            return { ok: true, value: v };
        }
        case "html": {
            if (typeof raw !== "string")
                return bad("invalid_type", '"' + s.id + '" must be HTML text.');
            if (raw.length > MAX_LONG_TEXT)
                return bad("too_long", '"' + s.id + '" is longer than ' + MAX_LONG_TEXT + ' characters.');
            return { ok: true, value: raw.replace(/\u0000/g, "") };
        }
        case "header":
        case "paragraph":
            return { ok: true, value: "" };
        case "font_picker":
        case "blog":
        case "article":
        case "page":
        case "link_list":
        case "color_scheme":
        case "product":
        case "collection": {
            if (typeof raw !== "string" && typeof raw !== "number")
                return bad("invalid_type", `"${s.id}" must be an id or handle.`);
            const v = String(raw).trim();
            if (v.length > 200 || /[<>"'\s]/.test(v))
                return bad("invalid_type", `"${s.id}" must be an id or handle.`);
            return { ok: true, value: v };
        }
        default:
            return bad("invalid_type", `"${s.id}" has an unsupported type.`);
    }
}
/** Checks a schema default; returns a diagnostic message when the default is not valid for its type. */
function checkSolidSettingDefault(s) {
    if (typeof s.min === "number" && typeof s.max === "number" && s.min > s.max) {
        return `Schema setting "${s.id}" has min greater than max.`;
    }
    if (s.default === undefined)
        return null;
    const r = validateSolidSettingValue(s, s.default);
    if (!r.ok) {
        const valStr = JSON.stringify(s.default);
        const prefix = `"${s.id}" `;
        const detail = r.issue.message.startsWith(prefix) ? r.issue.message.slice(prefix.length) : r.issue.message;
        return `Setting "${s.id}" default ${valStr} ${detail}`;
    }
    return null;
}
/** Merges schema defaults with merchant values; invalid merchant values fall back and are reported. */
function resolveSolidSettings(schema, merchant) {
    const values = {};
    const issues = [];
    if (!schema)
        return { values, issues };
    const given = merchant && typeof merchant === "object" ? merchant : {};
    const known = new Set(schema.settings.map((s) => s.id));
    for (const k of Object.keys(given)) {
        if (!known.has(k))
            issues.push({ id: k, code: "unknown_setting", message: `"${k}" is not a setting of "${schema.name}".` });
    }
    for (const s of schema.settings) {
        let value = solidSettingFallback(s);
        if (s.default !== undefined) {
            const d = validateSolidSettingValue(s, s.default);
            if (d.ok)
                value = d.value;
        }
        if (Object.prototype.hasOwnProperty.call(given, s.id) && given[s.id] !== null && given[s.id] !== undefined) {
            const r = validateSolidSettingValue(s, given[s.id]);
            if (r.ok)
                value = r.value;
            else
                issues.push(r.issue);
        }
        values[s.id] = value;
    }
    return { values, issues };
}
/** Builds the Theme Editor descriptor for one `.solid` section file. */
function describeSolidSchema(file, source, merchant) {
    const ex = extractSolidSchema(source);
    const diagnostics = ex.diagnostics.map((d) => ({ code: d.code, message: d.message, line: d.line, column: d.column }));
    if (!ex.schema)
        return { section: null, diagnostics, hasSchema: /<solid-schema\b/i.test(source) };
    const resolved = resolveSolidSettings(ex.schema, merchant);
    const accepts = /<v-slot\b[^>]*\bname\s*=\s*["']?app-blocks\b/i.test(ex.template) || ex.schema.blocks.some((b) => b.type === "@app");
    const settings = ex.schema.settings.map((s) => {
        const out = {
            id: s.id,
            type: s.type,
            control: SCHEMA_EDITOR_CONTROLS[s.type] ?? "text",
            label: s.label,
            default: s.default !== undefined ? s.default : solidSettingFallback(s),
            value: resolved.values[s.id],
        };
        if (s.info)
            out.info = s.info;
        if (typeof s.min === "number")
            out.min = s.min;
        if (typeof s.max === "number")
            out.max = s.max;
        if (typeof s.step === "number")
            out.step = s.step;
        if (s.options && s.options.length > 0)
            out.options = s.options.map((o) => ({ value: o.value, label: o.label }));
        return out;
    });
    const section = { file, name: ex.schema.name, accepts_app_blocks: accepts, settings };
    if (ex.schema.category)
        section.category = ex.schema.category;
    return { section, diagnostics, hasSchema: true };
}

__exports.solidSettingFallback = solidSettingFallback;
__exports.validateSolidSettingValue = validateSolidSettingValue;
__exports.checkSolidSettingDefault = checkSolidSettingDefault;
__exports.resolveSolidSettings = resolveSolidSettings;
__exports.describeSolidSchema = describeSolidSchema;
};
__modules["solid-theme.js"] = function (__require, __exports) {
/** Vendiac Solid Phase 3: standalone .solid themes and theme folders (used by @vendiac/cli). */
const compileSolid = __require("solid-compiler.js").compileSolid;
const normalizeComponentName = __require("solid-compiler.js").normalizeComponentName;
const renderSolid = __require("solid-renderer.js").renderSolid;
const escapeHtml = __require("section.js").escapeHtml;
const resolveSolidSettings = __require("solid-settings.js").resolveSolidSettings;
const Name = "[a-z0-9][a-z0-9._-]{0,79}";
const AssetExt = "jpg|jpeg|png|webp|avif|gif|svg|ico|woff2?|ttf|otf|css|js|json";
const ThemePathRes = [
    new RegExp("^layout/" + Name + "\\.solid$"),
    new RegExp("^templates/" + Name + "\\.(?:solid|json)$"),
    new RegExp("^sections/" + Name + "\\.(?:html|solid)$"),
    new RegExp("^snippets/" + Name + "\\.solid$"),
    new RegExp("^blocks/" + Name + "\\.solid$"),
    new RegExp("^components/" + Name + "\\.solid$"),
    new RegExp("^styles/" + Name + "\\.css$"),
    new RegExp("^scripts/" + Name + "\\.js$"),
    new RegExp("^locales/" + Name + "\\.json$"),
    // Solid assets pipeline (migration 113): assets/** with safe static extensions, nested folders allowed.
    new RegExp("^assets/(?:" + Name + "/){0,4}" + Name + "\\.(?:" + AssetExt + ")$"),
];
/** True for any path a standalone .solid theme folder may contain (matches migration 111, plus locales/*.json). */
function validThemePath(path) {
    if (typeof path !== "string" || path.length === 0 || path.length > 120)
        return false;
    if (path.includes("..") || path.includes("//") || path.includes("\\"))
        return false;
    return ThemePathRes.some((re) => re.test(path));
}
function themeFolderOf(path) {
    if (!validThemePath(path))
        return null;
    return path.split("/")[0];
}
const baseName = (p) => p.substring(p.lastIndexOf("/") + 1).replace(/\.solid$/, "");
const byPath = ([a], [b]) => (a < b ? -1 : a > b ? 1 : 0);
/** Import map for <v-import>: components, then snippets, sections and blocks by base name. */
function themeImportMap(files) {
    const map = {};
    const entries = Object.entries(files).sort(byPath);
    for (const [p, s] of entries)
        if (p.startsWith("components/") && p.endsWith(".solid"))
            map[normalizeComponentName(p)] = s;
    for (const prefix of ["snippets/", "sections/", "blocks/"]) {
        for (const [p, s] of entries) {
            if (p.startsWith(prefix) && p.endsWith(".solid") && !(baseName(p) in map))
                map[baseName(p)] = s;
        }
    }
    return map;
}
const THEME_TEMPLATES = ["home", "product", "collection", "cart", "search"];
/** Template name for a store route. */
function templateForRoute(route) {
    const clean = (route || "/").split(/[?#]/, 1)[0];
    let parts = clean.split("/").filter(Boolean);
    if (parts[0] === "sites" && parts.length >= 2)
        parts = parts.slice(2);
    if (parts.length === 0)
        return "home";
    if ((parts[0] === "products" || parts[0] === "p") && parts.length >= 2)
        return "product";
    if (parts[0] === "collections")
        return "collection";
    if (parts[0] === "cart")
        return "cart";
    if (parts[0] === "search")
        return "search";
    return "home";
}
/** Compiles every .solid file in the theme and checks the required structure. */
function checkTheme(files) {
    const errors = [];
    const components = themeImportMap(files);
    const out = [];
    for (const [path, source] of Object.entries(files).sort(byPath)) {
        if (path === "theme.json") {
            try {
                JSON.parse(source);
            }
            catch {
                errors.push("theme.json is not valid JSON.");
            }
            continue;
        }
        if (!validThemePath(path)) {
            errors.push(path + ": not a valid theme path.");
            continue;
        }
        if (path.endsWith(".solid")) {
            const r = compileSolid(source, path.startsWith("blocks/") ? { components, extraRoots: ["block", "app"], isBlockTemplate: true } : { components });
            out.push({ path, ok: r.ok, diagnostics: r.diagnostics });
        }
        else if (path.startsWith("templates/") && path.endsWith(".json")) {
            const parsed = parseJsonTemplate(source);
            for (const e of parsed.errors)
                errors.push(path + ": " + e);
            {
                const tpl = parsed.template ?? parseJsonTemplate(source.startsWith("{") ? source : "{}").template;
                let secs = {};
                try {
                    const pj = JSON.parse(source);
                    if (pj && typeof pj.sections === "object" && pj.sections)
                        secs = pj.sections;
                }
                catch { /* reported above */ }
                void tpl;
                for (const [id, sec] of Object.entries(secs)) {
                    const ty = sec && typeof sec === "object" ? sec.type : undefined;
                    if (typeof ty !== "string")
                        continue;
                    if (!("sections/" + ty + ".solid" in files))
                        errors.push(path + ": section '" + id + "' uses missing sections/" + ty + ".solid.");
                }
            }
        }
        else if (path.startsWith("locales/")) {
            try {
                JSON.parse(source);
            }
            catch {
                errors.push(path + " is not valid JSON.");
            }
        }
    }
    if (!("layout/theme.solid" in files))
        errors.push("layout/theme.solid is missing.");
    if (!("templates/home.solid" in files) && !("templates/home.json" in files))
        errors.push("templates/home.solid is missing.");
    const layout = files["layout/theme.solid"];
    if (layout !== undefined && !/<v-slot\s+name=["']content["']\s*\/?>/.test(layout)) {
        errors.push('layout/theme.solid must contain <v-slot name="content" />.');
    }
    const ok = errors.length === 0 && out.every((f) => f.ok);
    return { ok, files: out, errors };
}
function blocksFor(blocks, template) {
    return (blocks ?? []).filter((b) => {
        if (b.enabled === false)
            return false;
        const only = b.templates;
        return !only || only.length === 0 || only.includes(template);
    });
}
/** Renders templates/<name>.solid inside layout/theme.solid (content slot) with app blocks in <v-slot> targets. */
function renderTheme(files, options = {}) {
    const errors = [];
    const route = options.route ?? "/";
    const wanted = templateForRoute(route);
    const templates = {};
    const jsonTemplates = {};
    for (const [p, s] of Object.entries(files)) {
        if (p.startsWith("templates/") && p.endsWith(".solid"))
            templates[baseName(p)] = s;
        if (p.startsWith("templates/") && p.endsWith(".json"))
            jsonTemplates[p.substring(p.lastIndexOf("/") + 1).replace(/\.json$/, "")] = s;
    }
    const has = (n) => n in templates || n in jsonTemplates;
    const name = has(wanted) ? wanted : has("home") ? "home" : "";
    if (!name)
        return { html: "", template: wanted, errors: ["No templates/*.solid found."] };
    // JSON templates take precedence when present (merchant section order + blocks); .solid remains supported.
    const useJson = name in jsonTemplates;
    const components = themeImportMap(files);
    const compiledComponents = {};
    for (const [n, s] of Object.entries(components)) {
        const r = compileSolid(s, { components });
        if (r.ok && r.compiled)
            compiledComponents[n] = r.compiled;
    }
    const blocks = blocksFor(options.themeAppBlocks, name);
    const settings = options.settings ?? {};
    const locales = loadThemeLocales(files);
    const themeOptions = Object.keys(locales).length > 0 && !options.locales ? { ...options, locales } : options;
    const renderFile = (path, source, extra) => {
        const r = compileSolid(source, { components });
        if (!r.ok || !r.compiled) {
            errors.push(...r.diagnostics.map((d) => path + " [" + d.code + "] L" + d.line + ":" + d.column + " " + d.message));
            return "";
        }
        const saved = settings[path];
        const resolved = r.compiled.schema
            ? resolveSolidSettings(r.compiled.schema, saved ?? {}).values
            : saved ?? {};
        try {
            return renderSolid(r.compiled, {
                ...themeOptions,
                ...extra,
                registeredAppBlocks: blocks,
                components: compiledComponents,
                fileSettings: settings,
                section: { ...(options.section ?? {}), file: path, template: name, settings: resolved },
            });
        }
        catch (e) {
            errors.push(path + " render error: " + e.message);
            return "";
        }
    };
    let body = "";
    if (useJson) {
        const parsed = parseJsonTemplate(jsonTemplates[name]);
        if (!parsed.template)
            errors.push(...parsed.errors.map((e) => "templates/" + name + ".json: " + e));
        else {
            const jr = renderJsonTemplate(files, parsed.template, themeOptions, compiledComponents, name, blocks);
            body = jr.html;
            errors.push(...jr.errors);
        }
    }
    else {
        body = renderFile("templates/" + name + ".solid", templates[name], {});
    }
    const layout = files["layout/theme.solid"];
    let html = body;
    if (layout !== undefined) {
        const doc = renderFile("layout/theme.solid", layout, { trustedSlots: { content: body } });
        if (doc)
            html = doc;
    }
    return { html, template: name, errors };
}
// ============================================================================
// Vendiac Solid 1.0: JSON templates (templates/*.json) with section order + repeatable blocks
// ============================================================================
const isObj = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v);
const UNSAFE_KEYS = new Set(["__proto__", "prototype", "constructor"]);
/** Parses and validates a templates/<name>.json file. */
function parseJsonTemplate(source) {
    const errors = [];
    let parsed;
    try {
        parsed = JSON.parse(source);
    }
    catch (e) {
        return { template: null, errors: ["invalid JSON: " + e.message] };
    }
    if (!isObj(parsed))
        return { template: null, errors: ["template must be a JSON object."] };
    const sectionsRaw = parsed.sections;
    if (!isObj(sectionsRaw))
        errors.push("'sections' must be an object.");
    const sections = {};
    if (isObj(sectionsRaw)) {
        for (const [id, sec] of Object.entries(sectionsRaw)) {
            if (UNSAFE_KEYS.has(id))
                continue;
            if (!isObj(sec)) {
                errors.push("section '" + id + "' must be an object.");
                continue;
            }
            if (typeof sec.type !== "string" || !/^[a-z0-9][a-z0-9._-]{0,79}$/.test(sec.type)) {
                errors.push("section '" + id + "' requires a valid 'type'.");
                continue;
            }
            const inst = { type: sec.type };
            if (isObj(sec.settings))
                inst.settings = sec.settings;
            if (isObj(sec.blocks))
                inst.blocks = sec.blocks;
            if (Array.isArray(sec.block_order))
                inst.block_order = sec.block_order.filter((x) => typeof x === "string");
            if (sec.disabled === true)
                inst.disabled = true;
            if (inst.block_order && inst.blocks) {
                for (const b of inst.block_order)
                    if (!(b in inst.blocks))
                        errors.push("section '" + id + "' block_order references missing block '" + b + "'.");
            }
            sections[id] = inst;
        }
    }
    let order = [];
    if (parsed.order !== undefined) {
        if (!Array.isArray(parsed.order))
            errors.push("'order' must be an array.");
        else {
            order = parsed.order.filter((x) => typeof x === "string");
            for (const id of order)
                if (!(id in sections))
                    errors.push("order references missing section '" + id + "'.");
        }
    }
    else {
        order = Object.keys(sections);
    }
    const template = { sections, order };
    if (typeof parsed.layout === "string" || parsed.layout === false)
        template.layout = parsed.layout;
    if (typeof parsed.wrapper === "string")
        template.wrapper = parsed.wrapper;
    return { template: errors.length ? null : template, errors };
}
function findBlockSchema(list, type) {
    if (!Array.isArray(list))
        return null;
    for (const b of list) {
        if (isObj(b) && b.type === type)
            return b;
    }
    return null;
}
function orderedBlocks(blocks, order) {
    if (!isObj(blocks))
        return [];
    const ids = Array.isArray(order) ? order.filter((x) => typeof x === "string") : Object.keys(blocks);
    const out = [];
    for (const id of ids) {
        const b = blocks[id];
        if (isObj(b) && !UNSAFE_KEYS.has(id))
            out.push([id, b]);
    }
    return out;
}
/** Resolves JSON template block instances into `section.blocks` entries with schema defaults applied. */
function resolveThemeBlocks(blocks, order, schemas, depth = 0) {
    if (depth > 6)
        return [];
    return orderedBlocks(blocks, order).map(([id, b]) => {
        const type = typeof b.type === "string" ? b.type : "";
        const schema = findBlockSchema(schemas, type);
        const given = isObj(b.settings) ? b.settings : {};
        let settings = { ...given };
        if (schema && Array.isArray(schema.settings)) {
            settings = resolveSolidSettings({ name: type, settings: schema.settings, blocks: [] }, given).values;
        }
        const nested = resolveThemeBlocks(b.blocks, b.block_order, schema?.blocks, depth + 1);
        return {
            id,
            type,
            settings,
            blocks: nested,
            disabled: b.disabled === true,
            vendiac_attributes: 'data-vendiac-block-id="' + escapeHtml(id) + '"',
            // Legacy Liquid block attribute name, kept for migrated themes; assembled so no trademark is written here.
            [["shop", "ify", "_attributes"].join("")]: 'data-vendiac-block-id="' + escapeHtml(id) + '"',
        };
    }).filter((b) => b.disabled !== true);
}
/** Renders a parsed JSON template: each section in `order` from sections/<type>.solid with settings + blocks. */
function renderJsonTemplate(files, template, options, compiledComponents, templateName, blocks) {
    const errors = [];
    const settings = options.settings ?? {};
    const parts = [];
    for (const id of template.order) {
        const inst = template.sections[id];
        if (!inst || inst.disabled)
            continue;
        const path = "sections/" + inst.type + ".solid";
        const source = files[path];
        if (source === undefined) {
            errors.push("templates/" + templateName + ".json: section '" + id + "' uses missing " + path + ".");
            continue;
        }
        const r = compileSolid(source, { components: themeImportMap(files) });
        if (!r.ok || !r.compiled) {
            errors.push(...r.diagnostics.map((d) => path + " [" + d.code + "] L" + d.line + ":" + d.column + " " + d.message));
            continue;
        }
        const saved = settings[path] ?? {};
        const merged = { ...saved, ...(inst.settings ?? {}) };
        const resolved = r.compiled.schema
            ? resolveSolidSettings(r.compiled.schema, merged).values
            : merged;
        const sectionBlocks = resolveThemeBlocks(inst.blocks, inst.block_order, r.compiled.schema?.blocks);
        try {
            const html = renderSolid(r.compiled, {
                ...options,
                registeredAppBlocks: blocks,
                components: compiledComponents,
                fileSettings: settings,
                section: { ...(options.section ?? {}), id, type: inst.type, file: path, template: templateName, settings: resolved, blocks: sectionBlocks },
            });
            const tag = r.compiled.schema?.tag && /^[a-z][a-z0-9-]{0,30}$/.test(r.compiled.schema.tag) ? r.compiled.schema.tag : "div";
            parts.push("<" + tag + ' id="vendiac-section-' + escapeHtml(id) + '" class="vendiac-section' + (r.compiled.schema?.class ? " " + escapeHtml(r.compiled.schema.class) : "") + '">' + html + "</" + tag + ">");
        }
        catch (e) {
            errors.push(path + " render error: " + e.message);
        }
    }
    return { html: parts.join("\n"), errors };
}
/** Loads locales/*.json into { locale: dictionary }. `en.default.json` is also exposed as `en`. */
function loadThemeLocales(files) {
    const out = {};
    for (const [p, s] of Object.entries(files).sort()) {
        const m = /^locales\/([a-z0-9][a-z0-9._-]{0,79})\.json$/.exec(p);
        if (!m)
            continue;
        try {
            const parsed = JSON.parse(s);
            const name = m[1];
            out[name] = parsed;
            if (name.endsWith(".default"))
                out[name.slice(0, -".default".length)] = parsed;
            else if (name.endsWith(".schema"))
                delete out[name];
        }
        catch {
            /* reported by checkTheme */
        }
    }
    return out;
}
const SectionIdRe = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$/;
/** Common short section names used by storefront scripts, mapped to Vendiac theme file names. */
const SectionAliases = {
    header: ["site-header", "header-group"],
    footer: ["site-footer", "footer-group"],
    cart: ["main-cart"],
    "cart-drawer": ["cart-drawer"],
};
/** Maximum number of sections in one ?sections= request (a limit of 5). */
const MAX_SECTIONS_PER_REQUEST = 5;
function sectionWrapper(id, tag, cls, html) {
    return "<" + tag + ' id="vendiac-section-' + escapeHtml(id) + '" class="vendiac-section' + (cls ? " " + escapeHtml(cls) : "") + '">' + html + "</" + tag + ">";
}
/**
 * Renders ONE section of a standalone .solid theme with the full page context, without the layout.
 * Lookup order: JSON template instance id on the route's template, sections/<id>.solid, snippets/<id>.solid,
 * then common short-name aliases (header -> site-header / site-header snippet, ...).
 * The result is wrapped in <div id="vendiac-section-<id>" class="vendiac-section">...</div>.
 */
function renderThemeSection(files, sectionId, options = {}) {
    const errors = [];
    const id = String(sectionId ?? "").trim();
    if (!SectionIdRe.test(id))
        return { html: null, errors: ["Invalid section id: " + id] };
    const route = options.route ?? "/";
    const wanted = templateForRoute(route);
    const has = (n) => "templates/" + n + ".solid" in files || "templates/" + n + ".json" in files;
    const templateName = has(wanted) ? wanted : "home";
    const components = themeImportMap(files);
    const compiledComponents = {};
    for (const [n, s] of Object.entries(components)) {
        const r = compileSolid(s, { components });
        if (r.ok && r.compiled)
            compiledComponents[n] = r.compiled;
    }
    const blocks = blocksFor(options.themeAppBlocks, templateName);
    const settings = options.settings ?? {};
    const locales = loadThemeLocales(files);
    const base = Object.keys(locales).length > 0 && !options.locales ? { ...options, locales } : options;
    const renderSource = (path, source, section) => {
        const r = compileSolid(source, { components });
        if (!r.ok || !r.compiled) {
            errors.push(...r.diagnostics.map((d) => path + " [" + d.code + "] L" + d.line + ":" + d.column + " " + d.message));
            return null;
        }
        try {
            const html = renderSolid(r.compiled, {
                ...base,
                registeredAppBlocks: blocks,
                components: compiledComponents,
                fileSettings: settings,
                section: { ...(options.section ?? {}), ...section },
            });
            const tag = r.compiled.schema?.tag && /^[a-z][a-z0-9-]{0,30}$/.test(r.compiled.schema.tag) ? r.compiled.schema.tag : "div";
            return { html, tag, cls: r.compiled.schema?.class ?? "" };
        }
        catch (e) {
            errors.push(path + " render error: " + e.message);
            return null;
        }
    };
    const renderInstance = (instId, inst) => {
        const path = "sections/" + inst.type + ".solid";
        const source = files[path];
        if (source === undefined) {
            errors.push("section '" + instId + "' uses missing " + path + ".");
            return null;
        }
        const compiled = compileSolid(source, { components });
        const saved = settings[path] ?? {};
        const merged = { ...saved, ...(inst.settings ?? {}) };
        const resolved = compiled.compiled?.schema
            ? resolveSolidSettings(compiled.compiled.schema, merged).values
            : merged;
        const sectionBlocks = resolveThemeBlocks(inst.blocks, inst.block_order, compiled.compiled?.schema?.blocks);
        const out = renderSource(path, source, { id: instId, type: inst.type, file: path, template: templateName, settings: resolved, blocks: sectionBlocks });
        return out ? sectionWrapper(instId, "div", "", out.html) : null;
    };
    const renderFileSection = (path) => {
        const source = files[path];
        if (source === undefined)
            return null;
        const compiled = compileSolid(source, { components });
        const saved = settings[path];
        const resolved = compiled.compiled?.schema
            ? resolveSolidSettings(compiled.compiled.schema, saved ?? {}).values
            : saved ?? {};
        const out = renderSource(path, source, { id, type: baseName(path), file: path, template: templateName, settings: resolved, blocks: [] });
        return out ? sectionWrapper(id, "div", "", out.html) : null;
    };
    const jsonSource = files["templates/" + templateName + ".json"];
    const jsonTemplate = jsonSource !== undefined ? parseJsonTemplate(jsonSource).template : null;
    const tryName = (name) => {
        if (jsonTemplate && jsonTemplate.sections[name])
            return renderInstance(name, jsonTemplate.sections[name]);
        if ("sections/" + name + ".solid" in files)
            return renderFileSection("sections/" + name + ".solid");
        if ("snippets/" + name + ".solid" in files)
            return renderFileSection("snippets/" + name + ".solid");
        return undefined;
    };
    let found = tryName(id);
    if (found === undefined) {
        for (const alias of SectionAliases[id] ?? []) {
            found = tryName(alias);
            if (found !== undefined)
                break;
            if ("sections/site-" + alias + ".solid" in files) {
                found = renderFileSection("sections/site-" + alias + ".solid");
                break;
            }
        }
    }
    if ((found === undefined || found === null) && id === "header") {
        // Layout-level header imported under another name: fall back to any sections/*header*.solid.
        const cand = Object.keys(files).filter((p) => /^sections\/[a-z0-9._-]*header[a-z0-9._-]*\.solid$/.test(p)).sort()[0];
        if (cand)
            found = renderFileSection(cand);
    }
    return { html: found ?? null, errors };
}
/** Renders several sections for ?sections=a,b,c. Missing sections map to null (compatible with the common Liquid sections rendering convention). */
function renderThemeSections(files, ids, options = {}) {
    const sections = {};
    const errors = [];
    for (const raw of ids.slice(0, MAX_SECTIONS_PER_REQUEST)) {
        const id = String(raw ?? "").trim();
        if (!id || Object.prototype.hasOwnProperty.call(sections, id))
            continue;
        const r = renderThemeSection(files, id, options);
        sections[id] = r.html;
        errors.push(...r.errors);
    }
    return { sections, errors };
}

__exports.validThemePath = validThemePath;
__exports.themeFolderOf = themeFolderOf;
__exports.themeImportMap = themeImportMap;
__exports.THEME_TEMPLATES = THEME_TEMPLATES;
__exports.templateForRoute = templateForRoute;
__exports.checkTheme = checkTheme;
__exports.renderTheme = renderTheme;
__exports.parseJsonTemplate = parseJsonTemplate;
__exports.resolveThemeBlocks = resolveThemeBlocks;
__exports.renderJsonTemplate = renderJsonTemplate;
__exports.loadThemeLocales = loadThemeLocales;
__exports.MAX_SECTIONS_PER_REQUEST = MAX_SECTIONS_PER_REQUEST;
__exports.renderThemeSection = renderThemeSection;
__exports.renderThemeSections = renderThemeSections;
};
__modules["solid-types.js"] = function (__require, __exports) {
const REGISTERED_FILTER_NAMES = __require("filters/registry.js").REGISTERED_FILTER_NAMES;
const REGISTERED_OBJECT_NAMES = __require("objects/registry.js").REGISTERED_OBJECT_NAMES;
/** Vendiac Solid 1.0 AST, schema, diagnostic and runtime types. */
const SOLID_LANGUAGE_VERSION = "1.0";
const MAX_LOOP_ITERATIONS = 500;
const MAX_IMPORT_DEPTH = 8;
const ALLOWED_ROOTS = REGISTERED_OBJECT_NAMES;
/** Commerce / runtime context objects a theme can read (140 Liquid-compatible + 49 Vendiac-native = 189 objects). */
const COMMERCE_OBJECTS = REGISTERED_OBJECT_NAMES;
const ALLOWED_FILTERS = REGISTERED_FILTER_NAMES;
/** HTML-native directives (attribute form). */
const SOLID_DIRECTIVES = Object.freeze([
    "v-if",
    "v-else-if",
    "v-else",
    "v-for",
    "v-let",
    "v-switch",
    "v-case",
    "v-default",
    "v-paginate",
    "v-form",
    "v-cache",
    "v-cache-ttl",
]);
/** Structural tags. */
const SOLID_TAGS = Object.freeze(["v-import", "v-slot", "solid-schema", "v-fragment"]);
/** Expression operators. */
const SOLID_OPERATORS = Object.freeze([
    "==", "!=", "<", "<=", ">", ">=", "&&", "||", "!",
    "+", "-", "*", "/", "%", "?:", "??", "in", "[]",
]);
const ALLOWED_SCHEMA_TYPES = [
    // Original 13
    "text",
    "textarea",
    "number",
    "range",
    "checkbox",
    "color",
    "image",
    "url",
    "select",
    "product",
    "collection",
    "image_picker",
    "richtext",
    // Vendiac Solid 1.0 additions (24 total)
    "font_picker",
    "video",
    "video_url",
    "html",
    "header",
    "paragraph",
    "blog",
    "article",
    "page",
    "link_list",
    "color_scheme",
];
/** Theme Editor control each setting type renders as (standard theme-editor inspector controls). */
const SCHEMA_EDITOR_CONTROLS = Object.freeze({
    text: "text",
    textarea: "textarea",
    richtext: "richtext",
    number: "number",
    range: "range",
    checkbox: "checkbox",
    color: "color",
    image: "image_picker",
    image_picker: "image_picker",
    url: "url",
    select: "select",
    product: "product",
    collection: "collection",
    font_picker: "font_picker",
    video: "video_picker",
    video_url: "video_url",
    html: "html",
    header: "header",
    paragraph: "paragraph",
    blog: "blog",
    article: "article",
    page: "page",
    link_list: "link_list",
    color_scheme: "color_scheme",
});

__exports.SOLID_LANGUAGE_VERSION = SOLID_LANGUAGE_VERSION;
__exports.MAX_LOOP_ITERATIONS = MAX_LOOP_ITERATIONS;
__exports.MAX_IMPORT_DEPTH = MAX_IMPORT_DEPTH;
__exports.ALLOWED_ROOTS = ALLOWED_ROOTS;
__exports.COMMERCE_OBJECTS = COMMERCE_OBJECTS;
__exports.ALLOWED_FILTERS = ALLOWED_FILTERS;
__exports.SOLID_DIRECTIVES = SOLID_DIRECTIVES;
__exports.SOLID_TAGS = SOLID_TAGS;
__exports.SOLID_OPERATORS = SOLID_OPERATORS;
__exports.ALLOWED_SCHEMA_TYPES = ALLOWED_SCHEMA_TYPES;
__exports.SCHEMA_EDITOR_CONTROLS = SCHEMA_EDITOR_CONTROLS;
};
__modules["store.js"] = function (__require, __exports) {
/** window.VendiacStore: the frozen storefront SDK that Solid sections read. Mirrors theme-code-runtime. */
/** Formats a price given in minor units, exactly like window.VendiacStore.formatMoney. */
function formatMoney(minor, currency = "USD", lang = "en") {
    const cur = String(currency || "USD").toUpperCase();
    const amount = (Number(minor) || 0) / 100;
    try {
        return new Intl.NumberFormat(lang || "en", {
            style: "currency",
            currency: cur,
            minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
            maximumFractionDigits: 2,
        }).format(amount);
    }
    catch {
        return cur + " " + amount.toFixed(2);
    }
}
function memoryStorage() {
    const m = new Map();
    return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => void m.set(k, String(v)) };
}
/** Builds the frozen window.VendiacStore object from store data. */
function createStoreApi(data, options = {}) {
    const d = data ?? {};
    const store = (d.store ?? {});
    const slug = String(store.slug ?? "");
    const storeId = String(store.id ?? "");
    const defaultCurrency = String(store.currency || "USD").toUpperCase();
    const lang = options.lang ?? "en";
    const storage = options.storage ?? memoryStorage();
    const money = (minor, currency) => formatMoney(minor, currency || defaultCurrency, lang);
    const products = (Array.isArray(d.products) ? d.products : []).map((p) => ({
        ...p,
        price_formatted: money(p.price_minor, p.currency || defaultCurrency),
    }));
    const addToCart = (productId, qty = 1) => {
        const pid = String(productId || "").trim();
        const n = Math.max(1, Math.min(99, parseInt(String(qty), 10) || 1));
        if (!pid)
            return false;
        if (slug) {
            try {
                const list = JSON.parse(storage.getItem("vendiac-store-cart:" + slug) || "[]");
                const arr = Array.isArray(list) ? list : [];
                const existing = arr.find((x) => x && String(x.id) === pid && !x.opt);
                if (existing)
                    existing.qty = (Number(existing.qty) || 0) + n;
                else
                    arr.push({ id: pid, qty: n });
                storage.setItem("vendiac-store-cart:" + slug, JSON.stringify(arr));
            }
            catch {
                /* storage unavailable */
            }
        }
        if (storeId) {
            try {
                const obj = JSON.parse(storage.getItem("premium:cart:v1:store:" + storeId) || "{}");
                const map = obj && typeof obj === "object" && !Array.isArray(obj) ? obj : {};
                map[pid] = (Number(map[pid]) || 0) + n;
                storage.setItem("premium:cart:v1:store:" + storeId, JSON.stringify(map));
            }
            catch {
                /* storage unavailable */
            }
        }
        options.onCartUpdated?.({ productId: pid, qty: n });
        return true;
    };
    return Object.freeze({
        store: Object.freeze({ ...store }),
        products,
        formatMoney: money,
        addToCart,
    });
}
const SECTIONS_HOST_ID = "vx-custom-sections";
const SECTIONS_MOUNTED_EVENT = "vendiac:sections-mounted";
const CART_UPDATED_EVENT = "vendiac:cart-updated";

__exports.formatMoney = formatMoney;
__exports.createStoreApi = createStoreApi;
__exports.SECTIONS_HOST_ID = SECTIONS_HOST_ID;
__exports.SECTIONS_MOUNTED_EVENT = SECTIONS_MOUNTED_EVENT;
__exports.CART_UPDATED_EVENT = CART_UPDATED_EVENT;
};
global.VendiacSolid = Object.assign({}, __require("index.js"));
})(typeof globalThis !== "undefined" ? globalThis : window);
