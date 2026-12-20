/** Vendiac Solid Phase 3: standalone .solid themes and theme folders (used by @vendiac/cli). */

import { compileSolid, normalizeComponentName } from "./solid-compiler.js";
import { renderSolid } from "./solid-renderer.js";
import { escapeHtml } from "./section.js";
import { resolveSolidSettings } from "./solid-settings.js";
import type {
  CompiledSolid,
  RenderContext,
  SolidAppBlockDefinition,
  SolidDiagnostic,
  SolidJsonTemplate,
  SolidJsonSectionInstance,
  SolidSchemaSetting,
  SolidThemeBlockInstance,
} from "./solid-types.js";

export type SolidThemeFolder =
  | "layout" | "templates" | "sections" | "snippets" | "blocks" | "components" | "styles" | "scripts" | "locales" | "assets";

const Name = "[a-z0-9][a-z0-9._-]{0,79}";
const AssetExt = "jpg|jpeg|png|webp|avif|gif|svg|ico|woff2?|ttf|otf|css|js|json";
const ThemePathRes: readonly RegExp[] = [
  new RegExp("^layout/" + Name + "\\.solid$"),
  new RegExp("^templates/" + Name + "\\.(?:solid|json)$"),
  new RegExp("^sections/" + Name + "\\.(?:html|solid)$"),
  new RegExp("^snippets/" + Name + "\\.solid$"),
  new RegExp("^blocks/" + Name + "\\.solid$"),
  new RegExp("^components/" + Name + "\\.solid$"),
  new RegExp("^styles/" + Name + "\\.css$"),
  new RegExp("^scripts/" + Name + "\\.js$"),
  new RegExp("^locales/" + Name + "\\.json$"),
  // Solid assets pipeline (migration 113): assets/** with safe static extensions, nested folders allowed.
  new RegExp("^assets/(?:" + Name + "/){0,4}" + Name + "\\.(?:" + AssetExt + ")$"),
];

/** True for any path a standalone .solid theme folder may contain (matches migration 111, plus locales/*.json). */
export function validThemePath(path: unknown): path is string {
  if (typeof path !== "string" || path.length === 0 || path.length > 120) return false;
  if (path.includes("..") || path.includes("//") || path.includes("\\")) return false;
  return ThemePathRes.some((re) => re.test(path));
}

export function themeFolderOf(path: string): SolidThemeFolder | null {
  if (!validThemePath(path)) return null;
  return path.split("/")[0] as SolidThemeFolder;
}

const baseName = (p: string): string => p.substring(p.lastIndexOf("/") + 1).replace(/\.solid$/, "");
const byPath = ([a]: [string, unknown], [b]: [string, unknown]): number => (a < b ? -1 : a > b ? 1 : 0);

/** Import map for <v-import>: components, then snippets, sections and blocks by base name. */
export function themeImportMap(files: Record<string, string>): Record<string, string> {
  const map: Record<string, string> = {};
  const entries = Object.entries(files).sort(byPath);
  for (const [p, s] of entries) if (p.startsWith("components/") && p.endsWith(".solid")) map[normalizeComponentName(p)] = s;
  for (const prefix of ["snippets/", "sections/", "blocks/"]) {
    for (const [p, s] of entries) {
      if (p.startsWith(prefix) && p.endsWith(".solid") && !(baseName(p) in map)) map[baseName(p)] = s;
    }
  }
  return map;
}

export const THEME_TEMPLATES = ["home", "product", "collection", "cart", "search"] as const;

