/** Original Solid 1.0 money and date formatting, kept in a leaf module so filter modules can share it without import cycles. */
export const F_ZERO_DECIMAL_CURRENCIES = new Set(["JPY", "KRW", "VND"]);
export const F_CURRENCY_SYMBOLS: Record<string, string> = {
  USD: "$", THB: "฿", EUR: "€", GBP: "£", JPY: "¥", CNY: "¥", KRW: "₩", VND: "₫",
  SGD: "S$", AUD: "A$", CAD: "CA$", HKD: "HK$", NZD: "NZ$", CHF: "CHF ", SEK: "kr ", INR: "₹", BRL: "R$", MXN: "MX$",
};
export const F_MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const F_MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DAYS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function commas(absValue: number, decimals: number): string {
  const fixed = absValue.toFixed(decimals);
  const parts = fixed.split(".");
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return parts.length > 1 ? parts[0] + "." + parts[1] : parts[0];
}

/** Money formatting identical to the original 1.0 money filter. */
export function formatSolidMoney(raw: unknown, currencyCode: string, withCurrency: boolean, stripZeros = false): string {
  const cur = (currencyCode || "USD").toUpperCase();
  const num = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(num)) return "";
  const zeroDec = F_ZERO_DECIMAL_CURRENCIES.has(cur);
  const major = zeroDec ? num : (Number.isInteger(num) ? num / 100 : num);
  const sign = major < 0 ? "-" : "";
  let formatted = commas(Math.abs(major), zeroDec ? 0 : 2);
  if (stripZeros) formatted = formatted.replace(/\.00$/, "");
  const sym = F_CURRENCY_SYMBOLS[cur];
  const base = sym ? sign + sym + formatted : sign + cur + " " + formatted;
  return withCurrency ? base + " " + cur : base;
}

export function formatSolidDate(raw: unknown, fmt: string): string {
  if (raw === null || raw === undefined || raw === "") return "";
  let d: Date;
  if (raw instanceof Date) d = raw;
  else if (typeof raw === "number") d = new Date(raw);
  else if (raw === "now" || raw === "today") d = new Date();
  else if (typeof raw === "string" && /^\d+$/.test(raw)) d = new Date(Number(raw) * 1000);
  else d = new Date(String(raw));
  if (Number.isNaN(d.getTime())) return String(raw);
  const pad = (n: number) => String(n).padStart(2, "0");
  const h24 = d.getUTCHours();
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const tokens: Record<string, string> = {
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
