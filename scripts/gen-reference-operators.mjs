// Generates the Vendiac Solid 1.0 operators reference; every example is rendered by @vendiac/solid.
import fs from "node:fs";
import * as S from "../dist/index.js";
import { page, esc } from "./docs-shell.mjs";

const CTX = {
  store: { name: "Primosy", currency: "USD" },
  product: { title: "Linen shirt", price: 2500, compare_at_price: 4000, tags: ["new", "sale"], vendor: "Primosy" },
  products: [{ title: "A" }, { title: "B" }],
  customer: null,
};
const failures = [];
function out(expr) {
  const src = "{{ " + expr + " }}";
  const c = S.compileSolid(src);
  if (!c.ok) { failures.push(expr + " => " + c.diagnostics.map((d) => d.message).join("; ")); return "ERROR"; }
  return S.renderSolid(c.compiled, CTX);
}
const OPS = {
  "()": { name: "Grouping", prec: 12, assoc: "—", desc: "Parentheses group sub-expressions and override precedence.", ex: ["(1 + 2) * 3", "1 + 2 * 3"] },
  ".": { name: "Property access", prec: 12, assoc: "left", desc: "Reads a property of an object. Missing properties are null.", ex: ["product.title", "product.subtitle | default('none')"] },
  "[]": { name: "Index access", prec: 12, assoc: "left", desc: "Reads an array item by index or an object property by a computed key.", ex: ["products[1].title", "product.tags[0]", "product['vendor']"] },
  "|": { name: "Filter pipe", prec: 10, assoc: "left", desc: "Passes the value on the left to a filter. Arguments use parentheses or Liquid-style colon syntax. Binds tighter than unary and arithmetic operators (+, -, *, /) and looser than property access: 'a' + 'b' | upper gives 'aB', while ('a' + 'b') | upper gives 'AB'.", ex: ["product.price | money", "products | map: 'title' | join: ', '", "'a' + 'b' | upper", "('a' + 'b') | upper"] },
  "!": { name: "Logical not", prec: 10, assoc: "right", desc: "true when the operand is falsy.", ex: ["!customer", "!(product.price > 1000)"] },
  "-u": { name: "Unary minus", prec: 10, assoc: "right", desc: "Negates a number. A unary plus is accepted and has no effect.", ex: ["-product.price", "-(2 + 3)"] },
  "*": { name: "Multiply", prec: 9, assoc: "left", desc: "Multiplies two numbers.", ex: ["product.price * 2"] },
  "/": { name: "Divide", prec: 9, assoc: "left", desc: "Divides two numbers and keeps decimals. Division by zero returns 0.", ex: ["7 / 2", "7 / 0"] },
  "%": { name: "Remainder", prec: 9, assoc: "left", desc: "Remainder of a division. Modulo by zero returns 0.", ex: ["7 % 3"] },
  "+": { name: "Add or concatenate", prec: 8, assoc: "left", desc: "Adds numbers. If either side is a string, joins both sides as text.", ex: ["2 + 3", "'Save ' + 38 + '%'", "1 + '2'"] },
  "-": { name: "Subtract", prec: 8, assoc: "left", desc: "Subtracts two numbers.", ex: ["product.compare_at_price - product.price"] },
  "<": { name: "Less than", prec: 7, assoc: "left", desc: "Numeric comparison: both sides are converted to numbers. Two non-numeric strings compare as false.", ex: ["product.price < 3000", "'b' < 'a'", "'10' < '9'"] },
  "<=": { name: "Less than or equal", prec: 7, assoc: "left", desc: "Numeric comparison.", ex: ["2500 <= product.price"] },
  ">": { name: "Greater than", prec: 7, assoc: "left", desc: "Numeric comparison. Used for sale checks such as compare-at price greater than price.", ex: ["product.compare_at_price > product.price"] },
  ">=": { name: "Greater than or equal", prec: 7, assoc: "left", desc: "Numeric comparison.", ex: ["products | length >= 2"] },
  "in": { name: "Membership", prec: 7, assoc: "left", desc: "true when the left value is in the right array (strict === equality), a substring of the right string, or a key of the right object.", ex: ["'sale' in product.tags", "'shirt' in product.title", "'price' in product", "'hat' in product.tags"] },
  "==": { name: "Equal", prec: 6, assoc: "left", desc: "Strict equality; null and undefined are equal to each other. No type coercion, so 2500 == '2500' is false.", ex: ["product.price == 2500", "product.price == '2500'", "customer == null"] },
  "!=": { name: "Not equal", prec: 6, assoc: "left", desc: "Negation of ==.", ex: ["product.title != 'Hat'"] },
  "&&": { name: "Logical and", prec: 5, assoc: "left", desc: "Returns the left value when it is falsy, otherwise the right value (short-circuit).", ex: ["product.price > 1000 && 'sale' in product.tags", "customer && customer.name"] },
  "||": { name: "Logical or", prec: 4, assoc: "left", desc: "Returns the left value when it is truthy, otherwise the right value (short-circuit).", ex: ["product.subtitle || product.title", "false || 'fallback'"] },
  "??": { name: "Null coalescing", prec: 3, assoc: "left", desc: "Returns the right value only when the left value is null or undefined. Unlike ||, it keeps 0, false and empty strings.", ex: ["product.subtitle ?? 'Untitled'", "0 ?? 5", "0 || 5"] },
  "?:": { name: "Conditional (ternary)", prec: 2, assoc: "right", desc: "condition ? value_if_true : value_if_false. Right-associative, so it can be chained.", ex: ["product.compare_at_price > product.price ? 'Sale' : 'Regular'", "1 > 2 ? 'a' : 2 > 3 ? 'b' : 'c'"] },
};
const listed = S.SOLID_OPERATORS;
const documentedOps = Object.keys(OPS).filter((k) => k !== "()" && k !== "." && k !== "-u" && k !== "|").concat(["-"]);
const missing = listed.filter((o) => !documentedOps.includes(o));
const invented = documentedOps.filter((o) => !listed.includes(o));
if (missing.length || invented.length) { console.error({ missing, invented, listed }); process.exit(1); }

