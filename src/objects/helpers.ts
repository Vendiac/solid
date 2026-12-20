/**
 * Shared browser-safe utilities for Vendiac Solid commerce object builders.
 */
import { SolidSafeHtml } from "../filters/safe-html.js";

export const OBJECT_DANGEROUS_KEYS = new Set(["__proto__", "prototype", "constructor"]);

export function asObj(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

export function asArr<T = unknown>(v: unknown): T[] {
  return Array.isArray(v) ? (v as T[]) : [];
}

export function asStr(v: unknown, fallback = ""): string {
  if (v === null || v === undefined) return fallback;
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  return fallback;
}

export function asNum(v: unknown, fallback = 0): number {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v);
    if (Number.isFinite(n)) return n;
  }
  return fallback;
}

export function asBool(v: unknown, fallback = false): boolean {
  if (typeof v === "boolean") return v;
  if (v === "true" || v === 1) return true;
  if (v === "false" || v === 0) return false;
  return fallback;
}

export function escHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function toSafeHtml(html: string): SolidSafeHtml {
  return new SolidSafeHtml(html);
}

export function handleizeSimple(s: string): string {
  return s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function maskAccountNumber(raw: string): string {
  const digits = raw.replace(/[^0-9A-Za-z]/g, "");
  if (digits.length <= 4) return digits;
  const tail = digits.slice(-4);
  return "*".repeat(Math.max(4, digits.length - 4)) + tail;
}

export function formatAddressSummary(addr: Record<string, unknown>): string {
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

export function buildCountryOptionTagsHtml(
  countries: ReadonlyArray<{ name: string; iso_code?: string; provinces?: ReadonlyArray<string> }>
): SolidSafeHtml {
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

export function pickFirstDefined<T>(...vals: Array<T | null | undefined>): T | null {
  for (const v of vals) {
    if (v !== null && v !== undefined) return v;
  }
  return null;
}

export function copyPlainSafe(src: Record<string, unknown> | null): Record<string, unknown> {
  if (!src) return {};
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(src)) {
    if (!OBJECT_DANGEROUS_KEYS.has(k)) out[k] = v;
  }
  return out;
}

/**
 * Preserves caller-supplied keys as enumerable own properties (so `| json` stays clean),
 * while defining derived/computed properties as non-enumerable own properties (so `lookupKey` resolves them).
 */
export function withComputedDefaults(
  raw: Record<string, unknown>,
  computed: Record<string, unknown>
): Record<string, unknown> {
  const out = copyPlainSafe(raw);
  for (const [k, v] of Object.entries(computed)) {
    if (OBJECT_DANGEROUS_KEYS.has(k)) continue;
    if (Object.prototype.hasOwnProperty.call(out, k)) {
      out[k] = v;
    } else {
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
