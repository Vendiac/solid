/** Vendiac-native code filters: QR Code (ISO/IEC 18004, byte mode), PromptPay EMVCo payloads, Code 128 barcodes. */

import { safe } from "./safe-html.js";
import { crc16ccitt } from "./crypto-encoding.js";
import { str, toNum, escapeAttrValue, clampInt, isRecord, rec, scopeOf, type FilterEnv, type NamedArgs } from "./util.js";

type Impl = (val: unknown, args: unknown[], env: FilterEnv, n: NamedArgs) => unknown;

// ------------------------------------------------------------------ QR Code
// Tables indexed by version (1..40); index 0 unused.
const ECC_CODEWORDS_PER_BLOCK: Record<string, number[]> = {
  L: [0, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  M: [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
  Q: [0, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  H: [0, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
};
const NUM_ECC_BLOCKS: Record<string, number[]> = {
  L: [0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
  M: [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
  Q: [0, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
  H: [0, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81],
};
const ECL_FORMAT_BITS: Record<string, number> = { L: 1, M: 0, Q: 3, H: 2 };

function rawDataModules(ver: number): number {
  let result = (16 * ver + 128) * ver + 64;
  if (ver >= 2) {
    const numAlign = Math.floor(ver / 7) + 2;
    result -= (25 * numAlign - 10) * numAlign - 55;
    if (ver >= 7) result -= 36;
  }
  return result;
}

function dataCodewords(ver: number, ecl: string): number {
  return Math.floor(rawDataModules(ver) / 8) - ECC_CODEWORDS_PER_BLOCK[ecl][ver] * NUM_ECC_BLOCKS[ecl][ver];
}

// Galois field GF(256) with primitive polynomial 0x11D.
function gfMul(x: number, y: number): number {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z & 0xff;
}

function rsDivisor(degree: number): number[] {
  const result = new Array<number>(degree).fill(0);
  result[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < result.length; j++) {
      result[j] = gfMul(result[j], root);
      if (j + 1 < result.length) result[j] ^= result[j + 1];
    }
    root = gfMul(root, 0x02);
  }
  return result;
}

function rsRemainder(data: number[], divisor: number[]): number[] {
  const result = new Array<number>(divisor.length).fill(0);
  for (const b of data) {
    const factor = b ^ (result.shift() as number);
    result.push(0);
    divisor.forEach((coef, i) => { result[i] ^= gfMul(coef, factor); });
  }
  return result;
}

function alignmentPositions(ver: number): number[] {
  if (ver === 1) return [];
  const numAlign = Math.floor(ver / 7) + 2;
  const size = ver * 4 + 17;
  const step = ver === 32 ? 26 : Math.ceil((ver * 4 + 4) / (numAlign * 2 - 2)) * 2;
  const result = [6];
  for (let pos = size - 7; result.length < numAlign; pos -= step) result.splice(1, 0, pos);
  return result;
}

export interface QrMatrix { size: number; version: number; modules: boolean[][]; mask: number }

class QrCanvas {
  size: number;
  modules: boolean[][];
  reserved: boolean[][];
  constructor(readonly version: number, readonly ecl: string) {
    this.size = version * 4 + 17;
    this.modules = Array.from({ length: this.size }, () => new Array<boolean>(this.size).fill(false));
    this.reserved = Array.from({ length: this.size }, () => new Array<boolean>(this.size).fill(false));
  }
  set(x: number, y: number, dark: boolean, reserve = true): void {
    this.modules[y][x] = dark;
    if (reserve) this.reserved[y][x] = true;
  }
  drawFunctionPatterns(): void {
    const size = this.size;
    for (let i = 0; i < size; i++) {
      this.set(6, i, i % 2 === 0);
      this.set(i, 6, i % 2 === 0);
    }
    this.finder(3, 3);
    this.finder(size - 4, 3);
    this.finder(3, size - 4);
    const align = alignmentPositions(this.version);
    const n = align.length;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if ((i === 0 && j === 0) || (i === 0 && j === n - 1) || (i === n - 1 && j === 0)) continue;
        this.alignment(align[i], align[j]);
      }
    }
    this.drawFormat(0);
    this.drawVersion();
  }
  finder(cx: number, cy: number): void {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const dist = Math.max(Math.abs(dx), Math.abs(dy));
        const x = cx + dx, y = cy + dy;
        if (x >= 0 && x < this.size && y >= 0 && y < this.size) this.set(x, y, dist !== 2 && dist !== 4);
      }
    }
  }
  alignment(cx: number, cy: number): void {
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) this.set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }
  drawFormat(mask: number): void {
    const data = (ECL_FORMAT_BITS[this.ecl] << 3) | mask;
    let rem = data;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    const bits = ((data << 10) | rem) ^ 0x5412;
    const bit = (i: number) => ((bits >>> i) & 1) !== 0;
    const size = this.size;
    for (let i = 0; i <= 5; i++) this.set(8, i, bit(i));
    this.set(8, 7, bit(6));
    this.set(8, 8, bit(7));
    this.set(7, 8, bit(8));
    for (let i = 9; i < 15; i++) this.set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) this.set(size - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) this.set(8, size - 15 + i, bit(i));
    this.set(8, size - 8, true);
  }
  drawVersion(): void {
    if (this.version < 7) return;
    let rem = this.version;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    const bits = (this.version << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const dark = ((bits >>> i) & 1) !== 0;
      const a = this.size - 11 + (i % 3), b = Math.floor(i / 3);
      this.set(a, b, dark);
      this.set(b, a, dark);
    }
  }
  drawCodewords(data: number[]): void {
    let i = 0;
    const size = this.size;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) {
        for (let j = 0; j < 2; j++) {
          const x = right - j;
          const upward = ((right + 1) & 2) === 0;
          const y = upward ? size - 1 - vert : vert;
          if (!this.reserved[y][x] && i < data.length * 8) {
            this.modules[y][x] = ((data[i >>> 3] >>> (7 - (i & 7))) & 1) !== 0;
            i++;
          }
        }
      }
    }
  }
  maskBit(mask: number, x: number, y: number): boolean {
    switch (mask) {
      case 0: return (x + y) % 2 === 0;
      case 1: return y % 2 === 0;
      case 2: return x % 3 === 0;
      case 3: return (x + y) % 3 === 0;
      case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
      case 5: return ((x * y) % 2) + ((x * y) % 3) === 0;
      case 6: return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
      default: return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
    }
  }
  applyMask(mask: number): void {
    for (let y = 0; y < this.size; y++) for (let x = 0; x < this.size; x++) {
      if (!this.reserved[y][x] && this.maskBit(mask, x, y)) this.modules[y][x] = !this.modules[y][x];
    }
  }
  penalty(): number {
    const size = this.size;
    const m = this.modules;
    let score = 0;
    const N1 = 3, N2 = 3, N3 = 40, N4 = 10;
    const lineScore = (line: boolean[]): number => {
      let s = 0;
      let runColor = line[0], runLen = 1;
      const runs: [boolean, number][] = [];
      for (let i = 1; i < line.length; i++) {
        if (line[i] === runColor) runLen++;
        else { runs.push([runColor, runLen]); runColor = line[i]; runLen = 1; }
      }
      runs.push([runColor, runLen]);
      for (const [, len] of runs) if (len >= 5) s += N1 + (len - 5);
      // Finder-like patterns 1:1:3:1:1 with 4 light modules on either side.
      const ext: [boolean, number][] = [[false, size], ...runs, [false, size]];
      for (let k = 1; k + 5 < ext.length; k++) {
        const [c0, l0] = ext[k];
        if (!c0) continue;
        const ok = ext[k + 1][0] === false && ext[k + 1][1] === l0 && ext[k + 2][0] === true && ext[k + 2][1] === l0 * 3
          && ext[k + 3][0] === false && ext[k + 3][1] === l0 && ext[k + 4][0] === true && ext[k + 4][1] === l0;
        if (!ok) continue;
        if (ext[k - 1][0] === false && ext[k - 1][1] >= l0 * 4) s += N3;
        if (ext[k + 5][0] === false && ext[k + 5][1] >= l0 * 4) s += N3;
      }
      return s;
    };
    for (let y = 0; y < size; y++) score += lineScore(m[y]);
    for (let x = 0; x < size; x++) score += lineScore(m.map((row) => row[x]));
    for (let y = 0; y < size - 1; y++) for (let x = 0; x < size - 1; x++) {
      const c = m[y][x];
      if (c === m[y][x + 1] && c === m[y + 1][x] && c === m[y + 1][x + 1]) score += N2;
    }
    let dark = 0;
    for (const row of m) for (const c of row) if (c) dark++;
    const total = size * size;
    const k = Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1;
    score += Math.max(0, k) * N4;
    return score;
  }
}