const order = ["()", ".", "[]", "|", "!", "-u", "*", "/", "%", "+", "-", "<", "<=", ">", ">=", "in", "==", "!=", "&&", "||", "??", "?:"];
let body = "<p>Vendiac Solid 1.0 expressions support <strong>" + listed.length + " operators</strong> (" + listed.map((o) => "<code>" + esc(o) + "</code>").join(", ") + "), plus parentheses for grouping, <code>.</code> property access, the <code>|</code> filter pipe and unary minus. Every expression is parsed with a fixed precedence, and parentheses can change the grouping.</p>\n";
body += '<h2 id="precedence">Precedence and grouping</h2><p>Level 1 binds loosest and level 11 binds tightest. Operators on the same level are evaluated in the associativity shown.</p><div class="table-wrap"><table><thead><tr><th>Level</th><th>Operators</th><th>Associativity</th></tr></thead><tbody>';
const levels = [
  [1, ["?:"], "Right"], [2, ["??"], "Left"], [3, ["||"], "Left"], [4, ["&&"], "Left"], [5, ["==", "!="], "Left"],
  [6, ["<", "<=", ">", ">=", "in"], "Left"], [7, ["+", "-"], "Left"], [8, ["*", "/", "%"], "Left"],
  [9, ["!", "unary -"], "Right"], [10, ["|"], "Left"], [11, [".", "[]", "()"], "Left"],
];
for (const [l, ops, a] of levels) body += "<tr><td>" + l + "</td><td>" + ops.map((o) => "<code>" + esc(o) + "</code>").join(", ") + "</td><td>" + a + "</td></tr>";
body += "</tbody></table></div>\n";
const precEx = ["2 + 3 * 4", "(2 + 3) * 4", "'a' + 'b' | upper", "('a' + 'b') | upper", "true || false && false", "product.price > 1000 && product.price < 3000 ? 'mid' : 'other'", "product.subtitle ?? product.vendor ?? 'none'", "!false == true"];
body += "<p>Examples of precedence:</p><div class=\"table-wrap\"><table><thead><tr><th>Expression</th><th>Output</th><th>Why</th></tr></thead><tbody>";
const why = ["* before +", "Parentheses first", "| binds tighter than +", "Parentheses group before |", "&& before ||", "Comparisons before &&, ternary last", "First non-null value", "! before =="];
precEx.forEach((e, i) => { body += "<tr><td><code>{{ " + esc(e) + " }}</code></td><td><code>" + esc(out(e)) + "</code></td><td>" + why[i] + "</td></tr>"; });
body += "</tbody></table></div>\n";
body += '<div class="note"><p>Liquid evaluates <code>and</code>/<code>or</code> chains right to left and has no parentheses. Vendiac Solid evaluates left to right within a level and supports parentheses.</p></div>';

