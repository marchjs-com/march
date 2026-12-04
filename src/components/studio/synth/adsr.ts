// AdsrCurve: an envelope drawn as a curve with three handles (attack peak, decay / sustain point, release end), dragged
// with the track behavior or moved with the arrow keys (each handle is a slider; the decay handle's Up / Down set the
// sustain level). Part of Synth; times are drawn on a square-root scale so short attacks stay grabbable.
import { computed, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t } from "../../../core/i18n.ts";
import { clamp, cx, uid } from "../../../core/util.ts";
import { track, arrowStep } from "../../../behaviors/drag/index.ts";
import type { Envelope } from "../../../studio/synth.ts";

const NS = { xmlns: "http://www.w3.org/2000/svg" };
const W = 200, H = 80, SEG = 56, HOLD = 24, MAX = 4, PAD = 6;
const toX = (s: number): number => Math.sqrt(clamp(s, 0, MAX) / MAX) * SEG;
const toS = (x: number): number => Math.round(MAX * clamp(x / SEG, 0, 1) ** 2 * 1000) / 1000;
const secs = (s: number): string => (s < 1 ? `${Math.round(s * 1000)} ms` : `${s.toFixed(2)} s`);

export interface AdsrLabels { attack?: string | undefined; decay?: string | undefined; sustain?: string | undefined; release?: string | undefined }

/** The envelope editor of Synth. */
export function AdsrCurve(props: { value: () => Envelope; onChange: (e: Envelope) => void; name: () => string; labels: () => AdsrLabels; frozen: () => boolean }): Element {
  const L = (k: keyof AdsrLabels): string => props.labels()[k] ?? ({ attack: t`Attack`, decay: t`Decay`, sustain: t`Sustain`, release: t`Release` })[k];
  const pts = computed(() => {
    const e = props.value(), xa = PAD + toX(e.attack), xd = xa + toX(e.decay), ys = PAD + (H - 2 * PAD) * (1 - e.sustain), xs = xd + HOLD, xr = xs + toX(e.release);
    return { x0: PAD, xa, xd, ys, xs, xr, y0: H - PAD, top: PAD };
  });
  const path = (): string => { const p = pts(); return `M ${p.x0} ${p.y0} L ${p.xa} ${p.top} Q ${p.xa + (p.xd - p.xa) * 0.25} ${p.ys} ${p.xd} ${p.ys} L ${p.xs} ${p.ys} Q ${p.xs + (p.xr - p.xs) * 0.25} ${p.y0} ${p.xr} ${p.y0}`; };
  const set = (patch: Partial<Envelope>): void => { if (!props.frozen()) props.onChange({ ...untrack(props.value), ...patch }); };
  type Handle = "a" | "d" | "r";
  const handle = (k: Handle): Element => {
    const cxv = (): number => { const p = pts(); return k === "a" ? p.xa : k === "d" ? p.xd : p.xr; };
    const cyv = (): number => { const p = pts(); return k === "a" ? p.top : k === "d" ? p.ys : p.y0; };
    const field = k === "a" ? "attack" : k === "d" ? "decay" : "release";
    return h("circle", {
      class: "m-adsr-handle", "data-handle": k, r: "5", cx: () => cxv().toFixed(2), cy: () => cyv().toFixed(2),
      role: "slider", tabindex: () => (props.frozen() ? "-1" : "0"), "aria-label": () => `${props.name()}: ${L(field)}`,
      "aria-valuemin": "0", "aria-valuemax": String(MAX * 1000), "aria-valuenow": () => String(Math.round(props.value()[field] * 1000)),
      "aria-valuetext": () => (k === "d" ? `${secs(props.value().decay)}, ${L("sustain")} ${Math.round(props.value().sustain * 100)}%` : secs(props.value()[field])),
      onKeyDown: (e: KeyboardEvent) => {
        const st = arrowStep(e);
        if (!st || props.frozen()) return;
        e.preventDefault();
        const v = untrack(props.value);
        if (k === "d" && st.dy) { set({ sustain: clamp(Math.round((v.sustain - st.dy * 0.05) * 100) / 100, 0, 1) }); return; }
        // 10 ms a press (Shift: 100 ms)
        set({ [field]: st.home ? 0 : st.end ? MAX : clamp(Math.round((v[field] + (st.dx || -st.dy) * 0.01) * 1000) / 1000, 0, MAX) });
      },
    });
  };
  let grab: Handle = "a";
  const gid = uid("m-adsr-g");
  const svg = h("svg", { ...NS, class: "m-adsr-svg", viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: "none" },
    h("defs", null, h("linearGradient", { id: gid, x1: "0", y1: "0", x2: "0", y2: "1" },
      h("stop", { offset: "0", class: "m-adsr-stop-a" }), h("stop", { offset: "1", class: "m-adsr-stop-b" }))),
    h("path", { class: "m-adsr-area", fill: `url(#${gid})`, d: () => `${path()} Z` }),
    h("path", { class: "m-adsr-line", d: path }),
    handle("a"), handle("d"), handle("r")) as SVGSVGElement;
  // a press picks the nearest handle; dragging moves it (x: time, y on the decay handle: sustain)
  track(svg, {
    rtl: () => false,
    onStart: (p) => {
      if (props.frozen()) return false;
      const x = p.x * W, y = p.y * H, q = untrack(pts);
      const d = (hx: number, hy: number): number => Math.hypot(hx - x, (hy - y) * 0.6);
      const list: [Handle, number][] = [["a", d(q.xa, q.top)], ["d", d(q.xd, q.ys)], ["r", d(q.xr, q.y0)]];
      grab = list.sort((a, b) => a[1] - b[1])[0]![0];
      (svg.querySelector(`[data-handle="${grab}"]`) as SVGElement | null)?.focus?.({ preventScroll: true });
      return undefined;
    },
    onMove: (p) => {
      const x = p.x * W, y = p.y * H, q = untrack(pts);
      if (grab === "a") set({ attack: toS(x - PAD) });
      else if (grab === "d") set({ decay: toS(x - q.xa), sustain: clamp(Math.round((1 - (y - PAD) / (H - 2 * PAD)) * 100) / 100, 0, 1) });
      else set({ release: toS(x - q.xs) });
    },
  });
  return h("div", { class: () => cx("m-adsr", props.frozen() && "is-locked"), role: "group", "aria-label": props.name }, svg) as Element;
}
