// Docs UI: mobile menu, copy buttons, sidebar scrollspy.
(function () {
  var btn = document.querySelector('.menu-btn');
  var side = document.getElementById('sidebar');
  if (btn && side) {
    btn.addEventListener('click', function () {
      var open = side.classList.toggle('open');
      btn.setAttribute('aria-expanded', String(open));
    });
    side.addEventListener('click', function (e) {
      if (e.target.closest('a') && window.matchMedia('(max-width: 960px)').matches) {
        side.classList.remove('open');
        btn.setAttribute('aria-expanded', 'false');
      }
    });
  }

  document.querySelectorAll('[data-copy]').forEach(function (b) {
    b.addEventListener('click', function () {
      var pre = b.closest('.codeblock').querySelector('pre');
      var text = pre ? pre.textContent : '';
      var done = function () { b.textContent = 'Copied'; setTimeout(function () { b.textContent = 'Copy'; }, 1400); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, done); else done();
    });
  });

  var links = Array.prototype.slice.call(document.querySelectorAll('.nav-list a'));
  var targets = links.map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); });
  function spy() {
    var y = window.scrollY + 120, active = 0;
    targets.forEach(function (t, i) { if (t && t.getBoundingClientRect().top + window.scrollY <= y) active = i; });
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) active = links.length - 1;
    links.forEach(function (a, i) { if (i === active) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
  }
  window.addEventListener('scroll', spy, { passive: true });
  window.addEventListener('resize', spy);
  spy();
})();

// Vendiac language button: opens the same language sheet as vendiac.com (slide up on mobile, centred on desktop).
(function () {
  var dialog = document.getElementById('vendiac-language-dialog');
  var triggers = Array.prototype.slice.call(document.querySelectorAll('[data-site-language-toggle]'));
  if (!dialog || !triggers.length || typeof dialog.showModal !== 'function') return;
  var panel = dialog.querySelector('.site-language__panel');
  var input = dialog.querySelector('.site-language__search input');
  var cancel = dialog.querySelector('.site-language__cancel');
  var options = Array.prototype.slice.call(dialog.querySelectorAll('.site-language__option'));
  var empty = dialog.querySelector('.site-language__empty');
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  var opener = null, closeTimer = null;
  function filter() {
    var q = (input.value || '').trim().toLowerCase(), shown = 0;
    options.forEach(function (o) { var hit = !q || (o.getAttribute('data-search') || '').indexOf(q) !== -1; o.hidden = !hit; if (hit) shown++; });
    empty.hidden = shown !== 0;
  }
  function open(trigger) {
    if (dialog.open) return;
    opener = trigger;
    input.value = ''; filter();
    dialog.showModal();
    document.body.classList.add('language-open');
    triggers.forEach(function (b) { b.setAttribute('aria-expanded', String(b === trigger)); });
    dialog.classList.remove('is-entered'); void dialog.offsetWidth;
    if (reduced && reduced.matches) dialog.classList.add('is-entered');
    else window.requestAnimationFrame(function () { if (dialog.open) dialog.classList.add('is-entered'); });
    var current = dialog.querySelector('.site-language__option[aria-pressed="true"]');
    if (current) current.focus({ preventScroll: true });
  }
  function finish() {
    closeTimer = null;
    if (dialog.open) dialog.close();
    document.body.classList.remove('language-open');
    triggers.forEach(function (b) { b.setAttribute('aria-expanded', 'false'); });
    if (opener && opener.getClientRects().length) opener.focus({ preventScroll: true });
    opener = null;
  }
  function close() {
    if (!dialog.open || closeTimer !== null) return;
    dialog.classList.remove('is-entered');
    if (reduced && reduced.matches) finish(); else closeTimer = window.setTimeout(finish, 260);
  }
  triggers.forEach(function (b) { b.addEventListener('click', function () { open(b); }); });
  cancel.addEventListener('click', close);
  input.addEventListener('input', filter);
  dialog.addEventListener('click', function (e) { if (e.target === dialog) close(); });
  dialog.addEventListener('cancel', function (e) { e.preventDefault(); close(); });
  dialog.addEventListener('close', function () { document.body.classList.remove('language-open'); triggers.forEach(function (b) { b.setAttribute('aria-expanded', 'false'); }); });
  panel.addEventListener('click', function (e) { e.stopPropagation(); });
})();

// Apple-style concept: the sidebar is a drawer on every width. Close it from the backdrop or Escape.
(function () {
  var btn = document.querySelector('.menu-btn');
  var side = document.getElementById('sidebar');
  if (!btn || !side) return;
  function sync() { document.body.classList.toggle('ap-nav-open', side.classList.contains('open')); }
  btn.addEventListener('click', sync);
  side.addEventListener('click', function (e) { if (e.target.closest('a')) { side.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); sync(); } });
  document.addEventListener('click', function (e) {
    if (!side.classList.contains('open')) return;
    if (side.contains(e.target) || btn.contains(e.target)) return;
    side.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); sync();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && side.classList.contains('open')) { side.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); sync(); btn.focus(); }
  });
})();
