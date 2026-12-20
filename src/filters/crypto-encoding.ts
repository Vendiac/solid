/** Encoding, hashing and checksum filters: base64 (standard + URL-safe), MD5, SHA-1, SHA-256, HMAC, BLAKE3, CRC-32. */

import { str, type FilterEnv, type NamedArgs } from "./util.js";

type HashAlgo = "md5" | "sha1" | "sha256";

interface NodeCryptoLike {
  createHash(algo: string): { update(data: Uint8Array): { digest(enc: "hex"): string } };
  createHmac(algo: string, key: Uint8Array): { update(data: Uint8Array): { digest(enc: "hex"): string } };
}

/** Node's built-in crypto when running on Node (process.getBuiltinModule, Node >= 20.16); null in browsers. */
function nodeCrypto(): NodeCryptoLike | null {
  const p = (globalThis as { process?: { getBuiltinModule?: (id: string) => unknown } }).process;
  if (p && typeof p.getBuiltinModule === "function") {
    try {
      const c = p.getBuiltinModule("node:crypto") as NodeCryptoLike | undefined;
      if (c && typeof c.createHash === "function") return c;
    } catch { /* fall back to the pure implementation */ }
  }
  return null;
}

const utf8 = (s: string): Uint8Array => new TextEncoder().encode(s);

function hex(bytes: ArrayLike<number>): string {
  let out = "";
  for (let i = 0; i < bytes.length; i++) out += bytes[i].toString(16).padStart(2, "0");
  return out;
}

// ---------------------------------------------------------------- MD5 (RFC 1321), pure implementation
const MD5_S = [7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21];
const MD5_K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) >>> 0);

function md5Pure(msg: Uint8Array): string {
  const len = msg.length;
  const total = (((len + 8) >> 6) + 1) << 6;
  const buf = new Uint8Array(total);
  buf.set(msg);
  buf[len] = 0x80;
  const bits = len * 8;
  const dv = new DataView(buf.buffer);
  dv.setUint32(total - 8, bits >>> 0, true);
  dv.setUint32(total - 4, Math.floor(bits / 4294967296), true);
  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  const M = new Uint32Array(16);
  for (let off = 0; off < total; off += 64) {
    for (let i = 0; i < 16; i++) M[i] = dv.getUint32(off + i * 4, true);
    let A = a0, B = b0, C = c0, D = d0;
    for (let i = 0; i < 64; i++) {
      let F: number, g: number;
      if (i < 16) { F = (B & C) | (~B & D); g = i; }
      else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
      else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; }
      else { F = C ^ (B | ~D); g = (7 * i) % 16; }
      F = (F + A + MD5_K[i] + M[g]) >>> 0;
      A = D; D = C; C = B;
      const s = MD5_S[i];
      B = (B + ((F << s) | (F >>> (32 - s)))) >>> 0;
    }
    a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0;
  }
  const out = new Uint8Array(16);
  const odv = new DataView(out.buffer);
  odv.setUint32(0, a0, true); odv.setUint32(4, b0, true); odv.setUint32(8, c0, true); odv.setUint32(12, d0, true);
  return hex(out);
}

// ---------------------------------------------------------------- SHA-1 / SHA-256, pure implementations
function padBE(msg: Uint8Array): Uint8Array {
  const len = msg.length;
  const total = (((len + 8) >> 6) + 1) << 6;
  const buf = new Uint8Array(total);
  buf.set(msg);
  buf[len] = 0x80;
  const dv = new DataView(buf.buffer);
  const bits = len * 8;
  dv.setUint32(total - 8, Math.floor(bits / 4294967296), false);
  dv.setUint32(total - 4, bits >>> 0, false);
  return buf;
}

