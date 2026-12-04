// MixerStrip (march/media): one channel of a mixing console: name and colour, an LED meter, a dB fader with a unity
// mark, a pan knob, mute / solo / record-arm toggles, send knobs, insert slots and a peak-hold readout. Controlled
// (values + callbacks, works without a studio) or bound to a studio track / bus / the master (`studio` + `track` |
// `bus` | `master`): changes then go through studio operations, a drag previews live on the engine and lands as one
// undo step when released.
//
// Semantic pseudocode (vocabulary of docs/internal/semantic-map.md):
//   READ prop name, color, volume, pan, muted, solo, armed, sends, inserts, level, source, studio, track, bus, master, engine
//   STATE draft (a drag's live values), peak
//   DERIVE volume, pan, sends, inserts FROM studio entity OR props
//   RENDER div (strip), span (name), output (readout)
//   ROLE group
//   ARIA label, pressed, valuetext
//   COMPOSE LevelMeter, Slider, Knob, IconButton, Button
//   WIRE onChange, onCommit (fader, pan, sends)
//   EMIT VolumeChange, VolumeCommit, PanChange, PanCommit, MuteChange, SoloChange, ArmChange, SendChange, SendCommit, InsertClick, InsertBypass, LimiterChange, PeakReset
//   ON dblclick (fader: 0 dB)
//   ON key Arrows|Home|End (toggles)
//   FOCUS roving
//   TRANSLATE text
//   FORMAT number (dB)
//   ANIMATE (a short effect: toggle spring, solo pulse)
//   RESPECT reduced-motion / motion off
//   CLEANUP audio source, peak subscription
import "./mixer-strip.css";
import { h } from "../../../dom/h.ts";
import { signal, computed, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { t, messages, locale } from "../../../core/i18n.ts";
import { val, cx, clamp, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { roving } from "../../../ui/focus.ts";
import { play, type PlayFrames } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { tokenColor, COLOR_TOKENS } from "../../../theme/colors.ts";
import { toAudioSource, isAudioSource, type AudioSource, type AudioSourceLike } from "../../../audio/index.ts";
import { LevelMeter } from "../../data/level-meter/index.ts";
import { Slider } from "../../forms/slider/index.ts";
import { Knob } from "../../forms/knob/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Button } from "../../actions/button/index.ts";
import type { Studio } from "../../../studio/core.ts";
import type { EffectRef, Project, Track, Bus, Send } from "../../../studio/model.ts";
import type { AudioEngine } from "../../../studio/audio.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** A send knob of a strip: the bus, its name, the level 0–1, before the fader or after. */
export interface MixerSend { bus: string; name?: string | undefined; level: number; pre?: boolean | undefined }
/** A replaceable motion: keyframes for play() (with duration / easing), your own function, or false for none. */
export type MixerMotion = { frames: PlayFrames; duration?: number | undefined; easing?: string | undefined } | ((el: Element) => void) | false;
/** The parts a strip can show or hide. */
export type MixerStripPart = "name" | "meter" | "fader" | "pan" | "mute" | "solo" | "arm" | "sends" | "inserts" | "readout";

/** Every text of a strip. */
export interface MixerStripLabels {
  strip?: string | undefined; fader?: string | undefined; pan?: string | undefined; mute?: string | undefined; solo?: string | undefined;
  arm?: string | undefined; send?: string | undefined; inserts?: string | undefined; addInsert?: string | undefined; bypass?: string | undefined;
  readout?: string | undefined; limiter?: string | undefined; left?: string | undefined; right?: string | undefined; center?: string | undefined;
  muteShort?: string | undefined; soloShort?: string | undefined; armShort?: string | undefined; master?: string | undefined; meter?: string | undefined;
}

export interface MixerStripProps {
  /** Channel name (default: the bound track's / bus's name). @tr Kanal adı (varsayılan: bağlı izin / veri yolunun adı). */
  name?: MaybeFn<string | undefined>;
  /** Colour: a theme token (cat-1…8, brand-orange…) or a CSS colour (default: the bound track's colour). @tr Renk: bir tema belirteci (cat-1…8, brand-orange…) ya da bir CSS rengi (varsayılan: bağlı izin rengi). */
  color?: MaybeFn<string | undefined>;
  /** Fader gain, linear (1 = 0 dB). @tr Fader kazancı, doğrusal (1 = 0 dB). */
  volume?: MaybeFn<number | undefined>;
  /** Pan, −1 (left) … 1 (right). @tr Pan, −1 (sol) … 1 (sağ). */
  pan?: MaybeFn<number | undefined>;
  /** Muted. @tr Sessiz. */
  muted?: MaybeFn<boolean | undefined>;
  /** Soloed. @tr Solo. */
  solo?: MaybeFn<boolean | undefined>;
  /** Armed for recording. @tr Kayda hazır. */
  armed?: MaybeFn<boolean | undefined>;
  /** Send knobs, one per bus. @tr Gönderme düğmeleri, veri yolu başına bir tane. */
  sends?: MaybeFn<readonly MixerSend[] | undefined>;
  /** Insert effects shown in the slots. @tr Yuvalarda gösterilen araya eklenen efektler. */
  inserts?: MaybeFn<readonly EffectRef[] | undefined>;
  /** Name of an insert in its slot (default its id). @tr Bir araya eklemenin yuvasındaki adı (varsayılan kimliği). */
  insertName?: ((ref: EffectRef) => string) | undefined;
  /** Number of insert slots shown (filled + one empty to add). Default: the inserts + 1. @tr Gösterilen araya ekleme yuvası sayısı (dolu + eklemek için bir boş). Varsayılan: eklemeler + 1. */
  insertSlots?: number | undefined;
  /** Level without an engine: 0–1, or [left, right]. @tr Motor yokken düzey: 0–1 ya da [sol, sağ]. */
  level?: MaybeFn<number | readonly number[] | undefined>;
  /** A live sound for the meter (an engine tap, an AudioSource…); wins over `level`. @tr Ölçer için canlı ses (motor çıkışı, AudioSource…); `level`'dan önce gelir. */
  source?: AudioSourceLike | undefined;
  /** The master strip: wider, a limiter toggle, no solo / arm / sends. @tr Ana şerit: daha geniş, sınırlayıcı anahtarı, solo / kayıt / gönderme yok. */
  master?: boolean | undefined;
  /** Limiter on (master). @tr Sınırlayıcı açık (ana şerit). */
  limiter?: MaybeFn<boolean | undefined>;
  /** Studio to bind to (with `track`, `bus` or `master`): values are read from it, changes go through its operations. @tr Bağlanılacak stüdyo (`track`, `bus` ya da `master` ile): değerler ondan okunur, değişiklikler işlemleriyle yapılır. */
  studio?: Pick<Studio, "project" | "do"> | undefined;
  /** Track id of the bound studio. @tr Bağlı stüdyonun iz kimliği. */
  track?: string | undefined;
  /** Bus id of the bound studio. @tr Bağlı stüdyonun veri yolu kimliği. */
  bus?: string | undefined;
  /** Audio engine: its meter tap feeds the meter, drags preview live on it. @tr Ses motoru: ölçer çıkışı ölçeri besler, sürüklemeler onda canlı duyulur. */
  engine?: Pick<AudioEngine, "meter" | "preview"> | undefined;
  /** Strip width: "narrow" or "wide" (default; the master is always wide). @tr Şerit genişliği: "narrow" ya da "wide" (varsayılan; ana şerit hep geniş). */
  width?: MaybeFn<"narrow" | "wide" | undefined>;
  /** Parts to show or hide: `{ sends: false, readout: false }` (all shown by default). @tr Gösterilecek ya da gizlenecek parçalar: `{ sends: false, readout: false }` (varsayılan hepsi görünür). */
  show?: MaybeFn<Partial<Record<MixerStripPart, boolean>> | undefined>;
  /** Fader bottom in dB (−∞ below it). Default −60. @tr Faderin dibi, dB (altı −∞). Varsayılan −60. */
  floor?: number | undefined;
  /** Fader top in dB. Default 6. @tr Faderin tepesi, dB. Varsayılan 6. */
  ceiling?: number | undefined;
  /** Own texts (every visible and spoken text). @tr Kendi metinleriniz (görünen ve okunan her metin). */
  labels?: MaybeFn<MixerStripLabels | undefined>;
  /** Motion: on (default), or false / "none". Reduced motion is respected. @tr Hareket: açık (varsayılan) ya da false / "none". Azaltılmış hareket gözetilir. */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Replace or switch off a named motion: `press` (a toggle's spring), `solo` (the strip's pulse). @tr Adlı bir hareketi değiştir ya da kapat: `press` (bir anahtarın yayı), `solo` (şeridin nabzı). */
  motions?: { press?: MixerMotion | undefined; solo?: MixerMotion | undefined } | undefined;
  /** Fader moved (linear gain). @tr Fader oynadı (doğrusal kazanç). */
  onVolumeChange?: ((v: number) => void) | undefined;
  /** Fader released / key step done. @tr Fader bırakıldı / tuş adımı bitti. */
  onVolumeCommit?: ((v: number) => void) | undefined;
  /** Pan moved. @tr Pan oynadı. */
  onPanChange?: ((v: number) => void) | undefined;
  /** Pan released. @tr Pan bırakıldı. */
  onPanCommit?: ((v: number) => void) | undefined;
  /** Mute toggled. @tr Sessiz değişti. */
  onMuteChange?: ((on: boolean) => void) | undefined;
  /** Solo toggled. @tr Solo değişti. */
  onSoloChange?: ((on: boolean) => void) | undefined;
  /** Record-arm toggled. @tr Kayda hazır değişti. */
  onArmChange?: ((on: boolean) => void) | undefined;
  /** Limiter toggled (master). @tr Sınırlayıcı değişti (ana şerit). */
  onLimiterChange?: ((on: boolean) => void) | undefined;
  /** A send knob moved. @tr Bir gönderme düğmesi oynadı. */
  onSendChange?: ((bus: string, level: number) => void) | undefined;
  /** A send knob released. @tr Bir gönderme düğmesi bırakıldı. */
  onSendCommit?: ((bus: string, level: number) => void) | undefined;
  /** An insert slot was pressed (index; ref null for the empty slot): open an effect picker here. @tr Bir ekleme yuvasına basıldı (sıra; boş yuvada ref null): burada efekt seçici açın. */
  onInsertClick?: ((index: number, ref: EffectRef | null) => void) | undefined;
  /** An insert's bypass toggled. @tr Bir eklemenin devre dışı durumu değişti. */
  onInsertBypass?: ((index: number, bypass: boolean) => void) | undefined;
  /** The peak readout was reset. @tr Tepe göstergesi sıfırlandı. */
  onPeakReset?: (() => void) | undefined;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

const MINUS = "−";
/** Linear gain → dB (−Infinity for 0). */
export const toDb = (x: number): number => (x > 0 ? 20 * Math.log10(x) : -Infinity);
/** dB → linear gain (0 at or below `floor`). */
export const fromDb = (db: number, floor = -60): number => (db <= floor ? 0 : 10 ** (db / 20));
/** "−6.0 dB", "+3.5 dB", "−∞ dB" (locale digits, a real minus sign). */
export function formatDb(db: number, unit = true): string {
  const s = !Number.isFinite(db) || db < -144 ? `${MINUS}∞` : `${db > 0.04 ? "+" : db < -0.04 ? MINUS : ""}${new Intl.NumberFormat(locale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(Math.abs(db))}`;
  return unit ? `${s} dB` : s;
}
const colorOf = (c: string | undefined): string | null => (!c ? null : (COLOR_TOKENS as readonly string[]).includes(c) ? tokenColor(c) : c);

/** `<MixerStrip name="Vox" color="cat-2" volume={$v} onVolumeChange={…} />` · `<MixerStrip studio={s} track="vox" engine={engine} />` */
export function MixerStrip(props: MixerStripProps): Element {
  const L = (): MixerStripLabels => val(props.labels) ?? {};
  const shown = (p: MixerStripPart): boolean => (val(props.show) ?? {})[p] !== false;
  const isMaster = !!props.master, isBus = !isMaster && props.bus != null;
  const id = (): string | null => (isMaster ? "master" : props.bus ?? props.track ?? null);
  const bound = (): boolean => !!props.studio && (isMaster || id() != null);
  // the bound entity (a track, a bus, the master settings)
  const entity = computed((): (Partial<Track> & Partial<Bus> & { limiter?: boolean | undefined }) | null => {
    if (!bound()) return null;
    const p = props.studio!.project();
    return isMaster ? p.master : isBus ? p.buses.find((b) => b.id === props.bus) ?? null : p.tracks.find((x) => x.id === props.track) ?? null;
  });
  const draft = signal<{ volume?: number; pan?: number; sends?: Record<string, number> }>({});
  const write = (patch: Partial<Track> & { limiter?: boolean }): void => {
    const s = props.studio;
    if (!s || !bound()) return;
    const p: Project = untrack(s.project);
    if (isMaster) s.do("patch", { master: { ...p.master, ...patch } });
    else if (isBus) s.do("patch", { buses: p.buses.map((b) => (b.id === props.bus ? { ...b, ...patch, id: b.id } : b)) });
    else s.do("updateTrack", props.track!, patch as Partial<Track>);
  };
  const undraft = (k: "volume" | "pan"): void => { const d = { ...untrack(draft) }; delete d[k]; draft.set(d); };
  const preview = (v: { volume?: number; pan?: number; sends?: Record<string, number> }): void => {
    const i = id();
    if (bound() && props.engine && i) props.engine.preview(i, v);
  };

  const ent = (): ReturnType<typeof entity> => entity();
  const volume = (): number => draft().volume ?? (ent() ? ent()!.volume ?? 1 : val(props.volume) ?? 1);
  const pan = (): number => draft().pan ?? (ent() ? ent()!.pan ?? 0 : val(props.pan) ?? 0);
  const muted = (): boolean => !!(ent() ? ent()!.muted : val(props.muted));
  const solo = (): boolean => !!(ent() ? ent()!.solo : val(props.solo));
  const armed = (): boolean => !!(ent() ? ent()!.armed : val(props.armed));
  const limiter = (): boolean => !!(ent() ? ent()!.limiter : val(props.limiter));
  const name = (): string => val(props.name) ?? (isMaster ? L().master ?? t`Master` : ent()?.name ?? id() ?? "");
  const color = (): string | null => colorOf(val(props.color) ?? (ent() as Track | null)?.color);
  const sends = (): readonly MixerSend[] => {
    if (!bound() || isMaster || isBus) return val(props.sends) ?? [];
    const p = props.studio!.project(), own = (ent() as Track | null)?.sends ?? [], d = draft().sends ?? {};
    return p.buses.map((b) => { const s = own.find((x) => x.bus === b.id); return { bus: b.id, name: b.name, level: d[b.id] ?? s?.level ?? 0, pre: s?.pre }; });
  };
  const busKey = computed(() => sends().map((s) => `${s.bus}${s.name ?? ""}`).join(""));
  const inserts = (): readonly EffectRef[] => (ent() ? ent()!.effects ?? [] : val(props.inserts) ?? []);
  const floor = props.floor ?? -60, ceiling = props.ceiling ?? 6;

  // ---- motion
  const calm = (): boolean => still(props.motion);
  const run = (name: "press" | "solo", el: Element, def: MixerMotion): void => {
    if (calm()) return;
    const m = props.motions?.[name] ?? def;
    if (m === false) return;
    if (typeof m === "function") { m(el); return; }
    play(el, m.frames, { duration: m.duration ?? 320, easing: m.easing ?? "back", fill: "none" });
  };
  const PRESS: MixerMotion = { frames: [{ transform: "scale(0.82)" }, { transform: "scale(1.08)", offset: 0.6 }, { transform: "scale(1)" }], duration: 340, easing: "out" };
  const PULSE: MixerMotion = { frames: [{ filter: "brightness(1)" }, { filter: "brightness(1.45) saturate(1.3)" }, { filter: "brightness(1)" }], duration: 520, easing: "in-out" };

  // ---- the parts
  let root!: HTMLElement;
  const toggle = (kind: "mute" | "solo" | "arm" | "limiter", short: () => string, label: () => string, on: () => boolean, flip: () => void): Element => {
    const b = h(IconButton, {
      class: `m-mixer-strip-toggle is-${kind}`, size: "sm", label, pressed: on,
      tabindex: "-1", onClick: (e: MouseEvent) => { flip(); run("press", e.currentTarget as Element, PRESS); },
    }, h("span", { class: "m-mixer-strip-letter", "aria-hidden": "true" }, short)) as HTMLElement;
    return b;
  };
  const flipMute = (): void => { const v = !untrack(muted); if (bound()) write({ muted: v }); props.onMuteChange?.(v); };
  const flipSolo = (): void => { const v = !untrack(solo); if (bound()) write({ solo: v }); props.onSoloChange?.(v); if (v) run("solo", root, PULSE); };
  const flipArm = (): void => { const v = !untrack(armed); if (bound()) write({ armed: v }); props.onArmChange?.(v); };
  const flipLim = (): void => { const v = !untrack(limiter); if (bound()) write({ limiter: v }); props.onLimiterChange?.(v); };
  const toggles = (): Element | null => {
    const list = [
      shown("mute") ? toggle("mute", () => L().muteShort ?? t`M`, () => L().mute ?? t`Mute`, muted, flipMute) : null,
      !isMaster && !isBus && shown("solo") ? toggle("solo", () => L().soloShort ?? t`S`, () => L().solo ?? t`Solo`, solo, flipSolo) : null,
      !isMaster && !isBus && shown("arm") ? toggle("arm", () => L().armShort ?? t`R`, () => L().arm ?? t`Record arm`, armed, flipArm) : null,
      isMaster ? toggle("limiter", () => t`L`, () => L().limiter ?? t`Limiter`, limiter, flipLim) : null,
    ].filter(Boolean) as HTMLElement[];
    if (!list.length) return null;
    list[0]!.setAttribute("tabindex", "0");
    // one Tab stop; arrows move between the toggles
    return h("div", {
      class: "m-mixer-strip-toggles", role: "toolbar", "aria-orientation": "horizontal",
      onKeyDown: (e: KeyboardEvent) => { roving(e, list, { horizontal: true }); },
      onFocusIn: (e: FocusEvent) => { for (const b of list) b.setAttribute("tabindex", b === e.target ? "0" : "-1"); },
    }, list);
  };

  // peak hold: the highest level since the last reset, in dB
  const peak = signal(0);
  const resetPeak = (): void => { peak.set(0); props.onPeakReset?.(); };
  let src: AudioSource | null = null;
  const tap = props.source ?? (bound() && props.engine && id() ? props.engine.meter(id()!) : null);
  if (tap) {
    src = isAudioSource(tap) ? tap : toAudioSource(tap);
    if (!src.active.peek()) void src.start();
    const s = src;
    onCleanup(s.onUpdate(() => { const v = s.peak(); if (v > peak.peek()) peak.set(v); }));
  } else {
    effect(() => { const l = val(props.level); const v = Math.max(0, ...(Array.isArray(l) ? l : [l ?? 0]).map(Number)); if (v > untrack(peak)) peak.set(v); });
  }
  const readout = (): unknown => h(Button, {
    class: () => cx("m-mixer-strip-readout", peak() >= 0.999 && "is-clip"), variant: "ghost", size: "sm",
    "aria-label": () => `${L().readout ?? t`Peak, press to reset`}: ${formatDb(toDb(peak()))}`, onClick: resetPeak,
  }, () => formatDb(toDb(peak()), false));

  const meter = (): unknown => h(LevelMeter, {
    class: "m-mixer-strip-meter", scale: "db", floor: -60, segments: 30, size: "sm", length: "100%", peakHold: 1200, clip: false,
    label: () => `${L().meter ?? t`Level`} ${name()}`, motion: () => !calm(),
    ...(src ? { source: src } : { value: () => val(props.level) ?? 0, channels: Array.isArray(untrack(() => val(props.level))) ? 2 : 1 }),
  });

  // fader: a vertical Slider in dB with a unity mark; double click → 0 dB
  const faderDb = (): number => clamp(toDb(volume()), floor, ceiling);
  const unity = `${((0 - floor) / (ceiling - floor)) * 100}%`;
  const setVol = (db: number, done: boolean): void => {
    const v = fromDb(db, floor);
    if (done) { undraft("volume"); if (bound()) write({ volume: v }); props.onVolumeCommit?.(v); return; }
    if (bound()) { draft.set({ ...untrack(draft), volume: v }); preview({ volume: v }); }
    props.onVolumeChange?.(v);
  };
  const fader = (): Element => h("div", {
    class: "m-mixer-strip-fader",
    onDblClick: () => { setVol(0, false); setVol(0, true); },
  },
  h(Slider, {
    min: floor, max: ceiling, step: 0.1, showValue: false,
    get "aria-label"() { return L().fader ?? t`Volume`; },
    get value() { return faderDb(); },
    valueText: (v: number) => formatDb(v <= floor ? -Infinity : v),
    track: h("span", { class: "m-mixer-strip-scale", "aria-hidden": "true" },
      h("span", { class: "m-mixer-strip-unity", style: { "--m-mixer-unity": unity } })),
    onChange: (v: number) => setVol(v, false), onCommit: (v: number) => setVol(v, true),
  }),
  h("span", { class: "m-mixer-strip-db", "aria-hidden": "true" }, () => formatDb(volume() > 0 ? toDb(volume()) : -Infinity, false)));

  const panText = (v: number): string => (Math.abs(v) < 0.005 ? L().center ?? t`C` : `${v < 0 ? L().left ?? t`L` : L().right ?? t`R`}${Math.round(Math.abs(v) * 100)}`);
  const setPan = (v: number, done: boolean): void => {
    const x = v / 100;
    if (done) { undraft("pan"); if (bound()) write({ pan: x }); props.onPanCommit?.(x); return; }
    if (bound()) { draft.set({ ...untrack(draft), pan: x }); preview({ pan: x }); }
    props.onPanChange?.(x);
  };
  const panKnob = (): unknown => h(Knob, {
    class: "m-mixer-strip-pan", size: "sm", min: -100, max: 100, step: 1, bipolar: true, default: 0, showValue: true,
    get "aria-label"() { return L().pan ?? t`Pan`; },
    get value() { return Math.round(pan() * 100); },
    get motion() { return calm() ? false : undefined; },
    format: (v: number) => panText(v / 100), valueText: (v: number) => panText(v / 100),
    onChange: (v: number) => setPan(v, false), onCommit: (v: number) => setPan(v, true),
  });

  const setSend = (bus: string, level: number, done: boolean): void => {
    if (bound() && !isMaster && !isBus) {
      const d = { ...(untrack(draft).sends ?? {}) };
      if (done) {
        delete d[bus];
        const own: Send[] = [...((untrack(entity) as Track | null)?.sends ?? [])];
        const i = own.findIndex((s) => s.bus === bus);
        if (i >= 0) own[i] = { ...own[i]!, level }; else own.push({ bus, level });
        draft.set({ ...untrack(draft), sends: d });
        write({ sends: own });
      } else { d[bus] = level; draft.set({ ...untrack(draft), sends: d }); preview({ sends: { [bus]: level } }); }
    }
    (done ? props.onSendCommit : props.onSendChange)?.(bus, level);
  };
  const sendKnobs = (): Element => h("div", { class: "m-mixer-strip-sends", role: "group", "aria-label": () => L().send ?? t`Sends` },
    // rebuilt only when the buses change (a level change moves the knob, it keeps its drag)
    () => { busKey(); return untrack(sends).map((s) => h(Knob, {
      class: "m-mixer-strip-send", size: "sm", min: 0, max: 100, step: 1, showValue: false, label: s.name ?? s.bus,
      get "aria-label"() { return `${L().send ?? t`Send`} ${s.name ?? s.bus}`; },
      get value() { return Math.round((sends().find((x) => x.bus === s.bus)?.level ?? 0) * 100); },
      get motion() { return calm() ? false : undefined; },
      valueText: (v: number) => formatDb(toDb(v / 100)),
      onChange: (v: number) => setSend(s.bus, v / 100, false), onCommit: (v: number) => setSend(s.bus, v / 100, true),
    })); });

  const bypass = (i: number, ref: EffectRef): void => {
    const v = !ref.bypass;
    if (bound()) write({ effects: inserts().map((r, k) => (k === i ? { ...r, bypass: v } : r)) });
    props.onInsertBypass?.(i, v);
  };
  const insertSlots = (): Element => h("ul", { class: "m-mixer-strip-inserts", "aria-label": () => L().inserts ?? t`Inserts` }, () => {
    const list = inserts(), n = Math.max(list.length + 1, props.insertSlots ?? 0);
    return Array.from({ length: n }, (_, i) => {
      const ref = list[i] ?? null;
      const label = ref ? (props.insertName ? props.insertName(ref) : ref.id) : null;
      return h("li", { class: cx("m-mixer-strip-slot", !ref && "is-empty", ref?.bypass && "is-bypassed") },
        h(Button, { class: "m-mixer-strip-slot-name", variant: "ghost", size: "sm", "aria-label": ref ? null : () => L().addInsert ?? t`Add effect`, onClick: () => props.onInsertClick?.(i, ref) }, label ?? "+"),
        ref ? h(IconButton, { class: "m-mixer-strip-bypass", size: "xs", label: () => `${L().bypass ?? t`Bypass`} ${label}`, pressed: !!ref.bypass, onClick: () => bypass(i, ref) },
          h("span", { class: "m-mixer-strip-led", "aria-hidden": "true" })) : null);
    });
  });

  root = h("div", {
    class: () => cx("m-mixer-strip", isMaster && "is-master", isBus && "is-bus", !isMaster && val(props.width) === "narrow" && "is-narrow", muted() && "is-muted", solo() && "is-solo", armed() && "is-armed", calm() && "is-still", val(props.class)),
    role: "group", "aria-label": () => (L().strip ? `${L().strip} ${name()}` : name()),
    style: () => ({ "--m-mixer-color": color() }),
  },
  () => (shown("name") ? h("div", { class: "m-mixer-strip-name", title: name }, h("span", { class: "m-mixer-strip-chip", "aria-hidden": "true" }), h("span", { class: "m-mixer-strip-title" }, name)) : null),
  () => (shown("inserts") ? insertSlots() : null),
  () => (!isMaster && !isBus && shown("sends") && busKey() ? untrack(sendKnobs) : null),
  () => (shown("pan") && !isMaster ? untrack(panKnob) : null),
  toggles,
  h("div", { class: "m-mixer-strip-body" },
    () => (shown("meter") ? untrack(meter) : null),
    () => (shown("fader") ? untrack(fader) : null)),
  () => (shown("readout") ? untrack(readout) : null)) as HTMLElement;
  return root;
}
