/** Money filters: Liquid money variants + Vendiac-native locale currency, conversion, installments and savings. */

import { formatSolidMoney } from "./format-legacy.js";
import { str, toNum, isRecord, rec, scopeOf, type FilterEnv, type NamedArgs } from "./util.js";

type Impl = (val: unknown, args: unknown[], env: FilterEnv, n: NamedArgs) => unknown;

export const ZERO_DECIMAL = new Set(["BIF", "CLP", "DJF", "GNF", "ISK", "JPY", "KMF", "KRW", "PYG", "RWF", "UGX", "VND", "VUV", "XAF", "XOF", "XPF"]);
export const THREE_DECIMAL = new Set(["BHD", "IQD", "JOD", "KWD", "LYD", "OMR", "TND"]);

export function currencyExponent(cur: string): number {
  const c = cur.toUpperCase();
  if (ZERO_DECIMAL.has(c)) return 0;
  if (THREE_DECIMAL.has(c)) return 3;
  return 2;
}

/** Solid money-unit rule: integers are minor units; decimals are major units. */
export function toMajor(raw: unknown, cur: string): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  if (isRecord(raw) && "amount" in raw) return toMajor(raw.amount, typeof raw.currency_code === "string" ? raw.currency_code : cur);
  const num = typeof raw === "number" ? raw : Number(String(raw).trim());
  if (!Number.isFinite(num)) return null;
  const exp = currencyExponent(cur);
  return exp > 0 && Number.isInteger(num) ? num / Math.pow(10, exp) : num;
}

function commas(absValue: number, decimals: number): string {
  const fixed = absValue.toFixed(decimals);
  const parts = fixed.split(".");
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return parts.length > 1 ? parts[0] + "." + parts[1] : parts[0];
}

function currencyArg(args: unknown[], env: FilterEnv, index = 0): string {
  const a = args[index];
  return typeof a === "string" && /^[a-z]{3}$/i.test(a.trim()) ? a.trim().toUpperCase() : (env.currency || "USD").toUpperCase();
}

function localeOf(env: FilterEnv, explicit?: unknown): string {
  if (typeof explicit === "string" && /^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i.test(explicit.trim())) return explicit.trim();
  const l = env.locale || "en";
  return l === "th" ? "th-TH" : l;
}

export function intlCurrency(amount: number, cur: string, locale: string, opts: Intl.NumberFormatOptions = {}): string {
  try {
    return new Intl.NumberFormat(locale, { style: "currency", currency: cur, ...opts }).format(amount);
  } catch {
    return formatSolidMoney(amount, cur, false);
  }
}

function ratesOf(env: FilterEnv): { base: string; rates: Record<string, number> } {
  const scope = scopeOf(env);
  const store = rec(scope.store);
  const src = isRecord(scope.exchange_rates) ? scope.exchange_rates : isRecord(store.exchange_rates) ? store.exchange_rates : {};
  const base = typeof src.base === "string" ? src.base.toUpperCase() : (env.currency || "USD").toUpperCase();
  const table = isRecord(src.rates) ? src.rates : src;
  const rates: Record<string, number> = {};
  for (const [k, v] of Object.entries(table)) {
    if (/^[A-Za-z]{3}$/.test(k) && typeof v === "number" && Number.isFinite(v) && v > 0) rates[k.toUpperCase()] = v;
  }
  if (rates[base] === undefined) rates[base] = 1;
  return { base, rates };
}

export function convertMinor(amountMinor: number, from: string, to: string, env: FilterEnv): number | null {
  if (from === to) return amountMinor;
  const { base, rates } = ratesOf(env);
  const rf = rates[from], rt = rates[to];
  if (!rf || !rt) return null;
  void base;
  const majorFrom = amountMinor / Math.pow(10, currencyExponent(from));
  const majorTo = (majorFrom / rf) * rt;
  return Math.round(majorTo * Math.pow(10, currencyExponent(to)));
}

export const moneyFilters: Record<string, Impl> = {
  // ---------------- Liquid ----------------
  money_without_currency: (val, _args, env) => {
    const cur = (env.currency || "USD").toUpperCase();
    const major = toMajor(val, cur);
    if (major === null) return "";
    const exp = currencyExponent(cur);
    return (major < 0 ? "-" : "") + commas(Math.abs(major), exp);
  },
  money_amount: (val, _args, env) => {
    const cur = (env.currency || "USD").toUpperCase();
    const major = toMajor(val, cur);
    if (major === null) return "";
    return major.toFixed(currencyExponent(cur));
  },

  // ---------------- Vendiac-native ----------------
  format_currency: (val, args, env, n) => {
    const cur = (typeof args[0] === "string" && /^[a-z]{3}$/i.test(args[0].trim()) ? args[0].trim() : typeof n?.currency === "string" ? n.currency : env.currency || "USD").toUpperCase();
    const major = toMajor(val, cur);
    if (major === null) return "";
    const locale = localeOf(env, args[1] ?? n?.locale);
    const opts: Intl.NumberFormatOptions = {};
    if (n?.display === "code" || n?.display === "name" || n?.display === "narrowSymbol") opts.currencyDisplay = n.display;
    return intlCurrency(major, cur, locale, opts);
  },
  format_number: (val, args, env, n) => {
    const num = typeof val === "number" ? val : Number(str(val).trim());
    if (val === null || val === undefined || val === "" || !Number.isFinite(num)) return "";
    const locale = localeOf(env, args[1] ?? n?.locale);
    const opts: Intl.NumberFormatOptions = {};
    if (args[0] !== undefined && args[0] !== null) {
      const d = Math.max(0, Math.min(20, Math.trunc(toNum(args[0]))));
      opts.minimumFractionDigits = d;
      opts.maximumFractionDigits = d;
    }
    if (n?.notation === "compact") opts.notation = "compact";
    try { return new Intl.NumberFormat(locale, opts).format(num); } catch { return String(num); }
  },
  format_percent: (val, args, env, n) => {
    const num = typeof val === "number" ? val : Number(str(val).trim());
    if (val === null || val === undefined || val === "" || !Number.isFinite(num)) return "";
    const locale = localeOf(env, args[1] ?? n?.locale);
    const d = args[0] === undefined ? 0 : Math.max(0, Math.min(20, Math.trunc(toNum(args[0]))));
    try {
      return new Intl.NumberFormat(locale, { style: "percent", minimumFractionDigits: d, maximumFractionDigits: d }).format(num / 100);
    } catch { return num.toFixed(d) + "%"; }
  },
  currency_symbol: (val, args, env) => {
    const cur = str(val).trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(cur)) return "";
    const locale = localeOf(env, args[0]);
    try {
      const part = new Intl.NumberFormat(locale, { style: "currency", currency: cur }).formatToParts(0).find((p) => p.type === "currency");
      return part ? part.value : cur;
    } catch { return cur; }
  },
  convert_currency: (val, args, env, n) => {
    const from = (typeof n?.from === "string" ? n.from : env.currency || "USD").toUpperCase();
    const to = str(args[0]).trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(to)) return null;
    const num = toNum(val);
    const minor = Number.isInteger(num) ? num : Math.round(num * Math.pow(10, currencyExponent(from)));
    return convertMinor(minor, from, to, env);
  },
  installment_amount: (val, args, env) => {
    const cur = (env.currency || "USD").toUpperCase();
    const months = Math.trunc(toNum(args[0]));
    if (months <= 0) return null;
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
