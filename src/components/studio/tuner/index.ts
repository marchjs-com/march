// Tuner (march/media): a chromatic and instrument tuner. It listens to the microphone or any march/audio source (its
// waveform readings: no analyser of its own), finds the pitch with march/av/pitch (YIN) and shows the note, its
// octave and how many cents it is off on a Gauge needle (green zone ±5 cents) and a strobe band that drifts sharp or
// flat and stands still in tune. Instrument presets (guitar, bass, ukulele, violin, bağlama) pick the nearest string;
// reference A4 430–450 Hz; English (C D E) or solfège (Do Re Mi) note names.
//
// Semantic pseudocode (docs/internal/semantic-map.md › 1):
//   STATE note, cents (smoothed), in tune, reference A4, instrument, spoken text
//   READ prop source, a4, instrument, instruments, names, tolerance, display, detect, labels, parts, motion
//   DERIVE strings of the instrument, status (idle / listening / denied / unsupported)
//   COMPOSE Gauge, Segmented, NumberInput, Button
//   ROLE group, status (live region, throttled) · ARIA label
//   ON press (start / stop: the microphone asks here)
//   TIMER delay (announce at most every 1.5 s) · OBSERVE visible (source.use)
//   EMIT note, in tune
//   ANIMATE strobe drift (onFrame, write phase), in-tune pop (play)
//   RESPECT reduced-motion / motion off (still: the strobe stands, no pop)
//   TRANSLATE text · FORMAT number · CLEANUP source, frame
import "./tuner.css";
import { signal, computed, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages, locale } from "../../../core/i18n.ts";
import { val, cx, clamp, later, type MaybeFn, type ClassProp } from "../../../core/util.ts";
import { glyph } from "../../../ui/util.ts";
import { onFrame } from "../../../motion/engine/clock.ts";
import { play as playFx } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { audioSource, toAudioSource, type AudioSourceLike } from "../../../audio/index.ts";
import { detectPitch, hzToMidi, midiToHz, midiToName, type PitchOptions } from "../../../av/pitch.ts";

/** Note names: "en" (C D E), "solfege" (Do Re Mi) or your own twelve. @tr Nota adları: "en" (C D E), "solfege" (Do Re Mi) ya da kendi on ikiniz. */
export type NoteNames = "en" | "solfege" | readonly string[];
/** A note the tuner hears: MIDI number, name, octave, cents off its exact pitch, that pitch and the heard one (Hz). @tr Akort aletinin duyduğu nota: MIDI numarası, ad, oktav, tam perdesinden sent farkı, o perde ve duyulan (Hz). */
export interface NoteInfo { midi: number; name: string; octave: number; cents: number; target: number; freq: number }
const nameOf = (midi: number, names: NoteNames): string => midiToName(midi, { names: names === "en" ? "letters" : names, octave: false });
/** The note `midi` heard at `freq` Hz (reference `a4`). @tr `freq` Hz'de duyulan `midi` notası (referans `a4`). */
export function noteAt(midi: number, freq: number, a4 = 440, names: NoteNames = "en"): NoteInfo {
  const target = midiToHz(midi, a4);
  return { midi, name: nameOf(midi, names), octave: Math.floor(midi / 12) - 1, cents: 1200 * Math.log2(freq / target), target, freq };
}
import { Gauge } from "../../data/gauge/index.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { NumberInput } from "../../forms/number-input/index.ts";
import { Button } from "../../actions/button/index.ts";
import { mic } from "../../../icons/glyphs/mic.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** An instrument: its name and its open strings as MIDI notes (low to high). @tr Bir enstrüman: adı ve boş telleri MIDI notası olarak (pesten tize). */
export interface TunerInstrument { name: string; strings: readonly number[] }
/** Built-in presets. Bağlama: bozuk düzen La–Re–Sol (as notated). @tr Hazır ayarlar. Bağlama: bozuk düzen La–Re–Sol (yazıldığı gibi). */
export const TUNER_INSTRUMENTS: Readonly<Record<string, TunerInstrument>> = {
  chromatic: { name: "Chromatic", strings: [] },
  guitar: { name: "Guitar", strings: [40, 45, 50, 55, 59, 64] },
  bass: { name: "Bass", strings: [28, 33, 38, 43] },
  ukulele: { name: "Ukulele", strings: [67, 60, 64, 69] },
  violin: { name: "Violin", strings: [55, 62, 69, 76] },
  baglama: { name: "Bağlama", strings: [57, 62, 67] },
};

/** The nearest string of `strings` to `freq` (MIDI), or null. @tr `freq`e en yakın tel (MIDI) ya da null. */
export function nearestString(freq: number, strings: readonly number[], a4 = 440): number | null {
  let best: number | null = null, d = Infinity;
  for (const s of strings) { const c = Math.abs(hzToMidi(freq, a4) - s); if (c < d) { d = c; best = s; } }
  return best;
}

