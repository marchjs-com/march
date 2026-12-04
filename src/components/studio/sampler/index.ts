// Sampler (march/media): a 4×4 pad instrument over the march/studio sampler. Each pad holds a sound: the built-in kit
// (kick, snare, hats, toms, a chord stab… rendered at runtime with OfflineAudioContext, no files) or a file dropped on
// it / loaded with the Load button. Pads play on press (velocity from where they are hit), from the computer keyboard
// (1 2 3 4 / Q W E R / A S D F / Z X C V) and by arrow keys + Enter. The selected pad is edited below: trim start / end
// on its Waveform, gain, pitch, one-shot / gate / loop and a choke group (an open hat cut by the closed one). In keys
// mode the selected pad is played chromatically on a PianoKeys. Pads are JSON (`bind:pads`); sounds stay in memory.
//
// Semantic pseudocode (docs/internal/semantic-map.md):
//   READ prop pads, engine, kit, mode, parts, computerKeys, global, keyHints, labels, motion, hitMotion, color
//   WRITE pads                         EMIT padsChange, hit
//   STATE sounds (buffers per pad), selected pad, playing pads, mode, engine (made on the first hit)
//   DERIVE zones (pads → sampler zones), peaks of the selected sound
//   LOCK IF readonly|disabled
//   RENDER div (group), button per pad, editor section, hidden file input
//   COMPOSE Waveform (trim view), Knob (gain, pitch), Segmented (mode, play mode), ChoicePicker (choke), Button (load), PianoKeys (keys mode)
//   DRAG                               (pad hits and trim handles: track)
//   ON drop files                      (dropzone per pad)
//   ON key Arrows|Home|End             FOCUS move (2-D: moveCursor)
//   ON key Enter|Space                 (plays the focused pad)
//   ON key 1-4 Q-R A-F Z-V             (computer keys while focused; anywhere with `global`)
//   LISTEN global keydown, keyup       (with `global`)
//   OBSERVE visible                    (render the kit once on screen)
//   ANIMATE pad hit (scale + glow)     RESPECT reduced-motion / motion off
//   ROLE group, slider                 ARIA label, current, valuetext, live
//   TRANSLATE text                     CLEANUP engine
import "./sampler.css";
import { signal, computed, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, clamp, on, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { locked, isActivateKey } from "../../../ui/behave.ts";
import { hasPart } from "../../../ui/parts.ts";
import { whenVisible } from "../../../ui/observe.ts";
import { model, live } from "../../../forms/util.ts";
import { colorAttr, type ColorToken } from "../../../theme/colors.ts";
import { track, arrowStep } from "../../../behaviors/drag/index.ts";
import { dropzone } from "../../../behaviors/dropzone/index.ts";
import { moveCursor } from "../../../behaviors/list-nav/index.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { audioContext } from "../../../audio/index.ts";
import { sampler, kitBuffers, KIT_SOUNDS, type Sampler as SamplerEngine, type SampleZone, type KitSound } from "../../../studio/synth.ts";
import { Waveform, resamplePeaks } from "../../media/waveform/index.ts";
import { Knob } from "../../forms/knob/index.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { ChoicePicker } from "../../forms/choice-picker/index.ts";
import { Button } from "../../actions/button/index.ts";
import { PianoKeys } from "../piano-keys/index.ts";
import { upload } from "../../../icons/glyphs/upload.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** How a pad plays: to its end, while held, or looped while held. @tr Pedin çalışı: sonuna dek, basılıyken ya da basılıyken döngüde. */
export type PadMode = "oneshot" | "gate" | "loop";
/** One pad as JSON. @tr JSON olarak bir ped. */
export interface SamplerPad {
  id: string;
  /** Its name (default: the kit sound's or the file's). */ label?: string | undefined;
  /** A built-in kit sound. */ sound?: KitSound | undefined;
  /** Gain 0–2 (default 1). */ gain?: number | undefined;
  /** Semitones −24…24. */ pitch?: number | undefined;
  /** Trim start / end in seconds (end null: the sound's end). */ start?: number | undefined; end?: number | null | undefined;
  mode?: PadMode | undefined;
  /** Pads of the same group cut each other off. */ choke?: number | null | undefined;
  color?: ColorToken | undefined;
}
export type SamplerPart = "editor" | "mode" | "keys";

/** The built-in pads: the 16 kit sounds (the hats share choke group 1). @tr Yerleşik pedler: 16 set sesi. */
export const DEFAULT_PADS: readonly SamplerPad[] = KIT_SOUNDS.map((s, i) => ({
  id: s, sound: s, gain: 1, pitch: 0, start: 0, end: null, mode: s === "stab" || s === "bass" ? "gate" : "oneshot",
  choke: s === "hat" || s === "openHat" ? 1 : null, color: (["brand-orange", "brand-blue", "brand-green", "brand-purple"] as const)[Math.floor(i / 4)],
}));
/** Physical keys of the pads, row by row. */
export const PAD_KEYS = ["Digit1", "Digit2", "Digit3", "Digit4", "KeyQ", "KeyW", "KeyE", "KeyR", "KeyA", "KeyS", "KeyD", "KeyF", "KeyZ", "KeyX", "KeyC", "KeyV"];
const codeOf = (e: KeyboardEvent): string => e.code || (/^[a-z]$/i.test(e.key) ? `Key${e.key.toUpperCase()}` : /^\d$/.test(e.key) ? `Digit${e.key}` : "");
const BASE_NOTE = 36;

export interface SamplerLabels {
  sampler?: string; pads?: string; pad?: ((name: string, index: number) => string) | undefined; empty?: string; editor?: string;
  gain?: string; pitch?: string; mode?: string; oneshot?: string; gate?: string; loop?: string; choke?: string; none?: string;
  load?: string; start?: string; end?: string; view?: string; padsView?: string; keysView?: string; dropped?: ((name: string) => string) | undefined;
  sounds?: Partial<Record<KitSound, string>> | undefined;
}

export interface SamplerProps {
  /** The pads as JSON (`bind:pads`; default the 16 kit sounds). @tr JSON olarak pedler (`bind:pads`; varsayılan 16 set sesi). */
  pads?: readonly SamplerPad[] | null | undefined;
  /** Writes the pads back (set by `bind:pads`). @tr Pedleri geri yazar (`bind:pads` bunu verir). */
  setPads?: ((p: SamplerPad[]) => void) | undefined;
  /** Called with the pads after every edit. @tr Her düzenlemeden sonra pedlerle çağrılır. */
  onPadsChange?: ((p: SamplerPad[]) => void) | undefined;
  /** A pad was hit: its index and velocity 0–1. @tr Bir pede vuruldu: sırası ve hızı 0–1. */
  onHit?: ((index: number, velocity: number) => void) | undefined;
  /** Your own engine (`sampler(ctx)` from march/studio/synth); default: one made on the first hit. @tr Kendi motorunuz; varsayılan: ilk vuruşta yapılan. */
  engine?: SamplerEngine | null | undefined;
  /** Sounds you already have, by pad id (they win over the kit). @tr Elinizdeki sesler, ped kimliğine göre (setin önüne geçer). */
  buffers?: Readonly<Record<string, AudioBuffer>> | undefined;
  /** Render the built-in kit when on screen (default true). @tr Ekrana gelince yerleşik seti üret (varsayılan true). */
  kit?: boolean | undefined;
  /** "pads" (default) or "keys": the selected pad played chromatically on a keyboard. @tr "pads" (varsayılan) ya da "keys": seçili ped klavyede kromatik çalınır. */
  mode?: MaybeFn<"pads" | "keys" | undefined>;
  /** Called when the Pads/Keys switch changes the view. @tr Ped/Klavye düğmesi görünümü değiştirince çağrılır. */
  onModeChange?: Handler<[mode: "pads" | "keys"]> | undefined;
  /** The parts: true (default) all, false none, or a list (editor, mode, keys). @tr Parçalar: true (varsayılan) hepsi, false hiçbiri ya da liste (editor, mode, keys). */
  parts?: boolean | readonly SamplerPart[] | undefined;
  /** Pads on 1–4 / Q–R / A–F / Z–V while focused (default true). @tr Odaktayken 1–4 / Q–R / A–F / Z–V tuşlarında pedler (varsayılan true). */
  computerKeys?: boolean | undefined;
  /** Computer keys anywhere on the page (not while typing in a field). @tr Bilgisayar tuşları sayfanın her yerinde (alana yazarken değil). */
  global?: boolean | undefined;
  /** The key letter on each pad (default true with computer keys). @tr Her pedin üstünde tuş harfi (bilgisayar tuşlarıyla varsayılan true). */
  keyHints?: boolean | undefined;
  /** Own texts (sections, knobs, modes, kit sound names). @tr Kendi metinleriniz (bölümler, düğmeler, kipler, set sesi adları). */
  labels?: SamplerLabels | undefined;
  /** Motion of the pad hits, knobs and keys: false / "none" stills them. @tr Ped vuruşu, düğme ve tuş hareketi: false / "none" durdurur. */
  motion?: MaybeFn<boolean | "none" | string | undefined>;
  /** Replace the hit effect (pad element, velocity), or false for none. @tr Vuruş efektini değiştir (ped, hız) ya da hiç yok için false. */
  hitMotion?: ((pad: HTMLElement, velocity: number) => void) | false | undefined;
  /** Theme colour. @tr Tema rengi. */
  color?: ColorToken | undefined;
  /** No playing and no editing. @tr Çalma ve düzenleme yok. */
  disabled?: boolean | undefined;
  /** Playable, not editable. @tr Çalınabilir, düzenlenemez. */
  readonly?: boolean | undefined;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

const secs = (s: number): string => `${s.toFixed(2)} s`;

/** `<Sampler bind:pads={$pads} />`, `<Sampler engine={mySampler} mode="keys" parts={["keys"]} />` */
export function Sampler(props: SamplerProps): Element {
  const [get, setRaw] = model<readonly SamplerPad[]>(props, DEFAULT_PADS, "pads");
  const pads = computed(() => (get() ?? DEFAULT_PADS).slice(0, 16));
  const ro = (): boolean => locked(props);
  const L = (): SamplerLabels => props.labels ?? {};
  const part = (k: SamplerPart): boolean => hasPart(props.parts, k);
  const soundName = (s: KitSound): string => L().sounds?.[s] ?? ({
    kick: t`Kick`, snare: t`Snare`, clap: t`Clap`, hat: t`Hat`, openHat: t`Open hat`, tomLow: t`Low tom`, tomMid: t`Mid tom`, tomHigh: t`High tom`,
    rim: t`Rim`, cowbell: t`Cowbell`, shaker: t`Shaker`, crash: t`Crash`, stab: t`Stab`, bass: t`Bass`, zap: t`Zap`, blip: t`Blip`,
  } as Record<KitSound, string>)[s];
  const padName = (p: SamplerPad | undefined, i: number): string => p?.label ?? (p?.sound ? soundName(p.sound) : L().empty ?? t`Empty`) ?? String(i + 1);
  const edit = (i: number, patch: Partial<SamplerPad>): void => {
    if (ro()) return;
    const next = untrack(pads).map((p, j) => (j === i ? { ...p, ...patch } : p));
    setRaw(next);
    props.onPadsChange?.(next);
  };

  // ------------------------------------------------------------------ sounds: the kit (rendered once on screen), dropped files, given buffers
  const kit = signal<Partial<Record<KitSound, AudioBuffer>>>({});
  const files = signal<Readonly<Record<string, AudioBuffer>>>({});
  const bufferOf = (p: SamplerPad | undefined): AudioBuffer | null => (!p ? null : files()[p.id] ?? props.buffers?.[p.id] ?? (p.sound ? kit()[p.sound] ?? null : null));
  let kitAsked = false;
  const loadKit = (): void => {
    if (kitAsked || props.kit === false) return;
    kitAsked = true;
    void kitBuffers({ sampleRate: 48000 }).then((k) => kit.set(k), () => {});
  };
  const decode = async (file: File, i: number): Promise<void> => {
    const ctx = audioContext();
    if (!ctx || ro()) return;
    try {
      const buf = await ctx.decodeAudioData(await file.arrayBuffer());
      const id = untrack(pads)[i]?.id;
      if (!id) return;
      files.set({ ...untrack(files), [id]: buf });
      edit(i, { label: file.name.replace(/\.[^.]+$/, ""), sound: undefined, start: 0, end: null });
      live_.set(L().dropped?.(file.name) ?? t`${file.name} loaded`);
    } catch { /* not audio */ }
  };

  // ------------------------------------------------------------------ engine (made on the first hit) and its zones
  let eng: SamplerEngine | null = props.engine ?? null, own = false;
  const engine = (): SamplerEngine | null => {
    if (eng) return eng;
    const ctx = audioContext();
    if (!ctx) return null;
    eng = sampler(ctx); own = true;
    eng.setZones(untrack(zones));
    return eng;
  };
  // `mode` sets the view (and follows a live value); the Pads/Keys switch still changes it and reports onModeChange
  const viewOwn = signal<"pads" | "keys">(untrack(() => val(props.mode)) ?? "pads");
  effect(() => { const m = val(props.mode); if (m) untrack(() => viewOwn.set(m)); });
  const view = (): "pads" | "keys" => viewOwn();
  const selected = signal(0);
  const zoneOf = (p: SamplerPad, buffer: AudioBuffer, note: number, keys = false): SampleZone => ({
    buffer, root: keys ? 60 : note, lo: keys ? 0 : note, hi: keys ? 127 : note, gain: p.gain ?? 1, tune: p.pitch ?? 0,
    start: p.start ?? 0, end: p.end ?? undefined, oneShot: (p.mode ?? "oneshot") === "oneshot", loop: p.mode === "loop", choke: p.choke ?? null,
  });
  const zones = computed<SampleZone[]>(() => {
    const list = pads();
    if (view() === "keys") { const p = list[selected()], b = bufferOf(p); return p && b ? [zoneOf(p, b, 60, true)] : []; }
    return list.flatMap((p, i) => { const b = bufferOf(p); return b ? [zoneOf(p, b, BASE_NOTE + i)] : []; });
  });
  effect(() => { const z = zones(); untrack(() => eng?.setZones(z)); });
  onCleanup(() => { if (own) eng?.dispose(); else eng?.allOff(); });
  const resume = (): void => { const ctx = audioContext() as (AudioContext & { state?: string }) | null; if (own && ctx?.state === "suspended") void ctx.resume?.(); };

  // ------------------------------------------------------------------ hits
  const playing = signal<ReadonlySet<number>>(new Set());
  const padEls: HTMLElement[] = [];
  const flash = (i: number, v: number): void => {
    const el = padEls[i];
    if (!el || props.hitMotion === false || still(props.motion)) return;
    if (props.hitMotion) { props.hitMotion(el, v); return; }
    play(el, [{ transform: "scale(1)" }, { transform: `scale(${(0.94 - v * 0.04).toFixed(3)})` }, { transform: "scale(1)" }], { duration: 220, easing: "out", fill: "none" });
    const glow = el.querySelector(".m-sampler-glow");
    if (glow) play(glow, [{ opacity: 0.4 + 0.6 * v, transform: "scale(0.4)" }, { opacity: 0, transform: "scale(1.6)" }], { duration: 520, easing: "out", fill: "none" });
  };
  function hit(i: number, v: number): void {
    if (props.disabled || i < 0 || i >= untrack(pads).length) return;
    resume();
    engine()?.noteOn(BASE_NOTE + i, v);
    playing.set(new Set([...untrack(playing), i]));
    if (untrack(view) === "pads") selected.set(i);
    props.onHit?.(i, v);
    flash(i, v);
  }
  function release(i: number): void {
    eng?.noteOff(BASE_NOTE + i);
    const s = new Set(untrack(playing)); s.delete(i); playing.set(s);
  }

  // ------------------------------------------------------------------ pads
  const live_ = signal("");
  const hintOf = (i: number): string | null => (props.computerKeys === false || props.keyHints === false ? null : (PAD_KEYS[i] ?? "").replace(/^(Key|Digit)/, ""));
  const focusPad = (i: number): void => { selected.set(i); padEls[i]?.focus(); };
  const grid = h("div", { class: "m-sampler-pads", role: "group", dir: "ltr", "aria-label": () => L().pads ?? t`Pads` }, () => {
    padEls.length = 0;
    const n = pads().length;
    return untrack(() => Array.from({ length: n }, (_, i) => {
      const p = (): SamplerPad | undefined => pads()[i];
      const over = signal(false);
      const el = h("button", {
        type: "button", class: () => cx("m-sampler-pad", playing().has(i) && "is-playing", selected() === i && "is-selected", !bufferOf(p()) && "is-empty", over() && "is-over"),
        "data-m-color": () => colorAttr(p()?.color), "data-pad": String(i), tabindex: () => (selected() === i ? "0" : "-1"),
        "aria-label": () => L().pad?.(padName(p(), i), i) ?? padName(p(), i), "aria-current": () => (selected() === i ? "true" : null),
        "aria-disabled": () => (props.disabled ? "true" : null),
        onKeyDown: (e: KeyboardEvent) => {
          if (isActivateKey(e)) { e.preventDefault(); if (!e.repeat) hit(i, 0.8); return; }
          const j = moveCursor({ key: e.key, index: i, count: untrack(pads).length, columns: 4 });
          if (j != null && j !== i) { e.preventDefault(); focusPad(j); }
        },
        onKeyUp: (e: KeyboardEvent) => { if (isActivateKey(e)) release(i); },
      },
      h("span", { class: "m-sampler-glow", "aria-hidden": "true" }),
      h("span", { class: "m-sampler-pad-name" }, () => padName(p(), i)),
      h("span", { class: "m-sampler-pad-key", "aria-hidden": "true" }, () => hintOf(i))) as HTMLElement;
      // a hit: velocity from how near the centre it lands; gate / loop pads stop on release
      let first = false;
      track(el, {
        onStart: () => { if (props.disabled) return false; first = true; return undefined; },
        onMove: (pt) => { if (!first) return; first = false; const d = Math.hypot(pt.x - 0.5, pt.y - 0.5) / 0.7071; hit(i, Math.round(clamp(1 - d * 0.5, 0.3, 1) * 100) / 100); },
        onEnd: () => release(i),
      });
      dropzone(el, { accept: "audio/*", single: true, disabled: () => ro(), onOver: (o) => over.set(o), onFiles: (f) => void decode(f[0]!, i) });
      padEls[i] = el;
      return el;
    }));
  }) as HTMLElement;

  // computer keys: 1–4 / Q–R / A–F / Z–V
  const typing = (e: KeyboardEvent): boolean => !!(e.target as HTMLElement | null)?.closest?.("input, textarea, select, [contenteditable='true'], [contenteditable='']");
  const keyDown = (e: KeyboardEvent): void => {
    if (props.computerKeys === false || untrack(view) !== "pads" || e.ctrlKey || e.metaKey || e.altKey || typing(e)) return;
    const i = PAD_KEYS.indexOf(codeOf(e));
    if (i < 0) return;
    e.preventDefault();
    if (!e.repeat) hit(i, 0.8);
  };
  const keyUp = (e: KeyboardEvent): void => { const i = PAD_KEYS.indexOf(codeOf(e)); if (i >= 0) release(i); };
  if (props.global && typeof document !== "undefined") { on<KeyboardEvent>(document, "keydown", keyDown); on<KeyboardEvent>(document, "keyup", keyUp); }

  // ------------------------------------------------------------------ editor of the selected pad
  const sel = (): SamplerPad | undefined => pads()[selected()];
  const selBuf = computed(() => bufferOf(sel()));
  const peaks = computed(() => { const b = selBuf(); return b ? resamplePeaks(b.getChannelData(0), 256) : null; });
  const dur = (): number => selBuf()?.duration ?? 0;
  const trimStart = (): number => clamp(sel()?.start ?? 0, 0, dur());
  const trimEnd = (): number => clamp(sel()?.end ?? dur(), trimStart(), dur());
  const knob = (label: () => string, min: number, max: number, get: () => number, set: (v: number) => void, more: Record<string, unknown> = {}): unknown =>
    h(Knob, { size: "sm", min, max, label: live(label), value: live(get), onChange: set, disabled: live(() => !!props.disabled), readonly: live(() => !!props.readonly), motion: live(() => val(props.motion) as boolean | "none" | undefined), ...more });
  const handle = (which: "start" | "end"): Element => h("span", {
    class: `m-sampler-trim-handle is-${which}`, role: "slider", tabindex: () => (ro() ? "-1" : "0"),
    style: () => ({ "--m-sampler-at": `${(dur() ? ((which === "start" ? trimStart() : trimEnd()) / dur()) * 100 : which === "start" ? 0 : 100).toFixed(3)}%` }),
    "aria-label": () => (which === "start" ? L().start ?? t`Start` : L().end ?? t`End`), "aria-valuemin": "0", "aria-valuemax": () => String(Math.round(dur() * 1000)),
    "aria-valuenow": () => String(Math.round((which === "start" ? trimStart() : trimEnd()) * 1000)), "aria-valuetext": () => secs(which === "start" ? trimStart() : trimEnd()),
    onKeyDown: (e: KeyboardEvent) => {
      const st = arrowStep(e);
      if (!st || ro()) return;
      e.preventDefault();
      const cur = which === "start" ? untrack(trimStart) : untrack(trimEnd), d = untrack(dur);
      setTrim(which, st.home ? 0 : st.end ? d : cur + (st.dx || -st.dy) * 0.01);
    },
  }) as Element;
  const setTrim = (which: "start" | "end", s: number): void => {
    const d = untrack(dur), a = untrack(trimStart), b = untrack(trimEnd);
    const ms = (x: number): number => Math.round(x * 1000) / 1000, v = clamp(s, 0, d);
    if (which === "start") edit(untrack(selected), { start: ms(Math.min(v, b - 0.005)) });
    else edit(untrack(selected), { end: ms(Math.max(v, a + 0.005)) });
  };
  const trimArea = h("div", { class: "m-sampler-trim" },
    h(Waveform, { peaks: live(() => peaks()), duration: live(() => dur() || null), height: 64, motion: live(() => val(props.motion) !== false && val(props.motion) !== "none"),
      regions: live(() => (dur() ? [{ start: trimStart(), end: trimEnd(), color: sel()?.color }] : [])), label: live(() => padName(sel(), untrack(selected))) }),
    h("span", { class: "m-sampler-trim-shade is-start", style: () => ({ "--m-sampler-at": `${dur() ? (trimStart() / dur()) * 100 : 0}%` }) }),
    h("span", { class: "m-sampler-trim-shade is-end", style: () => ({ "--m-sampler-at": `${dur() ? (trimEnd() / dur()) * 100 : 100}%` }) }),
    handle("start"), handle("end")) as HTMLElement;
  let grabbed: "start" | "end" = "start";
  track(trimArea, {
    rtl: () => false,
    onStart: (p) => { if (ro() || !untrack(dur)) return false; const s = p.x * untrack(dur); grabbed = Math.abs(s - untrack(trimStart)) <= Math.abs(s - untrack(trimEnd)) ? "start" : "end"; return undefined; },
    onMove: (p) => setTrim(grabbed, p.x * untrack(dur)),
  });
  let fileInput: HTMLInputElement | null = null;
  const editor = (): unknown => h("section", { class: "m-sampler-editor", role: "group", "aria-label": () => `${L().editor ?? t`Pad`}: ${padName(sel(), selected())}` },
    h("div", { class: "m-sampler-editor-head" },
      h("span", { class: "m-sampler-editor-name", "data-m-color": () => colorAttr(sel()?.color) }, () => padName(sel(), selected())),
      h(Button, { size: "sm", variant: "ghost", icon: upload, disabled: live(() => ro()), onClick: () => fileInput?.click() }, () => L().load ?? t`Load sound`),
      (fileInput = h("input", { type: "file", accept: "audio/*", hidden: true, class: "m-sampler-file", onChange: (e: Event) => { const f = (e.target as HTMLInputElement).files?.[0]; if (f) void decode(f, untrack(selected)); } }) as HTMLInputElement)),
    trimArea,
    h("div", { class: "m-sampler-controls" },
      knob(() => L().gain ?? t`Gain`, 0, 200, () => Math.round((sel()?.gain ?? 1) * 100), (v) => edit(untrack(selected), { gain: v / 100 }), { format: (v: number) => `${v}%` }),
      knob(() => L().pitch ?? t`Pitch`, -24, 24, () => sel()?.pitch ?? 0, (v) => edit(untrack(selected), { pitch: v }), { bipolar: true, format: (v: number) => `${v > 0 ? "+" : ""}${v} st` }),
      h("div", { class: "m-sampler-choices" },
        h(Segmented, { size: "sm" as const, "aria-label": live(() => L().mode ?? t`Play mode`), disabled: live(() => ro()), value: live(() => sel()?.mode ?? "oneshot"),
          options: live(() => [{ value: "oneshot", label: L().oneshot ?? t`One-shot` }, { value: "gate", label: L().gate ?? t`Gate` }, { value: "loop", label: L().loop ?? t`Loop` }]),
          onChange: (v: unknown) => { if (v) edit(untrack(selected), { mode: v as PadMode }); } }),
        h(ChoicePicker, { "aria-label": live(() => L().choke ?? t`Choke group`), disabled: live(() => ro()), value: live(() => String(sel()?.choke ?? "none")),
          options: live(() => [{ value: "none", label: L().none ?? t`None` }, ...[1, 2, 3, 4].map((n) => ({ value: String(n), label: String(n) }))]),
          onChange: (v: unknown) => edit(untrack(selected), { choke: v == null || v === "none" ? null : Number(v) }) }))));

  const keyboard = (): unknown => h(PianoKeys, {
    from: 48, to: 72, computerKeys: true, motion: live(() => val(props.motion) as boolean | "none" | undefined), disabled: live(() => !!props.disabled),
    onNoteOn: (n: number, v: number) => { if (props.disabled) return; resume(); engine()?.noteOn(n, v); props.onHit?.(untrack(selected), v); },
    onNoteOff: (n: number) => eng?.noteOff(n),
  });

  const root = h("div", {
    class: () => cx("m-sampler", ro() && "is-locked", props.disabled && "is-disabled", view() === "keys" && "is-keys", val(props.class)), role: "group",
    "aria-label": () => L().sampler ?? t`Sampler`, "data-m-color": () => colorAttr(props.color),
    onKeyDown: (e: KeyboardEvent) => { if (!props.global) keyDown(e); }, onKeyUp: (e: KeyboardEvent) => { if (!props.global) keyUp(e); },
  },
  part("mode") ? h("div", { class: "m-sampler-head" }, h(Segmented, {
    size: "sm" as const, "aria-label": live(() => L().view ?? t`View`), value: live(() => view()),
    options: live(() => [{ value: "pads", label: L().padsView ?? t`Pads` }, { value: "keys", label: L().keysView ?? t`Keys` }]),
    onChange: (v: unknown) => { if (v === "pads" || v === "keys") { viewOwn.set(v); props.onModeChange?.(v); } },
  })) : null,
  () => (view() === "keys" && part("keys") ? h("div", { class: "m-sampler-keys" }, keyboard()) : grid),
  part("editor") ? editor() : null,
  h("span", { class: "m-sr-only", "aria-live": "polite" }, live_)) as HTMLElement;
  whenVisible(root, (v) => { if (v) loadKit(); });
  return root;
}
