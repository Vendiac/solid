/** Vendiac Solid 1.0 parser, static validator, <solid-schema> extractor and immutable AST compiler. */

import { isValidObjectProperty, suggestObjectProperty } from "./objects/registry.js";
import { LEGACY_STOREFRONT_ASSET_FILTER } from "./filters/registry.js";
import {
  ALLOWED_FILTERS,
  ALLOWED_ROOTS,
  ALLOWED_SCHEMA_TYPES,
  MAX_IMPORT_DEPTH,
  SOLID_LANGUAGE_VERSION,
  type CompiledSolid,
  type CompileOptions,
  type CompileResult,
  type SolidAttr,
  type SolidDiagnostic,
  type SolidExpr,
  type SolidNode,
  type SolidPathSegment,
  type SolidSchema,
  type SolidSchemaBlock,
  type SolidSchemaSetting,
  type SolidSettingType,
  type ValidationResult,
} from "./solid-types.js";
import { checkSolidSettingDefault } from "./solid-settings.js";

const VOID_TAGS = new Set([
  "area", "base", "br", "col", "embed", "hr", "img", "input",
  "link", "meta", "param", "source", "track", "wbr",
]);

const URL_ATTRS = new Set([
  "href", "src", "action", "formaction", "poster", "xlink:href", "srcdoc",
  "srcset", "imagesrcset", "ping", "cite", "background", "data",
]);
const SRCSET_ATTRS = new Set(["srcset", "imagesrcset"]);

/** True when any candidate URL in a srcset/imagesrcset value is dangerous. */
export function isDangerousSrcset(raw: string): boolean {
  // Check every comma-separated candidate (data: URLs contain a comma, but their pieces are re-checked below).
  for (const part of raw.split(",")) {
    const candidate = part.trim().split(/\s+/)[0] ?? "";
    if (candidate && isDangerousUrl(candidate)) return true;
  }
  // Also catch a dangerous protocol anywhere a candidate can start (after whitespace).
  const cleaned = raw.replace(/[\u0000-\u0020\u007f]+/g, " ").toLowerCase();
  return /(^|[\s,])(javascript|vbscript)\s*:/.test(cleaned);
}

const ALLOWED_ROOT_SET = new Set<string>(ALLOWED_ROOTS);
const ALLOWED_FILTER_SET = new Set<string>([...ALLOWED_FILTERS, LEGACY_STOREFRONT_ASSET_FILTER]);
const ALLOWED_SCHEMA_TYPE_SET = new Set<string>(ALLOWED_SCHEMA_TYPES);
const COMPONENT_NAME_RE = /^[a-z0-9][a-z0-9._-]{0,79}$/;
const SETTING_ID_RE = /^[a-zA-Z_][a-zA-Z0-9_-]*$/;
const IDENT_RE = /^[a-zA-Z_][a-zA-Z0-9_]*$/;

const COMPILE_CACHE = new Map<string, CompileResult>();
const MAX_CACHE_ENTRIES = 512;

function fastHash(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b);
  }
  return ((h1 >>> 0).toString(16).padStart(8, "0")) + ((h2 >>> 0).toString(16).padStart(8, "0"));
}

export function isDangerousUrl(raw: string): boolean {
  const cleaned = raw.replace(/[\u0000-\u0020\u007f]+/g, "").toLowerCase();
  if (
    cleaned.startsWith("javascript:") ||
    cleaned.startsWith("vbscript:") ||
    cleaned.startsWith("data:text/html") ||
    cleaned.startsWith("data:application/xhtml")
  ) {
    return true;
  }
  // Other data: URLs are blocked unless they are safe raster images (png, jpeg, webp, gif, avif).
  if (cleaned.startsWith("data:") && !/^data:image\/(png|jpe?g|webp|gif|avif)[;,]/.test(cleaned)) return true;
  return false;
}

/** Dangerous-URL check for a URL attribute, handling srcset candidate lists. */
export function isDangerousUrlAttr(attr: string, value: string): boolean {
  return SRCSET_ATTRS.has(attr) ? isDangerousSrcset(value) : isDangerousUrl(value);
}

export function normalizeComponentName(raw: string): string {
  let name = raw.trim();
  if (name.startsWith("components/")) name = name.slice("components/".length);
  if (name.endsWith(".solid")) name = name.slice(0, -".solid".length);
  return name;
}

function lineColAt(src: string, index: number): { line: number; column: number } {
  let line = 1;
  let lastNl = -1;
  const end = Math.min(index, src.length);
  for (let i = 0; i < end; i++) {
    if (src.charCodeAt(i) === 10) {
      line++;
      lastNl = i;
    }
  }
  return { line, column: end - lastNl };
}

function pushDiag(
  diags: SolidDiagnostic[],
  code: string,
  message: string,
  line: number,
  column: number,
  severity: "error" | "warning" = "error"
): void {
  diags.push({ severity, code, message, line, column });
}

// ============================================================================
// <solid-schema> extractor & validator
// ============================================================================

export interface SchemaExtractionResult {
  schema: SolidSchema | null;
  template: string;
  diagnostics: SolidDiagnostic[];
  /** When the replacement comment ends on the first content line, that line's columns are shifted by this many characters. */
  columnShift?: { line: number; amount: number };
}

/** Locates a schema setting (its "id" key, or its default) inside the source so diagnostics point at it. */
function schemaSettingLocation(source: string, from: number, to: number, id: string, def: unknown): { line: number; column: number } {
  const region = source.slice(from, to);
  let idx = -1;
  if (id) {
    const re = new RegExp(String.fromCharCode(34) + "id" + String.fromCharCode(34) + "\\s*:\\s*" + String.fromCharCode(34) + id.replace(/[^a-zA-Z0-9_-]/g, "") + String.fromCharCode(34));
    const mm = re.exec(region);
    if (mm) idx = mm.index;
  }
  if (idx < 0 && def !== undefined) {
    const k = region.indexOf(String.fromCharCode(34) + "default" + String.fromCharCode(34));
    if (k >= 0) idx = k;
  }
  return lineColAt(source, idx >= 0 ? from + idx : from);
}

/** Actionable hint for an invalid schema default, based on the setting type. */
function defaultFixHint(s: SolidSchemaSetting): string {
  const t = String(s.type);
  const Q = String.fromCharCode(34);
  let fix: string;
  if (t === "number" || t === "range") fix = "use a JSON number such as 4 (no quotes)";
  else if (t === "checkbox") fix = "use true or false (no quotes)";
  else if (t === "color") fix = "use a colour string such as " + Q + "#1a1a1a" + Q;
  else if (t === "select" || t === "radio") fix = "use one of the option values" + (Array.isArray(s.options) && s.options.length ? " (" + s.options.map((o) => Q + o.value + Q).join(", ") + ")" : "");
  else fix = "use a value that matches the " + Q + t + Q + " type, or remove the default";
  return "Fix: for setting " + Q + s.id + Q + " of type " + Q + t + Q + ", " + fix + ".";
}

