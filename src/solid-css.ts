/**
 * Vendiac Solid 1.0: Scoped Section CSS (`<style>` auto-scoping).
 * Scopes CSS selectors inside section templates to `#vendiac-section-<id>`,
 * handling nested `@media` / `@supports` / `@container` / `@layer` blocks,
 * preserving `@keyframes` and `@font-face`, and supporting `:root` / `:global(...)` escape hatches.
 */

const VERBATIM_AT_RULES = new Set([
  "@keyframes",
  "@-webkit-keyframes",
  "@-moz-keyframes",
  "@-o-keyframes",
  "@font-face",
  "@page",
  "@property",
  "@counter-style",
  "@font-feature-values",
]);

/** Escapes a section ID for safe use inside a CSS ID selector (`#vendiac-section-...`). */
export function cssEscapeSectionId(id: string): string {
  return String(id ?? "").replace(/[^a-zA-Z0-9_-]/g, (ch) => "\\" + ch);
}

/** Finds matching closing delimiter (e.g. '}' or ')') starting at `openIdx`, skipping strings and comments. */
function findMatchingBrace(src: string, openIdx: number, openChar: string, closeChar: string): number {
  let depth = 0;
  let i = openIdx;
  const n = src.length;
  while (i < n) {
    const ch = src[i];
    if (ch === "/" && src[i + 1] === "*") {
      const end = src.indexOf("*/", i + 2);
      i = end < 0 ? n : end + 2;
      continue;
    }
    if (ch === '"' || ch === "'") {
      const q = ch;
      i++;
      while (i < n) {
        if (src[i] === "\\") { i += 2; continue; }
        if (src[i] === q) { i++; break; }
        i++;
      }
      continue;
    }
    if (ch === openChar) depth++;
    else if (ch === closeChar) {
      depth--;
      if (depth === 0) return i;
    }
    i++;
  }
  return -1;
}

/** Splits a selector list by top-level commas, respecting parens, brackets, strings, and comments. */
function splitSelectorList(selectorList: string): string[] {
  const parts: string[] = [];
  let start = 0;
  let paren = 0;
  let bracket = 0;
  let i = 0;
  const n = selectorList.length;
  while (i < n) {
    const ch = selectorList[i];
    if (ch === "/" && selectorList[i + 1] === "*") {
      const end = selectorList.indexOf("*/", i + 2);
      i = end < 0 ? n : end + 2;
      continue;
    }
    if (ch === '"' || ch === "'") {
      const q = ch;
      i++;
      while (i < n) {
        if (selectorList[i] === "\\") { i += 2; continue; }
        if (selectorList[i] === q) { i++; break; }
        i++;
      }
      continue;
    }
    if (ch === "(") paren++;
    else if (ch === ")") paren = Math.max(0, paren - 1);
    else if (ch === "[") bracket++;
    else if (ch === "]") bracket = Math.max(0, bracket - 1);
    else if (ch === "," && paren === 0 && bracket === 0) {
      parts.push(selectorList.slice(start, i));
      start = i + 1;
    }
    i++;
  }
  parts.push(selectorList.slice(start));
  return parts;
}

/** Strips leading whitespace and CSS comments, returning [prefix, core]. */
function splitLeadingTrivia(raw: string): [string, string] {
  let i = 0;
  const n = raw.length;
  while (i < n) {
    if (/\s/.test(raw[i])) { i++; continue; }
    if (raw[i] === "/" && raw[i + 1] === "*") {
      const end = raw.indexOf("*/", i + 2);
      i = end < 0 ? n : end + 2;
      continue;
    }
    break;
  }
  return [raw.slice(0, i), raw.slice(i)];
}

/** Unwraps all `:global(...)` occurrences inside a selector string. */
function unwrapGlobalCalls(sel: string): string {
  let out = "";
  let i = 0;
  const n = sel.length;
  while (i < n) {
    if (sel.startsWith(":global(", i)) {
      const close = findMatchingBrace(sel, i + 7, "(", ")");
      if (close >= 0) {
        out += sel.slice(i + 8, close).trim();
        i = close + 1;
        continue;
      }
    }
    out += sel[i++];
  }
  return out;
}

