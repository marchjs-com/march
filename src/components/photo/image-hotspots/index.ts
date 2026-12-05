// ImageHotspots (march/photo): a picture with tappable spots on it: "shop the look" product tags on a room or an outfit,
// parts of a machine, places on a map, people in a team photo. Each spot is a pulsing pin (or a small tag that is always
// visible) at a share of the picture's width and height, so it stays on its thing at any size; pressing it opens a
// Popover card with a picture, a title, a price, a line and a link. "Show tags" reveals every label at once.
//
// READ prop src, alt, children, spots, variant, open (bind), showAll, color, labels, motion, onSpot
// STATE open (the spot whose card is open), all (every tag shown)
// COMPOSE Popover (the card), Picture (the image and the card's picture), Button (the link, Show tags)
// ANIMATE pins pulse (play, endless: still under reduced motion), cards come in with Popover's own motion
// ON key Arrows (move between pins, roving within the picture)
// EMIT onSpot
// TRANSLATE every text
import "./image-hotspots.css";
import { signal, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { colorAttr, type ColorToken } from "../../../theme/colors.ts";
import { model } from "../../../forms/util.ts";
import { roving } from "../../../ui/focus.ts";
import { play, type Played } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { svgIcon } from "../../../icons/svg.ts";
import { plus } from "../../../icons/glyphs/plus.ts";
import { tag as tagIcon } from "../../../icons/glyphs/tag.ts";
import { arrowRight } from "../../../icons/glyphs/arrowRight.ts";
import { Popover } from "../../overlays/popover/index.ts";
import { Picture } from "../../media/picture/index.ts";
import { Button } from "../../actions/button/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** One spot: where it sits (0–1 of the picture's width and height) and what its card says. @tr Bir nokta: nerede durduğu (görselin genişlik ve yüksekliğinin 0–1'i) ve kartının ne söylediği. */
export interface Hotspot {
  id: string;
  /** 0 (left) … 1 (right) of the picture. */
  x: number;
  /** 0 (top) … 1 (bottom) of the picture. */
  y: number;
  title: string;
  /** A price or a short value ("₺1.299", "12 kg"). */
  price?: string | undefined;
  text?: string | undefined;
  /** A small picture in the card. */
  image?: string | undefined;
  /** Where the card's link goes. */
  href?: string | undefined;
  /** The link's text (default "View"). */
  cta?: string | undefined;
}

/** Own texts. @tr Kendi metinler. */
export interface ImageHotspotsLabels { showAll?: string | undefined; hideAll?: string | undefined; view?: string | undefined; spot?: ((title: string) => string) | undefined }

export interface ImageHotspotsProps {
  /** The picture's address (or give `children`). @tr Görselin adresi (ya da `children` verin). */
  src?: MaybeFn<string | undefined>;
  /** The picture's text. @tr Görselin metni. */
  alt?: MaybeFn<string | undefined>;
  /** The spots. @tr Noktalar. */
  spots: MaybeFn<readonly Hotspot[]>;
  /** "dot" (default: pulsing pins) or "tag" (small labels, always visible). @tr "dot" (varsayılan: atan iğneler) ya da "tag" (her zaman görünen küçük etiketler). */
  variant?: MaybeFn<"dot" | "tag" | undefined>;
  /** The open spot's id; `bind:open`. @tr Açık noktanın id'si; `bind:open`. */
  open?: MaybeFn<string | null | undefined>;
  /** Writes the open spot back (`bind:open`). @tr Açık noktayı geri yazar (`bind:open`). */
  setOpen?: ((id: string | null) => void) | undefined;
  /** The "Show tags" button (default true for dots). @tr "Etiketleri göster" düğmesi (noktalarda varsayılan true). */
  showAll?: boolean | undefined;
  /** Pin colour token (default the accent). @tr İğne renk belirteci (varsayılan vurgu rengi). */
  color?: ColorToken | undefined;
  /** Called when a spot opens. @tr Bir nokta açılınca çağrılır. */
  onSpot?: Handler<[spot: Hotspot]> | undefined;
  /** Own texts. @tr Kendi metinler. */
  labels?: ImageHotspotsLabels | undefined;
  /** false / "none": pins do not pulse (reduced motion does the same). @tr false / "none": iğneler atmaz (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Your own media instead of `src` (a Picture, a video). @tr `src` yerine kendi medyan (Picture, video). */
  children?: unknown;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

/** `<ImageHotspots src="/room.jpg" alt="Living room" spots={[{ id: "lamp", x: .18, y: .32, title: "Arc lamp", price: "₺2.450", href: "/p/lamp" }]} />` */
export function ImageHotspots(props: ImageHotspotsProps): Element {
  const L = (): ImageHotspotsLabels => props.labels ?? {};
  const [open, setOpen] = model<string | null>(props, null, "open");
  const all = signal(false);
  const tags = (): boolean => val(props.variant) === "tag" || all();
  let layer!: HTMLElement;

  const pin = (s: Hotspot, i: number): unknown => {
    const ring = h("span", { class: "m-hot-ring", "aria-hidden": "true" }) as HTMLElement;
    const trigger = h(Button, {
      variant: "ghost", class: () => cx("m-hot-pin", tags() && "is-tag", open() === s.id && "is-open"), "aria-label": L().spot?.(s.title) ?? s.title,
      tabindex: i === 0 ? "0" : "-1", style: { left: `${s.x * 100}%`, top: `${s.y * 100}%` },
    }, ring, h("span", { class: "m-hot-dot", "aria-hidden": "true" }, svgIcon(plus, "m-svg")), h("span", { class: "m-hot-label", "aria-hidden": "true" }, s.title, s.price ? h("b", null, s.price) : null)) as HTMLElement;
    let pulse: Played | null = null;
    queueMicrotask(() => { if (!still(props.motion)) pulse = play(ring, { transform: ["scale(1)", "scale(2.4)"], opacity: [0.55, 0] }, { duration: 1800, delay: i * 240, iterations: Infinity, easing: "out" }); });
    onCleanup(() => pulse?.cancel());
    return h(Popover, {
      class: "m-hot-pop", trigger, placement: s.y > 0.6 ? "top" : "bottom", width: "sm", label: s.title,
      open: () => open() === s.id, setOpen: (v: boolean) => { if (v) { setOpen(s.id); untrack(() => props.onSpot?.(s)); } else if (untrack(open) === s.id) setOpen(null); },
      children: () => h("div", { class: "m-hot-card" },
        s.image ? h(Picture, { class: "m-hot-img", src: s.image, alt: "", width: 72, height: 72, fit: "cover" }) : null,
        h("div", { class: "m-hot-body" },
          h("strong", { class: "m-hot-title" }, s.title),
          s.price ? h("span", { class: "m-hot-price" }, s.price) : null,
          s.text ? h("p", { class: "m-hot-text" }, s.text) : null,
          s.href ? h(Button, { class: "m-hot-cta", size: "sm", variant: "primary", href: s.href as never, iconEnd: arrowRight }, s.cta ?? L().view ?? t`View`) : null)),
    });
  };
  // arrows walk the pins in reading order (one tab stop)
  const onKeyDown = (e: KeyboardEvent): void => {
    const pins = Array.from(layer.querySelectorAll<HTMLElement>(".m-hot-pin"));
    const next = roving(e, pins, { horizontal: true });
    if (next) { pins.forEach((p) => p.setAttribute("tabindex", p === next ? "0" : "-1")); }
  };
  layer = h("div", { class: "m-hot-layer", onKeyDown }, () => (val(props.spots) ?? []).map((s, i) => untrack(() => pin(s, i)))) as HTMLElement;
  const media = (): unknown => props.children ?? h(Picture, { class: "m-hot-media", src: () => val(props.src) ?? "", alt: () => val(props.alt) ?? "" });
  const toggle = props.showAll === false || val(props.variant) === "tag" ? null
    : h(Button, { class: "m-hot-all", size: "sm", variant: "secondary", icon: tagIcon, pressed: all, onClick: () => all.set(!untrack(all)) }, () => (all() ? L().hideAll ?? t`Hide tags` : L().showAll ?? t`Show tags`));
  return h("figure", { class: () => cx("m-hot", tags() && "is-tags", val(props.class)), "data-m-color": colorAttr(props.color) },
    h("div", { class: "m-hot-frame" }, media, layer), toggle) as Element;
}
