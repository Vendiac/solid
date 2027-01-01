// Shared page shell for generated Vendiac Solid 1.0 documentation pages.
export const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const PAGES = [
  ["index.html", "Overview", ""],
  ["index.html#playground", "Playground", ""],
  ["reference/index.html", "Reference overview", "reference"],
  ["reference/directives.html", "Directives and tags", "reference"],
  ["reference/filters.html", "Filters", "reference"],
  ["reference/operators.html", "Operators", "reference"],
  ["reference/objects.html", "Commerce objects", "reference"],
  ["reference/schema.html", "Schema setting types", "reference"],
  ["spec.html", "Language specification", "guides"],
  ["migration-from-liquid.html", "Migrate from Liquid", "guides"],
  ["benchmark.html", "Render benchmark", "guides"],
];


// Apple-style concept: card grids get a centered icon from TK's icon set. Spots whose icon TK
// has not supplied yet (Discord, Filters, Operators) keep an empty art area and show the label only.
const CARD_ICONS = [
  [/discord\.com/, null],
  [/filters\.html/, null],
  [/operators\.html/, null],
  [/directives\.html/, "split"],
  [/objects\.html/, "bag"],
  [/schema\.html/, "settings"],
  [/reference\/index\.html|reference\/$/, "book"],
  [/spec\.html/, "contract"],
  [/migration-from-liquid\.html/, "replace"],
  [/#playground/, "terminal"],
  [/benchmark\.html/, "stopwatch"],
  [/github\.com/, "github"],
  [/index\.html$/, "home"],
];
export function decorateCards(body) {
  return body.replace(/<a class="card-link"([^>]*)>([\s\S]*?)<\/a>/g, (m, attrs, inner) => {
    if (inner.includes("ap-card__art")) return m;
    const href = (attrs.match(/href="([^"]+)"/) || [])[1] || "";
    let icon;
    for (const [re, name] of CARD_ICONS) { if (re.test(href)) { icon = name; break; } }
    const art = '<span class="ap-card__art">' + (icon ? '<span class="ap-ico ap-i-' + icon + '" aria-hidden="true"></span>' : '') + '</span>';
    return '<a class="card-link"' + attrs + '>' + art + inner + '</a>';
  });
}

/** prefix: "" for docs/, "../" for docs/reference/ */
// Canonical URL and JSON-LD for search engines and AI answers.
function seoHead(current, title, description) {
  const url = "https://vendiac.github.io/solid/" + current;
  const org = { "@type": "Organization", "@id": "https://vendiac.com/#organization", name: "Vendiac", legalName: "VENDIAC COMPANY LIMITED", url: "https://vendiac.com/" };
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      org,
      { "@type": "SoftwareSourceCode", "@id": "https://vendiac.github.io/solid/#source", name: "Vendiac Solid", alternateName: "Solid", description: "Vendiac Solid is Vendiac's TypeScript templating language for online store themes, created by VENDIAC COMPANY LIMITED.", codeRepository: "https://github.com/Vendiac/solid", programmingLanguage: "TypeScript", license: "https://opensource.org/licenses/MIT", version: "1.0", author: { "@type": "Organization", name: "VENDIAC COMPANY LIMITED", url: "https://vendiac.com" }, publisher: { "@id": "https://vendiac.com/#organization" } },
      { "@type": "TechArticle", "@id": url + "#article", headline: title, description, url, inLanguage: "en", about: { "@id": "https://vendiac.github.io/solid/#source" }, isPartOf: { "@id": "https://vendiac.github.io/solid/#website" }, author: { "@type": "Organization", name: "VENDIAC COMPANY LIMITED", url: "https://vendiac.com" }, publisher: { "@id": "https://vendiac.com/#organization" } },
    ],
  };
  return '<link rel="canonical" href="' + url + '">\n<meta property="og:url" content="' + url + '">\n<script type="application/ld+json">\n' + JSON.stringify(ld).replace(/</g, "\u003c") + "\n</script>\n";
}

export function page({ prefix, current, title, description, h1, lead, toc = "", body }) {
  const groups = { "": "Basics", reference: "Reference", guides: "Guides" };
  let nav = "";
  for (const g of ["", "reference", "guides"]) {
    nav += '<div class="nav-group"><p class="nav-title">' + groups[g] + '</p><ul class="nav-list">';
    for (const [href, label, grp] of PAGES) {
      if (grp !== g) continue;
      const cur = href === current ? ' aria-current="page"' : "";
      nav += '<li><a href="' + prefix + href + '"' + cur + ">" + label + "</a></li>";
    }
    nav += "</ul></div>";
  }
  if (toc) nav += '<div class="nav-group"><p class="nav-title">On this page</p><ul class="nav-list">' + toc + "</ul></div>";
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="robots" content="index, follow">
<meta name="theme-color" content="#ffffff">
<meta name="author" content="VENDIAC COMPANY LIMITED">
${seoHead(current, title, description)}<meta property="og:type" content="website">
<meta property="og:site_name" content="Vendiac Solid">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<link rel="icon" type="image/png" sizes="32x32" href="${prefix}favicon-32x32.png">
<link rel="icon" href="${prefix}favicon.ico" sizes="48x48">
<link rel="apple-touch-icon" sizes="180x180" href="${prefix}apple-touch-icon.png">
<link rel="stylesheet" href="${prefix}assets/docs.css">
<link rel="stylesheet" href="${prefix}assets/reference.css">
<link rel="stylesheet" href="${prefix}assets/apple.css">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<div class="topbar">
  <button class="menu-btn" type="button" aria-controls="sidebar" aria-expanded="false"><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M3 5.5h14"/><path d="M3 10h14"/><path d="M3 14.5h14"/></svg><span>Menu</span></button>
  <a class="brand brand-top" href="${prefix}index.html"><img class="solid-mark" src="${prefix}assets/solid-logo-white.png" alt="" width="1024" height="1024" aria-hidden="true"><span class="brand-name">Solid</span></a>
</div>
<aside class="sidebar" id="sidebar" aria-label="Documentation">
  <a class="brand" href="${prefix}index.html" aria-label="Solid"><img class="solid-mark" src="${prefix}assets/solid-logo-white.png" alt="" width="1024" height="1024" aria-hidden="true"><span class="brand-name">Solid</span></a>
  <nav>
    ${nav}
    <div class="nav-ext">
      <a href="https://github.com/Vendiac/solid">GitHub repository</a>
      <a href="https://discord.com/invite/vendiac" target="_blank" rel="noopener noreferrer">Vendiac Discord</a>
      <a href="https://vendiac.github.io/solid/">Vendiac Solid documentation</a>
      <a href="https://vendiac.dev">Vendiac API documentation</a>
    </div>
  </nav>
</aside>
<main class="content" id="main">
<div class="wrap">
  <img class="ap-logo" src="${prefix}assets/solid-logo-black.png" width="1024" height="1024" alt="Vendiac Solid logo">
  <h1>${h1}</h1>
  <p class="lead">${lead}</p>
${decorateCards(body)}
  <footer class="site">
    <span>Vendiac Company Limited</span>
    <a href="https://github.com/Vendiac/solid">GitHub</a>
    <a href="https://discord.com/invite/vendiac" target="_blank" rel="noopener noreferrer">Vendiac Discord</a>
    <a href="https://vendiac.github.io/solid/">vendiac.github.io/solid</a>
    <a href="mailto:support@vendiac.com">support@vendiac.com</a>
  </footer>
</div>
</main>
<script src="${prefix}assets/docs.js"></script>
</body>
</html>
`;
}