export function extractSolidSchema(source: string): SchemaExtractionResult {
  const diags: SolidDiagnostic[] = [];
  if (typeof source !== "string") {
    pushDiag(diags, "INVALID_SOURCE", "Template source must be a string.", 1, 1);
    return { schema: null, template: "", diagnostics: diags };
  }

  const openRe = /<solid-schema\b[^>]*>/gi;
  const closeRe = /<\/solid-schema\s*>/gi;
  const opens: RegExpExecArray[] = [];
  let m: RegExpExecArray | null;
  while ((m = openRe.exec(source)) !== null) opens.push(m);

  if (opens.length === 0) {
    return { schema: null, template: source, diagnostics: diags };
  }

  if (opens.length > 1) {
    const lc = lineColAt(source, opens[1].index);
    pushDiag(diags, "INVALID_SCHEMA", "At most one <solid-schema> block is allowed per file.", lc.line, lc.column);
  }

  const firstOpen = opens[0];
  const openLc = lineColAt(source, firstOpen.index);
  closeRe.lastIndex = firstOpen.index + firstOpen[0].length;
  const firstClose = closeRe.exec(source);
  if (!firstClose) {
    pushDiag(diags, "INVALID_SCHEMA", "Unclosed <solid-schema> block.", openLc.line, openLc.column);
    return { schema: null, template: source, diagnostics: diags };
  }

  const jsonStart = firstOpen.index + firstOpen[0].length;
  const rawJson = source.slice(jsonStart, firstClose.index);
  const blockEnd = firstClose.index + firstClose[0].length;

  // Remove the block without leaving blank lines in the output, while keeping every later line
  // number exact. When the block starts the file (only whitespace before it), the whitespace
  // before it is removed too, so rendered output never starts with blank lines left by the schema.
  // The line break and any blank lines immediately after </solid-schema> are removed as well.
  // The removed span is replaced by an HTML comment holding exactly the same number of newlines;
  // comments are dropped from output together with their content. The comment ends with its last
  // newline inside it when the span ends in a newline, so columns on the following line stay exact.
  const atTop = source.slice(0, firstOpen.index).trim() === "";
  const removeStart = atTop ? 0 : firstOpen.index;
  let removeEnd = blockEnd;
  {
    let j = blockEnd;
    while (j < source.length && (source[j] === " " || source[j] === "\t" || source[j] === "\r")) j++;
    if (j < source.length && source[j] === "\n") {
      j++;
      for (;;) {
        let k = j;
        while (k < source.length && (source[k] === " " || source[k] === "\t" || source[k] === "\r")) k++;
        if (k < source.length && source[k] === "\n") { j = k + 1; continue; }
        if (k >= source.length) j = k;
        break;
      }
      removeEnd = j;
    } else if (j >= source.length) {
      removeEnd = j;
    }
  }
  const removedText = source.slice(removeStart, removeEnd);
  let nlCount = 0;
  for (let i = 0; i < removedText.length; i++) if (removedText.charCodeAt(i) === 10) nlCount++;
  let placeholder: string;
  if (nlCount === 0) placeholder = "";
  else if (removedText.endsWith("\n")) placeholder = "<!--" + "\n".repeat(nlCount) + "-->";
  else placeholder = "<!--" + "\n".repeat(nlCount) + "-->";
  const template = source.slice(0, removeStart) + placeholder + source.slice(removeEnd);
  let columnShift: { line: number; amount: number } | undefined;
  if (placeholder.endsWith("-->") && removeEnd < source.length) {
    columnShift = { line: lineColAt(template, removeStart + placeholder.length).line, amount: 3 };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson.trim());
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Malformed JSON";
    pushDiag(diags, "INVALID_SCHEMA", `Invalid JSON inside <solid-schema>: ${msg}`, openLc.line, openLc.column);
    return { schema: null, template, diagnostics: diags, columnShift };
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    pushDiag(diags, "INVALID_SCHEMA", "<solid-schema> must be a JSON object.", openLc.line, openLc.column);
    return { schema: null, template, diagnostics: diags, columnShift };
  }

  const obj = parsed as Record<string, unknown>;
  const name = typeof obj.name === "string" ? obj.name.trim() : "";
  if (!name) {
    pushDiag(diags, "INVALID_SCHEMA", "<solid-schema> requires a non-empty string 'name'.", openLc.line, openLc.column);
  }

  const category = typeof obj.category === "string" ? obj.category.trim() : undefined;
  if (obj.category !== undefined && typeof obj.category !== "string") {
    pushDiag(diags, "INVALID_SCHEMA", "<solid-schema> 'category' must be a string.", openLc.line, openLc.column);
  }

  const parseSettingList = (rawList: unknown, where: string): SolidSchemaSetting[] => {
    const settings: SolidSchemaSetting[] = [];
    if (!Array.isArray(rawList)) {
      pushDiag(diags, "INVALID_SCHEMA", where + " 'settings' must be an array.", openLc.line, openLc.column);
      return settings;
    }
    const seenIds = new Set<string>();
    for (let i = 0; i < rawList.length; i++) {
      const s = rawList[i];
      if (!s || typeof s !== "object" || Array.isArray(s)) {
        pushDiag(diags, "INVALID_SCHEMA", "Schema setting at index " + i + " must be an object.", openLc.line, openLc.column);
        continue;
      }
      const so = s as Record<string, unknown>;
      const type = typeof so.type === "string" ? so.type.trim() : "";
      const sidebarOnly = type === "header" || type === "paragraph";
      let id = typeof so.id === "string" ? so.id.trim() : "";
      const label = typeof so.label === "string" ? so.label.trim() : "";
      const content = typeof so.content === "string" ? so.content.trim() : "";
      if (sidebarOnly && !id) id = "__" + type + "_" + i;
      if (!id || !SETTING_ID_RE.test(id)) {
        pushDiag(diags, "INVALID_SCHEMA", "Schema setting at index " + i + ' has invalid \'id\': "' + id + '".', openLc.line, openLc.column);
      } else if (seenIds.has(id)) {
        pushDiag(diags, "INVALID_SCHEMA", 'Duplicate schema setting id "' + id + '".', openLc.line, openLc.column);
      } else {
        seenIds.add(id);
      }
      if (!ALLOWED_SCHEMA_TYPE_SET.has(type)) {
        pushDiag(
          diags,
          "INVALID_SCHEMA",
          'Schema setting "' + (id || i) + '" has invalid type "' + type + '". Allowed: ' + ALLOWED_SCHEMA_TYPES.join(", ") + ".",
          openLc.line,
          openLc.column
        );
      }
      if (!label && !(sidebarOnly && content)) {
        pushDiag(diags, "INVALID_SCHEMA", 'Schema setting "' + (id || i) + "\" requires a non-empty 'label'.", openLc.line, openLc.column);
      }
      const setting: SolidSchemaSetting = {
        id,
        type: type as SolidSettingType,
        label: label || content,
      };
      if (content) setting.content = content.slice(0, 1000);
      if ("default" in so) setting.default = so.default;
      if (typeof so.info === "string" && so.info.trim()) setting.info = so.info.trim().slice(0, 500);
      if (typeof so.min === "number") setting.min = so.min;
      if (typeof so.max === "number") setting.max = so.max;
      if (typeof so.step === "number") setting.step = so.step;
      if (typeof so.unit === "string") setting.unit = so.unit.slice(0, 16);
      if (typeof so.placeholder === "string") setting.placeholder = so.placeholder.slice(0, 200);
      if (Array.isArray(so.options)) {
        setting.options = so.options
          .filter((o): o is Record<string, unknown> => Boolean(o && typeof o === "object"))
          .map((o) => ({ value: String(o.value ?? ""), label: String(o.label ?? o.value ?? "") }));
      }
      const defaultProblem = checkSolidSettingDefault(setting);
      if (defaultProblem) {
        const loc = schemaSettingLocation(source, firstOpen.index, blockEnd, id, so.default);
        pushDiag(diags, "INVALID_SCHEMA", defaultProblem + " " + (defaultProblem.includes("min greater than max") ? "Fix: set " + String.fromCharCode(34) + "min" + String.fromCharCode(34) + " less than or equal to " + String.fromCharCode(34) + "max" + String.fromCharCode(34) + "." : defaultFixHint(setting)), loc.line, loc.column);
      }
      settings.push(setting);
    }
    return settings;
  };

  const settings: SolidSchemaSetting[] = obj.settings !== undefined ? parseSettingList(obj.settings, "<solid-schema>") : [];

  const parseBlockList = (raw: unknown, where: string, depth: number): SolidSchemaBlock[] => {
    const out: SolidSchemaBlock[] = [];
    if (!Array.isArray(raw)) {
      pushDiag(diags, "INVALID_SCHEMA", where + " 'blocks' must be an array.", openLc.line, openLc.column);
      return out;
    }
    if (depth > 4) {
      pushDiag(diags, "INVALID_SCHEMA", "Nested schema blocks may be at most 4 levels deep.", openLc.line, openLc.column);
      return out;
    }
    for (let i = 0; i < raw.length; i++) {
      const b = raw[i];
      if (typeof b === "string" && (b === "@app" || b === "@theme")) {
        out.push({ type: b });
        continue;
      }
      if (!b || typeof b !== "object" || Array.isArray(b)) {
        pushDiag(diags, "INVALID_SCHEMA", "Schema block at index " + i + " must be an object.", openLc.line, openLc.column);
        continue;
      }
      const bo = b as Record<string, unknown>;
      const bType = typeof bo.type === "string" ? bo.type.trim() : "";
      if (!bType) {
        pushDiag(diags, "INVALID_SCHEMA", "Schema block at index " + i + " requires a non-empty 'type'.", openLc.line, openLc.column);
      } else if (!/^[a-zA-Z0-9_@][a-zA-Z0-9_@.-]{0,79}$/.test(bType)) {
        pushDiag(diags, "INVALID_SCHEMA", 'Schema block type "' + bType + '" is invalid.', openLc.line, openLc.column);
      }
      const blk: SolidSchemaBlock = { type: bType };
      if (typeof bo.name === "string") blk.name = bo.name;
      if (bo.limit !== undefined) {
        if (typeof bo.limit !== "number" || !Number.isInteger(bo.limit) || bo.limit < 1) {
          pushDiag(diags, "INVALID_SCHEMA", 'Schema block "' + bType + "\" 'limit' must be a positive integer.", openLc.line, openLc.column);
        } else blk.limit = bo.limit;
      }
      if (bo.settings !== undefined) {
        blk.settings = parseSettingList(bo.settings, 'block "' + bType + '"');
      }
      if (bo.blocks !== undefined) {
        if (Array.isArray(bo.blocks) && bo.blocks.every((x) => x === "@theme" || x === "@app")) {
          blk.blocks = (bo.blocks as string[]).map((x) => ({ type: x }));
        } else {
          blk.blocks = parseBlockList(bo.blocks, 'block "' + bType + '"', depth + 1);
        }
      }
      out.push(blk);
    }
    return out;
  };

  let blocks: SolidSchemaBlock[] = [];
  if (obj.blocks !== undefined) {
    blocks = parseBlockList(obj.blocks, "<solid-schema>", 0);
  }

  let maxBlocks: number | undefined;
  if (obj.max_blocks !== undefined) {
    if (typeof obj.max_blocks !== "number" || !Number.isInteger(obj.max_blocks) || obj.max_blocks < 1 || obj.max_blocks > 50) {
      pushDiag(diags, "INVALID_SCHEMA", "<solid-schema> 'max_blocks' must be an integer between 1 and 50.", openLc.line, openLc.column);
    } else maxBlocks = obj.max_blocks;
  }

  let presets: SolidSchema["presets"];
  if (obj.presets !== undefined) {
    if (!Array.isArray(obj.presets)) {
      pushDiag(diags, "INVALID_SCHEMA", "<solid-schema> 'presets' must be an array.", openLc.line, openLc.column);
    } else {
      presets = [];
      for (let i = 0; i < obj.presets.length; i++) {
        const pr = obj.presets[i];
        if (!pr || typeof pr !== "object" || Array.isArray(pr)) {
          pushDiag(diags, "INVALID_SCHEMA", "Schema preset at index " + i + " must be an object.", openLc.line, openLc.column);
          continue;
        }
        const po = pr as Record<string, unknown>;
        if (typeof po.name !== "string" || !po.name.trim()) {
          pushDiag(diags, "INVALID_SCHEMA", "Schema preset at index " + i + " requires a non-empty 'name'.", openLc.line, openLc.column);
        }
        const preset: NonNullable<SolidSchema["presets"]>[number] = { name: typeof po.name === "string" ? po.name : "" };
        if (typeof po.category === "string") preset.category = po.category;
        if (po.settings && typeof po.settings === "object" && !Array.isArray(po.settings)) preset.settings = po.settings as Record<string, unknown>;
        if (Array.isArray(po.blocks)) preset.blocks = po.blocks;
        presets.push(preset);
      }
    }
  }

  const parseTarget = (raw: unknown, key: string): SolidSchema["enabled_on"] => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      pushDiag(diags, "INVALID_SCHEMA", "<solid-schema> '" + key + "' must be an object with 'templates' and/or 'groups'.", openLc.line, openLc.column);
      return undefined;
    }
    const t = raw as Record<string, unknown>;
    const out: NonNullable<SolidSchema["enabled_on"]> = {};
    for (const k of ["templates", "groups"] as const) {
      if (t[k] !== undefined) {
        if (!Array.isArray(t[k]) || !(t[k] as unknown[]).every((x) => typeof x === "string")) {
          pushDiag(diags, "INVALID_SCHEMA", "<solid-schema> '" + key + "." + k + "' must be an array of strings.", openLc.line, openLc.column);
        } else out[k] = t[k] as string[];
      }
    }
    return out;
  };
  const enabledOn = obj.enabled_on !== undefined ? parseTarget(obj.enabled_on, "enabled_on") : undefined;
  const disabledOn = obj.disabled_on !== undefined ? parseTarget(obj.disabled_on, "disabled_on") : undefined;
  if (obj.enabled_on !== undefined && obj.disabled_on !== undefined) {
    pushDiag(diags, "INVALID_SCHEMA", "<solid-schema> cannot set both 'enabled_on' and 'disabled_on'.", openLc.line, openLc.column);
  }

  let props: string[] | undefined;
  if (obj.props !== undefined) {
    if (!Array.isArray(obj.props) || !obj.props.every((p) => typeof p === "string" && IDENT_RE.test(p))) {
      pushDiag(diags, "INVALID_SCHEMA", "<solid-schema> 'props' must be an array of valid identifiers.", openLc.line, openLc.column);
    } else {
      props = obj.props as string[];
    }
  }

  const schema: SolidSchema | null = diags.filter((d) => d.severity === "error").length === 0
    ? {
        name,
        ...(category ? { category } : {}),
        settings,
        blocks,
        ...(props ? { props } : {}),
        ...(maxBlocks !== undefined ? { max_blocks: maxBlocks } : {}),
        ...(presets ? { presets } : {}),
        ...(enabledOn ? { enabled_on: enabledOn } : {}),
        ...(disabledOn ? { disabled_on: disabledOn } : {}),
        ...(typeof obj.tag === "string" ? { tag: obj.tag } : {}),
        ...(typeof obj.class === "string" ? { class: obj.class } : {}),
        ...(typeof obj.limit === "number" ? { limit: obj.limit } : {}),
      }
    : null;
  return { schema, template, diagnostics: diags, columnShift };
}

// ============================================================================
// Expression tokenizer & parser
// ============================================================================

type TokKind =
  | "ident" | "number" | "string" | "op" | "pipe" | "dot"
  | "lparen" | "rparen" | "comma" | "colon" | "question" | "lbracket" | "rbracket" | "eof";

interface Tok {
  kind: TokKind;
  value: string;
  offset: number;
}

const DANGEROUS_KEYS = new Set(["__proto__", "prototype", "constructor"]);

