// SpriteAnimation (march/animation): frame-by-frame animation from a sprite sheet (one image, frames in a grid): a
// mascot waving, a loading character, a game-like button, a product turning on the spot. The sheet is one <img> inside
// a window the size of a frame; each frame moves it with a transform (the compositor), on the motion clock, so global
// speed, "Stop all" and off-screen pausing apply. Loop, ping-pong or once; play always, while on screen, on hover or
// when you say; scrub to a frame with bind:frame.
//
// READ prop src, frameWidth, frameHeight, frames, columns, fps, mode, trigger, playing (bind), frame (bind), scale, pixelated, label, onEnd
// STATE frame, playing, direction (ping-pong), hovering
// DERIVE the frame's column and row → translate
// TIMER frame (onFrame on the motion clock)
// OBSERVE visible (trigger "visible", and no work off screen)
// ON hover-in / hover-out (trigger "hover")
// EMIT onEnd
// ROLE img (label)
import "./sprite-animation.css";
import { signal, computed, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { val, cx, clamp, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { model } from "../../../forms/util.ts";
import { whenVisible } from "../../../ui/observe.ts";
import { onFrame } from "../../../motion/engine/clock.ts";
import { still } from "../../../motion/engine/parts.ts";

export interface SpriteAnimationProps {
  /** The sprite sheet's address. @tr Sprite sayfasının adresi. */
  src: MaybeFn<string>;
  /** One frame's width in the sheet, px. @tr Sayfada bir karenin genişliği, px. */
  frameWidth: number;
  /** One frame's height in the sheet, px. @tr Sayfada bir karenin yüksekliği, px. */
  frameHeight: number;
  /** How many frames. @tr Kaç kare. */
  frames: number;
  /** Frames per row of the sheet (default all in one row). @tr Sayfanın bir sırasındaki kare sayısı (varsayılan hepsi tek sırada). */
  columns?: number | undefined;
  /** Frames per second (default 12). @tr Saniyedeki kare (varsayılan 12). */
  fps?: MaybeFn<number | undefined>;
  /** "loop" (default), "pingpong" (forth and back) or "once". @tr "loop" (varsayılan), "pingpong" (ileri ve geri) ya da "once". */
  mode?: MaybeFn<"loop" | "pingpong" | "once" | undefined>;
  /** When it plays: "visible" (default: while on screen), "hover", "always" or "manual" (`playing`). @tr Ne zaman oynar: "visible" (varsayılan: ekrandayken), "hover", "always" ya da "manual" (`playing`). */
  trigger?: "visible" | "hover" | "always" | "manual" | undefined;
  /** Playing (trigger "manual"); `bind:playing`. @tr Oynuyor (trigger "manual"); `bind:playing`. */
  playing?: MaybeFn<boolean | undefined>;
  /** Writes playing back (`bind:playing`). @tr Oynama durumunu geri yazar (`bind:playing`). */
  setPlaying?: ((v: boolean) => void) | undefined;
  /** The frame shown (0-based); `bind:frame`. @tr Gösterilen kare (0'dan); `bind:frame`. */
  frame?: MaybeFn<number | undefined>;
  /** Writes the frame back (`bind:frame`). @tr Kareyi geri yazar (`bind:frame`). */
  setFrame?: ((i: number) => void) | undefined;
  /** Display size per sheet pixel (default 1; 4 for pixel art). @tr Sayfa pikseli başına görüntü boyutu (varsayılan 1; piksel sanatı için 4). */
  scale?: MaybeFn<number | undefined>;
  /** Crisp pixels when scaled (pixel art). @tr Büyütünce keskin pikseller (piksel sanatı). */
  pixelated?: MaybeFn<boolean | undefined>;
  /** What it shows (else decoration). @tr Ne gösterdiği (yoksa süs). */
  label?: MaybeFn<string | undefined>;
  /** Called when a "once" run ends. @tr "once" oynatma bitince çağrılır. */
  onEnd?: Handler<[]> | undefined;
  /** false / "none": stays on its frame (reduced motion does the same unless trigger is "manual"). @tr false / "none": karesinde kalır (trigger "manual" değilse azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

/** `<SpriteAnimation src="/mascot.png" frameWidth={64} frameHeight={64} frames={8} fps={10} scale={2} label="Mascot waving" />` */
export function SpriteAnimation(props: SpriteAnimationProps): Element {
  const [frame, setFrame] = model<number>(props, 0, "frame");
  const [playingProp, setPlaying] = model<boolean>(props, false, "playing");
  const visible = signal(false), hovering = signal(false);
  const cols = (): number => Math.max(1, props.columns ?? props.frames);
  const rows = (): number => Math.ceil(props.frames / cols());
  const scale = (): number => val(props.scale) ?? 1;
  const trigger = props.trigger ?? "visible";
  const runs = computed(() => {
    if (trigger === "manual") return playingProp() && visible();
    if (still(props.motion)) return false;
    return trigger === "always" ? visible() : trigger === "hover" ? hovering() && visible() : visible();
  });
  const at = computed(() => { const i = clamp(Math.round(frame()), 0, props.frames - 1); return { x: (i % cols()) * props.frameWidth, y: Math.floor(i / cols()) * props.frameHeight }; });

  const img = h("img", {
    class: "m-sprite-sheet", src: () => val(props.src), alt: "", draggable: "false", decoding: "async",
    style: () => ({ inlineSize: `${cols() * props.frameWidth * scale()}px`, blockSize: `${rows() * props.frameHeight * scale()}px`, transform: `translate(${-at().x * scale()}px, ${-at().y * scale()}px)` }),
  }) as HTMLElement;
  const box = h("div", {
    class: () => cx("m-sprite", val(props.pixelated) && "is-pixelated", runs() && "is-playing", val(props.class)),
    style: () => ({ inlineSize: `${props.frameWidth * scale()}px`, blockSize: `${props.frameHeight * scale()}px` }),
    role: () => (val(props.label) ? "img" : null), "aria-label": () => val(props.label) ?? null, "aria-hidden": () => (val(props.label) ? null : "true"),
    onPointerEnter: () => hovering.set(true), onPointerLeave: () => hovering.set(false),
  }, img) as HTMLElement;
  whenVisible(box, (v) => visible.set(v));

  let dir = 1, acc = 0;
  effect(() => {
    if (!runs()) return;
    acc = 0;
    onCleanup(onFrame((_t, dt) => {
      acc += dt;
      const step = 1000 / Math.max(1, val(props.fps) ?? 12);
      if (acc < step) return;
      const n = Math.floor(acc / step);
      acc -= n * step;
      let i = untrack(frame);
      const mode = val(props.mode) ?? "loop", last = props.frames - 1;
      for (let k = 0; k < n; k++) {
        if (mode === "pingpong") { if (i + dir > last || i + dir < 0) dir = -dir; i += dir; }
        else if (i >= last) { if (mode === "once") { setPlaying(false); props.onEnd?.(); break; } i = 0; }
        else i++;
      }
      if (i !== untrack(frame)) setFrame(i);
    }));
  });
  // hover: back to the first frame when the pointer leaves
  effect(() => { if (trigger === "hover" && !hovering()) untrack(() => { if (frame() !== 0) setFrame(0); }); });
  return box;
}
