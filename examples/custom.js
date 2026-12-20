// Custom storefront JavaScript.
// window.VendiacStore provides real store products and addToCart(productId, qty).
window.addEventListener('vendiac:sections-mounted', (e) => {
  const store = e.detail || window.VendiacStore;
  if (!store) return;
  // Example: console.debug('VendiacStore ready:', store.store?.name, store.products?.length);
});
