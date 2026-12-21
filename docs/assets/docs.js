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

// Circular language picker: toggles the EN / TH / ZH / FR menu.
(function () {
  var pickers = Array.prototype.slice.call(document.querySelectorAll('.lang-picker'));
  if (!pickers.length) return;
  function close(p) { p.classList.remove('open'); p.querySelector('.lang-btn').setAttribute('aria-expanded', 'false'); }
  pickers.forEach(function (p) {
    var btn = p.querySelector('.lang-btn');
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var open = !p.classList.contains('open');
      pickers.forEach(close);
      if (open) { p.classList.add('open'); btn.setAttribute('aria-expanded', 'true'); }
    });
    p.addEventListener('keydown', function (e) { if (e.key === 'Escape') { close(p); btn.focus(); } });
  });
  document.addEventListener('click', function (e) { pickers.forEach(function (p) { if (!p.contains(e.target)) close(p); }); });
})();
