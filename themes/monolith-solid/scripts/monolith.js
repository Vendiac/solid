/* MONOLITH — Vendiac Solid 1.0 Storefront Interactivity (Zero dependencies, strict CSP) */
(function () {
  "use strict";

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  function formatMoney(cents) {
    var n = Number(cents) || 0;
    return "$" + (n / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }

  /* 1. Mobile Navigation */
  var mobileNav = $("[data-mobile-nav]");
  $$('[data-action="toggle-mobile-nav"]').forEach(function (btn) {
    btn.addEventListener("click", function () {
      if (!mobileNav) return;
      var open = mobileNav.hidden;
      mobileNav.hidden = !open;
      btn.setAttribute("aria-expanded", String(open));
    });
  });

  /* 2. Slide-Over Cart Drawer */
  var drawer = $("[data-cart-drawer]");
  var backdrop = $("[data-cart-backdrop]");

  function openCart() {
    if (!drawer || !backdrop) return;
    drawer.hidden = false;
    backdrop.hidden = false;
    drawer.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeCart() {
    if (!drawer || !backdrop) return;
    drawer.hidden = true;
    backdrop.hidden = true;
    drawer.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  $$('[data-action="open-cart"]').forEach(function (btn) { btn.addEventListener("click", openCart); });
  $$('[data-action="close-cart"]').forEach(function (btn) { btn.addEventListener("click", closeCart); });
  if (backdrop) backdrop.addEventListener("click", closeCart);

  function recalcCart() {
    if (!drawer) return;
    var items = $$(".m-drawer-item", drawer);
    var count = 0;
    var subtotal = 0;
    items.forEach(function (li) {
      var unit = Number(li.getAttribute("data-unit-price")) || 0;
      var qtyEl = $("[data-line-qty]", li);
      var qty = Number(qtyEl ? qtyEl.textContent : 1) || 0;
      count += qty;
      subtotal += unit * qty;
      var priceEl = $("[data-line-price]", li);
      if (priceEl) priceEl.textContent = formatMoney(unit * qty);
    });
    $$("[data-cart-count]").forEach(function (el) { el.textContent = String(count); });
    var subEl = $("[data-cart-subtotal]", drawer);
    if (subEl) subEl.textContent = formatMoney(subtotal) + " USD";

    $$(".m-shipping-bar").forEach(function (bar) {
      var threshold = Number(bar.getAttribute("data-threshold")) || 25000;
      var pct = Math.min(100, Math.round((subtotal / threshold) * 100));
      var fill = $("[data-shipping-fill]", bar);
      var txt = $("[data-shipping-text]", bar);
      if (fill) fill.style.width = pct + "%";
      if (txt) {
        txt.textContent = subtotal >= threshold
          ? "Complimentary carbon-neutral express courier unlocked."
          : "Add " + formatMoney(threshold - subtotal) + " more for complimentary carbon-neutral courier.";
      }
    });
  }

  if (drawer) {
    drawer.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-action]");
      if (!btn) return;
      var action = btn.getAttribute("data-action");
      if (action !== "qty-inc" && action !== "qty-dec") return;
      var li = btn.closest(".m-drawer-item");
      var qtyEl = li && $("[data-line-qty]", li);
      if (!qtyEl) return;
      var cur = Number(qtyEl.textContent) || 1;
      var next = action === "qty-inc" ? cur + 1 : cur - 1;
      if (next <= 0) li.remove();
      else qtyEl.textContent = String(next);
      recalcCart();
    });
  }

  function addItemToDrawer(item) {
    if (!drawer) return;
    var list = $(".m-drawer__list", drawer);
    var body = $("[data-cart-items]", drawer);
    if (!list && body) {
      body.innerHTML = '<ul class="m-drawer__list"></ul>';
      list = $(".m-drawer__list", drawer);
    }
    if (!list) return;
    var li = document.createElement("li");
    li.className = "m-drawer-item";
    li.setAttribute("data-unit-price", String(item.price || 0));
    li.innerHTML =
      '<a class="m-drawer-item__thumb" href="' + (item.url || "#") + '">' +
        (item.image ? '<img src="' + item.image + '" alt="">' : "") +
      "</a>" +
      '<div class="m-drawer-item__info">' +
        '<a class="m-drawer-item__title" href="' + (item.url || "#") + '"></a>' +
        '<p class="m-drawer-item__variant">Edition 04</p>' +
        '<div class="m-drawer-item__controls">' +
          '<div class="m-qty">' +
            '<button type="button" class="m-qty__btn" data-action="qty-dec" aria-label="Decrease quantity">−</button>' +
            '<span class="m-qty__val" data-line-qty>' + (item.qty || 1) + "</span>" +
            '<button type="button" class="m-qty__btn" data-action="qty-inc" aria-label="Increase quantity">+</button>' +
          "</div>" +
          '<span class="m-drawer-item__price" data-line-price>' + formatMoney((item.price || 0) * (item.qty || 1)) + "</span>" +
        "</div>" +
      "</div>";
    $(".m-drawer-item__title", li).textContent = item.title || "Object";
    list.appendChild(li);
    recalcCart();
    openCart();
  }

  $$('[data-action="quick-add"]').forEach(function (btn) {
    btn.addEventListener("click", function () {
      addItemToDrawer({
        id: btn.getAttribute("data-product-id"),
        title: btn.getAttribute("data-product-title"),
        price: Number(btn.getAttribute("data-product-price")) || 0,
        url: btn.getAttribute("data-product-url"),
        image: btn.getAttribute("data-product-image"),
        qty: 1,
      });
    });
  });

  var pdpForm = $("[data-add-to-cart-form]");
  if (pdpForm) {
    pdpForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var qtyInput = $("#ProductQty", pdpForm);
      addItemToDrawer({
        id: pdpForm.getAttribute("data-product-id"),
        title: pdpForm.getAttribute("data-product-title"),
        price: Number(pdpForm.getAttribute("data-product-price")) || 0,
        url: pdpForm.getAttribute("data-product-url"),
        image: pdpForm.getAttribute("data-product-image"),
        qty: Number(qtyInput ? qtyInput.value : 1) || 1,
      });
    });
  }

  /* 3. Instant Search Overlay */
  var searchOverlay = $("[data-search-overlay]");
  var searchInput = $("[data-live-search-input]");
  var searchResults = $("[data-live-search-results]");
  var catalog = [];
  if (searchOverlay) {
    try { catalog = JSON.parse(searchOverlay.getAttribute("data-catalog") || "[]"); } catch (_) { catalog = []; }
  }

  function openSearch() {
    if (!searchOverlay) return;
    searchOverlay.hidden = false;
    searchOverlay.setAttribute("aria-hidden", "false");
    if (searchInput) searchInput.focus();
  }

  function closeSearch() {
    if (!searchOverlay) return;
    searchOverlay.hidden = true;
    searchOverlay.setAttribute("aria-hidden", "true");
  }

  $$('[data-action="open-search"]').forEach(function (btn) { btn.addEventListener("click", openSearch); });
  $$('[data-action="close-search"]').forEach(function (btn) { btn.addEventListener("click", closeSearch); });

  if (searchInput && searchResults) {
    searchInput.addEventListener("input", function () {
      var q = searchInput.value.trim().toLowerCase();
      if (!q) { searchResults.innerHTML = ""; return; }
      var hits = catalog.filter(function (p) {
        return ((p.title || "") + " " + (p.material || "") + " " + (p.description || "")).toLowerCase().indexOf(q) !== -1;
      }).slice(0, 4);
      searchResults.innerHTML = hits.map(function (p) {
        return '<a class="m-live-hit" href="' + (p.url || "#") + '">' +
          (p.image ? '<img src="' + p.image + '" alt="">' : "") +
          '<div><p class="m-live-hit__title">' + String(p.title || "").replace(/</g, "&lt;") + "</p>" +
          '<p class="m-live-hit__price">' + formatMoney(p.price) + "</p></div></a>";
      }).join("");
    });
  }

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { closeCart(); closeSearch(); }
    if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || "")) {
      e.preventDefault();
      openSearch();
    }
  });

  /* 4. Product Page Gallery & Variant Pills */
  var mainImg = $("[data-gallery-main]");
  var thumbs = $$("[data-thumb-src]");
  if (thumbs.length) thumbs[0].classList.add("m-thumb--active");
  thumbs.forEach(function (btn) {
    btn.addEventListener("click", function () {
      thumbs.forEach(function (b) { b.classList.remove("m-thumb--active"); });
      btn.classList.add("m-thumb--active");
      if (mainImg) mainImg.src = btn.getAttribute("data-thumb-src") || mainImg.src;
    });
  });

  var variantBtns = $$("[data-variant-btn]");
  var variantLabel = $("[data-selected-variant]");
  var priceDisplay = $("[data-product-price-display]");
  if (variantBtns.length) variantBtns[0].classList.add("m-pill--active");
  variantBtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      variantBtns.forEach(function (b) { b.classList.remove("m-pill--active"); });
      btn.classList.add("m-pill--active");
      if (variantLabel) variantLabel.textContent = btn.getAttribute("data-variant-name") || "";
      var p = Number(btn.getAttribute("data-variant-price"));
      if (priceDisplay && p) priceDisplay.textContent = formatMoney(p) + " USD";
    });
  });

  var sizeBtns = $$("[data-size-btn]");
  if (sizeBtns.length) sizeBtns[0].classList.add("m-pill--active");
  sizeBtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      sizeBtns.forEach(function (b) { b.classList.remove("m-pill--active"); });
      btn.classList.add("m-pill--active");
    });
  });

  /* 5. Collection Filter & Sort */
  var colGrid = $("[data-collection-grid]");
  var colSort = $("[data-collection-sort]");
  var colCount = $("[data-collection-count]");
  var filterBtns = $$("[data-filter-cat]");

  function applyCollectionState() {
    if (!colGrid) return;
    var activeBtn = $(".m-chip--active[data-filter-cat]");
    var cat = activeBtn ? activeBtn.getAttribute("data-filter-cat") : "all";
    var cells = $$(".m-grid__cell", colGrid);
    var visible = 0;
    cells.forEach(function (cell) {
      var card = $(".m-card", cell);
      var c = card ? card.getAttribute("data-category") : "all";
      var show = cat === "all" || c === cat;
      cell.style.display = show ? "" : "none";
      if (show) visible++;
    });
    if (colCount) colCount.textContent = visible + " objects";

    if (colSort) {
      var mode = colSort.value;
      var sorted = cells.slice().sort(function (a, b) {
        var ca = $(".m-card", a);
        var cb = $(".m-card", b);
        var pa = Number(ca && ca.getAttribute("data-price")) || 0;
        var pb = Number(cb && cb.getAttribute("data-price")) || 0;
        var ta = (ca && ca.getAttribute("data-title")) || "";
        var tb = (cb && cb.getAttribute("data-title")) || "";
        if (mode === "price-asc") return pa - pb;
        if (mode === "price-desc") return pb - pa;
        if (mode === "title-asc") return ta.localeCompare(tb);
        return 0;
      });
      sorted.forEach(function (cell) { colGrid.appendChild(cell); });
    }
  }

  filterBtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      filterBtns.forEach(function (b) { b.classList.remove("m-chip--active"); });
      btn.classList.add("m-chip--active");
      applyCollectionState();
    });
  });
  if (colSort) colSort.addEventListener("change", applyCollectionState);

  /* 6. Newsletter Feedback */
  var nlForm = $("[data-newsletter-form]");
  var nlStatus = $("[data-newsletter-status]");
  if (nlForm && nlStatus) {
    nlForm.addEventListener("submit", function (e) {
      e.preventDefault();
      nlStatus.textContent = "Subscribed — Edition 04 studio notes will arrive shortly.";
      nlForm.reset();
    });
  }

  recalcCart();
})();