function sha1Pure(msg: Uint8Array): string {
  const buf = padBE(msg);
  const dv = new DataView(buf.buffer);
  let h0 = 0x67452301, h1 = 0xefcdab89, h2 = 0x98badcfe, h3 = 0x10325476, h4 = 0xc3d2e1f0;
  const w = new Uint32Array(80);
  for (let off = 0; off < buf.length; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4, false);
    for (let i = 16; i < 80; i++) { const x = w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16]; w[i] = (x << 1) | (x >>> 31); }
    let a = h0, b = h1, c = h2, d = h3, e = h4;
    for (let i = 0; i < 80; i++) {
      let f: number, k: number;
      if (i < 20) { f = (b & c) | (~b & d); k = 0x5a827999; }
      else if (i < 40) { f = b ^ c ^ d; k = 0x6ed9eba1; }
      else if (i < 60) { f = (b & c) | (b & d) | (c & d); k = 0x8f1bbcdc; }
      else { f = b ^ c ^ d; k = 0xca62c1d6; }
      const t = ((((a << 5) | (a >>> 27)) + f + e + k + w[i]) >>> 0);
      e = d; d = c; c = ((b << 30) | (b >>> 2)) >>> 0; b = a; a = t;
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0; h4 = (h4 + e) >>> 0;
  }
  return [h0, h1, h2, h3, h4].map((x) => x.toString(16).padStart(8, "0")).join("");
}

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);

function sha256Pure(msg: Uint8Array): string {
  const buf = padBE(msg);
  const dv = new DataView(buf.buffer);
  const H = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const w = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  for (let off = 0; off < buf.length; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
  }
  return Array.from(H).map((x) => x.toString(16).padStart(8, "0")).join("");
}

export function hashHex(algo: HashAlgo, data: Uint8Array): string {
  const nc = nodeCrypto();
  if (nc) {
    try { return nc.createHash(algo).update(data).digest("hex"); } catch { /* pure fallback (e.g. MD5 disabled by OpenSSL policy) */ }
  }
  return algo === "md5" ? md5Pure(data) : algo === "sha1" ? sha1Pure(data) : sha256Pure(data);
}

function hashPure(algo: "sha1" | "sha256", data: Uint8Array): string {
  return algo === "sha1" ? sha1Pure(data) : sha256Pure(data);
}

export function hmacHex(algo: "sha1" | "sha256", key: Uint8Array, data: Uint8Array): string {
  const nc = nodeCrypto();
  if (nc) {
    try { return nc.createHmac(algo, key).update(data).digest("hex"); } catch { /* pure fallback */ }
  }
  const block = 64;
  let k = key;
  if (k.length > block) k = hexToBytes(hashPure(algo, k));
  const ipad = new Uint8Array(block), opad = new Uint8Array(block);
  for (let i = 0; i < block; i++) { const b = i < k.length ? k[i] : 0; ipad[i] = b ^ 0x36; opad[i] = b ^ 0x5c; }
  const inner = hexToBytes(hashPure(algo, concatBytes(ipad, data)));
  return hashPure(algo, concatBytes(opad, inner));
}

function concatBytes(a: Uint8Array, b: Uint8Array): Uint8Array {
  const out = new Uint8Array(a.length + b.length);
  out.set(a); out.set(b, a.length);
  return out;
}