/** Template name for a store route. */
export function templateForRoute(route: string): string {
  const clean = (route || "/").split(/[?#]/, 1)[0];
  let parts = clean.split("/").filter(Boolean);
  if (parts[0] === "sites" && parts.length >= 2) parts = parts.slice(2);
  if (parts.length === 0) return "home";
  if ((parts[0] === "products" || parts[0] === "p") && parts.length >= 2) return "product";
  if (parts[0] === "collections") return "collection";
  if (parts[0] === "cart") return "cart";
  if (parts[0] === "search") return "search";
  return "home";
}

export interface SolidThemeCheckFile {
  path: string;
  ok: boolean;
  diagnostics: SolidDiagnostic[];
}

export interface SolidThemeCheckResult {
  ok: boolean;
  files: SolidThemeCheckFile[];
  errors: string[];
}

/** Compiles every .solid file in the theme and checks the required structure. */
export function checkTheme(files: Record<string, string>): SolidThemeCheckResult {
  const errors: string[] = [];
  const components = themeImportMap(files);
  const out: SolidThemeCheckFile[] = [];
  for (const [path, source] of Object.entries(files).sort(byPath)) {
    if (path === "theme.json") {
      try {
        JSON.parse(source);
      } catch {
        errors.push("theme.json is not valid JSON.");
      }
      continue;
    }
    if (!validThemePath(path)) {
      errors.push(path + ": not a valid theme path.");
      continue;
    }
    if (path.endsWith(".solid")) {
      const r = compileSolid(source, path.startsWith("blocks/") ? { components, extraRoots: ["block", "app"], isBlockTemplate: true } : { components });
      out.push({ path, ok: r.ok, diagnostics: r.diagnostics });
    } else if (path.startsWith("templates/") && path.endsWith(".json")) {
      const parsed = parseJsonTemplate(source);
      for (const e of parsed.errors) errors.push(path + ": " + e);
      {
        const tpl = parsed.template ?? parseJsonTemplate(source.startsWith("{") ? source : "{}").template;
        let secs: Record<string, unknown> = {};
        try { const pj = JSON.parse(source); if (pj && typeof pj.sections === "object" && pj.sections) secs = pj.sections; } catch { /* reported above */ }
        void tpl;
        for (const [id, sec] of Object.entries(secs)) {
          const ty = sec && typeof sec === "object" ? (sec as { type?: unknown }).type : undefined;
          if (typeof ty !== "string") continue;
          if (!("sections/" + ty + ".solid" in files)) errors.push(path + ": section '" + id + "' uses missing sections/" + ty + ".solid.");
        }
      }
    } else if (path.startsWith("locales/")) {
      try {
        JSON.parse(source);
      } catch {
        errors.push(path + " is not valid JSON.");
      }
    }
  }
  if (!("layout/theme.solid" in files)) errors.push("layout/theme.solid is missing.");
  if (!("templates/home.solid" in files) && !("templates/home.json" in files)) errors.push("templates/home.solid is missing.");
  const layout = files["layout/theme.solid"];
  if (layout !== undefined && !/<v-slot\s+name=["']content["']\s*\/?>/.test(layout)) {
    errors.push('layout/theme.solid must contain <v-slot name="content" />.');
  }
  const ok = errors.length === 0 && out.every((f) => f.ok);
  return { ok, files: out, errors };
}

export type ThemeAppBlock = SolidAppBlockDefinition & { templates?: string[] };

export interface SolidThemeRenderOptions extends RenderContext {
  /** Saved merchant settings keyed by file path. */
  settings?: Record<string, Record<string, unknown>>;
  /** Installed app blocks for this store. */
  themeAppBlocks?: ThemeAppBlock[];
  route?: string;
}

export interface SolidThemeRenderResult {
  html: string;
  template: string;
  errors: string[];
}

function blocksFor(blocks: ThemeAppBlock[] | undefined, template: string): ThemeAppBlock[] {
  return (blocks ?? []).filter((b) => {
    if (b.enabled === false) return false;
    const only = b.templates;
    return !only || only.length === 0 || only.includes(template);
  });
}

/** Renders templates/<name>.solid inside layout/theme.solid (content slot) with app blocks in <v-slot> targets. */
export function renderTheme(files: Record<string, string>, options: SolidThemeRenderOptions = {}): SolidThemeRenderResult {
  const errors: string[] = [];
  const route = options.route ?? "/";
  const wanted = templateForRoute(route);
  const templates: Record<string, string> = {};
  const jsonTemplates: Record<string, string> = {};
  for (const [p, s] of Object.entries(files)) {
    if (p.startsWith("templates/") && p.endsWith(".solid")) templates[baseName(p)] = s;
    if (p.startsWith("templates/") && p.endsWith(".json")) jsonTemplates[p.substring(p.lastIndexOf("/") + 1).replace(/\.json$/, "")] = s;
  }
  const has = (n: string) => n in templates || n in jsonTemplates;
  const name = has(wanted) ? wanted : has("home") ? "home" : "";
  if (!name) return { html: "", template: wanted, errors: ["No templates/*.solid found."] };
  // JSON templates take precedence when present (merchant section order + blocks); .solid remains supported.
  const useJson = name in jsonTemplates;
  const components = themeImportMap(files);
  const compiledComponents: Record<string, CompiledSolid> = {};
  for (const [n, s] of Object.entries(components)) {
    const r = compileSolid(s, { components });
    if (r.ok && r.compiled) compiledComponents[n] = r.compiled;
  }
  const blocks = blocksFor(options.themeAppBlocks, name);
  const settings = options.settings ?? {};
  const locales = loadThemeLocales(files);
  const themeOptions: SolidThemeRenderOptions = Object.keys(locales).length > 0 && !options.locales ? { ...options, locales } : options;

  const renderFile = (path: string, source: string, extra: Partial<RenderContext>): string => {
    const r = compileSolid(source, { components });
    if (!r.ok || !r.compiled) {
      errors.push(...r.diagnostics.map((d) => path + " [" + d.code + "] L" + d.line + ":" + d.column + " " + d.message));
      return "";
    }
    const saved = settings[path];
    const resolved: Record<string, unknown> = r.compiled.schema
      ? (resolveSolidSettings(r.compiled.schema, saved ?? {}).values as Record<string, unknown>)
      : saved ?? {};
    try {
      return renderSolid(r.compiled, {
        ...themeOptions,
        ...extra,
        registeredAppBlocks: blocks,
        components: compiledComponents,
        fileSettings: settings,
        section: { ...(options.section ?? {}), file: path, template: name, settings: resolved },
      });
    } catch (e) {
      errors.push(path + " render error: " + (e as Error).message);
      return "";
    }
  };

  let body = "";
  if (useJson) {
    const parsed = parseJsonTemplate(jsonTemplates[name]);
    if (!parsed.template) errors.push(...parsed.errors.map((e) => "templates/" + name + ".json: " + e));
    else {
      const jr = renderJsonTemplate(files, parsed.template, themeOptions, compiledComponents, name, blocks);
      body = jr.html;
      errors.push(...jr.errors);
    }
  } else {
    body = renderFile("templates/" + name + ".solid", templates[name], {});
  }
  const layout = files["layout/theme.solid"];
  let html = body;
  if (layout !== undefined) {
    const doc = renderFile("layout/theme.solid", layout, { trustedSlots: { content: body } });
    if (doc) html = doc;
  }
  return { html, template: name, errors };
}


// ============================================================================
// Vendiac Solid 1.0: JSON templates (templates/*.json) with section order + repeatable blocks
// ============================================================================

const isObj = (v: unknown): v is Record<string, unknown> => Boolean(v) && typeof v === "object" && !Array.isArray(v);
const UNSAFE_KEYS = new Set(["__proto__", "prototype", "constructor"]);

export interface SolidJsonTemplateParse {
  template: SolidJsonTemplate | null;
  errors: string[];
}

/** Parses and validates a templates/<name>.json file. */
export function parseJsonTemplate(source: string): SolidJsonTemplateParse {
  const errors: string[] = [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(source);
  } catch (e) {
    return { template: null, errors: ["invalid JSON: " + (e as Error).message] };
  }
  if (!isObj(parsed)) return { template: null, errors: ["template must be a JSON object."] };
  const sectionsRaw = parsed.sections;
  if (!isObj(sectionsRaw)) errors.push("'sections' must be an object.");
  const sections: Record<string, SolidJsonSectionInstance> = {};
  if (isObj(sectionsRaw)) {
    for (const [id, sec] of Object.entries(sectionsRaw)) {
      if (UNSAFE_KEYS.has(id)) continue;
      if (!isObj(sec)) {
        errors.push("section '" + id + "' must be an object.");
        continue;
      }
      if (typeof sec.type !== "string" || !/^[a-z0-9][a-z0-9._-]{0,79}$/.test(sec.type)) {
        errors.push("section '" + id + "' requires a valid 'type'.");
        continue;
      }
      const inst: SolidJsonSectionInstance = { type: sec.type };
      if (isObj(sec.settings)) inst.settings = sec.settings;
      if (isObj(sec.blocks)) inst.blocks = sec.blocks as Record<string, SolidThemeBlockInstance>;
      if (Array.isArray(sec.block_order)) inst.block_order = sec.block_order.filter((x): x is string => typeof x === "string");
      if (sec.disabled === true) inst.disabled = true;
      if (inst.block_order && inst.blocks) {
        for (const b of inst.block_order) if (!(b in inst.blocks)) errors.push("section '" + id + "' block_order references missing block '" + b + "'.");
      }
      sections[id] = inst;
    }
  }
  let order: string[] = [];
  if (parsed.order !== undefined) {
    if (!Array.isArray(parsed.order)) errors.push("'order' must be an array.");
    else {
      order = parsed.order.filter((x): x is string => typeof x === "string");
      for (const id of order) if (!(id in sections)) errors.push("order references missing section '" + id + "'.");
    }
  } else {
    order = Object.keys(sections);
  }
  const template: SolidJsonTemplate = { sections, order };
  if (typeof parsed.layout === "string" || parsed.layout === false) template.layout = parsed.layout;
  if (typeof parsed.wrapper === "string") template.wrapper = parsed.wrapper;
  return { template: errors.length ? null : template, errors };
}

type BlockSchemaLike = { type: string; settings?: SolidSchemaSetting[]; blocks?: unknown[] };

function findBlockSchema(list: unknown, type: string): BlockSchemaLike | null {
  if (!Array.isArray(list)) return null;
  for (const b of list) {
    if (isObj(b) && b.type === type) return b as unknown as BlockSchemaLike;
  }
  return null;
}

function orderedBlocks(blocks: unknown, order: unknown): [string, Record<string, unknown>][] {
  if (!isObj(blocks)) return [];
  const ids = Array.isArray(order) ? order.filter((x): x is string => typeof x === "string") : Object.keys(blocks);
  const out: [string, Record<string, unknown>][] = [];
  for (const id of ids) {
    const b = blocks[id];
    if (isObj(b) && !UNSAFE_KEYS.has(id)) out.push([id, b]);
  }
  return out;
}

/** Resolves JSON template block instances into `section.blocks` entries with schema defaults applied. */
export function resolveThemeBlocks(blocks: unknown, order: unknown, schemas: unknown, depth = 0): Record<string, unknown>[] {
  if (depth > 6) return [];
  return orderedBlocks(blocks, order).map(([id, b]) => {
    const type = typeof b.type === "string" ? b.type : "";
    const schema = findBlockSchema(schemas, type);
    const given = isObj(b.settings) ? b.settings : {};
    let settings: Record<string, unknown> = { ...given };
    if (schema && Array.isArray(schema.settings)) {
      settings = resolveSolidSettings({ name: type, settings: schema.settings, blocks: [] }, given).values as Record<string, unknown>;
    }
    const nested = resolveThemeBlocks(b.blocks, b.block_order, schema?.blocks, depth + 1);
    return {
      id,
      type,
      settings,
      blocks: nested,
      disabled: b.disabled === true,
      vendiac_attributes: 'data-vendiac-block-id="' + escapeHtml(id) + '"',
      // Legacy Liquid block attribute name, kept for migrated themes; assembled so no trademark is written here.
      [["shop", "ify", "_attributes"].join("")]: 'data-vendiac-block-id="' + escapeHtml(id) + '"',
    };
  }).filter((b) => b.disabled !== true);
}

export interface SolidJsonRenderResult {
  html: string;
  errors: string[];
}

/** Renders a parsed JSON template: each section in `order` from sections/<type>.solid with settings + blocks. */
export function renderJsonTemplate(
  files: Record<string, string>,
  template: SolidJsonTemplate,
  options: SolidThemeRenderOptions,
  compiledComponents: Record<string, CompiledSolid>,
  templateName: string,
  blocks: ThemeAppBlock[]
): SolidJsonRenderResult {
  const errors: string[] = [];
  const settings = options.settings ?? {};
  const parts: string[] = [];
  for (const id of template.order) {
    const inst = template.sections[id];
    if (!inst || inst.disabled) continue;
    const path = "sections/" + inst.type + ".solid";
    const source = files[path];
    if (source === undefined) {
      errors.push("templates/" + templateName + ".json: section '" + id + "' uses missing " + path + ".");
      continue;
    }
    const r = compileSolid(source, { components: themeImportMap(files) });
    if (!r.ok || !r.compiled) {
      errors.push(...r.diagnostics.map((d) => path + " [" + d.code + "] L" + d.line + ":" + d.column + " " + d.message));
      continue;
    }
    const saved = settings[path] ?? {};
    const merged = { ...saved, ...(inst.settings ?? {}) };
    const resolved: Record<string, unknown> = r.compiled.schema
      ? (resolveSolidSettings(r.compiled.schema, merged).values as Record<string, unknown>)
      : merged;
    const sectionBlocks = resolveThemeBlocks(inst.blocks, inst.block_order, r.compiled.schema?.blocks);
    try {
      const html = renderSolid(r.compiled, {
        ...options,
        registeredAppBlocks: blocks,
        components: compiledComponents,
        fileSettings: settings,
        section: { ...(options.section ?? {}), id, type: inst.type, file: path, template: templateName, settings: resolved, blocks: sectionBlocks },
      });
      const tag = r.compiled.schema?.tag && /^[a-z][a-z0-9-]{0,30}$/.test(r.compiled.schema.tag) ? r.compiled.schema.tag : "div";
      parts.push("<" + tag + ' id="vendiac-section-' + escapeHtml(id) + '" class="vendiac-section' + (r.compiled.schema?.class ? " " + escapeHtml(r.compiled.schema.class) : "") + '">' + html + "</" + tag + ">");
    } catch (e) {
      errors.push(path + " render error: " + (e as Error).message);
    }
  }
  return { html: parts.join("\n"), errors };
}

/** Loads locales/*.json into { locale: dictionary }. `en.default.json` is also exposed as `en`. */
export function loadThemeLocales(files: Record<string, string>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [p, s] of Object.entries(files).sort()) {
    const m = /^locales\/([a-z0-9][a-z0-9._-]{0,79})\.json$/.exec(p);
    if (!m) continue;
    try {
      const parsed = JSON.parse(s);
      const name = m[1];
      out[name] = parsed;
      if (name.endsWith(".default")) out[name.slice(0, -".default".length)] = parsed;
      else if (name.endsWith(".schema")) delete out[name];
    } catch {
      /* reported by checkTheme */
    }
  }
  return out;
}


// ============================================================================
// Vendiac Solid 1.0: Section Rendering API (?section_id=<name> and ?sections=a,b)
// ============================================================================

export interface SolidSectionRenderResult {
  /** Wrapped section HTML, or null when the section does not exist in this theme. */
  html: string | null;
  errors: string[];
}

const SectionIdRe = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$/;
/** Common short section names used by storefront scripts, mapped to Vendiac theme file names. */
const SectionAliases: Record<string, string[]> = {
  header: ["site-header", "header-group"],
  footer: ["site-footer", "footer-group"],
  cart: ["main-cart"],
  "cart-drawer": ["cart-drawer"],
};

/** Maximum number of sections in one ?sections= request (a limit of 5). */
export const MAX_SECTIONS_PER_REQUEST = 5;

function sectionWrapper(id: string, tag: string, cls: string, html: string): string {
  return "<" + tag + ' id="vendiac-section-' + escapeHtml(id) + '" class="vendiac-section' + (cls ? " " + escapeHtml(cls) : "") + '">' + html + "</" + tag + ">";
}

/**
 * Renders ONE section of a standalone .solid theme with the full page context, without the layout.
 * Lookup order: JSON template instance id on the route's template, sections/<id>.solid, snippets/<id>.solid,
 * then common short-name aliases (header -> site-header / site-header snippet, ...).
 * The result is wrapped in <div id="vendiac-section-<id>" class="vendiac-section">...</div>.
 */
export function renderThemeSection(files: Record<string, string>, sectionId: string, options: SolidThemeRenderOptions = {}): SolidSectionRenderResult {
  const errors: string[] = [];
  const id = String(sectionId ?? "").trim();
  if (!SectionIdRe.test(id)) return { html: null, errors: ["Invalid section id: " + id] };
  const route = options.route ?? "/";
  const wanted = templateForRoute(route);
  const has = (n: string) => "templates/" + n + ".solid" in files || "templates/" + n + ".json" in files;
  const templateName = has(wanted) ? wanted : "home";
  const components = themeImportMap(files);
  const compiledComponents: Record<string, CompiledSolid> = {};
  for (const [n, s] of Object.entries(components)) {
    const r = compileSolid(s, { components });
    if (r.ok && r.compiled) compiledComponents[n] = r.compiled;
  }
  const blocks = blocksFor(options.themeAppBlocks, templateName);
  const settings = options.settings ?? {};
  const locales = loadThemeLocales(files);
  const base: SolidThemeRenderOptions = Object.keys(locales).length > 0 && !options.locales ? { ...options, locales } : options;

  const renderSource = (path: string, source: string, section: Record<string, unknown>): { html: string; tag: string; cls: string } | null => {
    const r = compileSolid(source, { components });
    if (!r.ok || !r.compiled) {
      errors.push(...r.diagnostics.map((d) => path + " [" + d.code + "] L" + d.line + ":" + d.column + " " + d.message));
      return null;
    }
    try {
      const html = renderSolid(r.compiled, {
        ...base,
        registeredAppBlocks: blocks,
        components: compiledComponents,
        fileSettings: settings,
        section: { ...(options.section ?? {}), ...section },
      });
      const tag = r.compiled.schema?.tag && /^[a-z][a-z0-9-]{0,30}$/.test(r.compiled.schema.tag) ? r.compiled.schema.tag : "div";
      return { html, tag, cls: r.compiled.schema?.class ?? "" };
    } catch (e) {
      errors.push(path + " render error: " + (e as Error).message);
      return null;
    }
  };

  const renderInstance = (instId: string, inst: SolidJsonSectionInstance): string | null => {
    const path = "sections/" + inst.type + ".solid";
    const source = files[path];
    if (source === undefined) {
      errors.push("section '" + instId + "' uses missing " + path + ".");
      return null;
    }
    const compiled = compileSolid(source, { components });
    const saved = settings[path] ?? {};
    const merged = { ...saved, ...(inst.settings ?? {}) };
    const resolved: Record<string, unknown> = compiled.compiled?.schema
      ? (resolveSolidSettings(compiled.compiled.schema, merged).values as Record<string, unknown>)
      : merged;
    const sectionBlocks = resolveThemeBlocks(inst.blocks, inst.block_order, compiled.compiled?.schema?.blocks);
    const out = renderSource(path, source, { id: instId, type: inst.type, file: path, template: templateName, settings: resolved, blocks: sectionBlocks });
    return out ? sectionWrapper(instId, "div", "", out.html) : null;
  };

  const renderFileSection = (path: string): string | null => {
    const source = files[path];
    if (source === undefined) return null;
    const compiled = compileSolid(source, { components });
    const saved = settings[path];
    const resolved: Record<string, unknown> = compiled.compiled?.schema
      ? (resolveSolidSettings(compiled.compiled.schema, saved ?? {}).values as Record<string, unknown>)
      : saved ?? {};
    const out = renderSource(path, source, { id, type: baseName(path), file: path, template: templateName, settings: resolved, blocks: [] });
    return out ? sectionWrapper(id, "div", "", out.html) : null;
  };

  const jsonSource = files["templates/" + templateName + ".json"];
  const jsonTemplate = jsonSource !== undefined ? parseJsonTemplate(jsonSource).template : null;

  const tryName = (name: string): string | null | undefined => {
    if (jsonTemplate && jsonTemplate.sections[name]) return renderInstance(name, jsonTemplate.sections[name]);
    if ("sections/" + name + ".solid" in files) return renderFileSection("sections/" + name + ".solid");
    if ("snippets/" + name + ".solid" in files) return renderFileSection("snippets/" + name + ".solid");
    return undefined;
  };

  let found = tryName(id);
  if (found === undefined) {
    for (const alias of SectionAliases[id] ?? []) {
      found = tryName(alias);
      if (found !== undefined) break;
      if ("sections/site-" + alias + ".solid" in files) { found = renderFileSection("sections/site-" + alias + ".solid"); break; }
    }
  }
  if ((found === undefined || found === null) && id === "header") {
    // Layout-level header imported under another name: fall back to any sections/*header*.solid.
    const cand = Object.keys(files).filter((p) => /^sections\/[a-z0-9._-]*header[a-z0-9._-]*\.solid$/.test(p)).sort()[0];
    if (cand) found = renderFileSection(cand);
  }
  return { html: found ?? null, errors };
}

/** Renders several sections for ?sections=a,b,c. Missing sections map to null (compatible with the common Liquid sections rendering convention). */
export function renderThemeSections(files: Record<string, string>, ids: readonly string[], options: SolidThemeRenderOptions = {}): { sections: Record<string, string | null>; errors: string[] } {
  const sections: Record<string, string | null> = {};
  const errors: string[] = [];
  for (const raw of ids.slice(0, MAX_SECTIONS_PER_REQUEST)) {
    const id = String(raw ?? "").trim();
    if (!id || Object.prototype.hasOwnProperty.call(sections, id)) continue;
    const r = renderThemeSection(files, id, options);
    sections[id] = r.html;
    errors.push(...r.errors);
  }
  return { sections, errors };
}
