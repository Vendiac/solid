/** Array filters (Liquid find/find_index/has/sort_natural + Vendiac-native collection filters). */

import { str, toNum, toArray, getProp, looseEq, isRecord, FILTER_DANGEROUS_KEYS, clampInt, type FilterEnv, type NamedArgs } from "./util.js";

type Impl = (val: unknown, args: unknown[], env: FilterEnv, n: NamedArgs) => unknown;

function matches(item: unknown, prop: string, expected: unknown): boolean {
  const v = prop ? getProp(item, prop) : item;
  return looseEq(v, expected) || (typeof v !== "object" && typeof expected !== "object" && str(v) === str(expected) && v !== null && expected !== null);
}

const collator = (() => {
  try { return new Intl.Collator("en", { sensitivity: "base", numeric: false }); } catch { return null; }
})();

function naturalCompare(a: string, b: string): number {
  if (collator) return collator.compare(a, b);
  const al = a.toLowerCase(), bl = b.toLowerCase();
  return al < bl ? -1 : al > bl ? 1 : 0;
}

function keyOf(v: unknown): string {
  if (v === null) return "null";
  if (v === undefined) return "undefined";
  if (typeof v === "object") { try { return "o:" + JSON.stringify(v); } catch { return "o:?"; } }
  return typeof v + ":" + String(v);
}

function uniqByKey(arr: unknown[]): unknown[] {
  const seen = new Set<string>();
  const out: unknown[] = [];
  for (const x of arr) {
    const k = keyOf(x);
    if (!seen.has(k)) { seen.add(k); out.push(x); }
  }
  return out;
}

function asList(v: unknown): unknown[] {
  if (Array.isArray(v)) return v;
  if (v === null || v === undefined) return [];
  return [v];
}

export const arrayFilters: Record<string, Impl> = {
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
      if (a === null || a === undefined) return b === null || b === undefined ? 0 : 1;
      if (b === null || b === undefined) return -1;
      return naturalCompare(str(a), str(b));
    });
  },

  // ---------------- Vendiac-native ----------------
  keys: (val) => {
    if (Array.isArray(val)) return val.map((_, i) => i);
    if (isRecord(val)) return Object.keys(val).filter((k) => !FILTER_DANGEROUS_KEYS.has(k));
    return [];
  },
  values: (val) => {
    if (Array.isArray(val)) return val.slice();
    if (isRecord(val)) return Object.keys(val).filter((k) => !FILTER_DANGEROUS_KEYS.has(k)).map((k) => (val as Record<string, unknown>)[k]);
    return [];
  },
  entries: (val) => {
    if (Array.isArray(val)) return val.map((v, i) => [i, v]);
    if (isRecord(val)) return Object.keys(val).filter((k) => !FILTER_DANGEROUS_KEYS.has(k)).map((k) => [k, (val as Record<string, unknown>)[k]]);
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
    const out: unknown[][] = [];
    for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
    return out;
  },
  zip: (val, args) => {
    const a = toArray(val);
    const b = asList(args[0]);
    const len = Math.max(a.length, Array.isArray(args[0]) ? b.length : 0);
    const out: unknown[][] = [];
    for (let i = 0; i < len; i++) out.push([i < a.length ? a[i] : null, Array.isArray(args[0]) && i < b.length ? b[i] : Array.isArray(args[0]) ? null : args[0] ?? null]);
    return out;
  },
  index_of: (val, args) => {
    if (typeof val === "string") return val.indexOf(str(args[0]));
    return toArray(val).findIndex((x) => looseEq(x, args[0]) || keyOf(x) === keyOf(args[0]));
  },
  includes: (val, args) => {
    if (typeof val === "string") return val.includes(str(args[0]));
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
