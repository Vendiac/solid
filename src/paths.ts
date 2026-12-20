/** Vendiac Solid file rules, matching the Vendiac platform (ThemeCode) exactly. */

export const MAX_FILE_BYTES = 204800; // 200 KB per file
export const MAX_FILES_PER_STORE = 60;
export const MAX_REVISIONS_PER_FILE = 50;
export const MAX_PATH_LENGTH = 100;

export type SolidFileKind = "section" | "component" | "style" | "script" | "layout" | "template" | "snippet" | "block" | "asset";

const SectionRe = /^sections\/[a-z0-9][a-z0-9._-]{0,79}\.(?:html|solid)$/;
const ComponentRe = /^components\/[a-z0-9][a-z0-9._-]{0,79}\.solid$/;
const StyleRe = /^styles\/[a-z0-9][a-z0-9._-]{0,79}\.css$/;
const ScriptRe = /^scripts\/[a-z0-9][a-z0-9._-]{0,79}\.js$/;
// Solid Phase 3 (migration 111): standalone .solid theme files.
const LayoutRe = /^layout\/[a-z0-9][a-z0-9._-]{0,79}\.solid$/;
const TemplateRe = /^templates\/[a-z0-9][a-z0-9._-]{0,79}\.solid$/;
const SnippetRe = /^snippets\/[a-z0-9][a-z0-9._-]{0,79}\.solid$/;
const BlockRe = /^blocks\/[a-z0-9][a-z0-9._-]{0,79}\.solid$/;
// Solid assets pipeline (migration 113): static assets, nested folders allowed (assets/img/*.webp).
export const ASSET_EXTENSIONS = ["jpg", "jpeg", "png", "webp", "avif", "gif", "svg", "ico", "woff", "woff2", "ttf", "otf", "css", "js", "json"] as const;
const AssetRe = /^assets\/(?:[a-z0-9][a-z0-9._-]{0,79}\/){0,4}[a-z0-9][a-z0-9._-]{0,79}\.(?:jpg|jpeg|png|webp|avif|gif|svg|ico|woff2?|ttf|otf|css|js|json)$/;

/** True for a safe static theme asset path under assets/. */
export function validAssetPath(path: unknown): path is string {
  return typeof path === "string" && path.length <= MAX_PATH_LENGTH && !path.includes("..") && !path.includes("//") && AssetRe.test(path);
}

/** True when `path` is a valid Solid path: sections/*.html, sections/*.solid, components/*.solid, layout/*.solid, templates/*.solid, snippets/*.solid, blocks/*.solid, styles/*.css or scripts/*.js. */
export function validPath(path: unknown): path is string {
  if (typeof path !== "string") return false;
  if (path.length > MAX_PATH_LENGTH || path.includes("..") || path.includes("//")) return false;
  return (
    SectionRe.test(path) || ComponentRe.test(path) || StyleRe.test(path) || ScriptRe.test(path) ||
    LayoutRe.test(path) || TemplateRe.test(path) || SnippetRe.test(path) || BlockRe.test(path) ||
    AssetRe.test(path)
  );
}

/** The kind of a Solid file, or null when the path is not valid. */
export function kindOf(path: unknown): SolidFileKind | null {
  if (!validPath(path)) return null;
  if (path.startsWith("sections/")) return "section";
  if (path.startsWith("components/")) return "component";
  if (path.startsWith("layout/")) return "layout";
  if (path.startsWith("templates/")) return "template";
  if (path.startsWith("snippets/")) return "snippet";
  if (path.startsWith("blocks/")) return "block";
  if (path.startsWith("styles/")) return "style";
  if (path.startsWith("assets/")) return "asset";
  return "script";
}

export interface PathCheck {
  ok: boolean;
  kind: SolidFileKind | null;
  reason?: string;
}

