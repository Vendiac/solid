import { checkStoreFiles, deliveryOrder, kindOf, type SolidFile } from "./paths.js";
import { splitSection } from "./section.js";
import type { VendiacStoreData } from "./store.js";

export interface SolidBundle {
  css: string;
  js: string;
  sections: Array<{ file_path: string; html: string }>;
  errors: string[];
}

/** Combines a store's Solid files the way Vendiac delivers them: one CSS bundle, one JS bundle
 *  (styles/scripts files plus scripts taken out of sections), and prepared section HTML. */
export function buildBundle(files: SolidFile[]): SolidBundle {
  const check = checkStoreFiles(files);
  const ordered = deliveryOrder(files.filter((f) => checkStoreFiles([f]).ok));
  const css: string[] = [];
  const js: string[] = [];
  const sections: Array<{ file_path: string; html: string }> = [];
  const sectionScripts: string[] = [];
  for (const f of ordered) {
    const kind = kindOf(f.path);
    if (kind === "style") css.push(f.content);
    else if (kind === "section") {
      const p = splitSection(f.content);
      sections.push({ file_path: f.path, html: p.html });
      if (p.scripts) sectionScripts.push(p.scripts);
    }
  }
  for (const f of ordered) if (kindOf(f.path) === "script") js.push(f.content);
  js.push(...sectionScripts);
  return { css: css.join("\n"), js: js.join("\n"), sections, errors: check.errors };
}

export interface RenderOptions {
  lang?: string;
  title?: string;
}

const jsonForScript = (v: unknown) => JSON.stringify(v).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");

/** Renders a standalone HTML document that shows Solid files with the real window.VendiacStore data shape.
 *  Used by the docs playground (Output) and by local previews. Scripts run from an inline bundle here because
 *  the preview document is sandboxed; on live stores they are served from the store's own origin. */
export function renderPreviewDocument(files: SolidFile[], data: VendiacStoreData, options: RenderOptions = {}): string {
  const bundle = buildBundle(files);
  const lang = options.lang ?? "en";
  const payload = { store: data?.store ?? {}, products: data?.products ?? [], sections: bundle.sections };
  return `<!doctype html>
<html lang="${lang.replace(/[^a-zA-Z-]/g, "")}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${String(options.title ?? "Vendiac Solid preview").replace(/[<>&]/g, "")}</title>
<style>body{margin:0;font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:#111;background:#fff}</style>
<style>${bundle.css.replace(/<\/style/gi, "<\\/style")}</style>
</head>
<body>
<main></main>
<script type="application/json" id="vx-theme-code-data">${jsonForScript(payload)}</script>
<script>${RUNTIME_SOURCE}</script>
<script>${bundle.js.replace(/<\/script/gi, "<\\/script")}</script>
</body>
</html>`;
}

/** Browser runtime, kept identical in behaviour to the storefront theme-code runtime. */
export const RUNTIME_SOURCE = `(function(){
  var dataEl = document.getElementById('vx-theme-code-data');
  if (!dataEl) return;
  var data;
  try { data = JSON.parse(dataEl.textContent || '{}'); } catch (e) { return; }
  var store = data.store || {};
  var slug = String(store.slug || '');
  var storeId = String(store.id || '');
  var defaultCurrency = String(store.currency || 'USD').toUpperCase();
  function formatMoney(minor, currency) {
    var cur = String(currency || defaultCurrency || 'USD').toUpperCase();
    var amount = (Number(minor) || 0) / 100;
    try {
      return new Intl.NumberFormat(document.documentElement.lang || 'en', { style: 'currency', currency: cur, minimumFractionDigits: amount % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 }).format(amount);
    } catch (e) { return cur + ' ' + amount.toFixed(2); }
  }
  var products = (Array.isArray(data.products) ? data.products : []).map(function(p){
    var o = {}; for (var k in p) o[k] = p[k];
    o.price_formatted = formatMoney(p.price_minor, p.currency || defaultCurrency);
    return o;
  });
  function mem(kind){ try { return window[kind]; } catch (e) { return null; } }
  function addToCart(productId, qty) {
    if (qty === undefined) qty = 1;
    var pid = String(productId || '').trim();
    var n = Math.max(1, Math.min(99, parseInt(qty, 10) || 1));
    if (!pid) return false;
    var ls = mem('localStorage');
    if (slug && ls) { try { var list = JSON.parse(ls.getItem('vendiac-store-cart:' + slug) || '[]'); var arr = Array.isArray(list) ? list : []; var ex = null; for (var i = 0; i < arr.length; i++) if (arr[i] && String(arr[i].id) === pid && !arr[i].opt) ex = arr[i]; if (ex) ex.qty = (Number(ex.qty) || 0) + n; else arr.push({ id: pid, qty: n }); ls.setItem('vendiac-store-cart:' + slug, JSON.stringify(arr)); } catch (e) {} }
    if (storeId && ls) { try { var obj = JSON.parse(ls.getItem('premium:cart:v1:store:' + storeId) || '{}'); var map = obj && typeof obj === 'object' && !Array.isArray(obj) ? obj : {}; map[pid] = (Number(map[pid]) || 0) + n; ls.setItem('premium:cart:v1:store:' + storeId, JSON.stringify(map)); } catch (e) {} }
    window.dispatchEvent(new CustomEvent('vendiac:cart-updated', { detail: { productId: pid, qty: n } }));
    return true;
  }
  var api = Object.freeze({ store: Object.freeze(Object.assign({}, store)), products: products, formatMoney: formatMoney, addToCart: addToCart });
  window.VendiacStore = api;
  var sections = Array.isArray(data.sections) ? data.sections : [];
  function mount(){
    if (!sections.length) { window.dispatchEvent(new CustomEvent('vendiac:sections-mounted', { detail: api })); return; }
    if (document.getElementById('vx-custom-sections')) return;
    var host = document.createElement('div');
    host.id = 'vx-custom-sections';
    host.className = 'vx-custom-sections';
    for (var j = 0; j < sections.length; j++) { var w = document.createElement('div'); w.className = 'vx-custom-section'; w.setAttribute('data-section-file', String(sections[j].file_path || '')); w.innerHTML = String(sections[j].html || ''); host.appendChild(w); }
    var main = document.querySelector('main'); var footer = document.querySelector('footer');
    if (main) main.appendChild(host); else if (footer && footer.parentNode) footer.parentNode.insertBefore(host, footer); else document.body.appendChild(host);
    window.dispatchEvent(new CustomEvent('vendiac:sections-mounted', { detail: api }));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true }); else mount();
})();`;
