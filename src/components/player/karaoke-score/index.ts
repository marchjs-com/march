// KaraokeScore (march/player): sing along and get scored. A pitch lane scrolls the melody's notes past a playhead while
// your voice is drawn live over them (a canvas on the motion engine): notes you hit glow, notes you miss dim. A rolling
// score (CountRoll), a streak flame, a rating per lyric line ("Great!", "Good"… replaceable), the lyrics underneath
// (LyricsView, "strip" or "single") and a summary card at the end. The voice comes from any PitchSource: march/audio's
// `audioSource("mic")` (a "Start microphone" button asks for it through `requestSource`), march/av/pitch's
// `demoSinger()` for demos, or your own. Pitch detection is march/av/pitch (YIN), replaceable through `detect`.
// Reduced motion / motion={false}: the lane stops scrolling and shows the current line's notes as static bars.
import "./karaoke-score.css";
import { signal, computed, effect, untrack, onCleanup, type Accessor } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, rest, type MaybeFn, type ClassProp, type Handler } from "../../../ui/util.ts";
import { later, isRtl } from "../../../core/util.ts";
import { observeSize, whenVisible } from "../../../ui/observe.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { onFrame, measure, mutate } from "../../../motion/engine/clock.ts";
import { canvas2d, type Canvas2DTarget } from "../../../motion/engine/canvas.ts";
import { animate } from "../../../motion/engine/playback.ts";
import { defineIcon, svgIcon } from "../../../icons/svg.ts";
import { mic } from "../../../icons/glyphs/mic.ts";
import { rotateCcw } from "../../../icons/glyphs/rotateCcw.ts";
import { detectPitch, hzToMidi, midiToName, parseNoteTrack, scorer, type NoteTrack, type Note, type NoteResult, type Pitch, type PitchOptions, type PitchSource, type ScoreState, type Scorer } from "../../../av/pitch.ts";
import type { Cue, CueTrack } from "../../../captions/model.ts";
import type { MediaPlayer } from "../../../av/types.ts";
import { CountRoll } from "../../social/count-roll/index.ts";
import { LyricsView } from "../lyrics-view/index.ts";
import { Button } from "../../actions/button/index.ts";
import { Card } from "../../data/card/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

export type { NoteTrack, PitchSource, ScoreState, NoteResult };

/** A rating step: from `min` points (0–100) up. @tr Bir derece: `min` puandan (0–100) yukarısı. */
export interface KaraokeRatingStep { min: number; label: string; tone?: string | undefined }
/** A rated line. @tr Derecelendirilmiş bir satır. */
export interface KaraokeRating {
  label: string;
  /** perfect, great, good, ok, miss (or your step's tone). @tr perfect, great, good, ok, miss (ya da kendi tonunuz). */
  tone: string;
  /** 0–100 for the line. @tr Satırın puanı (0–100). */
  score: number;
  /** Line index. @tr Satır sırası. */
  index: number;
  /** The lyric line (null when lines come from the melody's phrases). @tr Söz satırı (satırlar melodiden geliyorsa null). */
  cue: Cue | null;
}
/** What `onReady` hands out. @tr `onReady`'nin verdiği. */
export interface KaraokeHandle {
  /** Clear the score and the trace (does not seek). @tr Puanı ve izi temizle (sarmaz). */
  reset(): void;
  /** Judge what is left and show the summary. @tr Kalanı değerlendir, özeti göster. */
  finish(): void;
  /** Start listening (asks for the microphone through `requestSource` when there is no source). @tr Dinlemeye başla. */
  listen(): Promise<void>;
  /** Stop listening. @tr Dinlemeyi durdur. */
  stop(): void;
  /** The scorer's state now. @tr Puanlayıcının şimdiki durumu. */
  state(): ScoreState;
}
export interface KaraokeLabels {
  /** Accessible name of the whole ("Karaoke score"). @tr Bütünün erişilebilir adı. */
  group?: string | undefined;
  /** Accessible name of the lane. @tr Şeridin erişilebilir adı. */
  lane?: string | undefined;
  score?: string | undefined;
  start?: string | undefined;
  stop?: string | undefined;
  listening?: string | undefined;
  denied?: string | undefined;
  unavailable?: string | undefined;
  /** The streak: `(n) => "5 in a row"`. @tr Seri: `(n) => "art arda 5"`. */
  streak?: ((n: number) => string) | undefined;
  /** The polite announcement after a line: `(rating) => text`. @tr Satır sonrası nazik duyuru. */
  line?: ((r: KaraokeRating) => string) | undefined;
  /** The final announcement: `(score) => text`. @tr Son duyuru. */
  final?: ((score: number) => string) | undefined;
  summary?: string | undefined;
  again?: string | undefined;
  notesHit?: string | undefined;
  accuracy?: string | undefined;
  bestStreak?: string | undefined;
}

