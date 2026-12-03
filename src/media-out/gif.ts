// encodeGif(frames): an animated GIF, pure (no canvas needed). The palette is median cut over the colours (one global
// palette for all frames, or one per frame); a picture with few colours keeps them exactly; Floyd–Steinberg dithering
// is optional; LZW compression; the NETSCAPE2.0 extension sets the loop count. Alpha is ignored (frames are opaque).

/** One RGBA frame; delay in milliseconds. @tr Bir RGBA kare; gecikme milisaniye. */
export interface GifFrame { data: Uint8ClampedArray | Uint8Array; width: number; height: number; delay?: number | undefined }
/** Options of encodeGif(). @tr encodeGif() seçenekleri. */
export interface GifOptions {
  /** Palette size 2–256 (default 256). */
  colors?: number | undefined;
  /** Floyd–Steinberg error diffusion (default true). */
  dither?: boolean | undefined;
  /** Times to repeat: 0 = forever (default); false = play once (no loop extension). */
  loop?: number | false | undefined;
  /** One palette for every frame ("global", default: smaller, no colour flicker) or one per frame ("local"). */
  palette?: "global" | "local" | undefined;
  /** Delay for frames without one (ms, default 100). */
  delay?: number | undefined;
}

type Rgb = [number, number, number];

// ---- palette: exact when there are few colours, median cut otherwise ----
function exactColors(frames: readonly GifFrame[], max: number): Rgb[] | null {
  const seen = new Set<number>();
  for (const f of frames) {
    const d = f.data;
    for (let i = 0; i < f.width * f.height * 4; i += 4) {
      seen.add((d[i]! << 16) | (d[i + 1]! << 8) | d[i + 2]!);
      if (seen.size > max) return null;
    }
  }
  return [...seen].map((c) => [c >> 16, (c >> 8) & 255, c & 255]);
}

/** Median-cut palette of RGBA pixels (at most `colors`). @tr RGBA piksellerin medyan kesim paleti. */
export function medianCut(frames: readonly GifFrame[], colors: number): Rgb[] {
  const hist = new Uint32Array(32768);
  const totalPx = frames.reduce((n, f) => n + f.width * f.height, 0);
  const step = Math.max(1, Math.floor(totalPx / 300000)); // ~300k samples are plenty for a palette
  for (const f of frames) {
    const d = f.data;
    for (let p = 0; p < f.width * f.height; p += step) {
      const i = p * 4;
      hist[((d[i]! >> 3) << 10) | ((d[i + 1]! >> 3) << 5) | (d[i + 2]! >> 3)]!++;
    }
  }
  const cols: number[] = [];
  for (let c = 0; c < 32768; c++) if (hist[c]) cols.push(c);
  const ch = (c: number, k: number): number => (c >> (10 - 5 * k)) & 31;
  interface Box { lo: number; hi: number; n: number }
  const stats = (b: Box): { axis: number; range: number } => {
    let axis = 0, range = -1;
    for (let k = 0; k < 3; k++) {
      let mn = 31, mx = 0;
      for (let i = b.lo; i < b.hi; i++) { const v = ch(cols[i]!, k); if (v < mn) mn = v; if (v > mx) mx = v; }
      if (mx - mn > range) { range = mx - mn; axis = k; }
    }
    return { axis, range };
  };
  const count = (lo: number, hi: number): number => { let n = 0; for (let i = lo; i < hi; i++) n += hist[cols[i]!]!; return n; };
  const boxes: Box[] = [{ lo: 0, hi: cols.length, n: count(0, cols.length) }];
  while (boxes.length < colors) {
    // split the box with the most pixels × widest spread
    let best = -1, bestScore = 0, bestAxis = 0;
    boxes.forEach((b, i) => {
      if (b.hi - b.lo < 2) return;
      const s = stats(b);
      const score = s.range * Math.sqrt(b.n);
      if (score > bestScore) { bestScore = score; best = i; bestAxis = s.axis; }
    });
    if (best < 0) break;
    const b = boxes[best]!;
    const part = cols.slice(b.lo, b.hi).sort((x, y) => ch(x, bestAxis) - ch(y, bestAxis));
    for (let i = 0; i < part.length; i++) cols[b.lo + i] = part[i]!;
    let acc = 0, cut = b.lo + 1;
    for (let i = b.lo; i < b.hi - 1; i++) { acc += hist[cols[i]!]!; if (acc * 2 >= b.n) { cut = i + 1; break; } cut = i + 2; }
    cut = Math.min(b.hi - 1, Math.max(b.lo + 1, cut));
    boxes.splice(best, 1, { lo: b.lo, hi: cut, n: count(b.lo, cut) }, { lo: cut, hi: b.hi, n: count(cut, b.hi) });
  }
  return boxes.map((b) => {
    let r = 0, g = 0, bl = 0, n = 0;
    for (let i = b.lo; i < b.hi; i++) {
      const c = cols[i]!, w = hist[c]!;
      r += (ch(c, 0) * 8 + 4) * w; g += (ch(c, 1) * 8 + 4) * w; bl += (ch(c, 2) * 8 + 4) * w; n += w;
    }
    n ||= 1;
    return [Math.round(r / n), Math.round(g / n), Math.round(bl / n)] as Rgb;
  });
}