function tokenizeExpr(src: string, diags: SolidDiagnostic[], line: number, col: number): Tok[] {
  const tokens: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (ch === " " || ch === "\t" || ch === "\r" || ch === "\n") {
      i++;
      continue;
    }
    const start = i;
    if (ch === '"' || ch === "'") {
      const quote = ch;
      i++;
      let val = "";
      let closed = false;
      while (i < src.length) {
        const c = src[i];
        if (c === "\\" && i + 1 < src.length) {
          const n = src[i + 1];
          val += n === "n" ? "\n" : n === "t" ? "\t" : n === "r" ? "\r" : n;
          i += 2;
        } else if (c === quote) {
          i++;
          closed = true;
          break;
        } else {
          val += c;
          i++;
        }
      }
      if (!closed) {
        pushDiag(diags, "SYNTAX_ERROR", "Unterminated string literal in expression.", line, col + start);
      }
      tokens.push({ kind: "string", value: val, offset: start });
      continue;
    }
    if ((ch >= "0" && ch <= "9")) {
      let end = i;
      while (end < src.length && src[end] >= "0" && src[end] <= "9") end++;
      if (end < src.length && src[end] === "." && end + 1 < src.length && src[end + 1] >= "0" && src[end + 1] <= "9") {
        end++;
        while (end < src.length && src[end] >= "0" && src[end] <= "9") end++;
      }
      tokens.push({ kind: "number", value: src.slice(i, end), offset: start });
      i = end;
      continue;
    }
    if ((ch >= "a" && ch <= "z") || (ch >= "A" && ch <= "Z") || ch === "_") {
      let end = i + 1;
      while (end < src.length && /[a-zA-Z0-9_]/.test(src[end])) end++;
      tokens.push({ kind: "ident", value: src.slice(i, end), offset: start });
      i = end;
      continue;
    }
    const two = src.slice(i, i + 2);
    if (two === "==" || two === "!=" || two === "<=" || two === ">=" || two === "&&" || two === "||" || two === "??") {
      tokens.push({ kind: "op", value: two, offset: start });
      i += 2;
      continue;
    }
    if (ch === "!" || ch === "<" || ch === ">" || ch === "-" || ch === "+" || ch === "*" || ch === "/" || ch === "%") {
      tokens.push({ kind: "op", value: ch, offset: start });
      i++;
      continue;
    }
    if (ch === "?") { tokens.push({ kind: "question", value: "?", offset: start }); i++; continue; }
    if (ch === ":") { tokens.push({ kind: "colon", value: ":", offset: start }); i++; continue; }
    if (ch === "[") { tokens.push({ kind: "lbracket", value: "[", offset: start }); i++; continue; }
    if (ch === "]") { tokens.push({ kind: "rbracket", value: "]", offset: start }); i++; continue; }
    if (ch === "|") { tokens.push({ kind: "pipe", value: "|", offset: start }); i++; continue; }
    if (ch === ".") { tokens.push({ kind: "dot", value: ".", offset: start }); i++; continue; }
    if (ch === "(") { tokens.push({ kind: "lparen", value: "(", offset: start }); i++; continue; }
    if (ch === ")") { tokens.push({ kind: "rparen", value: ")", offset: start }); i++; continue; }
    if (ch === ",") { tokens.push({ kind: "comma", value: ",", offset: start }); i++; continue; }
    pushDiag(diags, "SYNTAX_ERROR", "Unexpected character \"" + ch + "\" in expression.", line, col + start);
    i++;
  }
  tokens.push({ kind: "eof", value: "", offset: src.length });
  return tokens;
}

/**
 * Precedence (low -> high):
 *   ternary ?:  <  ??  <  ||  <  &&  <  equality  <  comparison / in  <  + -  <  * / %  <  unary ! -  <  filters |  <  postfix . []
 */
class ExprParser {
  private pos = 0;
  /** When true, '|' is not consumed as a filter pipe (inside colon-style filter arguments). */
  private noPipe = false;
  constructor(
    private readonly tokens: Tok[],
    private readonly diags: SolidDiagnostic[],
    private readonly line: number,
    private readonly col: number
  ) {}

  peek(k = 0): Tok { return this.tokens[this.pos + k] ?? this.tokens[this.tokens.length - 1]; }
  next(): Tok { return this.tokens[this.pos++] ?? this.tokens[this.tokens.length - 1]; }

  parse(): SolidExpr {
    const expr = this.parseTernary();
    if (this.peek().kind !== "eof") {
      const t = this.peek();
      pushDiag(this.diags, "SYNTAX_ERROR", "Unexpected token \"" + t.value + "\" in expression.", this.line, this.col + t.offset);
    }
    return expr;
  }

  parseOne(): SolidExpr {
    return this.parseTernary();
  }

  atEnd(): boolean {
    return this.peek().kind === "eof";
  }

  /** Parses a filter argument: colon-style arguments stop before the next '|' (parentheses still allow pipes). */
  private parseArgExpr(): SolidExpr {
    const prev = this.noPipe;
    this.noPipe = true;
    try {
      return this.parseTernary();
    } finally {
      this.noPipe = prev;
    }
  }

  private parseTernary(): SolidExpr {
    const cond = this.parseNullish();
    if (this.peek().kind === "question") {
      this.next();
      const whenTrue = this.parseTernary();
      if (this.peek().kind === "colon") this.next();
      else pushDiag(this.diags, "SYNTAX_ERROR", "Expected ':' in ternary expression (cond ? a : b).", this.line, this.col + this.peek().offset);
      const whenFalse = this.parseTernary();
      return { kind: "ternary", cond, whenTrue, whenFalse };
    }
    return cond;
  }

  private parseNullish(): SolidExpr {
    let left = this.parseOr();
    while (this.peek().kind === "op" && this.peek().value === "??") {
      this.next();
      const right = this.parseOr();
      left = { kind: "binary", op: "??", left, right };
    }
    return left;
  }

  private parseOr(): SolidExpr {
    let left = this.parseAnd();
    while (this.peek().kind === "op" && this.peek().value === "||") {
      this.next();
      const right = this.parseAnd();
      left = { kind: "binary", op: "||", left, right };
    }
    return left;
  }

  private parseAnd(): SolidExpr {
    let left = this.parseEquality();
    while (this.peek().kind === "op" && this.peek().value === "&&") {
      this.next();
      const right = this.parseEquality();
      left = { kind: "binary", op: "&&", left, right };
    }
    return left;
  }

  private parseEquality(): SolidExpr {
    let left = this.parseComparison();
    while (this.peek().kind === "op" && (this.peek().value === "==" || this.peek().value === "!=")) {
      const op = this.next().value as "==" | "!=";
      const right = this.parseComparison();
      left = { kind: "binary", op, left, right };
    }
    return left;
  }

  private parseComparison(): SolidExpr {
    let left = this.parseAdditive();
    for (;;) {
      const t = this.peek();
      if (t.kind === "op" && (t.value === "<" || t.value === "<=" || t.value === ">" || t.value === ">=")) {
        const op = this.next().value as "<" | "<=" | ">" | ">=";
        const right = this.parseAdditive();
        left = { kind: "binary", op, left, right };
      } else if (t.kind === "ident" && t.value === "in") {
        this.next();
        const right = this.parseAdditive();
        left = { kind: "binary", op: "in", left, right };
      } else {
        break;
      }
    }
    return left;
  }

  private parseAdditive(): SolidExpr {
    let left = this.parseMultiplicative();
    while (this.peek().kind === "op" && (this.peek().value === "+" || this.peek().value === "-")) {
      const op = this.next().value as "+" | "-";
      const right = this.parseMultiplicative();
      left = { kind: "binary", op, left, right };
    }
    return left;
  }

  private parseMultiplicative(): SolidExpr {
    let left = this.parseFilter();
    while (this.peek().kind === "op" && (this.peek().value === "*" || this.peek().value === "/" || this.peek().value === "%")) {
      const op = this.next().value as "*" | "/" | "%";
      const right = this.parseFilter();
      left = { kind: "binary", op, left, right };
    }
    return left;
  }

  private parseUnary(): SolidExpr {
    if (this.peek().kind === "op" && (this.peek().value === "!" || this.peek().value === "-")) {
      const op = this.next().value as "!" | "-";
      const operand = this.parseUnary();
      return { kind: "unary", op, operand };
    }
    if (this.peek().kind === "op" && this.peek().value === "+") {
      this.next();
      return this.parseUnary();
    }
    return this.parseFilter();
  }

  /** Unary applied directly to a postfix primary (tighter than filters). */
  private parseUnaryTight(): SolidExpr {
    if (this.peek().kind === "op" && (this.peek().value === "!" || this.peek().value === "-")) {
      const op = this.next().value as "!" | "-";
      const operand = this.parseUnaryTight();
      return { kind: "unary", op, operand };
    }
    if (this.peek().kind === "op" && this.peek().value === "+") {
      this.next();
      return this.parseUnaryTight();
    }
    return this.parsePostfix();
  }

  private parseFilter(): SolidExpr {
    let expr = this.parseUnaryTight();
    while (!this.noPipe && this.peek().kind === "pipe") {
      this.next();
      const nameTok = this.peek();
      if (nameTok.kind !== "ident") {
        pushDiag(this.diags, "SYNTAX_ERROR", "Expected filter name after '|'.", this.line, this.col + nameTok.offset);
        break;
      }
      this.next();
      const args: SolidExpr[] = [];
      const named: Record<string, SolidExpr> = {};
      let hasNamed = false;
      const parseArg = (): void => {
        const t = this.peek();
        if (t.kind === "ident" && this.peek(1).kind === "colon") {
          this.next();
          this.next();
          named[t.value] = this.parseArgExpr();
          hasNamed = true;
        } else {
          args.push(this.parseArgExpr());
        }
      };
      if (this.peek().kind === "lparen") {
        this.next();
        if (this.peek().kind !== "rparen") {
          parseArg();
          while (this.peek().kind === "comma") {
            this.next();
            parseArg();
          }
        }
        if (this.peek().kind === "rparen") {
          this.next();
        } else {
          pushDiag(this.diags, "SYNTAX_ERROR", "Expected ')' after arguments to filter \"" + nameTok.value + "\".", this.line, this.col + this.peek().offset);
        }
      } else if (this.peek().kind === "colon") {
        // Liquid-style: filter: arg1, arg2   /   filter: width: 800, format: 'webp'
        this.next();
        parseArg();
        while (this.peek().kind === "comma") {
          this.next();
          parseArg();
        }
      }
      expr = {
        kind: "filter",
        input: expr,
        name: nameTok.value,
        args,
        ...(hasNamed ? { named } : {}),
        line: this.line,
        column: this.col + nameTok.offset,
      };
    }
    return expr;
  }

  private parsePostfix(): SolidExpr {
    let expr = this.parsePrimary();
    // Bracket indexing on parenthesized / literal primaries: ('ab')[0], (items | reverse)[0] is not reachable here.
    while (this.peek().kind === "lbracket") {
      this.next();
      const idx = this.parseTernary();
      if (this.peek().kind === "rbracket") this.next();
      else pushDiag(this.diags, "SYNTAX_ERROR", "Expected ']' after index expression.", this.line, this.col + this.peek().offset);
      if (expr.kind === "path") expr = { ...expr, segments: [...expr.segments, { index: idx }] };
      else expr = { kind: "path", root: "", segments: [{ index: expr }, { index: idx }], line: this.line, column: this.col };
    }
    return expr;
  }

