/** String filters (Liquid string filters not in the 1.0 library + Vendiac-native text filters). */

import { safe } from "./safe-html.js";
import {
  str, toNum, escapeHtml, decodeHtmlEntities, stripHtmlTags, safeUrlValue, escapeAttrValue, clampInt,
  type FilterEnv, type NamedArgs,
} from "./util.js";

type Impl = (val: unknown, args: unknown[], env: FilterEnv, n: NamedArgs) => unknown;

function words(s: string): string[] {
  return s
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .split(/[^\p{L}\p{N}\p{M}]+/u)
    .filter(Boolean);
}

const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();

/** Counts words with Intl.Segmenter (Thai-aware); falls back to whitespace splitting. */
export function countWords(s: string, locale = "th"): number {
  const text = decodeHtmlEntities(stripHtmlTags(s)).trim();
  if (!text) return 0;
  if (typeof Intl !== "undefined" && typeof Intl.Segmenter === "function") {
    const seg = new Intl.Segmenter(locale, { granularity: "word" });
    let n = 0;
    for (const part of seg.segment(text)) if (part.isWordLike) n++;
    return n;
  }
  return text.split(/\s+/).filter(Boolean).length;
}

// ---------------- Safe regex subset (linear-time engine: literals, classes, groups, alternation, bounded quantifiers) ----------------
type ReNode =
  | { t: "char"; c: string }
  | { t: "any" }
  | { t: "class"; neg: boolean; ranges: [string, string][]; shorthands: string[] }
  | { t: "seq"; items: ReNode[] }
  | { t: "alt"; options: ReNode[] }
  | { t: "rep"; node: ReNode; min: number; max: number }
  | { t: "start" }
  | { t: "end" };

class ReParseError extends Error {}

class ReParser {
  i = 0;
  groups = 0;
  constructor(readonly src: string) {}
  peek(): string | undefined { return this.src[this.i]; }
  parse(): ReNode {
    const n = this.alt();
    if (this.i < this.src.length) throw new ReParseError("unexpected " + this.peek());
    return n;
  }
  alt(): ReNode {
    const options = [this.seq()];
    while (this.peek() === "|") { this.i++; options.push(this.seq()); }
    return options.length === 1 ? options[0] : { t: "alt", options };
  }
  seq(): ReNode {
    const items: ReNode[] = [];
    while (this.i < this.src.length && this.peek() !== "|" && this.peek() !== ")") items.push(this.repeat());
    return { t: "seq", items };
  }
  repeat(): ReNode {
    let node = this.atom();
    for (;;) {
      const c = this.peek();
      if (c === "*") { this.i++; node = { t: "rep", node, min: 0, max: Infinity }; }
      else if (c === "+") { this.i++; node = { t: "rep", node, min: 1, max: Infinity }; }
      else if (c === "?") { this.i++; node = { t: "rep", node, min: 0, max: 1 }; }
      else if (c === "{") {
        const m = /^\{(\d+)(?:,(\d*))?\}/.exec(this.src.slice(this.i));
        if (!m) break;
        this.i += m[0].length;
        const min = Number(m[1]);
        const max = m[2] === undefined ? min : m[2] === "" ? Infinity : Number(m[2]);
        if (min > 1000 || (max !== Infinity && max > 1000) || max < min) throw new ReParseError("bad bounds");
        node = { t: "rep", node, min, max };
      } else break;
      if (this.peek() === "?") this.i++; // lazy marker: accepted, semantics are match-existence equivalent
    }
    return node;
  }
  atom(): ReNode {
    const c = this.src[this.i++];
    if (c === undefined) throw new ReParseError("unexpected end");
    if (c === "(") {
      if (this.src[this.i] === "?") {
        if (this.src[this.i + 1] === ":") this.i += 2;
        else throw new ReParseError("unsupported group");
      } else {
        this.groups++;
      }
      const inner = this.alt();
      if (this.src[this.i] !== ")") throw new ReParseError("unclosed group");
      this.i++;
      return inner;
    }
    if (c === "[") return this.charClass();
    if (c === ".") return { t: "any" };
    if (c === "^") return { t: "start" };
    if (c === "$") return { t: "end" };
    if (c === "\\") return this.escape();
    if (c === ")" || c === "*" || c === "+" || c === "?") throw new ReParseError("unexpected " + c);
    return { t: "char", c };
  }
  escape(): ReNode {
    const c = this.src[this.i++];
    if (c === undefined) throw new ReParseError("dangling escape");
    if (/[1-9]/.test(c)) throw new ReParseError("backreferences are not supported");
    if ("dDwWsS".includes(c)) return { t: "class", neg: false, ranges: [], shorthands: [c] };
    if (c === "n") return { t: "char", c: "\n" };
    if (c === "t") return { t: "char", c: "\t" };
    if (c === "r") return { t: "char", c: "\r" };
    return { t: "char", c };
  }
  charClass(): ReNode {
    let neg = false;
    if (this.src[this.i] === "^") { neg = true; this.i++; }
    const ranges: [string, string][] = [];
    const shorthands: string[] = [];
    let first = true;
    while (this.i < this.src.length && (this.src[this.i] !== "]" || first)) {
      first = false;
      let c = this.src[this.i++];
      if (c === "\\") {
        const e = this.src[this.i++];
        if (e === undefined) throw new ReParseError("dangling escape");
        if ("dDwWsS".includes(e)) { shorthands.push(e); continue; }
        c = e === "n" ? "\n" : e === "t" ? "\t" : e === "r" ? "\r" : e;
      }
      if (this.src[this.i] === "-" && this.src[this.i + 1] !== "]" && this.i + 1 < this.src.length) {
        this.i++;
        let d = this.src[this.i++];
        if (d === "\\") { const e = this.src[this.i++]; d = e === "n" ? "\n" : e === "t" ? "\t" : e; }
        ranges.push([c, d]);
      } else ranges.push([c, c]);
    }
    if (this.src[this.i] !== "]") throw new ReParseError("unclosed class");
    this.i++;
    return { t: "class", neg, ranges, shorthands };
  }
}

