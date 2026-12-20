// Vendiac Solid filter parity proof: every registered filter is compiled and rendered end to end
// through @vendiac/solid and compared with an exact expected output, plus an automated coverage gate.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import * as S from "../../dist/index.js";
import { FILTER_REGISTRY } from "../../dist/filters/registry.js";
import { CASES, CONTEXT } from "./filters-cases.mjs";
import { EXPECTED } from "./filters-expected.mjs";
import { decodeQrSvg } from "./qr-decode.mjs";

const registry = FILTER_REGISTRY;
const names = registry.map((f) => f.name);
const liquidNames = registry.filter((f) => f.origin === "liquid" && f.name !== "handle").map((f) => f.name);
const vendiacNames = registry.filter((f) => f.origin === "vendiac").map((f) => f.name);

/** Compiles and renders one template, failing the test on any compile diagnostic. */
function compileRender(tpl, ctx = CONTEXT) {
  const c = S.compileSolid(tpl);
  assert.equal(c.ok, true, "compile failed for " + tpl + ": " + c.diagnostics.map((d) => d.code + " " + d.message).join("; "));
  return S.renderSolid(c.compiled, ctx);
}

function runCase(name) {
  const tpls = CASES[name];
  assert.ok(Array.isArray(tpls) && tpls.length > 0, "no compile+render test for filter " + name);
  return tpls.map((t) => compileRender(t)).join("\n");
}

const passed = new Set();

test("registry lists exactly 154 Liquid filters and 96 Vendiac-native filters (250 names)", () => {
  assert.equal(liquidNames.length, 154);
  assert.equal(vendiacNames.length, 96);
  assert.equal(new Set(names).size, names.length, "duplicate filter names in registry");
  assert.equal(liquidNames.length + vendiacNames.length, 250);
  assert.deepEqual([...S.ALLOWED_FILTERS], names, "compiler ALLOWED_FILTERS must be the registry");
  // The Liquid list covers the 154 standard Liquid filter names.
  for (const n of ["upcase", "downcase", "translate", "blake3", "color_to_oklch", "structured_data", "storefront_asset_url"]) assert.ok(liquidNames.includes(n), n);
});

for (const entry of registry) {
  test("filter " + entry.name + " (" + entry.origin + ", " + entry.category + ") compiles and renders exact output", () => {
    const out = runCase(entry.name);
    assert.equal(typeof EXPECTED[entry.name], "string", "missing expected output for " + entry.name);
    assert.equal(out, EXPECTED[entry.name]);
    passed.add(entry.name);
  });
}

// ---------------- Liquid doc examples and independent reference vectors ----------------
test("Liquid documentation examples match exactly", () => {
  const doc = {
    "{{ '#EA5AB9' | color_darken: 30 }}": "#98136b",
    "{{ '#EA5AB9' | color_lighten: 30 }}": "#fbe2f3",
    "{{ '#EA5AB9' | color_desaturate: 30 }}": "#ce76b0",
    "{{ '#EA5AB9' | color_saturate: 30 }}": "#ff45c0",
    "{{ '#EA5AB9' | color_brightness }}": "143.89",
    "{{ '#EA5AB9' | color_to_hsl }}": "hsl(320, 77%, 64%)",
    "{{ '#EA5AB9' | color_to_rgb }}": "rgb(234, 90, 185)",
    "{{ '#EA5AB9' | color_to_oklch }}": "oklch(68% 0.2 343 / 1.0)",
    "{{ '#EA5AB9' | hex_to_rgba }}": "rgba(234,90,185,1)",
    "{{ '#EA5AB9' | hex_to_rgba: 0.5 }}": "rgba(234,90,185,0.5)",
    "{{ '#EA5AB9' | color_extract: 'red' }}": "234",
    "{{ '#EA5AB9' | color_modify: 'red', 255 }}": "#ff5ab9",
    "{{ '#EA5AB9' | color_modify: 'alpha', 0.85 }}": "rgba(234, 90, 185, 0.85)",
    "{{ '#E800B0' | color_mix: '#00936F', 50 }}": "#744a90",
    "{{ 'rgba(232, 0, 176, 0.75)' | color_mix: '#00936F', 50 }}": "rgba(116, 74, 144, 0.88)",
    "{{ '#720955' | color_difference: '#FFF3F9' }}": "539",
    "{{ 'variable-name' | camelize }}": "VariableName",
    "{{ 'one two three' | base64_encode }}": "b25lIHR3byB0aHJlZQ==",
    "{{ 'b25lIHR3byB0aHJlZQ==' | base64_decode }}": "one two three",
    "{{ '' | blake3 }}": "af1349b9f5f9a1a6a0404dea36dcc9499bcb25c9adc112b7cc9a93cae41f3262",
    "{{ 'Polyjuice' | sha1 }}": "bd0ca3935467e5238d7662ada4df899f09b70d5a",
    "{{ 'Polyjuice' | sha256 }}": "44ac1d7a2936e30a5de07082fd65d6fe9b1fb658a1a98bfe65bc5959beac5dd0",
    "{{ 'Polyjuice' | hmac_sha1: 'Polina' }}": "63304203b005ea4bc80546f1c6fdfe252d2062b2",
    "{{ 'Polyjuice' | hmac_sha256: 'Polina' }}": "8e0d5d65cff1242a4af66c8f4a32854fd5fb80edcc8aabe9b302b29c7c71dc20",
    "{{ '' | md5 }}": "d41d8cd98f00b204e9800998ecf8427e",
    "{{ 'Health' | link_to_type }}": '<a href="/collections/types?q=Health" title="Health">Health</a>',
    "{{ 'health' | url_for_type }}": "/collections/types?q=health",
    "{{ 'test@test.com' | url_encode }}": "test%40test.com",
    "{{ 'test%40test.com' | url_decode }}": "test@test.com",
    "{{ \"I can't do it!\" | remove: \"'t\" }}": "I can do it!",
  };
  for (const [tpl, want] of Object.entries(doc)) assert.equal(compileRender(tpl), want, tpl);
  assert.equal(compileRender("{{ store.html_love | url_escape }}"), "%3Cp%3EHealth%20&amp;%20Love%20potions%3C/p%3E");
  assert.equal(compileRender("{{ store.html_love | url_param_escape }}"), "%3Cp%3EHealth%20%26%20Love%20potions%3C/p%3E");
});