  private parsePrimary(): SolidExpr {
    const t = this.peek();
    if (t.kind === "lparen") {
      this.next();
      const prevNoPipe = this.noPipe;
      this.noPipe = false;
      const inner = this.parseTernary();
      this.noPipe = prevNoPipe;
      if (this.peek().kind === "rparen") this.next();
      else pushDiag(this.diags, "SYNTAX_ERROR", "Expected closing ')'.", this.line, this.col + this.peek().offset);
      return inner;
    }
    if (t.kind === "string") {
      this.next();
      return { kind: "literal", value: t.value };
    }
    if (t.kind === "number") {
      this.next();
      return { kind: "literal", value: Number(t.value) };
    }
    if (t.kind === "ident") {
      this.next();
      if (t.value === "true") return { kind: "literal", value: true };
      if (t.value === "false") return { kind: "literal", value: false };
      if (t.value === "null") return { kind: "literal", value: null };
      const segments: SolidPathSegment[] = [];
      for (;;) {
        if (this.peek().kind === "dot") {
          this.next();
          const seg = this.peek();
          if (seg.kind === "ident" || seg.kind === "number") {
            this.next();
            segments.push(seg.value);
          } else {
            pushDiag(this.diags, "SYNTAX_ERROR", "Expected property name after '.'.", this.line, this.col + seg.offset);
            break;
          }
        } else if (this.peek().kind === "lbracket") {
          this.next();
          const idx = this.parseTernary();
          if (this.peek().kind === "rbracket") this.next();
          else pushDiag(this.diags, "SYNTAX_ERROR", "Expected ']' after index expression.", this.line, this.col + this.peek().offset);
          if (idx.kind === "literal" && (typeof idx.value === "string" || typeof idx.value === "number")) segments.push(String(idx.value));
          else segments.push({ index: idx });
        } else {
          break;
        }
      }
      return { kind: "path", root: t.value, segments, line: this.line, column: this.col + t.offset };
    }
    pushDiag(this.diags, "SYNTAX_ERROR", "Unexpected token \"" + (t.value || "end of expression") + "\" in expression.", this.line, this.col + t.offset);
    if (t.kind !== "eof") this.next();
    return { kind: "literal", value: null };
  }
}

function parseExpr(raw: string, diags: SolidDiagnostic[], line: number, col: number): SolidExpr {
  const trimmed = raw.trim();
  if (!trimmed) {
    pushDiag(diags, "SYNTAX_ERROR", "Empty expression.", line, col);
    return { kind: "literal", value: null };
  }
  const tokens = tokenizeExpr(trimmed, diags, line, col);
  return new ExprParser(tokens, diags, line, col).parse();
}

/** Parses a comma-separated list of expressions (v-case values). */
function parseExprList(raw: string, diags: SolidDiagnostic[], line: number, col: number): SolidExpr[] {
  const tokens = tokenizeExpr(raw.trim(), diags, line, col);
  const p = new ExprParser(tokens, diags, line, col);
  const out: SolidExpr[] = [];
  if (p.atEnd()) {
    pushDiag(diags, "SYNTAX_ERROR", "Empty expression.", line, col);
    return out;
  }
  out.push(p.parseOne());
  while (!p.atEnd()) {
    if (p.peek().kind === "comma") {
      p.next();
      if (p.atEnd()) break;
      out.push(p.parseOne());
    } else {
      const t = p.peek();
      pushDiag(diags, "SYNTAX_ERROR", "Unexpected token \"" + t.value + "\" in expression list.", line, col + t.offset);
      break;
    }
  }
  return out;
}

/** Splits on a separator character that is outside quotes, parentheses and brackets. */
function splitTopLevel(src: string, sep: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let q: string | null = null;
  let cur = "";
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (q) {
      cur += c;
      if (c === "\\" && i + 1 < src.length) { cur += src[++i]; continue; }
      if (c === q) q = null;
      continue;
    }
    if (c === '"' || c === "'") { q = c; cur += c; continue; }
    if (c === "(" || c === "[") depth++;
    if (c === ")" || c === "]") depth--;
    if (c === sep && depth === 0) { out.push(cur); cur = ""; continue; }
    cur += c;
  }
  out.push(cur);
  return out;
}

// ============================================================================
// Template parser
// ============================================================================

interface RawAttr {
  name: string;
  value: string | null;
  line: number;
  column: number;
}

interface ParsedElementRaw {
  tag: string;
  rawAttrs: RawAttr[];
  children: SolidNode[];
  voidTag: boolean;
  line: number;
  column: number;
  vIf?: { expr: SolidExpr; line: number; col: number };
  vElseIf?: { expr: SolidExpr; line: number; col: number };
  vElse?: { line: number; col: number };
  vFor?: { itemVar: string; indexVar: string | null; iterable: SolidExpr; line: number; col: number };
  vLet?: { bindings: { name: string; expr: SolidExpr }[]; line: number; col: number };
  vSwitch?: { expr: SolidExpr; line: number; col: number };
  vCase?: { values: SolidExpr[]; line: number; col: number };
  vDefault?: { line: number; col: number };
  vPaginate?: { items: SolidExpr; size: SolidExpr; line: number; col: number };
  vForm?: { formType: string; line: number; col: number };
  vCache?: { key: SolidExpr; ttl: SolidExpr | null; line: number; col: number };
  node: SolidNode;
}

interface ExtraDirectives {
  vLet?: { bindings: { name: string; expr: SolidExpr }[]; line: number; col: number };
  vSwitch?: { expr: SolidExpr; line: number; col: number };
  vCase?: { values: SolidExpr[]; line: number; col: number };
  vDefault?: { line: number; col: number };
  vPaginate?: { items: SolidExpr; size: SolidExpr; line: number; col: number };
  vForm?: { formType: string; line: number; col: number };
  vCache?: { key: SolidExpr; ttl: SolidExpr | null; line: number; col: number };
}

const LOCAL_NAME_RE = /^[a-zA-Z_][a-zA-Z0-9_]*$/;
const RESERVED_LOCALS = new Set(["__proto__", "prototype", "constructor", "true", "false", "null", "in"]);

/** Position of the assignment '=' (not ==, !=, <=, >=) outside quotes; -1 if none. */
function findAssign(src: string): number {
  let q: string | null = null;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (q) { if (c === "\\") i++; else if (c === q) q = null; continue; }
    if (c === '"' || c === "'") { q = c; continue; }
    if (c === "=" && src[i + 1] !== "=" && src[i - 1] !== "=" && src[i - 1] !== "!" && src[i - 1] !== "<" && src[i - 1] !== ">") return i;
  }
  return -1;
}

export const FORM_TYPES: Readonly<Record<string, { method: string; action: string }>> = Object.freeze({
  cart: { method: "post", action: "/cart" },
  product: { method: "post", action: "/cart/add" },
  newsletter: { method: "post", action: "/contact" },
  contact: { method: "post", action: "/contact" },
  customer_login: { method: "post", action: "/account/login" },
  customer_register: { method: "post", action: "/account/register" },
  recover_customer_password: { method: "post", action: "/account/recover" },
  reset_customer_password: { method: "post", action: "/account/reset" },
  activate_customer_password: { method: "post", action: "/account/activate" },
  customer_address: { method: "post", action: "/account/addresses" },
  new_comment: { method: "post", action: "/blogs/comments" },
  localization: { method: "post", action: "/localization" },
  currency: { method: "post", action: "/localization" },
  storefront_password: { method: "post", action: "/password" },
  create_customer: { method: "post", action: "/account" },
  customer: { method: "post", action: "/account" },
  search: { method: "get", action: "/search" },
});


const V_FOR_RE = /^(?:\(\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*,\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\)|([a-zA-Z_][a-zA-Z0-9_]*))\s+in\s+([\s\S]+)$/;

class TemplateParser {
  private pos = 0;

  constructor(
    private readonly src: string,
    private readonly diags: SolidDiagnostic[]
  ) {}

  parseNodes(closingTag: string | null, openLine?: number, openColumn?: number): SolidNode[] {
    const rawItems: Array<{ kind: "other"; node: SolidNode } | { kind: "el"; raw: ParsedElementRaw }> = [];

    while (this.pos < this.src.length) {
      // Closing tag?
      if (this.src.startsWith("</", this.pos)) {
        const closeStart = this.pos;
        const m = /^<\/([a-zA-Z][a-zA-Z0-9:-]*)\s*>/.exec(this.src.slice(this.pos));
        if (m) {
          const closeName = m[1].toLowerCase();
          if (closingTag && closeName === closingTag) {
            this.pos += m[0].length;
            return this.linkIfChains(rawItems);
          }
          const lc = lineColAt(this.src, closeStart);
          pushDiag(this.diags, "SYNTAX_ERROR", `Unexpected closing tag </${m[1]}>.`, lc.line, lc.column);
          this.pos += m[0].length;
          continue;
        }
        // Incomplete or malformed closing tag (for example "</", "</h" or "</h2"
        // while someone is still typing). Report it and always move forward so the
        // parser never stalls on it.
        const lc = lineColAt(this.src, closeStart);
        const partial = /^<\/([a-zA-Z0-9:-]*)/.exec(this.src.slice(closeStart));
        const partialName = partial ? partial[1] : "";
        pushDiag(
          this.diags,
          "SYNTAX_ERROR",
          partialName ? `Incomplete closing tag </${partialName}.` : "Incomplete closing tag </.",
          lc.line,
          lc.column
        );
        let end = closeStart + 2;
        while (end < this.src.length && this.src[end] !== "<" && this.src[end] !== ">") end++;
        if (end < this.src.length && this.src[end] === ">") end++;
        this.pos = end;
        continue;
      }

      // HTML Comment
      if (this.src.startsWith("<!--", this.pos)) {
        const end = this.src.indexOf("-->", this.pos + 4);
        if (end < 0) {
          const lc = lineColAt(this.src, this.pos);
          pushDiag(this.diags, "SYNTAX_ERROR", "Unclosed HTML comment.", lc.line, lc.column);
          this.pos = this.src.length;
        } else {
          this.pos = end + 3;
        }
        continue;
      }

      // Opening tag
      if (this.src[this.pos] === "<" && this.pos + 1 < this.src.length && /[a-zA-Z]/.test(this.src[this.pos + 1])) {
        const el = this.parseElement();
        if (el) rawItems.push({ kind: "el", raw: el });
        continue;
      }

      // Text & {{ expr }}
      const nextTag = this.findNextTagOrComment(this.pos);
      const textChunk = this.src.slice(this.pos, nextTag);
      const chunkStart = this.pos;
      this.pos = nextTag;
      this.parseTextWithInterps(textChunk, chunkStart, rawItems);
    }

    if (closingTag) {
      const lc = openLine !== undefined && openColumn !== undefined ? { line: openLine, column: openColumn } : lineColAt(this.src, this.src.length);
      pushDiag(this.diags, "UNCLOSED_TAG", `Unclosed tag <${closingTag}>.`, lc.line, lc.column);
    }
    return this.linkIfChains(rawItems);
  }

  /** Finds the matching '}}' for a '{{' starting at contentStart, skipping string literals and escapes. */
  private findMustacheClose(str: string, contentStart: number): number {
    let i = contentStart;
    while (i < str.length) {
      const ch = str[i];
      if (ch === "'" || ch === '"') {
        const quote = ch;
        i++;
        while (i < str.length) {
          if (str[i] === "\\" && i + 1 < str.length) {
            i += 2;
            continue;
          }
          if (str[i] === quote) {
            i++;
            break;
          }
          i++;
        }
        continue;
      }
      if (ch === "}" && str[i + 1] === "}") {
        return i;
      }
      i++;
    }
    return -1;
  }