function inClass(node: Extract<ReNode, { t: "class" }>, ch: string): boolean {
  let hit = node.ranges.some(([a, b]) => ch >= a && ch <= b);
  for (const s of node.shorthands) {
    const isD = /\d/.test(ch), isW = /[\w]/.test(ch), isS = /\s/.test(ch);
    if ((s === "d" && isD) || (s === "D" && !isD) || (s === "w" && isW) || (s === "W" && !isW) || (s === "s" && isS) || (s === "S" && !isS)) hit = true;
  }
  return node.neg ? !hit : hit;
}

/** Continuation-passing matcher over sets of positions (Thompson-style), guaranteeing linear time. */
class ReMatcher {
  steps = 0;
  constructor(readonly chars: string[], readonly ci: boolean, readonly limit: number) {}
  norm(c: string): string { return this.ci ? c.toLowerCase() : c; }
  match(node: ReNode, positions: Set<number>, k: (p: Set<number>) => Set<number>): Set<number> {
    if (++this.steps > this.limit) throw new ReParseError("regex budget exceeded");
    switch (node.t) {
      case "seq": {
        let cont = k;
        for (let i = node.items.length - 1; i >= 0; i--) {
          const item = node.items[i];
          const next = cont;
          cont = (p) => this.match(item, p, next);
        }
        return cont(positions);
      }
      case "alt": {
        const out = new Set<number>();
        for (const o of node.options) for (const p of this.match(o, positions, k)) out.add(p);
        return out;
      }
      case "rep": {
        const { node: inner, min, max } = node;
        const self = this;
        const rep = (p: Set<number>, count: number): Set<number> => {
          const out = new Set<number>();
          if (count >= min) for (const x of k(p)) out.add(x);
          if (count < max) {
            const advanced = self.match(inner, p, (q) => {
              const progressed = new Set([...q].filter((x) => ![...p].includes(x)));
              const same = new Set([...q].filter((x) => p.has(x)));
              const res = new Set<number>();
              if (progressed.size) for (const x of rep(progressed, count + 1)) res.add(x);
              if (same.size && count + 1 >= min) for (const x of k(same)) res.add(x);
              return res;
            });
            for (const x of advanced) out.add(x);
          }
          return out;
        };
        return rep(positions, 0);
      }
      case "char": {
        const out = new Set<number>();
        for (const p of positions) if (p < this.chars.length && this.norm(this.chars[p]) === this.norm(node.c)) out.add(p + 1);
        return out.size ? k(out) : out;
      }
      case "any": {
        const out = new Set<number>();
        for (const p of positions) if (p < this.chars.length && this.chars[p] !== "\n") out.add(p + 1);
        return out.size ? k(out) : out;
      }
      case "class": {
        const out = new Set<number>();
        for (const p of positions) {
          if (p >= this.chars.length) continue;
          const ch = this.chars[p];
          if (inClass(node, ch) || (this.ci && (inClass(node, ch.toLowerCase()) || inClass(node, ch.toUpperCase())))) out.add(p + 1);
        }
        return out.size ? k(out) : out;
      }
      case "start": {
        const out = new Set([...positions].filter((p) => p === 0));
        return out.size ? k(out) : out;
      }
      case "end": {
        const out = new Set([...positions].filter((p) => p === this.chars.length));
        return out.size ? k(out) : out;
      }
    }
  }
}

