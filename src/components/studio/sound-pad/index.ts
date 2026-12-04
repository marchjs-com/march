// SoundPad (march/media): a small sound-design board for the procedural one-shots of march/studio/sounds (whoosh,
// swipe, pop, click, tick, toggle, success, notify, error). Press a pad to hear it, shape it with knobs, see its
// waveform, download it as a WAV file, and switch March's UI sound kit on or off for the whole app.
//
// Semantic pseudocode (docs/internal/semantic-map.md vocabulary):
//   READ prop value (WRITE value: bind:value, the chosen sound), params (WRITE params: bind:params), sounds, labels, motion
//   DERIVE the chosen sound's options, its preview samples (renderSound, no audio needed), the knobs it has
//   COMPOSE Button (pads, aria-pressed; play; download), Knob (parameters), ChoicePicker (direction, on / off),
//           Waveform (preview), Toggle (UI sounds switch, uiSounds kit)
//   ON press pad → choose + play (ANIMATE: play() a press pulse; RESPECT reduced-motion / motion off: still())
//   ROLE group (pads, parameters), status (live region)    ARIA pressed, label
//   TRANSLATE text    FORMAT number (Hz, ms, %)    EMIT play, export (default: a download of the WAV)
import "./sound-pad.css";
import { signal, computed, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp, type Handler } from "../../../ui/util.ts";
import { model } from "../../../forms/util.ts";
import { later } from "../../../core/util.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { audioContext } from "../../../audio/index.ts";
import { Button } from "../../actions/button/index.ts";
import { Knob } from "../../forms/knob/index.ts";
import { ChoicePicker } from "../../forms/choice-picker/index.ts";
import { Toggle } from "../../forms/toggle/index.ts";
import { Waveform } from "../../media/waveform/index.ts";
import { play as playIcon } from "../../../icons/glyphs/play.ts";
import { download as downloadIcon } from "../../../icons/glyphs/download.ts";
import { encodeWav } from "../../../media-out/wav.ts";
import { oneShot, renderSound, ONE_SHOTS, type OneShotName, type OneShotOptions } from "../../../studio/sounds.ts";
import { uiSounds } from "../../../studio/ui-sounds.ts";
import tr from "./tr.ts";

messages("tr", tr);

type ParamKey = "duration" | "pitch" | "brightness" | "volume";
const KNOBS: Record<OneShotName, readonly ParamKey[]> = {
  whoosh: ["duration", "brightness", "volume"], swipe: ["duration", "brightness", "volume"], pop: ["pitch", "duration", "brightness", "volume"],
  click: ["pitch", "brightness", "volume"], tick: ["pitch", "brightness", "volume"], toggle: ["pitch", "volume"],
  success: ["pitch", "brightness", "volume"], notify: ["pitch", "brightness", "volume"], error: ["pitch", "brightness", "volume"],
};
// knob ranges in display units (ms, Hz, %) and the defaults of renderSound
const PITCH: Partial<Record<OneShotName, [number, number, number]>> = {
  pop: [200, 1500, 520], click: [500, 6000, 1800], tick: [1000, 8000, 3200], toggle: [300, 2000, 900],
  success: [300, 1200, 660], notify: [400, 2000, 880], error: [80, 400, 190],
};
const LENGTH: Partial<Record<OneShotName, [number, number, number]>> = { whoosh: [150, 1500, 450], swipe: [80, 600, 180], pop: [40, 400, 120] };
function range(name: OneShotName, key: ParamKey): { min: number; max: number; def: number; step: number } {
  if (key === "pitch") { const [min, max, def] = PITCH[name] ?? [100, 2000, 600]; return { min, max, def, step: 1 }; }
  if (key === "duration") { const [min, max, def] = LENGTH[name] ?? [20, 1000, 200]; return { min, max, def, step: 5 }; }
  return { min: 0, max: 100, def: key === "volume" ? 80 : 50, step: 1 };
}
// display units ↔ options
const toUnit = (key: ParamKey, v: number): number => (key === "duration" ? Math.round(v * 1000) : key === "pitch" ? Math.round(v) : Math.round(v * 100));
const fromUnit = (key: ParamKey, v: number): number => (key === "duration" ? v / 1000 : key === "pitch" ? v : v / 100);

