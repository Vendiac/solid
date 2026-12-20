import { REGISTERED_FILTER_NAMES } from "./filters/registry.js";
import { REGISTERED_OBJECT_NAMES } from "./objects/registry.js";

/** Vendiac Solid 1.0 AST, schema, diagnostic and runtime types. */

export const SOLID_LANGUAGE_VERSION = "1.0";
export const MAX_LOOP_ITERATIONS = 500;
export const MAX_IMPORT_DEPTH = 8;

export const ALLOWED_ROOTS: readonly string[] = REGISTERED_OBJECT_NAMES;

/** Commerce / runtime context objects a theme can read (140 Liquid-compatible + 49 Vendiac-native = 189 objects). */
export const COMMERCE_OBJECTS: readonly string[] = REGISTERED_OBJECT_NAMES;

export const ALLOWED_FILTERS: readonly string[] = REGISTERED_FILTER_NAMES;

/** HTML-native directives (attribute form). */
export const SOLID_DIRECTIVES: readonly string[] = Object.freeze([
  "v-if",
  "v-else-if",
  "v-else",
  "v-for",
  "v-let",
  "v-switch",
  "v-case",
  "v-default",
  "v-paginate",
  "v-form",
  "v-cache",
  "v-cache-ttl",
]);

/** Structural tags. */
export const SOLID_TAGS: readonly string[] = Object.freeze(["v-import", "v-slot", "solid-schema", "v-fragment"]);

/** Expression operators. */
export const SOLID_OPERATORS: readonly string[] = Object.freeze([
  "==", "!=", "<", "<=", ">", ">=", "&&", "||", "!",
  "+", "-", "*", "/", "%", "?:", "??", "in", "[]",
]);

export const ALLOWED_SCHEMA_TYPES = [
  // Original 13
  "text",
  "textarea",
  "number",
  "range",
  "checkbox",
  "color",
  "image",
  "url",
  "select",
  "product",
  "collection",
  "image_picker",
  "richtext",
  // Vendiac Solid 1.0 additions (24 total)
  "font_picker",
  "video",
  "video_url",
  "html",
  "header",
  "paragraph",
  "blog",
  "article",
  "page",
  "link_list",
  "color_scheme",
] as const;

/** Theme Editor control each setting type renders as (standard theme-editor inspector controls). */
export const SCHEMA_EDITOR_CONTROLS: Readonly<Record<SolidSettingType, string>> = Object.freeze({
  text: "text",
  textarea: "textarea",
  richtext: "richtext",
  number: "number",
  range: "range",
  checkbox: "checkbox",
  color: "color",
  image: "image_picker",
  image_picker: "image_picker",
  url: "url",
  select: "select",
  product: "product",
  collection: "collection",
  font_picker: "font_picker",
  video: "video_picker",
  video_url: "video_url",
  html: "html",
  header: "header",
  paragraph: "paragraph",
  blog: "blog",
  article: "article",
  page: "page",
  link_list: "link_list",
  color_scheme: "color_scheme",
});

export type SolidSettingType = (typeof ALLOWED_SCHEMA_TYPES)[number];

export interface SolidDiagnostic {
  severity: "error" | "warning";
  code: string;
  message: string;
  line: number;
  column: number;
}

export interface SolidSchemaSelectOption {
  value: string;
  label: string;
}

export interface SolidSchemaSetting {
  id: string;
  type: SolidSettingType;
  label: string;
  /** Optional help text shown under the Theme Editor control. */
  info?: string;
  default?: unknown;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  placeholder?: string;
  options?: SolidSchemaSelectOption[];
  /** Sidebar-only settings (header / paragraph) carry their text in `content`. */
  content?: string;
}

export interface SolidSchemaBlock {
  type: string;
  name?: string;
  limit?: number;
  settings?: SolidSchemaSetting[];
  /** Nested repeatable blocks (blocks inside blocks). */
  blocks?: SolidSchemaBlock[];
}

export interface SolidSchemaPreset {
  name: string;
  category?: string;
  settings?: Record<string, unknown>;
  blocks?: unknown[];
}

export interface SolidSchemaTemplateTarget {
  templates?: string[];
  groups?: string[];
}

export interface SolidSchema {
  name: string;
  category?: string;
  settings: SolidSchemaSetting[];
  blocks: SolidSchemaBlock[];
  props?: string[];
  max_blocks?: number;
  presets?: SolidSchemaPreset[];
  enabled_on?: SolidSchemaTemplateTarget;
  disabled_on?: SolidSchemaTemplateTarget;
  tag?: string;
  class?: string;
  limit?: number;
}