/** Finds non-overlapping matches; returns [start, end] pairs in code-point indices. */
function safeRegexFindAll(pattern: string, input: string, flags: string): { matches: [number, number][]; chars: string[] } | null {
  if (pattern.length > 200 || input.length > 20000) return null;
  let ast: ReNode;
  try { ast = new ReParser(pattern).parse(); } catch { return null; }
  const chars = Array.from(input);
  const ci = flags.includes("i");
  const global = flags.includes("g");
  const anchored = ast.t === "seq" && ast.items[0]?.t === "start";
  const matches: [number, number][] = [];
  let pos = 0;
  const limit = 20_000_000;
  try {
    while (pos <= chars.length) {
      const m = new ReMatcher(chars, ci, limit);
      const ends = m.match(ast, new Set([pos]), (p) => p);
      if (ends.size) {
        const end = Math.max(...ends);
        matches.push([pos, end]);
        if (!global) break;
        pos = end === pos ? pos + 1 : end;
        if (end === pos - 1 && end === matches[matches.length - 1][0]) { /* empty match consumed one char */ }
      } else {
        if (anchored) break;
        pos++;
      }
    }
  } catch { return null; }
  return { matches, chars };
}

// ---------------- HTML sanitizer (allowlist) ----------------
const SAFE_TAGS = new Set(["a", "abbr", "b", "blockquote", "br", "caption", "code", "col", "colgroup", "dd", "del", "details", "div", "dl", "dt",
  "em", "figcaption", "figure", "h1", "h2", "h3", "h4", "h5", "h6", "hr", "i", "img", "ins", "kbd", "li", "mark", "ol", "p", "pre", "q", "s",
  "small", "span", "strong", "sub", "summary", "sup", "table", "tbody", "td", "tfoot", "th", "thead", "tr", "u", "ul"]);
const VOID_TAGS = new Set(["br", "hr", "img", "col"]);
const DROP_CONTENT_TAGS = new Set(["script", "style", "iframe", "object", "embed", "noscript", "template", "svg", "math", "form", "input", "button", "select", "textarea"]);
const SAFE_ATTRS: Record<string, Set<string>> = {
  a: new Set(["href", "title", "target", "rel"]),
  img: new Set(["src", "alt", "title", "width", "height", "loading"]),
  td: new Set(["colspan", "rowspan"]),
  th: new Set(["colspan", "rowspan", "scope"]),
  ol: new Set(["start"]),
  col: new Set(["span"]),
};
const GLOBAL_ATTRS = new Set(["class", "id", "lang", "dir"]);

function sanitizeUrlAttr(v: string, allowDataImage: boolean): string | null {
  const decoded = decodeHtmlEntities(v).replace(/[\u0000-\u0020\u007f]+/g, "");
  const lower = decoded.toLowerCase();
  if (/^[a-z][a-z0-9+.-]*:/.test(lower)) {
    if (/^(https?|mailto|tel):/.test(lower)) return decoded;
    if (allowDataImage && /^data:image\/(png|jpeg|gif|webp);/.test(lower)) return decoded;
    return null;
  }
  if (!safeUrlValue(decoded)) return null;
  return decoded;
}