export interface KaraokeScoreProps {
  /** The backing track (march/av): its time drives the lane; "Sing again" seeks it to 0. @tr Eşlik parçası (march/av): zamanı şeridi sürer. */
  player?: MediaPlayer | undefined;
  /** The song time in seconds without a player. @tr Oynatıcı yokken şarkı zamanı (saniye). */
  time?: MaybeFn<number | undefined>;
  /** The melody: a NoteTrack (`[{ start, end, midi }]`) or text / JSON for parseNoteTrack ("bpm 120\n@4 A4:.5 C5:.5"). @tr Melodi: NoteTrack ya da parseNoteTrack metni / JSON'u. */
  notes: MaybeFn<NoteTrack | string | null | undefined>;
  /** The voice: `audioSource("mic")` (march/audio), `demoSinger(…)` (march/av/pitch) or any PitchSource. Already active → scored at once; else the start button starts it. @tr Ses: `audioSource("mic")`, `demoSinger(…)` ya da herhangi bir PitchSource. Etkinse hemen puanlanır; değilse başlat düğmesi başlatır. */
  source?: PitchSource | null | undefined;
  /** Without `source`: the start button calls this for one (e.g. `() => audioSource("mic")`); it is started, and stopped on unmount. @tr `source` yokken başlat düğmesi bununla bir kaynak ister; başlatılır, sökülünce durdurulur. */
  requestSource?: (() => PitchSource | null | undefined | Promise<PitchSource | null | undefined>) | undefined;
  /** Your own pitch detector (an ML model…): `(samples, sampleRate) => { hz, clarity } | null`. Default YIN (march/av/pitch). @tr Kendi perde algılayıcınız. Varsayılan YIN. */
  detect?: ((buf: Float32Array, sampleRate: number) => Pitch | null) | undefined;
  /** Options of the built-in detector (minHz, maxHz, threshold, minLevel). @tr Yerleşik algılayıcının seçenekleri. */
  pitchOptions?: PitchOptions | undefined;
  /** The lyrics under the lane (LyricsView): a CueTrack or raw text (LRC…); false: none. Lines are rated one by one. @tr Şeridin altındaki sözler: CueTrack ya da ham metin; false: yok. Satırlar tek tek derecelenir. */
  lyrics?: MaybeFn<CueTrack | string | false | null | undefined>;
  /** URL of the lyrics (any format LyricsView reads). @tr Sözlerin adresi. */
  lyricsSrc?: MaybeFn<string | null | undefined>;
  /** "strip" (default: this line and the next) or "single". @tr "strip" (varsayılan: bu satır ve sonraki) ya da "single". */
  lyricsLook?: MaybeFn<"strip" | "single" | undefined>;
  /** More LyricsView props (animation, speakers, size…). @tr Ek LyricsView özellikleri. */
  lyricsProps?: Record<string, unknown> | undefined;
  /** How close counts as on pitch: easy (80 cents), normal (50, default), hard (25) or cents. @tr Ne kadar yakın doğru sayılır: easy (80 sent), normal (50), hard (25) ya da sent. */
  difficulty?: MaybeFn<"easy" | "normal" | "hard" | number | undefined>;
  /** Any octave counts (default true). @tr Her oktav sayılır (varsayılan true). */
  octaveFree?: MaybeFn<boolean | undefined>;
  /** Share of a note's time that must be on pitch for a hit, 0–1. Default 0.5. @tr İsabet için notanın perdede söylenmesi gereken payı. Varsayılan 0,5. */
  hitRatio?: number | undefined;
  /** The microphone's delay in seconds (the voice is scored this much earlier). Default 0. @tr Mikrofon gecikmesi (saniye). Varsayılan 0. */
  latency?: number | undefined;
  /** Seconds of song across the lane. Default 6. @tr Şeritte görünen şarkı süresi (saniye). Varsayılan 6. */
  window?: MaybeFn<number | undefined>;
  /** The lane's MIDI range `[low, high]` (default: the melody's, with room). @tr Şeridin MIDI aralığı. */
  range?: readonly [number, number] | undefined;
  /** Draw your voice's pitch trace (default true). @tr Sesinizin perde izini çiz (varsayılan true). */
  trace?: MaybeFn<boolean | undefined>;
  /** Note names on the lane's C lines and on the current note (default true). @tr Do çizgilerinde ve güncel notada nota adları (varsayılan true). */
  noteNames?: MaybeFn<boolean | undefined>;
  /** The score counter: true (default), false, or `(score) => node`. @tr Puan sayacı: true, false ya da kendi düğümünüz. */
  counter?: boolean | ((score: Accessor<number>) => unknown) | undefined;
  /** The streak flame: true (default), false, or `(streak) => node`. @tr Seri alevi: true, false ya da kendi düğümünüz. */
  streak?: boolean | ((streak: Accessor<number>) => unknown) | undefined;
  /** The line rating badge: true (default), false, or `(rating) => node`. @tr Satır derecesi rozeti: true, false ya da kendi düğümünüz. */
  rating?: boolean | ((r: KaraokeRating) => unknown) | undefined;
  /** The summary card at the end: true (default), false, or `(state, again) => node`. @tr Sondaki özet kartı: true, false ya da kendi düğümünüz. */
  summary?: boolean | ((state: ScoreState, again: () => void) => unknown) | undefined;
  /** The start / stop microphone button: true (default), false, or `(toggle, listening) => node`. @tr Mikrofon düğmesi: true, false ya da kendi düğümünüz. */
  startButton?: boolean | ((toggle: () => void, listening: Accessor<boolean>) => unknown) | undefined;
  /** Rating steps, highest first (default 90 Perfect!, 75 Great!, 50 Good, 25 Okay, 0 Missed). @tr Derece basamakları, en yüksek önce. */
  ratings?: readonly KaraokeRatingStep[] | undefined;
  /** Announce each line's rating and the final score politely (default true; never per frame). @tr Her satırın derecesini ve son puanı nazikçe duyur (varsayılan true). */
  announce?: boolean | undefined;
  /** false: no motion (static lane, no pops); reduced motion does the same. @tr false: hareket yok (sabit şerit); azaltılmış hareket de böyle. */
  motion?: MaybeFn<boolean | undefined>;
  /** Own texts. @tr Kendi metinleriniz. */
  labels?: KaraokeLabels | undefined;
  /** After each judged note (not per frame). @tr Her değerlendirilen notadan sonra (kare başına değil). */
  onScore?: Handler<[state: ScoreState]> | undefined;
  /** A note was judged. @tr Bir nota değerlendirildi. */
  onNote?: Handler<[index: number, result: NoteResult]> | undefined;
  /** A line was rated. @tr Bir satır derecelendirildi. */
  onLine?: Handler<[rating: KaraokeRating]> | undefined;
  /** Every note is judged (or the player ended). @tr Bütün notalar değerlendirildi (ya da oynatıcı bitti). */
  onFinish?: Handler<[state: ScoreState]> | undefined;
  /** "Sing again" was pressed (with a player it also seeks to 0 and plays). @tr "Yeniden söyle"ye basıldı. */
  onRestart?: Handler<[]> | undefined;
  /** Listening started / stopped. @tr Dinleme başladı / durdu. */
  onListen?: Handler<[on: boolean]> | undefined;
  /** The handle (reset, finish, listen, stop, state). @tr Denetim tutamacı. */
  onReady?: Handler<[handle: KaraokeHandle]> | undefined;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
  [attr: string]: unknown;
}