/** One segment of a dotted / bracketed path: a static key or a dynamic `[expr]` index. */
export type SolidPathSegment = string | { index: SolidExpr };

export type SolidBinaryOp =
  | "==" | "!=" | "<" | "<=" | ">" | ">=" | "&&" | "||"
  | "+" | "-" | "*" | "/" | "%" | "??" | "in";

export type SolidExpr =
  | { kind: "literal"; value: string | number | boolean | null }
  | { kind: "path"; root: string; segments: SolidPathSegment[]; line: number; column: number }
  | { kind: "unary"; op: "!" | "-"; operand: SolidExpr }
  | { kind: "binary"; op: SolidBinaryOp; left: SolidExpr; right: SolidExpr }
  | { kind: "ternary"; cond: SolidExpr; whenTrue: SolidExpr; whenFalse: SolidExpr }
  | {
      kind: "filter";
      input: SolidExpr;
      name: string;
      args: SolidExpr[];
      /** Named arguments, e.g. `image_url: width: 800`. */
      named?: Record<string, SolidExpr>;
      line: number;
      column: number;
    };

export interface SolidAttr {
  name: string;
  dynamic: boolean;
  value?: string;
  expr?: SolidExpr;
  isBoolean?: boolean;
  line: number;
  column: number;
}

export type SolidNode =
  | { kind: "text"; value: string }
  | { kind: "interp"; expr: SolidExpr; line: number; column: number }
  | {
      kind: "element";
      tag: string;
      attrs: SolidAttr[];
      children: SolidNode[];
      voidTag: boolean;
      line: number;
      column: number;
      /** v-switch="expr" on this element. */
      switchExpr?: SolidExpr;
      /** v-paginate="items by size" on this element. */
      paginate?: { items: SolidExpr; size: SolidExpr };
      /** v-form="type" on this element. */
      form?: string;
      /** v-cache="key" (+ optional v-cache-ttl). */
      cache?: { key: SolidExpr; ttl: SolidExpr | null };
      /** True when this element is a <v-fragment> (children rendered, no wrapper tag). */
      fragment?: boolean;
    }
  | { kind: "ifChain"; branches: { cond: SolidExpr | null; node: SolidNode }[] }
  | { kind: "for"; itemVar: string; indexVar: string | null; iterable: SolidExpr; body: SolidNode; line: number; column: number }
  | { kind: "import"; name: string; props: { name: string; dynamic: boolean; value?: string; expr?: SolidExpr }[]; line: number; column: number }
  | { kind: "slot"; name: string; line: number; column: number }
  | { kind: "let"; bindings: { name: string; expr: SolidExpr }[]; body: SolidNode; line: number; column: number }
  | { kind: "switch"; expr: SolidExpr; body: SolidNode; line: number; column: number }
  | { kind: "case"; values: SolidExpr[]; isDefault: boolean; body: SolidNode; line: number; column: number }
  | { kind: "paginate"; items: SolidExpr; size: SolidExpr; body: SolidNode; line: number; column: number }
  | { kind: "form"; formType: string; body: Extract<SolidNode, { kind: "element" }>; line: number; column: number }
  | { kind: "cache"; key: SolidExpr; ttl: SolidExpr | null; body: SolidNode; line: number; column: number };

export interface CompiledSolid {
  readonly version: string;
  readonly hash: string;
  readonly nodes: readonly SolidNode[];
  readonly schema: SolidSchema | null;
  readonly components: Readonly<Record<string, CompiledSolid>>;
}

export interface CompileOptions {
  /** Map of component name (e.g. "product-card" or "components/product-card.solid") to source. */
  components?: Record<string, string>;
  /** Extra root identifiers allowed (e.g. props passed into a component). */
  extraRoots?: readonly string[];
  /** Bypass compile cache when true. */
  noCache?: boolean;
  /** True when compiling a standalone blocks/*.solid template (validates block.settings against schema.settings). */
  isBlockTemplate?: boolean;
  /** When true, UNKNOWN_PROPERTY diagnostics on closed commerce objects fail compilation as errors instead of warnings. */
  strictProperties?: boolean;
}

export interface CompileResult {
  ok: boolean;
  compiled: CompiledSolid | null;
  schema: SolidSchema | null;
  diagnostics: SolidDiagnostic[];
}

export interface ValidationResult {
  ok: boolean;
  schema: SolidSchema | null;
  diagnostics: SolidDiagnostic[];
}

