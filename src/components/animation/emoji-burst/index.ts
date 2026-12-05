// EmojiBurst (march/animation): a handful of emoji or stickers that burst out of something: a like, a "sent", a level
// up, a birthday message. It wraps its child and bursts when the child is pressed (or each time `burst` changes);
// emojiBurst(element) does it from code. Each piece flies on its own arc (spread, height, gravity, spin), grows, then
// shrinks and fades; they live in the fx layer above everything (never inside your layout) and clean themselves up.
// Decoration only: reduced motion skips it, and the child's own action is never delayed.
//
// READ prop emoji, stickers, count, spread, distance, gravity, duration, size, trigger, burst, haptic, motion, children
// ON press (trigger "press") on the wrapper; REACT burst → burst again
// PORTAL fx layer (fixed, above the page)
// ANIMATE one keyframed arc per piece (play: WAAPI on the engine's clock), staggered a little
// RESPECT reduced-motion (no pieces)
import "./emoji-burst.css";
import { effect } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { openLayer } from "../../../dom/portal.ts";
import { val, cx, clamp, type MaybeFn, type ClassProp } from "../../../core/util.ts";
import { haptic as buzz } from "../../../behaviors/haptic/index.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";

/** How a burst looks. @tr Bir patlamanın görünüşü. */
export interface BurstOptions {
  /** The emoji to throw (picked in turn; default 🎉 ✨ 💖 ⭐). */
  emoji?: readonly string[] | undefined;
  /** Sticker images (addresses) thrown with or instead of the emoji. */
  stickers?: readonly string[] | undefined;
  /** Pieces (default 14). */
  count?: number | undefined;
  /** Degrees of the fan, centred upwards (default 120; 360 all round). */
  spread?: number | undefined;
  /** How far they fly, px (default 110). */
  distance?: number | undefined;
  /** How much they fall at the end, px (default 60). */
  gravity?: number | undefined;
  /** ms (default 1100). */
  duration?: number | undefined;
  /** Piece size, px (default 26). */
  size?: number | undefined;
  /** false / "none": no burst (reduced motion does the same). */
  motion?: boolean | "none" | undefined;
}

let seed = 1;
const rand = (): number => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

/** Bursts emoji / stickers out of an element (its centre) or a point; resolves when the last piece is gone. @tr Bir öğeden (merkezinden) ya da bir noktadan emoji / çıkartma patlatır; son parça gidince çözülür. */
export function emojiBurst(from: Element | { x: number; y: number }, o: BurstOptions = {}): Promise<void> {
  if (still(o.motion) || !globalThis.document) return Promise.resolve();
  let x: number, y: number;
  if ("getBoundingClientRect" in from) { const r = from.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + r.height / 2; }
  else ({ x, y } = from);
  const emoji = o.emoji?.length ? o.emoji : ["🎉", "✨", "💖", "⭐"], stickers = o.stickers ?? [];
  const count = clamp(o.count ?? 14, 1, 60), spread = (o.spread ?? 120) * Math.PI / 180, dist = o.distance ?? 110, fall = o.gravity ?? 60, dur = o.duration ?? 1100, size = o.size ?? 26;
  const root = h("div", { class: "m-eburst-layer", "aria-hidden": "true", style: { insetInlineStart: "0", insetBlockStart: "0", transform: `translate(${x}px, ${y}px)` } }) as HTMLElement;
  const close = openLayer("fx", root);
  const runs: Promise<unknown>[] = [];
  for (let i = 0; i < count; i++) {
    const useSticker = stickers.length && (!o.emoji?.length || i % 2 === 1);
    const piece = (useSticker
      ? h("img", { class: "m-eburst-piece is-sticker", src: stickers[i % stickers.length], alt: "", style: { inlineSize: `${size * 1.4}px`, blockSize: `${size * 1.4}px` } })
      : h("span", { class: "m-eburst-piece", style: { fontSize: `${size}px` } }, emoji[i % emoji.length])) as HTMLElement;
    root.append(piece);
    const a = -Math.PI / 2 + (rand() - 0.5) * spread, d = dist * (0.55 + rand() * 0.6);
    const dx = Math.cos(a) * d, dy = Math.sin(a) * d, spin = (rand() - 0.5) * 140, s = 0.75 + rand() * 0.6;
    const at = (t: number): string => `translate(-50%, -50%) translate(${(dx * t).toFixed(1)}px, ${(dy * t + fall * t * t).toFixed(1)}px) rotate(${(spin * t).toFixed(1)}deg) scale(${(t < 0.25 ? 0.3 + (s - 0.3) * (t / 0.25) : s * (1 - Math.max(0, t - 0.7) / 0.6)).toFixed(3)})`;
    runs.push(play(piece, [
      { transform: at(0), opacity: 0 }, { transform: at(0.25), opacity: 1, offset: 0.2 }, { transform: at(0.55), opacity: 1, offset: 0.5 },
      { transform: at(0.8), opacity: 0.9, offset: 0.78 }, { transform: at(1), opacity: 0 },
    ], { duration: dur * (0.85 + rand() * 0.3), delay: Math.min(i, 12) * 14, easing: "out", fill: "both" }).finished);
  }
  return Promise.allSettled(runs).then(() => { close(); });
}

