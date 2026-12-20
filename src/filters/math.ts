/** Vendiac-native math filters. */

import { toNum, toArray, getProp, type FilterEnv, type NamedArgs } from "./util.js";

type Impl = (val: unknown, args: unknown[], env: FilterEnv, n: NamedArgs) => unknown;

/** Numbers from an array input, or from the input plus positional args for scalar inputs. */
function numbers(val: unknown, args: unknown[]): number[] {
  if (Array.isArray(val)) {
    const prop = args[0] !== undefined && typeof args[0] === "string" && !/^-?\d/.test(args[0]) ? args[0] : "";
    return val.map((x) => (prop ? getProp(x, prop) : x)).filter((x) => x !== null && x !== undefined && x !== "").map(toNum).filter(Number.isFinite);
  }
  const list = [val, ...args].filter((x) => x !== null && x !== undefined && x !== "");
  if (!Array.isArray(val) && val !== null && typeof val === "object") return toArray(val).map(toNum);
  return list.map(toNum).filter(Number.isFinite);
}

function roundN(v: number, p: number): number {
  const f = Math.pow(10, p);
  return Math.round((v + Number.EPSILON * Math.sign(v)) * f) / f;
}

export const mathFilters: Record<string, Impl> = {
  min: (val, args) => { const n = numbers(val, args); return n.length ? Math.min(...n) : null; },
  max: (val, args) => { const n = numbers(val, args); return n.length ? Math.max(...n) : null; },
  average: (val, args) => {
    const n = numbers(val, args);
    if (!n.length) return 0;
    return roundN(n.reduce((a, b) => a + b, 0) / n.length, 10);
  },
  median: (val, args) => {
    const n = numbers(val, args).slice().sort((a, b) => a - b);
    if (!n.length) return null;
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
    if (typeof val === "number") return Number.isFinite(val) ? val : null;
    if (typeof val === "boolean") return val ? 1 : 0;
    if (typeof val !== "string") return null;
    const s = val.trim().replace(/,(?=\d{3}(\D|$))/g, "");
    if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s)) return null;
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  },
};
