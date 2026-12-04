// PianoKeys (march/media): a playable keyboard. White and black keys with real proportions, note names and
// computer-key hints, velocity from where a key is pressed (nearer the front edge: louder), glissando (drag across the
// keys), several fingers at once, the computer keyboard (A W S E D … two rows, Z / X shift the octave, Space holds the
// sustain), highlighted notes (a scale, a chord, a tuner's note) and controlled `active` notes. It plays nothing itself:
// onNoteOn / onNoteOff go to a synth, a sampler, MIDI out. A keyboard is never mirrored in right-to-left text (low
// notes stay on the left, as on every real instrument).
//
// Semantic pseudocode (docs/internal/semantic-map.md):
//   READ prop from, to, noteLabels, keyHints, computerKeys, global, sustain, highlight, active, velocity, size, orientation, colors, motion, labels
//   DERIVE layout (white / black key geometry), base note of the computer keys, pressed notes
//   STATE pressed sources per note, sustained notes, octave shift, focused key
//   LOCK IF readonly|disabled
//   RENDER div (group), button per key, span glow, span hint, span name, live region
//   ROLE group                          ARIA label, pressed (per key), live (octave shift)
//   DRAG                                (track: press, glissando, one session per finger)
//   ON key Arrows|Home|End              FOCUS roving
//   ON key Enter|Space                  (plays the focused key)
//   ON key A W S E D F T G Y H U J K O L P ; ' Z X Space   (computer keys, while focused)
//   LISTEN global keydown, keyup, blur  (computer keys with `global`)
//   EMIT noteOn, noteOff
//   ANIMATE glow ripple                 RESPECT reduced-motion / motion off
//   TRANSLATE text                      MIRROR rtl (never: documented)
import "./piano-keys.css";
import { signal, computed, effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, clamp, on, type MaybeFn, type ClassProp } from "../../../core/util.ts";
import { locked, isActivateKey } from "../../../ui/behave.ts";
import { roving } from "../../../ui/focus.ts";
import { track } from "../../../behaviors/drag/index.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { colorAttr, type ColorToken } from "../../../theme/colors.ts";
import { midiToName, nameToMidi, isBlackKey as isBlack } from "../../../av/pitch.ts";

/** "C#4", "do#4", "60" → MIDI (no octave: 4); null when it is not a note. */
const parseNote = (s: number | string): number | null => { const n = typeof s === "number" ? Math.round(s) : nameToMidi(s, 4); return Number.isFinite(n) ? n : null; };
import tr from "./tr.ts";

messages("tr", tr);

/** One key of a keyboard layout: its note and where it lies (0–1 along the keyboard). @tr Klavye düzeninin bir tuşu. */
export interface PianoKey { note: number; black: boolean; at: number; width: number }
/** How deep the black keys reach (share of the key length). */
export const BLACK_DEPTH = 0.62;
// black keys sit a little off the white-key boundary, as on a real keyboard (in white-key widths)
const NUDGE: Record<number, number> = { 1: -0.08, 3: 0.08, 6: -0.1, 8: 0, 10: 0.1 };

/** Key geometry from `from` to `to` (a black end note widens to the next white key). @tr `from`–`to` arası tuş geometrisi. */
export function pianoLayout(from: number, to: number): { keys: PianoKey[]; whites: number; from: number; to: number } {
  let a = Math.round(Math.min(from, to)), b = Math.round(Math.max(from, to));
  if (isBlack(a)) a--;
  if (isBlack(b)) b++;
  let whites = 0;
  for (let n = a; n <= b; n++) if (!isBlack(n)) whites++;
  const W = Math.max(1, whites), keys: PianoKey[] = [];
  let wi = 0;
  for (let n = a; n <= b; n++) {
    if (isBlack(n)) { const c = wi + (NUDGE[((n % 12) + 12) % 12] ?? 0); keys.push({ note: n, black: true, at: (c - 0.3) / W, width: 0.6 / W }); }
    else { keys.push({ note: n, black: false, at: wi / W, width: 1 / W }); wi++; }
  }
  return { keys, whites: W, from: a, to: b };
}

/** The key under a point (x along the keyboard, y from the back edge, both 0–1) and the velocity it gives. @tr Bir noktanın altındaki tuş ve verdiği hız. */
export function keyAt(keys: readonly PianoKey[], x: number, y: number): { note: number; velocity: number } | null {
  const hit = (y < BLACK_DEPTH && keys.find((k) => k.black && x >= k.at && x <= k.at + k.width)) || keys.find((k) => !k.black && x >= k.at && x < k.at + k.width) || (x >= 1 ? [...keys].reverse().find((k) => !k.black) : null);
  if (!hit) return null;
  const depth = hit.black ? y / BLACK_DEPTH : y;
  return { note: hit.note, velocity: Math.round(clamp(0.25 + 0.75 * depth, 0.05, 1) * 100) / 100 };
}