/** Parts that can be turned off. @tr Kapatılabilen parçalar. */
export interface TunerParts { gauge?: boolean; strobe?: boolean; note?: boolean; frequency?: boolean; cents?: boolean; strings?: boolean; instruments?: boolean; reference?: boolean; start?: boolean; status?: boolean }
export interface TunerLabels {
  tuner?: string; start?: string; stop?: string; idle?: string; listening?: string; denied?: string; unsupported?: string;
  inTune?: string; reference?: string; instrument?: string; cents?: string;
  /** Spoken off-pitch: "12 cents flat" / "8 cents sharp". @tr Okunan sapma: "12 sent pes" / "8 sent tiz". */
  off?: (cents: number) => string;
}

export interface TunerProps {
  /** What to listen to: "mic" (default), an element, a stream, a node or a march/audio source. @tr Neyi dinleyeceği: "mic" (varsayılan), bir öğe, bir akış, bir düğüm ya da bir march/audio kaynağı. */
  source?: AudioSourceLike | undefined;
  /** Reference A4 in Hz, 430–450 (default 440). @tr Referans La4 (Hz), 430–450 (varsayılan 440). */
  a4?: MaybeFn<number | undefined>;
  /** Instrument: a preset key ("guitar", "baglama"…) or your own; default chromatic. @tr Enstrüman: hazır anahtar ("guitar", "baglama"…) ya da kendi enstrümanınız; varsayılan kromatik. */
  instrument?: MaybeFn<string | TunerInstrument | undefined>;
  /** Presets in the picker (default: the built-in ones). @tr Seçicideki hazır ayarlar (varsayılan: yerleşikler). */
  instruments?: Readonly<Record<string, TunerInstrument>> | undefined;
  /** Note names: "en" (C D E), "solfege" (Do Re Mi) or your own twelve; default: solfège in Turkish, else "en". @tr Nota adları: "en" (C D E), "solfege" (Do Re Mi) ya da kendi on ikiniz; varsayılan: Türkçede solfej, diğerlerinde "en". */
  names?: MaybeFn<NoteNames | undefined>;
  /** In tune within ± this many cents (default 5). @tr ± bu kadar sent içinde akortlu (varsayılan 5). */
  tolerance?: number | undefined;
  /** The look: "both" (default), "needle" or "strobe". @tr Görünüm: "both" (varsayılan), "needle" ya da "strobe". */
  display?: "both" | "needle" | "strobe" | undefined;
  /** Start listening at once (a microphone still asks for permission). @tr Hemen dinlemeye başla (mikrofon yine izin ister). */
  autoStart?: boolean | undefined;
  /** Pitch detection options of march/av/pitch (threshold, minHz, maxHz, minLevel). @tr march/av/pitch perde algılama seçenekleri (threshold, minHz, maxHz, minLevel). */
  detect?: PitchOptions | undefined;
  /** A new note (or null when the sound stops). @tr Yeni bir nota (ses kesilince null). */
  onNote?: ((note: NoteInfo | null) => void) | undefined;
  /** The note became in tune. @tr Nota akort oldu. */
  onInTune?: ((note: NoteInfo) => void) | undefined;
  /** Parts on or off. @tr Parçalar açık ya da kapalı. */
  parts?: TunerParts | undefined;
  /** Own texts. @tr Kendi metinleriniz. */
  labels?: TunerLabels | undefined;
  /** Motion: false / "none" (or reduced motion): the strobe stands, no in-tune pop; the needle jumps. @tr Hareket: false / "none" (ya da azaltılmış hareket): strobe durur, akort sıçraması yok; ibre atlar. */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** The in-tune effect on the note: your own `(el) => …`, or false. @tr Notadaki akort efekti: kendi `(el) => …` işleviniz ya da false. */
  celebrate?: false | ((el: HTMLElement) => unknown) | undefined;
  /** Extra class on the root. @tr Köke eklenen sınıf. */
  class?: ClassProp;
}

const CHEER: Keyframe[] = [{ transform: "scale(1)", filter: "brightness(1)" }, { transform: "scale(1.12)", filter: "brightness(1.35)", offset: 0.35 }, { transform: "scale(1)", filter: "brightness(1)" }];
const SILENCE = 18, STEADY = 8;

