// march/git — zlib for git objects. Inflate is our own (small, synchronous) because a pack stores objects back to back
// and only the decoder knows where each compressed stream ends: `inflate` returns the bytes AND how many input bytes it
// used. Deflate uses the platform's CompressionStream("deflate") (zlib format), which every modern browser and Node have.

const LBASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
const LEXT = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const DBASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
const DEXT = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
const CLORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

interface Huff { count: Uint16Array; sym: Uint16Array }
function build(lengths: Uint8Array | number[], n: number): Huff {
  const count = new Uint16Array(16), sym = new Uint16Array(n), offs = new Uint16Array(16);
  for (let i = 0; i < n; i++) count[lengths[i]!]!++;
  count[0] = 0;
  for (let i = 1; i < 16; i++) offs[i] = offs[i - 1]! + count[i - 1]!;
  for (let i = 0; i < n; i++) if (lengths[i]) sym[offs[lengths[i]!]!++] = i;
  return { count, sym };
}
let FIXED_L: Huff | undefined, FIXED_D: Huff | undefined;
function fixed(): [Huff, Huff] {
  if (!FIXED_L) {
    const l = new Uint8Array(288);
    l.fill(8, 0, 144); l.fill(9, 144, 256); l.fill(7, 256, 280); l.fill(8, 280, 288);
    FIXED_L = build(l, 288);
    FIXED_D = build(new Uint8Array(30).fill(5), 30);
  }
  return [FIXED_L, FIXED_D!];
}

/** Inflates a zlib stream starting at `start`: the bytes and the input bytes the stream used (header and checksum included). */
export function inflate(src: Uint8Array, start = 0, sizeHint = 0): { data: Uint8Array; used: number } {
  let pos = start + 2, bit = 0, bits = 0;   // skip the 2-byte zlib header (git never sets a preset dictionary)
  let out = new Uint8Array(Math.max(sizeHint, 64)), len = 0;
  const need = (n: number) => {
    while (bits < n) {
      if (pos >= src.length) throw new Error("git: truncated zlib stream");
      bit |= src[pos++]! << bits; bits += 8;
    }
  };
  const take = (n: number) => { need(n); const v = bit & ((1 << n) - 1); bit >>>= n; bits -= n; return v; };
  const grow = (n: number) => {
    if (len + n <= out.length) return;
    let size = out.length * 2; while (size < len + n) size *= 2;
    const o = new Uint8Array(size); o.set(out.subarray(0, len)); out = o;
  };
  const decode = (h: Huff) => {
    let code = 0, first = 0, index = 0;
    for (let l = 1; l < 16; l++) {
      code |= take(1);
      const c = h.count[l];
      if (code - c! < first) return h.sym[index + (code - first)]!;
      index += c!; first += c!; first <<= 1; code <<= 1;
    }
    throw new Error("git: bad zlib code");
  };
  let final = 0;
  do {
    final = take(1);
    const type = take(2);
    if (type === 0) {
      bit = 0; bits = 0;                                    // stored block: byte aligned
      const n = src[pos]! | (src[pos + 1]! << 8); pos += 4;
      grow(n); out.set(src.subarray(pos, pos + n), len); len += n; pos += n;
      continue;
    }
    let lh: Huff, dh: Huff;
    if (type === 1) [lh, dh] = fixed();
    else if (type === 2) {
      const hl = take(5) + 257, hd = take(5) + 1, hc = take(4) + 4;
      const cl = new Uint8Array(19);
      for (let i = 0; i < hc; i++) cl[CLORDER[i]!] = take(3);
      const ch = build(cl, 19), lengths = new Uint8Array(hl + hd);
      for (let i = 0; i < hl + hd;) {
        const s = decode(ch);
        if (s < 16) lengths[i++] = s;
        else {
          let rep = 0, v = 0;
          if (s === 16) { v = lengths[i - 1]!; rep = 3 + take(2); } else if (s === 17) rep = 3 + take(3); else rep = 11 + take(7);
          while (rep--) lengths[i++] = v;
        }
      }
      lh = build(lengths.subarray(0, hl), hl); dh = build(lengths.subarray(hl), hd);
    } else throw new Error("git: bad zlib block");
    for (;;) {
      const s = decode(lh);
      if (s < 256) { grow(1); out[len++] = s; continue; }
      if (s === 256) break;
      const li = s! - 257, n = LBASE[li]! + take(LEXT[li]!);
      const di = decode(dh), d = DBASE[di!]! + take(DEXT[di!]!);
      grow(n);
      for (let i = 0; i < n; i++) { out[len] = out[len - d]!; len++; }
    }
  } while (!final);
  // the unread bits belong to the current byte; then a 4-byte adler32
  return { data: out.subarray(0, len), used: pos - start + 4 };
}

/** Deflates bytes into a zlib stream (the platform's CompressionStream). */
export async function deflate(data: Uint8Array): Promise<Uint8Array> {
  const cs = new CompressionStream("deflate");
  const res = new Response(new Blob([data as BlobPart]).stream().pipeThrough(cs));
  return new Uint8Array(await res.arrayBuffer());
}
