// march/qr: a small QR Code encoder (ISO/IEC 18004), no dependencies.
//   qr("https://hadi.app/i/7Q2", { ecc: "M" })  → { size, modules, version, ecc, mask, mode }
//   qrPath(code, { margin: 4, shape: "dot" })   → an SVG path `d` (viewBox 0 0 size+2·margin size+2·margin)
// The mode is picked from the text (numeric, alphanumeric, else UTF-8 bytes), the smallest version (1–40) that holds it
// at the asked error correction level, Reed–Solomon blocks interleaved, and the mask with the lowest penalty (rules
// N1–N4) unless one is given. Pure data: drawing (SVG, canvas, a PNG) is up to the caller; QrCode (march/data) draws it.
import { merr } from "../core/err.ts";

/** Error correction level: L ≈ 7 %, M ≈ 15 %, Q ≈ 25 %, H ≈ 30 % of the code can be damaged (or covered). */
export type QrEcc = "L" | "M" | "Q" | "H";
/** How the text was encoded: digits only, the 45-character alphanumeric set (upper case), or UTF-8 bytes. */
export type QrMode = "numeric" | "alphanumeric" | "byte";

/** Options of qr(). */
export interface QrOptions {
  /** Error correction level. Default "M". */
  ecc?: QrEcc | undefined;
  /** Smallest version (1–40) to use. Default 1. */
  minVersion?: number | undefined;
  /** Largest version (1–40) to use; a longer text throws a RangeError. Default 40. */
  maxVersion?: number | undefined;
  /** A fixed mask pattern (0–7) instead of the one with the lowest penalty. */
  mask?: number | undefined;
}

/** A QR symbol: `modules[y * size + x]` is 1 for a dark module, 0 for a light one (no quiet zone). */
export interface QrMatrix {
  /** Modules per side: 17 + 4 × version. */
  size: number;
  /** size × size modules, row by row; 1 = dark. */
  modules: Uint8Array;
  /** 1–40. */
  version: number;
  ecc: QrEcc;
  /** The mask pattern used (0–7). */
  mask: number;
  mode: QrMode;
}

