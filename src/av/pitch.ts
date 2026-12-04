import { clamp } from "../core/util.ts";
// march/av/pitch: what note is being sung, and how well it matches a melody. No Web Audio and no motion engine here:
// it works on any Float32Array (an AudioSource's waveform from march/audio, a decoded file, a test buffer).
//   const hit = detectPitch(buf, 48000)            // { hz: 440.1, clarity: 0.97 } or null (silence / noise)
//   hzToMidi(440) → 69 · midiToName(69) → "A4" · nameToMidi("C#5") → 73
//   const notes = parseNoteTrack("bpm 120\n@4 A4:.5 C5:.5 E5:.5")   // the melody: [{ start, end, midi }]
//   const s = scorer({ notes, tolerance: 50 }); s.feed(player.time(), hit?.hz, hit?.clarity) → { score, streak, perNote… }
// detectPitch is YIN (de Cheveigné & Kawahara 2002: cumulative mean normalized difference, absolute threshold,
// parabolic interpolation). Its work buffer is kept between calls (no allocation per call; pass `out` to reuse the
// result object too). scorer() judges each note when it ends: hit when enough of its time was on pitch.

/** One note of a melody (seconds; `midi` may be fractional). @tr Bir melodinin bir notası (saniye; `midi` kesirli olabilir). */
export interface Note {
  start: number;
  end: number;
  midi: number;
  /** The syllable sung on it (optional). @tr Üstünde söylenen hece (isteğe bağlı). */
  text?: string | undefined;
}
/** A melody: notes sorted by start. @tr Bir melodi: başlangıca göre sıralı notalar. */
export type NoteTrack = Note[];

/** A detected pitch. @tr Algılanan perde. */
export interface Pitch {
  /** Frequency in Hz. @tr Frekans (Hz). */
  hz: number;
  /** How periodic the sound is, 0–1 (above ~0.8 is a clear note). @tr Sesin ne kadar periyodik olduğu, 0–1 (~0,8 üstü net bir nota). */
  clarity: number;
}

export interface PitchOptions {
  /** Lowest pitch looked for (Hz). Default 70. @tr Aranan en pes perde (Hz). Varsayılan 70. */
  minHz?: number | undefined;
  /** Highest pitch looked for (Hz). Default 1100. @tr Aranan en tiz perde (Hz). Varsayılan 1100. */
  maxHz?: number | undefined;
  /** YIN threshold: lower is stricter. Default 0.15. @tr YIN eşiği: düştükçe katılaşır. Varsayılan 0,15. */
  threshold?: number | undefined;
  /** Quieter than this RMS (0–1) counts as silence. Default 0.01. @tr Bu RMS'ten (0–1) sessizi sessizlik sayılır. Varsayılan 0,01. */
  minLevel?: number | undefined;
  /** Look at every n-th sample (pairs averaged): 4× faster at half the rate. Default 2 at 32 kHz and above, else 1. @tr Her n. örneğe bak (çiftlerin ortalaması): yarı hızda 4 kat hızlı. Varsayılan 32 kHz ve üstünde 2, yoksa 1. */
  decimate?: 1 | 2 | undefined;
}

let work = new Float32Array(0), half = new Float32Array(0);

/**
 * The pitch in `buf` (mono samples −1…1) or null for silence / no period found. YIN; no allocation per call when
 * `out` is given.
 * @tr `buf` içindeki perde (tek kanal örnekler −1…1); sessizlik ya da periyot yoksa null. YIN; `out` verilirse çağrı
 * başına bellek ayırmaz.
 */
