/** Date, time and localization filters: strftime-compatible date, time_tag, relative time, Thai Buddhist dates, names. */

import { safe } from "./safe-html.js";
import { formatSolidDate } from "./format-legacy.js";
import { str, toNum, escapeHtml, escapeAttrValue, type FilterEnv, type NamedArgs } from "./util.js";

type Impl = (val: unknown, args: unknown[], env: FilterEnv, n: NamedArgs) => unknown;

/** Parses Liquid/Solid date inputs: Date, ms number, unix-seconds numeric string, "now"/"today", date strings. */
export function parseDateInput(raw: unknown, now?: number): Date | null {
  if (raw === null || raw === undefined || raw === "") return null;
  if (raw instanceof Date) return Number.isNaN(raw.getTime()) ? null : raw;
  if (typeof raw === "number") { const d = new Date(raw); return Number.isNaN(d.getTime()) ? null : d; }
  if (raw === "now" || raw === "today") return new Date(now ?? Date.now());
  if (typeof raw === "string" && /^\d+$/.test(raw.trim())) { const d = new Date(Number(raw) * 1000); return Number.isNaN(d.getTime()) ? null : d; }
  if (typeof raw !== "string") return null;
  const s = raw.trim();
  // Date-only ISO strings are UTC midnight (deterministic across server time zones).
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(s) ? s + "T00:00:00Z" : s);
  return Number.isNaN(d.getTime()) ? null : d;
}

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DAYS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const pad = (n: number, w = 2) => String(n).padStart(w, "0");

function dayOfYear(d: Date): number {
  const start = Date.UTC(d.getUTCFullYear(), 0, 1);
  return Math.floor((Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - start) / 86400000) + 1;
}

function isoWeek(d: Date): { week: number; year: number } {
  const date = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - day);
  const yearStart = Date.UTC(date.getUTCFullYear(), 0, 1);
  return { week: Math.ceil(((date.getTime() - yearStart) / 86400000 + 1) / 7), year: date.getUTCFullYear() };
}

/** Ruby strftime subset used by Liquid. Times are UTC (Solid renders deterministically in UTC). */
export function strftime(d: Date, fmt: string): string {
  const h24 = d.getUTCHours();
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const one = (c: string): string => {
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
      case "b": case "h": return MONTHS_SHORT[d.getUTCMonth()];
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
      case "x": case "D": return strftime(d, "%m/%d/%y");
      case "X": case "T": return strftime(d, "%H:%M:%S");
      case "F": return strftime(d, "%Y-%m-%d");
      case "R": return strftime(d, "%H:%M");
      case "r": return strftime(d, "%I:%M:%S %p");
      case "v": return strftime(d, "%e-%b-%Y");
      default: return "%" + c;
    }
  };
  return fmt.replace(/%([-_0^#]*)(\d*)([a-zA-Z%])/g, (_m, flags: string, width: string, c: string) => {
    let v = one(c);
    if (flags.includes("^")) v = v.toUpperCase();
    if (width) {
      const w = Number(width);
      const fill = flags.includes("-") ? "" : flags.includes("0") ? "0" : " ";
      if (fill) v = v.trim().padStart(w, fill);
    }
    return v;
  });
}

