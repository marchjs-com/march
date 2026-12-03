// Bytes → text for subtitle files: BOMs, valid UTF-8, UTF-16 without a BOM, else the legacy code page that reads best
// (Turkish windows-1254 first, then Western, Central European, Cyrillic).

/** A decoded file and the charset it was read with. @tr Çözülmüş dosya ve okunduğu karakter kümesi. */
export interface DecodedText { text: string; charset: string }

const LEGACY: [string, RegExp][] = [
  ["windows-1254", /[ğĞşŞıİçÇöÖüÜ]/g],
  ["windows-1252", /[éèêëàâäçñöüßóòíìúùÉÈÀÇÑ]/g],
  ["windows-1250", /[ąćęłńśźżĄĆĘŁŃŚŹŻčďěňřšťžůČĎĚŇŘŠŤŽŮ]/g],
  ["windows-1251", /[а-яА-ЯёЁ]/g],
];
// control characters, the replacement char and letters that are almost never meant (Icelandic, currency, mixed scripts)
const BAD = /[\u0080-\u009f�¤ÐÝÞðýþ]|[a-z][а-яё]|[а-яё][a-z]/gi;
const count = (s: string, re: RegExp): number => s.match(re)?.length ?? 0;
const dec = (bytes: Uint8Array, cs: string, fatal = false): string => new TextDecoder(cs, { fatal }).decode(bytes);

/**
 * Decode a subtitle file's bytes. With `charset` it uses that; else a BOM, valid UTF-8, BOM-less UTF-16, and finally
 * the legacy code page whose text scores best (windows-1254 for Turkish ğ ş ı İ, windows-1252, -1250, -1251).
 * @tr Altyazı dosyasının baytlarını çözer; karakter kümesini (BOM, UTF-8, UTF-16, Türkçe windows-1254…) kendisi bulur.
 */
export function decodeText(input: string | ArrayBuffer | ArrayBufferView, charset?: string): DecodedText {
  if (typeof input === "string") return { text: input.replace(/^﻿/, ""), charset: "utf-8" };
  const b = input instanceof ArrayBuffer ? new Uint8Array(input) : new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  const out = (cs: string, from = b): DecodedText => ({ text: dec(from, cs).replace(/^﻿/, ""), charset: new TextDecoder(cs).encoding });
  if (charset) return out(charset);
  if (b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf) return out("utf-8");
  if (b[0] === 0xff && b[1] === 0xfe) return out("utf-16le");
  if (b[0] === 0xfe && b[1] === 0xff) return out("utf-16be");
  try { return { text: dec(b, "utf-8", true), charset: "utf-8" }; } catch { /* not UTF-8 */ }
  let even = 0, odd = 0;
  const n = Math.min(b.length, 4000);
  for (let i = 0; i < n; i++) if (!b[i]) i % 2 ? odd++ : even++;
  if (odd > n / 4 && even < n / 50) return out("utf-16le");
  if (even > n / 4 && odd < n / 50) return out("utf-16be");
  let best: DecodedText = out("windows-1254"), top = -Infinity;
  for (const [cs, good] of LEGACY) {
    const text = dec(b, cs), score = 2 * count(text, good) - 3 * count(text, BAD);
    if (score > top) { top = score; best = { text, charset: cs }; }
  }
  return best;
}

/** `decodeText(...).text`: the text alone. @tr Yalnız metni döndüren `decodeText`. */
export const decodeString = (input: string | ArrayBuffer | ArrayBufferView, charset?: string): string => decodeText(input, charset).text;