export interface SoundPadLabels {
  title?: string | undefined; pads?: string | undefined; params?: string | undefined; play?: string | undefined; download?: string | undefined;
  uiSounds?: string | undefined; direction?: string | undefined; up?: string | undefined; down?: string | undefined; on?: string | undefined; off?: string | undefined;
  preview?: string | undefined; knobs?: Partial<Record<ParamKey, string>> | undefined; sounds?: Partial<Record<OneShotName, string>> | undefined;
  saved?: ((file: string) => string) | undefined;
}
export interface SoundPadProps {
  /** The chosen sound (`bind:value`). Default "whoosh". @tr Seçili ses (`bind:value`). Varsayılan "whoosh". */
  value?: OneShotName | undefined;
  /** Writes the chosen sound back (set by `bind:value`). @tr Seçili sesi geri yazar (`bind:value` bunu verir). */
  setValue?: ((v: OneShotName) => void) | undefined;
  /** Called with the chosen sound. @tr Seçili sesle çağrılır. */
  onChange?: Handler<[v: OneShotName]> | undefined;
  /** Options per sound (`bind:params` keeps them). @tr Ses başına seçenekler (`bind:params` tutar). */
  params?: Partial<Record<OneShotName, OneShotOptions>> | undefined;
  /** Writes the options back (set by `bind:params`). @tr Seçenekleri geri yazar (`bind:params` bunu verir). */
  setParams?: ((p: Partial<Record<OneShotName, OneShotOptions>>) => void) | undefined;
  /** The pads and their order (default all nine). @tr Pedler ve sıraları (varsayılan dokuzu da). */
  sounds?: readonly OneShotName[] | undefined;
  /** The waveform preview (default true). @tr Dalga biçimi önizlemesi (varsayılan true). */
  preview?: boolean | undefined;
  /** The WAV download button (default true). @tr WAV indirme düğmesi (varsayılan true). */
  download?: boolean | undefined;
  /** The "UI sounds" switch of March's UI sound kit (default true). @tr March arayüz ses setinin "Arayüz sesleri" anahtarı (varsayılan true). */
  uiToggle?: boolean | undefined;
  /** Sample rate of the WAV file (default 44100). @tr WAV dosyasının örnekleme hızı (varsayılan 44100). */
  sampleRate?: number | undefined;
  /** Motion: pads pulse when they play, knobs glide. false / "none": still. @tr Hareket: pedler çalınca titreşir, düğmeler kayar. false / "none": durgun. */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Where the audio context comes from (default the shared march/audio one). @tr Ses bağlamının kaynağı. */
  context?: (() => BaseAudioContext | null) | undefined;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: SoundPadLabels | undefined;
  /** A sound played (name, its options). @tr Bir ses çalındı (adı, seçenekleri). */
  onPlay?: Handler<[name: OneShotName, options: OneShotOptions]> | undefined;
  /** Replaces the download: gets the WAV file and its name. @tr İndirmenin yerine geçer: WAV dosyasını ve adını alır. */
  onExport?: Handler<[file: Blob, name: string]> | undefined;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

const soundName = (n: OneShotName): string => ({
  whoosh: t`Whoosh`, swipe: t`Swipe`, pop: t`Pop`, click: t`Click`, tick: t`Tick`, toggle: t`Toggle`, success: t`Success`, notify: t`Notify`, error: t`Error`,
} as Record<OneShotName, string>)[n];
const knobName = (k: ParamKey): string => ({ duration: t`Length`, pitch: t`Pitch`, brightness: t`Brightness`, volume: t`Volume` } as Record<ParamKey, string>)[k];

/** `<SoundPad bind:value={$sound} bind:params={$params} onExport={(wav, name) => save(wav, name)} />` */
export function SoundPad(props: SoundPadProps): Element {
  const lb = (): SoundPadLabels => props.labels ?? {};
  const sounds = props.sounds ?? ONE_SHOTS;
  const [chosen, choose] = model<OneShotName>(props, sounds[0] ?? "whoosh");
  const [params, setParams] = model<Partial<Record<OneShotName, OneShotOptions>>>(props, {}, "params");
  const name = (n: OneShotName): string => lb().sounds?.[n] ?? soundName(n);
  const opts = (n: OneShotName): OneShotOptions => params()[n] ?? {};
  const setOpt = (n: OneShotName, patch: OneShotOptions): void => setParams({ ...untrack(params), [n]: { ...opts(n), ...patch } });
  const say = signal("");
  const preview = computed(() => { const d = renderSound(chosen(), opts(chosen()), 8000); return Array.from({ length: 64 }, (_, i) => { let m = 0; for (let k = Math.floor((i * d.length) / 64); k < Math.floor(((i + 1) * d.length) / 64); k++) m = Math.max(m, Math.abs(d[k]!)); return m; }); });

  let ctx: BaseAudioContext | null = null;
  const pads = new Map<OneShotName, Element>();
  const audition = (n: OneShotName): void => {
    const o = untrack(() => opts(n));
    if (!ctx) ctx = (props.context ?? audioContext)();
    if (ctx) {
      if ((ctx as AudioContext).state === "suspended") void (ctx as AudioContext).resume?.();
      oneShot(ctx, n, o).play();
    }
    const pad = pads.get(n);
    if (pad && !still(props.motion)) play(pad, [{ transform: "scale(1)" }, { transform: "scale(0.93)", offset: 0.3 }, { transform: "scale(1)" }], { duration: 260, easing: "out" });
    props.onPlay?.(n, o);
  };
  const exportWav = (): void => {
    const n = untrack(chosen), rate = props.sampleRate ?? 44100, file = `${n}.wav`;
    const blob = new Blob([encodeWav({ channels: [renderSound(n, untrack(() => opts(n)), rate)], sampleRate: rate })], { type: "audio/wav" });
    if (props.onExport) props.onExport(blob, file);
    else if (typeof URL !== "undefined" && URL.createObjectURL) {
      const url = URL.createObjectURL(blob), a = h("a", { href: url, download: file }) as HTMLAnchorElement;
      a.click();
      later(() => URL.revokeObjectURL(url), 0);
    }
    say.set(lb().saved?.(file) ?? t`${file} ready`);
  };

  const padGrid = h("div", { class: "m-sound-pad-pads", role: "group", "aria-label": () => lb().pads ?? t`Sounds` },
    sounds.map((n, i) => {
      const el = h(Button, {
        class: "m-sound-pad-pad", variant: "ghost", "data-i": String((i % 8) + 1), "m:extend": false,
        pressed: () => chosen() === n,
        onClick: () => { choose(n); audition(n); },
      }, h("span", { class: "m-sound-pad-dot", "aria-hidden": "true" }), h("span", { class: "m-sound-pad-name" }, () => name(n))) as Element;
      pads.set(n, el);
      return el;
    }));

  const knobs = (): unknown => {
    const n = chosen();
    return untrack(() => KNOBS[n].map((key) => {
      const r = range(n, key);
      return h(Knob, {
        size: "sm", min: r.min, max: r.max, step: r.step, default: r.def, motion: props.motion,
        label: () => lb().knobs?.[key] ?? knobName(key),
        get value() { const v = opts(n)[key]; return v == null ? r.def : toUnit(key, v as number); },
        onChange: (v: number) => setOpt(n, { [key]: fromUnit(key, v) }),
        format: (v: number) => (key === "duration" ? `${v} ms` : key === "pitch" ? `${v} Hz` : `${v} %`),
      });
    }));
  };
  const extra = (): unknown => {
    const n = chosen();
    if (n === "whoosh" || n === "swipe") return untrack(() => h(ChoicePicker, {
      kind: "segmented" as const, get "aria-label"() { return lb().direction ?? t`Direction`; },
      get options() { return [{ value: "up", label: lb().up ?? t`Up` }, { value: "down", label: lb().down ?? t`Down` }]; },
      get value() { return opts(n).direction ?? "up"; }, onChange: (v: unknown) => setOpt(n, { direction: v as "up" | "down" }),
    }));
    if (n === "toggle") return untrack(() => h(ChoicePicker, {
      kind: "segmented" as const, get "aria-label"() { return lb().uiSounds ?? t`State`; },
      get options() { return [{ value: "on", label: lb().on ?? t`On` }, { value: "off", label: lb().off ?? t`Off` }]; },
      get value() { return opts(n).on === false ? "off" : "on"; }, onChange: (v: unknown) => setOpt(n, { on: v !== "off" }),
    }));
    return null;
  };
  const ui = props.uiToggle === false ? null : uiSounds();

  return h("section", { class: () => cx("m-sound-pad", val(props.class)), "aria-label": () => lb().title ?? t`Sound pad` },
    h("div", { class: "m-sound-pad-head" },
      h("span", { class: "m-sound-pad-title" }, () => lb().title ?? t`Sound pad`),
      ui ? h(Toggle, { class: "m-sound-pad-ui", label: () => lb().uiSounds ?? t`UI sounds`, get value() { return ui.enabled(); }, onChange: (v: boolean | null) => ui.toggle(!!v) }) : null),
    padGrid,
    h("div", { class: "m-sound-pad-panel", role: "group", "aria-label": () => lb().params ?? t`Parameters` },
      h("div", { class: "m-sound-pad-now" },
        h("span", { class: "m-sound-pad-chosen" }, () => name(chosen())),
        props.preview === false ? null : h(Waveform, { class: "m-sound-pad-wave", peaks: () => preview(), bars: 48, height: 36, motion: () => !still(props.motion), label: () => lb().preview ?? t`Preview` })),
      h("div", { class: "m-sound-pad-knobs" }, knobs, extra),
      h("div", { class: "m-sound-pad-actions" },
        h(Button, { variant: "primary", icon: playIcon, "m:extend": false, onClick: () => audition(untrack(chosen)) }, () => lb().play ?? t`Play`),
        props.download === false ? null : h(Button, { icon: downloadIcon, onClick: exportWav }, () => lb().download ?? t`Download WAV`))),
    h("span", { class: "m-sr-only", role: "status", "aria-live": "polite" }, () => say())) as Element;
}