  private findNextTagOrComment(from: number): number {
    let i = from;
    while (i < this.src.length) {
      if (this.src[i] === "{" && this.src[i + 1] === "{") {
        const close = this.findMustacheClose(this.src, i + 2);
        if (close < 0) return this.src.length;
        i = close + 2;
        continue;
      }
      if (this.src[i] === "<") {
        if (
          this.src.startsWith("<!--", i) ||
          this.src.startsWith("</", i) ||
          (i + 1 < this.src.length && /[a-zA-Z]/.test(this.src[i + 1]))
        ) {
          return i;
        }
      }
      i++;
    }
    return this.src.length;
  }

  private parseTextWithInterps(
    chunk: string,
    baseOffset: number,
    out: Array<{ kind: "other"; node: SolidNode } | { kind: "el"; raw: ParsedElementRaw }>
  ): void {
    let i = 0;
    while (i < chunk.length) {
      const open = chunk.indexOf("{{", i);
      if (open < 0) {
        if (i < chunk.length) out.push({ kind: "other", node: { kind: "text", value: chunk.slice(i) } });
        break;
      }
      if (open > i) {
        out.push({ kind: "other", node: { kind: "text", value: chunk.slice(i, open) } });
      }
      const close = this.findMustacheClose(chunk, open + 2);
      const lc = lineColAt(this.src, baseOffset + open);
      if (close < 0) {
        pushDiag(this.diags, "SYNTAX_ERROR", "Unclosed '{{' interpolation.", lc.line, lc.column);
        break;
      }
      const rawExpr = chunk.slice(open + 2, close);
      const exprLc = lineColAt(this.src, baseOffset + open + 2);
      const expr = parseExpr(rawExpr, this.diags, exprLc.line, exprLc.column);
      out.push({ kind: "other", node: { kind: "interp", expr, line: lc.line, column: lc.column } });
      i = close + 2;
    }
  }

  private parseElement(): ParsedElementRaw | null {
    const startOffset = this.pos;
    const lc = lineColAt(this.src, startOffset);
    this.pos++; // skip '<'
    const tagStart = this.pos;
    while (this.pos < this.src.length && /[a-zA-Z0-9:-]/.test(this.src[this.pos])) this.pos++;
    const tag = this.src.slice(tagStart, this.pos).toLowerCase();

    const rawAttrs: RawAttr[] = [];
    let selfClosing = false;

    while (this.pos < this.src.length) {
      while (this.pos < this.src.length && /\s/.test(this.src[this.pos])) this.pos++;
      if (this.src.startsWith("/>", this.pos)) {
        selfClosing = true;
        this.pos += 2;
        break;
      }
      if (this.src[this.pos] === ">") {
        this.pos++;
        break;
      }
      const attrOffset = this.pos;
      const attrLc = lineColAt(this.src, attrOffset);
      while (this.pos < this.src.length && !/[\s=/>]/.test(this.src[this.pos])) this.pos++;
      const attrName = this.src.slice(attrOffset, this.pos);
      if (!attrName) {
        pushDiag(this.diags, "SYNTAX_ERROR", `Unexpected character "${this.src[this.pos]}" inside <${tag}>.`, attrLc.line, attrLc.column);
        this.pos++;
        continue;
      }
      while (this.pos < this.src.length && /\s/.test(this.src[this.pos])) this.pos++;
      let attrVal: string | null = null;
      if (this.src[this.pos] === "=") {
        this.pos++;
        while (this.pos < this.src.length && /\s/.test(this.src[this.pos])) this.pos++;
        const q = this.src[this.pos];
        if (q === '"' || q === "'") {
          this.pos++;
          const valStart = this.pos;
          const endQ = this.src.indexOf(q, this.pos);
          if (endQ < 0) {
            pushDiag(this.diags, "SYNTAX_ERROR", `Unclosed attribute value for "${attrName}".`, attrLc.line, attrLc.column);
            attrVal = this.src.slice(valStart);
            this.pos = this.src.length;
          } else {
            attrVal = this.src.slice(valStart, endQ);
            this.pos = endQ + 1;
          }
        } else {
          const valStart = this.pos;
          while (this.pos < this.src.length && !/[\s/>]/.test(this.src[this.pos])) this.pos++;
          attrVal = this.src.slice(valStart, this.pos);
        }
      }
      rawAttrs.push({ name: attrName, value: attrVal, line: attrLc.line, column: attrLc.column });
    }

    // Forbidden <script>
    if (tag === "script") {
      pushDiag(this.diags, "FORBIDDEN_SCRIPT", "<script> tags are not allowed in .solid templates. Use scripts/*.js for storefront JavaScript.", lc.line, lc.column);
      if (!selfClosing) {
        const closeIdx = this.src.toLowerCase().indexOf("</script>", this.pos);
        this.pos = closeIdx >= 0 ? closeIdx + 9 : this.src.length;
      }
      return null;
    }

    // Special raw-text <style>
    if (tag === "style" && !selfClosing) {
      const closeRe = /<\/style\s*>/i;
      const rest = this.src.slice(this.pos);
      const m = closeRe.exec(rest);
      const cssBody = m ? rest.slice(0, m.index) : rest;
      this.pos = m ? this.pos + m.index + m[0].length : this.src.length;
      if (!m) pushDiag(this.diags, "UNCLOSED_TAG", "Unclosed <style> tag.", lc.line, lc.column);
      const attrs = this.processAttrs(rawAttrs, tag);
      const node: SolidNode = {
        kind: "element",
        tag: "style",
        attrs: attrs.attrs,
        children: [{ kind: "text", value: cssBody }],
        voidTag: false,
        line: lc.line,
        column: lc.column,
      };
      return { tag, rawAttrs, children: node.children, voidTag: false, line: lc.line, column: lc.column, node };
    }

    // Children
    const isVoid = selfClosing || VOID_TAGS.has(tag);
    let children: SolidNode[] = [];
    if (!isVoid) {
      children = this.parseNodes(tag, lc.line, lc.column);
    }

    // Special <v-import>
    if (tag === "v-import") {
      const processed = this.processDirectivesAndImport(rawAttrs, lc.line, lc.column);
      return {
        tag,
        rawAttrs,
        children: [],
        voidTag: true,
        line: lc.line,
        column: lc.column,
        vIf: processed.vIf,
        vElseIf: processed.vElseIf,
        vElse: processed.vElse,
        vFor: processed.vFor,
        node: processed.node,
      };
    }

    // Special <v-slot>
    if (tag === "v-slot") {
      const processed = this.processDirectivesAndSlot(rawAttrs, lc.line, lc.column);
      return {
        tag,
        rawAttrs,
        children: [],
        voidTag: true,
        line: lc.line,
        column: lc.column,
        vIf: processed.vIf,
        vElseIf: processed.vElseIf,
        vElse: processed.vElse,
        vFor: processed.vFor,
        node: processed.node,
      };
    }

    const processed = this.processAttrs(rawAttrs, tag);
    const elNode: SolidNode = {
      kind: "element",
      tag,
      attrs: processed.attrs,
      children,
      voidTag: VOID_TAGS.has(tag),
      line: lc.line,
      column: lc.column,
    };

    if (tag === "v-fragment") (elNode as { fragment?: boolean }).fragment = true;
    return {
      tag,
      rawAttrs,
      children,
      voidTag: VOID_TAGS.has(tag),
      line: lc.line,
      column: lc.column,
      vIf: processed.vIf,
      vElseIf: processed.vElseIf,
      vElse: processed.vElse,
      vFor: processed.vFor,
      vLet: processed.vLet,
      vSwitch: processed.vSwitch,
      vCase: processed.vCase,
      vDefault: processed.vDefault,
      vPaginate: processed.vPaginate,
      vForm: processed.vForm,
      vCache: processed.vCache,
      node: elNode,
    };
  }

  private processAttrs(rawAttrs: RawAttr[], _tag: string) {
    const attrs: SolidAttr[] = [];
    let vIf: { expr: SolidExpr; line: number; col: number } | undefined;
    let vElseIf: { expr: SolidExpr; line: number; col: number } | undefined;
    let vElse: { line: number; col: number } | undefined;
    let vFor: { itemVar: string; indexVar: string | null; iterable: SolidExpr; line: number; col: number } | undefined;
    const extra: ExtraDirectives = {};

    for (const a of rawAttrs) {
      const lower = a.name.toLowerCase();
      if (lower === "v-if") {
        const expr = parseExpr(a.value ?? "", this.diags, a.line, a.column);
        vIf = { expr, line: a.line, col: a.column };
        continue;
      }
      if (lower === "v-else-if") {
        const expr = parseExpr(a.value ?? "", this.diags, a.line, a.column);
        vElseIf = { expr, line: a.line, col: a.column };
        continue;
      }
      if (lower === "v-else") {
        vElse = { line: a.line, col: a.column };
        continue;
      }
      if (lower === "v-for") {
        const m = V_FOR_RE.exec((a.value ?? "").trim());
        if (!m) {
          pushDiag(
            this.diags,
            "INVALID_DIRECTIVE",
            `Invalid v-for syntax "${a.value ?? ""}". Expected "item in list" or "(item, index) in list".`,
            a.line,
            a.column
          );
        } else {
          const itemVar = m[1] ?? m[3];
          const indexVar = m[2] ?? null;
          const iterable = parseExpr(m[4], this.diags, a.line, a.column);
          vFor = { itemVar, indexVar, iterable, line: a.line, col: a.column };
        }
        continue;
      }
      if (lower.startsWith("v-")) {
        if (this.parseExtraDirective(lower, a, extra)) continue;
        const KNOWN_V_DIRECTIVES = [
          "v-if", "v-else-if", "v-else", "v-for", "v-let",
          "v-switch", "v-case", "v-default", "v-paginate",
          "v-form", "v-cache", "v-cache-ttl",
        ];
        const sug = closestMatch(lower, KNOWN_V_DIRECTIVES);
        pushDiag(
          this.diags,
          "INVALID_DIRECTIVE",
          sug
            ? `Unknown directive "${a.name}". Did you mean "${sug}"?`
            : `Unknown directive "${a.name}".`,
          a.line,
          a.column
        );
        continue;
      }
      if (a.name.startsWith(":")) {
        const target = a.name.slice(1).toLowerCase();
        if (!target) {
          pushDiag(this.diags, "SYNTAX_ERROR", "Empty dynamic attribute name ':'.", a.line, a.column);
          continue;
        }
        if (target.startsWith("on")) {
          pushDiag(this.diags, "FORBIDDEN_ATTR", `Inline event attribute ":${target}" is forbidden for strict CSP.`, a.line, a.column);
          continue;
        }
        const expr = parseExpr(a.value ?? "", this.diags, a.line, a.column);
        attrs.push({ name: target, dynamic: true, expr, line: a.line, column: a.column });
        continue;
      }
      if (lower.startsWith("on")) {
        pushDiag(this.diags, "FORBIDDEN_ATTR", `Inline event attribute "${a.name}" is forbidden for strict CSP.`, a.line, a.column);
        continue;
      }
      if (URL_ATTRS.has(lower) && a.value !== null && isDangerousUrlAttr(lower, a.value)) {
        pushDiag(this.diags, "FORBIDDEN_URL", `Dangerous URL in "${a.name}" attribute is forbidden.`, a.line, a.column);
        continue;
      }
      if (a.value !== null && a.value.includes("{{")) {
        const trimmed = a.value.trim();
        const Q = String.fromCharCode(34);
        const hint = trimmed.startsWith("{{") && trimmed.endsWith("}}") && trimmed.indexOf("{{", 2) === -1
          ? ":" + a.name + "=" + Q + trimmed.slice(2, -2).trim() + Q
          : ":" + a.name + "=" + Q + "..." + Q + " with the dynamic parts written as an expression (join literal text with +)";
        pushDiag(
          this.diags,
          "LIQUID_MUSTACHE_IN_ATTR",
          Q + "{{" + Q + " inside the plain attribute " + Q + a.name + Q + " is literal text in Vendiac Solid, not output. Use a dynamic attribute instead: " + hint + ".",
          a.line,
          a.column,
          "warning"
        );
      }
      attrs.push({
        name: a.name,
        dynamic: false,
        value: a.value ?? undefined,
        isBoolean: a.value === null,
        line: a.line,
        column: a.column,
      });
    }
    return { attrs, vIf, vElseIf, vElse, vFor, ...extra };
  }

