// Independent QR Code decoder used to prove qr_code_svg / promptpay_qr_svg output.
// Reads the SVG path back into a module matrix, reads format info, unmasks, walks the zigzag,
// de-interleaves blocks, verifies Reed-Solomon syndromes and decodes byte-mode segments.

const ECC_CODEWORDS_PER_BLOCK = {
  L: [0, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  M: [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
  Q: [0, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  H: [0, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
};
const NUM_ECC_BLOCKS = {
  L: [0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
  M: [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
  Q: [0, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
  H: [0, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81],
};

function gfMul(x, y) {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z & 0xff;
}
const EXP = new Array(512), LOG = new Array(256);
{
  let x = 1;
  for (let i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x = gfMul(x, 2); }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
}
function gfPow(i) { return EXP[((i % 255) + 255) % 255]; }

/** Evaluates the Reed-Solomon syndromes; all zero means the block is a valid codeword. */
function syndromesZero(block, eccLen) {
  for (let i = 0; i < eccLen; i++) {
    let s = 0;
    for (const b of block) s = gfMul(s, gfPow(i)) ^ b;
    if (s !== 0) return false;
  }
  return true;
}

export function svgToMatrix(svg) {
  const vb = /viewBox="0 0 (\d+) (\d+)"/.exec(svg);
  if (!vb) throw new Error("no viewBox");
  const dim = Number(vb[1]);
  const size = dim - 8;
  const m = Array.from({ length: size }, () => new Array(size).fill(false));
  const d = /<path d="([^"]*)"/.exec(svg)[1];
  const re = /M(\d+) (\d+)h(\d+)v1h-\d+z/g;
  let mm;
  while ((mm = re.exec(d))) {
    const x = Number(mm[1]) - 4, y = Number(mm[2]) - 4, run = Number(mm[3]);
    for (let k = 0; k < run; k++) m[y][x + k] = true;
  }
  return m;
}

function alignmentPositions(ver) {
  if (ver === 1) return [];
  const numAlign = Math.floor(ver / 7) + 2;
  const size = ver * 4 + 17;
  const step = ver === 32 ? 26 : Math.ceil((ver * 4 + 4) / (numAlign * 2 - 2)) * 2;
  const result = [6];
  for (let pos = size - 7; result.length < numAlign; pos -= step) result.splice(1, 0, pos);
  return result;
}

function functionMask(version) {
  const size = version * 4 + 17;
  const f = Array.from({ length: size }, () => new Array(size).fill(false));
  const mark = (x, y) => { if (x >= 0 && y >= 0 && x < size && y < size) f[y][x] = true; };
  for (let i = 0; i < size; i++) { mark(6, i); mark(i, 6); }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) mark(cx + dx, cy + dy);
  }
  const align = alignmentPositions(version);
  const n = align.length;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    if ((i === 0 && j === 0) || (i === 0 && j === n - 1) || (i === n - 1 && j === 0)) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) mark(align[i] + dx, align[j] + dy);
  }
  for (let i = 0; i <= 5; i++) mark(8, i);
  mark(8, 7); mark(8, 8); mark(7, 8);
  for (let i = 9; i < 15; i++) mark(14 - i, 8);
  for (let i = 0; i < 8; i++) mark(size - 1 - i, 8);
  for (let i = 8; i < 15; i++) mark(8, size - 15 + i);
  mark(8, size - 8);
  if (version >= 7) {
    for (let i = 0; i < 18; i++) {
      const a = size - 11 + (i % 3), b = Math.floor(i / 3);
      mark(a, b); mark(b, a);
    }
  }
  return f;
}

function maskBit(mask, x, y) {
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

function readFormat(m) {
  const bits = [];
  for (let i = 0; i <= 5; i++) bits[i] = m[i][8];
  bits[6] = m[7][8];
  bits[7] = m[8][8];
  bits[8] = m[8][7];
  for (let i = 9; i < 15; i++) bits[i] = m[8][14 - i];
  let v = 0;
  for (let i = 0; i < 15; i++) v |= (bits[i] ? 1 : 0) << i;
  v ^= 0x5412;
  // verify BCH
  let rem = v >>> 10;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  const ok = ((v >>> 10) << 10 | rem) === v;
  const eclBits = v >>> 13;
  const level = { 1: "L", 0: "M", 3: "Q", 2: "H" }[eclBits];
  return { level, mask: (v >>> 10) & 7, ok };
}

export function decodeQrSvg(svg) {
  const m = svgToMatrix(svg).map((r) => r.slice());
  const size = m.length;
  const version = (size - 17) / 4;
  const fmt = readFormat(m);
  if (!fmt.ok) throw new Error("format info BCH check failed");
  const fn = functionMask(version);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fn[y][x] && maskBit(fmt.mask, x, y)) m[y][x] = !m[y][x];
  const bits = [];
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - vert : vert;
        if (!fn[y][x]) bits.push(m[y][x] ? 1 : 0);
      }
    }
  }
  const codewords = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
    codewords.push(b);
  }
  // de-interleave
  const level = fmt.level;
  const numBlocks = NUM_ECC_BLOCKS[level][version];
  const eccLen = ECC_CODEWORDS_PER_BLOCK[level][version];
  const raw = codewords.length;
  const shortLen = Math.floor(raw / numBlocks);
  const numShort = numBlocks - (raw % numBlocks);
  const blocks = Array.from({ length: numBlocks }, () => []);
  let idx = 0;
  for (let i = 0; i < shortLen + 1; i++) {
    for (let j = 0; j < numBlocks; j++) {
      if (i === shortLen - eccLen && j < numShort) continue;
      if (idx < codewords.length) blocks[j].push(codewords[idx++]);
    }
  }
  let rsOk = true;
  for (const b of blocks) if (!syndromesZero(b, eccLen)) rsOk = false;
  const data = [];
  for (const b of blocks) data.push(...b.slice(0, b.length - eccLen));
  const dbits = [];
  for (const b of data) for (let i = 7; i >= 0; i--) dbits.push((b >>> i) & 1);
  let p = 0;
  const take = (n) => { let v = 0; for (let i = 0; i < n; i++) v = (v << 1) | (dbits[p++] ?? 0); return v; };
  const bytes = [];
  while (p + 4 <= dbits.length) {
    const mode = take(4);
    if (mode === 0) break;
    if (mode !== 4) throw new Error("unsupported mode " + mode);
    const len = take(version <= 9 ? 8 : 16);
    for (let i = 0; i < len; i++) bytes.push(take(8));
  }
  return { text: new TextDecoder().decode(new Uint8Array(bytes)), version, level, mask: fmt.mask, rsOk };
}
