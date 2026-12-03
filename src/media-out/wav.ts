// WAV in and out, pure (no Web Audio needed): encodeWav(buffer, { bits }) writes RIFF/WAVE PCM (16 or 24 bit integer,
// 32 bit float); decodeWav(bytes) reads the common kinds back (8/16/24/32 bit integer, 32/64 bit float, extensible).

/** Plain planar PCM: one Float32Array per channel, samples −1…1. @tr Düz düzlemsel PCM. */
export interface PcmData { channels: Float32Array[]; sampleRate: number }
/** What an AudioBuffer looks like here (anything with the same three members works). @tr AudioBuffer benzeri. */
export interface AudioBufferLike { readonly numberOfChannels: number; readonly sampleRate: number; getChannelData(i: number): Float32Array }

/** Planar PCM of an AudioBuffer or PcmData (no copy). @tr Bir AudioBuffer'ın ya da PcmData'nın PCM'i. */
export function pcmOf(input: AudioBufferLike | PcmData): PcmData {
  if ("channels" in input) return input;
  const channels: Float32Array[] = [];
  for (let i = 0; i < input.numberOfChannels; i++) channels.push(input.getChannelData(i));
  return { channels, sampleRate: input.sampleRate };
}

const ascii = (v: DataView, at: number, s: string): void => { for (let i = 0; i < s.length; i++) v.setUint8(at + i, s.charCodeAt(i)); };
const tag = (v: DataView, at: number): string => String.fromCharCode(v.getUint8(at), v.getUint8(at + 1), v.getUint8(at + 2), v.getUint8(at + 3));

/** Encode PCM as a WAV file (16 / 24 bit integer, 32 bit float). @tr PCM'i WAV dosyası olarak yaz. */
export function encodeWav(input: AudioBufferLike | PcmData, o: { bits?: 16 | 24 | 32 | undefined } = {}): ArrayBuffer {
  const { channels, sampleRate } = pcmOf(input);
  const bits = o.bits ?? 16;
  const nch = Math.max(1, channels.length);
  const frames = channels.reduce((n, c) => Math.max(n, c.length), 0);
  const bytes = bits / 8, align = nch * bytes, dataLen = frames * align;
  const float = bits === 32;
  // float WAV carries a fact chunk (sample frames); integer PCM does not need one
  const head = 12 + 8 + 16 + (float ? 12 : 0) + 8;
  const buf = new ArrayBuffer(head + dataLen + (dataLen & 1));
  const v = new DataView(buf);
  ascii(v, 0, "RIFF"); v.setUint32(4, buf.byteLength - 8, true); ascii(v, 8, "WAVE");
  ascii(v, 12, "fmt "); v.setUint32(16, 16, true);
  v.setUint16(20, float ? 3 : 1, true); v.setUint16(22, nch, true);
  v.setUint32(24, sampleRate, true); v.setUint32(28, sampleRate * align, true);
  v.setUint16(32, align, true); v.setUint16(34, bits, true);
  let at = 36;
  if (float) { ascii(v, at, "fact"); v.setUint32(at + 4, 4, true); v.setUint32(at + 8, frames, true); at += 12; }
  ascii(v, at, "data"); v.setUint32(at + 4, dataLen, true); at += 8;
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < nch; c++) {
      const s = channels[c]?.[i] ?? 0;
      if (float) v.setFloat32(at, s, true);
      else {
        const x = Math.max(-1, Math.min(1, Number.isFinite(s) ? s : 0));
        if (bits === 16) v.setInt16(at, Math.round(x < 0 ? x * 0x8000 : x * 0x7fff), true);
        else {
          const n = Math.round(x < 0 ? x * 0x800000 : x * 0x7fffff);
          v.setUint8(at, n & 0xff); v.setUint8(at + 1, (n >> 8) & 0xff); v.setUint8(at + 2, (n >> 16) & 0xff);
        }
      }
      at += bytes;
    }
  }
  return buf;
}

/** Decode a WAV file to planar float PCM (throws on a file it cannot read). @tr WAV dosyasını düzlemsel PCM'e çöz. */
export function decodeWav(input: ArrayBuffer | Uint8Array): PcmData & { bits: number; float: boolean } {
  const v = input instanceof Uint8Array ? new DataView(input.buffer, input.byteOffset, input.byteLength) : new DataView(input);
  if (v.byteLength < 12 || tag(v, 0) !== "RIFF" || tag(v, 8) !== "WAVE") throw new Error("decodeWav: not a RIFF/WAVE file");
  let fmt = 0, nch = 0, rate = 0, bits = 0, dataAt = -1, dataLen = 0;
  for (let at = 12; at + 8 <= v.byteLength;) {
    const id = tag(v, at), len = v.getUint32(at + 4, true), body = at + 8;
    if (id === "fmt ") {
      fmt = v.getUint16(body, true); nch = v.getUint16(body + 2, true);
      rate = v.getUint32(body + 4, true); bits = v.getUint16(body + 14, true);
      if (fmt === 0xfffe && len >= 26) fmt = v.getUint16(body + 24, true); // extensible: the sub-format GUID starts with the tag
    } else if (id === "data") { dataAt = body; dataLen = Math.min(len, v.byteLength - body); break; }
    at = body + len + (len & 1);
  }
  if (dataAt < 0 || !nch || !rate) throw new Error("decodeWav: no fmt or data chunk");
  const float = fmt === 3;
  if (!(fmt === 1 || float) || (float ? bits !== 32 && bits !== 64 : ![8, 16, 24, 32].includes(bits))) throw new Error(`decodeWav: unsupported format ${fmt}/${bits} bit`);
  const bytes = bits / 8, frames = Math.floor(dataLen / (bytes * nch));
  const channels = Array.from({ length: nch }, () => new Float32Array(frames));
  let at = dataAt;
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < nch; c++) {
      let s: number;
      if (float) s = bits === 32 ? v.getFloat32(at, true) : v.getFloat64(at, true);
      else if (bits === 8) s = (v.getUint8(at) - 128) / 128;
      else if (bits === 16) { const n = v.getInt16(at, true); s = n < 0 ? n / 0x8000 : n / 0x7fff; }
      else if (bits === 24) {
        let n = v.getUint8(at) | (v.getUint8(at + 1) << 8) | (v.getUint8(at + 2) << 16);
        if (n & 0x800000) n -= 0x1000000;
        s = n < 0 ? n / 0x800000 : n / 0x7fffff;
      } else { const n = v.getInt32(at, true); s = n / 0x80000000; }
      channels[c]![i] = s;
      at += bytes;
    }
  }
  return { channels, sampleRate: rate, bits, float };
}