test("BLAKE3 matches all official BLAKE3 test vectors", async () => {
  const vectors = JSON.parse(readFileSync(new URL("./vectors/blake3-test-vectors.json", import.meta.url), "utf8"));
  const { blake3Hex } = await import("../../dist/filters/crypto-encoding.js");
  assert.ok(vectors.cases.length >= 35);
  for (const c of vectors.cases) {
    const input = new Uint8Array(c.input_len).map((_, i) => i % 251);
    assert.equal(blake3Hex(input), c.hash.slice(0, 64), "blake3 len " + c.input_len);
  }
});

test("hashes use the same results with Node crypto and with the pure fallback (browser path)", async () => {
  const C = await import("../../dist/filters/crypto-encoding.js");
  const env = { currency: "USD", locale: "en" };
  const saved = process.getBuiltinModule;
  const viaNode = ["md5", "sha1", "sha256", "hmac_sha1", "hmac_sha256"].map((f) => S.applySolidFilter(f, "Polyjuice", ["Polina"], env));
  try {
    process.getBuiltinModule = undefined;
    const pure = ["md5", "sha1", "sha256", "hmac_sha1", "hmac_sha256"].map((f) => S.applySolidFilter(f, "Polyjuice", ["Polina"], env));
    assert.deepEqual(pure, viaNode);
  } finally {
    process.getBuiltinModule = saved;
  }
  assert.equal(C.crc32Hex(new TextEncoder().encode("123456789")), "cbf43926");
  assert.equal(C.crc16ccitt(new TextEncoder().encode("123456789")), 0x29b1);
});

test("QR codes decode back to their input (independent decoder, Reed-Solomon syndromes checked)", () => {
  for (const text of ["HELLO", "https://vendiac.com/products/primosy-tee", "Vendiac Solid ทดสอบ 1234567890", "x".repeat(300), "y".repeat(1200)]) {
    for (const level of ["L", "M", "Q", "H"]) {
      const svg = compileRender("{{ store.t | qr_code_svg: 200, level: '" + level + "' }}", { ...CONTEXT, store: { ...CONTEXT.store, t: text } });
      const decoded = decodeQrSvg(svg);
      assert.equal(decoded.text, text);
      assert.equal(decoded.level, level);
      assert.equal(decoded.rsOk, true);
    }
  }
});