const OWN = ["player", "time", "notes", "source", "requestSource", "detect", "pitchOptions", "lyrics", "lyricsSrc", "lyricsLook", "lyricsProps", "difficulty", "octaveFree", "hitRatio", "latency", "window", "range", "trace", "noteNames",
  "counter", "streak", "rating", "summary", "startButton", "ratings", "announce", "motion", "labels", "onScore", "onNote", "onLine", "onFinish", "onRestart", "onListen", "onReady", "class"];
const DIFFICULTY: Record<string, number> = { easy: 80, normal: 50, hard: 25 };
const flame = /* @__PURE__ */ defineIcon("flame", ["M12 2.5c.6 3.2 4.8 5.3 4.8 10.2a4.8 4.8 0 0 1-9.6 0c0-2.3 1.1-3.7 2.2-4.8.1 1.6.8 2.7 1.9 3.1-.6-2.8-.1-5.5.7-8.5z"]);
const TRACE = 720; // trace points kept (12 s at 60 a second)
const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);

/** Lines to rate: lyric cues (not backing vocals, not breaks) or, without lyrics, the melody's phrases. */
function linesOf(track: CueTrack | null, notes: NoteTrack): { start: number; end: number; cue: Cue | null }[] {
  const cues = track?.cues.filter((c) => c.text.trim() && c.end > c.start && c.kind !== "background" && c.kind !== "instrumental" && c.kind !== "chapter") ?? [];
  if (cues.length) return cues.map((c) => ({ start: c.start, end: c.end, cue: c }));
  const out: { start: number; end: number; cue: Cue | null }[] = [];
  for (const n of notes) {
    const l = out[out.length - 1];
    if (l && n.start - l.end < 0.2) l.end = Math.max(l.end, n.end); else out.push({ start: n.start, end: n.end, cue: null });
  }
  return out;
}

/**
 * `<KaraokeScore player={player} notes={melody} lyricsSrc="/song.lrc" requestSource={() => audioSource("mic")} />`,
 * `<KaraokeScore time={$t} notes="bpm 120\n@0 C4:1 E4:1 G4:2" source={demoSinger({ notes, time: () => $t })} difficulty="hard" />`.
 */