const LEVELS = "LMQH";
// error correction codewords per block, then number of blocks; per level (L M Q H), versions 1–40
const ECW = [
  [7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  [10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
  [13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  [17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
];
const BLK = [
  [1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
  [1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
  [1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
  [1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81],
];
const ALNUM = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:";
// character count bits per mode (numeric, alphanumeric, byte) for versions 1–9, 10–26, 27–40
const CCB = [[10, 12, 14], [9, 11, 13], [8, 16, 16]];

/** Codewords (data + error correction) a version holds. */
const rawCodewords = (v: number): number => {
  let n = (16 * v + 128) * v + 64;
  if (v > 1) { const a = (v / 7 | 0) + 2; n -= (25 * a - 10) * a - 55; if (v > 6) n -= 36; }
  return n >> 3;
};
const lvl = (ecc: QrEcc): number => { const e = LEVELS.indexOf(ecc); if (e < 0 || ecc.length !== 1) throw merr("M3115", globalThis.__MARCH_DEV__ !== false && `unknown error correction level "${ecc}". Fix: use "L", "M", "Q" or "H"`, RangeError); return e; };

/** Data codewords of a version at a level (what is left for the text after error correction). */
export function qrDataCodewords(version: number, ecc: QrEcc = "M"): number {
  const e = lvl(ecc);
  return rawCodewords(version) - ECW[e]![version - 1]! * BLK[e]![version - 1]!;
}

/** The Reed–Solomon layout of a version at a level: `[blocks, error correction codewords per block]`. */
export function qrBlocks(version: number, ecc: QrEcc = "M"): [number, number] {
  const e = lvl(ecc);
  return [BLK[e]![version - 1]!, ECW[e]![version - 1]!];
}

/** Centres of the alignment patterns of a version (the same list for x and y). */
export function qrAlignment(version: number): number[] {
  if (version < 2) return [];
  const n = (version / 7 | 0) + 2, step = version === 32 ? 26 : Math.ceil((version * 4 + 4) / (n * 2 - 2)) * 2, out = [6];
  for (let p = version * 4 + 10; out.length < n; p -= step) out.splice(1, 0, p);
  return out;
}

// GF(256) with the QR polynomial x⁸ + x⁴ + x³ + x² + 1
const mul = (x: number, y: number): number => {
  let z = 0;
  for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; }
  return z;
};
/** Reed–Solomon error correction codewords of `data` (`n` of them). */
export function qrReedSolomon(data: ArrayLike<number>, n: number): number[] {
  const g: number[] = new Array(n).fill(0);
  g[n - 1] = 1;
  for (let i = 0, root = 1; i < n; i++, root = mul(root, 2)) for (let j = 0; j < n; j++) g[j] = mul(g[j]!, root) ^ (g[j + 1] ?? 0);
  const r: number[] = new Array(n).fill(0);
  for (let i = 0; i < data.length; i++) {
    const f = data[i]! ^ r.shift()!;
    r.push(0);
    for (let j = 0; j < n; j++) r[j]! ^= mul(g[j]!, f);
  }
  return r;
}

/** The 15 format bits (level and mask, BCH-coded and masked) as one number, bit 14 first. */
export function qrFormatBits(ecc: QrEcc, mask: number): number {
  const d = ([1, 0, 3, 2][lvl(ecc)]! << 3) | mask;
  let r = d;
  for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
  return ((d << 10) | r) ^ 0x5412;
}
/** The 18 version bits (versions 7–40). */
export function qrVersionBits(version: number): number {
  let r = version;
  for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
  return (version << 12) | r;
}

const masked = (k: number, x: number, y: number): boolean => {
  switch (k) {
    case 0: return (x + y) % 2 === 0;
    case 1: return y % 2 === 0;
    case 2: return x % 3 === 0;
    case 3: return (x + y) % 3 === 0;
    case 4: return ((x / 3 | 0) + (y >> 1)) % 2 === 0;
    case 5: return (x * y) % 2 + (x * y) % 3 === 0;
    case 6: return ((x * y) % 2 + (x * y) % 3) % 2 === 0;
    default: return (((x + y) % 2) + (x * y) % 3) % 2 === 0;
  }
};

/** The penalty of a finished symbol (rules N1–N4 of the standard; the mask with the lowest one is used). */
export function qrPenalty(m: ArrayLike<number>, size: number): number {
  let p = 0, dark = 0;
  for (let a = 0; a < 2; a++) for (let i = 0; i < size; i++) {
    const g = (j: number): number => (j < 0 || j >= size ? 0 : a ? m[j * size + i]! : m[i * size + j]!);
    const light = (from: number): boolean => !g(from) && !g(from + 1) && !g(from + 2) && !g(from + 3);
    for (let j = 0, run = 0, c = -1; j < size; j++) {
      const b = g(j);
      if (!a) dark += b;
      if (b === c) { if (++run === 5) p += 3; else if (run > 5) p++; } else { c = b; run = 1; }
      // N3: dark-light-dark×3-light-dark with four light modules on one side (outside the symbol is light)
      if (j > 5 && b && !g(j - 1) && g(j - 2) && g(j - 3) && g(j - 4) && !g(j - 5) && g(j - 6) && (light(j + 1) || light(j - 10))) p += 40;
      // N2: 2 × 2 blocks of one colour (once, on the rows)
      if (!a && i && j && b === g(j - 1) && b === m[(i - 1) * size + j] && b === m[(i - 1) * size + j - 1]) p += 3;
    }
  }
  const all = size * size;
  return p + ((Math.abs(dark * 2 - all) * 10) / all | 0) * 10;
}

/** Encode `text` as a QR symbol. Throws a RangeError when it does not fit in `maxVersion` at the level. */
export function qr(text: string, opts: QrOptions = {}): QrMatrix {
  const ecc = opts.ecc ?? "M", e = lvl(ecc), s = String(text);
  const bytes = new TextEncoder().encode(s);
  const m = /^\d*$/.test(s) ? 0 : /^[0-9A-Z $%*+\-./:]*$/.test(s) ? 1 : 2;
  const count = m === 2 ? bytes.length : s.length;
  const need = m === 0 ? ((count / 3) | 0) * 10 + [0, 4, 7][count % 3]! : m === 1 ? (count >> 1) * 11 + (count % 2) * 6 : count * 8;
  const maxV = Math.min(40, opts.maxVersion ?? 40);
  let v = Math.max(1, opts.minVersion ?? 1), ccb = 0, cap = 0;
  for (; ; v++) {
    if (v > maxV) throw merr("M3116", globalThis.__MARCH_DEV__ !== false && `the text (${count} ${m === 2 ? "bytes" : "characters"}) does not fit in version ${maxV}-${ecc}. Fix: shorten the text, lower the error correction level, or allow a larger version`, RangeError);
    ccb = CCB[m]![v < 10 ? 0 : v < 27 ? 1 : 2]!;
    cap = qrDataCodewords(v, ecc) * 8;
    if (count < 2 ** ccb && 4 + ccb + need <= cap) break;
  }

  // the bit stream: mode, count, data, terminator, pad bytes
  const bits: number[] = [];
  const put = (x: number, n: number): void => { for (let i = n; i--;) bits.push((x >>> i) & 1); };
  put(1 << m, 4);
  put(count, ccb);
  if (m === 2) for (const b of bytes) put(b, 8);
  else for (let i = 0, k = m ? 2 : 3; i < s.length; i += k) {
    const c = s.slice(i, i + k);
    if (m) put(c.length > 1 ? ALNUM.indexOf(c[0]!) * 45 + ALNUM.indexOf(c[1]!) : ALNUM.indexOf(c), c.length * 5 + 1);
    else put(+c, c.length * 3 + 1);
  }
  put(0, Math.min(4, cap - bits.length));
  put(0, -bits.length & 7);
  for (let p = 0xec; bits.length < cap; p ^= 0xfd) put(p, 8);
  const data: number[] = [];
  for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));

  // Reed–Solomon blocks (short ones first), interleaved
  const nb = BLK[e]![v - 1]!, ec = ECW[e]![v - 1]!, raw = rawCodewords(v), short = nb - (raw % nb), len = (raw / nb) | 0;
  const blocks: number[][] = [];
  for (let i = 0, k = 0; i < nb; i++) {
    const d = data.slice(k, (k += len - ec + (i < short ? 0 : 1)));
    const r = qrReedSolomon(d, ec);
    if (i < short) d.push(0);
    blocks.push(d.concat(r));
  }
  const words: number[] = [];
  for (let i = 0; i <= len; i++) for (let j = 0; j < nb; j++) if (i !== len - ec || j >= short) words.push(blocks[j]![i]!);

  // function patterns
  const size = v * 4 + 17, mod = new Uint8Array(size * size), fn = new Uint8Array(size * size);
  const set = (x: number, y: number, dark: unknown): void => { mod[y * size + x] = dark ? 1 : 0; fn[y * size + x] = 1; };
  for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]] as const) {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const x = cx + dx, y = cy + dy, d = Math.max(Math.abs(dx), Math.abs(dy));
      if (x >= 0 && x < size && y >= 0 && y < size) set(x, y, d !== 2 && d !== 4);
    }
  }
  const al = qrAlignment(v), n = al.length;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    if ((!i && !j) || (!i && j === n - 1) || (i === n - 1 && !j)) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(al[i]! + dx, al[j]! + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }
  const format = (k: number): void => {
    const f = qrFormatBits(ecc, k), bit = (i: number): number => (f >>> i) & 1;
    for (let i = 0; i < 6; i++) set(8, i, bit(i));
    set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
    set(8, size - 8, 1);
  };
  format(0);
  if (v > 6) {
    const b = qrVersionBits(v);
    for (let i = 0; i < 18; i++) { const x = size - 11 + (i % 3), y = (i / 3) | 0, d = (b >>> i) & 1; set(x, y, d); set(y, x, d); }
  }

  // the codewords, two columns at a time in a zigzag from the bottom right (column 6 is the timing pattern)
  for (let right = size - 1, i = 0; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) for (let j = 0; j < 2; j++) {
      const x = right - j, y = (right + 1) & 2 ? vert : size - 1 - vert;
      if (!fn[y * size + x] && i < words.length * 8) { mod[y * size + x] = (words[i >>> 3]! >>> (7 - (i & 7))) & 1; i++; }
    }
  }

  const apply = (k: number): void => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fn[y * size + x] && masked(k, x, y)) mod[y * size + x]! ^= 1; };
  let mask = opts.mask ?? -1;
  if (mask < 0) {
    for (let k = 0, low = Infinity; k < 8; k++) {
      apply(k); format(k);
      const p = qrPenalty(mod, size);
      if (p < low) { low = p; mask = k; }
      apply(k);
    }
  } else if (!(mask >= 0 && mask < 8)) throw merr("M3117", globalThis.__MARCH_DEV__ !== false && `mask ${mask} is not 0–7. Fix: pass a mask from 0 to 7, or leave it out (the best one is chosen)`, RangeError);
  apply(mask); format(mask);
  return { size, modules: mod, version: v, ecc, mask: mask | 0, mode: (["numeric", "alphanumeric", "byte"] as const)[m] };
}