/** `<Tuner instrument="guitar" />`, `<Tuner source={audioSource(stream)} names="solfege" a4={442} />` */
export function Tuner(props: TunerProps): Element {
  const part = (k: keyof TunerParts): boolean => props.parts?.[k] ?? true;
  const L = (k: Exclude<keyof TunerLabels, "off">, def: () => string): string => props.labels?.[k] ?? def();
  const tol = (): number => props.tolerance ?? 5;
  const presets = (): Readonly<Record<string, TunerInstrument>> => props.instruments ?? TUNER_INSTRUMENTS;

  // STATE reference and instrument: from the props, pickable
  const a4 = signal(440), pick = signal<string | TunerInstrument>("chromatic");
  effect(() => { const v = val(props.a4); if (v) a4.set(clamp(v, 430, 450)); });
  effect(() => { const v = val(props.instrument); if (v) pick.set(v); });
  const inst = computed((): TunerInstrument => { const p = pick(); return typeof p === "string" ? presets()[p] ?? TUNER_INSTRUMENTS["chromatic"]! : p; });
  const names = (): NoteNames => val(props.names) ?? (locale().startsWith("tr") ? "solfege" : "en");

  // the source: its waveform, read when it updates (the engine's read phase, only while on screen)
  // the microphone opens on Start (or autoStart) only, never on some other click on the page; other sources start
  // with the page's first gesture as march/audio does
  const input = props.source ?? "mic", opts = { fftSize: 4096, smoothing: 0 };
  const src = input === "mic" ? audioSource("mic", opts) : toAudioSource(input, opts);
  if (input === "mic") onCleanup(() => src.stop());
  const note = signal<NoteInfo | null>(null), cents = signal(0), inTune = signal(false);
  let buf = new Float32Array(4096), quiet = 0, steady = 0, odd = false;
  function analyze(): void {
    // every second reading is plenty for a tuner (and halves the work)
    odd = !odd;
    if (odd) return;
    const s = src;
    if (buf.length !== Math.max(1024, s.bins * 2)) buf = new Float32Array(Math.max(1024, s.bins * 2));
    s.waveform(buf);
    const strings = untrack(inst).strings;
    const lowest = strings.length ? midiToHz(Math.min(...strings), untrack(a4)) * 0.6 : 40;
    const r = detectPitch(buf, s.sampleRate(), { minHz: Math.max(25, lowest), maxHz: 2100, ...props.detect });
    if (!r || r.clarity < 0.8) {
      if (++quiet === SILENCE && untrack(note)) { note.set(null); inTune.set(false); steady = 0; props.onNote?.(null); }
      return;
    }
    quiet = 0;
    const ref = untrack(a4), nm = untrack(names);
    const target = strings.length ? nearestString(r.hz, strings, ref) : null;
    const info = noteAt(target ?? Math.round(hzToMidi(r.hz, ref)), r.hz, ref, nm);
    const prev = untrack(note);
    const same = prev && prev.midi === info.midi;
    const c = same ? untrack(cents) + (info.cents - untrack(cents)) * 0.35 : info.cents;
    cents.set(c); note.set(info);
    if (!same) props.onNote?.(info);
    if (Math.abs(c) <= tol()) {
      if (++steady === STEADY && !untrack(inTune)) { inTune.set(true); props.onInTune?.(info); cheer(); }
    } else { steady = 0; if (Math.abs(c) > tol() * 2) inTune.set(false); }
  }

  // the status line
  const status = computed(() => {
    const e = src.error();
    if (e === "denied") return L("denied", () => t`Microphone access was denied`);
    if (e === "unsupported") return L("unsupported", () => t`Audio input is not available here`);
    if (e) return e;
    if (!src.active()) return L("idle", () => t`Press Start to tune`);
    if (!note()) return L("listening", () => t`Listening…`);
    return inTune() ? L("inTune", () => t`In tune`) : offText(cents());
  });
  function offText(c: number): string {
    const n = Math.round(Math.abs(c));
    return props.labels?.off?.(c) ?? (c < 0 ? t`${n} cents flat` : t`${n} cents sharp`);
  }
  // the live region: the note and whether it is in tune, at most every 1.5 s (a live pitch would flood a reader)
  const spoken = signal("");
  let wait = false, lastSaid = "";
  effect(() => {
    const n = note(), ok = inTune();
    const text = n ? `${n.name}${n.octave}, ${ok ? L("inTune", () => t`In tune`) : untrack(() => offText(cents()))}` : "";
    const key = n ? `${n.name}${n.octave}${ok}` : "";
    if (key === lastSaid || wait) return;
    lastSaid = key; spoken.set(text); wait = true;
    later(() => { wait = false; }, 1500);
  });

  let noteEl: HTMLElement | null = null;
  function cheer(): void {
    if (props.celebrate === false || still(props.motion) || !noteEl) return;
    if (props.celebrate) props.celebrate(noteEl); else playFx(noteEl, CHEER, { duration: 420, easing: "out" });
  }

  // the strobe: the band drifts by the cents off (right when sharp, left when flat), still when in tune
  let band: HTMLElement | null = null, offset = 0;
  const showStrobe = (): boolean => part("strobe") && props.display !== "needle";
  effect(() => {
    if (!src.active() || !showStrobe() || still(props.motion)) return;
    const stop = onFrame((_t, dt) => {
      if (!band) return;
      const c = untrack(note) ? untrack(cents) : 0;
      offset = (offset + (Math.abs(c) < 1 ? 0 : c) * dt * 0.0025) % 50;
      band.style.transform = `translateX(${(offset < 0 ? offset + 50 : offset) - 50}%)`;
    }, { phase: "write" });
    onCleanup(stop);
  });

  const toggle = (): void => { if (untrack(src.active)) src.stop(); else void src.start(); };
  const fmtHz = (f: number): string => `${f.toFixed(1)} Hz`;

  const root = h("div", {
    class: () => cx("m-tuner", src.active() && "is-listening", note() && "is-note", inTune() && "is-in-tune", src.error() && "is-error", val(props.class)),
    role: "group", get "aria-label"() { return L("tuner", () => t`Tuner`); },
  },
  h("div", { class: "m-tuner-face" },
    part("gauge") && props.display !== "strobe" ? h(Gauge, {
      variant: "half", min: -50, max: 50, size: 260, readout: false, caption: false, needle: "spring", class: "m-tuner-gauge",
      get value() { return note() ? clamp(cents(), -50, 50) : 0; },
      zones: () => [{ from: -tol(), to: tol(), color: "success" as const }],
      ticks: { values: [-50, -40, -30, -20, -10, 0, 10, 20, 30, 40, 50], labels: (v: number) => (v % 25 === 0 ? (v > 0 ? `+${v}` : String(v)) : "") },
      get label() { return L("cents", () => t`Cents off`); }, unit: "¢", get motion() { return val(props.motion); },
    }) : null,
    part("note") ? h("div", { class: "m-tuner-note", ref: (el: HTMLElement) => { noteEl = el; }, "aria-hidden": "true" },
      h("span", { class: "m-tuner-name" }, () => note()?.name ?? "–"),
      h("span", { class: "m-tuner-octave" }, () => (note() ? String(note()!.octave) : ""))) : null,
    h("div", { class: "m-tuner-read", "aria-hidden": "true" },
      part("cents") ? h("span", { class: "m-tuner-cents" }, () => { if (!note()) return ""; const c = Math.round(cents()); return `${c > 0 ? "+" : ""}${c}¢`; }) : null,
      part("frequency") ? h("span", { class: "m-tuner-freq" }, () => (note() ? fmtHz(note()!.freq) : "")) : null)),
  showStrobe() ? h("div", { class: "m-tuner-strobe", "aria-hidden": "true" }, h("div", { class: "m-tuner-strobe-band", ref: (el: HTMLElement) => { band = el; } })) : null,
  part("strings") ? () => {
    const list = inst().strings;
    if (!list.length) return null;
    return h("div", { class: "m-tuner-strings", "aria-hidden": "true" }, list.map((m) => h("span", {
      class: () => cx("m-tuner-string", note()?.midi === m && "is-target", note()?.midi === m && inTune() && "is-ok"),
    }, () => `${nameOf(m, names())}${Math.floor(m / 12) - 1}`)));
  } : null,
  part("status") ? h("div", { class: "m-tuner-status", "aria-hidden": "true" }, status) : null,
  h("span", { class: "m-tuner-live", role: "status", "aria-live": "polite" }, () => (src.error() ? status() : spoken())),
  h("div", { class: "m-tuner-controls" },
    part("instruments") ? h(Segmented, {
      size: "sm" as const, class: "m-tuner-inst", get "aria-label"() { return L("instrument", () => t`Instrument`); },
      options: () => Object.entries(presets()).map(([k, v]) => ({ value: k, label: t(v.name) })),
      get value() { const p = pick(); return typeof p === "string" ? p : null; }, onChange: (v: unknown) => { pick.set(String(v)); note.set(null); },
    }) : null,
    part("reference") ? h(NumberInput, {
      class: "m-tuner-ref", min: 430, max: 450, step: 1, decimals: 0, prefix: "A4", suffix: "Hz",
      get value() { return a4(); }, onChange: (v: number | null) => { if (v) a4.set(clamp(v, 430, 450)); },
      get "aria-label"() { return L("reference", () => t`Reference A4`); },
    }) : null,
    part("start") ? h(Button, { variant: () => (src.active() ? "secondary" : "primary"), icon: glyph(mic), class: "m-tuner-start", pressed: src.active, onClick: toggle },
      () => (src.active() ? L("stop", () => t`Stop`) : L("start", () => t`Start`))) : null)) as HTMLElement;

  src.use(root);
  onCleanup(src.onUpdate(analyze));
  if (props.autoStart) void src.start();
  return root;
}
