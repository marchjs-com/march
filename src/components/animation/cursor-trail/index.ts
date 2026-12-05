// CursorTrail (march/animation): a playful trail that follows the pointer over an area (or the whole page): dots in
// the HADİ colours, a ribbon line, or emoji. The head chases the pointer and every piece chases the one before it, on
// the motion clock (one onFrame, transforms only). It sleeps when the pointer is still or away, never shows for touch
// (no cursor there) and is off under reduced motion: decoration only, never on content people work with.
//
// READ prop kind, count, colors, emoji, size, follow, page, children, motion
// STATE active (the pointer is over the area), pointer position
// ON move / hover-out on the area (page: LISTEN document pointermove)
// TIMER frame (onFrame while active and moving), stops when settled
// RENDER dots / emoji (transform), a polyline for the line
import "./cursor-trail.css";
import { signal, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { Portal } from "../../../dom/portal.ts";
import { val, cx, on, clamp, type MaybeFn, type ClassProp } from "../../../core/util.ts";
import { onFrame } from "../../../motion/engine/clock.ts";
import { still } from "../../../motion/engine/parts.ts";
import type { ColorToken } from "../../../theme/colors.ts";

export interface CursorTrailProps {
  /** "dots" (default), "line" (a ribbon) or "emoji". @tr "dots" (varsayılan), "line" (bir şerit) ya da "emoji". */
  kind?: MaybeFn<"dots" | "line" | "emoji" | undefined>;
  /** Pieces in the trail (default 12). @tr İzdeki parça sayısı (varsayılan 12). */
  count?: MaybeFn<number | undefined>;
  /** "brand" (default: the four HADİ colours in turn) or your colour tokens. @tr "brand" (varsayılan: sırayla dört HADİ rengi) ya da kendi renk belirteçlerin. */
  colors?: MaybeFn<"brand" | readonly ColorToken[] | undefined>;
  /** The emoji used by kind "emoji" (default ✨ 💫 ⭐). @tr "emoji" türünün kullandığı emojiler (varsayılan ✨ 💫 ⭐). */
  emoji?: MaybeFn<readonly string[] | undefined>;
  /** The head's size in px (default 14). @tr Baş parçanın boyutu, px (varsayılan 14). */
  size?: MaybeFn<number | undefined>;
  /** How fast each piece catches up, 0.05–0.9 (default 0.35: higher is tighter). @tr Her parçanın ne hızla yetiştiği, 0.05–0.9 (varsayılan 0.35: yüksek daha sıkı). */
  follow?: MaybeFn<number | undefined>;
  /** Over the whole page instead of its children's area. @tr Çocuklarının alanı yerine tüm sayfada. */
  page?: boolean | undefined;
  /** false / "none": no trail (reduced motion does the same). @tr false / "none": iz yok (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** The area the trail plays over. @tr İzin üzerinde oynadığı alan. */
  children?: unknown;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

const BRAND: readonly ColorToken[] = ["brand-orange", "brand-blue", "brand-green", "brand-purple"];

/** `<CursorTrail kind="dots"><Hero /></CursorTrail>`, `<CursorTrail page kind="emoji" emoji={["🎉", "✨"]} />` */
export function CursorTrail(props: CursorTrailProps): Element {
  const active = signal(false), moving = signal(false);
  const off = (): boolean => still(props.motion);
  let px = 0, py = 0, layer!: HTMLElement, area!: HTMLElement;
  let pts: { x: number; y: number }[] = [];
  const n = (): number => clamp(val(props.count) ?? 12, 2, 40);
  const pieces = (): unknown => {
    const kind = val(props.kind) ?? "dots", count = n(), size = val(props.size) ?? 14;
    const colors = val(props.colors), list = colors === "brand" || !colors ? BRAND : colors, emoji = val(props.emoji) ?? ["✨", "💫", "⭐"];
    if (kind === "line") return h("svg", { class: "m-trail-line" }, h("polyline", { class: "m-trail-poly", "stroke-width": String(Math.max(2, size / 3)) }));
    return Array.from({ length: count }, (_, i) => {
      const s = Math.max(3, size * (1 - (i / count) * 0.75));
      return h("span", { class: cx("m-trail-dot", kind === "emoji" && "is-emoji"), "data-m-color": kind === "emoji" ? null : list[i % list.length] ?? null,
        style: { inlineSize: `${s}px`, blockSize: `${s}px`, fontSize: `${s}px`, opacity: String(1 - i / count) } }, kind === "emoji" ? emoji[i % emoji.length] ?? "✨" : null);
    });
  };
  layer = h("div", { class: () => cx("m-trail-layer", props.page && "is-page", active() && "is-active"), "aria-hidden": "true" }, () => (off() ? null : pieces())) as HTMLElement;

  const point = (e: PointerEvent): void => {
    if (e.pointerType === "touch" || off()) { active.set(false); return; }
    const r = props.page ? { left: 0, top: 0 } : area.getBoundingClientRect();
    px = e.clientX - r.left; py = e.clientY - r.top;
    if (!untrack(active)) { pts = Array.from({ length: n() }, () => ({ x: px, y: py })); active.set(true); }
    moving.set(true);
  };
  // one frame loop while there is something to move; it stops when the trail has caught up
  effect(() => {
    if (!active() || !moving() || off()) return;
    // the pieces once per run, not per frame
    const poly = layer.querySelector("polyline"), dots = Array.from(layer.querySelectorAll<HTMLElement>(".m-trail-dot"));
    onCleanup(onFrame(() => {
      const k = clamp(val(props.follow) ?? 0.35, 0.05, 0.9);
      let lead = { x: px, y: py }, settled = true;
      for (const p of pts) {
        const dx = lead.x - p.x, dy = lead.y - p.y;
        p.x += dx * k; p.y += dy * k;
        if (Math.abs(dx) > 0.3 || Math.abs(dy) > 0.3) settled = false;
        lead = p;
      }
      if (poly) poly.setAttribute("points", pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" "));
      else for (let i = 0; i < dots.length; i++) { const p = pts[i]; if (p) dots[i]!.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -50%)`; }
      if (settled) moving.set(false);
    }));
  });
  if (props.page) {
    onCleanup(on<PointerEvent>(globalThis.document, "pointermove", point));
    onCleanup(on(globalThis.document, "pointerleave", () => active.set(false)));
    area = h("div", { class: () => cx("m-trail", "is-page", val(props.class)) }, props.children, h(Portal, { layer: "fx", target: "page", children: layer })) as HTMLElement;
    return area;
  }
  area = h("div", { class: () => cx("m-trail", val(props.class)), onPointerMove: point, onPointerLeave: () => active.set(false) }, props.children, layer) as HTMLElement;
  return area;
}
