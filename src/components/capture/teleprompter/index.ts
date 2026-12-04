// Teleprompter (march/capture): a script that scrolls by itself at reading speed past a reading line. Big type on a dark
// glass, the paragraph at the line lit, the rest dimmed; scene notes (`[like this]` lines) show as small cue pills the
// presenter sees but never reads out. Play / pause, speed, text size, mirror (for beam-splitter glass) and restart are
// its own controls; Space, ↑ / ↓, + / − and Home do the same. The scroll runs on the motion engine's clock as essential
// work (it is the content: it keeps going while decorative motion is paused), the lit paragraph glides only with motion
// on. Drag or wheel to set the place by hand.
//   STATE playing, offset, speed, size, mirror   READ prop text|speed|size|mirror|playing|cue|controls|labels
//   RENDER section ROLE region ARIA label        TIMER frame (onFrame essential) WHILE playing → offset += speed × dt
//   DRAG offset [draggable]  ON wheel offset     ON key Space|Arrows|+|-|Home   EMIT end AT the bottom
//   COMPOSE IconButton Slider                   MIRROR mirror (scaleX)          RESPECT reduced-motion (no glide)
//   OBSERVE size (the reading line, the end)    TRANSLATE labels                CLEANUP
import "./teleprompter.css";
import { signal, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t } from "../../../core/i18n.ts";
import { val, cx, clamp, setStyle, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { observeSize, owned } from "../../../ui/observe.ts";
import { labelWithKey } from "../../../ui/key-label.ts";
import { live } from "../../../forms/util.ts";
import { onFrame } from "../../../motion/engine/clock.ts";
import { still } from "../../../motion/engine/parts.ts";
import { draggable } from "../../../behaviors/drag/index.ts";
import { play as playIcon } from "../../../icons/glyphs/play.ts";
import { pause as pauseIcon } from "../../../icons/glyphs/pause.ts";
import { rotateCcw } from "../../../icons/glyphs/rotateCcw.ts";
import { flipHorizontal } from "../../../icons/glyphs/flipHorizontal.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Slider } from "../../forms/slider/index.ts";
import tr from "./tr.ts";
import { messages } from "../../../core/i18n.ts";

messages("tr", tr);

/** All texts (defaults translated). @tr Tüm metinler (varsayılanlar çevrilir). */
export interface TeleprompterLabels {
  region?: string; play?: string; pause?: string; restart?: string; mirror?: string; speed?: string; size?: string; end?: string;
}

export interface TeleprompterProps {
  /** The script: paragraphs split by blank lines; a line in [brackets] is a scene note (shown, not read). @tr Metin: boş satırla ayrılan paragraflar; [köşeli parantez] içindeki satır sahne notudur (görünür, okunmaz). */
  text: MaybeFn<string>;
  /** Scroll speed in lines per second (0.2–4). Default 1. @tr Kaydırma hızı, saniyede satır (0,2–4). Varsayılan 1. */
  speed?: MaybeFn<number | undefined>;
  /** The speed was changed (slider, ↑ / ↓). @tr Hız değişti (kaydırıcı, ↑ / ↓). */
  onSpeedChange?: ((speed: number) => void) | undefined;
  /** Text size in rem (1.25–4). Default 2.25. @tr Yazı boyutu, rem (1,25–4). Varsayılan 2,25. */
  size?: MaybeFn<number | undefined>;
  /** Mirror the text left–right (for beam-splitter glass). Default false. @tr Metni soldan sağa aynala (yarı geçirgen cam için). Varsayılan false. */
  mirror?: MaybeFn<boolean | undefined>;
  /** Playing (controlled with onPlayingChange; else its own, starting here). Default false. @tr Oynuyor (onPlayingChange ile denetimli; yoksa kendi durumu, buradan başlar). Varsayılan false. */
  playing?: MaybeFn<boolean | undefined>;
  /** Play / pause changed. @tr Oynat / duraklat değişti. */
  onPlayingChange?: ((playing: boolean) => void) | undefined;
  /** The end of the script reached the reading line. @tr Metnin sonu okuma çizgisine geldi. */
  onEnd?: (() => void) | undefined;
  /** Where the reading line sits, 0–1 of the height. Default 0.33. @tr Okuma çizgisinin yeri, yüksekliğin 0–1'i. Varsayılan 0,33. */
  cue?: MaybeFn<number | undefined>;
  /** The reading line's arrows: true (default), false, or your own node. @tr Okuma çizgisinin okları: true (varsayılan), false ya da kendi düğümün. */
  marker?: boolean | Node | undefined;
  /** The control bar: true (default), false, or your own node. @tr Denetim çubuğu: true (varsayılan), false ya da kendi düğümün. */
  controls?: boolean | Node | undefined;
  /** Keyboard keys (Space, ↑ / ↓, + / −, Home). Default true. @tr Klavye tuşları (Boşluk, ↑ / ↓, + / −, Home). Varsayılan true. */
  keys?: boolean | undefined;
  /** false / "none": the lit paragraph changes without a glide (the scroll itself always runs). @tr false / "none": parlayan paragraf kaymadan değişir (kaydırmanın kendisi hep çalışır). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: TeleprompterLabels | undefined;
  /** Extra class on the root. @tr Köke eklenen sınıf. */
  class?: ClassProp;
}

/** One block of a script. @tr Bir metnin tek bloğu. */
export interface ScriptBlock { kind: "text" | "note"; text: string }

/** Split a script into paragraphs and scene notes ([bracketed] lines). @tr Bir metni paragraflara ve sahne notlarına ([köşeli parantezli] satırlar) ayır. */
export function parseScript(text: string): ScriptBlock[] {
  const out: ScriptBlock[] = [];
  for (const para of text.replace(/\r\n?/g, "\n").split(/\n\s*\n/)) {
    let buf: string[] = [];
    const flush = (): void => { if (buf.length) out.push({ kind: "text", text: buf.join(" ") }); buf = []; };
    for (const raw of para.split("\n")) {
      const line = raw.trim();
      if (!line) continue;
      const note = /^\[(.+)\]$/.exec(line);
      if (note) { flush(); out.push({ kind: "note", text: note[1]!.trim() }); } else buf.push(line);
    }
    flush();
  }
  return out;
}

/** `<Teleprompter text={script} speed={1.2} />`, `<Teleprompter text={$script} bind:playing={$on} mirror onEnd={done} />` */
export function Teleprompter(props: TeleprompterProps): Element {
  const L = (): TeleprompterLabels => props.labels ?? {};
  const ownPlaying = signal(untrack(() => !!val(props.playing)));
  const playing = (): boolean => (props.playing != null && props.onPlayingChange ? !!val(props.playing) : ownPlaying());
  const setPlaying = (on: boolean): void => { ownPlaying.set(on); props.onPlayingChange?.(on); };
  effect(() => { if (props.playing != null) ownPlaying.set(!!val(props.playing)); });
  const ownSpeed = signal(untrack(() => val(props.speed)) ?? 1);
  effect(() => { const s = val(props.speed); if (s != null) ownSpeed.set(s); });
  const speed = (): number => clamp(ownSpeed(), 0.2, 4);
  const setSpeed = (s: number): void => { const v = Math.round(clamp(s, 0.2, 4) * 10) / 10; ownSpeed.set(v); props.onSpeedChange?.(v); };
  const ownSize = signal(untrack(() => val(props.size)) ?? 2.25);
  effect(() => { const s = val(props.size); if (s != null) ownSize.set(s); });
  const size = (): number => clamp(ownSize(), 1.25, 4);
  const ownMirror = signal(untrack(() => !!val(props.mirror)));
  effect(() => { ownMirror.set(!!val(props.mirror)); });
  const blocks = (): ScriptBlock[] => parseScript(val(props.text) ?? "");
  const cue = (): number => clamp(val(props.cue) ?? 0.33, 0.1, 0.9);

  const offset = signal(0), lit = signal(0), boxH = signal(0), ended = signal(false);
  let root!: HTMLElement, scroller!: HTMLElement, body!: HTMLElement;
  const maxOffset = (): number => Math.max(0, (body?.scrollHeight ?? 0) - boxH() * cue() - 8);
  const lineHeight = (): number => size() * 16 * 1.45;
  const place = (y: number): void => {
    const v = clamp(y, -boxH() * cue(), maxOffset());
    offset.set(v);
    // the paragraph at the reading line lights up
    const at = v + boxH() * cue();
    const kids = [...(body?.children ?? [])] as HTMLElement[];
    let i = kids.findIndex((k) => k.offsetTop + k.offsetHeight > at);
    if (i < 0) i = kids.length - 1;
    lit.set(Math.max(0, i));
    if (v >= maxOffset() && maxOffset() > 0) { if (!ended.peek()) { ended.set(true); if (playing()) setPlaying(false); props.onEnd?.(); } }
    else ended.set(false);
  };
  const restart = (): void => { place(-boxH() * cue() * 0.4); };

  // the scroll: essential (the script is the content), real time, only while playing
  effect(() => {
    if (!playing()) return;
    if (ended.peek()) restart();
    const stop = onFrame((_t, dt) => place(offset.peek() + (speed() * lineHeight() * Math.min(dt, 100)) / 1000), { phase: "update", essential: true });
    onCleanup(stop);
  });
  effect(() => { if (!scroller) return; setStyle(scroller, { transform: `translateY(${-offset()}px)` }); });
  effect(() => { if (root) setStyle(root, { "--m-tp-size": `${size()}rem`, "--m-tp-cue": String(cue()) }); });
  // a new script starts at the top
  effect(() => { blocks(); untrack(() => queueMicrotask(restart)); });

  const toggle = (): void => setPlaying(!playing());
  const key = (e: KeyboardEvent): void => {
    if (props.keys === false || e.ctrlKey || e.metaKey || e.altKey || (e.target as Element).closest("input, textarea, [role=slider]")) return;
    const k = e.key;
    if (k === " ") { if ((e.target as Element).closest("button")) return; e.preventDefault(); toggle(); }
    else if (k === "ArrowUp") { e.preventDefault(); setSpeed(speed() + 0.1); }
    else if (k === "ArrowDown") { e.preventDefault(); setSpeed(speed() - 0.1); }
    else if (k === "+" || k === "=") { e.preventDefault(); ownSize.set(clamp(size() + 0.25, 1.25, 4)); }
    else if (k === "-") { e.preventDefault(); ownSize.set(clamp(size() - 0.25, 1.25, 4)); }
    else if (k === "Home") { e.preventDefault(); restart(); }
    else if (k === "PageDown") { e.preventDefault(); place(offset() + boxH() * 0.6); }
    else if (k === "PageUp") { e.preventDefault(); place(offset() - boxH() * 0.6); }
  };
  const wheel = (e: WheelEvent): void => { e.preventDefault(); place(offset() + e.deltaY); };

  const tip = (label: string, combo: string): string => labelWithKey(label, props.keys === false ? null : combo);
  const bar = (): unknown => {
    if (props.controls === false) return null;
    if (props.controls instanceof Node) return props.controls;
    return h("div", { class: "m-tp-bar", role: "toolbar", "aria-label": () => L().region ?? t`Teleprompter` },
      h(IconButton, { class: "m-tp-play", variant: "solid", shape: "round", icon: () => (playing() ? pauseIcon : playIcon),
        label: () => (playing() ? tip(L().pause ?? t`Pause`, "Space") : tip(L().play ?? t`Play`, "Space")), pressed: playing, onClick: toggle }),
      h(IconButton, { class: "m-tp-restart", icon: rotateCcw, label: tip(L().restart ?? t`Back to the start`, "Home"), onClick: restart }),
      h("label", { class: "m-tp-field" }, h("span", { class: "m-tp-field-label" }, () => L().speed ?? t`Speed`),
        h(Slider, { class: "m-tp-speed", min: 0.2, max: 4, step: 0.1, value: live(speed), onChange: (v: number | null) => setSpeed(v ?? 1), format: (v: number) => `${v.toFixed(1)}×`, "aria-label": L().speed ?? t`Speed` })),
      h("label", { class: "m-tp-field" }, h("span", { class: "m-tp-field-label" }, () => L().size ?? t`Text size`),
        h(Slider, { class: "m-tp-size", min: 1.25, max: 4, step: 0.25, value: live(size), onChange: (v: number | null) => ownSize.set(v ?? 2.25), showValue: false, "aria-label": L().size ?? t`Text size` })),
      h(IconButton, { class: "m-tp-mirror", icon: flipHorizontal, label: L().mirror ?? t`Mirror`, pressed: ownMirror, onClick: () => ownMirror.set(!ownMirror()) }));
  };

  return h("section", {
    class: () => cx("m-tp", playing() && "is-playing", ownMirror() && "is-mirrored", ended() && "is-end", still(props.motion) && "is-still", val(props.class)),
    "aria-label": () => L().region ?? t`Teleprompter`, tabindex: 0, onKeyDown: key,
    ref: (x: HTMLElement) => { root = x; },
  },
  h("div", { class: "m-tp-view", onWheel: wheel,
    ref: (x: HTMLElement) => {
      observeSize(x, (s) => { boxH.set(s.height); place(offset.peek()); });
      let from = 0;
      owned(draggable(x, { threshold: 4, onStart: () => { from = offset.peek(); }, onMove: (p) => place(from - p.dy) }));
    } },
  h("div", { class: "m-tp-scroll", ref: (x: HTMLElement) => { scroller = x; } },
    h("div", { class: "m-tp-body", ref: (x: HTMLElement) => { body = x; } },
      () => blocks().map((b, i) => (b.kind === "note"
        ? h("p", { class: () => cx("m-tp-note", lit() === i && "is-lit") }, h("span", { class: "m-tp-note-pill" }, b.text))
        : h("p", { class: () => cx("m-tp-para", lit() === i && "is-lit", lit() > i && "is-read") }, b.text))))),
  props.marker === false ? null : props.marker instanceof Node ? props.marker
    : h("div", { class: "m-tp-marker", "aria-hidden": "true" }, h("i", { class: "m-tp-arrow is-start" }), h("i", { class: "m-tp-line" }), h("i", { class: "m-tp-arrow is-end" })),
  h("div", { class: "m-tp-fade", "aria-hidden": "true" })),
  bar,
  h("p", { class: "m-sr-only", "aria-live": "polite" }, () => (ended() ? L().end ?? t`End of the script` : "")));
}