/** Validates a path and explains why it is rejected. */
export function checkPath(path: unknown): PathCheck {
  if (typeof path !== "string" || path.length === 0) return { ok: false, kind: null, reason: "Path is empty." };
  if (path.length > MAX_PATH_LENGTH) return { ok: false, kind: null, reason: "Path is longer than 100 characters." };
  if (path.includes("..")) return { ok: false, kind: null, reason: "Path must not contain '..'." };
  if (path.includes("//")) return { ok: false, kind: null, reason: "Path must not contain '//'." };
  if (validPath(path)) return { ok: true, kind: kindOf(path) };
  const value: string = path;
  const folder = value.split("/")[0];
  if (!["sections", "components", "styles", "scripts", "layout", "templates", "snippets", "blocks", "assets"].includes(folder) || !value.includes("/"))
    return { ok: false, kind: null, reason: "Path must start with sections/, components/, layout/, templates/, snippets/, blocks/, styles/, scripts/ or assets/." };
  if (folder === "assets")
    return { ok: false, kind: null, reason: "Files in assets/ must use a safe static extension (" + ASSET_EXTENSIONS.map((e) => "." + e).join(", ") + ") and lowercase letters, digits, dots, underscores, hyphens or slashes." };
  if (value.split("/").length > 2) return { ok: false, kind: null, reason: "Subfolders are not allowed." };
  if (folder === "sections" && !value.endsWith(".html") && !value.endsWith(".solid"))
    return { ok: false, kind: null, reason: "Files in sections/ must end with .html or .solid." };
  if (folder === "components" && !value.endsWith(".solid"))
    return { ok: false, kind: null, reason: "Files in components/ must end with .solid." };
  if (folder === "styles" && !value.endsWith(".css"))
    return { ok: false, kind: null, reason: "Files in styles/ must end with .css." };
  if (folder === "scripts" && !value.endsWith(".js"))
    return { ok: false, kind: null, reason: "Files in scripts/ must end with .js." };
  return { ok: false, kind: null, reason: "File name must start with a lowercase letter or digit and use only lowercase letters, digits, dots, underscores or hyphens (up to 80 characters before the extension)." };
}

export interface SolidFile {
  path: string;
  content: string;
  enabled?: boolean;
  sortOrder?: number;
}

export interface FileCheck {
  ok: boolean;
  errors: string[];
}

const byteLength = (s: string): number => new TextEncoder().encode(s).length;

/** Validates one Solid file: path, kind and the 200 KB size limit. */
export function checkFile(file: SolidFile): FileCheck {
  const errors: string[] = [];
  const p = checkPath(file?.path);
  if (!p.ok) errors.push(p.reason ?? "Invalid path.");
  if (typeof file?.content !== "string") errors.push("File content must be a string.");
  else if (byteLength(file.content) > MAX_FILE_BYTES)
    errors.push(`File exceeds the 200 KB limit (${byteLength(file.content)} bytes).`);
  return { ok: errors.length === 0, errors };
}

/** Validates a full store set of Solid files: every file, no duplicates and at most 60 files. */
export function checkStoreFiles(files: readonly SolidFile[]): FileCheck {
  const errors: string[] = [];
  if (!Array.isArray(files)) return { ok: false, errors: ["Files must be an array."] };
  if (files.length > MAX_FILES_PER_STORE)
    errors.push(`A store can have at most ${MAX_FILES_PER_STORE} custom code files (got ${files.length}).`);
  const seen = new Set<string>();
  for (const f of files) {
    const r = checkFile(f);
    for (const e of r.errors) errors.push(`${f?.path || "(unknown)"}: ${e}`);
    if (typeof f?.path === "string") {
      if (seen.has(f.path)) errors.push(`${f.path}: duplicate file path.`);
      seen.add(f.path);
    }
  }
  return { ok: errors.length === 0, errors };
}

/** Enabled files in the platform delivery order: sortOrder ascending, then path ascending. */
export function deliveryOrder<T extends SolidFile>(files: readonly T[]): T[] {
  return files
    .filter((f) => f && f.enabled !== false)
    .slice()
    .sort((a, b) => (a.sortOrder ?? 100) - (b.sortOrder ?? 100) || a.path.localeCompare(b.path));
}
