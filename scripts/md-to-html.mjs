// Minimal Markdown -> HTML converter for Vendiac Solid docs (headings, paragraphs, lists, tables, fenced code, inline code/links/bold).
import { esc } from "./docs-shell.mjs";
function inline(s) {
  const codes = [];
  s = s.replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return "\u0000" + (codes.length - 1) + "\u0000"; });
  s = esc(s);
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>');
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/\u0000(\d+)\u0000/g, (_, i) => "<code>" + esc(codes[Number(i)]) + "</code>");
  return s;
}
const slug = (s) => s.toLowerCase().replace(/`/g, "").replace(/<[^>]+>/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export function mdToHtml(md) {
  const lines = md.split("\n");
  let out = "", i = 0;
  const toc = [];
  while (i < lines.length) {
    const l = lines[i];
    if (l.startsWith("```")) {
      const lang = l.slice(3).trim();
      const buf = [];
      i++;
      while (i < lines.length && !lines[i].startsWith("```")) buf.push(lines[i++]);
      i++;
      out += '<div class="codeblock"><div class="codeblock-head"><span class="name">' + esc(lang || "text") + '</span><button class="copy" type="button" data-copy>Copy</button></div><pre><code>' + esc(buf.join("\n")) + "</code></pre></div>\n";
      continue;
    }
    const h = /^(#{1,4})\s+(.*)$/.exec(l);
    if (h) {
      const level = h[1].length;
      if (level === 1) { i++; continue; }
      const id = slug(h[2]);
      if (level === 2) toc.push([id, h[2].replace(/`/g, "")]);
      out += "<h" + level + ' id="' + id + '">' + inline(h[2]) + "</h" + level + ">\n";
      i++;
      continue;
    }
    if (l.startsWith("|")) {
      const rows = [];
      while (i < lines.length && lines[i].startsWith("|")) rows.push(lines[i++]);
      const cells = (r) => r.replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, "|"));
      const head = cells(rows[0]);
      out += '<div class="table-wrap"><table><thead><tr>' + head.map((c) => "<th>" + inline(c) + "</th>").join("") + "</tr></thead><tbody>";
      for (const r of rows.slice(2)) out += "<tr>" + cells(r).map((c, k) => '<td data-label="' + esc(head[k] ?? "") + '">' + inline(c) + "</td>").join("") + "</tr>";
      out += "</tbody></table></div>\n";
      continue;
    }
    if (/^\s*[-*]\s+/.test(l) || /^\s*\d+\.\s+/.test(l)) {
      const ordered = /^\s*\d+\.\s+/.test(l);
      const items = [];
      while (i < lines.length && (/^\s*[-*]\s+/.test(lines[i]) || /^\s*\d+\.\s+/.test(lines[i]) || (/^\s{2,}\S/.test(lines[i]) && items.length))) {
        if (/^\s*([-*]|\d+\.)\s+/.test(lines[i])) items.push(lines[i].replace(/^\s*([-*]|\d+\.)\s+/, ""));
        else items[items.length - 1] += " " + lines[i].trim();
        i++;
      }
      out += (ordered ? '<ol class="steps">' : '<ul class="plain">') + items.map((it) => "<li>" + inline(it) + "</li>").join("") + (ordered ? "</ol>\n" : "</ul>\n");
      continue;
    }
    if (l.trim() === "") { i++; continue; }
    const buf = [l];
    i++;
    while (i < lines.length && lines[i].trim() !== "" && !/^(#|```|\||\s*[-*]\s|\s*\d+\.\s)/.test(lines[i])) buf.push(lines[i++]);
    out += "<p>" + inline(buf.join(" ")) + "</p>\n";
  }
  return { html: out, toc };
}
