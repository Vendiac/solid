/** window.VendiacStore: the frozen storefront SDK that Solid sections read. Mirrors theme-code-runtime. */

export interface VendiacStoreInfo {
  id: string;
  slug: string;
  name: string;
  currency: string;
  url: string;
  [key: string]: unknown;
}

export interface VendiacProduct {
  id: string;
  handle: string;
  title: string;
  description: string;
  price_minor: number;
  price_formatted: string;
  currency: string;
  image: string;
  images: string[];
  url: string;
  in_stock: boolean;
  [key: string]: unknown;
}

export interface VendiacStoreData {
  store?: Partial<VendiacStoreInfo> & Record<string, unknown>;
  products?: Array<Partial<VendiacProduct> & Record<string, unknown>>;
  sections?: Array<{ file_path?: string; html?: string }>;
}

export interface VendiacStoreApi {
  readonly store: Readonly<VendiacStoreInfo>;
  readonly products: VendiacProduct[];
  formatMoney(minor: number, currency?: string): string;
  addToCart(productId: string, qty?: number): boolean;
}

/** Minimal storage interface (localStorage in the browser). */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface StoreRuntimeOptions {
  lang?: string;
  storage?: KeyValueStorage;
  onCartUpdated?: (detail: { productId: string; qty: number }) => void;
}

/** Formats a price given in minor units, exactly like window.VendiacStore.formatMoney. */
export function formatMoney(minor: number, currency = "USD", lang = "en"): string {
  const cur = String(currency || "USD").toUpperCase();
  const amount = (Number(minor) || 0) / 100;
  try {
    return new Intl.NumberFormat(lang || "en", {
      style: "currency",
      currency: cur,
      minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return cur + " " + amount.toFixed(2);
  }
}

function memoryStorage(): KeyValueStorage {
  const m = new Map<string, string>();
  return { getItem: (k) => (m.has(k) ? m.get(k)! : null), setItem: (k, v) => void m.set(k, String(v)) };
}

/** Builds the frozen window.VendiacStore object from store data. */
export function createStoreApi(data: VendiacStoreData, options: StoreRuntimeOptions = {}): VendiacStoreApi {
  const d = data ?? {};
  const store = (d.store ?? {}) as Record<string, unknown>;
  const slug = String(store.slug ?? "");
  const storeId = String(store.id ?? "");
  const defaultCurrency = String(store.currency || "USD").toUpperCase();
  const lang = options.lang ?? "en";
  const storage = options.storage ?? memoryStorage();

  const money = (minor: number, currency?: string) => formatMoney(minor, currency || defaultCurrency, lang);

  const products = (Array.isArray(d.products) ? d.products : []).map((p) => ({
    ...p,
    price_formatted: money(p.price_minor as number, (p.currency as string) || defaultCurrency),
  })) as VendiacProduct[];

  const addToCart = (productId: string, qty = 1): boolean => {
    const pid = String(productId || "").trim();
    const n = Math.max(1, Math.min(99, parseInt(String(qty), 10) || 1));
    if (!pid) return false;
    if (slug) {
      try {
        const list = JSON.parse(storage.getItem("vendiac-store-cart:" + slug) || "[]");
        const arr: Array<{ id: unknown; qty?: unknown; opt?: unknown }> = Array.isArray(list) ? list : [];
        const existing = arr.find((x) => x && String(x.id) === pid && !x.opt);
        if (existing) existing.qty = (Number(existing.qty) || 0) + n;
        else arr.push({ id: pid, qty: n });
        storage.setItem("vendiac-store-cart:" + slug, JSON.stringify(arr));
      } catch {
        /* storage unavailable */
      }
    }
    if (storeId) {
      try {
        const obj = JSON.parse(storage.getItem("premium:cart:v1:store:" + storeId) || "{}");
        const map: Record<string, unknown> = obj && typeof obj === "object" && !Array.isArray(obj) ? obj : {};
        map[pid] = (Number(map[pid]) || 0) + n;
        storage.setItem("premium:cart:v1:store:" + storeId, JSON.stringify(map));
      } catch {
        /* storage unavailable */
      }
    }
    options.onCartUpdated?.({ productId: pid, qty: n });
    return true;
  };

  return Object.freeze({
    store: Object.freeze({ ...store }) as Readonly<VendiacStoreInfo>,
    products,
    formatMoney: money,
    addToCart,
  });
}

export const SECTIONS_HOST_ID = "vx-custom-sections";
export const SECTIONS_MOUNTED_EVENT = "vendiac:sections-mounted";
export const CART_UPDATED_EVENT = "vendiac:cart-updated";
