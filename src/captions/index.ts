// march/captions: read, write and convert caption and lyrics files (SRT, WebVTT, LRC, ASS/SSA, TTML/DFXP, SBV, SAMI,
// MicroDVD, SCC, Whisper JSON, lyrics JSON) into one cue model, then work on the cues. Each format is its own module,
// loaded with import() only when a file needs it.
import type { CaptionCodec, CaptionFormat, CueTrack } from "./model.ts";
import { decodeText } from "./charset.ts";
import { detectFormat as sniffBuiltIn } from "./detect.ts";
import { t } from "../core/i18n.ts";

export type * from "./model.ts";
export { decodeText, decodeString, type DecodedText } from "./charset.ts";
export { parseTime, formatTime, type TimeStyle } from "./time.ts";
export { shiftCues, scaleCues, convertFps, mapTimes, cueAt, cueIndexAt, activeWord, fillEnds, validateCues, fixCues, type ValidateOptions, type CueIssue } from "./ops.ts";
export { cueNodes, safeColor, type CueNodeOptions } from "./render.ts";

/** Loads a format module (its CDN entry). @tr Bir biçim modülünü yükler. */
export type CodecLoader = () => Promise<unknown>;
/** Tells whether a text is in a format (cheap: a look at the start). @tr Bir metnin bu biçimde olup olmadığını söyler. */
export type FormatSniffer = (text: string, filename?: string) => boolean;

const json: CaptionCodec = { parse: (s) => ({ ...JSON.parse(s) as CueTrack, format: "json" }), write: (tr) => JSON.stringify(tr, null, 1) };
const loaders: Record<string, CodecLoader> = {
  srt: () => import("./formats/srt.ts"),
  vtt: () => import("./formats/vtt.ts"),
  lrc: () => import("./formats/lrc.ts"),
  ass: () => import("./formats/ass.ts"),
  ssa: () => import("./formats/ass.ts"),
  ttml: () => import("./formats/ttml.ts"),
  dfxp: () => import("./formats/ttml.ts"),
  sbv: () => import("./formats/sbv.ts"),
  sami: () => import("./formats/sami.ts"),
  microdvd: () => import("./formats/microdvd.ts"),
  scc: () => import("./formats/scc.ts"),
  whisper: () => import("./formats/whisper.ts"),
  "lyrics-json": () => import("./formats/lyrics-json.ts"),
  json: async () => json,
};
const sniffers: [string, FormatSniffer][] = [];

/**
 * Add or replace a format: `loader` returns its module (with `parse` / `write`, or a default export that has them);
 * `sniff` lets `detectFormat` recognise it (checked before the built-in formats).
 * @tr Bir biçim ekler ya da değiştirir: `loader` modülünü döndürür; `sniff` onu tanıtır (yerleşik biçimlerden önce).
 */
export function registerCaptionFormat(name: string, loader: CodecLoader, sniff?: FormatSniffer): void {
  loaders[name] = loader;
  if (sniff) sniffers.unshift([name, sniff]);
}

/** The format names known (built-in and registered). @tr Bilinen biçim adları. */
export const captionFormats = (): string[] => Object.keys(loaders);

/**
 * Guess a caption file's format from its text, else from the file name; registered sniffers come first. null when unknown.
 * @tr Bir altyazı dosyasının biçimini tahmin eder (önce kayıtlı tanıyıcılar); bilinmiyorsa null.
 */
export function detectFormat(text: string, filename?: string): CaptionFormat | string | null {
  for (const [name, sniff] of sniffers) if (sniff(text, filename)) return name;
  return sniffBuiltIn(text, filename);
}

const isCodec = (v: unknown): v is CaptionCodec => !!v && typeof (v as CaptionCodec).parse === "function";
/** Load a format's codec (its module is fetched once). @tr Bir biçimin kodlayıcısını yükler (modül bir kez gelir). */
export async function loadCaptionCodec(format: string): Promise<CaptionCodec> {
  const load = loaders[format];
  if (!load) throw new Error(t`Unknown caption format: ${format}`);
  const m = await load() as Record<string, unknown>;
  const c = isCodec(m) ? m : isCodec(m["default"]) ? m["default"] : Object.values(m).find(isCodec);
  if (!c) throw new Error(t`The ${format} module has no parse/write`);
  return c;
}

/** Options of `parseCaptions`. @tr `parseCaptions` seçenekleri. */
export interface ParseCaptionOptions {
  /** The format; detected from the text (and `filename`) when missing. @tr Biçim; verilmezse metinden bulunur. */
  format?: CaptionFormat | string | undefined;
  /** File name, a hint for detection (".srt"). @tr Dosya adı (biçim ipucu). */
  filename?: string | undefined;
  /** Charset of the bytes; detected when missing (UTF-8/16, windows-1254…). @tr Baytların karakter kümesi; verilmezse bulunur. */
  charset?: string | undefined;
  /** Frames per second for frame-based formats (MicroDVD, SCC). @tr Kare tabanlı biçimler için kare hızı. */
  fps?: number | undefined;
  /** Language of the track (BCP 47). @tr Parçanın dili. */
  lang?: string | undefined;
  /** Track kind when the file does not say (WebVTT "chapters" / "thumbnails"). @tr Dosya söylemiyorsa parça türü. */
  kind?: string | undefined;
}

/**
 * Read a caption or lyrics file (text or bytes) into a CueTrack: decodes the bytes, detects the format and loads its
 * codec on demand.
 * @tr Bir altyazı ya da şarkı sözü dosyasını (metin ya da bayt) CueTrack'e okur: çözer, biçimi bulur, kodlayıcıyı yükler.
 */
export async function parseCaptions(input: string | ArrayBuffer | Uint8Array, opts: ParseCaptionOptions = {}): Promise<CueTrack> {
  const text = decodeText(input, opts.charset).text;
  const format = opts.format ?? detectFormat(text, opts.filename);
  if (!format) throw new Error(t`Unknown caption format`);
  const codec = await loadCaptionCodec(format);
  const { format: _f, filename: _n, charset: _c, ...rest } = opts;
  const track = codec.parse(text, rest as { fps?: number; lang?: string });
  track.format ??= format;
  return track;
}

/** Options of `writeCaptions` (format-specific ones pass through, e.g. LRC `enhanced`). @tr `writeCaptions` seçenekleri. */
export interface WriteCaptionOptions {
  /** Frames per second for frame-based formats. @tr Kare tabanlı biçimler için kare hızı. */
  fps?: number | undefined;
  /** LRC: write word times (default true). @tr LRC: kelime zamanlarını yaz. */
  enhanced?: boolean | undefined;
  [key: string]: unknown;
}

/**
 * Write a track as a format's text (the codec loads on demand).
 * @tr Bir parçayı bir biçimin metni olarak yazar (kodlayıcı gerektiğinde yüklenir).
 */
export async function writeCaptions(track: CueTrack, format: CaptionFormat | string, opts: WriteCaptionOptions = {}): Promise<string> {
  return (await loadCaptionCodec(format)).write(track, { ...opts, format } as { fps?: number });
}

/**
 * Convert a caption file from any format into `to` (read with `parseCaptions`, write with `writeCaptions`).
 * @tr Bir altyazı dosyasını herhangi bir biçimden `to` biçimine çevirir.
 */
export async function convertCaptions(input: string | ArrayBuffer | Uint8Array, to: CaptionFormat | string, opts: ParseCaptionOptions & WriteCaptionOptions = {}): Promise<string> {
  return writeCaptions(await parseCaptions(input, opts), to, opts);
}
export { loadCaptions } from "./load.ts";
