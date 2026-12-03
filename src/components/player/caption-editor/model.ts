// The edits of CaptionEditor as pure functions on a CueTrack (each returns a new track; cues stay sorted by start):
// move / retime a cue and its word times, split at a time or a caret, merge, insert, delete, retime a selection
// (shift, scale, fps), find and replace, snapping, reading speed, and tap-to-sync stamping. No DOM here.
import type { Cue, CueTrack, CueWord } from "../../../captions/model.ts";
import { spreadWords } from "../lyrics-view/syllables.ts";
import { clamp } from "../../../core/util.ts";

/** Shortest cue a drag or a stamp leaves, seconds. @tr Bir sürüklemenin ya da damganın bıraktığı en kısa ipucu (sn). */
export const MIN_CUE = 0.1;
const MIN_WORD = 0.02;
const ms = (s: number): number => Math.round(s * 1000) / 1000;
const byStart = (a: Cue, b: Cue): number => a.start - b.start;
const joined = (w: readonly CueWord[]): string => w.map((x) => x.text).join("");
const put = (track: CueTrack, cues: Cue[]): CueTrack => ({ ...track, cues });

/** A time for an editing field: "1:23.40", "1:02:03.40" from an hour. @tr Düzenleme alanı için zaman: "1:23.40". */
export function fieldTime(sec: number, digits = 2): string {
  const v = Math.max(0, sec || 0), h = Math.floor(v / 3600), m = Math.floor(v / 60) % 60, s = v - Math.floor(v / 60) * 60;
  const ss = s.toFixed(digits).padStart(digits ? digits + 3 : 2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

/** Characters a second of a cue (spaces folded). @tr Bir ipucunun saniyedeki karakter sayısı. */
export function cps(c: Cue): number {
  const d = c.end - c.start, n = c.text.replace(/\s+/g, " ").trim().length;
  return d > 0 ? n / d : n ? Infinity : 0;
}

/**
 * The nearest of `targets` within `within` seconds of `t`, else null.
 * @tr `t`'ye `within` saniyeden yakın en yakın hedef; yoksa null.
 */
export function snapTo(t: number, targets: readonly number[], within: number): number | null {
  let best: number | null = null;
  for (const x of targets) if (Math.abs(x - t) <= within && (best == null || Math.abs(x - t) < Math.abs(best - t))) best = x;
  return best;
}

/** Beat times every `60 / bpm` seconds (from `offset`) up to `span`. @tr `span`'e kadar her `60 / bpm` saniyede vuruş zamanları. */
export function beats(bpm: number, span: number, offset = 0): number[] {
  if (!(bpm > 0)) return [];
  const step = 60 / bpm, out: number[] = [];
  for (let x = offset; x <= span + 1e-9 && out.length < 20000; x += step) out.push(ms(x));
  return out;
}

/** A cue with new fields: changed text drops styled runs, and word times that no longer spell it. @tr Yeni alanlarla bir ipucu. */
export function patchCue(c: Cue, patch: Partial<Cue>): Cue {
  const n: Cue = { ...c, ...patch };
  if (patch.text != null && patch.text !== c.text) {
    delete n.spans;
    if (n.words && joined(n.words).trim() !== patch.text.replace(/\n/g, " ").trim()) delete n.words;
  }
  return n;
}

/** Cue `i` changed by `patch` (re-sorted). @tr `i`. ipucu `patch` ile değişmiş parça. */
export function setCue(track: CueTrack, i: number, patch: Partial<Cue>): CueTrack {
  const c = track.cues[i];
  if (!c) return track;
  const cues = track.cues.slice();
  cues[i] = patchCue(c, patch);
  return put(track, patch.start != null ? cues.sort(byStart) : cues);
}

const shiftWords = (w: CueWord[] | undefined, d: number): CueWord[] | undefined => w?.map((x) => ({ ...x, start: ms(x.start + d), end: ms(x.end + d) }));

/** Move cue `i` to start at `start`, keeping its length; its word times move with it. @tr `i`. ipucunu süresini koruyarak `start`'a taşır. */
export function moveCue(track: CueTrack, i: number, start: number): CueTrack {
  const c = track.cues[i];
  if (!c) return track;
  const s = ms(Math.max(0, start)), d = s - c.start;
  const n: Cue = { ...c, start: s, end: ms(c.end + d) };
  if (c.words) n.words = shiftWords(c.words, d);
  const cues = track.cues.slice();
  cues[i] = n;
  return put(track, cues.sort(byStart));
}

/**
 * Give cue `i` a new start and / or end (at least MIN_CUE long); word times are kept inside it.
 * @tr `i`. ipucuna yeni başlangıç ve / veya bitiş verir; kelime zamanları içinde kalır.
 */
export function retimeCue(track: CueTrack, i: number, start?: number | null, end?: number | null): CueTrack {
  const c = track.cues[i];
  if (!c) return track;
  let s = ms(Math.max(0, start ?? c.start)), e = ms(end ?? c.end);
  if (start != null && end == null) s = Math.min(s, e - MIN_CUE);
  else if (e - s < MIN_CUE) e = ms(s + MIN_CUE);
  const n: Cue = { ...c, start: Math.max(0, ms(s)), end: e };
  if (c.words) n.words = c.words.map((w) => { const a = Math.min(Math.max(w.start, n.start), n.end), b = Math.min(Math.max(w.end, a), n.end); return { ...w, start: ms(a), end: ms(b) }; });
  const cues = track.cues.slice();
  cues[i] = n;
  return put(track, cues.sort(byStart));
}

/**
 * Move the boundary before word `w` of cue `i` to `at`: word w starts there, word w-1 ends there (w = 0 moves the
 * cue's start too). Kept between the neighbours.
 * @tr `i`. ipucunda `w`. kelimeden önceki sınırı `at`'e taşır (w = 0 ipucunun başını da taşır).
 */
export function setWordTime(track: CueTrack, i: number, w: number, at: number): CueTrack {
  const c = track.cues[i], words = c?.words;
  if (!c || !words?.[w]) return track;
  const lo = w ? words[w - 1]!.start + MIN_WORD : 0, hi = words[w]!.end - MIN_WORD;
  const x = ms(Math.min(Math.max(at, lo), Math.max(lo, hi)));
  const nw = words.map((o, k) => (k === w ? { ...o, start: x } : k === w - 1 ? { ...o, end: x } : o));
  const n: Cue = { ...c, words: nw, ...(w === 0 ? { start: Math.min(x, c.end - MIN_CUE) } : {}) };
  const cues = track.cues.slice();
  cues[i] = n;
  return put(track, cues.sort(byStart));
}

/** Word times for cue `i` when it has none (syllables in Turkish, words elsewhere). @tr Kelime zamanı olmayan ipucuna zaman verir. */
export function timeWords(track: CueTrack, i: number, lang = "tr"): CueTrack {
  const c = track.cues[i];
  if (!c || c.words?.length) return track;
  const words = spreadWords(c, lang, Infinity).map((w) => ({ ...w, start: ms(w.start), end: ms(w.end) }));
  return words.length ? setCue(track, i, { words }) : track;
}

// the text offset nearest `pos` that sits on a space (falls back to `pos`)
function nearSpace(text: string, pos: number): number {
  let best = -1;
  for (let k = text.indexOf(" "); k >= 0; k = text.indexOf(" ", k + 1)) if (best < 0 || Math.abs(k - pos) < Math.abs(best - pos)) best = k;
  return best < 0 ? pos : best;
}

/**
 * Split cue `i` in two at a time (`at`, e.g. the playhead) or a text position (`caret`); with only one of them the
 * other follows (by word times when the cue has them, else by length). Returns the track and the second cue's index.
 * @tr `i`. ipucunu bir zamanda (`at`) ya da metin konumunda (`caret`) ikiye böler; ikinci ipucunun sırasını döndürür.
 */
export function splitCue(track: CueTrack, i: number, at?: number | null, caret?: number | null): { track: CueTrack; index: number } {
  const c = track.cues[i];
  if (!c) return { track, index: i };
  const dur = c.end - c.start, text = c.text;
  const words = c.words?.length ? c.words : null;
  let cut: number, time: number, wl: CueWord[] | undefined, wr: CueWord[] | undefined;
  if (caret != null) {
    cut = clamp(caret, 0, text.length);
    if (words) {
      // the first word starting at or after the caret (counting the words' letters)
      let pos = 0, k = 0;
      while (k < words.length && pos + words[k]!.text.length <= cut) { pos += words[k]!.text.length; k++; }
      time = at ?? (words[k]?.start ?? c.end);
      wl = words.slice(0, k); wr = words.slice(k);
    } else time = at ?? c.start + (dur * cut) / Math.max(1, text.length);
  } else {
    time = Math.min(Math.max(at ?? c.start + dur / 2, c.start), c.end);
    if (words) {
      let kk = words.findIndex((w) => (w.start + w.end) / 2 >= time);
      if (kk < 0) kk = words.length;
      wl = words.slice(0, kk); wr = words.slice(kk);
      cut = joined(wl).length;
      if (wl.length && wr.length) time = wr[0]!.start;
    } else cut = nearSpace(text, Math.round((text.length * (time - c.start)) / Math.max(1e-9, dur)));
  }
  time = ms(Math.min(Math.max(time, c.start + MIN_CUE / 2), c.end - MIN_CUE / 2));
  const a: Cue = { ...c, end: time, text: text.slice(0, cut).replace(/\s+$/, "") };
  const b: Cue = { ...c, start: time, text: text.slice(cut).replace(/^\s+/, "") };
  delete a.spans; delete b.spans; delete b.id;
  if (wl && wr && wl.length && wr.length) { a.words = wl; b.words = wr; } else { delete a.words; delete b.words; }
  const cues = track.cues.slice();
  cues.splice(i, 1, a, b);
  return { track: put(track, cues), index: i + 1 };
}

/** Merge cue `i` with the next one (texts joined by a space, word times kept when both have them). @tr `i`. ipucunu sonrakiyle birleştirir. */
export function mergeCues(track: CueTrack, i: number): CueTrack {
  const a = track.cues[i], b = track.cues[i + 1];
  if (!a || !b) return track;
  const n: Cue = { ...a, start: Math.min(a.start, b.start), end: Math.max(a.end, b.end), text: [a.text.trimEnd(), b.text.trimStart()].filter(Boolean).join(" ") };
  delete n.spans;
  if (a.words?.length && b.words?.length) n.words = [...a.words.slice(0, -1), { ...a.words[a.words.length - 1]!, text: `${a.words[a.words.length - 1]!.text.trimEnd()} ` }, ...b.words];
  else delete n.words;
  const cues = track.cues.slice();
  cues.splice(i, 2, n);
  return put(track, cues);
}

/**
 * Insert a cue at `at` (seconds): `duration` long (default 2 s), shortened to end where the next one starts.
 * Returns the track and the new cue's index.
 * @tr `at` anına bir ipucu ekler (varsayılan 2 sn, sonrakinin başında biter); yeni sırayı döndürür.
 */
export function insertCue(track: CueTrack, at: number, o: { duration?: number | undefined; text?: string | undefined; speaker?: string | undefined } = {}): { track: CueTrack; index: number } {
  const s = ms(Math.max(0, at)), next = track.cues.find((c) => c.start > s + MIN_CUE);
  const e = ms(clamp(s + (o.duration ?? 2), s + MIN_CUE, next ? next.start : Infinity));
  const cue: Cue = { start: s, end: e, text: o.text ?? "", ...(o.speaker ? { speaker: o.speaker } : {}) };
  const cues = [...track.cues, cue].sort(byStart);
  return { track: put(track, cues), index: cues.indexOf(cue) };
}

/** The track without the cues at `indexes`. @tr `indexes` sıralarındaki ipuçları silinmiş parça. */
export function deleteCues(track: CueTrack, indexes: readonly number[]): CueTrack {
  const drop = new Set(indexes);
  return put(track, track.cues.filter((_, k) => !drop.has(k)));
}

/**
 * Every time of the cues at `indexes` (all when null) mapped through `f` (shift: `x => x + 0.5`, scale, fps):
 * words too; negative times stop at 0.
 * @tr `indexes` sıralarındaki (null: hepsi) ipuçlarının bütün zamanlarını `f` ile dönüştürür.
 */
export function retimeCues(track: CueTrack, indexes: readonly number[] | null, f: (sec: number) => number): CueTrack {
  const pick = indexes ? new Set(indexes) : null;
  const g = (x: number): number => ms(Math.max(0, f(x)));
  const cues = track.cues.map((c, k) => (pick && !pick.has(k) ? c : { ...c, start: g(c.start), end: g(c.end), ...(c.words ? { words: c.words.map((w) => ({ ...w, start: g(w.start), end: g(w.end) })) } : {}) }));
  return put(track, cues.sort(byStart));
}

const esc = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Options of `replaceText`. @tr `replaceText` seçenekleri. */
export interface ReplaceOptions {
  /** Match case (default false: Turkish-aware folding is left to the caller's text). @tr Büyük / küçük harfe duyarlı. */
  matchCase?: boolean | undefined;
  /** Only the cues at these indexes. @tr Yalnız bu sıralardaki ipuçları. */
  indexes?: readonly number[] | null | undefined;
}
/** A matcher for `find` (case folded unless `matchCase`). @tr `find` için eşleyici. */
export const finder = (find: string, matchCase = false): RegExp | null => (find ? new RegExp(esc(find), matchCase ? "gu" : "giu") : null);

/**
 * Replace `find` with `replace` in every cue's text (and in word texts when the word times still spell it).
 * Returns the track and how many were replaced.
 * @tr Her ipucunun metninde `find`'ı `replace` ile değiştirir; kaç tane değiştiğini döndürür.
 */
export function replaceText(track: CueTrack, find: string, replace: string, o: ReplaceOptions = {}): { track: CueTrack; count: number } {
  const re = finder(find, o.matchCase);
  if (!re) return { track, count: 0 };
  const pick = o.indexes ? new Set(o.indexes) : null;
  let count = 0;
  const cues = track.cues.map((c, k) => {
    if (pick && !pick.has(k)) return c;
    const hits = c.text.match(re)?.length ?? 0;
    if (!hits) return c;
    count += hits;
    const text = c.text.replace(re, () => replace);
    const n = patchCue(c, { text });
    if (c.words && !n.words) {
      const words = c.words.map((w) => ({ ...w, text: w.text.replace(re, () => replace) }));
      if (joined(words).trim() === text.replace(/\n/g, " ").trim()) n.words = words;
    }
    return n;
  });
  return { track: put(track, cues), count };
}

/** Where tap-to-sync stands: the cue to stamp next and, in word mode, its word. @tr Dokun-eşle'nin durduğu yer. */
export interface TapState { cue: number; word: number }

// cues after `i` that would now start before the one before them slide later, keeping their length (and words)
function cascade(cues: Cue[], i: number): void {
  for (let j = i + 1; j < cues.length; j++) {
    const prev = cues[j - 1]!, c = cues[j]!;
    if (c.start >= prev.end - 1e-9) break;
    const d = prev.end - c.start;
    cues[j] = { ...c, start: ms(c.start + d), end: ms(c.end + d), ...(c.words ? { words: shiftWords(c.words, d) } : {}) };
  }
}

/**
 * One tap of tap-to-sync at time `t`. Line mode: the cue at `state.cue` starts now (keeping its length), the previous
 * one ends now, later cues that would overlap slide along. Word mode: the word at `state.word` starts now (the first
 * word starts the cue; cues without word times get them first), the word before ends now. Returns the new track and
 * the next state (null after the last).
 * @tr Dokun-eşle'nin bir dokunuşu: satır kipinde ipucu şimdi başlar, önceki biter; kelime kipinde kelime şimdi başlar.
 */
export function tapStamp(track: CueTrack, state: TapState, t: number, mode: "line" | "word", lang = "tr"): { track: CueTrack; next: TapState | null } {
  const now = ms(Math.max(0, t));
  let cur = mode === "word" ? timeWords(track, state.cue, lang) : track;
  const c = cur.cues[state.cue];
  if (!c) return { track, next: null };
  const cues = cur.cues.slice();
  const len = Math.max(MIN_CUE, c.end - c.start);
  if (mode === "line" || state.word <= 0 || !c.words?.length) {
    // the cue starts now; its words move with it
    const d = now - c.start;
    cues[state.cue] = { ...c, start: now, end: ms(now + len), ...(c.words ? { words: shiftWords(c.words, d) } : {}) };
    const prev = cues[state.cue - 1];
    if (prev && prev.start < now) cues[state.cue - 1] = { ...prev, end: now, ...(prev.words ? { words: prev.words.map((w) => (w.end > now ? { ...w, end: Math.max(w.start, now) } : w)) } : {}) };
  } else {
    const words = c.words.slice(), w = state.word, prev = words[w - 1]!;
    const x = Math.max(now, prev.start + MIN_WORD), d = x - words[w]!.start;
    for (let k = w; k < words.length; k++) words[k] = { ...words[k]!, start: ms(words[k]!.start + d), end: ms(words[k]!.end + d) };
    words[w - 1] = { ...prev, end: ms(x) };
    cues[state.cue] = { ...c, words, end: ms(Math.max(c.end + d, words[words.length - 1]!.end)) };
  }
  cascade(cues, state.cue);
  cur = put(cur, cues);
  const words = cues[state.cue]!.words?.length ?? 0;
  const next: TapState | null = mode === "word" && state.word + 1 < words ? { cue: state.cue, word: state.word + 1 }
    : state.cue + 1 < cues.length ? { cue: state.cue + 1, word: 0 } : null;
  return { track: cur, next };
}
