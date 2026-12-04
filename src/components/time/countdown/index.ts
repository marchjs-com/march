// Countdown (march/time): counts down to a moment (an ISO time with its offset, epoch ms or a Date) in days, hours,
// minutes and seconds. Four looks: split-flap cards ("flip"), rolling digits ("roll", CountRoll), a ProgressRing per
// unit ("ring") or plain text. A once-a-second timer (later) moves a signal; it stops while the page is hidden and
// catches up on return. The end swaps the units for an end slot with a short celebration (replaceable, or off).
import "./countdown.css";
import { signal, computed, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { later, on, type Handler } from "../../../core/util.ts";
import { still } from "../../../motion/engine/parts.ts";
import { play } from "../../../motion/play.ts";
import { CountRoll } from "../../social/count-roll/index.ts";
import { ProgressRing } from "../../data/progress-ring/index.ts";

messages("tr", {
  "{n, plural, one {day} other {days}}": "gün",
  "{n, plural, one {hour} other {hours}}": "saat",
  "{n, plural, one {minute} other {minutes}}": "dakika",
  "{n, plural, one {second} other {seconds}}": "saniye",
  "{n, plural, one {# day} other {# days}}": "{n, plural, other {# gün}}",
  "{n, plural, one {# hour} other {# hours}}": "{n, plural, other {# saat}}",
  "{n, plural, one {# minute} other {# minutes}}": "{n, plural, other {# dakika}}",
  "{n, plural, one {# second} other {# seconds}}": "{n, plural, other {# saniye}}",
  "Time left": "Kalan süre",
  "Less than a minute": "Bir dakikadan az",
  "It's time!": "Vakit geldi!",
});

/** A unit of the countdown. */
export type CountdownUnit = "days" | "hours" | "minutes" | "seconds";
/** A unit's text: a fixed word or `(n) => word` (plural forms). */
export type UnitLabel = string | ((n: number) => string);
/** The countdown's own motion: `digits` (flip / roll on change), `duration` (ms of one change), `end` (the end celebration: `false` off, or your own `(el) => …`). */
export interface CountdownMotion {
  digits?: boolean | undefined;
  duration?: number | undefined;
  end?: false | ((el: HTMLElement) => unknown) | undefined;
}
/** Texts of a countdown: unit words, the accessible name and the end text. */
export type CountdownLabels = Partial<Record<CountdownUnit, UnitLabel>> & { name?: string | undefined; ended?: string | undefined };
/** The target moment: an ISO string with its offset ("2026-12-31T21:00:00+03:00"), epoch ms or a Date. */
export type CountdownTarget = string | number | Date | null | undefined;

export interface CountdownProps {
  /** The moment counted down to: an ISO time with its offset, epoch ms or a Date. @tr Geri sayılan an: saat farkıyla ISO zaman, epoch ms ya da Date. */
  to: MaybeFn<CountdownTarget>;
  /** The look: "flip" (split-flap cards, default), "roll" (rolling digits), "ring" (a ring per unit) or "plain" text. @tr Görünüm: "flip" (çevrilen kartlar, varsayılan), "roll" (yuvarlanan rakamlar), "ring" (her birime bir halka) ya da "plain" düz metin. */
  variant?: MaybeFn<"flip" | "roll" | "ring" | "plain" | undefined>;
  /** Which units are shown (default all four); a missing unit's time moves into the next smaller one. @tr Gösterilen birimler (varsayılan dördü de); olmayan birimin süresi bir küçük birime geçer. */
  units?: MaybeFn<readonly CountdownUnit[] | undefined>;
  /** Hide leading units that are 0 (default true): "05:12" instead of "00:00:05:12". @tr Baştaki 0 olan birimleri gizler (varsayılan true): "00:00:05:12" yerine "05:12". */
  collapse?: MaybeFn<boolean | undefined>;
  /** sm, md (default), lg or xl. @tr sm, md (varsayılan), lg ya da xl. */
  size?: MaybeFn<"sm" | "md" | "lg" | "xl" | undefined>;
  /** Unit words under the numbers (default true). @tr Sayıların altındaki birim adları (varsayılan true). */
  showLabels?: MaybeFn<boolean | undefined>;
  /** Your own texts: unit words (a string or `(n) => word`), `name` (the accessible name, default "Time left") and `ended` (the end text). @tr Kendi metinleriniz: birim adları (metin ya da `(n) => ad`), `name` (erişilebilir ad, varsayılan "Kalan süre") ve `ended` (bitiş metni). */
  labels?: MaybeFn<CountdownLabels | undefined>;
  /** Between the units: a text or node; default ":" for flip and roll, none for ring and plain; `false` none. @tr Birimlerin arası: metin ya da düğüm; varsayılan flip ve roll için ":", ring ve plain için yok; `false` yok. */
  separator?: unknown;
  /** The text of a number: `(n, unit) => text` (default two digits, plain: as is). @tr Bir sayının metni: `(n, unit) => metin` (varsayılan iki hane, plain: olduğu gibi). */
  format?: ((n: number, unit: CountdownUnit) => string) | undefined;
  /** Shown when the time comes, in place of the units: a node, `() => node`, or `false` to keep the zeros (default: the `ended` text with a small celebration). @tr Zaman gelince birimlerin yerine gösterilir: düğüm, `() => node` ya da sıfırlar kalsın diye `false` (varsayılan: küçük bir kutlamayla `ended` metni). */
  end?: unknown;
  /** Called once when the time comes (also at mount when it is already past). @tr Zaman gelince bir kez çağrılır (açılışta geçmişse de). */
  onEnd?: Handler<[]> | undefined;
  /** The clock: `() => epoch ms` (default Date.now). Server time (`() => Date.now() + offset`) or a test clock; a clock that reads a signal updates at once. @tr Saat: `() => epoch ms` (varsayılan Date.now). Sunucu saati (`() => Date.now() + fark`) ya da test saati; sinyal okuyan saat anında günceller. */
  now?: (() => number) | undefined;
  /** Motion: `false` (or "none") stops it all; an object tunes or replaces parts (`digits`, `duration`, `end`). Reduced motion: no motion. @tr Hareket: `false` (ya da "none") hepsini kapatır; nesne parçaları ayarlar ya da değiştirir (`digits`, `duration`, `end`). Azaltılmış harekette hareket yok. */
  motion?: MaybeFn<boolean | "none" | CountdownMotion | undefined>;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

const ORDER: readonly CountdownUnit[] = ["days", "hours", "minutes", "seconds"];
const MS: Record<CountdownUnit, number> = { days: 864e5, hours: 36e5, minutes: 6e4, seconds: 1e3 };
const RANGE: Record<CountdownUnit, number> = { days: 0, hours: 24, minutes: 60, seconds: 60 };
const RING: Record<string, [number, number]> = { sm: [52, 5], md: [72, 7], lg: [96, 8], xl: [128, 10] };

/** Epoch ms of a target (NaN when it cannot be read). */
export function targetTime(to: CountdownTarget): number {
  if (to == null || to === "") return NaN;
  return to instanceof Date ? to.getTime() : typeof to === "number" ? to : Date.parse(to);
}

/** Split `ms` into the given units (largest first), rounded up to the smallest one so 0 is shown when the time comes. */
export function splitTime(ms: number, units: readonly CountdownUnit[] = ORDER): Record<CountdownUnit, number> {
  const list = ORDER.filter((u) => units.includes(u));
  const out = { days: 0, hours: 0, minutes: 0, seconds: 0 };
  const small = MS[list[list.length - 1] ?? "seconds"];
  let rest = Math.ceil(Math.max(0, ms) / small) * small;
  for (const u of list) { out[u] = Math.floor(rest / MS[u]); rest -= out[u] * MS[u]; }
  return out;
}

const UNIT_KEY: Record<CountdownUnit, string> = {
  days: "{n, plural, one {day} other {days}}", hours: "{n, plural, one {hour} other {hours}}",
  minutes: "{n, plural, one {minute} other {minutes}}", seconds: "{n, plural, one {second} other {seconds}}",
};
const SPOKEN_KEY: Record<CountdownUnit, string> = {
  days: "{n, plural, one {# day} other {# days}}", hours: "{n, plural, one {# hour} other {# hours}}",
  minutes: "{n, plural, one {# minute} other {# minutes}}", seconds: "{n, plural, one {# second} other {# seconds}}",
};

type FlipFace = HTMLElement;
// one split-flap card: the upper half of the old value folds down, the lower half of the new one folds in
function flipCard(text: () => string, moving: () => boolean, ms: () => number): HTMLElement {
  const half = (cls: string, s: string): FlipFace => h("span", { class: `m-cd-half ${cls}` }, h("span", { class: "m-cd-face" }, s)) as FlipFace;
  const setFace = (el: FlipFace, s: string): void => { (el.firstChild as HTMLElement).textContent = s; };
  let shown = untrack(text);
  const top = half("m-cd-top", shown), bottom = half("m-cd-bottom", shown);
  const card = h("span", { class: "m-cd-card", style: () => ({ "--m-cd-chars": text().length }) }, top, bottom) as HTMLElement;
  effect(() => {
    const next = text();
    untrack(() => {
      if (next === shown) return;
      const prev = shown;
      shown = next;
      setFace(top, next);
      if (!moving() || !card.isConnected) { setFace(bottom, next); return; }
      const foldTop = half("m-cd-top m-cd-fold", prev), foldBottom = half("m-cd-bottom m-cd-fold", next);
      card.append(foldTop, foldBottom);
      const d = ms() / 2;
      play(foldTop, [{ transform: "rotateX(0deg)", filter: "brightness(1)" }, { transform: "rotateX(-90deg)", filter: "brightness(.7)" }], { duration: d, easing: "in", fill: "forwards" });
      const p = play(foldBottom, [{ transform: "rotateX(90deg)", filter: "brightness(1.3)" }, { transform: "rotateX(0deg)", filter: "brightness(1)" }], { duration: d, delay: d, easing: "out", fill: "both" });
      void p.finished.then(() => { setFace(bottom, shown); foldTop.remove(); foldBottom.remove(); });
    });
  });
  return card;
}

/** The default end celebration: the end content springs in while a soft glow ring spreads twice. */
export function celebrateEnd(el: HTMLElement): void {
  play(el, [{ opacity: 0, transform: "scale(.6)" }, { opacity: 1, transform: "scale(1.08)", offset: 0.6 }, { opacity: 1, transform: "none" }], { duration: 700, easing: "out" });
  const glow = el.querySelector(".m-cd-glow");
  if (glow) play(glow, [{ opacity: 0.6, transform: "scale(.4)" }, { opacity: 0, transform: "scale(1.9)" }], { duration: 1100, easing: "out", iterations: 2 });
}

/**
 * `<Countdown to="2026-12-31T21:00:00+03:00" variant="flip" onEnd={…} />`. role="timer"; screen readers hear the time
 * once a minute (a polite live region), never every second.
 */
export function Countdown(props: CountdownProps): Element {
  const now = (): number => (props.now ?? Date.now)();
  const target = computed(() => targetTime(val(props.to)));
  const left = signal(0);
  const conf = (): CountdownMotion => { const m = val(props.motion); return m && typeof m === "object" ? m : {}; };
  const off = (): boolean => still(props.motion as MaybeFn<unknown>);
  const variant = (): string => val(props.variant) ?? "flip";
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stop = (): void => { if (timer !== undefined) clearTimeout(timer); timer = undefined; };
  const units = computed(() => { const u = val(props.units); return ORDER.filter((x) => (u?.length ? u.includes(x) : true)); });
  const small = (): CountdownUnit => units()[units().length - 1] ?? "seconds";
  // one tick: read the clock, then wait for the next change of the smallest unit
  const tick = (): void => {
    stop();
    const r = Math.max(0, target() - now());
    left.set(Number.isNaN(r) ? 0 : r);
    if (!(r > 0) || globalThis.document?.visibilityState === "hidden") return;
    const step = MS[untrack(small)];
    timer = later(tick, (r % step || step) + 15);
  };
  // a clock that reads a signal (a test clock, a synced server time) moves the countdown at once
  effect(() => { target(); units(); now(); untrack(tick); });
  on(globalThis.document, "visibilitychange", () => (document.visibilityState === "hidden" ? stop() : tick()));
  onCleanup(stop);

  const parts = computed(() => splitTime(left(), units()));
  const ended = computed(() => left() <= 0 && !Number.isNaN(target()));
  // the shown units as one string, so the row is redrawn only when a unit comes or goes
  const shownKey = computed(() => {
    const list = units(), p = parts();
    let i = 0;
    if (val(props.collapse) !== false) while (i < list.length - 1 && p[list[i]!] === 0) i++;
    return list.slice(i).join(" ");
  });
  const shown = (): CountdownUnit[] => shownKey().split(" ") as CountdownUnit[];
  const lab = (): CountdownLabels => val(props.labels) ?? {};
  const word = (u: CountdownUnit, n: number): string => { const l = lab()[u]; return typeof l === "function" ? l(n) : l ?? t(UNIT_KEY[u], { n }); };
  const spoken = (list: readonly CountdownUnit[]): string => list.map((u) => t(SPOKEN_KEY[u], { n: parts()[u] })).join(", ");
  const name = (): string => lab().name ?? t`Time left`;
  const endText = (): string => lab().ended ?? t`It's time!`;
  // the live region: minute steps only (seconds are left out until the last minute, which is said once)
  const announce = computed(() => {
    if (ended()) return endText();
    const list = shown().filter((u) => u !== "seconds");
    const p = parts();
    return list.some((u) => p[u] > 0) ? spoken(list.filter((u) => p[u] > 0)) : t`Less than a minute`;
  });

  const text = (u: CountdownUnit): string => {
    const n = parts()[u];
    return props.format ? props.format(n, u) : variant() === "plain" ? String(n) : String(n).padStart(2, "0");
  };
  const moving = (): boolean => !off() && conf().digits !== false;
  const dur = (): number => conf().duration ?? 600;
  const ringMax: Partial<Record<CountdownUnit, number>> = {};
  const maxOf = (u: CountdownUnit): number => {
    if (RANGE[u] && u !== units()[0]) return RANGE[u];
    // the largest unit has no fixed range: its first value is the full ring
    const n = parts()[u];
    if (!ringMax[u] || n > ringMax[u]!) ringMax[u] = Math.max(1, n);
    return ringMax[u]!;
  };
  const cell = (u: CountdownUnit, v: string): Node => {
    // ProgressRing reads signals (computed), not plain functions
    const ring = computed(() => RING[val(props.size) ?? "md"] ?? RING["md"]!);
    const num = v === "flip" ? flipCard(() => text(u), moving, dur)
      : v === "roll" ? h(CountRoll, { value: () => parts()[u], formatter: (_n: number) => text(u), roll: moving, duration: untrack(dur) / 2 })
      : v === "ring" ? h(ProgressRing, {
        value: computed(() => parts()[u]), max: computed(() => maxOf(u)), format: (_x: unknown) => text(u),
        label: computed(() => word(u, parts()[u])), size: computed(() => ring()[0]), thickness: computed(() => ring()[1]),
      })
      : h("span", { class: "m-cd-num" }, () => text(u));
    return h("span", { class: `m-cd-unit m-cd-${u}` },
      h("span", { class: "m-cd-value" }, num),
      () => val(props.showLabels) !== false && h("span", { class: "m-cd-label" }, () => word(u, parts()[u]))) as Node;
  };
  // one cell per unit, kept while the variant stays (their bindings live as long as this computation)
  const cells = computed(() => { const v = variant(); return untrack(() => Object.fromEntries(ORDER.map((u) => [u, cell(u, v)])) as Record<CountdownUnit, Node>); });
  const sep = (): unknown => {
    const s = props.separator;
    if (s === false || s === null) return null;
    if (s !== undefined) return s;
    const v = variant();
    return v === "flip" || v === "roll" ? ":" : null;
  };
  const row = h("span", { class: "m-cd-units", "aria-hidden": "true" }, () => {
    const list = shown(), s = sep(), c = cells(), out: unknown[] = [];
    list.forEach((u, i) => { if (i && s != null) out.push(h("span", { class: "m-cd-sep" }, typeof (s as Node).cloneNode === "function" ? (s as Node).cloneNode(true) : s)); out.push(c[u]); });
    return out;
  });

  // the end: the units give way to the end slot, which plays the end motion when it arrives while on screen
  const endSlot = (): unknown => {
    const e = props.end;
    if (e !== undefined) return typeof e === "function" ? (e as () => unknown)() : e;
    return [h("span", { class: "m-cd-glow", "aria-hidden": "true" }), h("span", { class: "m-cd-end-text" }, endText)];
  };
  let endBox: HTMLElement | null = null;
  const showEnd = computed(() => ended() && props.end !== false);
  const root = h("div", {
    class: () => cx("m-cd", `m-cd-${variant()}`, `m-cd-${val(props.size) ?? "md"}`, showEnd() && "is-ended", val(props.class)),
    role: "timer", "aria-label": () => `${name()}: ${ended() ? endText() : spoken(shown())}`,
  },
  () => (showEnd() ? (endBox = h("div", { class: "m-cd-end" }, untrack(endSlot)) as HTMLElement) : row),
  h("span", { class: "m-sr-only", "aria-live": "polite" }, announce)) as HTMLElement;

  // onEnd once per target; the celebration only when the end arrives while mounted
  let fired = NaN, seen = false;
  effect(() => {
    const done = ended(), tgt = target();
    untrack(() => {
      if (!done) { seen = true; return; }
      if (fired === tgt) return;
      fired = tgt;
      props.onEnd?.();
      const m = conf().end;
      if (!seen || m === false || off()) return;
      // after the end slot is drawn
      queueMicrotask(() => { if (!endBox) return; if (typeof m === "function") m(endBox); else celebrateEnd(endBox); });
    });
  });
  return root;
}