body += '<h2 id="literals">Literals</h2><p>Expressions can contain strings in single or double quotes (with <code>\\n</code>, <code>\\t</code> and <code>\\r</code> escapes), numbers (integers and decimals), and <code>true</code>, <code>false</code> and <code>null</code>. There are no array or object literals; build arrays with <code>split</code> or read them from data.</p>' +
  '<div class="example"><div class="ex-col"><p class="ex-label">Template</p><pre><code>' + esc("{{ 'red,green' | split(',') | join(' + ') }}\n{{ 2.5 * 2 }}\n{{ null ?? 'none' }}") + '</code></pre></div><div class="ex-col"><p class="ex-label">Output</p><pre><code>' + esc(S.renderSolid("{{ 'red,green' | split(',') | join(' + ') }}\n{{ 2.5 * 2 }}\n{{ null ?? 'none' }}", CTX)) + "</code></pre></div></div>\n";

body += '<h2 id="operators">Operators <span class="count">' + listed.length + "</span></h2>\n";
let md = "# Vendiac Solid 1.0 operators\n\n" + listed.length + " operators: " + listed.map((o) => "`" + o + "`").join(", ") + ".\n";
for (const k of order) {
  const o = OPS[k];
  const label = k === "-u" ? "- (unary)" : k;
  const id = "op-" + k.replace(/[^a-zA-Z0-9]/g, (ch) => "c" + ch.charCodeAt(0));
  body += '<section class="ref" id="' + id + '"><h3>' + esc(o.name) + ' <code>' + esc(label) + '</code></h3><p>' + o.desc + '</p><div class="table-wrap"><table><thead><tr><th>Expression</th><th>Output</th></tr></thead><tbody>';
  md += "\n## " + o.name + " (" + label + ")\n\n" + o.desc.replace(/<[^>]+>/g, "") + "\n\n";
  for (const e of o.ex) {
    const r = out(e);
    body += "<tr><td><code>{{ " + esc(e) + " }}</code></td><td><code>" + esc(r === "" ? "(empty)" : r) + "</code></td></tr>";
    md += "- `{{ " + e + " }}` → `" + r + "`\n";
  }
  body += "</tbody></table></div></section>\n";
}
const toc = '<li><a href="#precedence">Precedence and grouping</a></li><li><a href="#literals">Literals</a></li><li><a href="#operators">Operators</a></li>';
fs.writeFileSync("docs/reference/operators.html", page({
  prefix: "../", current: "reference/operators.html",
  title: "Operators and precedence | Vendiac Solid 1.0 reference",
  description: "Vendiac Solid operators reference: all " + listed.length + " operators of the Vendiac Solid template language with a precedence and grouping table, ternary, null coalescing and in.",
  h1: "Operators", lead: "All " + listed.length + " Vendiac Solid 1.0 operators, with precedence, grouping and examples rendered by the reference engine.",
  toc, body,
}));
fs.writeFileSync("docs/reference/operators.md", md);
if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
console.log("operators listed:", listed.length);
