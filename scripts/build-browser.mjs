// Builds docs/assets/solid.browser.js: the compiled TypeScript runtime as one browser script
// exposing window.VendiacSolid (used by the docs playground). No bundler dependency needed.
// Each compiled ES module is wrapped in its own function scope and linked through a tiny CommonJS-style
// registry, so modules in subfolders (src/filters/*) and duplicate local names across files are safe.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, posix } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");

function walk(dir, prefix = "") {
  const out = [];
  for (const name of readdirSync(dir).sort()) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p, prefix + name + "/"));
    else if (name.endsWith(".js")) out.push(prefix + name);
  }
  return out;
}

function resolve(from, spec) {
  if (!spec.startsWith(".")) throw new Error("browser build: unsupported import " + spec + " in " + from);
  return posix.normalize(posix.join(posix.dirname(from), spec));
}

function names(list) {
  return list.split(",").map((s) => s.trim()).filter(Boolean).map((s) => {
    const m = /^([A-Za-z_$][\w$]*)(?:\s+as\s+([A-Za-z_$][\w$]*))?$/.exec(s);
    if (!m) throw new Error("browser build: unsupported specifier " + s);
    return { imported: m[1], local: m[2] ?? m[1] };
  });
}

const files = walk(dist);
const modules = files.map((file) => {
  let src = readFileSync(join(dist, file), "utf8");
  const exported = new Set();
  src = src.replace(/^import\s*\{([^}]*)\}\s*from\s*"([^"]+)";\s*$/gm, (_m, list, spec) => {
    const id = resolve(file, spec);
    return names(list).map((n) => "const " + n.local + " = __require(" + JSON.stringify(id) + ")." + n.imported + ";").join("\n");
  });
  src = src.replace(/^export\s*\{([^}]*)\}\s*from\s*"([^"]+)";\s*$/gm, (_m, list, spec) => {
    const id = resolve(file, spec);
    return names(list).map((n) => { return "__exports." + n.local + " = __require(" + JSON.stringify(id) + ")." + n.imported + ";"; }).join("\n");
  });
  src = src.replace(/^export\s*\{([^}]*)\};\s*$/gm, (_m, list) => names(list).map((n) => "__exports." + n.local + " = " + n.imported + ";").join("\n"));
  src = src.replace(/^export\s+(async\s+)?(function\*?|class|const|let|var)\s+([A-Za-z_$][\w$]*)/gm, (_m, a, kind, name) => {
    exported.add(name);
    return (a ?? "") + kind + " " + name;
  });
  if (/^\s*(import|export)\b/m.test(src.replace(/^\s*\/\/.*$/gm, ""))) {
    const bad = src.split("\n").filter((l) => /^\s*(import|export)\b/.test(l) && !/^\s*\/\//.test(l));
    if (bad.length) throw new Error("browser build: unhandled module syntax in " + file + ": " + bad[0]);
  }
  const tail = [...exported].map((n) => "__exports." + n + " = " + n + ";").join("\n");
  return "__modules[" + JSON.stringify(file) + "] = function (__require, __exports) {\n" + src + "\n" + tail + "\n};";
});

const NL = String.fromCharCode(10);
const version = JSON.parse(readFileSync(join(root, "package.json"), "utf8")).version;
const out = "/* Vendiac Solid " + version + " - browser build. MIT License. */" + NL + "(function (global) {" + NL + '"use strict";' + NL
  + "var __modules = {};" + NL + "var __cache = {};" + NL
  + "function __require(id) {" + NL
  + "  if (__cache[id]) return __cache[id];" + NL
  + "  var exports = {};" + NL
  + "  __cache[id] = exports;" + NL
  + "  __modules[id](__require, exports);" + NL
  + "  return exports;" + NL
  + "}" + NL
  + modules.join(NL) + NL
  + 'global.VendiacSolid = Object.assign({}, __require("index.js"));' + NL
  + "})(typeof globalThis !== \"undefined\" ? globalThis : window);" + NL;
mkdirSync(join(root, "docs", "assets"), { recursive: true });
writeFileSync(join(root, "docs", "assets", "solid.browser.js"), out);
console.log("browser build:", files.length, "modules");