export function KaraokeScore(props: KaraokeScoreProps): Element {
  const p = props.player;
  const L = props.labels ?? {};
  const time = computed(() => (p ? p.time() : Number(val(props.time)) || 0));
  const quiet = computed(() => still(props.motion));
  const notes = computed<NoteTrack>(() => { const n = val(props.notes); return !n ? [] : typeof n === "string" ? parseNoteTrack(n) : n; });
  const tolerance = computed(() => { const d = val(props.difficulty); return typeof d === "number" ? d : DIFFICULTY[d ?? "normal"] ?? 50; });
  const octaveFree = computed(() => val(props.octaveFree) !== false);
  const showTrace = computed(() => val(props.trace) !== false);
  const showNames = computed(() => val(props.noteNames) !== false);
  const span = computed(() => Math.max(2, Number(val(props.window)) || 6));

  // ── score state (signals change per judged note, never per frame) ───────────────────────────────────────────────
  const score = signal(0), streak = signal(0), done = signal(false), version = signal(0);
  const rating = signal<KaraokeRating | null>(null);
  const live = signal("");
  let sc!: Scorer;
  let lastFed = NaN, lineAt = 0, flashOn = -1;
  const sync = (st: ScoreState): void => { score.set(st.score); streak.set(st.streak); done.set(st.done); version.set(version.peek() + 1); };
  // ── lines and their ratings ───────────────────────────────────────────────────────────────────────────────────────
  const lyricTrack = signal<CueTrack | null>(null);
  const lines = computed(() => linesOf(lyricTrack(), notes()));
  const STEPS = (): readonly KaraokeRatingStep[] => props.ratings ?? [
    { min: 90, label: t`Perfect!`, tone: "perfect" }, { min: 75, label: t`Great!`, tone: "great" }, { min: 50, label: t`Good`, tone: "good" },
    { min: 25, label: t`Okay`, tone: "ok" }, { min: 0, label: t`Missed`, tone: "miss" },
  ];
  const say = (text: string): void => { if (props.announce !== false && text) { live.set(""); live.set(text); } };
  let hideRating: ReturnType<typeof setTimeout> | undefined;
  const rateLines = (tm: number): void => {
    const ls = untrack(lines);
    while (lineAt < ls.length && tm >= ls[lineAt]!.end + 0.15) {
      const l = ls[lineAt]!, s = sc.rangeScore(l.start, l.end + 0.01);
      const index = lineAt++;
      if (s == null) continue;
      const step = STEPS().find((x) => s >= x.min) ?? STEPS()[STEPS().length - 1]!;
      const r: KaraokeRating = { label: step.label, tone: step.tone ?? "good", score: Math.round(s), index, cue: l.cue };
      rating.set(r);
      clearTimeout(hideRating);
      hideRating = later(() => rating.set(null), 1800);
      say(L.line ? L.line(r) : t`${r.label}: ${r.score} points`);
      props.onLine?.(r);
    }
  };
  const finish = (): void => {
    if (sc.state.done && untrack(done)) return;
    sync(sc.finish());
    rateLines(Infinity);
  };
  effect(() => {
    if (!done()) return;
    untrack(() => {
      const st = sc.state;
      say(L.final ? L.final(Math.round(st.score)) : t`Final score: ${Math.round(st.score)}`);
      props.onFinish?.(st);
    });
  });
  if (p) effect(() => { if (p.ended() && sc) untrack(finish); });

  // ── the voice: a source, sampled on its own updates (AudioSource) or on the engine's frames ─────────────────────
  const own = signal<PitchSource | null>(null);
  const listening = signal(false), busy = signal(false), micError = signal<string | null>(null);
  let started: PitchSource | null = null;
  let detach: (() => void) | null = null;
  const buf = new Float32Array(2048);
  const heard: Pitch = { hz: 0, clarity: 0 };
  const voice = { midi: NaN, on: false }; // the dot at the playhead
  let lastDetect = -1e9;
  // trace: times and (octave-folded) MIDI values in a ring
  const tT = new Float64Array(TRACE), tM = new Float32Array(TRACE), tOn = new Uint8Array(TRACE);
  let tHead = 0, tLen = 0;
  function clearTrace(): void { tHead = 0; tLen = 0; voice.midi = NaN; voice.on = false; }

  function sample(): void {
    const s = props.source ?? own.peek();
    if (!s || !listening.peek()) return;
    const tm = untrack(time) - (props.latency ?? 0);
    s.waveform(buf);
    const rate = s.sampleRate();
    const pitch = props.detect ? props.detect(buf, rate) : rate > 0 ? detectPitch(buf, rate, props.pitchOptions, heard) : null;
    const hz = pitch && pitch.clarity >= 0.5 ? pitch.hz : 0;
    const ns = untrack(notes);
    if (tm < lastFed - 0.25) { clearTrace(); lineAt = untrack(lines).findIndex((l) => l.end > tm); if (lineAt < 0) lineAt = untrack(lines).length; }
    // fold the sung pitch to the octave of the note it is singing (or the nearest one) so the trace rides the bars
    let m = hz ? hzToMidi(hz) : NaN;
    const ref = sc.noteAt(tm);
    const near = ref >= 0 ? ns[ref] : ns.find((n) => n.end > tm) ?? ns[ns.length - 1];
    if (hz && near && untrack(octaveFree)) m += 12 * Math.round((near.midi - m) / 12);
    if (tm !== lastFed) {
      const st = sc.feed(tm, hz || null, pitch?.clarity ?? 0);
      lastFed = tm;
      voice.on = st.onPitch;
      tT[tHead] = tm; tM[tHead] = m; tOn[tHead] = st.onPitch ? 1 : 0;
      tHead = (tHead + 1) % TRACE; tLen = Math.min(TRACE, tLen + 1);
      if (st.done !== untrack(done)) sync(st);
      rateLines(tm);
    } else voice.on = ref >= 0 && !!hz && Math.abs(m - ns[ref]!.midi) * 100 <= untrack(tolerance);
    voice.midi = m;
    requestDraw();
  }
  function attach(s: PitchSource): void {
    detach?.();
    const offs: (() => void)[] = [];
    if (s.onUpdate) { offs.push(s.onUpdate(() => sample())); if (s.use) offs.push(s.use(root)); }
    // no clock of its own: the engine's frames, ~50 readings a second is plenty
    else offs.push(onFrame((now) => { if (now - lastDetect >= 20) { lastDetect = now; sample(); } }, { phase: "update" }));
    detach = () => { for (const f of offs) f(); detach = null; };
    listening.set(true);
    props.onListen?.(true);
  }
  async function listen(): Promise<void> {
    if (busy.peek() || listening.peek()) return;
    busy.set(true); micError.set(null);
    try {
      let s = props.source ?? own.peek();
      if (!s && props.requestSource) { s = (await props.requestSource()) ?? null; if (s) own.set(s); }
      if (!s) { micError.set("unavailable"); return; }
      if (!s.active?.()) { await s.start?.(); started = s; }
      const e = s.error?.();
      if (e || (s.active && !s.active())) { micError.set(e === "denied" ? "denied" : "unavailable"); return; }
      attach(s);
    } catch (e) {
      const n = (e as { name?: string }).name;
      micError.set(n === "NotAllowedError" || n === "SecurityError" ? "denied" : "unavailable");
    } finally { busy.set(false); }
  }
  function stopListening(): void {
    if (!listening.peek()) return;
    detach?.();
    started?.stop?.(); started = null;
    listening.set(false); voice.midi = NaN; voice.on = false;
    props.onListen?.(false);
    requestDraw();
  }
  onCleanup(() => { detach?.(); started?.stop?.(); clearTimeout(hideRating); });
  // a source that already runs is scored at once
  if (props.source?.active?.()) queueMicrotask(() => { if (!listening.peek() && props.source) attach(props.source); });

  // ── the lane: a canvas drawn on the engine (canvas2d; one draw per frame at most, none off screen) ───────────────
  const canvas = h("canvas", { class: "m-ks-canvas", "aria-hidden": "true" }) as HTMLCanvasElement;
  const ctx2d = typeof canvas.getContext === "function" ? canvas.getContext("2d") : null;
  const laneState = { flash: 0 };
  let lane: Canvas2DTarget<typeof laneState> | null = null;
  let W = 0, H = 0, dpr = 1, rtl = false, visible = false, pending: (() => void) | null = null;
  const col = { bar: "#8b8fa3", hit: "#22c55e", miss: "#ef4444", voice: "#7c5cff", grid: "#8b8fa3", text: "#8b8fa3", head: "#7c5cff" };
  const readColors = (): void => {
    const cs = globalThis.getComputedStyle?.(root);
    if (!cs) return;
    for (const k of Object.keys(col) as (keyof typeof col)[]) { const v = cs.getPropertyValue(`--m-ks-${k}`).trim(); if (v) col[k] = v; }
  };
  function requestDraw(): void {
    if (pending || !lane || !visible) return;
    pending = mutate(() => { pending = null; lane?.draw(); });
  }
  function hitFx(i: number): void {
    if (!lane || untrack(quiet)) return;
    flashOn = i;
    animate(lane, { flash: [1, 0] }, { duration: 650, easing: "out" });
  }
  const range = computed((): [number, number] => {
    if (props.range) return [props.range[0], props.range[1]];
    const ns = notes();
    if (!ns.length) return [57, 76];
    let lo = Infinity, hi = -Infinity;
    for (const n of ns) { lo = Math.min(lo, n.midi); hi = Math.max(hi, n.midi); }
    const mid = (lo + hi) / 2, half = Math.max(7, (hi - lo) / 2 + 2.5);
    return [mid - half, mid + half];
  });
  // the static page (reduced motion): the current line (or the next one), else a window-long page
  const pageOf = (tm: number): [number, number] => {
    const ls = untrack(lines);
    const l = ls.find((x) => x.end > tm - 0.15) ?? ls[ls.length - 1];
    if (l) return [l.start - 0.3, l.end + 0.3];
    const w = untrack(span), a = Math.floor(tm / w) * w;
    return [a, a + w];
  };

  function draw(s: typeof laneState, c: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D): void {
    if (!W || !H) return;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    const tm = untrack(time), ns = untrack(notes), [lo, hi] = untrack(range), stillLane = untrack(quiet);
    const padY = 10, rowH = (H - 2 * padY) / (hi - lo);
    const y = (m: number): number => padY + ((hi - m) / (hi - lo)) * (H - 2 * padY);
    let x: (sec: number) => number, t0: number, t1: number;
    if (stillLane) {
      [t0, t1] = pageOf(tm);
      const k = (W - 24) / (t1 - t0);
      x = rtl ? (sec) => W - 12 - (sec - t0) * k : (sec) => 12 + (sec - t0) * k;
    } else {
      const pps = W / untrack(span), head = (rtl ? 0.78 : 0.22) * W;
      t0 = tm - (0.22 * W) / pps; t1 = tm + (0.78 * W) / pps;
      x = rtl ? (sec) => head - (sec - tm) * pps : (sec) => head + (sec - tm) * pps;
    }
    // grid: a faint line per semitone, a stronger one (with its name) on each C
    c.lineWidth = 1;
    for (let m = Math.ceil(lo); m <= hi; m++) {
      const yy = Math.round(y(m)) + 0.5, isC = ((m % 12) + 12) % 12 === 0;
      c.globalAlpha = isC ? 0.22 : 0.07;
      c.strokeStyle = col.grid;
      c.beginPath(); c.moveTo(0, yy); c.lineTo(W, yy); c.stroke();
      if (isC && untrack(showNames)) { c.globalAlpha = 0.55; c.fillStyle = col.text; c.font = "600 10px system-ui, sans-serif"; c.textAlign = rtl ? "right" : "left"; c.fillText(midiToName(m), rtl ? W - 4 : 4, yy - 3); }
    }
    // the notes: pending soft, the current one bright, hits glow, misses dim
    const per = sc.state.perNote, cur = sc.state.current;
    const bh = clamp(rowH * 0.78, 6, 16);
    for (let i = 0; i < ns.length; i++) {
      const n: Note = ns[i]!;
      if (n.end < t0 || n.start > t1) continue;
      const a = x(n.start), b = x(n.end), left = Math.min(a, b) + 1, w = Math.max(4, Math.abs(b - a) - 2), top = y(n.midi) - bh / 2;
      const r = per[i]?.state ?? "pending";
      c.shadowBlur = 0;
      if (r === "hit") {
        c.globalAlpha = 1; c.fillStyle = col.hit;
        if (!stillLane) { c.shadowColor = col.hit; c.shadowBlur = 10 + (i === flashOn ? s.flash * 22 : 0); }
      } else if (r === "miss") { c.globalAlpha = 0.28; c.fillStyle = col.miss; }
      else if (r === "skip") { c.globalAlpha = 0.18; c.fillStyle = col.bar; }
      else { c.globalAlpha = i === cur ? 0.95 : 0.5; c.fillStyle = i === cur && voice.on ? col.hit : col.bar; if (i === cur && voice.on && !stillLane) { c.shadowColor = col.hit; c.shadowBlur = 12; } }
      c.beginPath();
      if (typeof c.roundRect === "function") c.roundRect(left, top, w, bh, bh / 2); else c.rect(left, top, w, bh);
      c.fill();
      if (i === cur && untrack(showNames) && w > 22) { c.shadowBlur = 0; c.globalAlpha = 0.9; c.fillStyle = col.text; c.font = "700 10px system-ui, sans-serif"; c.textAlign = "center"; c.fillText(midiToName(n.midi), left + w / 2, top - 4); }
    }
    c.shadowBlur = 0;
    // the voice: a line through the trace points (a gap breaks it), drawn again in the hit colour where it was on pitch
    if (untrack(showTrace) && tLen > 1) {
      c.lineCap = "round"; c.lineJoin = "round";
      for (const pass of [0, 1]) {
        c.globalAlpha = pass ? 1 : 0.85; c.strokeStyle = pass ? col.hit : col.voice; c.lineWidth = pass ? 3.5 : 2.5;
        if (pass && !stillLane) { c.shadowColor = col.hit; c.shadowBlur = 8; }
        c.beginPath();
        let open = false, pt = NaN, pm = NaN;
        for (let k = 0; k < tLen; k++) {
          const j = (tHead - tLen + k + TRACE) % TRACE, tt = tT[j]!, mm = tM[j]!;
          const ok = Number.isFinite(mm) && tt >= t0 - 0.2 && tt <= tm + 0.05 && (!pass || tOn[j] === 1);
          if (ok && open && tt - pt < 0.15 && Math.abs(mm - pm) < 2.5) c.lineTo(x(tt), y(mm));
          else if (ok) { c.moveTo(x(tt), y(mm)); }
          open = ok; pt = tt; pm = mm;
        }
        c.stroke();
        c.shadowBlur = 0;
      }
    }
    // the playhead and the voice's dot on it
    const hx = x(tm);
    if (hx >= 0 && hx <= W) {
      c.globalAlpha = 0.35; c.fillStyle = col.head; c.fillRect(Math.round(hx) - 1, 0, 2, H);
      if (Number.isFinite(voice.midi) && untrack(listening)) {
        const yy = clamp(y(voice.midi), padY, H - padY);
        c.globalAlpha = 1; c.fillStyle = voice.on ? col.hit : col.voice;
        if (!stillLane) { c.shadowColor = c.fillStyle; c.shadowBlur = voice.on ? 16 : 6; }
        c.beginPath(); c.arc(hx, yy, voice.on ? 6.5 : 5, 0, Math.PI * 2); c.fill();
        c.shadowBlur = 0;
      }
    }
    c.globalAlpha = 1;
  }
  if (ctx2d) lane = canvas2d(ctx2d as CanvasRenderingContext2D, draw, laneState);

  // a new melody, tolerance or octave rule: a new scorer
  effect(() => {
    const ns = notes(), tol = tolerance(), free = octaveFree();
    untrack(() => {
      sc = scorer({
        notes: ns, tolerance: tol, octaveFree: free, hitRatio: props.hitRatio,
        onJudge: (i, r, st) => {
          sync(st);
          props.onNote?.(i, r);
          props.onScore?.(st);
          if (r.state === "hit") hitFx(i);
        },
      });
      clearTrace(); lastFed = NaN; lineAt = 0; rating.set(null); sync(sc.state);
      requestDraw();
    });
  });

  // ── parts ──────────────────────────────────────────────────────────────────────────────────────────────────────
  const counter = (): unknown => {
    const c = props.counter;
    if (c === false) return null;
    if (typeof c === "function") return c(score);
    return h("div", { class: "m-ks-score" },
      h("span", { class: "m-ks-score-label" }, () => L.score ?? t`Score`),
      h(CountRoll, { class: "m-ks-score-value", value: () => Math.round(score()), format: "full", roll: () => !quiet() }));
  };
  const streakPart = (): unknown => {
    const c = props.streak;
    if (c === false) return null;
    if (typeof c === "function") return c(streak);
    const text = (n: number): string => (L.streak ? L.streak(n) : t`${n} in a row`);
    const el = h("div", {
      class: () => cx("m-ks-streak", streak() >= 2 && "is-on"),
      "data-level": () => String(streak() >= 15 ? 3 : streak() >= 8 ? 2 : streak() >= 3 ? 1 : 0),
    }, svgIcon(flame, "m-ks-flame"), h("span", { class: "m-ks-streak-n", "aria-hidden": "true" }, () => `×${streak()}`),
    h("span", { class: "m-sr-only" }, () => (streak() >= 2 ? text(streak()) : ""))) as HTMLElement;
    let prev = 0;
    effect(() => {
      const n = streak();
      untrack(() => { if (n > prev && n >= 2 && !quiet()) play(el, [{ transform: "scale(1)" }, { transform: `scale(${n % 5 === 0 ? 1.35 : 1.18})`, offset: 0.35 }, { transform: "scale(1)" }], { duration: 420, easing: "out", fill: "none" }); prev = n; });
    });
    return el;
  };
  const ratingPart = (): unknown => {
    const c = props.rating;
    if (c === false) return null;
    return () => {
      const r = rating();
      if (!r) return null;
      if (typeof c === "function") return c(r);
      const el = h("div", { class: "m-ks-rating", "data-tone": r.tone, "aria-hidden": "true" },
        h("span", { class: "m-ks-rating-label" }, r.label), h("span", { class: "m-ks-rating-score" }, String(r.score))) as HTMLElement;
      if (!untrack(quiet)) play(el, [{ opacity: 0, transform: "translate(-50%, 30%) scale(.6)" }, { opacity: 1, transform: "translate(-50%, 0%) scale(1.08)", offset: 0.35 }, { opacity: 1, transform: "translate(-50%, 0%) scale(1)" }], { duration: 520, easing: "out", fill: "backwards" });
      return el;
    };
  };
  const toggle = (): void => { if (listening.peek()) stopListening(); else void listen(); };
  const startPart = (): unknown => {
    const c = props.startButton;
    if (c === false) return null;
    if (typeof c === "function") return c(toggle, listening);
    return h("div", { class: "m-ks-mic" },
      h(Button, {
        class: "m-ks-start", size: "sm", variant: () => (listening() ? "secondary" : "primary"), icon: mic, pressed: listening, loading: busy, onClick: toggle,
      }, () => (listening() ? L.stop ?? t`Stop microphone` : L.start ?? t`Start microphone`)),
      () => (listening() ? h("span", { class: "m-ks-live" }, h("i", { class: "m-ks-live-dot", "aria-hidden": "true" }), L.listening ?? t`Listening`) : null),
      () => { const e = micError(); return e ? h("span", { class: "m-ks-error", role: "alert" }, e === "denied" ? L.denied ?? t`Microphone permission denied` : L.unavailable ?? t`No microphone available`) : null; });
  };
  const again = (): void => {
    sc.reset(); clearTrace(); lastFed = NaN; lineAt = 0; rating.set(null); sync(sc.state);
    if (p) { p.seek(0); void p.play(); }
    props.onRestart?.();
    requestDraw();
  };
  const summaryPart = (): unknown => {
    const c = props.summary;
    if (c === false) return null;
    return () => {
      if (!done()) return null;
      version();
      const st = sc.state;
      if (typeof c === "function") return c(st, again);
      const pct = Math.round(st.score), step = STEPS().find((x) => pct >= x.min);
      const stat = (label: string, value: string): Node => h("div", { class: "m-ks-stat" }, h("span", { class: "m-ks-stat-value" }, value), h("span", { class: "m-ks-stat-label" }, label)) as Node;
      const card = h(Card, {
        class: "m-ks-summary", title: L.summary ?? t`Your score`,
        footer: h(Button, { class: "m-ks-again", variant: "primary", size: "sm", icon: rotateCcw, onClick: again }, L.again ?? t`Sing again`),
      },
      h("div", { class: "m-ks-final", "data-tone": step?.tone ?? null }, h("span", { class: "m-ks-final-n" }, String(pct)), step ? h("span", { class: "m-ks-final-label" }, step.label) : null),
      h("div", { class: "m-ks-stats" },
        stat(L.notesHit ?? t`Notes hit`, `${st.hits}/${st.judged}`),
        stat(L.accuracy ?? t`Accuracy`, `${Math.round(st.accuracy * 100)}%`),
        stat(L.bestStreak ?? t`Best streak`, String(st.bestStreak)))) as HTMLElement;
      if (!untrack(quiet)) play(card, [{ opacity: 0, transform: "translateY(12px) scale(.97)" }, { opacity: 1, transform: "translateY(0) scale(1)" }], { duration: 420, easing: "expo", fill: "backwards" });
      return card;
    };
  };
  const lyricsPart = (): unknown => {
    const ly = val(props.lyrics), src = val(props.lyricsSrc);
    if (ly === false || (!ly && !src)) return null;
    return h(LyricsView, {
      class: "m-ks-lyrics", look: () => val(props.lyricsLook) ?? "strip", motion: props.motion,
      ...(p ? { player: p } : { time }),
      ...(typeof ly === "string" ? { text: ly } : ly ? { track: ly } : { src }),
      onLoad: (tk: CueTrack) => lyricTrack.set(tk),
      ...props.lyricsProps,
    });
  };

  const laneEl = h("div", {
    class: "m-ks-lane", role: "img", "aria-label": () => L.lane ?? t`Pitch lane: the melody's notes and your voice`,
  }, canvas, ratingPart()) as HTMLElement;
  const root = h("div", {
    ...rest(props, OWN),
    class: () => cx("m-ks", quiet() && "m-ks-still", listening() && "is-listening", done() && "is-done", val(props.class)),
    role: "group", "aria-label": () => L.group ?? t`Karaoke score`,
  },
  h("div", { class: "m-ks-top" }, counter(), streakPart(), startPart()),
  laneEl,
  () => { const ly = val(props.lyrics), src = val(props.lyricsSrc); if (!ly && !src) lyricTrack.set(null); return untrack(lyricsPart); },
  summaryPart(),
  props.announce !== false ? h("span", { class: "m-sr-only", role: "status", "aria-live": "polite", "aria-atomic": "true" }, live) : null) as HTMLElement;

  // size and direction (read phase), colours from the theme; redraw when the time, the trace or the look changes
  observeSize(laneEl, (sz) => {
    measure(() => {
      dpr = Math.min(2, globalThis.devicePixelRatio || 1);
      W = sz.width; H = sz.height; rtl = isRtl(root);
      readColors();
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      requestDraw();
    });
  });
  whenVisible(laneEl, (v) => { visible = v; if (v) { measure(readColors); requestDraw(); } });
  effect(() => { time(); quiet(); showTrace(); showNames(); span(); range(); version(); untrack(requestDraw); });
  props.onReady?.({ reset: again, finish, listen, stop: stopListening, state: () => sc.state });
  return root;
}
