/** Aggregates every modular filter implementation into one dispatch table used by applySolidFilter. */

import type { FilterEnv, NamedArgs } from "./util.js";
import { stringFilters } from "./string.js";
import { arrayFilters } from "./array.js";
import { mathFilters } from "./math.js";
import { colorFilters } from "./color.js";
import { moneyFilters } from "./money.js";
import { htmlUrlFilters } from "./html-url.js";
import { mediaFontFilters } from "./media-font.js";
import { cryptoEncodingFilters } from "./crypto-encoding.js";
import { dateI18nFilters } from "./date-i18n.js";
import { commerceFilters } from "./vendiac-commerce.js";
import { qrFilters } from "./qr.js";
import { FILTER_REGISTRY } from "./registry.js";

export type ExtendedFilter = (val: unknown, args: unknown[], env: FilterEnv, n: NamedArgs) => unknown;

function collect(): Record<string, ExtendedFilter> {
  const table: Record<string, ExtendedFilter> = Object.create(null) as Record<string, ExtendedFilter>;
  const modules: Record<string, ExtendedFilter>[] = [
    stringFilters, arrayFilters, mathFilters, colorFilters, moneyFilters, htmlUrlFilters,
    mediaFontFilters, cryptoEncodingFilters, dateI18nFilters, commerceFilters, qrFilters,
  ];
  for (const mod of modules) {
    for (const [name, fn] of Object.entries(mod)) {
      if (Object.prototype.hasOwnProperty.call(table, name)) throw new Error("Duplicate Solid filter implementation: " + name);
      table[name] = fn;
    }
  }
  // `date` is extended with Ruby strftime support while keeping the 1.0 token formats.
  return table;
}

export const EXTENDED_FILTERS: Readonly<Record<string, ExtendedFilter>> = Object.freeze(collect());

/** Names implemented in the modular library. */
export const EXTENDED_FILTER_NAMES: readonly string[] = Object.freeze(Object.keys(EXTENDED_FILTERS).sort());

export { FILTER_REGISTRY, REGISTERED_FILTER_NAMES, LIQUID_FILTER_NAMES, VENDIAC_FILTER_NAMES, type FilterRegistryEntry } from "./registry.js";
void FILTER_REGISTRY;
