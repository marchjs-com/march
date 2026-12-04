// march/studio/ui-sounds: March's optional UI sound kit. Off by default, one switch for the whole app (remembered), the
// sounds synthesized at runtime (march/studio/sounds: nothing to download).
//   const ui = uiSounds({ volume: 0.5, kit: "soft" }); ui.enable()        // a settings switch calls this
//   playUi("success")                                                    // anywhere: a no-op while the kit is off
//   useUiSounds()                                                        // Button / IconButton clicks, Toggle changes sound
// The volume follows the AudioManager (march/managers/audio): its volume scales the kit, `muted` silences it. A hidden
// tab is silent. Reduced motion is no reason to be silent (sound is not motion). The AudioContext is made lazily, only
// once the page has had a user gesture (browsers refuse audio before that).
//
// Semantic pseudocode (docs/internal/semantic-map.md vocabulary):
//   STATE enabled (STORE local), volume, kit, gesture seen
//   LISTEN global event pointerdown, keydown (the first gesture, then released)
//   EXTEND Button onClick, IconButton onClick, Toggle onChange (intercept; removable, CLEANUP with the owner)
//   GUARD disabled, document hidden, AudioManager muted
import { signal, untrack, runWithOwner, type Accessor } from "../core/reactive.ts";
import { on, clamp } from "../core/util.ts";
import { owned } from "../ui/observe.ts";
import { persisted } from "../managers/storage/index.ts";
import { audio } from "../managers/audio/index.ts";
import { audioContext } from "../audio/index.ts";
import { intercept } from "../dom/extend.ts";
import { Button } from "../components/actions/button/index.ts";
import { IconButton } from "../components/actions/icon-button/index.ts";
import { Toggle } from "../components/forms/toggle/index.ts";
import { oneShot, type OneShotName, type OneShotOptions } from "./sounds.ts";

/** The UI sounds. @tr Arayüz sesleri. */
export type UiSoundName = "click" | "success" | "error" | "toggle" | "notify" | "pop";
/** Every UI sound. @tr Her arayüz sesi. */
export const UI_SOUNDS: readonly UiSoundName[] = ["click", "toggle", "pop", "success", "notify", "error"];
/** What a kit plays for each UI sound (false: silent). @tr Bir setin her arayüz sesi için çaldığı (false: sessiz). */
export type UiKit = { [K in UiSoundName]?: { sound: OneShotName; opts?: OneShotOptions | undefined } | false };
export type UiKitName = "soft" | "crisp" | "bubbly";
/** The built-in kits: soft (default, warm and low), crisp (short and bright), bubbly (round pops). @tr Yerleşik setler. */
export const UI_KITS: Record<UiKitName, UiKit> = {
  soft: {
    click: { sound: "click", opts: { brightness: 0.2, volume: 0.5 } }, toggle: { sound: "toggle", opts: { pitch: 700, volume: 0.5 } },
    pop: { sound: "pop", opts: { pitch: 440 } }, success: { sound: "success", opts: { pitch: 587, brightness: 0.3 } },
    notify: { sound: "notify", opts: { pitch: 784, brightness: 0.3 } }, error: { sound: "error", opts: { pitch: 165, brightness: 0.2 } },
  },
  crisp: {
    click: { sound: "tick", opts: { volume: 0.5 } }, toggle: { sound: "toggle", opts: { pitch: 1200, volume: 0.55 } },
    pop: { sound: "pop", opts: { pitch: 760, brightness: 0.9 } }, success: { sound: "success", opts: { pitch: 880, brightness: 0.8 } },
    notify: { sound: "notify", opts: { pitch: 1046, brightness: 0.8 } }, error: { sound: "error", opts: { pitch: 220, brightness: 0.6 } },
  },
  bubbly: {
    click: { sound: "pop", opts: { pitch: 620, volume: 0.45 } }, toggle: { sound: "pop", opts: { pitch: 520, volume: 0.6 } },
    pop: { sound: "pop", opts: { pitch: 380 } }, success: { sound: "success", opts: { pitch: 698 } },
    notify: { sound: "notify", opts: { pitch: 932 } }, error: { sound: "error", opts: { pitch: 196, brightness: 0.4 } },
  },
};

/** Options of uiSounds(). @tr uiSounds() seçenekleri. */
export interface UiSoundsOptions {
  /** Kit loudness 0–1 (default 0.5), multiplied by the AudioManager's volume. @tr Set ses düzeyi 0–1 (varsayılan 0,5), AudioManager'ın sesiyle çarpılır. */
  volume?: number | undefined;
  /** A built-in kit ("soft" default, "crisp", "bubbly") or your own. @tr Yerleşik bir set ya da kendi setin. */
  kit?: UiKitName | UiKit | undefined;
  /** Follow the AudioManager's volume and mute (default true). @tr AudioManager'ın ses düzeyine ve sessizine uy (varsayılan true). */
  manager?: boolean | undefined;
  /** Where the context comes from (default the shared march/audio context; tests pass a fake). @tr Bağlamın nereden geldiği. */
  context?: (() => BaseAudioContext | null) | undefined;
}
/** The UI sound kit. @tr Arayüz ses seti. */
export interface UiSounds {
  /** The global switch (reactive, remembered). @tr Genel anahtar (tepkisel, hatırlanır). */
  readonly enabled: Accessor<boolean>;
  readonly volume: Accessor<number>;
  enable(): void;
  disable(): void;
  /** Flip the switch, or set it. @tr Anahtarı çevir ya da ayarla. */
  toggle(on?: boolean): void;
  setVolume(v: number): void;
  setKit(kit: UiKitName | UiKit): void;
  /** Play a UI sound now (silent while off). Returns true when something played. @tr Bir arayüz sesini şimdi çal. */
  play(name: UiSoundName, o?: { on?: boolean | undefined }): boolean;
}