/** Physical keys (KeyboardEvent.code) of the computer keyboard, from the base C upward. */
export const COMPUTER_KEYS = ["KeyA", "KeyW", "KeyS", "KeyE", "KeyD", "KeyF", "KeyT", "KeyG", "KeyY", "KeyH", "KeyU", "KeyJ", "KeyK", "KeyO", "KeyL", "KeyP", "Semicolon", "Quote"];
const codeOf = (e: KeyboardEvent): string => e.code || (/^[a-z]$/i.test(e.key) ? `Key${e.key.toUpperCase()}` : e.key === ";" ? "Semicolon" : e.key === "'" ? "Quote" : e.key === " " ? "Space" : "");
const hintOf = (code: string): string => (code.startsWith("Key") ? code.slice(3) : code === "Semicolon" ? ";" : "'");

type Highlight = readonly (number | string)[] | Readonly<Record<string, ColorToken | true>>;

export interface PianoKeysProps {
  /** Lowest note (number or "C3"; default C3 = 48). @tr En pes nota (sayı ya da "C3"; varsayılan C3 = 48). */
  from?: MaybeFn<number | string | undefined>;
  /** Highest note (default C5 = 72). @tr En tiz nota (varsayılan C5 = 72). */
  to?: MaybeFn<number | string | undefined>;
  /** A key went down (by pointer, keys or glissando): note 0–127, velocity 0–1. @tr Bir tuşa basıldı: nota 0–127, hız 0–1. */
  onNoteOn?: ((note: number, velocity: number) => void) | undefined;
  /** A key came up (after the sustain lets go, if held). @tr Bir tuş bırakıldı (sustain tutuyorsa o bırakınca). */
  onNoteOff?: ((note: number) => void) | undefined;
  /** Note names on the keys: "c" (default: only the Cs), true (every white key), false, or your own. @tr Tuşlardaki nota adları: "c" (varsayılan: yalnız Do'lar), true (her beyaz tuş), false ya da kendi işleviniz. */
  noteLabels?: boolean | "c" | ((note: number) => unknown) | undefined;
  /** Naming: "letters" (C D E, default) or "solfege" (Do Re Mi). @tr Ad biçimi: "letters" (C D E, varsayılan) ya da "solfege" (Do Re Mi). */
  nameStyle?: "letters" | "solfege" | undefined;
  /** Play with the computer keyboard (A W S E D…; Z / X octave; Space sustain) while the keyboard has focus. Default false. @tr Bilgisayar klavyesiyle çal (A W S E D…; Z / X oktav; Boşluk sürdürme), klavye odaktayken. Varsayılan false. */
  computerKeys?: boolean | undefined;
  /** Computer keys work anywhere on the page, not only while focused (not while typing in a field). @tr Bilgisayar tuşları yalnız odaktayken değil sayfanın her yerinde çalışır (bir alana yazarken değil). */
  global?: boolean | undefined;
  /** The computer-key letters on the keys (default true with `computerKeys`). @tr Tuşların üstündeki bilgisayar tuşu harfleri (`computerKeys` ile varsayılan true). */
  keyHints?: boolean | undefined;
  /** Sustain pedal held (released notes keep sounding until it lets go). @tr Sürdürme pedalı basılı (bırakılan notalar o bırakılana dek çalar). */
  sustain?: MaybeFn<boolean | undefined>;
  /** Marked notes: a list (accent colour) or { "C4": "brand-green", 64: true } (scales, chords, a tuner). @tr İşaretli notalar: liste (vurgu rengi) ya da { "C4": "brand-green", 64: true } (gamlar, akorlar, akort). */
  highlight?: MaybeFn<Highlight | null | undefined>;
  /** Notes shown pressed from outside (playback, MIDI in). @tr Dışarıdan basılı gösterilen notalar (çalma, MIDI girişi). */
  active?: MaybeFn<readonly number[] | null | undefined>;
  /** Velocity: "position" (default: from where the key is pressed) or a fixed 0–1. Keys give 0.8. @tr Hız: "position" (varsayılan: tuşa basılan yerden) ya da sabit 0–1. Klavye tuşları 0.8 verir. */
  velocity?: "position" | number | undefined;
  /** "sm", "md" (default) or "lg": the key length. @tr "sm", "md" (varsayılan) ya da "lg": tuş boyu. */
  size?: "sm" | "md" | "lg" | undefined;
  /** "horizontal" (default) or "vertical" (low notes at the bottom, as a piano roll). @tr "horizontal" (varsayılan) ya da "vertical" (pes notalar altta). */
  orientation?: "horizontal" | "vertical" | undefined;
  /** Colour of pressed keys: "accent" (default) or "rainbow" (a HADİ colour per note). @tr Basılı tuşların rengi: "accent" (varsayılan) ya da "rainbow" (notaya göre HADİ renkleri). */
  colors?: "accent" | "rainbow" | undefined;
  /** Theme colour (accent) of the keyboard. @tr Klavyenin tema rengi (vurgu). */
  color?: ColorToken | undefined;
  /** Motion: key depth and the glow ripple; false / "none": still. Reduced motion is respected. @tr Hareket: tuş derinliği ve parıltı halkası; false / "none": durgun. */
  motion?: MaybeFn<boolean | "none" | string | undefined>;
  /** Replace the press effect (called with the key, its note and velocity), or false for none. @tr Basma efektini değiştir (tuş, nota ve hızla çağrılır) ya da hiç yok için false. */
  pressMotion?: ((key: HTMLElement, note: number, velocity: number) => void) | false | undefined;
  /** No playing (shown dimmed). @tr Çalınamaz (soluk gösterilir). */
  disabled?: boolean | undefined;
  /** Shown but not playable. @tr Görünür ama çalınamaz. */
  readonly?: boolean | undefined;
  /** Own texts: `keyboard` (group name), `key(note, name)`, `octave(lowest name)` (spoken after Z / X). @tr Kendi metinleriniz: `keyboard`, `key(note, name)`, `octave(name)`. */
  labels?: { keyboard?: string | undefined; key?: ((note: number, name: string) => string) | undefined; octave?: ((name: string) => string) | undefined } | undefined;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

// the six HADİ colours in rainbow order: two semitones each
const RAINBOW: readonly ColorToken[] = ["brand-orange", "brand-gold", "brand-green", "brand-blue", "brand-purple", "brand-pink"];
const note = (v: number | string | undefined, d: number): number => (v == null ? d : parseNote(v) ?? d);

/** `<PianoKeys from="C3" to="C5" onNoteOn={(n, v) => synth.noteOn(n, v)} onNoteOff={(n) => synth.noteOff(n)} computerKeys />` */
export function PianoKeys(props: PianoKeysProps): Element {
  const layout = computed(() => pianoLayout(note(val(props.from), 48), note(val(props.to), 72)));
  const vertical = (): boolean => props.orientation === "vertical";
  const nm = (n: number, octave = true): string => midiToName(n, { names: props.nameStyle, octave });
  const keyName = (n: number): string => props.labels?.key?.(n, nm(n)) ?? nm(n);
  // the computer keys start at the lowest C of the range (Z / X move them by an octave)
  const shift = signal(0);
  const base = computed(() => { const f = layout().from; return f + ((12 - (f % 12)) % 12) + shift() * 12; });
  const hints = computed(() => {
    const m = new Map<number, string>();
    if (props.computerKeys && props.keyHints !== false) COMPUTER_KEYS.forEach((c, i) => m.set(base() + i, hintOf(c)));
    return m;
  });

  // pressed: the sources holding each note (a finger, a computer key, the focused key); sustained: released under the pedal
  const sources = new Map<number, Set<string>>();
  const pressed = signal<ReadonlySet<number>>(new Set());
  const sustained = signal<ReadonlySet<number>>(new Set());
  const pedal = signal(false);
  const sustainOn = (): boolean => !!val(props.sustain) || pedal();
  const activeSet = computed(() => new Set(val(props.active) ?? []));
  const marks = computed(() => {
    const hl = val(props.highlight), m = new Map<number, ColorToken | null>();
    if (Array.isArray(hl)) for (const x of hl as readonly (number | string)[]) { const n = parseNote(x); if (n != null) m.set(n, null); }
    else if (hl) for (const [k, c] of Object.entries(hl)) { const n = parseNote(k); if (n != null) m.set(n, c === true ? null : c); }
    return m;
  });
  const sync = (): void => { pressed.set(new Set([...sources.keys()])); };
  const keyEls = new Map<number, HTMLElement>();
  const ripple = (n: number, v: number): void => {
    const el = keyEls.get(n);
    if (!el || props.pressMotion === false || still(props.motion)) return;
    if (props.pressMotion) { props.pressMotion(el, n, v); return; }
    const glow = el.querySelector(".m-piano-key-glow");
    if (glow) play(glow, [{ opacity: 0.55 + 0.45 * v, transform: "scale(0.35)" }, { opacity: 0, transform: "scale(1.5)" }], { duration: 560, easing: "out", fill: "none" });
  };
  function press(n: number, src: string, v: number): void {
    if (locked(props) || n < 0 || n > 127) return;
    let set = sources.get(n);
    if (set?.has(src)) return;
    const fresh = !set;
    if (!set) sources.set(n, (set = new Set()));
    set.add(src);
    if (!fresh) return;
    if (untrack(sustained).has(n)) { const s = new Set(untrack(sustained)); s.delete(n); sustained.set(s); props.onNoteOff?.(n); }
    sync();
    props.onNoteOn?.(n, v);
    ripple(n, v);
  }
  function lift(n: number, src: string): void {
    const set = sources.get(n);
    if (!set?.delete(src) || set.size) return;
    sources.delete(n);
    sync();
    if (untrack(sustainOn)) sustained.set(new Set([...untrack(sustained), n]));
    else props.onNoteOff?.(n);
  }
  const liftAll = (prefix: string): void => { for (const [n, set] of [...sources]) for (const s of [...set]) if (s.startsWith(prefix)) lift(n, s); };
  // the pedal lets go: every sustained note that is not held again ends
  effect(() => {
    if (sustainOn()) return;
    const held = untrack(sustained);
    if (!held.size) return;
    sustained.set(new Set());
    for (const n of held) if (!sources.has(n)) props.onNoteOff?.(n);
  });

  // ------------------------------------------------------------------ keys
  const focusNote = signal<number | null>(null);
  const tabNote = (): number => { const f = focusNote(), l = layout(); return f != null && f >= l.from && f <= l.to ? f : Math.min(Math.max(base(), l.from), l.to); };
  const rainbow = (n: number): ColorToken => RAINBOW[Math.floor((((n % 12) + 12) % 12) / 2)]!;
  const label = (k: PianoKey): unknown => {
    const o = props.noteLabels ?? "c";
    if (o === false) return null;
    if (typeof o === "function") return o(k.note);
    if (k.black || (o === "c" && k.note % 12 !== 0)) return null;
    return nm(k.note, o === "c" || k.note % 12 === 0);
  };
  const bed = h("div", { class: "m-piano-keys-bed" }, () => {
    keyEls.clear();
    return layout().keys.map((k) => {
      const down = (): boolean => pressed().has(k.note) || activeSet().has(k.note);
      const mark = (): ColorToken | null | undefined => marks().get(k.note);
      const el = h("button", {
        type: "button", class: () => cx("m-piano-key", k.black ? "is-black" : "is-white", down() && "is-down", sustained().has(k.note) && "is-held", mark() !== undefined && "is-marked"),
        "data-note": String(k.note), "aria-label": () => keyName(k.note), "aria-pressed": () => (down() ? "true" : "false"),
        tabindex: () => (tabNote() === k.note ? "0" : "-1"), "aria-disabled": () => (props.disabled ? "true" : null),
        "data-m-color": () => colorAttr(mark() ?? (props.colors === "rainbow" ? rainbow(k.note) : null)),
        style: { "--m-pk-at": `${(k.at * 100).toFixed(4)}%`, "--m-pk-w": `${(k.width * 100).toFixed(4)}%` },
      },
      h("span", { class: "m-piano-key-glow", "aria-hidden": "true" }),
      h("span", { class: "m-piano-key-hint", "aria-hidden": "true" }, () => hints().get(k.note) ?? null),
      h("span", { class: "m-piano-key-name", "aria-hidden": "true" }, () => label(k))) as HTMLElement;
      keyEls.set(k.note, el);
      return el;
    });
  }) as HTMLElement;

  // pointer: one track session per finger; moving across the keys plays each one (glissando)
  const fingers = new Map<number, number>();
  const at = (p: { x: number; y: number }): { note: number; velocity: number } | null => {
    const hit = vertical() ? keyAt(untrack(layout).keys, 1 - p.y, p.x) : keyAt(untrack(layout).keys, p.x, p.y);
    if (hit && typeof props.velocity === "number") hit.velocity = clamp(props.velocity, 0, 1);
    return hit;
  };
  track(bed, {
    rtl: () => false,
    onStart: () => (locked(props) ? false : undefined),
    onMove: (p) => {
      const id = p.event.pointerId ?? 0, hit = at(p), cur = fingers.get(id);
      if (!hit || hit.note === cur) return;
      if (cur != null) lift(cur, `p${id}`);
      fingers.set(id, hit.note);
      focusNote.set(hit.note);
      press(hit.note, `p${id}`, hit.velocity);
    },
    onEnd: (p) => { const id = p.event.pointerId ?? 0, cur = fingers.get(id); fingers.delete(id); if (cur != null) lift(cur, `p${id}`); },
  });

  // ------------------------------------------------------------------ keyboard
  const live = signal("");
  const typing = (e: KeyboardEvent): boolean => { const el = e.target as HTMLElement | null; return !!el?.closest?.("input, textarea, select, [contenteditable='true'], [contenteditable='']"); };
  function computerDown(e: KeyboardEvent): boolean {
    if (!props.computerKeys || e.ctrlKey || e.metaKey || e.altKey) return false;
    const code = codeOf(e);
    if (code === "Space") { e.preventDefault(); pedal.set(true); return true; }
    if (code === "KeyZ" || code === "KeyX") {
      e.preventDefault();
      if (e.repeat) return true;
      const l = untrack(layout), next = untrack(shift) + (code === "KeyZ" ? -1 : 1), b = untrack(base) + (code === "KeyZ" ? -12 : 12);
      if (b + 17 < l.from || b > l.to) return true;
      liftAll("k");
      shift.set(next);
      live.set(props.labels?.octave?.(nm(b)) ?? t`Computer keys from ${nm(b)}`);
      return true;
    }
    const i = COMPUTER_KEYS.indexOf(code);
    if (i < 0) return false;
    e.preventDefault();
    if (!e.repeat) press(untrack(base) + i, `k${code}`, typeof props.velocity === "number" ? props.velocity : 0.8);
    return true;
  }
  function computerUp(e: KeyboardEvent): boolean {
    if (!props.computerKeys) return false;
    const code = codeOf(e);
    if (code === "Space") { pedal.set(false); return true; }
    const owned = [...sources].find(([, s]) => s.has(`k${code}`));
    if (owned) lift(owned[0], `k${code}`);
    return !!owned;
  }
  const keyOf = (e: Event): number | null => { const el = (e.target as Element | null)?.closest?.(".m-piano-key"); return el ? Number(el.getAttribute("data-note")) : null; };
  const onKeyDown = (e: KeyboardEvent): void => {
    const n = keyOf(e);
    if (n != null && isActivateKey(e) && !(props.computerKeys && e.key === " ")) {
      e.preventDefault();
      if (!e.repeat) press(n, "f", typeof props.velocity === "number" ? props.velocity : 0.8);
      return;
    }
    if (n != null) {
      const items = Array.from(bed.querySelectorAll<HTMLElement>(".m-piano-key"));
      const moved = roving(e, vertical() ? items.reverse() : items, { horizontal: !vertical(), wrap: false, rtl: false });
      if (moved) { focusNote.set(Number(moved.getAttribute("data-note"))); return; }
    }
    if (!props.global) computerDown(e);
  };
  const onKeyUp = (e: KeyboardEvent): void => {
    const n = keyOf(e);
    if (n != null && isActivateKey(e)) lift(n, "f");
    if (!props.global) computerUp(e);
  };
  if (props.global && typeof document !== "undefined") {
    on<KeyboardEvent>(document, "keydown", (e) => { if (!typing(e) && !e.defaultPrevented) computerDown(e); });
    on<KeyboardEvent>(document, "keyup", (e) => { computerUp(e); });
    on(globalThis as unknown as EventTarget, "blur", () => { liftAll("k"); pedal.set(false); });
  }

  const sizes = { sm: "7rem", md: "10rem", lg: "13rem" } as const;
  return h("div", {
    class: () => cx("m-piano-keys", vertical() && "is-vertical", props.disabled && "is-disabled", still(props.motion) && "is-still", val(props.class)),
    role: "group", dir: "ltr", "aria-label": () => props.labels?.keyboard ?? t`Piano keyboard`, "aria-disabled": () => (props.disabled ? "true" : null),
    "data-m-color": () => colorAttr(props.color),
    style: () => ({ "--m-pk-len": sizes[props.size ?? "md"] ?? sizes.md, "--m-pk-whites": String(layout().whites) }),
    onKeyDown, onKeyUp,
    onFocusIn: (e: FocusEvent) => { const n = keyOf(e); if (n != null) focusNote.set(n); },
    onFocusOut: (e: FocusEvent) => { const r = e.currentTarget as Element; if (!props.global && !r.contains(e.relatedTarget as Node | null)) { liftAll("k"); liftAll("f"); pedal.set(false); } },
  }, bed, h("span", { class: "m-sr-only", "aria-live": "polite" }, live)) as Element;
}