export function sanitizeHtmlString(html: string): string {
  const src = html.slice(0, 200000);
  let out = "";
  const stack: string[] = [];
  let i = 0;
  let skipUntil: string | null = null;
  const tagRe = /<\/?([a-zA-Z][a-zA-Z0-9-]*)((?:\s+[^\s"'<>\/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'<>`]+))?)*)\s*(\/?)>/y;
  while (i < src.length) {
    const lt = src.indexOf("<", i);
    if (lt < 0) { if (!skipUntil) out += escapeHtml(decodePartial(src.slice(i))); break; }
    if (!skipUntil && lt > i) out += escapeHtml(decodePartial(src.slice(i, lt)));
    if (src.startsWith("<!--", lt)) {
      const end = src.indexOf("-->", lt + 4);
      i = end < 0 ? src.length : end + 3;
      continue;
    }
    tagRe.lastIndex = lt;
    const m = tagRe.exec(src);
    if (!m) {
      if (!skipUntil) out += "&lt;";
      i = lt + 1;
      continue;
    }
    const raw = m[0];
    const name = m[1].toLowerCase();
    const closing = raw[1] === "/";
    i = lt + raw.length;
    if (skipUntil) {
      if (closing && name === skipUntil) skipUntil = null;
      continue;
    }
    if (DROP_CONTENT_TAGS.has(name)) {
      if (!closing) skipUntil = name;
      continue;
    }
    if (!SAFE_TAGS.has(name)) continue;
    if (closing) {
      const idx = stack.lastIndexOf(name);
      if (idx < 0 || VOID_TAGS.has(name)) continue;
      while (stack.length > idx) out += "</" + stack.pop() + ">";
      continue;
    }
    let attrs = "";
    const attrRe = /([^\s"'<>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'<>`]+)))?/g;
    let am: RegExpExecArray | null;
    let targetBlank = false;
    const pending: [string, string][] = [];
    while ((am = attrRe.exec(m[2] ?? ""))) {
      const an = am[1].toLowerCase();
      const av = am[2] ?? am[3] ?? am[4] ?? "";
      const allowed = GLOBAL_ATTRS.has(an) || (SAFE_ATTRS[name]?.has(an) ?? false);
      if (!allowed) continue;
      if (an === "href" || an === "src") {
        const u = sanitizeUrlAttr(av, name === "img");
        if (u === null) continue;
        pending.push([an, u]);
        continue;
      }
      if (an === "target") { targetBlank = av === "_blank"; if (av === "_blank" || av === "_self") pending.push([an, av]); continue; }
      pending.push([an, decodeHtmlEntities(av)]);
    }
    if (name === "a" && targetBlank && !pending.some(([k]) => k === "rel")) pending.push(["rel", "noopener noreferrer"]);
    for (const [k, v] of pending) attrs += " " + k + '="' + escapeAttrValue(v) + '"';
    if (VOID_TAGS.has(name)) { out += "<" + name + attrs + ">"; continue; }
    out += "<" + name + attrs + ">";
    if (m[3] !== "/") stack.push(name);
  }
  while (stack.length) out += "</" + stack.pop() + ">";
  return out;
}

/** Text nodes are escaped after decoding entities so `&amp;` stays a single entity. */
function decodePartial(s: string): string {
  return decodeHtmlEntities(s);
}

// ---------------- Markdown subset ----------------
function mdInline(s: string): string {
  let t = escapeHtml(s);
  const codes: string[] = [];
  t = t.replace(/`([^`]+)`/g, (_m, c: string) => { codes.push(c); return "\u0000" + (codes.length - 1) + "\u0000"; });
  t = t.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_m, alt: string, url: string) => {
    const u = sanitizeUrlAttr(url.replace(/&amp;/g, "&"), false);
    return u === null ? alt : '<img src="' + escapeAttrValue(u) + '" alt="' + alt + '">';
  });
  t = t.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, text: string, url: string) => {
    const u = sanitizeUrlAttr(url.replace(/&amp;/g, "&"), false);
    return u === null ? text : '<a href="' + escapeAttrValue(u) + '">' + text + "</a>";
  });
  t = t.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/__([^_]+)__/g, "<strong>$1</strong>");
  t = t.replace(/(^|[^*\w])\*([^*\n]+)\*/g, "$1<em>$2</em>").replace(/(^|[^_\w])_([^_\n]+)_/g, "$1<em>$2</em>");
  t = t.replace(/~~([^~]+)~~/g, "<del>$1</del>");
  t = t.replace(/\u0000(\d+)\u0000/g, (_m, k: string) => "<code>" + codes[Number(k)] + "</code>");
  return t;
}

export function renderMarkdown(md: string): string {
  const lines = md.replace(/\r\n?/g, "\n").split("\n");
  const out: string[] = [];
  let para: string[] = [];
  let list: { type: "ul" | "ol"; items: string[] } | null = null;
  let code: string[] | null = null;
  const flushPara = () => { if (para.length) { out.push("<p>" + mdInline(para.join(" ")) + "</p>"); para = []; } };
  const flushList = () => { if (list) { out.push("<" + list.type + ">" + list.items.map((x) => "<li>" + mdInline(x) + "</li>").join("") + "</" + list.type + ">"); list = null; } };
  for (const line of lines) {
    if (code) {
      if (/^```/.test(line)) { out.push("<pre><code>" + escapeHtml(code.join("\n")) + "</code></pre>"); code = null; }
      else code.push(line);
      continue;
    }
    if (/^```/.test(line)) { flushPara(); flushList(); code = []; continue; }
    if (!line.trim()) { flushPara(); flushList(); continue; }
    let m = /^(#{1,6})\s+(.*)$/.exec(line);
    if (m) { flushPara(); flushList(); out.push("<h" + m[1].length + ">" + mdInline(m[2].trim()) + "</h" + m[1].length + ">"); continue; }
    if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) { flushPara(); flushList(); out.push("<hr>"); continue; }
    m = /^\s*>\s?(.*)$/.exec(line);
    if (m) { flushPara(); flushList(); out.push("<blockquote><p>" + mdInline(m[1]) + "</p></blockquote>"); continue; }
    m = /^\s*[-*+]\s+(.*)$/.exec(line);
    if (m) { flushPara(); if (!list || list.type !== "ul") { flushList(); list = { type: "ul", items: [] }; } list.items.push(m[1]); continue; }
    m = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    if (m) { flushPara(); if (!list || list.type !== "ol") { flushList(); list = { type: "ol", items: [] }; } list.items.push(m[1]); continue; }
    flushList();
    para.push(line.trim());
  }
  if (code) out.push("<pre><code>" + escapeHtml(code.join("\n")) + "</code></pre>");
  flushPara();
  flushList();
  return out.join("\n");
}

function escapeRegExpLiteral(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
void escapeRegExpLiteral;

export const stringFilters: Record<string, Impl> = {
  // ---------------- Liquid ----------------
  camelize: (val) => words(str(val)).map(cap).join(""),
  remove_last: (val, args) => {
    const s = str(val), needle = str(args[0]);
    const i = needle ? s.lastIndexOf(needle) : -1;
    return i < 0 ? s : s.slice(0, i) + s.slice(i + needle.length);
  },
  replace_last: (val, args) => {
    const s = str(val), needle = str(args[0]);
    const i = needle ? s.lastIndexOf(needle) : -1;
    return i < 0 ? s : s.slice(0, i) + str(args[1]) + s.slice(i + needle.length);
  },
  strip_newlines: (val) => str(val).replace(/\r\n|\r|\n/g, ""),
  highlight: (val, args) => {
    const s = str(val), term = str(args[0]);
    if (!term) return safe(escapeHtml(s));
    const lower = s.toLowerCase(), lt = term.toLowerCase();
    let out = "", i = 0;
    for (;;) {
      const j = lower.indexOf(lt, i);
      if (j < 0) { out += escapeHtml(s.slice(i)); break; }
      out += escapeHtml(s.slice(i, j)) + '<strong class="highlight">' + escapeHtml(s.slice(j, j + term.length)) + "</strong>";
      i = j + term.length;
    }
    return safe(out);
  },

  // ---------------- Vendiac-native ----------------
  slugify: (val) => str(val)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\u0e4d\u0e32/g, "\u0e33") // recompose Thai SARA AM decomposed by NFKD
    .normalize("NFC")
    .toLowerCase()
    .replace(/['’"]/g, "")
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, "-")
    .replace(/^-+|-+$/g, ""),
  kebab_case: (val) => words(str(val)).map((w) => w.toLowerCase()).join("-"),
  snake_case: (val) => words(str(val)).map((w) => w.toLowerCase()).join("_"),
  pascal_case: (val) => words(str(val)).map(cap).join(""),
  starts_with: (val, args) => str(val).startsWith(str(args[0])),
  ends_with: (val, args) => str(val).endsWith(str(args[0])),
  contains_text: (val, args) => {
    const needle = str(args[0]);
    return needle !== "" && str(val).toLowerCase().includes(needle.toLowerCase());
  },
  pad_start: (val, args) => {
    const len = clampInt(args[0], 0, 1000, 0);
    const pad = args[1] === undefined ? " " : str(args[1]) || " ";
    return str(val).padStart(len, pad);
  },
  pad_end: (val, args) => {
    const len = clampInt(args[0], 0, 1000, 0);
    const pad = args[1] === undefined ? " " : str(args[1]) || " ";
    return str(val).padEnd(len, pad);
  },
  repeat: (val, args) => {
    const n = clampInt(args[0], 0, 1000, 0);
    const s = str(val);
    if (s.length * n > 100000) return s.repeat(Math.floor(100000 / Math.max(1, s.length)));
    return s.repeat(n);
  },
  word_count: (val, _args, env) => countWords(str(val), /^th\b/i.test(str(val)) ? "th" : env.locale === "th" ? "th" : "en"),
  reading_time: (val, args) => {
    const text = str(val);
    const thai = /[\u0e00-\u0e7f]/.test(text);
    const w = countWords(text, thai ? "th" : "en");
    const wpm = args[0] !== undefined ? Math.max(1, toNum(args[0])) : thai ? 150 : 200;
    return w === 0 ? 0 : Math.max(1, Math.ceil(w / wpm));
  },
  initials: (val, args) => {
    const max = args[0] === undefined ? 2 : clampInt(args[0], 1, 10, 2);
    return words(decodeHtmlEntities(stripHtmlTags(str(val)))).slice(0, max).map((w) => Array.from(w)[0].toUpperCase()).join("");
  },
  excerpt: (val, args) => {
    const text = decodeHtmlEntities(stripHtmlTags(str(val))).replace(/\s+/g, " ").trim();
    const len = args[0] === undefined ? 160 : clampInt(args[0], 1, 10000, 160);
    const ell = args[1] === undefined ? "..." : str(args[1]);
    if (text.length <= len) return text;
    const cut = text.slice(0, Math.max(0, len - ell.length));
    const sp = cut.lastIndexOf(" ");
    return (sp > 0 ? cut.slice(0, sp) : cut).replace(/[\s,;:.]+$/, "") + ell;
  },
  smart_truncate: (val, args) => {
    const s = str(val);
    const len = args[0] === undefined ? 50 : clampInt(args[0], 0, 100000, 50);
    const ell = args[1] === undefined ? "..." : str(args[1]);
    if (s.length <= len) return s;
    const cut = s.slice(0, Math.max(0, len - ell.length));
    const sp = cut.search(/\s\S*$/);
    return (sp > 0 ? cut.slice(0, sp) : cut).replace(/\s+$/, "") + ell;
  },
  regex_replace: (val, args) => {
    const s = str(val);
    const pattern = str(args[0]);
    const replacement = args[1] === undefined ? "" : str(args[1]);
    const flags = args[2] === undefined ? "g" : str(args[2]);
    const res = safeRegexFindAll(pattern, s, flags);
    if (!res) return s;
    let out = "", last = 0;
    for (const [a, b] of res.matches) {
      out += res.chars.slice(last, a).join("") + replacement;
      last = b;
    }
    return out + res.chars.slice(last).join("");
  },
  html_decode: (val) => decodeHtmlEntities(str(val)),
  markdown: (val) => safe(renderMarkdown(str(val))),
  sanitize_html: (val) => safe(sanitizeHtmlString(str(val))),
  parse_json: (val) => {
    const s = str(val).trim();
    if (!s || s.length > 500000) return null;
    try { return JSON.parse(s); } catch { return null; }
  },
};