export interface EmojiBurstProps {
  /** The emoji to throw (default 🎉 ✨ 💖 ⭐). @tr Atılan emojiler (varsayılan 🎉 ✨ 💖 ⭐). */
  emoji?: MaybeFn<readonly string[] | undefined>;
  /** Sticker images (addresses) thrown too. @tr Ayrıca atılan çıkartma görselleri (adresler). */
  stickers?: MaybeFn<readonly string[] | undefined>;
  /** Pieces (default 14). @tr Parça sayısı (varsayılan 14). */
  count?: MaybeFn<number | undefined>;
  /** Degrees of the fan (default 120; 360 all round). @tr Yelpazenin açısı (varsayılan 120; 360 her yöne). */
  spread?: MaybeFn<number | undefined>;
  /** How far they fly, px (default 110). @tr Ne kadar uzağa uçtukları, px (varsayılan 110). */
  distance?: MaybeFn<number | undefined>;
  /** How much they fall, px (default 60). @tr Ne kadar düştükleri, px (varsayılan 60). */
  gravity?: MaybeFn<number | undefined>;
  /** ms (default 1100). @tr ms (varsayılan 1100). */
  duration?: MaybeFn<number | undefined>;
  /** Piece size, px (default 26). @tr Parça boyutu, px (varsayılan 26). */
  size?: MaybeFn<number | undefined>;
  /** "press" (default: when the child is pressed) or "manual" (only `burst`). @tr "press" (varsayılan: çocuğa basılınca) ya da "manual" (yalnız `burst`). */
  trigger?: "press" | "manual" | undefined;
  /** Bursts each time this value changes (a counter). @tr Bu değer her değiştiğinde patlar (bir sayaç). */
  burst?: MaybeFn<unknown>;
  /** A light buzz with each burst (default true). @tr Her patlamada hafif titreşim (varsayılan true). */
  haptic?: boolean | undefined;
  /** false / "none": no burst (reduced motion does the same). @tr false / "none": patlama yok (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** What it bursts out of (a button, an avatar). @tr Neyin içinden patladığı (bir düğme, bir avatar). */
  children?: unknown;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

/** `<EmojiBurst emoji={["❤️", "💕"]}><LikeButton /></EmojiBurst>` */
export function EmojiBurst(props: EmojiBurstProps): Element {
  const opts = (): BurstOptions => ({ emoji: val(props.emoji), stickers: val(props.stickers), count: val(props.count), spread: val(props.spread), distance: val(props.distance), gravity: val(props.gravity), duration: val(props.duration), size: val(props.size), motion: val(props.motion) });
  let box!: HTMLElement;
  const go = (): void => { if (still(val(props.motion))) return; if (props.haptic !== false) buzz("light"); void emojiBurst(box, opts()); };
  box = h("span", { class: () => cx("m-eburst", val(props.class)), onClick: () => { if ((props.trigger ?? "press") === "press") go(); } }, props.children) as HTMLElement;
  let first = true;
  effect(() => { val(props.burst); if (first) { first = false; return; } go(); });
  return box;
}