const NAMED_FORMATS: Record<string, string> = {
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

function localeOf(env: FilterEnv, explicit?: unknown): string {
  if (typeof explicit === "string" && /^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i.test(explicit.trim())) return explicit.trim();
  return env.locale || "en";
}

function formatDateLocale(d: Date, locale: string, style: string): string {
  const opts: Intl.DateTimeFormatOptions = { timeZone: "UTC" };
  switch (style) {
    case "short": opts.dateStyle = "short"; break;
    case "medium": opts.dateStyle = "medium"; break;
    case "full": opts.dateStyle = "full"; break;
    case "datetime": opts.dateStyle = "long"; opts.timeStyle = "short"; break;
    case "time": opts.timeStyle = "short"; break;
    case "month_year": opts.month = "long"; opts.year = "numeric"; break;
    case "day_month": opts.day = "numeric"; opts.month = "long"; break;
    default: opts.dateStyle = "long";
  }
  try { return new Intl.DateTimeFormat(locale, opts).format(d); } catch { return new Intl.DateTimeFormat("en", opts).format(d); }
}

export const dateI18nFilters: Record<string, Impl> = {
  // ---------------- Liquid ----------------
  date: (val, args, env, n) => {
    const fmtArg = n && typeof n.format === "string" ? n.format : args[0];
    if (typeof fmtArg === "string" && fmtArg.includes("%")) {
      const d = parseDateInput(val, env.now);
      if (!d) return val === null || val === undefined || val === "" ? "" : str(val);
      return strftime(d, fmtArg);
    }
    if (typeof fmtArg === "string" && NAMED_FORMATS[fmtArg]) {
      const d = parseDateInput(val, env.now);
      if (!d) return val === null || val === undefined || val === "" ? "" : str(val);
      return strftime(d, NAMED_FORMATS[fmtArg]);
    }
    const fmt = typeof fmtArg === "string" && fmtArg.length > 0 ? fmtArg : "YYYY-MM-DD";
    return formatSolidDate(val, fmt);
  },
  time_tag: (val, args, env, n) => {
    const d = parseDateInput(val, env.now);
    if (!d) return "";
    const fmtArg = n && typeof n.format === "string" ? n.format : args[0];
    const fmt = typeof fmtArg === "string" && fmtArg ? fmtArg : "%a, %b %d, %Y";
    const text = fmt.includes("%") ? strftime(d, fmt) : formatSolidDate(d, fmt);
    const dt = n && typeof n.datetime === "string" ? n.datetime : d.toISOString();
    let extra = "";
    if (n) for (const [k, v] of Object.entries(n)) {
      if (k === "format" || k === "datetime" || !/^[a-zA-Z][a-zA-Z0-9-]*$/.test(k) || /^on/i.test(k) || v === false || v === null || v === undefined) continue;
      extra += " " + k + '="' + escapeAttrValue(str(v)) + '"';
    }
    return safe('<time datetime="' + escapeAttrValue(dt) + '"' + extra + ">" + escapeHtml(text) + "</time>");
  },

  // ---------------- Vendiac-native ----------------
  relative_time: (val, args, env, n) => {
    const d = parseDateInput(val, env.now);
    if (!d) return "";
    const now = env.now ?? Date.now();
    const diff = (d.getTime() - now) / 1000;
    const abs = Math.abs(diff);
    const units: [number, Intl.RelativeTimeFormatUnit][] = [[31536000, "year"], [2592000, "month"], [604800, "week"], [86400, "day"], [3600, "hour"], [60, "minute"]];
    let unit: Intl.RelativeTimeFormatUnit = "second";
    let value = Math.round(diff);
    for (const [secs, u] of units) {
      if (abs >= secs) { unit = u; value = Math.trunc(diff / secs); break; }
    }
    const locale = localeOf(env, args[0] ?? n?.locale);
    try {
      return new Intl.RelativeTimeFormat(locale, { numeric: n?.numeric === "always" ? "always" : "auto" }).format(value, unit);
    } catch { return new Intl.RelativeTimeFormat("en", { numeric: "auto" }).format(value, unit); }
  },
  format_date: (val, args, env, n) => {
    const d = parseDateInput(val, env.now);
    if (!d) return "";
    return formatDateLocale(d, localeOf(env, args[1] ?? n?.locale), str(args[0] ?? "long"));
  },
  iso_date: (val, _args, env) => {
    const d = parseDateInput(val, env.now);
    return d ? d.toISOString() : "";
  },
  buddhist_year: (val, _args, env) => {
    if (typeof val === "number" && Number.isInteger(val) && val >= 1000 && val <= 3000) return val + 543;
    if (typeof val === "string" && /^\d{4}$/.test(val.trim())) return Number(val) + 543;
    const d = parseDateInput(val, env.now);
    return d ? d.getUTCFullYear() + 543 : "";
  },
  thai_date: (val, args, env) => {
    const d = parseDateInput(val, env.now);
    if (!d) return "";
    const style = str(args[0] ?? "long");
    const opts: Intl.DateTimeFormatOptions = { timeZone: "UTC", calendar: "buddhist" };
    if (style === "short") opts.dateStyle = "short";
    else if (style === "medium") opts.dateStyle = "medium";
    else if (style === "full") { opts.dateStyle = "full"; }
    else if (style === "datetime") { opts.dateStyle = "long"; opts.timeStyle = "short"; }
    else opts.dateStyle = "long";
    return new Intl.DateTimeFormat("th-TH-u-ca-buddhist", opts).format(d);
  },
  duration: (val, args) => {
    let secs = Math.max(0, Math.floor(toNum(val)));
    if (str(args[0]) === "ms") secs = Math.floor(secs / 1000);
    const h = Math.floor(secs / 3600), m = Math.floor((secs % 3600) / 60), s = secs % 60;
    return h > 0 ? h + ":" + pad(m) + ":" + pad(s) : m + ":" + pad(s);
  },
  days_until: (val, _args, env) => {
    const d = parseDateInput(val, env.now);
    if (!d) return "";
    const now = new Date(env.now ?? Date.now());
    const a = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
    const b = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    return Math.round((a - b) / 86400000);
  },
  country_name: (val, args, env) => {
    const code = str(val).trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(code)) return "";
    try { return new Intl.DisplayNames([localeOf(env, args[0])], { type: "region" }).of(code) ?? code; } catch { return code; }
  },
  language_name: (val, args, env) => {
    const code = str(val).trim();
    if (!/^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8})*$/.test(code)) return "";
    try { return new Intl.DisplayNames([localeOf(env, args[0])], { type: "language" }).of(code) ?? code; } catch { return code; }
  },
};
