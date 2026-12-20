/** Vendiac Solid 1.0 <solid-schema> settings: typed defaults, merchant value validation and Theme Editor descriptors. */

import { extractSolidSchema } from "./solid-compiler.js";
import {
  SCHEMA_EDITOR_CONTROLS,
  type SolidSchema,
  type SolidSchemaSetting,
  type SolidSettingType,
} from "./solid-types.js";

export interface SolidSettingIssue {
  id: string;
  code: "unknown_setting" | "invalid_type" | "out_of_range" | "invalid_option" | "invalid_color" | "invalid_url" | "too_long";
  message: string;
}

export interface SolidResolvedSettings {
  /** Every schema setting id mapped to a valid typed value (merchant value, else default, else type fallback). */
  values: Record<string, unknown>;
  issues: SolidSettingIssue[];
}

export interface SolidEditorSetting {
  id: string;
  type: SolidSettingType;
  control: string;
  label: string;
  info?: string;
  default: unknown;
  value: unknown;
  min?: number;
  max?: number;
  step?: number;
  options?: { value: string; label: string }[];
}

export interface SolidEditorSection {
  file: string;
  name: string;
  category?: string;
  accepts_app_blocks: boolean;
  settings: SolidEditorSetting[];
}

const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const MAX_TEXT = 1000;
const MAX_LONG_TEXT = 20000;
const MAX_URL = 2048;

function isDangerous(raw: string): boolean {
  const cleaned = raw.replace(/[\u0000-\u0020\u007f]+/g, "").toLowerCase();
  return (
    cleaned.startsWith("javascript:") ||
    cleaned.startsWith("vbscript:") ||
    cleaned.startsWith("data:text/html") ||
    cleaned.startsWith("data:application/xhtml")
  );
}

