// Text encodings of files: detection when a file is opened (BOM, valid UTF-8, UTF-16 without a
// BOM, else a single-byte code page: Turkish Windows-1254 by default), and the same encoding,
// BOM included, when it is saved. Binary files (NUL bytes, not UTF-16) are reported as binary,
// for the hex view.

export type Encoding = { name: string, bom: boolean };

/** Encodings offered in the status bar menu (WHATWG labels). */
export const ENCODINGS = ['utf-8', 'utf-16le', 'utf-16be', 'windows-1254', 'windows-1252', 'iso-8859-9', 'iso-8859-1', 'windows-1251', 'koi8-r', 'shift_jis', 'gbk', 'euc-kr'];

/** Short names for the status bar. */
export function encodingLabel(e: Encoding): string {
  const n = e.name.toUpperCase().replace(/^WINDOWS-/, 'Windows ').replace(/^ISO-/, 'ISO ');
  return n + (e.bom ? ' BOM' : '');
}

function decode(name: string, bytes: Uint8Array, fatal = false): string {
  return new TextDecoder(name, { fatal, ignoreBOM: true }).decode(bytes);
}

/**
 * Guesses the encoding of a file and decodes it.
 * `opts.fallback`: the encoding for 8-bit text (default windows-1254).
 */
export function decodeBytes(input: Uint8Array | ArrayBuffer, opts: { fallback?: string } = {}): { text: string, encoding: Encoding, binary: boolean } {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const b0 = bytes[0], b1 = bytes[1], b2 = bytes[2];
  if (b0 === 0xef && b1 === 0xbb && b2 === 0xbf) return { text: decode('utf-8', bytes.subarray(3)), encoding: { name: 'utf-8', bom: true }, binary: false };
  if (b0 === 0xff && b1 === 0xfe) return { text: decode('utf-16le', bytes.subarray(2)), encoding: { name: 'utf-16le', bom: true }, binary: false };
  if (b0 === 0xfe && b1 === 0xff) return { text: decode('utf-16be', bytes.subarray(2)), encoding: { name: 'utf-16be', bom: true }, binary: false };
  // UTF-16 without a BOM: ASCII text has a zero in every other byte.
  const n = Math.min(bytes.length, 8192);
  let zeroEven = 0, zeroOdd = 0;
  for (let i = 0; i < n; i++) if (bytes[i] === 0) { if (i % 2) zeroOdd++; else zeroEven++; }
  if (n >= 4 && zeroOdd > n * 0.3 && zeroEven < n * 0.02) return { text: decode('utf-16le', bytes), encoding: { name: 'utf-16le', bom: false }, binary: false };
  if (n >= 4 && zeroEven > n * 0.3 && zeroOdd < n * 0.02) return { text: decode('utf-16be', bytes), encoding: { name: 'utf-16be', bom: false }, binary: false };
  const binary = zeroEven + zeroOdd > 0 || controlShare(bytes, n) > 0.1;
  try { return { text: decode('utf-8', bytes, true), encoding: { name: 'utf-8', bom: false }, binary }; } catch { /* not UTF-8 */ }
  const fallback = opts.fallback ?? 'windows-1254';
  return { text: decode(fallback, bytes), encoding: { name: fallback, bom: false }, binary };
}

/** Share of control bytes other than tab, newline, carriage return, form feed and escape. */
function controlShare(bytes: Uint8Array, n: number): number {
  let c = 0;
  for (let i = 0; i < n; i++) { const b = bytes[i]; if (b < 32 && b !== 9 && b !== 10 && b !== 13 && b !== 12 && b !== 27) c++; }
  return n ? c / n : 0;
}

/** character → byte, per single-byte encoding */
const tables = new Map<string, Map<string, number>>();
function table(name: string): Map<string, number> {
  let t = tables.get(name);
  if (!t) {
    t = new Map<string, number>();
    const all = new Uint8Array(256).map((_, i) => i);
    const chars = [...decode(name, all)];
    if (chars.length === 256) chars.forEach((ch, i) => { if (!t?.has(ch)) t?.set(ch, i); });
    tables.set(name, t);
  }
  return t;
}

/**
 * Encodes text for saving. Characters the encoding cannot hold become "?" and are counted.
 * Multi-byte East Asian encodings can be read but not written by browsers: they are written as UTF-8.
 */
export function encodeText(text: string, encoding: Encoding): { bytes: Uint8Array, lost: number, written: string } {
  const name = encoding.name.toLowerCase();
  if (name === 'utf-16le' || name === 'utf-16be') {
    const be = name === 'utf-16be', bom = encoding.bom ? 2 : 0;
    const out = new Uint8Array(bom + text.length * 2);
    if (bom) { out[0] = be ? 0xfe : 0xff; out[1] = be ? 0xff : 0xfe; }
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i), o = bom + i * 2;
      out[o] = be ? c >> 8 : c & 255; out[o + 1] = be ? c & 255 : c >> 8;
    }
    return { bytes: out, lost: 0, written: name };
  }
  const single = name !== 'utf-8' && !['shift_jis', 'gbk', 'euc-kr', 'gb18030', 'big5', 'euc-jp', 'iso-2022-jp'].includes(name);
  if (single) {
    const t = table(name);
    if (t.size >= 128) {
      const chars = [...text], out = new Uint8Array(chars.length);
      let lost = 0;
      chars.forEach((ch, i) => { const b = t.get(ch); if (b === undefined) { lost++; out[i] = 63; } else out[i] = b; });
      return { bytes: out, lost, written: name };
    }
  }
  const body = new TextEncoder().encode(text);
  if (!encoding.bom || name !== 'utf-8') return { bytes: body, lost: 0, written: 'utf-8' };
  const out = new Uint8Array(body.length + 3);
  out.set([0xef, 0xbb, 0xbf]);
  out.set(body, 3);
  return { bytes: out, lost: 0, written: 'utf-8' };
}