function hexToBytes(h: string): Uint8Array {
  const out = new Uint8Array(h.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(h.slice(i * 2, i * 2 + 2), 16);
  return out;
}

// ---------------------------------------------------------------- BLAKE3 (pure TypeScript, verified against official test vectors)
const B3_IV = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
const B3_PERM = [2, 6, 3, 10, 7, 0, 4, 13, 1, 11, 12, 5, 9, 14, 15, 8];
const B3_CHUNK_START = 1, B3_CHUNK_END = 2, B3_PARENT = 4, B3_ROOT = 8;

function b3Compress(cv: Uint32Array, block: Uint32Array, counter: number, blockLen: number, flags: number): Uint32Array {
  const s = new Uint32Array(16);
  s.set(cv, 0);
  s.set(B3_IV.subarray(0, 4), 8);
  s[12] = counter >>> 0;
  s[13] = Math.floor(counter / 4294967296) >>> 0;
  s[14] = blockLen;
  s[15] = flags;
  let m = Uint32Array.from(block);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  const g = (a: number, b: number, c: number, d: number, x: number, y: number) => {
    s[a] = (s[a] + s[b] + x) >>> 0;
    s[d] = rotr(s[d] ^ s[a], 16);
    s[c] = (s[c] + s[d]) >>> 0;
    s[b] = rotr(s[b] ^ s[c], 12);
    s[a] = (s[a] + s[b] + y) >>> 0;
    s[d] = rotr(s[d] ^ s[a], 8);
    s[c] = (s[c] + s[d]) >>> 0;
    s[b] = rotr(s[b] ^ s[c], 7);
  };
  for (let r = 0; r < 7; r++) {
    g(0, 4, 8, 12, m[0], m[1]);
    g(1, 5, 9, 13, m[2], m[3]);
    g(2, 6, 10, 14, m[4], m[5]);
    g(3, 7, 11, 15, m[6], m[7]);
    g(0, 5, 10, 15, m[8], m[9]);
    g(1, 6, 11, 12, m[10], m[11]);
    g(2, 7, 8, 13, m[12], m[13]);
    g(3, 4, 9, 14, m[14], m[15]);
    const pm = new Uint32Array(16);
    for (let i = 0; i < 16; i++) pm[i] = m[B3_PERM[i]];
    m = pm;
  }
  const out = new Uint32Array(16);
  for (let i = 0; i < 8; i++) { out[i] = (s[i] ^ s[i + 8]) >>> 0; out[i + 8] = (s[i + 8] ^ cv[i]) >>> 0; }
  return out;
}

function b3Words(block: Uint8Array): Uint32Array {
  const w = new Uint32Array(16);
  for (let i = 0; i < 16; i++) w[i] = (block[i * 4] | (block[i * 4 + 1] << 8) | (block[i * 4 + 2] << 16) | (block[i * 4 + 3] << 24)) >>> 0;
  return w;
}

interface B3Output { cv: Uint32Array; block: Uint32Array; counter: number; blockLen: number; flags: number }

function b3ChunkOutput(chunk: Uint8Array, counter: number): B3Output {
  let cv = Uint32Array.from(B3_IV);
  const blocks = Math.max(1, Math.ceil(chunk.length / 64));
  for (let i = 0; i < blocks - 1; i++) {
    const flags = i === 0 ? B3_CHUNK_START : 0;
    const out = b3Compress(cv, b3Words(chunk.subarray(i * 64, i * 64 + 64)), counter, 64, flags);
    cv = Uint32Array.from(out.subarray(0, 8));
  }
  const last = chunk.subarray((blocks - 1) * 64);
  const padded = new Uint8Array(64);
  padded.set(last);
  let flags = B3_CHUNK_END;
  if (blocks === 1) flags |= B3_CHUNK_START;
  return { cv, block: b3Words(padded), counter, blockLen: last.length, flags };
}

function b3ParentOutput(left: Uint32Array, right: Uint32Array): B3Output {
  const block = new Uint32Array(16);
  block.set(left, 0); block.set(right, 8);
  return { cv: Uint32Array.from(B3_IV), block, counter: 0, blockLen: 64, flags: B3_PARENT };
}

function b3ChainingValue(o: B3Output): Uint32Array {
  return Uint32Array.from(b3Compress(o.cv, o.block, o.counter, o.blockLen, o.flags).subarray(0, 8));
}

function b3ParentCV(left: Uint32Array, right: Uint32Array): Uint32Array {
  const o = b3ParentOutput(left, right);
  return Uint32Array.from(b3Compress(o.cv, o.block, o.counter, o.blockLen, o.flags).subarray(0, 8));
}

/** Chaining value of the subtree covering chunks [start, end). */
function b3Subtree(input: Uint8Array, start: number, end: number): Uint32Array {
  if (end - start === 1) return b3ChainingValue(b3ChunkOutput(input.subarray(start * 1024, Math.min(input.length, (start + 1) * 1024)), start));
  let split = 1;
  while (split * 2 < end - start) split *= 2;
  return b3ParentCV(b3Subtree(input, start, start + split), b3Subtree(input, start + split, end));
}

export function blake3Hex(input: Uint8Array): string {
  const chunks = Math.max(1, Math.ceil(input.length / 1024));
  let root: B3Output;
  if (chunks === 1) {
    root = b3ChunkOutput(input, 0);
  } else {
    let split = 1;
    while (split * 2 < chunks) split *= 2;
    root = b3ParentOutput(b3Subtree(input, 0, split), b3Subtree(input, split, chunks));
  }
  const out = b3Compress(root.cv, root.block, 0, root.blockLen, root.flags | B3_ROOT);
  const bytes = new Uint8Array(32);
  for (let i = 0; i < 8; i++) {
    bytes[i * 4] = out[i] & 0xff;
    bytes[i * 4 + 1] = (out[i] >>> 8) & 0xff;
    bytes[i * 4 + 2] = (out[i] >>> 16) & 0xff;
    bytes[i * 4 + 3] = (out[i] >>> 24) & 0xff;
  }
  return hex(bytes);
}

// ---------------------------------------------------------------- CRC-32 (ISO-HDLC) and CRC-16/CCITT-FALSE
const CRC32_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32Hex(data: Uint8Array): string {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = CRC32_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return ((c ^ 0xffffffff) >>> 0).toString(16).padStart(8, "0");
}

export function crc16ccitt(data: Uint8Array): number {
  let crc = 0xffff;
  for (let i = 0; i < data.length; i++) {
    crc ^= data[i] << 8;
    for (let b = 0; b < 8; b++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc & 0xffff;
}

// ---------------------------------------------------------------- Base64
const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

export function base64EncodeBytes(bytes: Uint8Array, urlSafe = false): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i], b = i + 1 < bytes.length ? bytes[i + 1] : 0, c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const n = (a << 16) | (b << 8) | c;
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63];
    out += i + 1 < bytes.length ? B64[(n >> 6) & 63] : "=";
    out += i + 2 < bytes.length ? B64[n & 63] : "=";
  }
  if (urlSafe) out = out.replace(/\+/g, "-").replace(/\//g, "_");
  return out;
}

