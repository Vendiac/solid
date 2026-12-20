import fs from "node:fs";
import { templateForRoute, type SolidThemeRenderOptions, type ThemeAppBlock } from "@vendiac/solid";
import { mockDataFile } from "./theme-fs.js";

export interface MockStore {
  store?: Record<string, unknown>;
  products?: Record<string, unknown>[];
  collections?: unknown[];
  cart?: Record<string, unknown>;
  customer?: Record<string, unknown> | null;
  app_blocks?: ThemeAppBlock[];
  settings?: Record<string, Record<string, unknown>>;
}

export function loadMock(file?: string): MockStore {
  const f = file ?? mockDataFile();
  return JSON.parse(fs.readFileSync(f, "utf8")) as MockStore;
}

const str = (v: unknown): string => (typeof v === "string" ? v : v == null ? "" : String(v));

/** Builds the Solid render context for a route from mock store JSON. */
export function contextForRoute(mock: MockStore, route: string, withAppBlocks = true): SolidThemeRenderOptions {
  const [pathname, query = ""] = route.split("?", 2);
  const params = new URLSearchParams(query);
  const products = mock.products ?? [];
  const template = templateForRoute(pathname);
  let parts = pathname.split("/").filter(Boolean);
  if (parts[0] === "sites" && parts.length >= 2) parts = parts.slice(2);
  const key = parts.length >= 2 ? decodeURIComponent(parts[1]) : "";
  const product = template === "product" ? products.find((p) => str(p.handle) === key || str(p.id) === key) ?? null : products[0] ?? null;
  const q = (params.get("q") ?? "").trim();
  const results = q ? products.filter((p) => (str(p.title) + " " + str(p.description)).toLowerCase().includes(q.toLowerCase())) : products;
  const collection = { title: "All products", handle: key && template === "collection" ? key : "all", products };
  return {
    route: pathname,
    store: mock.store ?? {},
    product: (product ?? undefined) as Record<string, unknown> | undefined,
    products: template === "search" ? results : products,
    collection,
    collections: mock.collections ?? [],
    cart: mock.cart ?? { items: [], item_count: 0, total_price: 0 },
    customer: mock.customer ?? undefined,
    page: {
      path: pathname,
      template,
      title: template === "product" && product ? str(product.title) : str(mock.store?.name),
      search_performed: template === "search" && params.has("q"),
      search_terms: q,
    },
    request: { path: pathname, query: q },
    settings: mock.settings ?? {},
    themeAppBlocks: withAppBlocks ? normalizeBlocks(mock.app_blocks ?? []) : [],
  };
}

/** Accepts app_id/handle (platform JSON) as well as appId/blockHandle. */
function normalizeBlocks(list: ThemeAppBlock[]): ThemeAppBlock[] {
  return list.map((b) => {
    const raw = b as unknown as Record<string, unknown>;
    return {
      ...b,
      appId: typeof raw.appId === "string" ? raw.appId : String(raw.app_id ?? ""),
      blockHandle: typeof raw.blockHandle === "string" ? raw.blockHandle : String(raw.handle ?? raw.block_handle ?? ""),
    };
  });
}