function nearestIn(pal: readonly Rgb[], r: number, g: number, b: number): number {
  let best = 0, bd = Infinity;
  for (let i = 0; i < pal.length; i++) {
    const p = pal[i]!, dr = p[0] - r, dg = p[1] - g, db = p[2] - b;
    // weighted towards green (the eye's sensitivity)
    const d = 2 * dr * dr + 4 * dg * dg + 3 * db * db;
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}

/** Map RGBA pixels to palette indices (optionally dithered). @tr RGBA pikselleri palet dizinlerine eşle. */
export function quantize(f: GifFrame, pal: readonly Rgb[], dither: boolean, exact: boolean): Uint8Array {
  const { width: w, height: h, data: d } = f;
  const out = new Uint8Array(w * h);
  const exactMap = new Map<number, number>();
  if (exact) pal.forEach((p, i) => exactMap.set((p[0] << 16) | (p[1] << 8) | p[2], i));
  const cache = new Int16Array(32768).fill(-1); // nearest of each 5-bit cell, from its centre
  const near = (r: number, g: number, b: number): number => {
    const k = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    let v = cache[k]!;
    if (v < 0) { v = nearestIn(pal, (r & ~7) | 4, (g & ~7) | 4, (b & ~7) | 4); cache[k] = v; }
    return v;
  };
  if (exact || !dither) {
    for (let p = 0, i = 0; p < w * h; p++, i += 4) {
      const r = d[i]!, g = d[i + 1]!, b = d[i + 2]!;
      out[p] = exact ? (exactMap.get((r << 16) | (g << 8) | b) ?? nearestIn(pal, r, g, b)) : near(r, g, b);
    }
    return out;
  }
  let cur = new Float32Array((w + 2) * 3), next = new Float32Array((w + 2) * 3);
  const clamp = (v: number): number => (v < 0 ? 0 : v > 255 ? 255 : v);
  for (let y = 0; y < h; y++) {
    next.fill(0);
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, e = (x + 1) * 3;
      const r = clamp(d[i]! + cur[e]!), g = clamp(d[i + 1]! + cur[e + 1]!), b = clamp(d[i + 2]! + cur[e + 2]!);
      const q = nearestIn(pal, r, g, b), p = pal[q]!;
      out[y * w + x] = q;
      const er = r - p[0], eg = g - p[1], eb = b - p[2];
      cur[e + 3] = cur[e + 3]! + er * 7 / 16; cur[e + 4] = cur[e + 4]! + eg * 7 / 16; cur[e + 5] = cur[e + 5]! + eb * 7 / 16;
      next[e - 3] = next[e - 3]! + er * 3 / 16; next[e - 2] = next[e - 2]! + eg * 3 / 16; next[e - 1] = next[e - 1]! + eb * 3 / 16;
      next[e] = next[e]! + er * 5 / 16; next[e + 1] = next[e + 1]! + eg * 5 / 16; next[e + 2] = next[e + 2]! + eb * 5 / 16;
      next[e + 3] = next[e + 3]! + er / 16; next[e + 4] = next[e + 4]! + eg / 16; next[e + 5] = next[e + 5]! + eb / 16;
    }
    [cur, next] = [next, cur];
  }
  return out;
}