let enabled: ReturnType<typeof persisted<boolean>> | null = null;
const volume = signal(0.5);
let kit: UiKit = UI_KITS.soft, follow = true;
let makeCtx: () => BaseAudioContext | null = audioContext, ctx: BaseAudioContext | null = null;
let gesture = false, listening = false;
const lastPlayed = new Map<string, number>();

const switchOf = (): ReturnType<typeof persisted<boolean>> => enabled ?? (enabled = persisted("uiSounds", false));
// the first pointer or key press lets audio start (listeners outside any component: they live until that press)
function watchGesture(): void {
  if (listening || gesture) return;
  listening = true;
  runWithOwner(null, () => {
    const offs: (() => void)[] = [];
    const seen = (): void => { gesture = true; for (const off of offs) off(); };
    offs.push(on(document, "pointerdown", seen, { capture: true }), on(document, "keydown", seen, { capture: true }));
  });
}
const activated = (): boolean => gesture || !!(globalThis.navigator as { userActivation?: { hasBeenActive?: boolean } } | undefined)?.userActivation?.hasBeenActive;

const api: UiSounds = {
  get enabled() { return switchOf(); },
  volume,
  enable() { switchOf().set(true); watchGesture(); },
  disable() { switchOf().set(false); },
  toggle(v) { const s = switchOf(); s.set(v ?? !s.peek()); if (s.peek()) watchGesture(); },
  setVolume(v) { volume.set(clamp(v, 0, 1)); },
  setKit(k) { kit = typeof k === "string" ? UI_KITS[k] ?? UI_KITS.soft : k; },
  play(name, o = {}) {
    if (!switchOf().peek() || (typeof document !== "undefined" && document.hidden)) return false;
    let level = volume.peek();
    if (follow) { const a = audio(); if (untrack(a.muted)) return false; level *= untrack(a.volume); }
    const spec = kit[name];
    if (!spec || level <= 0) return false;
    if (!ctx) {
      if (!activated()) { watchGesture(); return false; }
      ctx = makeCtx();
      if (!ctx) return false;
    }
    if ((ctx as AudioContext).state === "suspended") void (ctx as AudioContext).resume?.();
    // one sound per name per 40 ms (a click that also toggles does not double)
    const now = ctx.currentTime, prev = lastPlayed.get(name);
    if (prev != null && now - prev < 0.04 && now >= prev) return false;
    lastPlayed.set(name, now);
    const opts = name === "toggle" && o.on != null ? { ...spec.opts, on: o.on } : spec.opts ?? {};
    oneShot(ctx, spec.sound, opts).play(0, { volume: level });
    return true;
  },
};

/**
 * The UI sound kit (one per app): `uiSounds({ volume, kit })` sets its options and returns it. Off until enabled.
 * @tr Arayüz ses seti (uygulama başına bir tane): seçeneklerini ayarlar ve döndürür. Açılana dek kapalı.
 */
export function uiSounds(o: UiSoundsOptions = {}): UiSounds {
  if (o.volume != null) api.setVolume(o.volume);
  if (o.kit != null) api.setKit(o.kit);
  if (o.manager != null) follow = o.manager;
  if (o.context) { makeCtx = o.context; ctx = null; }
  if (switchOf().peek()) watchGesture();
  return api;
}
/** Play a UI sound (a no-op while the kit is off). @tr Bir arayüz sesi çal (set kapalıyken hiçbir şey yapmaz). */
export const playUi = (name: UiSoundName, o?: { on?: boolean | undefined }): boolean => api.play(name, o);

/**
 * Sound for March's controls: Button and IconButton clicks ("click", or "toggle" for a pressed button), Toggle changes
 * ("toggle"). Installed through `intercept` (docs/core.md, Extensions); returns the remover (also run with the owner).
 * `<Button m:extend={false}>` opts one button out.
 * @tr March denetimlerine ses: Button / IconButton tıklamaları, Toggle değişimleri. `intercept` ile kurulur; kaldırıcıyı döndürür.
 */
export function useUiSounds(o: UiSoundsOptions = {}): () => void {
  uiSounds(o);
  const press = (next: (...a: unknown[]) => unknown, e: unknown, p: unknown): unknown => {
    const pressed = (p as { pressed?: unknown } | undefined)?.pressed;
    const v = typeof pressed === "function" ? (pressed as () => unknown)() : pressed;
    playUi(v == null ? "click" : "toggle", { on: !v });
    return next(e);
  };
  const offs = [
    intercept([Button, IconButton] as never, { name: "ui-sounds", on: { onClick: press as never } }),
    intercept(Toggle as never, { name: "ui-sounds-toggle", on: { onChange: ((next: (...a: unknown[]) => unknown, v: unknown) => { playUi("toggle", { on: !!v }); return next(v); }) as never } }),
  ];
  return owned(() => { for (const off of offs.splice(0)) off(); });
}
/** Forget the context (tests). @internal */
export const _resetUiSounds = (): void => { ctx = null; gesture = false; listening = false; lastPlayed.clear(); makeCtx = audioContext; follow = true; };
