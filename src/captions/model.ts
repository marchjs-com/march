// The one cue model every caption and lyrics format reads into and writes from (march/captions). Times are seconds
// (floats). A format parser returns a CueTrack; a writer takes one. Nothing here touches the DOM.

/** One timed word or syllable inside a cue (karaoke, word-level transcripts). @tr Bir ipucunun içindeki zamanlı tek kelime ya da hece (karaoke, kelime düzeyi döküm). */
export interface CueWord {
  /** Start in seconds. @tr Başlangıç (saniye). */
  start: number;
  /** End in seconds. @tr Bitiş (saniye). */
  end: number;
  /** The text, with its trailing space when one follows. @tr Metin; ardından boşluk geliyorsa sonundaki boşlukla. */
  text: string;
}

/** Text look of a cue or a run (formats keep what they know; the renderer maps it to classes and safe style values). @tr Bir ipucunun ya da parçanın metin görünümü. */
export interface CueStyle {
  bold?: boolean | undefined;
  italic?: boolean | undefined;
  underline?: boolean | undefined;
  strike?: boolean | undefined;
  /** A CSS color (#rrggbb, rgb(), a name); the renderer checks it before use. @tr Bir CSS rengi; çizici kullanmadan önce denetler. */
  color?: string | undefined;
  /** Background color (same rule as `color`). @tr Arka plan rengi. */
  background?: string | undefined;
  /** Outline / edge color. @tr Kenar rengi. */
  outline?: string | undefined;
  /** Font family name. @tr Yazı tipi adı. */
  font?: string | undefined;
  /** Relative size, 1 = normal. @tr Göreli boyut, 1 = normal. */
  size?: number | undefined;
}

/** One run of text inside a cue with its own look (a <b>, a {\i1}, a <font color>, a WebVTT <v Speaker>, a ruby). @tr Bir ipucunun içinde kendi görünümüyle bir metin parçası. */
export interface CueSpan {
  text: string;
  style?: CueStyle | undefined;
  /** The speaker of this run (WebVTT <v>). @tr Bu parçanın konuşanı. */
  voice?: string | undefined;
  /** Ruby (furigana) text over this run. @tr Bu parçanın üstündeki ruby metni. */
  ruby?: string | undefined;
  /** A class name from the source (WebVTT <c.yellow>); letters, digits and - only. @tr Kaynaktan bir sınıf adı. */
  className?: string | undefined;
}

/** Where a cue sits on screen (WebVTT / ASS / TTML positions, all normalised). @tr Bir ipucunun ekrandaki yeri. */
export interface CuePosition {
  /** Line: a number of lines from the top (negative: from the bottom) or a percentage string "90%". @tr Satır. */
  line?: number | string | undefined;
  /** Horizontal position in percent (0–100). @tr Yatay konum (yüzde). */
  position?: number | undefined;
  /** Box width in percent. @tr Kutu genişliği (yüzde). */
  size?: number | undefined;
  /** Text alignment. @tr Metin hizası. */
  align?: "start" | "center" | "end" | "left" | "right" | undefined;
  /** Vertical writing ("rl" / "lr"). @tr Dikey yazım. */
  vertical?: "rl" | "lr" | undefined;
  /** ASS numpad alignment 1–9 (7 8 9 top, 4 5 6 middle, 1 2 3 bottom). @tr ASS numpad hizası 1–9. */
  anchor?: number | undefined;
  /** A named region (WebVTT REGION / TTML region). @tr Adlı bölge. */
  region?: string | undefined;
}

/** What a cue is. @tr Bir ipucunun türü. */
export type CueKind = "caption" | "lyric" | "sound" | "chapter" | "background" | "note" | "instrumental";

/** One timed piece of text. @tr Zamanlı tek metin parçası. */
export interface Cue {
  /** Identifier from the file (SRT number, WebVTT id) or made up. @tr Dosyadaki kimlik ya da üretilen. */
  id?: string | undefined;
  /** Start in seconds. @tr Başlangıç (saniye). */
  start: number;
  /** End in seconds (a lyrics line without one ends where the next starts). @tr Bitiş (saniye). */
  end: number;
  /** The plain text (lines joined with "\n"; tags removed). @tr Düz metin (satırlar "\n" ile; etiketler çıkarılmış). */
  text: string;
  /** Rich runs when the source had styling; their texts joined equal `text`. @tr Kaynakta biçim varsa zengin parçalar. */
  spans?: CueSpan[] | undefined;
  /** Word / syllable timings (enhanced LRC, ASS \k, Whisper, SYLT). @tr Kelime / hece zamanları. */
  words?: CueWord[] | undefined;
  /** Look of the whole cue (ASS style, TTML style). @tr Tüm ipucunun görünümü. */
  style?: CueStyle | undefined;
  /** Name of a style in the track's `styles`. @tr Parçanın `styles` içindeki bir stil adı. */
  styleName?: string | undefined;
  /** Position on screen. @tr Ekrandaki konum. */
  position?: CuePosition | undefined;
  /** Who speaks or sings (WebVTT <v>, SDH "NAME:", duet part). @tr Konuşan ya da söyleyen. */
  speaker?: string | undefined;
  /** caption (default), lyric, sound ("[door slams]"), chapter, background (backing vocals), note, instrumental. @tr Tür. */
  kind?: CueKind | undefined;
  /** A translation of the text. @tr Metnin çevirisi. */
  translation?: string | undefined;
  /** The text in Latin letters (romanization). @tr Metnin Latin harfleriyle yazımı. */
  romanized?: string | undefined;
  /** Language of this cue when it differs from the track's. @tr Bu ipucunun dili (parçanınkinden farklıysa). */
  lang?: string | undefined;
}

