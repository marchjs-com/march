// QrCode (march/data): a QR code drawn as SVG from march/qr. Square, rounded or dotted modules, finder "eyes" in their own
// shape, an optional logo in a cleared centre (the error correction goes up to H by itself), a caption, and dark on a
// light card by default so every scanner reads it in dark mode too. A new value reveals in a wave from the centre while
// the old code fades away (both on the motion engine, each replaceable or off); reduced motion shows it at once.
import "./qr-code.css";
import { computed, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { colorAttr, type ColorToken } from "../../../theme/colors.ts";
import { qr, qrPath, type QrEcc, type QrMatrix } from "../../../qr/index.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { playNamed, type NamedMotion } from "../../../motion/named.ts";
import { Picture } from "../../media/picture/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** square: merged runs · rounded: joined modules with rounded outer corners · dot: one circle per module. */
export type QrModuleShape = "square" | "rounded" | "dot";
/** The three finder patterns: square, rounded or circle. */
export type QrEyeShape = "square" | "rounded" | "circle";
/** The reveal of a new code (`phase` "enter") and the leave of the old one ("leave"). */
export type QrMotion = NamedMotion<"enter" | "leave">;

export interface QrCodeProps {
  /** The text to encode (a link, a ticket code, a Wi-Fi string…). @tr Kodlanacak metin (bağlantı, bilet kodu, Wi-Fi metni…). */
  value: MaybeFn<string | null | undefined>;
  /** Error correction: L, M (default), Q, H; a logo raises it to H unless you set it. @tr Hata düzeltme: L, M (varsayılan), Q, H; logo varken siz belirtmedikçe H olur. */
  ecc?: MaybeFn<QrEcc | undefined>;
  /** Width and height in px (default 192). @tr Piksel cinsinden genişlik ve yükseklik (varsayılan 192). */
  size?: MaybeFn<number | undefined>;
  /** Module shape: square (default), rounded, dot. @tr Modül biçimi: square (varsayılan), rounded, dot. */
  shape?: MaybeFn<QrModuleShape | undefined>;
  /** Finder pattern shape: square (default), rounded, circle. @tr Konum işaretlerinin biçimi: square (varsayılan), rounded, circle. */
  eyes?: MaybeFn<QrEyeShape | undefined>;
  /** Colour of the modules (a theme token); default the text colour. @tr Modüllerin rengi (tema belirteci); varsayılan metin rengi. */
  color?: MaybeFn<ColorToken | undefined>;
  /** Colour of the eyes when they differ from the modules. @tr Konum işaretlerinin rengi (modüllerden farklıysa). */
  eyeColor?: MaybeFn<ColorToken | undefined>;
  /** paper (default): dark on a light card in both themes, the safest for scanners · theme: the page colours · none: no background. @tr paper (varsayılan): iki temada da açık kart üzerinde koyu, tarayıcılar için en güvenlisi · theme: sayfanın renkleri · none: arka plan yok. */
  background?: MaybeFn<"paper" | "theme" | "none" | undefined>;
  /** Quiet zone around the code in modules (default 2; the standard asks 4 on busy backgrounds). @tr Kodun çevresindeki boşluk, modül cinsinden (varsayılan 2; karışık zeminde standart 4 ister). */
  margin?: MaybeFn<number | undefined>;
  /** A logo in the middle: an image address, a node, or false. @tr Ortada logo: görsel adresi, bir düğüm ya da false. */
  logo?: MaybeFn<string | Node | false | null | undefined>;
  /** Logo size as a share of the code (0.1–0.3, default 0.22). @tr Logonun kodun boyuna oranı (0.1–0.3, varsayılan 0.22). */
  logoSize?: MaybeFn<number | undefined>;
  /** Text or node under the code ("Scan to join"). @tr Kodun altındaki metin ya da düğüm ("Katılmak için okut"). */
  caption?: unknown;
  /** Accessible name; default "QR code: <value>". @tr Erişilebilir ad; varsayılan "QR kodu: <değer>". */
  label?: MaybeFn<string | undefined>;
  /** What shows when the text does not fit: a node, `(error) => node`, or false. @tr Metin sığmazsa görünen: düğüm, `(error) => node` ya da false. */
  fallback?: unknown;
  /** Called when the text cannot be encoded (too long for version 40). @tr Metin kodlanamayınca çağrılır (sürüm 40 için fazla uzun). */
  onError?: ((error: Error) => void) | undefined;
  /** Called with the matrix after each new code (version, size…). @tr Her yeni koddan sonra matrisle çağrılır (sürüm, boyut…). */
  onCode?: ((code: QrMatrix) => void) | undefined;
  /** All motion: false / "none" turns it off. @tr Bütün hareket: false / "none" kapatır. */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Reveal of a new code: a wave from the centre by default; false, a preset, timing or your own function. @tr Yeni kodun belirmesi: varsayılan merkezden dalga; false, hazır biçim, zamanlama ya da kendi işleviniz. */
  reveal?: QrMotion | undefined;
  /** Leave of the old code when the value changes (default fade). @tr Değer değişince eski kodun gidişi (varsayılan solma). */
  leave?: QrMotion | undefined;
  /** Play the reveal on the first draw too. Default true. @tr İlk çizimde de belirme animasyonu. Varsayılan true. */
  appear?: boolean | undefined;
  /** Extra class on the root. @tr Köke eklenen sınıf. */
  class?: ClassProp;
}

const BANDS = 6;
const inFinder = (x: number, y: number, n: number): boolean => (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);

/** The SVG nodes of a code: module bands (centre first, for the wave) and the three eyes. */
function draw(code: QrMatrix, o: { shape: QrModuleShape; eyes: QrEyeShape; margin: number; hole: number }): { svg: SVGSVGElement; parts: Element[] } {
  const n = code.size, g = o.margin, c = (n - 1) / 2, side = n + 2 * g;
  const lo = Math.floor(c - o.hole / 2), hi = Math.ceil(c + o.hole / 2);
  const clear = (x: number, y: number): boolean => o.hole > 0 && x >= lo && x <= hi && y >= lo && y <= hi;
  const bands: Element[] = [];
  for (let b = 0; b < BANDS; b++) {
    const d = qrPath(code, { margin: g, shape: o.shape, filter: (x, y) => !inFinder(x, y, n) && !clear(x, y) && Math.min(BANDS - 1, Math.floor((Math.max(Math.abs(x - c), Math.abs(y - c)) / (c + 1)) * BANDS)) === b });
    if (d) bands.push(h("path", { class: "m-qr-band", d }) as Element);
  }
  const eye = (ex: number, ey: number): Element => {
    const X = ex + g, Y = ey + g;
    const outer = o.eyes === "circle" ? h("circle", { class: "m-qr-eye-ring", cx: X + 3.5, cy: Y + 3.5, r: 3 })
      : h("rect", { class: "m-qr-eye-ring", x: X + 0.5, y: Y + 0.5, width: 6, height: 6, rx: o.eyes === "rounded" ? 1.6 : 0 });
    const inner = o.eyes === "circle" ? h("circle", { class: "m-qr-eye-ball", cx: X + 3.5, cy: Y + 3.5, r: 1.5 })
      : h("rect", { class: "m-qr-eye-ball", x: X + 2, y: Y + 2, width: 3, height: 3, rx: o.eyes === "rounded" ? 0.8 : 0 });
    return h("g", { class: "m-qr-eye" }, outer, inner) as Element;
  };
  const eyes = [eye(0, 0), eye(n - 7, 0), eye(0, n - 7)];
  const svg = h("svg", { class: "m-qr-svg", viewBox: `0 0 ${side} ${side}`, "shape-rendering": o.shape === "square" ? "crispEdges" : null, "aria-hidden": "true" }, ...bands, ...eyes) as SVGSVGElement;
  return { svg, parts: [...bands, ...eyes] };
}

/** `<QrCode value="https://hadi.app/i/7Q2" logo="/logo.svg" caption="Scan to join" />` */
export function QrCode(props: QrCodeProps): Element {
  const off = (): boolean => still(props.motion);
  const text = (): string => String(val(props.value) ?? "");
  const logo = (): string | Node | null => { const l = val(props.logo); return l === false || l == null || l === "" ? null : l; };
  const result = computed((): { code: QrMatrix | null; error: Error | null } => {
    const s = text();
    if (!s) return { code: null, error: null };
    try { return { code: qr(s, { ecc: val(props.ecc) ?? (logo() ? "H" : "M") }), error: null }; }
    catch (e) { return { code: null, error: e instanceof Error ? e : new Error(String(e)) }; }
  });
  const label = (): string => val(props.label) ?? t`QR code: ${text()}`;
  const stage = h("div", { class: "m-qr-stage" }) as HTMLElement;
  const logoBox = h("div", { class: "m-qr-logo", "aria-hidden": "true" }, () => {
    const l = logo();
    return l == null ? null : typeof l === "string" ? h(Picture, { src: l, alt: "", fit: "contain", loading: "eager", class: "m-qr-logo-img" }) : l;
  }) as HTMLElement;
  const errorBox = (): unknown => {
    const e = result().error;
    if (!e || props.fallback === false) return null;
    return untrack(() => (props.fallback != null ? (typeof props.fallback === "function" ? (props.fallback as (e: Error) => unknown)(e) : props.fallback)
      : h("p", { class: "m-qr-error", role: "status" }, t`This text is too long for a QR code.`)));
  };
  const root = h("figure", {
    class: () => cx("m-qr", `m-qr-bg-${val(props.background) ?? "paper"}`, logo() && "has-logo", !result().code && "is-empty", val(props.class)),
    "data-m-color": () => colorAttr(val(props.color)),
    style: () => ({ "--m-qr-size": `${val(props.size) ?? 192}px`, "--m-qr-logo": String(Math.min(0.3, Math.max(0.1, val(props.logoSize) ?? 0.22))) }),
  },
  h("div", { class: "m-qr-card", role: "img", "aria-label": () => (result().code ? label() : null), "data-m-eye-color": () => colorAttr(val(props.eyeColor)) }, stage, logoBox, errorBox),
  props.caption == null ? null : h("figcaption", { class: "m-qr-caption" }, props.caption)) as HTMLElement;

  let current: SVGSVGElement | null = null, first = true;
  effect(() => {
    const { code, error } = result();
    const shape = val(props.shape) ?? "square", eyes = val(props.eyes) ?? "square", margin = Math.max(0, val(props.margin) ?? 2);
    const share = logo() ? Math.min(0.3, Math.max(0.1, val(props.logoSize) ?? 0.22)) : 0;
    untrack(() => {
      if (error) props.onError?.(error);
      const old = current;
      current = null;
      if (old) {
        const p = off() || first ? null : playNamed(props.leave, { preset: "fade", duration: 200, easing: "in" }, old as unknown as HTMLElement, "leave");
        old.classList.add("is-leaving");
        if (p) void p.finished.then(() => old.remove()); else old.remove();
      }
      if (!code) { first = false; return; }
      const { svg, parts } = draw(code, { shape, eyes, margin, hole: share ? Math.ceil(code.size * share) + 1 : 0 });
      stage.append(svg);
      current = svg;
      props.onCode?.(code);
      const animate = !off() && (!first || props.appear !== false);
      first = false;
      if (!animate) return;
      const spec = props.reveal;
      if (spec !== undefined) { playNamed(spec, { preset: "pop", from: { scale: 0.6 }, duration: 420, easing: "expo", stagger: 60 }, svg as unknown as HTMLElement, "enter"); return; }
      // the default wave: bands pop from the centre outwards, then the eyes land with a little overshoot
      parts.forEach((el, i) => {
        const eye = el.classList.contains("m-qr-eye");
        play(el, eye ? [{ opacity: 0, transform: "scale(.4) rotate(-45deg)" }, { opacity: 1, transform: "none" }] : [{ opacity: 0, transform: "scale(.55)" }, { opacity: 1, transform: "none" }],
          { duration: eye ? 520 : 380, easing: eye ? "easeOutBack" : "expo", delay: eye ? 70 * BANDS : 55 * i });
      });
      if (logo()) play(logoBox, [{ opacity: 0, transform: "scale(.5)" }, { opacity: 1, transform: "none" }], { duration: 420, easing: "easeOutBack", delay: 70 * BANDS + 120 });
    });
  });
  onCleanup(() => { current = null; });
  return root;
}