// ---- LZW (GIF variant: variable code size, clear at 4096) ----
/** GIF LZW compression of palette indices into data sub-blocks. @tr Palet dizinlerinin GIF LZW sıkıştırması. */
export function lzw(indices: Uint8Array, minCode: number): Uint8Array {
  const bytes: number[] = [];
  let acc = 0, nbits = 0;
  const clear = 1 << minCode, eoi = clear + 1;
  let size = minCode + 1, next = eoi + 1;
  const dict = new Map<number, number>();
  const emit = (code: number): void => {
    acc |= code << nbits; nbits += size;
    while (nbits >= 8) { bytes.push(acc & 255); acc >>>= 8; nbits -= 8; }
  };
  emit(clear);
  if (indices.length) {
    let prefix = indices[0]!;
    for (let i = 1; i < indices.length; i++) {
      const k = indices[i]!, key = (prefix << 8) | k;
      const hit = dict.get(key);
      if (hit !== undefined) { prefix = hit; continue; }
      emit(prefix);
      if (next === 4096) { emit(clear); dict.clear(); size = minCode + 1; next = eoi + 1; }
      else { if (next >= 1 << size) size++; dict.set(key, next++); }
      prefix = k;
    }
    emit(prefix);
  }
  emit(eoi);
  if (nbits > 0) bytes.push(acc & 255);
  // sub-blocks of at most 255 bytes, then the terminator
  const out = new Uint8Array(bytes.length + Math.ceil(bytes.length / 255) + 2);
  let at = 0;
  out[at++] = minCode;
  for (let i = 0; i < bytes.length; i += 255) {
    const n = Math.min(255, bytes.length - i);
    out[at++] = n;
    for (let j = 0; j < n; j++) out[at++] = bytes[i + j]!;
  }
  out[at++] = 0;
  return out.subarray(0, at);
}

const tableBits = (n: number): number => { let b = 1; while (1 << b < n) b++; return b; };
function tableBytes(pal: readonly Rgb[], bits: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < 1 << bits; i++) { const p: Rgb = pal[i] ?? [0, 0, 0]; out.push(p[0], p[1], p[2]); }
  return out;
}

/** Encode RGBA frames as an animated GIF. @tr RGBA kareleri hareketli GIF olarak kodla. */
export function encodeGif(frames: readonly GifFrame[], o: GifOptions = {}): Uint8Array<ArrayBuffer> {
  const first = frames[0];
  if (!first) throw new Error("encodeGif: no frames");
  const { width: W, height: H } = first;
  if (W < 1 || H < 1 || W > 65535 || H > 65535) throw new Error("encodeGif: bad size");
  for (const f of frames) if (f.width !== W || f.height !== H || f.data.length < W * H * 4) throw new Error("encodeGif: every frame must have the first frame's size");
  const colors = Math.max(2, Math.min(256, Math.round(o.colors ?? 256)));
  const dither = o.dither ?? true;
  const local = o.palette === "local" && frames.length > 1;
  const paletteOf = (fs: readonly GifFrame[]): { pal: Rgb[]; exact: boolean } => {
    const ex = exactColors(fs, colors);
    return ex ? { pal: ex, exact: true } : { pal: medianCut(fs, colors), exact: false };
  };
  const global = local ? null : paletteOf(frames);
  const parts: (number[] | Uint8Array)[] = [];
  const u16 = (n: number): number[] => [n & 255, (n >> 8) & 255];
  const gBits = global ? tableBits(global.pal.length) : 0;
  parts.push([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]); // GIF89a
  parts.push([...u16(W), ...u16(H), global ? 0x80 | 0x70 | (gBits - 1) : 0x70, 0, 0]);
  if (global) parts.push(tableBytes(global.pal, gBits));
  if (o.loop !== false && frames.length > 1) {
    parts.push([0x21, 0xff, 0x0b, ...Array.from("NETSCAPE2.0", (c) => c.charCodeAt(0)), 0x03, 0x01, ...u16(Math.max(0, o.loop ?? 0)), 0x00]);
  }
  for (const f of frames) {
    const p = global ?? paletteOf([f]);
    const bits = tableBits(p.pal.length);
    const cs = Math.max(2, Math.round((f.delay ?? o.delay ?? 100) / 10)); // browsers slow down anything under 20 ms
    parts.push([0x21, 0xf9, 0x04, 1 << 2, ...u16(cs), 0, 0]); // graphic control: disposal "keep", no transparency
    parts.push([0x2c, 0, 0, 0, 0, ...u16(W), ...u16(H), global ? 0 : 0x80 | (bits - 1)]);
    if (!global) parts.push(tableBytes(p.pal, bits));
    parts.push(lzw(quantize(f, p.pal, dither, p.exact), Math.max(2, bits)));
  }
  parts.push([0x3b]);
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