/** A chapter (WebVTT chapters, ID3 CHAP, CUE sheet tracks, podcast chapters). @tr Bölüm. */
export interface Chapter { start: number; end?: number | undefined; title: string; image?: string | undefined; url?: string | undefined }

/** A video thumbnail tile for a time range (WebVTT thumbnails: url#xywh=x,y,w,h). @tr Bir zaman aralığının video küçük resmi. */
export interface Thumbnail { start: number; end: number; url: string; x?: number | undefined; y?: number | undefined; w?: number | undefined; h?: number | undefined }

/** Every format name. @tr Bütün biçim adları. */
export type CaptionFormat =
  | "srt" | "vtt" | "lrc" | "ass" | "ssa" | "ttml" | "dfxp" | "sbv" | "sami" | "microdvd" | "scc"
  | "whisper" | "lyrics-json" | "json";

/** A parsed file: its cues and what the file said about itself. @tr Ayrıştırılmış dosya: ipuçları ve dosyanın kendisi hakkında söyledikleri. */
export interface CueTrack {
  /** The cues, sorted by start. @tr İpuçları, başlangıca göre sıralı. */
  cues: Cue[];
  /** The format it was read from. @tr Okunduğu biçim. */
  format?: CaptionFormat | string | undefined;
  /** Language (BCP 47) when the file says it. @tr Dil (BCP 47). */
  lang?: string | undefined;
  /** Title, artist, album, author, length, offset, by, tool… (LRC [ti:], ASS [Script Info], TTML metadata). @tr Dosyanın üst verisi. */
  meta?: Record<string, string> | undefined;
  /** Named styles (ASS [V4+ Styles], TTML styling, WebVTT STYLE classes). @tr Adlı stiller. */
  styles?: Record<string, CueStyle> | undefined;
  /** Chapters, when the file carries them. @tr Bölümler. */
  chapters?: Chapter[] | undefined;
  /** Thumbnails (a WebVTT thumbnails track). @tr Küçük resimler. */
  thumbnails?: Thumbnail[] | undefined;
  /** Frames per second for frame-based formats (MicroDVD, SCC). @tr Kare tabanlı biçimler için kare hızı. */
  fps?: number | undefined;
  /** Anything a parser could not read, with the line number: shown by the validator, never thrown. @tr Ayrıştırıcının okuyamadıkları (satır numarasıyla). */
  warnings?: { line: number; message: string }[] | undefined;
}

/** A format module: each is its own CDN entry (march/captions/<name>), loaded only when used. @tr Bir biçim modülü. */
export interface CaptionCodec {
  /** Read text into a track. @tr Metni bir parçaya oku. */
  parse(text: string, options?: { fps?: number | undefined; lang?: string | undefined }): CueTrack;
  /** Write a track as this format's text. @tr Bir parçayı bu biçimin metni olarak yaz. */
  write(track: CueTrack, options?: { fps?: number | undefined }): string;
}

/** An item of a playlist (M3U / M3U8 / PLS) or a CUE sheet track. @tr Bir çalma listesi öğesi. */
export interface PlaylistItem {
  src: string;
  title?: string | undefined;
  artist?: string | undefined;
  album?: string | undefined;
  /** Length in seconds when known. @tr Süre (saniye). */
  duration?: number | undefined;
  /** Start offset inside the file (CUE sheets). @tr Dosya içindeki başlangıç. */
  start?: number | undefined;
  end?: number | undefined;
  cover?: string | undefined;
  /** Extra attributes (#EXTINF tvg-*, group-title…). @tr Ek öznitelikler. */
  attrs?: Record<string, string> | undefined;
}

/** Tags read from a file's bytes (ID3v1/v2, Vorbis comments, FLAC, MP4 ilst). @tr Dosya baytlarından okunan etiketler. */
export interface MediaTags {
  title?: string | undefined;
  artist?: string | undefined;
  album?: string | undefined;
  year?: string | undefined;
  genre?: string | undefined;
  track?: string | undefined;
  /** Cover image: its MIME type and bytes (make a blob: URL to show it). @tr Kapak görseli. */
  cover?: { mime: string; data: Uint8Array } | undefined;
  /** Unsynchronised lyrics (ID3 USLT, Vorbis LYRICS). @tr Zamansız şarkı sözü. */
  lyrics?: string | undefined;
  /** Synchronised lyrics (ID3 SYLT) as a track. @tr Zamanlı şarkı sözü. */
  synced?: CueTrack | undefined;
  /** Chapters (ID3 CHAP). @tr Bölümler. */
  chapters?: Chapter[] | undefined;
  /** Every other text frame / comment by its id. @tr Diğer bütün metin alanları. */
  other?: Record<string, string> | undefined;
}