  /** Parses v-let / v-switch / v-case / v-default / v-paginate / v-form / v-cache / v-cache-ttl. Returns false if not one of them. */
  private parseExtraDirective(lower: string, a: RawAttr, extra: ExtraDirectives): boolean {
    const raw = (a.value ?? "").trim();
    switch (lower) {
      case "v-let": {
        const bindings: { name: string; expr: SolidExpr }[] = [];
        const parts = splitTopLevel(raw, ";").map((x) => x.trim()).filter((x, i, arr) => x.length > 0 || arr.length === 1);
        for (const part of parts) {
          const eq = findAssign(part);
          const name = eq >= 0 ? part.slice(0, eq).trim() : "";
          if (eq < 0 || !LOCAL_NAME_RE.test(name)) {
            pushDiag(this.diags, "INVALID_DIRECTIVE", 'Invalid v-let binding "' + part + '". Expected "name = expression".', a.line, a.column);
            continue;
          }
          if (RESERVED_LOCALS.has(name)) {
            pushDiag(this.diags, "INVALID_DIRECTIVE", 'v-let cannot declare "' + name + '".', a.line, a.column);
            continue;
          }
          const expr = parseExpr(part.slice(eq + 1), this.diags, a.line, a.column);
          bindings.push({ name, expr });
        }
        extra.vLet = { bindings, line: a.line, col: a.column };
        return true;
      }
      case "v-switch":
        extra.vSwitch = { expr: parseExpr(raw, this.diags, a.line, a.column), line: a.line, col: a.column };
        return true;
      case "v-case":
        extra.vCase = { values: parseExprList(raw, this.diags, a.line, a.column), line: a.line, col: a.column };
        return true;
      case "v-default":
        extra.vDefault = { line: a.line, col: a.column };
        return true;
      case "v-paginate": {
        const m = /^([\s\S]+?)\s+by\s+([\s\S]+)$/.exec(raw);
        if (!m) {
          pushDiag(this.diags, "INVALID_DIRECTIVE", 'Invalid v-paginate syntax "' + raw + '". Expected "items by pageSize".', a.line, a.column);
          extra.vPaginate = { items: { kind: "literal", value: null }, size: { kind: "literal", value: 12 }, line: a.line, col: a.column };
          return true;
        }
        extra.vPaginate = {
          items: parseExpr(m[1], this.diags, a.line, a.column),
          size: parseExpr(m[2], this.diags, a.line, a.column),
          line: a.line,
          col: a.column,
        };
        return true;
      }
      case "v-form": {
        let ft = raw;
        if ((ft.startsWith("'") && ft.endsWith("'")) || (ft.startsWith('"') && ft.endsWith('"'))) ft = ft.slice(1, -1);
        ft = ft.trim();
        if (!/^[a-z][a-z0-9_]{0,40}$/.test(ft)) {
          pushDiag(this.diags, "INVALID_DIRECTIVE", 'Invalid v-form type "' + raw + '".', a.line, a.column);
        } else if (!(ft in FORM_TYPES)) {
          pushDiag(this.diags, "INVALID_DIRECTIVE", 'Unknown v-form type "' + ft + '". Known: ' + Object.keys(FORM_TYPES).join(", ") + ".", a.line, a.column, "warning");
        }
        extra.vForm = { formType: ft, line: a.line, col: a.column };
        return true;
      }
      case "v-cache": {
        extra.vCache = { key: parseExpr(raw, this.diags, a.line, a.column), ttl: extra.vCache?.ttl ?? null, line: a.line, col: a.column };
        return true;
      }
      case "v-cache-ttl": {
        const ttl = parseExpr(raw, this.diags, a.line, a.column);
        extra.vCache = { key: extra.vCache?.key ?? { kind: "literal", value: null }, ttl, line: extra.vCache?.line ?? a.line, col: extra.vCache?.col ?? a.column };
        return true;
      }
      default:
        return false;
    }
  }


  private processDirectivesAndImport(rawAttrs: RawAttr[], line: number, col: number) {
    let compName = "";
    const props: { name: string; dynamic: boolean; value?: string; expr?: SolidExpr }[] = [];
    let vIf: { expr: SolidExpr; line: number; col: number } | undefined;
    let vElseIf: { expr: SolidExpr; line: number; col: number } | undefined;
    let vElse: { line: number; col: number } | undefined;
    let vFor: { itemVar: string; indexVar: string | null; iterable: SolidExpr; line: number; col: number } | undefined;

    for (const a of rawAttrs) {
      const lower = a.name.toLowerCase();
      if (lower === "v-if") { vIf = { expr: parseExpr(a.value ?? "", this.diags, a.line, a.column), line: a.line, col: a.column }; continue; }
      if (lower === "v-else-if") { vElseIf = { expr: parseExpr(a.value ?? "", this.diags, a.line, a.column), line: a.line, col: a.column }; continue; }
      if (lower === "v-else") { vElse = { line: a.line, col: a.column }; continue; }
      if (lower === "v-for") {
        const m = V_FOR_RE.exec((a.value ?? "").trim());
        if (!m) pushDiag(this.diags, "INVALID_DIRECTIVE", `Invalid v-for syntax "${a.value ?? ""}".`, a.line, a.column);
        else vFor = { itemVar: m[1] ?? m[3], indexVar: m[2] ?? null, iterable: parseExpr(m[4], this.diags, a.line, a.column), line: a.line, col: a.column };
        continue;
      }
      if (lower.startsWith("v-")) {
        const sug = closestMatch(lower, ["v-if", "v-else-if", "v-else", "v-for"]);
        pushDiag(
          this.diags,
          "INVALID_DIRECTIVE",
          sug ? `Unknown directive "${a.name}" on <v-import>. Did you mean "${sug}"?` : `Unknown directive "${a.name}" on <v-import>.`,
          a.line,
          a.column
        );
        continue;
      }
      if (lower === "name") {
        compName = normalizeComponentName(a.value ?? "");
        continue;
      }
      if (a.name.startsWith(":")) {
        const propName = a.name.slice(1);
        if (!IDENT_RE.test(propName)) {
          pushDiag(this.diags, "SYNTAX_ERROR", `Invalid prop name "${propName}" on <v-import>.`, a.line, a.column);
        } else {
          props.push({ name: propName, dynamic: true, expr: parseExpr(a.value ?? "", this.diags, a.line, a.column) });
        }
        continue;
      }
      if (IDENT_RE.test(a.name)) {
        props.push({ name: a.name, dynamic: false, value: a.value ?? "" });
      }
    }

    if (!compName || !COMPONENT_NAME_RE.test(compName)) {
      pushDiag(this.diags, "INVALID_DIRECTIVE", `<v-import> requires a valid 'name' attribute (got "${compName}").`, line, col);
    }

    const node: SolidNode = { kind: "import", name: compName, props, line, column: col };
    return { vIf, vElseIf, vElse, vFor, node };
  }

  private processDirectivesAndSlot(rawAttrs: RawAttr[], line: number, col: number) {
    let slotName = "default";
    let vIf: { expr: SolidExpr; line: number; col: number } | undefined;
    let vElseIf: { expr: SolidExpr; line: number; col: number } | undefined;
    let vElse: { line: number; col: number } | undefined;
    let vFor: { itemVar: string; indexVar: string | null; iterable: SolidExpr; line: number; col: number } | undefined;

    for (const a of rawAttrs) {
      const lower = a.name.toLowerCase();
      if (lower === "v-if") { vIf = { expr: parseExpr(a.value ?? "", this.diags, a.line, a.column), line: a.line, col: a.column }; continue; }
      if (lower === "v-else-if") { vElseIf = { expr: parseExpr(a.value ?? "", this.diags, a.line, a.column), line: a.line, col: a.column }; continue; }
      if (lower === "v-else") { vElse = { line: a.line, col: a.column }; continue; }
      if (lower === "v-for") {
        const m = V_FOR_RE.exec((a.value ?? "").trim());
        if (!m) pushDiag(this.diags, "INVALID_DIRECTIVE", `Invalid v-for syntax "${a.value ?? ""}".`, a.line, a.column);
        else vFor = { itemVar: m[1] ?? m[3], indexVar: m[2] ?? null, iterable: parseExpr(m[4], this.diags, a.line, a.column), line: a.line, col: a.column };
        continue;
      }
      if (lower.startsWith("v-")) {
        const sug = closestMatch(lower, ["v-if", "v-else-if", "v-else", "v-for"]);
        pushDiag(
          this.diags,
          "INVALID_DIRECTIVE",
          sug ? `Unknown directive "${a.name}" on <v-slot>. Did you mean "${sug}"?` : `Unknown directive "${a.name}" on <v-slot>.`,
          a.line,
          a.column
        );
        continue;
      }
      if (lower === "name") {
        slotName = (a.value ?? "default").trim() || "default";
      }
    }

    const node: SolidNode = { kind: "slot", name: slotName, line, column: col };
    return { vIf, vElseIf, vElse, vFor, node };
  }

  /** Wraps an element node with its v-switch / v-case / v-default / v-paginate / v-form / v-let / v-cache directives. */
  private wrapDirectives(r: ParsedElementRaw, node: SolidNode, withLet: boolean): SolidNode {
    let n = node;
    if (r.vForm && n.kind === "element") {
      n = { kind: "form", formType: r.vForm.formType, body: n, line: r.vForm.line, column: r.vForm.col };
    } else if (r.vForm) {
      n = { kind: "form", formType: r.vForm.formType, body: { kind: "element", tag: "form", attrs: [], children: [n], voidTag: false, line: r.line, column: r.column }, line: r.vForm.line, column: r.vForm.col };
    }
    if (r.vCase) {
      n = { kind: "case", values: r.vCase.values, isDefault: false, body: n, line: r.vCase.line, column: r.vCase.col };
    } else if (r.vDefault) {
      n = { kind: "case", values: [], isDefault: true, body: n, line: r.vDefault.line, column: r.vDefault.col };
    }
    if (r.vSwitch) {
      n = { kind: "switch", expr: r.vSwitch.expr, body: n, line: r.vSwitch.line, column: r.vSwitch.col };
    }
    if (r.vPaginate) {
      n = { kind: "paginate", items: r.vPaginate.items, size: r.vPaginate.size, body: n, line: r.vPaginate.line, column: r.vPaginate.col };
    }
    if (withLet && r.vLet) {
      n = { kind: "let", bindings: r.vLet.bindings, body: n, line: r.vLet.line, column: r.vLet.col };
    }
    if (r.vCache) {
      if (r.vCache.key.kind === "literal" && r.vCache.key.value === null) {
        pushDiag(this.diags, "INVALID_DIRECTIVE", "v-cache-ttl requires v-cache on the same element.", r.vCache.line, r.vCache.col);
      }
      n = { kind: "cache", key: r.vCache.key, ttl: r.vCache.ttl, body: n, line: r.vCache.line, column: r.vCache.col };
    }
    return n;
  }