export function detectPitch(input: ArrayLike<number>, rate: number, o: PitchOptions = {}, out?: Pitch): Pitch | null {
  let buf = input, sampleRate = rate;
  if ((o.decimate ?? (rate >= 32000 ? 2 : 1)) === 2) {
    const m = input.length >> 1;
    if (half.length !== m) half = new Float32Array(m);
    for (let i = 0; i < m; i++) half[i] = (input[2 * i]! + input[2 * i + 1]!) * 0.5;
    buf = half; sampleRate = rate / 2;
  }
  const n = buf.length;
  const tauMin = Math.max(2, Math.floor(sampleRate / (o.maxHz ?? 1100)));
  const tauMax = Math.min(Math.ceil(sampleRate / (o.minHz ?? 70)), (n >> 1) - 1);
  if (!(sampleRate > 0) || tauMax <= tauMin + 2) return null;
  let e = 0;
  for (let i = 0; i < n; i++) { const x = buf[i]!; e += x * x; }
  if (Math.sqrt(e / n) < (o.minLevel ?? 0.01)) return null;
  // the window: at least two periods of the lowest pitch, at most what the buffer holds after the longest lag
  const w = Math.min(n - tauMax, Math.max(2 * tauMax, 1024));
  if (work.length < tauMax + 2) work = new Float32Array(tauMax + 2);
  const d = work;
  d[0] = 1;
  let run = 0;
  for (let tau = 1; tau <= tauMax; tau++) {
    let s = 0;
    for (let i = 0; i < w; i++) { const x = buf[i]! - buf[i + tau]!; s += x * x; }
    run += s;
    d[tau] = run > 0 ? (s * tau) / run : 1;
  }
  // the first dip under the threshold, walked down to its bottom; else the deepest dip
  const thr = o.threshold ?? 0.15;
  let best = -1;
  for (let tau = tauMin; tau < tauMax; tau++) {
    if (d[tau]! < thr) { while (tau + 1 < tauMax && d[tau + 1]! < d[tau]!) tau++; best = tau; break; }
  }
  if (best < 0) {
    let min = Infinity;
    for (let tau = tauMin; tau < tauMax; tau++) if (d[tau]! < min) { min = d[tau]!; best = tau; }
    if (best < 0 || min >= 1) return null;
  }
  // parabolic interpolation between the neighbours (sub-sample period)
  let tau = best;
  if (best > 1 && best < tauMax) {
    const a = d[best - 1]!, b = d[best]!, c = d[best + 1]!, den = a - 2 * b + c;
    if (den > 0) tau = best + (a - c) / (2 * den);
  }
  const r = out ?? { hz: 0, clarity: 0 };
  r.hz = sampleRate / tau;
  r.clarity = clamp(1 - d[best]!, 0, 1);
  return r;
}

const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const FLATS = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
const SOLFEGE = ["Do", "Do#", "Re", "Re#", "Mi", "Fa", "Fa#", "Sol", "Sol#", "La", "La#", "Si"];
const STEP: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11, do: 0, re: 2, mi: 4, fa: 5, sol: 7, la: 9, si: 11 };

/** Hz → MIDI number (fractional; 440 → 69; `a4` the tuning reference). @tr Hz → MIDI numarası (kesirli; 440 → 69; `a4` akort referansı). */
export const hzToMidi = (hz: number, a4 = 440): number => 69 + 12 * Math.log2(hz / a4);
/** MIDI number → Hz (69 → 440; `a4` the tuning reference). @tr MIDI numarası → Hz (69 → 440; `a4` akort referansı). */
export const midiToHz = (midi: number, a4 = 440): number => a4 * 2 ** ((midi - 69) / 12);
/** How midiToName writes a note. @tr midiToName'in bir notayı nasıl yazdığı. */
export interface NoteNameOptions {
  /** "letters" (C C# D, default), "flats" (C Db D), "solfege" (Do Do# Re, as taught in Turkey) or your own twelve. @tr "letters" (varsayılan), "flats", "solfege" (Do Re Mi) ya da kendi on ikiniz. */
  names?: "letters" | "flats" | "solfege" | readonly string[] | undefined;
  /** The octave number after the name (default true: "A4"). @tr Adın ardından oktav numarası (varsayılan true: "A4"). */
  octave?: boolean | undefined;
}
/**
 * MIDI number → name ("A4"; rounded). `true` (or `{ names: "flats" }`) writes "Bb3" instead of "A#3"; `{ names: "solfege" }`
 * writes "La4"; `{ octave: false }` leaves the octave out.
 * @tr MIDI numarası → ad ("A4"; yuvarlanır). `true` "A#3" yerine "Bb3" yazar; `{ names: "solfege" }` "La4"; `{ octave: false }` oktavsız.
 */