function addEccAndInterleave(data: number[], ver: number, ecl: string): number[] {
  const numBlocks = NUM_ECC_BLOCKS[ecl][ver];
  const blockEccLen = ECC_CODEWORDS_PER_BLOCK[ecl][ver];
  const rawCodewords = Math.floor(rawDataModules(ver) / 8);
  const numShortBlocks = numBlocks - (rawCodewords % numBlocks);
  const shortBlockLen = Math.floor(rawCodewords / numBlocks);
  const blocks: number[][] = [];
  const rsDiv = rsDivisor(blockEccLen);
  for (let i = 0, k = 0; i < numBlocks; i++) {
    const dat = data.slice(k, k + shortBlockLen - blockEccLen + (i < numShortBlocks ? 0 : 1));
    k += dat.length;
    const ecc = rsRemainder(dat, rsDiv);
    if (i < numShortBlocks) dat.push(0);
    blocks.push(dat.concat(ecc));
  }
  const result: number[] = [];
  for (let i = 0; i < blocks[0].length; i++) {
    blocks.forEach((block, j) => {
      if (i !== shortBlockLen - blockEccLen || j >= numShortBlocks) result.push(block[i]);
    });
  }
  return result;
}

/** Encodes text as a QR Code (byte mode, UTF-8). Returns null if the data does not fit version 40. */
export function encodeQr(text: string, ecl = "M"): QrMatrix | null {
  const level = ["L", "M", "Q", "H"].includes(ecl.toUpperCase()) ? ecl.toUpperCase() : "M";
  const bytes = Array.from(new TextEncoder().encode(text));
  let version = 0;
  for (let v = 1; v <= 40; v++) {
    const ccBits = v <= 9 ? 8 : 16;
    if (4 + ccBits + bytes.length * 8 <= dataCodewords(v, level) * 8) { version = v; break; }
  }
  if (!version) return null;
  const bits: number[] = [];
  const append = (val: number, len: number) => { for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
  append(0b0100, 4);
  append(bytes.length, version <= 9 ? 8 : 16);
  for (const b of bytes) append(b, 8);
  const capacityBits = dataCodewords(version, level) * 8;
  append(0, Math.min(4, capacityBits - bits.length));
  append(0, (8 - (bits.length % 8)) % 8);
  for (let pad = 0xec; bits.length < capacityBits; pad ^= 0xec ^ 0x11) append(pad, 8);
  const data: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
    data.push(b);
  }
  const all = addEccAndInterleave(data, version, level);
  const canvas = new QrCanvas(version, level);
  canvas.drawFunctionPatterns();
  canvas.drawCodewords(all);
  let bestMask = 0, bestPenalty = Infinity;
  for (let mask = 0; mask < 8; mask++) {
    canvas.applyMask(mask);
    canvas.drawFormat(mask);
    const p = canvas.penalty();
    if (p < bestPenalty) { bestPenalty = p; bestMask = mask; }
    canvas.applyMask(mask); // undo
  }
  canvas.applyMask(bestMask);
  canvas.drawFormat(bestMask);
  return { size: canvas.size, version, modules: canvas.modules, mask: bestMask };
}