  private linkIfChains(
    items: Array<{ kind: "other"; node: SolidNode } | { kind: "el"; raw: ParsedElementRaw }>
  ): SolidNode[] {
    const out: SolidNode[] = [];
    let i = 0;

    while (i < items.length) {
      const cur = items[i];
      if (cur.kind === "other") {
        out.push(cur.node);
        i++;
        continue;
      }
      const r = cur.raw;
      // Element with v-for AND v-if: v-for outer, v-if inner
      if (r.vFor) {
        let body: SolidNode = this.wrapDirectives(r, r.node, false);
        if (r.vIf) {
          body = { kind: "ifChain", branches: [{ cond: r.vIf.expr, node: body }] };
        }
        if (r.vLet) body = { kind: "let", bindings: r.vLet.bindings, body, line: r.vLet.line, column: r.vLet.col };
        out.push({
          kind: "for",
          itemVar: r.vFor.itemVar,
          indexVar: r.vFor.indexVar,
          iterable: r.vFor.iterable,
          body,
          line: r.vFor.line,
          column: r.vFor.col,
        });
        i++;
        continue;
      }

      if (r.vElse || r.vElseIf) {
        const lc = r.vElse ?? r.vElseIf!;
        pushDiag(this.diags, "INVALID_DIRECTIVE", "v-else / v-else-if must immediately follow a v-if element.", lc.line, lc.col);
        out.push(this.wrapDirectives(r, r.node, true));
        i++;
        continue;
      }

      if (r.vIf) {
        const branches: { cond: SolidExpr | null; node: SolidNode }[] = [{ cond: r.vIf.expr, node: this.wrapDirectives(r, r.node, false) }];
        const chainLets = r.vLet;
        i++;
        while (i < items.length) {
          // Skip whitespace-only text nodes between v-if and v-else
          let look = i;
          while (look < items.length) {
            const candidate = items[look];
            if (candidate.kind === "other" && candidate.node.kind === "text" && candidate.node.value.trim() === "") {
              look++;
            } else {
              break;
            }
          }
          if (look < items.length && items[look].kind === "el") {
            const nextRaw = (items[look] as { kind: "el"; raw: ParsedElementRaw }).raw;
            if (nextRaw.vElseIf) {
              branches.push({ cond: nextRaw.vElseIf.expr, node: this.wrapDirectives(nextRaw, nextRaw.node, true) });
              i = look + 1;
              continue;
            }
            if (nextRaw.vElse) {
              branches.push({ cond: null, node: this.wrapDirectives(nextRaw, nextRaw.node, true) });
              i = look + 1;
              break;
            }
          }
          break;
        }
        let chain: SolidNode = { kind: "ifChain", branches };
        if (chainLets) chain = { kind: "let", bindings: chainLets.bindings, body: chain, line: chainLets.line, column: chainLets.col };
        out.push(chain);
        continue;
      }

      out.push(this.wrapDirectives(r, r.node, true));
      i++;
    }

    return out;
  }
}

// ============================================================================
// Static validation (roots, filters, schema settings/blocks, components)
// ============================================================================

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let prev = new Array<number>(n + 1);
  let curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }
  return prev[n];
}

function closestMatch(input: string, candidates: Iterable<string>): string | null {
  const low = input.toLowerCase();
  let best: string | null = null;
  let bestDist = Infinity;
  const maxDist = Math.max(2, Math.min(4, Math.floor(input.length / 2) + 1));
  for (const c of candidates) {
    const cl = c.toLowerCase();
    if (cl === low) return c;
    const d = levenshtein(low, cl);
    if (d < bestDist && d <= maxDist) {
      bestDist = d;
      best = c;
    }
  }
  return best;
}

interface SchemaCheckContext {
  hasSchema: boolean;
  strictProperties: boolean;
  extraRoots: ReadonlySet<string>;
  isBlockTemplate: boolean;
  sectionSettings: Set<string>;
  allBlockSettings: Set<string>;
  blockSettingsByType: Map<string, Set<string>>;
  hasBlockSchemas: boolean;
  blockVars: Map<string, string | null>;
  switchBlockVar: string | null;
}

function collectBlockSchemas(
  blocks: readonly SolidSchemaBlock[],
  allSettings: Set<string>,
  byType: Map<string, Set<string>>
): void {
  for (const b of blocks) {
    let typeSet = byType.get(b.type);
    if (!typeSet) {
      typeSet = new Set<string>();
      byType.set(b.type, typeSet);
    }
    for (const s of b.settings ?? []) {
      allSettings.add(s.id);
      typeSet.add(s.id);
    }
    if (Array.isArray(b.blocks) && b.blocks.length > 0) {
      collectBlockSchemas(b.blocks, allSettings, byType);
    }
  }
}

function createSchemaCheckContext(
  schema: SolidSchema | null,
  isBlockTemplate: boolean,
  extraRoots: readonly string[],
  strictProperties = false
): SchemaCheckContext {
  const sectionSettings = new Set<string>();
  const allBlockSettings = new Set<string>();
  const blockSettingsByType = new Map<string, Set<string>>();
  const inferredBlockTemplate = isBlockTemplate || (extraRoots.includes("app") && (schema?.blocks?.length ?? 0) === 0);

  if (schema) {
    for (const s of schema.settings) sectionSettings.add(s.id);
    collectBlockSchemas(schema.blocks, allBlockSettings, blockSettingsByType);
  }
  return {
    hasSchema: schema !== null,
    strictProperties,
    extraRoots: new Set(extraRoots),
    isBlockTemplate: inferredBlockTemplate,
    sectionSettings,
    allBlockSettings,
    blockSettingsByType,
    hasBlockSchemas: (schema?.blocks?.length ?? 0) > 0,
    blockVars: new Map<string, string | null>(),
    switchBlockVar: null,
  };
}

function isBlocksIterable(expr: SolidExpr, blockVars: Map<string, string | null>): boolean {
  if (expr.kind !== "path" || expr.segments.length !== 1 || expr.segments[0] !== "blocks") return false;
  return expr.root === "section" || blockVars.has(expr.root);
}

function extractBlockTypeNarrowing(cond: SolidExpr | null, blockVars: Map<string, string | null>): [string, string] | null {
  if (!cond || cond.kind !== "binary" || cond.op !== "==") return null;
  const check = (a: SolidExpr, b: SolidExpr): [string, string] | null => {
    if (
      a.kind === "path" &&
      a.segments.length === 1 &&
      a.segments[0] === "type" &&
      (blockVars.has(a.root) || a.root === "block") &&
      b.kind === "literal" &&
      typeof b.value === "string"
    ) {
      return [a.root, b.value];
    }
    return null;
  };
  return check(cond.left, cond.right) ?? check(cond.right, cond.left);
}

function validateExpr(
  expr: SolidExpr,
  scope: Set<string>,
  diags: SolidDiagnostic[],
  schemaCtx: SchemaCheckContext
): void {
  switch (expr.kind) {
    case "literal":
      return;
    case "path":
      for (const seg of expr.segments) {
        if (typeof seg !== "string") validateExpr(seg.index, scope, diags, schemaCtx);
        else if (DANGEROUS_KEYS.has(seg)) {
          pushDiag(diags, "FORBIDDEN_PATH", 'Access to "' + seg + '" is forbidden.', expr.line, expr.column);
        }
      }
      if (expr.root === "" && expr.segments.length > 0 && typeof expr.segments[0] !== "string") return;
      if (DANGEROUS_KEYS.has(expr.root)) {
        pushDiag(diags, "FORBIDDEN_PATH", 'Access to "' + expr.root + '" is forbidden.', expr.line, expr.column);
        return;
      }
      if (!scope.has(expr.root)) {
        const sug = closestMatch(expr.root, scope);
        pushDiag(
          diags,
          "UNKNOWN_ROOT",
          sug
            ? `Unknown root namespace "${expr.root}". Did you mean "${sug}"?`
            : `Unknown root namespace "${expr.root}". Allowed roots: ${[...scope].sort().join(", ")}.`,
          expr.line,
          expr.column
        );
        return;
      }
      // Object schema property validation for registered commerce objects
      if (
        expr.segments.length >= 1 &&
        typeof expr.segments[0] === "string" &&
        ALLOWED_ROOT_SET.has(expr.root) &&
        !schemaCtx.extraRoots.has(expr.root)
      ) {
        const prop = expr.segments[0];
        if (!isValidObjectProperty(expr.root, prop)) {
          const sug = suggestObjectProperty(expr.root, prop);
          diags.push({
            severity: schemaCtx.strictProperties ? "error" : "warning",
            code: "UNKNOWN_PROPERTY",
            message: sug
              ? `Unknown property "${expr.root}.${prop}". Did you mean "${expr.root}.${sug}"?`
              : `Unknown property "${expr.root}.${prop}" on commerce object "${expr.root}".`,
            line: expr.line,
            column: expr.column,
          });
        }
      }
            // Strict schema validation for section.settings.<key> and block.settings.<key>
      if (schemaCtx.hasSchema && expr.segments.length >= 2 && expr.segments[0] === "settings" && typeof expr.segments[1] === "string") {
        const key = expr.segments[1];
        if (expr.root === "section" && !schemaCtx.isBlockTemplate) {
          if (!schemaCtx.sectionSettings.has(key)) {
            const sug = closestMatch(key, schemaCtx.sectionSettings);
            pushDiag(
              diags,
              "UNKNOWN_SECTION_SETTING",
              sug
                ? `Unknown section setting "section.settings.${key}" (not in <solid-schema>). Did you mean "${sug}"?`
                : `Unknown section setting "section.settings.${key}" (not defined in <solid-schema>).`,
              expr.line,
              expr.column
            );
          }
        } else if (schemaCtx.isBlockTemplate && expr.root === "block") {
          if (!schemaCtx.sectionSettings.has(key)) {
            const sug = closestMatch(key, schemaCtx.sectionSettings);
            pushDiag(
              diags,
              "UNKNOWN_BLOCK_SETTING",
              sug
                ? `Unknown block setting "block.settings.${key}" (not in <solid-schema>). Did you mean "${sug}"?`
                : `Unknown block setting "block.settings.${key}" (not defined in <solid-schema>).`,
              expr.line,
              expr.column
            );
          }
        } else if (!schemaCtx.isBlockTemplate && (schemaCtx.blockVars.has(expr.root) || (expr.root === "block" && schemaCtx.hasBlockSchemas))) {
          const narrowedType = schemaCtx.blockVars.get(expr.root) ?? null;
          const allowed =
            narrowedType && schemaCtx.blockSettingsByType.has(narrowedType)
              ? schemaCtx.blockSettingsByType.get(narrowedType)!
              : schemaCtx.allBlockSettings;
          if (!allowed.has(key)) {
            const sug = closestMatch(key, allowed);
            const typeNote = narrowedType ? ` for block type "${narrowedType}"` : "";
            pushDiag(
              diags,
              "UNKNOWN_BLOCK_SETTING",
              sug
                ? `Unknown block setting "${expr.root}.settings.${key}"${typeNote} (not in <solid-schema>). Did you mean "${sug}"?`
                : `Unknown block setting "${expr.root}.settings.${key}"${typeNote} (not defined in <solid-schema>).`,
              expr.line,
              expr.column
            );
          }
        }
      }
      return;
    case "unary":
      validateExpr(expr.operand, scope, diags, schemaCtx);
      return;
    case "binary":
      validateExpr(expr.left, scope, diags, schemaCtx);
      validateExpr(expr.right, scope, diags, schemaCtx);
      return;
    case "ternary":
      validateExpr(expr.cond, scope, diags, schemaCtx);
      validateExpr(expr.whenTrue, scope, diags, schemaCtx);
      validateExpr(expr.whenFalse, scope, diags, schemaCtx);
      return;
    case "filter":
      if (expr.named) for (const a of Object.values(expr.named)) validateExpr(a, scope, diags, schemaCtx);
      validateExpr(expr.input, scope, diags, schemaCtx);
      if (!ALLOWED_FILTER_SET.has(expr.name)) {
        const sug = closestMatch(expr.name, ALLOWED_FILTERS);
        pushDiag(
          diags,
          "UNKNOWN_FILTER",
          sug
            ? `Unknown filter "${expr.name}". Did you mean "${sug}"?`
            : `Unknown filter "${expr.name}". Allowed filters: ${ALLOWED_FILTERS.join(", ")}.`,
          expr.line,
          expr.column
        );
      }
      for (const a of expr.args) validateExpr(a, scope, diags, schemaCtx);
      return;
  }
}

