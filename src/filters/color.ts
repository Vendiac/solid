/** Color filters: shared CSS color parser, HSL adjustments, W3C brightness/difference, WCAG contrast, OKLab/OKLCH. */

import { str, toNum, isRecord, type FilterEnv, type NamedArgs } from "./util.js";

export interface Rgba { r: number; g: number; b: number; a: number }

const NAMED: Record<string, string> = {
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

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function parseComponent(s: string, scale: number): number {
  const t = s.trim();
  if (t.endsWith("%")) return (parseFloat(t) / 100) * scale;
  return parseFloat(t);
}

function parseAlpha(s: string | undefined): number {
  if (s === undefined || s.trim() === "") return 1;
  const t = s.trim();
  const v = t.endsWith("%") ? parseFloat(t) / 100 : parseFloat(t);
  return Number.isFinite(v) ? clamp(v, 0, 1) : 1;
}

function hueToDeg(s: string): number {
  const t = s.trim().toLowerCase();
  let v = parseFloat(t);
  if (t.endsWith("turn")) v *= 360;
  else if (t.endsWith("grad")) v *= 0.9;
  else if (t.endsWith("rad")) v *= 180 / Math.PI;
  return ((v % 360) + 360) % 360;
}

export function hslToRgb(h: number, s: number, l: number): { r: number; g: number; b: number } {
  h = ((h % 360) + 360) % 360;
  s = clamp(s, 0, 100) / 100;
  l = clamp(l, 0, 100) / 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) { r = c; g = x; }
  else if (h < 120) { r = x; g = c; }
  else if (h < 180) { g = c; b = x; }
  else if (h < 240) { g = x; b = c; }
  else if (h < 300) { r = x; b = c; }
  else { r = c; b = x; }
  return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 };
}

export function rgbToHsl(c: Rgba): { h: number; s: number; l: number } {
  const r = c.r / 255, g = c.g / 255, b = c.b / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0, s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return { h, s: s * 100, l: l * 100 };
}