function safeUrl(raw: string): boolean {
  if (raw.length > MAX_URL) return false;
  if (isDangerous(raw)) return false;
  if (/[\u0000-\u001f<>"']/.test(raw)) return false;
  if (/^data:/i.test(raw.trim()) && !/^data:image\/(png|jpe?g|webp|gif|avif);/i.test(raw.trim())) return false;
  return true;
}

/** Type fallback when neither a merchant value nor a schema default exists. */
export function solidSettingFallback(s: SolidSchemaSetting): unknown {
  switch (s.type) {
    case "checkbox":
      return false;
    case "number":
    case "range":
      return typeof s.min === "number" ? s.min : 0;
    case "select":
      return s.options && s.options.length > 0 ? s.options[0].value : "";
    case "font_picker":
      return "inter_n4";
    default:
      return "";
  }
}

/** Validates one merchant value against its setting definition. Returns the coerced value or an issue. */
export function validateSolidSettingValue(
  s: SolidSchemaSetting,
  raw: unknown
): { ok: true; value: unknown } | { ok: false; issue: SolidSettingIssue } {
  const bad = (code: SolidSettingIssue["code"], message: string) => ({ ok: false as const, issue: { id: s.id, code, message } });
  switch (s.type) {
    case "text":
    case "textarea":
    case "richtext": {
      if (typeof raw !== "string") return bad("invalid_type", `"${s.id}" must be text.`);
      const max = s.type === "text" ? MAX_TEXT : MAX_LONG_TEXT;
      if (raw.length > max) return bad("too_long", `"${s.id}" is longer than ${max} characters.`);
      return { ok: true, value: raw.replace(/\u0000/g, "") };
    }
    case "checkbox": {
      if (typeof raw === "boolean") return { ok: true, value: raw };
      if (raw === "true" || raw === "false") return { ok: true, value: raw === "true" };
      return bad("invalid_type", `"${s.id}" must be true or false.`);
    }
    case "number":
    case "range": {
      const n = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN;
      if (!Number.isFinite(n)) return bad("invalid_type", `"${s.id}" must be a number.`);
      let v = n;
      if (typeof s.min === "number" && v < s.min) {
        if (s.type === "range") return bad("out_of_range", `"${s.id}" must be at least ${s.min}.`);
        v = s.min;
      }
      if (typeof s.max === "number" && v > s.max) {
        if (s.type === "range") return bad("out_of_range", `"${s.id}" must be at most ${s.max}.`);
        v = s.max;
      }
      return { ok: true, value: v };
    }
    case "color": {
      if (typeof raw !== "string") return bad("invalid_type", `"${s.id}" must be a colour.`);
      const v = raw.trim();
      if (v === "") return { ok: true, value: "" };
      if (!HEX_COLOR_RE.test(v)) return bad("invalid_color", `"${s.id}" must be a hex colour like #1a1a1a.`);
      return { ok: true, value: v.toLowerCase() };
    }
    case "url":
    case "image":
    case "image_picker": {
      if (typeof raw !== "string") return bad("invalid_type", `"${s.id}" must be a URL or media reference.`);
      const v = raw.trim();
      if (!safeUrl(v)) return bad("invalid_url", `"${s.id}" must be a safe URL.`);
      return { ok: true, value: v };
    }
    case "select": {
      if (typeof raw !== "string" && typeof raw !== "number") return bad("invalid_type", `"${s.id}" must be one of its options.`);
      const v = String(raw);
      if (s.options && s.options.length > 0 && !s.options.some((o) => o.value === v)) {
        return bad("invalid_option", `"${s.id}" must be one of: ${s.options.map((o) => o.value).join(", ")}.`);
      }
      return { ok: true, value: v };
    }
    case "video_url":
    case "video": {
      if (typeof raw !== "string") return bad("invalid_url", '"' + s.id + '" must be a URL or media reference.');
      const v = raw.trim();
      if (!safeUrl(v)) return bad("invalid_url", '"' + s.id + '" must be a safe URL.');
      return { ok: true, value: v };
    }
    case "html": {
      if (typeof raw !== "string") return bad("invalid_type", '"' + s.id + '" must be HTML text.');
      if (raw.length > MAX_LONG_TEXT) return bad("too_long", '"' + s.id + '" is longer than ' + MAX_LONG_TEXT + ' characters.');
      return { ok: true, value: raw.replace(/\u0000/g, "") };
    }
    case "header":
    case "paragraph":
      return { ok: true, value: "" };
    case "font_picker":
    case "blog":
    case "article":
    case "page":
    case "link_list":
    case "color_scheme":
    case "product":
    case "collection": {
      if (typeof raw !== "string" && typeof raw !== "number") return bad("invalid_type", `"${s.id}" must be an id or handle.`);
      const v = String(raw).trim();
      if (v.length > 200 || /[<>"'\s]/.test(v)) return bad("invalid_type", `"${s.id}" must be an id or handle.`);
      return { ok: true, value: v };
    }
    default:
      return bad("invalid_type", `"${s.id}" has an unsupported type.`);
  }
}

/** Checks a schema default; returns a diagnostic message when the default is not valid for its type. */
export function checkSolidSettingDefault(s: SolidSchemaSetting): string | null {
  if (typeof s.min === "number" && typeof s.max === "number" && s.min > s.max) {
    return `Schema setting "${s.id}" has min greater than max.`;
  }
  if (s.default === undefined) return null;
  const r = validateSolidSettingValue(s, s.default);
  if (!r.ok) {
    const valStr = JSON.stringify(s.default);
    const prefix = `"${s.id}" `;
    const detail = r.issue.message.startsWith(prefix) ? r.issue.message.slice(prefix.length) : r.issue.message;
    return `Setting "${s.id}" default ${valStr} ${detail}`;
  }
  return null;
}

/** Merges schema defaults with merchant values; invalid merchant values fall back and are reported. */
export function resolveSolidSettings(
  schema: SolidSchema | null,
  merchant: Record<string, unknown> | null | undefined
): SolidResolvedSettings {
  const values: Record<string, unknown> = {};
  const issues: SolidSettingIssue[] = [];
  if (!schema) return { values, issues };
  const given = merchant && typeof merchant === "object" ? merchant : {};
  const known = new Set(schema.settings.map((s) => s.id));
  for (const k of Object.keys(given)) {
    if (!known.has(k)) issues.push({ id: k, code: "unknown_setting", message: `"${k}" is not a setting of "${schema.name}".` });
  }
  for (const s of schema.settings) {
    let value: unknown = solidSettingFallback(s);
    if (s.default !== undefined) {
      const d = validateSolidSettingValue(s, s.default);
      if (d.ok) value = d.value;
    }
    if (Object.prototype.hasOwnProperty.call(given, s.id) && given[s.id] !== null && given[s.id] !== undefined) {
      const r = validateSolidSettingValue(s, given[s.id]);
      if (r.ok) value = r.value;
      else issues.push(r.issue);
    }
    values[s.id] = value;
  }
  return { values, issues };
}

/** Builds the Theme Editor descriptor for one `.solid` section file. */
export function describeSolidSchema(
  file: string,
  source: string,
  merchant?: Record<string, unknown> | null
): {
  section: SolidEditorSection | null;
  diagnostics: { code: string; message: string; line: number; column: number }[];
  hasSchema: boolean;
} {
  const ex = extractSolidSchema(source);
  const diagnostics = ex.diagnostics.map((d) => ({ code: d.code, message: d.message, line: d.line, column: d.column }));
  if (!ex.schema) return { section: null, diagnostics, hasSchema: /<solid-schema\b/i.test(source) };
  const resolved = resolveSolidSettings(ex.schema, merchant);
  const accepts =
    /<v-slot\b[^>]*\bname\s*=\s*["']?app-blocks\b/i.test(ex.template) || ex.schema.blocks.some((b) => b.type === "@app");
  const settings: SolidEditorSetting[] = ex.schema.settings.map((s) => {
    const out: SolidEditorSetting = {
      id: s.id,
      type: s.type,
      control: SCHEMA_EDITOR_CONTROLS[s.type] ?? "text",
      label: s.label,
      default: s.default !== undefined ? s.default : solidSettingFallback(s),
      value: resolved.values[s.id],
    };
    if (s.info) out.info = s.info;
    if (typeof s.min === "number") out.min = s.min;
    if (typeof s.max === "number") out.max = s.max;
    if (typeof s.step === "number") out.step = s.step;
    if (s.options && s.options.length > 0) out.options = s.options.map((o) => ({ value: o.value, label: o.label }));
    return out;
  });
  const section: SolidEditorSection = { file, name: ex.schema.name, accepts_app_blocks: accepts, settings };
  if (ex.schema.category) section.category = ex.schema.category;
  return { section, diagnostics, hasSchema: true };
}
