/**
 * Section preparation. Storefronts use a strict Content Security Policy that does not allow inline scripts,
 * so Vendiac Solid moves every inline <script> of a section into the store's same-origin script bundle and
 * removes <script src="..."> tags. Inline <style> stays inside the section.
 * This mirrors ThemeCode.splitSection on the Vendiac platform.
 */

export interface PreparedSection {
  /** Section HTML with all <script> tags removed. */
  html: string;
  /** Inline script bodies, joined with newlines, in document order. */
  scripts: string;
  /** Number of external <script src> tags that were removed. */
  removedExternalScripts: number;
}

const InlineScriptRe = /<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi;

export function splitSection(html: string): PreparedSection {
  const source = String(html ?? "");
  const scripts: string[] = [];
  let removedExternalScripts = 0;
  const cleaned = source.replace(InlineScriptRe, (matched: string, body: string) => {
    const openTag = matched.slice(0, matched.indexOf(">") + 1).toLowerCase();
    if (openTag.includes("src=")) {
      removedExternalScripts++;
      return "";
    }
    const trimmed = String(body ?? "").trim();
    if (trimmed) scripts.push(trimmed);
    return "";
  });
  return { html: cleaned.trim(), scripts: scripts.join("\n"), removedExternalScripts };
}

/** Escapes text for safe insertion into HTML. */
export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