/** A registered third-party app block: raw HTML and/or a `.solid` fragment rendered with `block.settings`. */
export interface SolidAppBlockDefinition {
  appId: string;
  blockHandle: string;
  /** Slot that receives this block, e.g. "app-blocks" or "product-after-price". Default "app-blocks". */
  target?: string;
  /** Raw HTML fragment (sanitized and confined to the block wrapper). */
  html?: string;
  /** `.solid` fragment compiled and rendered with `block` = { app_id, handle, id, settings }. */
  template?: string;
  settings?: Record<string, unknown>;
  /** Optional `<solid-schema>`-style settings that type and default `settings`. */
  schema?: SolidSchema | null;
  enabled?: boolean;
  order?: number;
}

export type AppBlockInput = string | { id?: string; html: string } | SolidAppBlockDefinition;

/** Minimal cache interface accepted by the v-cache fragment directive (Map or LRU). */
export interface SolidFragmentCache {
  get(key: string): { html: string; expires: number } | string | undefined;
  set(key: string, value: { html: string; expires: number }): unknown;
}

/** A theme block instance from a JSON template (`blocks` + `block_order`). */
export interface SolidThemeBlockInstance {
  id?: string;
  type: string;
  settings?: Record<string, unknown>;
  blocks?: Record<string, SolidThemeBlockInstance> | SolidThemeBlockInstance[];
  block_order?: string[];
  disabled?: boolean;
}

export interface SolidJsonSectionInstance {
  type: string;
  settings?: Record<string, unknown>;
  blocks?: Record<string, SolidThemeBlockInstance>;
  block_order?: string[];
  disabled?: boolean;
  custom_css?: string[];
}

export interface SolidJsonTemplate {
  layout?: string | false;
  sections: Record<string, SolidJsonSectionInstance>;
  order: string[];
  wrapper?: string;
}

export interface RenderContext {
  store?: Record<string, unknown>;
  shop?: Record<string, unknown>;
  settings?: Record<string, unknown>;
  product?: Record<string, unknown> | null;
  collection?: Record<string, unknown> | null;
  collections?: unknown[];
  products?: unknown[];
  cart?: Record<string, unknown>;
  customer?: Record<string, unknown> | null;
  page?: Record<string, unknown>;
  section?: { id?: string; settings?: Record<string, unknown>; blocks?: unknown; [key: string]: unknown };
  block?: Record<string, unknown>;
  request?: Record<string, unknown>;
  search?: Record<string, unknown>;
  metafields?: Record<string, unknown>;
  metaobjects?: Record<string, unknown>;
  localization?: Record<string, unknown>;
  markets?: unknown;
  recommendations?: Record<string, unknown>;
  routes?: Record<string, unknown>;
  theme?: Record<string, unknown>;
  blogs?: Record<string, unknown> | unknown[];
  articles?: unknown[];
  blog?: Record<string, unknown>;
  article?: Record<string, unknown>;
  pages?: unknown;
  linklists?: Record<string, unknown>;
  template?: Record<string, unknown> | string;
  form?: Record<string, unknown>;
  paginate?: Record<string, unknown>;
  /** Active locale code, e.g. "en" or "fr". */
  locale?: string;
  /** Translation dictionaries: { en: {...}, fr: {...} } (or a flat dictionary for the active locale). */
  locales?: Record<string, unknown>;
  /** CSRF token written into v-form hidden inputs when provided. */
  csrfToken?: string;
  /** Fragment cache used by v-cache. */
  cache?: SolidFragmentCache | Map<string, unknown>;
  /** Named slots, e.g. { "app-blocks": ["<div>...</div>"] }. */
  slots?: Record<string, AppBlockInput | AppBlockInput[]>;
  /** Convenience shorthand for slots["app-blocks"]. */
  appBlocks?: AppBlockInput[];
  /** Registered third-party app blocks routed to `<v-slot>` targets by `target`. */
  registeredAppBlocks?: SolidAppBlockDefinition[];
  /** Trusted theme HTML placed at a <v-slot> before app blocks (layout "content" slot). Never app input. */
  trustedSlots?: Record<string, string>;
  /** Saved merchant settings keyed by section file path, applied to imported sections/*.solid. */
  fileSettings?: Record<string, Record<string, unknown>>;
  /** Optional extra component sources if not pre-compiled into CompiledSolid. */
  components?: Record<string, CompiledSolid | string>;
  [key: string]: unknown;
}
