import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { checkTheme, renderTheme, renderThemeSection, renderThemeSections, THEME_TEMPLATES, validThemePath } from "@vendiac/solid";
import { contextForRoute, loadMock, type MockStore } from "./mock.js";
import { copyDir, isEmptyDir, readTheme, starterThemeDir } from "./theme-fs.js";

export interface Io {
  out(s: string): void;
  err(s: string): void;
}

export const VERSION = "1.0.0";

export function themeInit(target: string, io: Io, force = false): number {
  const dir = path.resolve(target);
  if (!force && !isEmptyDir(dir)) {
    io.err("Folder is not empty: " + target + " (use --force to add the starter files anyway)");
    return 1;
  }
  const n = copyDir(starterThemeDir(), dir);
  io.out("Created Atelier, the Vendiac Solid starter theme, in " + target + " (" + n + " files).");
  io.out("Next: vendiac theme dev --dir " + target);
  return 0;
}

export function themeCheck(dir: string, io: Io): number {
  const files = readTheme(dir);
  const res = checkTheme(files);
  let problems = 0;
  for (const e of res.errors) {
    io.err("error  " + e);
    problems++;
  }
  for (const f of res.files) {
    for (const d of f.diagnostics) {
      const line = f.path + ":" + d.line + ":" + d.column + " " + d.code + " " + d.message;
      if (d.severity === "warning") io.out("warn   " + line);
      else {
        io.err("error  " + line);
        problems++;
      }
    }
  }
  // Render every template with mock data so runtime problems surface too.
  if (problems === 0) {
    const mock = loadMock();
    for (const t of THEME_TEMPLATES) {
      const route = t === "home" ? "/" : t === "product" ? "/products/linen-shirt" : "/" + t + (t === "collection" ? "/all" : "");
      const r = renderTheme(files, contextForRoute(mock, route));
      for (const e of r.errors) {
        io.err("error  " + e);
        problems++;
      }
      if (!r.html.trim()) {
        io.err("error  templates/" + t + ".solid rendered nothing");
        if ("templates/" + t + ".solid" in files) problems++;
      }
    }
  }
  if (problems) {
    io.err(problems + " problem" + (problems === 1 ? "" : "s") + " found.");
    return 1;
  }
  io.out("Theme OK: " + res.files.length + " .solid files checked, all templates render.");
  return 0;
}

const MIME: Record<string, string> = {
  ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp",
  ".avif": "image/avif", ".gif": "image/gif", ".ico": "image/x-icon",
  ".woff": "font/woff", ".woff2": "font/woff2", ".ttf": "font/ttf", ".otf": "font/otf",
};
/** Binary static asset extensions: always read from disk as bytes, never decoded as UTF-8 text. */
const BINARY_ASSET_RE = /\.(png|jpe?g|webp|gif|avif|ico|woff2?|ttf|otf)$/i;

/** Context passed to @vendiac/solid renderers: mock route context + the dev asset base URL. */
function themeContext(mock: MockStore, route: string, appBlocks: boolean): ReturnType<typeof contextForRoute> & { routes: Record<string, unknown> } {
  const c = contextForRoute(mock, route, appBlocks) as ReturnType<typeof contextForRoute> & { routes?: Record<string, unknown> };
  return { ...c, routes: { assets_url: "/assets", asset_base_url: "/assets", ...(c.routes ?? {}) } };
}

const escapeHtml = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const RELOAD = '<script>(function(){var last=null;setInterval(function(){fetch("/__vendiac/version",{cache:"no-store"}).then(function(r){return r.text()}).then(function(v){if(last===null){last=v}else if(v!==last){location.reload()}}).catch(function(){})},700)})();</script>';

export interface DevOptions {
  dir: string;
  port: number;
  host?: string;
  mockFile?: string;
  liveReload?: boolean;
}