/** Options of qrPath(). */
export interface QrPathOptions {
  /** Quiet zone in modules around the symbol (the standard asks for 4). Default 4. */
  margin?: number | undefined;
  /** square: merged runs · dot: a circle per module · rounded: modules that join, outer corners rounded. Default square. */
  shape?: "square" | "dot" | "rounded" | undefined;
  /** Draw only the modules this returns true for (a cleared centre for a logo, finder patterns drawn apart…). */
  filter?: ((x: number, y: number) => boolean) | undefined;
}

/** An SVG path `d` of the dark modules, in module units: `<svg viewBox="0 0 {size + 2·margin} …"><path d={qrPath(code)} /></svg>`. */
export function qrPath(code: QrMatrix, o: QrPathOptions = {}): string {
  const { size, modules } = code, g = o.margin ?? 4, shape = o.shape ?? "square", f = o.filter;
  const on = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < size && y < size && modules[y * size + x] === 1 && (!f || f(x, y));
  let d = "";
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    if (!on(x, y)) continue;
    const X = x + g, Y = y + g;
    if (shape === "dot") d += `M${X + 0.5} ${Y + 0.05}a.45 .45 0 0 1 0 .9a.45 .45 0 0 1 0-.9z`;
    else if (shape === "rounded") {
      const up = on(x, y - 1), dn = on(x, y + 1), lf = on(x - 1, y), rt = on(x + 1, y);
      const a = !up && !lf, b = !up && !rt, c = !dn && !rt, e = !dn && !lf;
      d += `M${X} ${Y + (a ? 0.5 : 0)}${a ? "a.5 .5 0 0 1 .5-.5" : ""}H${X + (b ? 0.5 : 1)}${b ? "a.5 .5 0 0 1 .5 .5" : ""}V${Y + (c ? 0.5 : 1)}${c ? "a.5 .5 0 0 1-.5 .5" : ""}H${X + (e ? 0.5 : 0)}${e ? "a.5 .5 0 0 1-.5-.5" : ""}z`;
    } else {
      let w = 1;
      while (on(x + w, y)) w++;
      d += `M${X} ${Y}h${w}v1h${-w}z`;
      x += w - 1;
    }
  }
  return d;
}