test("PromptPay payloads follow EMVCo TLV with CRC-16/CCITT-FALSE and the QR decodes to the payload", () => {
  const crc = (s) => {
    let c = 0xffff;
    for (const b of new TextEncoder().encode(s)) {
      c ^= b << 8;
      for (let i = 0; i < 8; i++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff;
    }
    return c.toString(16).toUpperCase().padStart(4, "0");
  };
  const withAmount = "00020101021229370016A0000006770101110113006681234567853037645802TH5406100.00";
  const noAmount = "00020101021129370016A0000006770101110113006681234567853037645802TH";
  const taxId = "00020101021229370016A0000006770101110213123456789012353037645802TH540512.50";
  const decode = (tpl, ctx = CONTEXT) => decodeQrSvg(compileRender(tpl, ctx));
  const a = decode("{{ '0812345678' | promptpay_qr_svg: 10000 }}");
  assert.equal(a.text, withAmount + "6304" + crc(withAmount + "6304"));
  assert.equal(a.rsOk, true);
  const b = decode("{{ '0812345678' | promptpay_qr_svg }}");
  assert.equal(b.text, noAmount + "6304" + crc(noAmount + "6304"));
  const c = decode("{{ '1-2345-67890-12-3' | promptpay_qr_svg: amount: 12.5 }}");
  assert.equal(c.text, taxId + "6304" + crc(taxId + "6304"));
  // Falls back to the store's configured PromptPay proxy.
  const d = decode("{{ store | promptpay_qr_svg: 10000 }}");
  assert.equal(d.text, a.text);
  assert.equal(compileRender("{{ 'not-an-id' | promptpay_qr_svg }}"), "");
});

test("Code 128 barcode encodes start code, data, checksum and stop", async () => {
  const Q = await import("../../dist/filters/qr.js");
  // "ABC-1234": Start B, A B C -, Code C, 12 34, checksum, Stop
  const v = Q.code128Values("ABC-1234");
  assert.deepEqual(v.slice(0, -2), [104, 33, 34, 35, 13, 99, 12, 34]);
  let sum = v[0];
  for (let i = 1; i < v.length - 2; i++) sum += v[i] * i;
  assert.equal(v[v.length - 2], sum % 103);
  assert.equal(v[v.length - 1], 106);
  assert.deepEqual(Q.code128Values("123456").slice(0, -2), [105, 12, 34, 56]);
});

test("aliases resolve to the same implementation as their canonical filter", () => {
  const pairs = [["upper", "upcase"], ["lower", "downcase"], ["t", "translate"], ["trim", "strip"], ["length", "size"], ["handle", "handleize"]];
  const samples = {
    upper: "{{ 'Hello World' | F }}", lower: "{{ 'Hello World' | F }}", t: "{{ 'general.hello' | F: name: 'TK' }}",
    trim: "{{ '  x  ' | F }}", length: "{{ store.items | F }}", handle: "{{ \"Hello World!\" | F }}",
  };
  for (const [alias, canon] of pairs) {
    const tpl = samples[alias];
    assert.equal(compileRender(tpl.replace("| F", "| " + alias)), compileRender(tpl.replace("| F", "| " + canon)), alias);
  }
  const aliasEntries = registry.filter((f) => f.aliasOf).map((f) => f.name + "->" + f.aliasOf).sort();
  assert.deepEqual(aliasEntries, ["handle->handleize", "length->size", "lower->downcase", "t->translate", "trim->strip", "upper->upcase"]);
});

test("unknown filters are still rejected at compile time", () => {
  const c = S.compileSolid("{{ 'x' | not_a_filter }}");
  assert.equal(c.ok, false);
  assert.ok(c.diagnostics.some((d) => d.code === "UNKNOWN_FILTER"));
});

test("browser build renders the same filter output as Node", () => {
  const ctx = { Intl, TextEncoder, TextDecoder, CustomEvent: class {} };
  ctx.globalThis = ctx;
  vm.runInNewContext(readFileSync(new URL("../../docs/assets/solid.browser.js", import.meta.url), "utf8"), ctx);
  const B = ctx.VendiacSolid;
  assert.equal(B.ALLOWED_FILTERS.length, S.ALLOWED_FILTERS.length);
  for (const name of names) {
    const tpls = CASES[name];
    const got = tpls.map((t) => B.renderSolid(t, CONTEXT)).join("\n");
    assert.equal(got, EXPECTED[name], "browser mismatch for " + name);
  }
});

// ---------------- Coverage gate ----------------
test("coverage gate: every registered filter has a real implementation and a passing compile+render test", async () => {
  const { EXTENDED_FILTERS } = await import("../../dist/filters/index.js");
  const legacy = new Set([...readFileSync(new URL("../../src/solid-filters.ts", import.meta.url), "utf8").matchAll(/^\s*case "([a-z_]+)":/gm)].map((m) => m[1]));
  const missingImpl = [];
  const missingTest = [];
  const notPassing = [];
  for (const entry of registry) {
    const n = entry.name;
    const canon = n === "upcase" ? "upper" : n === "downcase" ? "lower" : n;
    const implemented = Object.prototype.hasOwnProperty.call(EXTENDED_FILTERS, canon) || legacy.has(canon);
    if (!implemented) missingImpl.push(n);
    if (!Array.isArray(CASES[n]) || CASES[n].length === 0 || typeof EXPECTED[n] !== "string") missingTest.push(n);
    else if (!passed.has(n)) notPassing.push(n);
    // Not a silent passthrough: rendering the filter must be accepted by the compiler.
    const probe = S.compileSolid("{{ 'probe' | " + n + " }}");
    if (probe.diagnostics.some((d) => d.code === "UNKNOWN_FILTER")) missingImpl.push(n + " (rejected by compiler)");
  }
  assert.deepEqual(missingImpl, [], "registered filters without implementation");
  assert.deepEqual(missingTest, [], "registered filters without compile+render test");
  assert.deepEqual(notPassing, [], "registered filters whose compile+render test did not pass");
  assert.equal(passed.size, registry.length);
  const extraCases = Object.keys(CASES).filter((n) => !names.includes(n));
  assert.deepEqual(extraCases, [], "tests for filters that are not registered");
});