/** Local live-preview server: renders the theme's .solid templates with mock store JSON on every request. */
export function createDevServer(opts: DevOptions, io: Io): http.Server {
  const root = path.resolve(opts.dir);
  return http.createServer((req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      const pathname = decodeURIComponent(url.pathname);
      if (pathname === "/__vendiac/version") {
        res.writeHead(200, { "content-type": "text/plain", "cache-control": "no-store" });
        res.end(String(latestMtime(root)));
        return;
      }
      const files = readTheme(root);
      const asset = pathname.replace(/^\//, "");
      if (/^(styles|scripts|assets)\//.test(asset) && /(^|\/)\.\.(\/|$)/.test(asset)) {
        res.writeHead(400, { "content-type": "text/plain; charset=utf-8" });
        res.end("Bad asset path");
        return;
      }
      if (/^(styles|scripts|assets)\/[a-zA-Z0-9._/-]+$/.test(asset) && !asset.includes("..")) {
        const disk = path.join(root, asset);
        const isBinary = BINARY_ASSET_RE.test(asset);
        const body = isBinary && fs.existsSync(disk) && fs.statSync(disk).isFile() ? fs.readFileSync(disk) : files[asset] !== undefined ? files[asset] : fs.existsSync(disk) && fs.statSync(disk).isFile() ? fs.readFileSync(disk) : undefined;
        if (body !== undefined) {
          res.writeHead(200, { "content-type": MIME[path.extname(asset)] ?? "application/octet-stream", "cache-control": "no-store" });
          res.end(body);
          return;
        }
      }
      if (pathname === "/theme-code/styles.css") {
        const css = Object.entries(files).filter(([p]) => p.startsWith("styles/") && p.endsWith(".css")).sort().map(([p, s]) => "/* " + p + " */\n" + s).join("\n");
        res.writeHead(200, { "content-type": MIME[".css"], "cache-control": "no-store" });
        res.end(css);
        return;
      }
      if (pathname === "/theme-code/scripts.js") {
        const js = Object.entries(files).filter(([p]) => p.startsWith("scripts/") && p.endsWith(".js")).sort().map(([p, s]) => "// " + p + "\n" + s).join("\n");
        res.writeHead(200, { "content-type": MIME[".js"], "cache-control": "no-store" });
        res.end(js);
        return;
      }
      const mock: MockStore = loadMock(opts.mockFile);
      const route = pathname + (url.search ?? "");
      const appBlocks = url.searchParams.get("app_blocks") !== "0";
      // Section Rendering API: ?section_id=<name> -> one section as text/html.
      const sectionId = url.searchParams.get("section_id");
      if (sectionId !== null) {
        const one = renderThemeSection(files, sectionId, themeContext(mock, route, appBlocks));
        if (one.errors.length) io.err(one.errors.join("\n"));
        if (one.html === null) {
          res.writeHead(404, { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" });
          res.end("Section not found: " + sectionId + "\n");
          return;
        }
        res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
        res.end(one.html);
        return;
      }
      // Section Rendering API: ?sections=a,b -> JSON map of section id -> HTML (null when missing).
      const sectionsParam = url.searchParams.get("sections");
      if (sectionsParam !== null) {
        const many = renderThemeSections(files, sectionsParam.split(","), themeContext(mock, route, appBlocks));
        if (many.errors.length) io.err(many.errors.join("\n"));
        res.writeHead(200, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
        res.end(JSON.stringify(many.sections));
        return;
      }
      const rendered = renderTheme(files, themeContext(mock, route, appBlocks));
      if (rendered.errors.length) io.err(rendered.errors.join("\n"));
      let html = rendered.html;
      if (!html.trim()) {
        res.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
        res.end("Theme did not render.\n" + rendered.errors.join("\n"));
        return;
      }
      if (rendered.errors.length) {
        html += '<pre style="margin:16px;padding:12px;border:1px solid #d0d0d0;background:#f6f6f6;white-space:pre-wrap">' + escapeHtml(rendered.errors.join("\n")) + "</pre>";
      }
      if (opts.liveReload !== false) {
        const i = html.toLowerCase().lastIndexOf("</body>");
        html = i >= 0 ? html.slice(0, i) + RELOAD + html.slice(i) : html + RELOAD;
      }
      const missingProduct = rendered.template === "product" && /\/(products|p)\//.test(pathname) && !(contextForRoute(mock, route).product);
      res.writeHead(missingProduct ? 404 : 200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
      res.end(html);
    } catch (e) {
      res.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
      res.end("Preview error: " + (e as Error).message);
    }
  });
}

function latestMtime(root: string): number {
  let max = 0;
  const walk = (d: string): void => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (e.name.startsWith(".") || e.name === "node_modules" || e.name === "dist") continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else max = Math.max(max, fs.statSync(p).mtimeMs);
    }
  };
  try {
    walk(root);
  } catch {
    /* ignore */
  }
  return Math.round(max);
}

export interface BuildOptions {
  dir: string;
  out: string;
  mockFile?: string;
}

/** Builds static HTML for every template plus styles/scripts into the output folder. */
export function themeBuild(opts: BuildOptions, io: Io): number {
  const files = readTheme(opts.dir);
  const check = checkTheme(files);
  if (!check.ok) {
    for (const e of check.errors) io.err("error  " + e);
    for (const f of check.files) for (const d of f.diagnostics) if (d.severity !== "warning") io.err("error  " + f.path + ":" + d.line + ":" + d.column + " " + d.message);
    io.err("Build stopped: fix the problems above.");
    return 1;
  }
  const mock = loadMock(opts.mockFile);
  const outDir = path.resolve(opts.out);
  fs.mkdirSync(outDir, { recursive: true });
  const firstHandle = String(mock.products?.[0]?.handle || "linen-shirt");
  const routes: Record<string, string> = { home: "/", product: "/products/" + firstHandle, collection: "/collections/all", cart: "/cart", search: "/search?q=" };
  const written: string[] = [];
  let failed = false;
  for (const t of THEME_TEMPLATES) {
    if (!("templates/" + t + ".solid" in files)) continue;
    const r = renderTheme(files, contextForRoute(mock, routes[t]));
    if (r.errors.length || !r.html.trim()) {
      failed = true;
      io.err("error  templates/" + t + ".solid: " + (r.errors.join("; ") || "rendered nothing"));
      continue;
    }
    const name = t + ".html";
    fs.writeFileSync(path.join(outDir, name), r.html);
    written.push(name);
  }
  for (const [p, s] of Object.entries(files)) {
    if ((p.startsWith("styles/") && p.endsWith(".css")) || (p.startsWith("scripts/") && p.endsWith(".js"))) {
      fs.mkdirSync(path.dirname(path.join(outDir, p)), { recursive: true });
      fs.writeFileSync(path.join(outDir, p), s);
      written.push(p);
    }
  }
  const css = Object.entries(files).filter(([p]) => p.startsWith("styles/") && p.endsWith(".css")).sort().map(([p, s]) => "/* " + p + " */\n" + s).join("\n");
  fs.mkdirSync(path.join(outDir, "theme-code"), { recursive: true });
  fs.writeFileSync(path.join(outDir, "theme-code", "styles.css"), css);
  written.push("theme-code/styles.css");
  const js = Object.entries(files).filter(([p]) => p.startsWith("scripts/") && p.endsWith(".js")).sort().map(([p, s]) => "// " + p + "\n" + s).join("\n");
  if (js) {
    fs.writeFileSync(path.join(outDir, "theme-code", "scripts.js"), js);
    written.push("theme-code/scripts.js");
  }
  if (failed) return 1;
  io.out("Built " + written.length + " files into " + opts.out + ": " + written.join(", "));
  return 0;
}


// ============================================================================
// Vendiac CLI: theme pull & theme push
// ============================================================================

const BINARY_EXTS = new Set([".jpg", ".jpeg", ".png", ".webp", ".avif", ".gif", ".ico", ".woff", ".woff2", ".ttf", ".otf"]);
const SKIP_DIRS = new Set(["node_modules", ".git", "dist", "mock"]);

/** Strict theme path validator: only allows safe Vendiac Solid theme files (never secrets, dotfiles, or traversal). */
export function isValidThemePath(relPath: unknown): relPath is string {
  if (typeof relPath !== "string" || relPath.length === 0 || relPath.length > 120) return false;
  if (relPath.includes("\0") || relPath.includes("..") || relPath.includes("\\") || relPath.includes("//") || relPath.startsWith("/")) {
    return false;
  }
  if (relPath.split("/").some((seg) => seg.startsWith("."))) return false;
  return relPath === "theme.json" || validThemePath(relPath);
}

function globToRegExp(pattern: string): RegExp {
  const clean = pattern.trim().replace(/^\.\//, "");
  let rx = "^";
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (ch === "*") {
      if (clean[i + 1] === "*") {
        if (clean[i + 2] === "/") {
          rx += "(?:.*/)?";
          i += 2;
        } else {
          rx += ".*";
          i += 1;
        }
      } else {
        rx += "[^/]*";
      }
    } else if (ch === "?") {
      rx += "[^/]";
    } else if (/[.+^$()|[\]\\{}]/.test(ch)) {
      rx += "\\" + ch;
    } else {
      rx += ch;
    }
  }
  return new RegExp(rx + "$");
}

function compileGlobs(patterns?: readonly string[]): RegExp[] {
  if (!patterns || patterns.length === 0) return [];
  return patterns
    .flatMap((p) => p.split(","))
    .map((p) => p.trim())
    .filter(Boolean)
    .map(globToRegExp);
}

function matchesFilters(relPath: string, onlyRes: readonly RegExp[], ignoreRes: readonly RegExp[]): boolean {
  if (onlyRes.length > 0 && !onlyRes.some((re) => re.test(relPath))) return false;
  if (ignoreRes.length > 0 && ignoreRes.some((re) => re.test(relPath))) return false;
  return true;
}

export interface ThemeFilePayload {
  path: string;
  content: string;
  encoding: "utf8" | "base64";
}

function isBinaryPath(relPath: string): boolean {
  return BINARY_EXTS.has(path.extname(relPath).toLowerCase());
}

function readLocalThemePayloads(
  dir: string,
  onlyRes: readonly RegExp[],
  ignoreRes: readonly RegExp[]
): { files: Map<string, ThemeFilePayload>; skippedUnsafe: string[] } {
  const root = path.resolve(dir);
  const files = new Map<string, ThemeFilePayload>();
  const skippedUnsafe: string[] = [];
  if (!fs.existsSync(root)) return { files, skippedUnsafe };
  if (!fs.statSync(root).isDirectory()) throw new Error("Theme folder is not a directory: " + dir);

  const walk = (d: string): void => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (SKIP_DIRS.has(e.name)) continue;
      const full = path.join(d, e.name);
      const rel = path.relative(root, full).split(path.sep).join("/");
      if (e.isDirectory()) {
        if (e.name.startsWith(".")) continue;
        walk(full);
      } else if (e.isFile()) {
        if (!isValidThemePath(rel)) {
          skippedUnsafe.push(rel);
          continue;
        }
        if (!matchesFilters(rel, onlyRes, ignoreRes)) continue;
        if (isBinaryPath(rel)) {
          files.set(rel, { path: rel, content: fs.readFileSync(full).toString("base64"), encoding: "base64" });
        } else {
          files.set(rel, { path: rel, content: fs.readFileSync(full, "utf8"), encoding: "utf8" });
        }
      }
    }
  };
  walk(root);
  return { files, skippedUnsafe };
}

