// Try Vendiac Solid: Code | Data | Output playground for .solid templates,
// compiled and rendered in the browser by the @vendiac/solid browser build.
(function () {
  var S = window.VendiacSolid;
  var codeEl = document.getElementById('pg-code');
  var dataEl = document.getElementById('pg-data');
  var frame = document.getElementById('pg-output');
  var status = document.getElementById('pg-status');
  var tabs = [document.getElementById('tab-code'), document.getElementById('tab-data')];
  var panes = { code: document.getElementById('pane-code'), data: document.getElementById('pane-data') };
  var fileLabel = document.getElementById('pg-file');
  if (!S || !codeEl || typeof S.compileSolid !== 'function') return;

  var FILE = 'sections/product-rail.solid';
  var DEFAULT_DATA = JSON.stringify({
    store: { id: 'vnd_demo', name: 'Atelier Demo', currency: 'USD', url: '/' },
    collection: {
      title: 'Featured products',
      products: [
        { id: 'vprd_1', handle: 'linen-shirt', title: 'Linen Shirt', vendor: 'Atelier', price: 4900, compare_at_price: 6900, image: '', url: '/products/linen-shirt', in_stock: true },
        { id: 'vprd_2', handle: 'clay-mug', title: 'Clay Mug', vendor: 'Atelier', price: 1800, compare_at_price: null, image: '', url: '/products/clay-mug', in_stock: true },
        { id: 'vprd_3', handle: 'wool-throw', title: 'Wool Throw', vendor: 'Atelier', price: 8900, compare_at_price: null, image: '', url: '/products/wool-throw', in_stock: false },
        { id: 'vprd_4', handle: 'oak-tray', title: 'Oak Tray', vendor: 'Atelier', price: 3600, compare_at_price: 4500, image: '', url: '/products/oak-tray', in_stock: true }
      ]
    },
    section: { id: 'rail', settings: { limit: 4, show_vendor: true } }
  }, null, 2);

  var defaultCode = '';

  function setStatus(text, isError) {
    status.textContent = text;
    status.className = 'pg-status' + (isError ? ' error' : '');
  }

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function page(body) {
    return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
      '<base target="_blank">' +
      '<style>body{margin:0;padding:16px;font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:#111;background:#fff}' +
      '.pg-diag{font:13px/1.5 ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;white-space:pre-wrap;color:#b42318;background:#fef3f2;border:1px solid #fecdca;border-radius:8px;padding:12px;margin:0}' +
      '.product-rail__link{color:inherit;text-decoration:none}.product-rail__title{font-size:14px;margin:8px 0 4px}.product-rail__vendor{margin:0 0 4px;font-size:12px;color:#6b7280}' +
      '.product-rail__prices{margin:0;display:flex;gap:8px;align-items:baseline}.product-rail__compare{color:#6b7280}.product-rail__badge{display:inline-block;margin-top:6px;font-size:12px;padding:2px 8px;border-radius:999px;background:#f3f4f6}' +
      '.product-rail__heading{margin:0 0 16px;font-size:22px}</style></head><body>' + body + '</body></html>';
  }

  function showError(lines) {
    frame.srcdoc = page('<pre class="pg-diag">' + esc(lines.join('\n')) + '</pre>');
    setStatus(lines.length === 1 ? 'Error' : lines.length + ' errors', true);
  }

  function render() {
    var code = codeEl.value;
    var data;
    try { data = JSON.parse(dataEl.value); }
    catch (e) { showError(['Data is not valid JSON: ' + e.message]); return; }
    if (!data || typeof data !== 'object' || Array.isArray(data)) { showError(['Data must be a JSON object, for example { "store": { ... }, "collection": { ... } }.']); return; }
    var result;
    try { result = S.compileSolid(code, { file: FILE, components: {} }); }
    catch (e) { showError(['Could not compile: ' + e.message]); return; }
    var errors = (result.diagnostics || []).filter(function (d) { return d.severity === 'error'; });
    if (!result.ok || errors.length) {
      showError(errors.map(function (d) {
        return '[error] ' + d.code + ' L' + d.line + ':' + d.column + ' ' + d.message;
      }));
      return;
    }
    var ctx = {};
    for (var k in data) ctx[k] = data[k];
    var section = {};
    var given = data.section && typeof data.section === 'object' ? data.section : {};
    for (var s in given) section[s] = given[s];
    if (!section.id) section.id = 'rail';
    if (!section.file) section.file = FILE;
    try {
      var resolved = S.resolveSolidSettings(result.schema, section.settings || {});
      section.settings = resolved && resolved.values ? resolved.values : (section.settings || {});
    } catch (e) { section.settings = section.settings || {}; }
    ctx.section = section;
    var html;
    try { html = S.renderSolid(result.compiled, ctx); }
    catch (e) { showError(['Render error: ' + e.message]); return; }
    frame.srcdoc = page('<div id="vendiac-section-' + String(section.id).replace(/[^A-Za-z0-9_-]/g, '') + '" class="vendiac-section">' + html + '</div>');
    var warnings = (result.diagnostics || []).length - errors.length;
    setStatus('Compiled and rendered' + (warnings > 0 ? ' with ' + warnings + ' warning' + (warnings === 1 ? '' : 's') : ''), false);
  }

  var timer = null;
  function schedule() { clearTimeout(timer); timer = setTimeout(render, 180); }
  codeEl.addEventListener('input', schedule);
  dataEl.addEventListener('input', schedule);

  function select(which) {
    tabs.forEach(function (t) { t.setAttribute('aria-selected', String(t.id === 'tab-' + which)); });
    panes.code.classList.toggle('active', which === 'code');
    panes.data.classList.toggle('active', which === 'data');
    fileLabel.textContent = which === 'code' ? FILE : 'template-data.json';
  }
  tabs.forEach(function (t) {
    t.addEventListener('click', function () { select(t.id === 'tab-code' ? 'code' : 'data'); });
    t.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { var next = t.id === 'tab-code' ? 'data' : 'code'; select(next); document.getElementById('tab-' + next).focus(); }
    });
  });

  [codeEl, dataEl].forEach(function (ta) {
    ta.addEventListener('keydown', function (e) {
      if (e.key === 'Tab') {
        e.preventDefault();
        var s = ta.selectionStart, end = ta.selectionEnd;
        ta.value = ta.value.slice(0, s) + '  ' + ta.value.slice(end);
        ta.selectionStart = ta.selectionEnd = s + 2;
        schedule();
      }
    });
  });

  fetch('assets/playground.solid').then(function (r) {
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.text();
  }).then(function (text) {
    defaultCode = text.replace(/\s+$/, '') + '\n';
    codeEl.value = defaultCode;
    dataEl.value = DEFAULT_DATA;
    render();
  }).catch(function () { setStatus('The example template could not be loaded.', true); });

  document.getElementById('pg-reset').addEventListener('click', function () {
    codeEl.value = defaultCode;
    dataEl.value = DEFAULT_DATA;
    select('code');
    render();
  });
})();
