// Checks relative links and fragment targets in docs/**/*.html and relative links in README.md and docs/**/*.md (code samples ignored).
import fs from "node:fs";
import path from "node:path";
const files = [];
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.(html|md)$/.test(e.name)) files.push(p); } })("docs");
files.push("README.md");
const skip = new Set(["docs/migration/product-rail.output.html"]);
let bad = 0, checked = 0;
const ids = (f) => { const s = fs.readFileSync(f, "utf8"); return new Set([...s.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])); };
for (const f of files) {
  if (skip.has(f)) continue;
  const s = fs.readFileSync(f, "utf8").replace(/<pre[\s\S]*?<\/pre>/g, "").replace(/<code>[\s\S]*?<\/code>/g, "").replace(/```[\s\S]*?```/g, "");
  const links = f.endsWith(".html") ? [...s.matchAll(/(?:href|src)="([^"]+)"/g)].map((m) => m[1]) : [...s.matchAll(/\]\(([^)\s]+)\)/g)].map((m) => m[1]);
  for (const l of links) {
    if (/^(https?:|mailto:|data:)/.test(l)) continue;
    checked++;
    const [p, frag] = l.split("#");
    let target = p ? path.resolve(path.dirname(f), decodeURIComponent(p)) : path.resolve(f);
    if (fs.existsSync(target) && fs.statSync(target).isDirectory()) target = path.join(target, "index.html");
    if (!fs.existsSync(target)) { console.log("BROKEN", f, "->", l); bad++; continue; }
    if (frag && target.endsWith(".html") && !ids(target).has(decodeURIComponent(frag))) { console.log("MISSING ANCHOR", f, "->", l); bad++; }
  }
}
console.log("files:", files.length, "relative links checked:", checked, "broken:", bad);
process.exit(bad ? 1 : 0);
