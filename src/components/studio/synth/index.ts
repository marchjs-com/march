// Synth (march/media): the instrument panel over the march/studio synth engine. A preset picker, up to three
// oscillators (wave, level, octave, detune, unison, spread), the filter (type, cutoff, resonance, envelope amount, key
// tracking), the amp and filter envelopes drawn as curves with draggable handles, the LFO (wave, target, rate or tempo
// sync, depth), the master (gain, glide, poly / mono, voices) and a PianoKeys to play it. The patch is plain JSON
// (`bind:patch`); the engine is made on the first note (no AudioContext before a gesture, none at all without Web
// Audio) or injected with `engine`. MIDI keyboards play it with `midi` (off by default; the browser asks first).
//
// Semantic pseudocode (docs/internal/semantic-map.md):
//   READ prop patch, engine, presets, midi, parts, keys, scope, labels, motion, color
//   WRITE patch                                EMIT patchChange
//   STATE engine (made on the first note), MIDI notes, MIDI input
//   DERIVE patch (normalized), preset name, oscillator count
//   LOCK IF readonly|disabled
//   RENDER div (group), section per part, svg envelope curves
//   COMPOSE ChoicePicker (presets, LFO sync), Segmented (waves, filter type, LFO target, mode), Knob (every number),
//           Button (add oscillator), IconButton (remove oscillator), PianoKeys (the keyboard)
//   WIRE onChange (each control), onNoteOn / onNoteOff (PianoKeys)
//   DRAG                                       (envelope handles: track)
//   ON key Arrows|Home|End                     (envelope handles: sliders)
//   ROLE group, slider                         ARIA label, valuenow, valuetext
//   LISTEN midimessage                         (only with `midi`: midiInput)
//   CLEANUP engine (own one disposed), MIDI stopped
//   TRANSLATE text                             RESPECT reduced-motion / motion off (passed to Knob and PianoKeys)
import "./synth.css";
import { signal, computed, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp } from "../../../core/util.ts";
import { locked } from "../../../ui/behave.ts";
import { hasPart } from "../../../ui/parts.ts";
import { model, live } from "../../../forms/util.ts";
import { colorAttr, type ColorToken } from "../../../theme/colors.ts";
import { audioContext } from "../../../audio/index.ts";
import {
  synth, normalizePatch, midiInput, PRESETS, DEFAULT_PATCH,
  type Synth as SynthEngine, type SynthPatch, type PatchInput, type Envelope, type OscPatch, type MidiInput,
} from "../../../studio/synth.ts";
import { Knob } from "../../forms/knob/index.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { ChoicePicker } from "../../forms/choice-picker/index.ts";
import { Button } from "../../actions/button/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { PianoKeys, type PianoKeysProps } from "../piano-keys/index.ts";
import { plus } from "../../../icons/glyphs/plus.ts";
import { x as xIcon } from "../../../icons/glyphs/x.ts";
import { AdsrCurve, type AdsrLabels } from "./adsr.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** A part of the panel that can be left out. @tr Panelin çıkarılabilen bir parçası. */
export type SynthPart = "presets" | "oscillators" | "filter" | "envelopes" | "lfo" | "master" | "keys";

/** Own texts of Synth (each falls back to the built-in, translated one). @tr Synth'in kendi metinleri. */
export interface SynthLabels extends AdsrLabels {
  synth?: string; presets?: string; oscillators?: string; oscillator?: ((n: number) => string) | undefined; addOscillator?: string; removeOscillator?: string;
  wave?: string; level?: string; octave?: string; detune?: string; unison?: string; spread?: string;
  filter?: string; filterType?: string; cutoff?: string; resonance?: string; envAmount?: string; keyTrack?: string;
  ampEnv?: string; filterEnv?: string; lfo?: string; target?: string; rate?: string; depth?: string; sync?: string; free?: string;
  master?: string; gain?: string; glide?: string; mode?: string; poly?: string; mono?: string; voices?: string;
  midi?: ((devices: number) => string) | undefined; midiOff?: ((reason: string) => string) | undefined;
}