export function qrToSvg(qr: QrMatrix, px: number, label: string): string {
  const quiet = 4;
  const dim = qr.size + quiet * 2;
  let path = "";
  for (let y = 0; y < qr.size; y++) {
    let x = 0;
    while (x < qr.size) {
      if (qr.modules[y][x]) {
        let run = 1;
        while (x + run < qr.size && qr.modules[y][x + run]) run++;
        path += "M" + (x + quiet) + " " + (y + quiet) + "h" + run + "v1h-" + run + "z";
        x += run;
      } else x++;
    }
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + dim + " " + dim + '" width="' + px + '" height="' + px + '" shape-rendering="crispEdges" role="img" aria-label="' + escapeAttrValue(label) + '" data-qr-version="' + qr.version + '"><rect width="100%" height="100%" fill="#ffffff"/><path d="' + path + '" fill="#000000"/></svg>';
}

// ------------------------------------------------------------------ PromptPay (EMVCo merchant-presented QR)
function tlv(id: string, value: string): string {
  return id + String(value.length).padStart(2, "0") + value;
}

export interface PromptPayTarget { type: "phone" | "national_id" | "ewallet"; tag: string; value: string }

/** Normalizes a PromptPay proxy: Thai mobile (08x...) -> 0066xxxxxxxxx, 13-digit national/tax id, 15-digit e-wallet id. */
export function normalizePromptPay(id: string): PromptPayTarget | null {
  const digits = id.replace(/[^\d]/g, "");
  if (/^66\d{9}$/.test(digits) && /^[689]/.test(digits.slice(2))) return { type: "phone", tag: "01", value: "00" + digits };
  if (digits.length === 10 && digits.startsWith("0")) return { type: "phone", tag: "01", value: "0066" + digits.slice(1) };
  if (digits.length === 13) return { type: "national_id", tag: "02", value: digits };
  if (digits.length === 15) return { type: "ewallet", tag: "03", value: digits };
  return null;
}

export function promptPayPayload(id: string, amount?: number | null): string | null {
  const target = normalizePromptPay(id);
  if (!target) return null;
  const hasAmount = amount !== undefined && amount !== null && Number.isFinite(amount) && amount > 0;
  let payload = tlv("00", "01") + tlv("01", hasAmount ? "12" : "11");
  payload += tlv("29", tlv("00", "A000000677010111") + tlv(target.tag, target.value));
  payload += tlv("53", "764") + tlv("58", "TH");
  if (hasAmount) payload += tlv("54", (amount as number).toFixed(2));
  payload += "6304";
  const crc = crc16ccitt(new TextEncoder().encode(payload));
  return payload + crc.toString(16).toUpperCase().padStart(4, "0");
}

// ------------------------------------------------------------------ Code 128 (auto subset B/C)
const C128 = [
  "212222", "222122", "222221", "121223", "121322", "131222", "122213", "122312", "132212", "221213",
  "221312", "231212", "112232", "122132", "122231", "113222", "123122", "123221", "223211", "221132",
  "221231", "213212", "223112", "312131", "311222", "321122", "321221", "312212", "322112", "322211",
  "212123", "212321", "232121", "111323", "131123", "131321", "112313", "132113", "132311", "211313",
  "231113", "231311", "112133", "112331", "132131", "113123", "113321", "133121", "313121", "211331",
  "231131", "213113", "213311", "213131", "311123", "311321", "331121", "312113", "312311", "332111",
  "314111", "221411", "431111", "111224", "111422", "121124", "121421", "141122", "141221", "112214",
  "112412", "122114", "122411", "142112", "142211", "241211", "221114", "413111", "241112", "134111",
  "111242", "121142", "121241", "114212", "124112", "124211", "411212", "421112", "421211", "212141",
  "214121", "412121", "111143", "111341", "131141", "114113", "114311", "411113", "411311", "113141",
  "114131", "311141", "411131", "211412", "211214", "211232", "2331112",
];

export function code128Values(text: string): number[] | null {
  if (!text || text.length > 80) return null;
  for (const ch of text) { const c = ch.charCodeAt(0); if (c < 32 || c > 126) return null; }
  const values: number[] = [];
  let i = 0;
  let setC = /^\d{4,}/.test(text) || /^\d{2}$/.test(text);
  values.push(setC ? 105 : 104);
  while (i < text.length) {
    if (setC) {
      let digits = 0;
      while (i + digits < text.length && /\d/.test(text[i + digits])) digits++;
      if (digits >= 2) {
        const pairs = Math.floor(digits / 2);
        for (let k = 0; k < pairs; k++) values.push(Number(text.slice(i + k * 2, i + k * 2 + 2)));
        i += pairs * 2;
        if (i < text.length) { values.push(100); setC = false; }
      } else { values.push(100); setC = false; }
    } else {
      let digits = 0;
      while (i + digits < text.length && /\d/.test(text[i + digits])) digits++;
      const atEnd = i + digits === text.length;
      if (digits >= 6 || (atEnd && digits >= 4)) { values.push(99); setC = true; continue; }
      values.push(text.charCodeAt(i) - 32);
      i++;
    }
  }
  let checksum = values[0];
  for (let k = 1; k < values.length; k++) checksum += values[k] * k;
  values.push(checksum % 103);
  values.push(106);
  return values;
}

export function code128Svg(text: string, height: number, moduleWidth: number, showText: boolean): string | null {
  const values = code128Values(text);
  if (!values) return null;
  const quiet = 10;
  let x = quiet;
  let rects = "";
  for (const v of values) {
    const pattern = C128[v];
    for (let k = 0; k < pattern.length; k++) {
      const w = Number(pattern[k]);
      if (k % 2 === 0) rects += '<rect x="' + x + '" y="0" width="' + w + '" height="' + height + '"/>';
      x += w;
    }
  }
  const width = x + quiet;
  const textH = showText ? 14 : 0;
  const label = showText ? '<text x="' + width / 2 + '" y="' + (height + 11) + '" text-anchor="middle" font-family="monospace" font-size="11" fill="#000">' + text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;") + "</text>" : "";
  const px = width * moduleWidth;
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + width + " " + (height + textH) + '" width="' + px + '" height="' + (height + textH) * moduleWidth + '" shape-rendering="crispEdges" role="img" aria-label="' + escapeAttrValue(text) + '"><rect width="100%" height="100%" fill="#fff"/><g fill="#000">' + rects + "</g>" + label + "</svg>";
}

export const qrFilters: Record<string, Impl> = {
  qr_code_svg: (val, args, _env, n) => {
    const text = isRecord(val) ? str(val.payload ?? val.url ?? val.value ?? "") : str(val);
    if (!text) return "";
    const ecl = str(n?.level ?? args[1] ?? "M") || "M";
    const qr = encodeQr(text, ecl);
    if (!qr) return "";
    const px = clampInt(n?.size ?? args[0], 16, 2048, 256);
    return safe(qrToSvg(qr, px, str(n?.label ?? "QR code")));
  },
  promptpay_qr_svg: (val, args, env, n) => {
    let id = "";
    let amount: number | null = null;
    let minor = false;
    if (isRecord(val)) {
      id = str(val.proxy ?? val.promptpay_id ?? val.phone ?? val.id ?? "");
      if (val.amount !== undefined) { amount = toNum(val.amount); minor = Number.isInteger(amount) && val.amount_unit !== "baht"; }
    } else id = str(val);
    if (!id) {
      const store = rec(scopeOf(env).store);
      const pp = rec(store.promptpay);
      id = str(pp.proxy ?? pp.id ?? store.promptpay_id ?? "");
    }
    const amountArg = n?.amount ?? args[0];
    if (amountArg !== undefined && amountArg !== null && amountArg !== "") {
      amount = toNum(amountArg);
      minor = Number.isInteger(amount);
    }
    if (amount !== null && minor) amount = amount / 100;
    const payload = promptPayPayload(id, amount);
    if (!payload) return "";
    const qr = encodeQr(payload, str(n?.level ?? "M") || "M");
    if (!qr) return "";
    const px = clampInt(n?.size ?? args[1], 16, 2048, 256);
    return safe(qrToSvg(qr, px, "PromptPay QR"));
  },
  barcode_svg: (val, args, _env, n) => {
    const text = str(val);
    const height = clampInt(n?.height ?? args[0], 10, 400, 60);
    const showText = (n?.text ?? true) !== false;
    const svg = code128Svg(text, height, 2, showText);
    return svg ? safe(svg) : "";
  },
};