function parseRemoteFiles(
  data: unknown,
  onlyRes: readonly RegExp[],
  ignoreRes: readonly RegExp[]
): { files: Map<string, ThemeFilePayload>; skippedUnsafe: string[] } {
  const files = new Map<string, ThemeFilePayload>();
  const skippedUnsafe: string[] = [];
  const raw = data && typeof data === "object" ? (data as Record<string, unknown>).files : undefined;

  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (!item || typeof item !== "object") continue;
      const rec = item as Record<string, unknown>;
      const p = typeof rec.path === "string" ? rec.path : "";
      if (!isValidThemePath(p)) {
        if (p) skippedUnsafe.push(p);
        continue;
      }
      if (!matchesFilters(p, onlyRes, ignoreRes)) continue;
      const encoding = rec.encoding === "base64" ? "base64" : "utf8";
      const content = typeof rec.content === "string" ? rec.content : "";
      files.set(p, { path: p, content, encoding });
    }
  } else if (raw && typeof raw === "object") {
    for (const [p, content] of Object.entries(raw as Record<string, unknown>)) {
      if (!isValidThemePath(p)) {
        skippedUnsafe.push(p);
        continue;
      }
      if (!matchesFilters(p, onlyRes, ignoreRes)) continue;
      if (typeof content === "string") {
        files.set(p, { path: p, content, encoding: isBinaryPath(p) ? "base64" : "utf8" });
      }
    }
  }
  return { files, skippedUnsafe };
}