export interface SynthProps {
  /** The sound as JSON (`bind:patch`); partial patches are filled in. @tr JSON olarak ses (`bind:patch`); kısmi yamalar tamamlanır. */
  patch?: PatchInput | SynthPatch | null | undefined;
  /** Writes the patch back (set by `bind:patch`). @tr Yamayı geri yazar (`bind:patch` bunu verir). */
  setPatch?: ((p: SynthPatch) => void) | undefined;
  /** Called with the full patch after every change. @tr Her değişiklikten sonra tam yamayla çağrılır. */
  onPatchChange?: ((p: SynthPatch) => void) | undefined;
  /** Your own engine (`synth(ctx)` from march/studio/synth); default: one made on the first note. @tr Kendi motorunuz; varsayılan: ilk notada yapılan. */
  engine?: SynthEngine | null | undefined;
  /** Preset sounds by name (default the built-in six), or false for no picker. @tr Ada göre hazır sesler (varsayılan yerleşik altı) ya da seçici yok için false. */
  presets?: Record<string, PatchInput> | false | undefined;
  /** Play from MIDI keyboards (asks the browser; default false). CC 1 sets the LFO depth, CC 74 the cutoff. @tr MIDI klavyelerden çal (tarayıcı sorar; varsayılan false). CC 1 LFO derinliği, CC 74 kesim. */
  midi?: MaybeFn<boolean | undefined>;
  /** The panel parts: true (default) all, false none, or a list of SynthPart. @tr Panel parçaları: true (varsayılan) hepsi, false hiçbiri ya da SynthPart listesi. */
  parts?: boolean | readonly SynthPart[] | undefined;
  /** Props for the keyboard (range, size, computer keys…), or false for none. @tr Klavyenin özellikleri (aralık, boyut, bilgisayar tuşları…) ya da yok için false. */
  keys?: Omit<PianoKeysProps, "onNoteOn" | "onNoteOff"> | false | undefined;
  /** A slot beside the presets for a visual of the sound: a node, or a function given the engine's output (null before the first note). @tr Sesin görseli için yuva: düğüm ya da motorun çıkışını alan işlev. */
  scope?: Node | ((output: AudioNode | null) => unknown) | false | undefined;
  /** A note was played (from the keys or MIDI). @tr Bir nota çalındı (tuşlardan ya da MIDI'den). */
  onNoteOn?: ((note: number, velocity: number) => void) | undefined;
  /** A note ended. @tr Bir nota bitti. */
  onNoteOff?: ((note: number) => void) | undefined;
  /** Own texts. @tr Kendi metinleriniz. */
  labels?: SynthLabels | undefined;
  /** Motion of the knobs and keys: false / "none" stills them. @tr Düğme ve tuşların hareketi: false / "none" durdurur. */
  motion?: MaybeFn<boolean | "none" | string | undefined>;
  /** Theme colour of the panel. @tr Panelin tema rengi. */
  color?: ColorToken | undefined;
  /** No editing and no playing. @tr Düzenleme ve çalma yok. */
  disabled?: boolean | undefined;
  /** Shown, playable, not editable. @tr Görünür, çalınabilir, düzenlenemez. */
  readonly?: boolean | undefined;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

const WAVES = ["sine", "triangle", "sawtooth", "square", "noise"] as const;
const LOG = (lo: number, hi: number) => ({ to: (v: number): number => Math.round((1000 * Math.log(v / lo)) / Math.log(hi / lo)), from: (k: number): number => lo * (hi / lo) ** (k / 1000) });
const CUT = LOG(20, 20000), RATE = LOG(0.01, 40);
const hz = (v: number): string => (v >= 1000 ? `${(v / 1000).toFixed(v >= 10000 ? 0 : 1)} kHz` : `${v >= 10 ? Math.round(v) : v.toFixed(2)} Hz`);
const pct = (v: number): string => `${Math.round(v)}%`;

/** `<Synth bind:patch={$patch} />`, `<Synth engine={mySynth} parts={["presets", "keys"]} midi />` */
export function Synth(props: SynthProps): Element {
  const presets = (): Record<string, PatchInput> => (props.presets === false ? {} : props.presets ?? PRESETS);
  const firstName = Object.keys(untrack(presets))[0];
  const initial: SynthPatch = props.engine ? props.engine.patch() : firstName ? normalizePatch({ ...untrack(presets)[firstName], name: firstName }) : DEFAULT_PATCH;
  const [get, setRaw] = model<PatchInput | SynthPatch>(props, initial, "patch");
  const P = computed(() => normalizePatch(get() ?? {}));
  const ro = (): boolean => locked(props);
  const L = (): SynthLabels => props.labels ?? {};
  const part = (k: SynthPart): boolean => hasPart(props.parts, k);
  const update = (p: PatchInput): void => {
    if (ro()) return;
    const next = normalizePatch(p, untrack(P));
    setRaw(next);
    props.onPatchChange?.(next);
  };
  const oscSet = (i: number, o: Partial<OscPatch>): void => update({ oscillators: untrack(P).oscillators.map((x, j) => (j === i ? { ...x, ...o } : x)) });

  // ------------------------------------------------------------------ engine (made on the first note)
  let eng: SynthEngine | null = props.engine ?? null, own = false;
  const outNode = signal<AudioNode | null>(eng?.output ?? null);
  const engine = (): SynthEngine | null => {
    if (eng) return eng;
    const ctx = audioContext();
    if (!ctx) return null;
    eng = synth(ctx, untrack(P)); own = true;
    outNode.set(eng.output);
    return eng;
  };
  effect(() => { const p = P(); untrack(() => eng?.set(p)); });
  onCleanup(() => { if (own) eng?.dispose(); else eng?.allOff(); });
  const noteOn = (n: number, v: number): void => {
    if (props.disabled) return;
    const e = engine();
    const ctx = audioContext() as (AudioContext & { state?: string }) | null;
    if (own && ctx?.state === "suspended") void ctx.resume?.();
    e?.noteOn(n, v);
    props.onNoteOn?.(n, v);
  };
  const noteOff = (n: number): void => { eng?.noteOff(n); props.onNoteOff?.(n); };

  // ------------------------------------------------------------------ MIDI (only when asked)
  const midiNotes = signal<number[]>([]);
  const midi = signal<MidiInput | null>(null);
  effect(() => {
    if (!val(props.midi)) { midi.set(null); return; }
    const m = untrack(() => midiInput({
      onNoteOn: (n, v) => { midiNotes.set([...midiNotes.peek().filter((x) => x !== n), n]); noteOn(n, v); },
      onNoteOff: (n) => { midiNotes.set(midiNotes.peek().filter((x) => x !== n)); noteOff(n); },
      onCC: (cc, v) => { if (cc === 1) update({ lfo: { depth: v } }); else if (cc === 74) update({ filter: { cutoff: CUT.from(v * 1000) } }); },
    }));
    midi.set(m);
    onCleanup(() => m.stop());
  });

  // ------------------------------------------------------------------ parts
  const knob = (label: () => string, min: number, max: number, get: () => number, set: (v: number) => void, more: Record<string, unknown> = {}): unknown =>
    h(Knob, {
      size: "sm", min, max, label: live(label), value: live(get), onChange: set, disabled: live(() => !!props.disabled), readonly: live(() => !!props.readonly),
      motion: live(() => val(props.motion) as boolean | "none" | undefined), ...more,
    });
  const seg = (label: () => string, options: () => { value: string; label: string }[], get: () => string, set: (v: string) => void): unknown =>
    h(Segmented, { size: "sm" as const, options: live(options), value: live(get), onChange: (v: unknown) => { if (v != null) set(String(v)); }, "aria-label": live(label), disabled: live(() => ro()) });
  const section = (cls: string, title: () => string, ...body: unknown[]): unknown =>
    h("section", { class: cx("m-synth-section", cls), role: "group", "aria-label": title }, h("h3", { class: "m-synth-title" }, title), ...body);
  const waveName = (w: string): string => ({ sine: t`Sine`, triangle: t`Tri`, sawtooth: t`Saw`, square: t`Square`, noise: t`Noise` })[w] ?? w;
  const oscName = (i: number): string => L().oscillator?.(i + 1) ?? t`Oscillator ${i + 1}`;

  const oscCount = computed(() => P().oscillators.length);
  const oscillators = (): unknown => section("m-synth-osc", () => L().oscillators ?? t`Oscillators`,
    h("div", { class: "m-synth-oscs" }, () => {
      const n = oscCount();
      return untrack(() => Array.from({ length: n }, (_, i) => {
        const o = (): OscPatch => P().oscillators[i] ?? P().oscillators[0]!;
        return h("div", { class: "m-synth-osc-row", role: "group", "aria-label": () => oscName(i) },
          h("div", { class: "m-synth-osc-head" },
            h("span", { class: "m-synth-osc-name" }, () => oscName(i)),
            seg(() => `${oscName(i)}: ${L().wave ?? t`Wave`}`, () => WAVES.map((w) => ({ value: w, label: waveName(w) })), () => o().wave, (w) => oscSet(i, { wave: w as OscPatch["wave"] })),
            n > 1 ? h(IconButton, { icon: xIcon, size: "sm", label: live(() => `${L().removeOscillator ?? t`Remove`} ${oscName(i)}`), disabled: live(() => ro()), onClick: () => update({ oscillators: untrack(P).oscillators.filter((_, j) => j !== i) }) }) : null),
          h("div", { class: "m-synth-knobs" },
            knob(() => L().level ?? t`Level`, 0, 100, () => Math.round(o().level * 100), (v) => oscSet(i, { level: v / 100 }), { format: pct }),
            knob(() => L().octave ?? t`Octave`, -3, 3, () => o().octave, (v) => oscSet(i, { octave: v }), { bipolar: true }),
            knob(() => L().detune ?? t`Detune`, -100, 100, () => Math.round(o().detune), (v) => oscSet(i, { detune: v }), { bipolar: true, format: (v: number) => `${v} ct` }),
            knob(() => L().unison ?? t`Unison`, 1, 7, () => o().unison, (v) => oscSet(i, { unison: v })),
            knob(() => L().spread ?? t`Spread`, 0, 100, () => Math.round(o().spread), (v) => oscSet(i, { spread: v }), { format: (v: number) => `${v} ct` })));
      }));
    }),
    () => (oscCount() < 3 ? h(Button, { size: "sm", variant: "ghost", icon: plus, class: "m-synth-add", disabled: live(() => ro()), onClick: () => update({ oscillators: [...untrack(P).oscillators, { wave: "sine", level: 0.4 }] }) }, () => L().addOscillator ?? t`Add oscillator`) : null));

  const filter = (): unknown => section("m-synth-filter", () => L().filter ?? t`Filter`,
    seg(() => L().filterType ?? t`Filter type`, () => [{ value: "lowpass", label: t`Low` }, { value: "highpass", label: t`High` }, { value: "bandpass", label: t`Band` }, { value: "notch", label: t`Notch` }], () => P().filter.type, (v) => update({ filter: { type: v as SynthPatch["filter"]["type"] } })),
    h("div", { class: "m-synth-knobs" },
      knob(() => L().cutoff ?? t`Cutoff`, 0, 1000, () => CUT.to(P().filter.cutoff), (v) => update({ filter: { cutoff: CUT.from(v) } }), { format: (v: number) => hz(CUT.from(v)), valueText: (v: number) => hz(CUT.from(v)), size: "md" }),
      knob(() => L().resonance ?? t`Resonance`, 1, 300, () => Math.round(P().filter.resonance * 10), (v) => update({ filter: { resonance: v / 10 } }), { format: (v: number) => (v / 10).toFixed(1) }),
      knob(() => L().envAmount ?? t`Env amount`, -80, 80, () => Math.round(P().filter.envAmount * 10), (v) => update({ filter: { envAmount: v / 10 } }), { bipolar: true, format: (v: number) => `${(v / 10).toFixed(1)} oct` }),
      knob(() => L().keyTrack ?? t`Key track`, 0, 100, () => Math.round(P().filter.keyTrack * 100), (v) => update({ filter: { keyTrack: v / 100 } }), { format: pct })));

  const curve = (name: () => string, key: "ampEnv" | "filterEnv"): unknown => h("div", { class: "m-synth-env" },
    h("span", { class: "m-synth-env-name" }, name),
    h(AdsrCurve, { value: () => P()[key], onChange: (e: Envelope) => update({ [key]: e }), name, labels: L, frozen: ro }));
  const envelopes = (): unknown => section("m-synth-envs", () => `${L().ampEnv ?? t`Amp envelope`} · ${L().filterEnv ?? t`Filter envelope`}`,
    curve(() => L().ampEnv ?? t`Amp envelope`, "ampEnv"), curve(() => L().filterEnv ?? t`Filter envelope`, "filterEnv"));

  const lfo = (): unknown => section("m-synth-lfo", () => L().lfo ?? t`LFO`,
    seg(() => `${L().lfo ?? t`LFO`}: ${L().wave ?? t`Wave`}`, () => WAVES.filter((w) => w !== "noise").map((w) => ({ value: w, label: waveName(w) })), () => P().lfo.wave, (v) => update({ lfo: { wave: v as SynthPatch["lfo"]["wave"] } })),
    seg(() => L().target ?? t`Target`, () => [{ value: "pitch", label: t`Pitch` }, { value: "filter", label: L().filter ?? t`Filter` }, { value: "amp", label: t`Amp` }, { value: "pan", label: t`Pan` }], () => P().lfo.target, (v) => update({ lfo: { target: v as SynthPatch["lfo"]["target"] } })),
    h(ChoicePicker, {
      "aria-label": live(() => L().sync ?? t`Tempo sync`), options: live(() => [{ value: "free", label: L().free ?? t`Free` }, ...["1/1", "1/2", "1/4", "1/8", "1/16"].map((s) => ({ value: s, label: s }))]),
      value: live(() => P().lfo.sync ?? "free"), disabled: live(() => ro()), onChange: (v: unknown) => update({ lfo: { sync: v == null || v === "free" ? null : (v as SynthPatch["lfo"]["sync"]) } }),
    }),
    h("div", { class: "m-synth-knobs" },
      knob(() => L().rate ?? t`Rate`, 0, 1000, () => RATE.to(P().lfo.rate), (v) => update({ lfo: { rate: RATE.from(v) } }), { format: (v: number) => hz(RATE.from(v)), disabled: live(() => !!props.disabled || P().lfo.sync != null) }),
      knob(() => L().depth ?? t`Depth`, 0, 100, () => Math.round(P().lfo.depth * 100), (v) => update({ lfo: { depth: v / 100 } }), { format: pct })));

  const master = (): unknown => section("m-synth-master", () => L().master ?? t`Master`,
    seg(() => L().mode ?? t`Mode`, () => [{ value: "poly", label: L().poly ?? t`Poly` }, { value: "mono", label: L().mono ?? t`Mono` }], () => P().mode, (v) => update({ mode: v as SynthPatch["mode"] })),
    h("div", { class: "m-synth-knobs" },
      knob(() => L().gain ?? t`Gain`, 0, 100, () => Math.round(P().gain * 100), (v) => update({ gain: v / 100 }), { format: pct, size: "md" }),
      knob(() => L().glide ?? t`Glide`, 0, 2000, () => Math.round(P().glide * 1000), (v) => update({ glide: v / 1000 }), { step: 5, format: (v: number) => `${v} ms` }),
      knob(() => L().voices ?? t`Voices`, 1, 16, () => P().voices, (v) => update({ voices: v }))));

  const presetName = computed(() => { const n = P().name; return n && n in presets() ? n : null; });
  const header = (): unknown => h("header", { class: "m-synth-head" },
    h("span", { class: "m-synth-name" }, () => L().synth ?? t`Synth`),
    part("presets") && props.presets !== false ? h("div", { class: "m-synth-presets" }, h(ChoicePicker, {
      "aria-label": live(() => L().presets ?? t`Presets`), options: live(() => Object.keys(presets()).map((n) => ({ value: n, label: t(n) }))),
      value: live(presetName), disabled: live(() => ro()),
      onChange: (v: unknown) => { const pre = typeof v === "string" ? presets()[v] : null; if (pre && !ro()) { const next = normalizePatch({ ...pre, name: v as string }); setRaw(next); props.onPatchChange?.(next); } },
    })) : null,
    () => {
      const m = midi();
      if (!m) return null;
      const err = m.error(), n = m.devices().length;
      return h("span", { class: cx("m-synth-midi", err ? "is-off" : n ? "is-on" : null), role: "status" },
        err ? L().midiOff?.(err) ?? (err === "denied" ? t`MIDI not allowed` : t`MIDI unavailable`) : L().midi?.(n) ?? t`MIDI: ${n}`);
    },
    () => {
      const s = props.scope;
      if (!s) return null;
      return h("div", { class: "m-synth-scope" }, typeof s === "function" ? s(outNode()) : s);
    });

  const keysProps = (): Omit<PianoKeysProps, "onNoteOn" | "onNoteOff"> => (props.keys || {}) as Omit<PianoKeysProps, "onNoteOn" | "onNoteOff">;
  const keyboard = (): unknown => h(PianoKeys, {
    computerKeys: true, from: 48, to: 76, ...keysProps(),
    active: live(() => [...(val(keysProps().active) ?? []), ...midiNotes()]),
    motion: live(() => val(props.motion) as PianoKeysProps["motion"] ?? val(keysProps().motion)),
    disabled: live(() => !!props.disabled || !!keysProps().disabled),
    onNoteOn: noteOn, onNoteOff: noteOff,
  });

  return h("div", {
    class: () => cx("m-synth", ro() && "is-locked", props.disabled && "is-disabled", val(props.class)), role: "group",
    "aria-label": () => L().synth ?? t`Synth`, "data-m-color": () => colorAttr(props.color),
  },
  header(),
  h("div", { class: "m-synth-grid" },
    part("oscillators") ? oscillators() : null,
    part("filter") ? filter() : null,
    part("envelopes") ? envelopes() : null,
    part("lfo") ? lfo() : null,
    part("master") ? master() : null),
  part("keys") && props.keys !== false ? h("div", { class: "m-synth-keys" }, keyboard()) : null) as Element;
}