/** Scopes a single selector to `scopeSelector`, honoring `:root`, `:scope`, and `:global(...)`. */
function scopeSingleSelector(rawPart: string, scopeSelector: string): string {
  const [leading, rest] = splitLeadingTrivia(rawPart);
  const trimmed = rest.trimEnd();
  const trailing = rest.slice(trimmed.length);
  if (!trimmed) return rawPart;

  // Already scoped
  if (trimmed === scopeSelector || trimmed.startsWith(scopeSelector + " ") || trimmed.startsWith(scopeSelector + ">") || trimmed.startsWith(scopeSelector + ":") || trimmed.startsWith(scopeSelector + ".")) {
    return leading + trimmed + trailing;
  }

  // :root escape hatch (document root variables / theme tokens)
  if (/^:root(?![a-zA-Z0-9_-])/.test(trimmed)) {
    return leading + unwrapGlobalCalls(trimmed) + trailing;
  }

  // Leading :global(...) escape hatch
  if (trimmed.startsWith(":global(")) {
    const close = findMatchingBrace(trimmed, 7, "(", ")");
    if (close >= 0) {
      const globalInner = trimmed.slice(8, close).trim();
      const after = trimmed.slice(close + 1).trim();
      if (!after) {
        // Entire selector is :global(...)
        return leading + globalInner + trailing;
      }
      // :global(body.dark) .card  ->  body.dark #vendiac-section-id .card
      const localAfter = unwrapGlobalCalls(after);
      const combMatch = /^([>+~])\s*([\s\S]+)$/.exec(localAfter);
      if (combMatch) {
        return leading + globalInner + " " + combMatch[1] + " " + scopeSelector + " " + combMatch[2] + trailing;
      }
      return leading + globalInner + " " + scopeSelector + " " + localAfter + trailing;
    }
  }

  // :scope refers directly to the section wrapper itself
  if (/^:scope(?![a-zA-Z0-9_-])/.test(trimmed)) {
    return leading + unwrapGlobalCalls(trimmed.replace(/^:scope(?![a-zA-Z0-9_-])/, scopeSelector)) + trailing;
  }

  // Default: prefix with scopeSelector and unwrap any nested :global(...)
  return leading + scopeSelector + " " + unwrapGlobalCalls(trimmed) + trailing;
}

/**
 * Scopes all style rules in `css` to `scopeSelector` (e.g. `#vendiac-section-hero`).
 * Recursively scopes `@media`, `@supports`, `@container`, `@layer`, etc.
 * Preserves `@keyframes`, `@font-face`, `@page`, `@property`, `@import`, `@charset`.
 */
export function scopeSectionCss(css: string, scopeSelector: string): string {
  const src = String(css ?? "");
  const scope = String(scopeSelector ?? "").trim();
  if (!src.trim() || !scope) return src;

  let out = "";
  let i = 0;
  const n = src.length;

  while (i < n) {
    // Preserve whitespace and comments between rules
    if (/\s/.test(src[i])) {
      out += src[i++];
      continue;
    }
    if (src[i] === "/" && src[i + 1] === "*") {
      const end = src.indexOf("*/", i + 2);
      if (end < 0) {
        out += src.slice(i);
        break;
      }
      out += src.slice(i, end + 2);
      i = end + 2;
      continue;
    }

    // At-rule
    if (src[i] === "@") {
      const start = i;
      const nameMatch = /^@[a-zA-Z0-9_-]+/.exec(src.slice(i));
      const atName = nameMatch ? nameMatch[0].toLowerCase() : "@";

      // Scan forward to ';' or '{' (respecting strings/comments)
      let j = i;
      while (j < n) {
        const ch = src[j];
        if (ch === "/" && src[j + 1] === "*") {
          const end = src.indexOf("*/", j + 2);
          j = end < 0 ? n : end + 2;
          continue;
        }
        if (ch === '"' || ch === "'") {
          const q = ch;
          j++;
          while (j < n) {
            if (src[j] === "\\") { j += 2; continue; }
            if (src[j] === q) { j++; break; }
            j++;
          }
          continue;
        }
        if (ch === ";" || ch === "{") break;
        j++;
      }

      if (j >= n) {
        out += src.slice(start);
        break;
      }
      if (src[j] === ";") {
        // Statement at-rule (@import, @charset, @namespace, @layer a, b;)
        out += src.slice(start, j + 1);
        i = j + 1;
        continue;
      }

      // Block at-rule
      const close = findMatchingBrace(src, j, "{", "}");
      if (close < 0) {
        out += src.slice(start);
        break;
      }
      if (VERBATIM_AT_RULES.has(atName)) {
        out += src.slice(start, close + 1);
      } else {
        // Conditional / grouping at-rule (@media, @supports, @container, @layer, @document, ...)
        const prelude = src.slice(start, j + 1);
        const inner = src.slice(j + 1, close);
        out += prelude + scopeSectionCss(inner, scope) + "}";
      }
      i = close + 1;
      continue;
    }

    // Regular style rule: scan to '{'
    const start = i;
    let j = i;
    while (j < n) {
      const ch = src[j];
      if (ch === "/" && src[j + 1] === "*") {
        const end = src.indexOf("*/", j + 2);
        j = end < 0 ? n : end + 2;
        continue;
      }
      if (ch === '"' || ch === "'") {
        const q = ch;
        j++;
        while (j < n) {
          if (src[j] === "\\") { j += 2; continue; }
          if (src[j] === q) { j++; break; }
          j++;
        }
        continue;
      }
      if (ch === "{" || ch === "}") break;
      j++;
    }

    if (j >= n || src[j] === "}") {
      out += src.slice(start, j < n ? j + 1 : n);
      i = j < n ? j + 1 : n;
      continue;
    }

    const close = findMatchingBrace(src, j, "{", "}");
    if (close < 0) {
      out += src.slice(start);
      break;
    }

    const rawSelectors = src.slice(start, j);
    const declBlock = src.slice(j, close + 1);
    const scopedSelectors = splitSelectorList(rawSelectors)
      .map((part) => scopeSingleSelector(part, scope))
      .join(",");

    out += scopedSelectors + declBlock;
    i = close + 1;
  }

  return out;
}