export function midiToName(midi: number, o: boolean | NoteNameOptions = false): string {
  const m = Math.round(midi), opt: NoteNameOptions = typeof o === "boolean" ? { names: o ? "flats" : "letters" } : o;
  const list = opt.names === "flats" ? FLATS : opt.names === "solfege" ? SOLFEGE : Array.isArray(opt.names) ? opt.names : NAMES;
  return (list[((m % 12) + 12) % 12] ?? "") + (opt.octave === false ? "" : String(Math.floor(m / 12) - 1));
}
/**
 * Name → MIDI number ("A4" → 69, "C#5" / "Db5" / "do#5" → 73, "60" → 60); NaN when unreadable. A name without an octave
 * ("A", "Sol") is NaN unless `octave` gives one.
 * @tr Ad → MIDI numarası (solfej de okunur); okunamazsa NaN. Oktavsız ad yalnız `octave` verilince okunur.
 */
export function nameToMidi(name: string | number, octave?: number): number {
  if (typeof name === "number") return name;
  const s = name.trim();
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
  const m = /^(do|re|mi|fa|sol|la|si|[a-g])\s*([#♯b♭]?)\s*(-?\d+)?$/i.exec(s);
  if (!m || (m[3] == null && octave == null)) return NaN;
  const acc = m[2] === "#" || m[2] === "♯" ? 1 : m[2] ? -1 : 0;
  return STEP[m[1]!.toLowerCase()]! + acc + (Number(m[3] ?? octave) + 1) * 12;
}
/** True for the black keys of a piano (C#, D#, F#, G#, A#). @tr Piyanonun siyah tuşları için true (C#, D#, F#, G#, A#). */
export const isBlackKey = (midi: number): boolean => [1, 3, 6, 8, 10].includes(((Math.round(midi) % 12) + 12) % 12);
/**
 * Cents from `midi` to `hz` (+ is sharp). With `octaveFree` the octave is ignored (−600…+600): a man singing a woman's
 * line an octave down is on pitch.
 * @tr `midi`'den `hz`'e sent (+ tiz). `octaveFree` ile oktav yok sayılır (−600…+600): bir oktav aşağıdan söyleyen de doğru perdededir.
 */
export function centsOff(hz: number, midi: number, octaveFree = true): number {
  const c = (hzToMidi(hz) - midi) * 100;
  return octaveFree ? c - 1200 * Math.round(c / 1200) : c;
}

// ── note tracks ─────────────────────────────────────────────────────────────────────────────────────────────────────
type NoteLike = Note | [number, number, number | string] | { start?: number; end?: number; time?: number; dur?: number; duration?: number; midi?: number; note?: string | number; pitch?: string | number; text?: string };

/**
 * A melody from JSON (`[{ start, end, midi | note }]`, `[[start, end, "A4"]]`, `{ bpm, notes }`) or text. Text lines:
 * `start end note` (`end` may be `+duration`), or a run `@start A4:0.5 C5:0.5 r:0.25 E5:1` (notes laid end to end,
 * `r` a rest). A `bpm 120` line makes every later time and length beats. `#` starts a comment.
 * @tr JSON'dan ya da metinden bir melodi. Metin satırları: `başlangıç bitiş nota` (`bitiş` `+süre` olabilir) ya da
 * `@başlangıç A4:0.5 C5:0.5 r:0.25 E5:1` (uç uca notalar, `r` es). `bpm 120` satırı sonraki zamanları vuruş yapar.
 */
export function parseNoteTrack(input: string | readonly NoteLike[] | { bpm?: number; notes: readonly NoteLike[] }): NoteTrack {
  if (typeof input === "string") {
    const s = input.trim();
    if (s.startsWith("[") || s.startsWith("{")) return parseNoteTrack(JSON.parse(s) as NoteLike[]);
    return sortNotes(parseText(s));
  }
  const list = Array.isArray(input) ? input : (input as { notes: readonly NoteLike[] }).notes ?? [];
  const k = !Array.isArray(input) && (input as { bpm?: number }).bpm ? 60 / (input as { bpm: number }).bpm : 1;
  const out: NoteTrack = [];
  for (const x of list as readonly NoteLike[]) {
    let start: number, end: number, midi: number, text: string | undefined;
    if (Array.isArray(x)) { start = Number(x[0]); end = Number(x[1]); midi = nameToMidi(x[2] as string | number); }
    else {
      const o = x as Exclude<NoteLike, unknown[]> & { time?: number; dur?: number; duration?: number; note?: string | number; pitch?: string | number };
      start = Number(o.start ?? o.time);
      end = o.end != null ? Number(o.end) : start + Number(o.dur ?? o.duration);
      midi = nameToMidi((o.midi ?? o.note ?? o.pitch) as string | number);
      text = o.text;
    }
    if (Number.isFinite(start) && Number.isFinite(end) && end > start && Number.isFinite(midi)) out.push({ start: start * k, end: end * k, midi, ...(text ? { text } : {}) });
  }
  return sortNotes(out);
}

function parseText(s: string): NoteTrack {
  const out: NoteTrack = [];
  let k = 1;
  for (const raw of s.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim();
    if (!line) continue;
    const bpm = /^(?:bpm|tempo)\s*[=:]?\s*([\d.]+)$/i.exec(line);
    if (bpm) { k = 60 / Number(bpm[1]); continue; }
    const tok = line.split(/[\s,;]+/);
    if (tok[0]!.startsWith("@")) {
      let at = Number(tok[0]!.slice(1));
      for (const t of tok.slice(1)) {
        const [name, len] = t.split(":") as [string, string | undefined];
        const d = Number(len ?? 1);
        if (!Number.isFinite(at) || !(d > 0)) break;
        const midi = /^(r|-|rest)$/i.test(name) ? NaN : nameToMidi(name);
        if (Number.isFinite(midi)) out.push({ start: at * k, end: (at + d) * k, midi });
        at += d;
      }
      continue;
    }
    if (tok.length < 3) continue;
    const start = Number(tok[0]), endTok = tok[1]!, midi = nameToMidi(tok[2]!);
    const end = endTok.startsWith("+") ? start + Number(endTok.slice(1)) : Number(endTok);
    if (Number.isFinite(start) && end > start && Number.isFinite(midi)) out.push({ start: start * k, end: end * k, midi, ...(tok[3] ? { text: tok.slice(3).join(" ") } : {}) });
  }
  return out;
}
const sortNotes = (n: NoteTrack): NoteTrack => n.sort((a, b) => a.start - b.start);

// ── scoring ────────────────────────────────────────────────────────────────────────────────────────────────────────
/** How one note went: pending (not over yet), hit, miss, or skip (seeked over, not counted). @tr Bir notanın sonucu: pending (bitmedi), hit, miss ya da skip (atlandı, sayılmaz). */
export type NoteState = "pending" | "hit" | "miss" | "skip";
export interface NoteResult {
  state: NoteState;
  /** 0–1: how much of the note's time was on pitch (partial credit near it). @tr 0–1: notanın ne kadarının perdede söylendiği (yakına kısmi puan). */
  accuracy: number;
  /** Mean signed error in cents over the voiced part (NaN when silent). @tr Sesli kısımda ortalama işaretli hata (sent; sessizse NaN). */
  cents: number;
  /** 0–1: how much of the note had a voice at all. @tr 0–1: notanın ne kadarında ses vardı. */
  voiced: number;
}
export interface ScoreState {
  /** 0–100, running: the length-weighted accuracy of the notes judged so far. @tr 0–100, akan: şimdiye dek değerlendirilen notaların süreye göre ağırlıklı doğruluğu. */
  score: number;
  /** 0–1: hits / judged notes. @tr 0–1: isabet / değerlendirilen nota. */
  accuracy: number;
  hits: number;
  misses: number;
  /** Notes judged (hit + miss). @tr Değerlendirilen notalar (isabet + kaçan). */
  judged: number;
  /** Notes in the melody. @tr Melodideki nota sayısı. */
  total: number;
  /** Hits in a row now. @tr Şu anki art arda isabet. */
  streak: number;
  bestStreak: number;
  perNote: NoteResult[];
  /** The note sung now (-1 between notes). @tr Şu an söylenen nota (aralarda -1). */
  current: number;
  /** The voice against the current note, in cents (NaN when silent or between notes). @tr Sesin şu anki notaya uzaklığı (sent; sessiz ya da arada NaN). */
  cents: number;
  /** The voice is within the tolerance of the current note now. @tr Ses şu an notanın toleransı içinde. */
  onPitch: boolean;
  /** The last time fed (s). @tr Son verilen zaman (sn). */
  time: number;
  /** Every note is judged. @tr Bütün notalar değerlendirildi. */
  done: boolean;
}
export interface ScorerOptions {
  /** The melody. @tr Melodi. */
  notes: NoteTrack;
  /** Cents either side that count as on pitch. Default 50 (a quarter tone). @tr Doğru sayılan sent payı (iki yana). Varsayılan 50. */
  tolerance?: number | undefined;
  /** Any octave counts. Default true. @tr Her oktav sayılır. Varsayılan true. */
  octaveFree?: boolean | undefined;
  /** Pitches less clear than this count as silence. Default 0.5. @tr Bundan az net perdeler sessizlik sayılır. Varsayılan 0,5. */
  minClarity?: number | undefined;
  /** A note is a hit when its accuracy reaches this. Default 0.5. @tr Doğruluğu buna ulaşan nota isabettir. Varsayılan 0,5. */
  hitRatio?: number | undefined;
  /** Called when a note is judged. @tr Bir nota değerlendirilince çağrılır. */
  onJudge?: ((index: number, result: NoteResult, state: ScoreState) => void) | undefined;
}
export interface Scorer {
  /** Add what was heard at `time` (s): `hz` null / 0 = silence. Returns the (reused) state. @tr `time` anında duyulanı ekle: `hz` null / 0 = sessizlik. (Yeniden kullanılan) durumu döndürür. */
  feed(time: number, hz?: number | null, clarity?: number): ScoreState;
  /** The state now (the same object `feed` returns). @tr Şimdiki durum (`feed`in döndürdüğü nesne). */
  readonly state: ScoreState;
  /** Judge every note still open (the song ended). @tr Açık kalan her notayı değerlendir (şarkı bitti). */
  finish(): ScoreState;
  /** Start over. @tr Baştan başla. */
  reset(): void;
  /** 0–100 for the judged notes starting in [from, to) (a lyric line), null when none. @tr [from, to) içinde başlayan değerlendirilmiş notaların puanı (bir söz satırı); yoksa null. */
  rangeScore(from: number, to: number): number | null;
  /** Index of the note sounding at `time`, or -1. @tr `time` anında çalan notanın sırası ya da -1. */
  noteAt(time: number): number;
}

/** Scores a voice against a melody (see the top of this file). @tr Bir sesi bir melodiye göre puanlar. */
export function scorer(o: ScorerOptions): Scorer {
  const notes = o.notes, N = notes.length;
  const tol = o.tolerance ?? 50, free = o.octaveFree !== false, minC = o.minClarity ?? 0.5, ratio = o.hitRatio ?? 0.5;
  // per note: time fed, time voiced, credit, cents sum (voiced-weighted)
  const fed = new Float64Array(N), voiced = new Float64Array(N), credit = new Float64Array(N), csum = new Float64Array(N);
  const st: ScoreState = { score: 0, accuracy: 0, hits: 0, misses: 0, judged: 0, total: N, streak: 0, bestStreak: 0, perNote: [], current: -1, cents: NaN, onPitch: false, time: 0, done: N === 0 };
  let last = NaN, judgeAt = 0, cursor = 0;

  function reset(): void {
    fed.fill(0); voiced.fill(0); credit.fill(0); csum.fill(0);
    st.perNote = notes.map(() => ({ state: "pending" as NoteState, accuracy: 0, cents: NaN, voiced: 0 }));
    Object.assign(st, { score: 0, accuracy: 0, hits: 0, misses: 0, judged: 0, streak: 0, bestStreak: 0, current: -1, cents: NaN, onPitch: false, time: 0, done: N === 0 });
    last = NaN; judgeAt = 0; cursor = 0;
  }
  function noteAt(t: number): number {
    // walk from the last answer (time mostly moves forward), binary search after a jump
    if (cursor >= N || (notes[cursor] && notes[cursor]!.start > t)) {
      let lo = 0, hi = N - 1, k = -1;
      while (lo <= hi) { const m = (lo + hi) >> 1; if (notes[m]!.start <= t) { k = m; lo = m + 1; } else hi = m - 1; }
      cursor = Math.max(0, k);
    }
    while (cursor + 1 < N && notes[cursor + 1]!.start <= t) cursor++;
    const n = notes[cursor];
    return n && n.start <= t && t < n.end ? cursor : -1;
  }
  function totals(): void {
    let w = 0, sum = 0, hits = 0, misses = 0;
    for (let i = 0; i < N; i++) {
      const r = st.perNote[i]!;
      if (r.state !== "hit" && r.state !== "miss") continue;
      const d = notes[i]!.end - notes[i]!.start;
      w += d; sum += r.accuracy * d;
      if (r.state === "hit") hits++; else misses++;
    }
    st.score = w > 0 ? (100 * sum) / w : 0;
    st.hits = hits; st.misses = misses; st.judged = hits + misses;
    st.accuracy = st.judged ? hits / st.judged : 0;
  }
  function judge(i: number): void {
    const r = st.perNote[i]!;
    if (r.state !== "pending") return;
    const f = fed[i]!, len = notes[i]!.end - notes[i]!.start;
    if (f < Math.min(0.05, len * 0.25)) { r.state = "skip"; return; } // seeked over: not sung, not counted
    r.accuracy = Math.min(1, credit[i]! / f);
    r.voiced = Math.min(1, voiced[i]! / f);
    r.cents = voiced[i]! > 0 ? csum[i]! / voiced[i]! : NaN;
    r.state = r.accuracy >= ratio ? "hit" : "miss";
    if (r.state === "hit") { st.streak++; if (st.streak > st.bestStreak) st.bestStreak = st.streak; } else st.streak = 0;
    totals();
    o.onJudge?.(i, r, st);
  }
  function judgeUntil(t: number): void {
    while (judgeAt < N && notes[judgeAt]!.end <= t) judge(judgeAt++);
    st.done = judgeAt >= N;
  }
  function feed(time: number, hz?: number | null, clarity = 1): ScoreState {
    if (!Number.isFinite(time)) return st;
    // a jump back (seek, loop): the notes from there on are open again
    if (time < last - 0.25) {
      for (let i = 0; i < N; i++) if (notes[i]!.end > time) { fed[i] = voiced[i] = credit[i] = csum[i] = 0; const r = st.perNote[i]!; r.state = "pending"; r.accuracy = 0; r.cents = NaN; r.voiced = 0; }
      judgeAt = 0;
      while (judgeAt < N && notes[judgeAt]!.end <= time) judgeAt++;
      st.streak = 0; st.done = false;
      totals();
    }
    const dt = Number.isFinite(last) ? Math.min(0.1, Math.max(0, time - last)) : 0;
    last = time; st.time = time;
    const i = noteAt(time);
    st.current = i;
    const ok = !!hz && hz > 0 && clarity >= minC;
    if (i >= 0) {
      const c = ok ? centsOff(hz!, notes[i]!.midi, free) : NaN;
      st.cents = c;
      st.onPitch = ok && Math.abs(c) <= tol;
      if (dt > 0) {
        fed[i]! += dt;
        if (ok) {
          voiced[i]! += dt; csum[i]! += c * dt;
          const a = Math.abs(c);
          credit[i]! += dt * (a <= tol ? 1 : Math.max(0, 1 - (a - tol) / (2 * tol)));
        }
      }
    } else { st.cents = NaN; st.onPitch = false; }
    judgeUntil(time);
    return st;
  }
  function finish(): ScoreState { for (let i = judgeAt; i < N; i++) judge(i); judgeAt = N; st.done = true; return st; }
  function rangeScore(from: number, to: number): number | null {
    let w = 0, sum = 0;
    for (let i = 0; i < N; i++) {
      const n = notes[i]!, r = st.perNote[i]!;
      if (n.start < from - 1e-6 || n.start >= to || (r.state !== "hit" && r.state !== "miss")) continue;
      w += n.end - n.start; sum += r.accuracy * (n.end - n.start);
    }
    return w > 0 ? (100 * sum) / w : null;
  }
  reset();
  return { feed, get state() { return st; }, finish, reset, rangeScore, noteAt };
}

// ── sources ────────────────────────────────────────────────────────────────────────────────────────────────────────
/**
 * What pitch detection needs from a source: an AudioSource of march/audio (`audioSource("mic")`) fits; so does
 * `demoSinger()`.
 * @tr Perde algılamanın bir kaynaktan istediği: march/audio'nun AudioSource'u (`audioSource("mic")`) uyar; `demoSinger()` da.
 */
export interface PitchSource {
  /** The latest samples, −1…1, into `out`. @tr En son örnekler, −1…1, `out` içine. */
  waveform(out: Float32Array): Float32Array;
  /** Hz (0 before start). @tr Hz (başlamadan 0). */
  sampleRate(): number;
  start?(): Promise<void> | void;
  stop?(): void;
  /** True while it delivers samples. @tr Örnek verdiği sürece true. */
  active?(): boolean;
  /** Why it could not start ("denied", "unsupported"…). @tr Neden başlayamadığı. */
  error?(): string | null;
  /** Keep the readings fresh while `el` is on screen (AudioSource). @tr `el` ekrandayken okumaları güncel tut. */
  use?(el: Element): () => void;
  /** Run `fn` after each fresh reading (AudioSource). @tr Her yeni okumadan sonra `fn`'i çalıştır. */
  onUpdate?(fn: () => void): () => void;
}

export interface DemoSingerOptions {
  /** The melody it sings. @tr Söylediği melodi. */
  notes: NoteTrack;
  /** The song time in seconds (a player's `time`). @tr Şarkı zamanı (saniye; bir oynatıcının `time`ı). */
  time: () => number;
  /** How far off it sings, ± cents per note. Default 18. @tr Nota başına ne kadar kaydığı, ± sent. Varsayılan 18. */
  cents?: number | undefined;
  /** Share of notes it misses (sings a third off). Default 0.1. @tr Kaçırdığı notaların payı (üçlü kayık söyler). Varsayılan 0,1. */
  miss?: number | undefined;
  /** It comes in this late on each note (s). Default 0.04. @tr Her notaya bu kadar geç girer (sn). Varsayılan 0,04. */
  late?: number | undefined;
  /** Sings this many octaves away (a man on a woman's line: -1). Default 0. @tr Bu kadar oktav uzaktan söyler. Varsayılan 0. */
  octave?: number | undefined;
  /** Random seed (the same song sings the same way). Default 1. @tr Rastgele tohumu. Varsayılan 1. */
  seed?: number | undefined;
  /** Default 48000. @tr Varsayılan 48000. */
  sampleRate?: number | undefined;
}

/**
 * A pretend singer: a PitchSource that sings `notes` along `time` with small, repeatable errors (a sine with vibrato).
 * Demos and tests work without a microphone.
 * @tr Hayali bir şarkıcı: `notes`'u `time` boyunca küçük, tekrarlanabilir hatalarla söyleyen bir PitchSource (vibratolu
 * sinüs). Demolar ve testler mikrofonsuz çalışır.
 */
export function demoSinger(o: DemoSingerOptions): PitchSource & { active(): boolean; start(): void; stop(): void } {
  const sr = o.sampleRate ?? 48000, spread = o.cents ?? 18, miss = o.miss ?? 0.1, late = o.late ?? 0.04, oct = o.octave ?? 0;
  let on = false, seed = (o.seed ?? 1) >>> 0;
  const rnd = (): number => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const off = o.notes.map(() => { const a = rnd(), b = rnd(); return a < miss ? (b < 0.5 ? -1 : 1) * (300 + b * 100) : (b * 2 - 1) * spread; });
  let k = 0;
  const at = (t: number): number => {
    if (k >= o.notes.length || o.notes[k]!.start > t) k = 0;
    while (k + 1 < o.notes.length && o.notes[k + 1]!.start <= t) k++;
    const n = o.notes[k];
    return n && n.start + late <= t && t < n.end - 0.02 ? k : -1;
  };
  return {
    sampleRate: () => sr,
    active: () => on,
    start: () => { on = true; },
    stop: () => { on = false; },
    waveform(out: Float32Array): Float32Array {
      const t = o.time(), i = on ? at(t) : -1;
      if (i < 0) { out.fill(0); return out; }
      const cents = off[i]! + 14 * Math.sin(2 * Math.PI * 5.5 * t) + oct * 1200;
      const w = (2 * Math.PI * midiToHz(o.notes[i]!.midi + cents / 100)) / sr;
      for (let j = 0; j < out.length; j++) out[j] = 0.5 * Math.sin(w * j);
      return out;
    },
  };
}