/** Parses hex3/4/6/8, rgb()/rgba(), hsl()/hsla(), named colors and color-drop objects. Returns null when invalid. */
export function parseColor(input: unknown): Rgba | null {
  if (isRecord(input)) {
    const o = input;
    if (typeof o.red === "number" && typeof o.green === "number" && typeof o.blue === "number") {
      return { r: o.red, g: o.green, b: o.blue, a: typeof o.alpha === "number" ? o.alpha : 1 };
    }
    for (const k of ["rgb", "rgba", "hex", "value", "color"]) {
      if (typeof o[k] === "string") return parseColor(o[k]);
    }
    return null;
  }
  if (typeof input !== "string") return null;
  const s = input.trim().toLowerCase();
  if (!s) return null;
  if (s === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
  if (Object.prototype.hasOwnProperty.call(NAMED, s)) return parseColor("#" + NAMED[s]);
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
    if (parts.length < 3) return null;
    const r = parseComponent(parts[0], 255), g = parseComponent(parts[1], 255), b = parseComponent(parts[2], 255);
    if (![r, g, b].every(Number.isFinite)) return null;
    return { r: clamp(r, 0, 255), g: clamp(g, 0, 255), b: clamp(b, 0, 255), a: parseAlpha(parts[3]) };
  }
  m = /^hsla?\((.*)\)$/.exec(s);
  if (m) {
    const parts = m[1].replace(/\//g, " ").split(/[\s,]+/).filter(Boolean);
    if (parts.length < 3) return null;
    const h = hueToDeg(parts[0]);
    const sat = parseFloat(parts[1]), li = parseFloat(parts[2]);
    if (![h, sat, li].every(Number.isFinite)) return null;
    const { r, g, b } = hslToRgb(h, sat, li);
    return { r, g, b, a: parseAlpha(parts[3]) };
  }
  return null;
}

const r8 = (v: number) => clamp(Math.round(v), 0, 255);
const hex2 = (v: number) => r8(v).toString(16).padStart(2, "0");

/** Rounds to `p` decimals and drops trailing zeros but keeps one decimal when integral is not required. */
function fmtNum(v: number, p: number): string {
  const f = Math.pow(10, p);
  const x = Math.round(v * f) / f;
  return String(x);
}

export function toHex(c: Rgba): string {
  return "#" + hex2(c.r) + hex2(c.g) + hex2(c.b);
}

function alphaOut(a: number): string {
  return fmtNum(clamp(a, 0, 1), 2);
}

/** Formats like Liquid: hex when opaque, rgba() when translucent. */
function formatAuto(c: Rgba): string {
  if (c.a >= 1) return toHex(c);
  return "rgba(" + r8(c.r) + ", " + r8(c.g) + ", " + r8(c.b) + ", " + alphaOut(c.a) + ")";
}

function formatHsl(c: Rgba): string {
  const { h, s, l } = rgbToHsl(c);
  const body = Math.round(h) + ", " + Math.round(s) + "%, " + Math.round(l) + "%";
  return c.a >= 1 ? "hsl(" + body + ")" : "hsla(" + body + ", " + alphaOut(c.a) + ")";
}

// ---------------- OKLab / OKLCH (Björn Ottosson's matrices) ----------------
function srgbToLinear(v: number): number {
  const x = v / 255;
  return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
}
function linearToSrgb(x: number): number {
  const v = x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055;
  return v * 255;
}

export function rgbToOklab(c: Rgba): { L: number; a: number; b: number } {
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

export function oklabToRgb(L: number, a: number, b: number, alpha = 1): Rgba {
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
export function perceivedBrightness(c: Rgba): number {
  return (r8(c.r) * 299 + r8(c.g) * 587 + r8(c.b) * 114) / 1000;
}

export function relativeLuminance(c: Rgba): number {
  const f = (v: number) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(r8(c.r)) + 0.7152 * f(r8(c.g)) + 0.0722 * f(r8(c.b));
}

/** Composites a translucent color over an opaque background (white by default). */
function flatten(c: Rgba, bg: Rgba = { r: 255, g: 255, b: 255, a: 1 }): Rgba {
  if (c.a >= 1) return c;
  return { r: c.r * c.a + bg.r * (1 - c.a), g: c.g * c.a + bg.g * (1 - c.a), b: c.b * c.a + bg.b * (1 - c.a), a: 1 };
}

export function wcagContrast(c1: Rgba, c2: Rgba): number {
  const b2 = flatten(c2);
  const b1 = flatten(c1, b2);
  const l1 = relativeLuminance(b1), l2 = relativeLuminance(b2);
  const hi = Math.max(l1, l2), lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

function adjustHsl(c: Rgba, fn: (h: { h: number; s: number; l: number }) => void): Rgba {
  const hsl = rgbToHsl(c);
  fn(hsl);
  const { r, g, b } = hslToRgb(hsl.h, clamp(hsl.s, 0, 100), clamp(hsl.l, 0, 100));
  return { r, g, b, a: c.a };
}

function pct(v: unknown): number {
  return clamp(toNum(v), 0, 100);
}

type Impl = (val: unknown, args: unknown[], env: FilterEnv, n: NamedArgs) => unknown;

const withColor = (fn: (c: Rgba, args: unknown[], n: NamedArgs) => unknown, fallback: unknown = "") =>
  (val: unknown, args: unknown[], _env: FilterEnv, n: NamedArgs): unknown => {
    const c = parseColor(val);
    if (!c) return fallback;
    return fn(c, args, n);
  };

const twoColors = (fn: (a: Rgba, b: Rgba) => unknown) =>
  (val: unknown, args: unknown[]): unknown => {
    const a = parseColor(val), b = parseColor(args[0]);
    if (!a || !b) return "";
    return fn(a, b);
  };

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

export const colorFilters: Record<string, Impl> = {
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
    if (h < 0) h += 360;
    if (C < 0.00005) h = 0;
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
    const out: Rgba = { ...c };
    switch (comp) {
      case "red": out.r = clamp(v, 0, 255); return formatAuto(out);
      case "green": out.g = clamp(v, 0, 255); return formatAuto(out);
      case "blue": out.b = clamp(v, 0, 255); return formatAuto(out);
      case "alpha": out.a = clamp(v, 0, 1); return formatAuto(out);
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
    if (!a || !b) return "";
    const p = pct(args[1]) / 100;
    const mixed: Rgba = {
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
    if (!a || !b) return "";
    const ratio = wcagContrast(a, b);
    const large = args[1] === true || str(args[1]).toLowerCase() === "large";
    if (large) return ratio >= 4.5 ? "AAA" : ratio >= 3 ? "AA" : "Fail";
    return ratio >= 7 ? "AAA" : ratio >= 4.5 ? "AA" : ratio >= 3 ? "AA Large" : "Fail";
  },
  readable_color: withColor((c) => {
    const black = wcagContrast(c, { r: 0, g: 0, b: 0, a: 1 });
    const white = wcagContrast(c, { r: 255, g: 255, b: 255, a: 1 });
    return black >= white ? "#000000" : "#ffffff";
  }),
  color_to_oklab: withColor((c) => {
    const { L, a, b } = rgbToOklab(c);
    const f = (v: number) => { const x = Math.round(v * 1000) / 1000; return String(Object.is(x, -0) ? 0 : x); };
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