function validateNodes(
  nodes: readonly SolidNode[],
  scope: Set<string>,
  diags: SolidDiagnostic[],
  componentsMap: Map<string, string> | null,
  compiledComponents: Record<string, CompiledSolid>,
  importStack: string[],
  schemaCtx: SchemaCheckContext
): void {
  for (const node of nodes) {
    switch (node.kind) {
      case "text":
      case "slot":
        break;
      case "interp":
        validateExpr(node.expr, scope, diags, schemaCtx);
        break;
      case "element":
        for (const a of node.attrs) {
          if (a.dynamic && a.expr) validateExpr(a.expr, scope, diags, schemaCtx);
        }
        validateNodes(node.children, scope, diags, componentsMap, compiledComponents, importStack, schemaCtx);
        break;
      case "ifChain":
        for (const b of node.branches) {
          if (b.cond) validateExpr(b.cond, scope, diags, schemaCtx);
          let branchSchemaCtx = schemaCtx;
          const narrowed = extractBlockTypeNarrowing(b.cond, schemaCtx.blockVars);
          if (narrowed) {
            const nextVars = new Map(schemaCtx.blockVars);
            nextVars.set(narrowed[0], narrowed[1]);
            branchSchemaCtx = { ...schemaCtx, blockVars: nextVars };
          }
          validateNodes([b.node], scope, diags, componentsMap, compiledComponents, importStack, branchSchemaCtx);
        }
        break;
      case "for": {
        validateExpr(node.iterable, scope, diags, schemaCtx);
        const childScope = new Set(scope);
        childScope.add(node.itemVar);
        if (node.indexVar) childScope.add(node.indexVar);
        let childSchemaCtx = schemaCtx;
        if (isBlocksIterable(node.iterable, schemaCtx.blockVars)) {
          const nextVars = new Map(schemaCtx.blockVars);
          nextVars.set(node.itemVar, null);
          childSchemaCtx = { ...schemaCtx, blockVars: nextVars };
        }
        validateNodes([node.body], childScope, diags, componentsMap, compiledComponents, importStack, childSchemaCtx);
        break;
      }
      case "let": {
        const childScope = new Set(scope);
        for (const b of node.bindings) {
          validateExpr(b.expr, childScope, diags, schemaCtx);
          childScope.add(b.name);
        }
        validateNodes([node.body], childScope, diags, componentsMap, compiledComponents, importStack, schemaCtx);
        break;
      }
      case "switch": {
        validateExpr(node.expr, scope, diags, schemaCtx);
        let switchSchemaCtx = schemaCtx;
        if (
          node.expr.kind === "path" &&
          node.expr.segments.length === 1 &&
          node.expr.segments[0] === "type" &&
          (schemaCtx.blockVars.has(node.expr.root) || node.expr.root === "block")
        ) {
          switchSchemaCtx = { ...schemaCtx, switchBlockVar: node.expr.root };
        }
        validateNodes([node.body], scope, diags, componentsMap, compiledComponents, importStack, switchSchemaCtx);
        break;
      }
      case "case": {
        for (const v of node.values) validateExpr(v, scope, diags, schemaCtx);
        let caseSchemaCtx = schemaCtx;
        if (
          schemaCtx.switchBlockVar &&
          !node.isDefault &&
          node.values.length === 1 &&
          node.values[0].kind === "literal" &&
          typeof node.values[0].value === "string"
        ) {
          const nextVars = new Map(schemaCtx.blockVars);
          nextVars.set(schemaCtx.switchBlockVar, node.values[0].value);
          caseSchemaCtx = { ...schemaCtx, blockVars: nextVars };
        }
        validateNodes([node.body], scope, diags, componentsMap, compiledComponents, importStack, caseSchemaCtx);
        break;
      }
      case "paginate": {
        validateExpr(node.items, scope, diags, schemaCtx);
        validateExpr(node.size, scope, diags, schemaCtx);
        const childScope = new Set(scope);
        childScope.add("paginate");
        validateNodes([node.body], childScope, diags, componentsMap, compiledComponents, importStack, schemaCtx);
        break;
      }
      case "form": {
        const childScope = new Set(scope);
        childScope.add("form");
        validateNodes([node.body], childScope, diags, componentsMap, compiledComponents, importStack, schemaCtx);
        break;
      }
      case "cache":
        validateExpr(node.key, scope, diags, schemaCtx);
        if (node.ttl) validateExpr(node.ttl, scope, diags, schemaCtx);
        validateNodes([node.body], scope, diags, componentsMap, compiledComponents, importStack, schemaCtx);
        break;
      case "import": {
        for (const p of node.props) {
          if (p.dynamic && p.expr) validateExpr(p.expr, scope, diags, schemaCtx);
        }
        if (node.name) {
          const compSrc = componentsMap !== null ? componentsMap.get(node.name) : undefined;
          if (compSrc === undefined) {
            pushDiag(
              diags,
              "MISSING_COMPONENT",
              `Component "${node.name}" not found (expected components/${node.name}.solid).`,
              node.line,
              node.column
            );
          } else if (importStack.includes(node.name)) {
            pushDiag(
              diags,
              "IMPORT_CYCLE",
              `Circular <v-import> detected: ${[...importStack, node.name].join(" -> ")}.`,
              node.line,
              node.column
            );
          } else if (importStack.length >= MAX_IMPORT_DEPTH) {
            pushDiag(
              diags,
              "IMPORT_DEPTH",
              `Maximum <v-import> nesting depth (${MAX_IMPORT_DEPTH}) exceeded.`,
              node.line,
              node.column
            );
          } else {
            const propNames = node.props.map((p) => p.name);
            const subRes = compileInternal(compSrc, componentsMap, propNames, [...importStack, node.name], false);
            for (const d of subRes.diagnostics) {
              diags.push({ ...d, message: `[component ${node.name}] ${d.message}` });
            }
            if (subRes.compiled) {
              compiledComponents[node.name] = subRes.compiled;
              for (const [k, v] of Object.entries(subRes.compiled.components)) {
                compiledComponents[k] = v;
              }
            }
          }
        }
        break;
      }
    }
  }
}

function compileInternal(
  source: string,
  componentsMap: Map<string, string> | null,
  extraRoots: readonly string[],
  importStack: string[],
  isBlockTemplate = false,
  strictProperties = false
): CompileResult {
  const extracted = extractSolidSchema(source);
  const diags: SolidDiagnostic[] = [...extracted.diagnostics];
  const parser = new TemplateParser(extracted.template, diags);
  const nodes = parser.parseNodes(null);

  const scope = new Set<string>(ALLOWED_ROOT_SET);
  for (const r of extraRoots) scope.add(r);
  if (extracted.schema?.props) {
    for (const p of extracted.schema.props) scope.add(p);
  }

  const schemaCtx = createSchemaCheckContext(extracted.schema, isBlockTemplate, extraRoots, strictProperties);
  const compiledComponents: Record<string, CompiledSolid> = {};
  validateNodes(nodes, scope, diags, componentsMap, compiledComponents, importStack, schemaCtx);

  // Undo the column offset added by the schema replacement comment on the first content line.
  const shift = extracted.columnShift;
  if (shift) {
    for (let i = extracted.diagnostics.length; i < diags.length; i++) {
      const d = diags[i];
      if (d.line === shift.line && d.column > shift.amount && !d.message.startsWith("[component ")) {
        diags[i] = { ...d, column: d.column - shift.amount };
      }
    }
  }

  const hasErrors = diags.some((d) => d.severity === "error");
  if (hasErrors) {
    return { ok: false, compiled: null, schema: extracted.schema, diagnostics: diags };
  }

  const compiled: CompiledSolid = Object.freeze({
    version: SOLID_LANGUAGE_VERSION,
    hash: fastHash(source),
    nodes: Object.freeze(nodes),
    schema: extracted.schema,
    components: Object.freeze(compiledComponents),
  });

  return { ok: true, compiled, schema: extracted.schema, diagnostics: diags };
}

/** Compiles a .solid template into an immutable, cached AST with full compile-time static validation. */
export function compileSolid(source: string, options: CompileOptions = {}): CompileResult {
  const componentsMap = options.components
    ? new Map(Object.entries(options.components).map(([k, v]) => [normalizeComponentName(k), v]))
    : null;

  const extraRoots = options.extraRoots ?? [];
  let cacheKey = "";
  if (!options.noCache) {
    const compSig = componentsMap
      ? [...componentsMap.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([k, v]) => k + ":" + fastHash(v)).join("|")
      : "";
    cacheKey = fastHash(source) + "::" + fastHash(compSig) + "::" + extraRoots.join(",") + "::" + (options.isBlockTemplate ? "B" : "") + "::" + (options.strictProperties ? "S" : "");
    const cached = COMPILE_CACHE.get(cacheKey);
    if (cached) return cached;
  }

  const res = compileInternal(source, componentsMap, extraRoots, [], options.isBlockTemplate === true, options.strictProperties === true);
  if (!options.noCache && res.ok) {
    if (COMPILE_CACHE.size >= MAX_CACHE_ENTRIES) {
      const oldest = COMPILE_CACHE.keys().next().value;
      if (oldest !== undefined) COMPILE_CACHE.delete(oldest);
    }
    COMPILE_CACHE.set(cacheKey, res);
  }
  return res;
}

/** Validates a .solid template and returns diagnostics + extracted schema without throwing. */
export function validateSolid(source: string, options: CompileOptions = {}): ValidationResult {
  const res = compileSolid(source, options);
  return { ok: res.ok, schema: res.schema, diagnostics: res.diagnostics };
}

/** Clears the in-memory compiled AST cache (useful in tests). */
export function clearSolidCache(): void {
  COMPILE_CACHE.clear();
}