interface ThemeDiff {
  added: string[];
  updated: string[];
  deleted: string[];
  unchanged: number;
}

function computeThemeDiff(
  source: Map<string, ThemeFilePayload>,
  target: Map<string, ThemeFilePayload>
): ThemeDiff {
  const added: string[] = [];
  const updated: string[] = [];
  const deleted: string[] = [];
  let unchanged = 0;

  for (const [p, srcFile] of source.entries()) {
    const tgtFile = target.get(p);
    if (!tgtFile) added.push(p);
    else if (tgtFile.content !== srcFile.content || tgtFile.encoding !== srcFile.encoding) updated.push(p);
    else unchanged++;
  }
  for (const p of target.keys()) {
    if (!source.has(p)) deleted.push(p);
  }
  added.sort();
  updated.sort();
  deleted.sort();
  return { added, updated, deleted, unchanged };
}

function printDiff(diff: ThemeDiff, io: Io): void {
  for (const p of diff.added) io.out("+ " + p);
  for (const p of diff.updated) io.out("~ " + p);
  for (const p of diff.deleted) io.out("- " + p);
}

export interface ThemeSyncOptions {
  dir: string;
  token?: string;
  store?: string;
  host?: string;
  dryRun?: boolean;
  only?: string[];
  ignore?: string[];
}