export function base64DecodeBytes(input: string): Uint8Array | null {
  const s = input.replace(/-/g, "+").replace(/_/g, "/").replace(/[\r\n\s]/g, "").replace(/=+$/, "");
  if (!/^[A-Za-z0-9+/]*$/.test(s) || s.length % 4 === 1) return null;
  const out: number[] = [];
  let buf = 0, bits = 0;
  for (const ch of s) {
    buf = (buf << 6) | B64.indexOf(ch);
    bits += 6;
    if (bits >= 8) { bits -= 8; out.push((buf >> bits) & 0xff); }
  }
  return new Uint8Array(out);
}

/** Deterministic 32-bit FNV-1a hash, used by hash_color. */
export function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (const b of utf8(s)) { h ^= b; h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}

type Impl = (val: unknown, args: unknown[], env: FilterEnv, n: NamedArgs) => unknown;

export const cryptoEncodingFilters: Record<string, Impl> = {
  base64_encode: (val) => base64EncodeBytes(utf8(str(val))),
  base64_decode: (val) => {
    const b = base64DecodeBytes(str(val));
    return b ? new TextDecoder("utf-8").decode(b) : "";
  },
  base64_url_safe_encode: (val) => base64EncodeBytes(utf8(str(val)), true).replace(/=+$/, ""),
  base64_url_safe_decode: (val) => {
    const b = base64DecodeBytes(str(val));
    return b ? new TextDecoder("utf-8").decode(b) : "";
  },
  md5: (val) => hashHex("md5", utf8(str(val))),
  sha1: (val) => hashHex("sha1", utf8(str(val))),
  sha256: (val) => hashHex("sha256", utf8(str(val))),
  hmac_sha1: (val, args) => hmacHex("sha1", utf8(str(args[0])), utf8(str(val))),
  hmac_sha256: (val, args) => hmacHex("sha256", utf8(str(args[0])), utf8(str(val))),
  blake3: (val) => blake3Hex(utf8(str(val))),
  crc32: (val) => crc32Hex(utf8(str(val))),
};