function resolveSyncConfig(opts: ThemeSyncOptions, io: Io): { token: string; store: string; host: string; url: string } | null {
  const token = (opts.token ?? process.env.VENDIAC_API_TOKEN ?? "").trim();
  const store = (opts.store ?? process.env.VENDIAC_STORE ?? "").trim();
  const host = (opts.host ?? process.env.VENDIAC_HOST ?? "https://vendiac.com").trim().replace(/\/+$/, "");
  if (!token) {
    io.err("Missing API token. Pass --token <token> or set VENDIAC_API_TOKEN.");
    return null;
  }
  if (!store) {
    io.err("Missing store identifier. Pass --store <store> or set VENDIAC_STORE.");
    return null;
  }
  const url = host + "/api/v1/stores/" + encodeURIComponent(store) + "/theme/files";
  return { token, store, host, url };
}

function authHeaders(token: string, store: string, jsonBody = false): Record<string, string> {
  const h: Record<string, string> = {
    Authorization: "Bearer " + token,
    "X-Vendiac-Store": store,
    Accept: "application/json",
    "User-Agent": "vendiac-cli/" + VERSION,
  };
  if (jsonBody) h["Content-Type"] = "application/json";
  return h;
}

/** Pulls remote theme files from a Vendiac store into a local folder. */
export async function themePull(opts: ThemeSyncOptions, io: Io): Promise<number> {
  const cfg = resolveSyncConfig(opts, io);
  if (!cfg) return 1;

  const onlyRes = compileGlobs(opts.only);
  const ignoreRes = compileGlobs(opts.ignore);

  const res = await fetch(cfg.url, { method: "GET", headers: authHeaders(cfg.token, cfg.store) });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    io.err("Pull failed (" + res.status + " " + res.statusText + ")" + (body ? ": " + body.slice(0, 300) : ""));
    return 1;
  }
  const json: unknown = await res.json();
  const remote = parseRemoteFiles(json, onlyRes, ignoreRes);
  if (remote.skippedUnsafe.length > 0) {
    io.out("Skipped " + remote.skippedUnsafe.length + " unsafe remote path(s): " + remote.skippedUnsafe.join(", "));
  }

  const local = readLocalThemePayloads(opts.dir, onlyRes, ignoreRes);
  const diff = computeThemeDiff(remote.files, local.files);
  printDiff(diff, io);

  if (opts.dryRun) {
    io.out(
      "Dry run (pull): " +
      diff.added.length + " added, " +
      diff.updated.length + " updated, " +
      diff.deleted.length + " deleted (" + diff.unchanged + " unchanged). No files written."
    );
    return 0;
  }

  const root = path.resolve(opts.dir);
  fs.mkdirSync(root, { recursive: true });
  for (const p of [...diff.added, ...diff.updated]) {
    const file = remote.files.get(p)!;
    const target = path.resolve(root, p);
    if (!target.startsWith(root + path.sep)) continue;
    fs.mkdirSync(path.dirname(target), { recursive: true });
    if (file.encoding === "base64") fs.writeFileSync(target, Buffer.from(file.content, "base64"));
    else fs.writeFileSync(target, file.content, "utf8");
  }
  for (const p of diff.deleted) {
    const target = path.resolve(root, p);
    if (!target.startsWith(root + path.sep)) continue;
    if (fs.existsSync(target)) fs.unlinkSync(target);
  }

  io.out(
    "Pulled theme from " + cfg.store + " (" + cfg.host + "): " +
    diff.added.length + " added, " +
    diff.updated.length + " updated, " +
    diff.deleted.length + " deleted (" + diff.unchanged + " unchanged)."
  );
  return 0;
}

/** Pushes local valid theme files to a Vendiac store (strictly filtered by isValidThemePath). */
export async function themePush(opts: ThemeSyncOptions, io: Io): Promise<number> {
  const cfg = resolveSyncConfig(opts, io);
  if (!cfg) return 1;

  const root = path.resolve(opts.dir);
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) {
    io.err("Theme folder not found: " + opts.dir);
    return 1;
  }

  const onlyRes = compileGlobs(opts.only);
  const ignoreRes = compileGlobs(opts.ignore);
  const local = readLocalThemePayloads(opts.dir, onlyRes, ignoreRes);
  if (local.skippedUnsafe.length > 0) {
    io.out("Ignored " + local.skippedUnsafe.length + " non-theme / unsafe file(s): " + local.skippedUnsafe.join(", "));
  }

  const getRes = await fetch(cfg.url, { method: "GET", headers: authHeaders(cfg.token, cfg.store) });
  if (!getRes.ok) {
    const body = await getRes.text().catch(() => "");
    io.err("Push preflight failed (" + getRes.status + " " + getRes.statusText + ")" + (body ? ": " + body.slice(0, 300) : ""));
    return 1;
  }
  const remoteJson: unknown = await getRes.json();
  const remote = parseRemoteFiles(remoteJson, onlyRes, ignoreRes);

  const diff = computeThemeDiff(local.files, remote.files);
  printDiff(diff, io);

  if (opts.dryRun) {
    io.out(
      "Dry run (push): " +
      diff.added.length + " added, " +
      diff.updated.length + " updated, " +
      diff.deleted.length + " deleted (" + diff.unchanged + " unchanged). No changes pushed."
    );
    return 0;
  }

  if (diff.added.length === 0 && diff.updated.length === 0 && diff.deleted.length === 0) {
    io.out("Theme is already up to date with " + cfg.store + " (" + diff.unchanged + " unchanged).");
    return 0;
  }

  const filesToUpload = [...diff.added, ...diff.updated].map((p) => local.files.get(p)!);
  const putRes = await fetch(cfg.url, {
    method: "PUT",
    headers: authHeaders(cfg.token, cfg.store, true),
    body: JSON.stringify({ store: cfg.store, files: filesToUpload, delete: diff.deleted }),
  });
  if (!putRes.ok) {
    const body = await putRes.text().catch(() => "");
    io.err("Push failed (" + putRes.status + " " + putRes.statusText + ")" + (body ? ": " + body.slice(0, 300) : ""));
    return 1;
  }

  io.out(
    "Pushed theme to " + cfg.store + " (" + cfg.host + "): " +
    diff.added.length + " added, " +
    diff.updated.length + " updated, " +
    diff.deleted.length + " deleted (" + diff.unchanged + " unchanged)."
  );
  return 0;
}
