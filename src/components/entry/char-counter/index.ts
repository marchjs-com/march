// CharCounter (march/entry): the counter of a text field. Give it the field's value (an accessor) or wrap the field
// with it. It counts what a reader counts: graphemes (an emoji, a Turkish "ğ" written as g + ˘ count once), or words,
// or bytes, or your own measure; shows "120 / 280" or a small ring that fills (ProgressRing), turns warning near the
// limit and danger over it, and shows the overflow as "-12". Screen readers hear it politely only when it crosses a
// threshold (near the limit, over it, back under), never on every key.
import "./char-counter.css";
import { signal, computed, effect, untrack, onCleanup, getOwner } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, uid, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { live } from "../../../forms/util.ts";
import { formatCount } from "../../../ui/format.ts";
import { play, type Played } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { ProgressRing } from "../../data/progress-ring/index.ts";
import { LiveStatus } from "../../feedback/live-status/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** What is counted: "graphemes" (default: what a reader sees as one letter), "words", "bytes" (UTF-8) or your own. */
export type CountMode = "graphemes" | "words" | "bytes" | ((text: string) => number);
/** Where the count is: under the warning line, near the limit, or over it. */
export type CountLevel = "ok" | "warn" | "over";

type Seg = { segment(s: string): Iterable<{ isWordLike?: boolean }> };
const segmenter = (by: "grapheme" | "word"): Seg | null => {
  const S = (Intl as unknown as { Segmenter?: new (l?: string, o?: object) => Seg }).Segmenter;
  return S ? new S(undefined, { granularity: by }) : null;
};
let graphemes: Seg | null | undefined, words: Seg | null | undefined;

/** Count a text: graphemes (emoji and combined letters once), words, UTF-8 bytes or your own measure. */
export function countText(text: string, mode: CountMode = "graphemes"): number {
  const s = String(text ?? "");
  if (typeof mode === "function") return mode(s);
  if (mode === "bytes") return new TextEncoder().encode(s).length;
  if (mode === "words") {
    words ??= segmenter("word");
    if (!words) return s.split(/\s+/).filter(Boolean).length;
    let n = 0;
    for (const w of words.segment(s)) if (w.isWordLike) n++;
    return n;
  }
  graphemes ??= segmenter("grapheme");
  if (!graphemes) return Array.from(s).length;
  let n = 0;
  for (const _ of graphemes.segment(s)) n++;
  return n;
}

/** Own texts (each a function of the numbers). */
export interface CharCounterLabels {
  /** The visible count (default "120 / 280"; over the limit "-12"). */
  count?: ((count: number, max: number) => string) | undefined;
  /** What a screen reader hears for the count (default "Characters: 120 of 280"). */
  total?: ((count: number, max: number) => string) | undefined;
  /** Said when the warning line is crossed (default "Characters left: 20"). */
  left?: ((remaining: number) => string) | undefined;
  /** Said when the limit is passed (default "Characters over the limit: 12"). */
  over?: ((over: number) => string) | undefined;
}

/** A gentle movement when the level changes: "pulse" (default), "none" / false, or your own `(el, level) => playback`. */
export type CharCounterMotion = "pulse" | "none" | false | ((el: HTMLElement, level: CountLevel) => Played | void);

export interface CharCounterProps {
  /** The field's text: an accessor (`() => $bio`) or a value. Without it CharCounter reads the input or textarea it wraps. @tr Alanın metni: bir erişimci (`() => $bio`) ya da değer. Verilmezse CharCounter sardığı input ya da textarea'yı okur. */
  value?: MaybeFn<string | null | undefined>;
  /** The limit. @tr Sınır. */
  max: MaybeFn<number>;
  /** What is counted: "graphemes" (default), "words", "bytes" or `(text) => number`. @tr Ne sayılır: "graphemes" (varsayılan), "words", "bytes" ya da `(text) => number`. */
  count?: CountMode | undefined;
  /** "text" ("120 / 280", default) or "ring" (a small ring that fills, with what is left near the limit). @tr "text" ("120 / 280", varsayılan) ya da "ring" (dolan küçük bir halka; sınıra yakınken kalanı gösterir). */
  variant?: MaybeFn<"text" | "ring" | undefined>;
  /** Where the warning starts, as a share of the limit (default 0.9). @tr Uyarının başladığı yer, sınırın oranı olarak (varsayılan 0.9). */
  warnAt?: MaybeFn<number | undefined>;
  /** Diameter of the ring in px (default 22). @tr Halkanın px cinsinden çapı (varsayılan 22). */
  size?: number | undefined;
  /** Say the threshold crossings politely (default true). @tr Eşik geçişlerini kibarca söyler (varsayılan true). */
  announce?: boolean | undefined;
  /** Link the wrapped field to the counter with aria-describedby (default true). @tr Sarılan alanı aria-describedby ile sayaca bağlar (varsayılan true). */
  describe?: boolean | undefined;
  /** Called when the level changes: `(level, count)`. @tr Düzey değişince çağrılır: `(level, count)`. */
  onLevelChange?: Handler<[level: CountLevel, count: number]> | undefined;
  /** Own texts: count(n, max), total(n, max), left(n), over(n). @tr Kendi metinlerin: count(n, max), total(n, max), left(n), over(n). */
  labels?: CharCounterLabels | undefined;
  /** The ring's sweep and a pulse on a level change: "pulse" (default), "none" / false, or `(el, level) => playback`. @tr Halkanın dolması ve düzey değişince bir nabız: "pulse" (varsayılan), "none" / false ya da `(el, level) => playback`. */
  motion?: MaybeFn<CharCounterMotion | undefined>;
  /** The field to count (wrap mode). @tr Sayılacak alan (sarma kipi). */
  children?: unknown;
  /** Extra classes on the counter. @tr Sayaca eklenen sınıflar. */
  class?: ClassProp;
}

/**
 * The counter of a text field: `<CharCounter value={() => $bio} max={160} />` under it, or around it:
 * `<CharCounter max={280} variant="ring"><Textarea bind:value={$post} /></CharCounter>`.
 */
export function CharCounter(props: CharCounterProps): unknown {
  const typed = signal("");
  const text = (): string => (props.value !== undefined ? val(props.value) ?? "" : typed());
  const max = (): number => Math.max(0, val(props.max) ?? 0);
  const n = computed(() => countText(text(), props.count ?? "graphemes"));
  const level = computed<CountLevel>(() => { const m = max(), c = n(); return c > m ? "over" : m > 0 && c >= Math.ceil(m * (val(props.warnAt) ?? 0.9)) ? "warn" : "ok"; });
  const unit = (): string => (props.count === "words" ? "words" : props.count === "bytes" ? "bytes" : "characters");
  const fmt = (x: number): string => formatCount(x, "full");
  const leftText = (r: number): string => props.labels?.left?.(r) ?? (unit() === "words" ? t`Words left: ${fmt(r)}` : unit() === "bytes" ? t`Bytes left: ${fmt(r)}` : t`Characters left: ${fmt(r)}`);
  const overText = (o: number): string => props.labels?.over?.(o) ?? (unit() === "words" ? t`Words over the limit: ${fmt(o)}` : unit() === "bytes" ? t`Bytes over the limit: ${fmt(o)}` : t`Characters over the limit: ${fmt(o)}`);
  const totalText = (c: number, m: number): string => props.labels?.total?.(c, m) ?? (unit() === "words" ? t`Words: ${fmt(c)} of ${fmt(m)}` : unit() === "bytes" ? t`Bytes: ${fmt(c)} of ${fmt(m)}` : t`Characters: ${fmt(c)} of ${fmt(m)}`);
  const shown = (): string => {
    const c = n(), m = max();
    if (props.labels?.count) return props.labels.count(c, m);
    if (c > m) return `-${fmt(c - m)}`;
    return val(props.variant) === "ring" ? (level() === "warn" ? fmt(m - c) : "") : `${fmt(c)} / ${fmt(m)}`;
  };
  const id = uid("m-chc");
  const said = signal("");
  let face!: HTMLElement;
  let playing: Played | void;

  // a level change: said once (politely), told to the app, and a small pulse of the counter
  let last: CountLevel | null = null;
  effect(() => {
    const lv = level(), c = n();
    untrack(() => {
      if (last === null) { last = lv; return; }
      if (lv === last) return;
      const was = last;
      last = lv;
      props.onLevelChange?.(lv, c);
      if (props.announce !== false) said.set(lv === "over" ? overText(c - max()) : lv === "warn" ? leftText(max() - c) : was === "over" ? leftText(max() - c) : "");
      const m = val(props.motion) ?? "pulse";
      playing?.cancel();
      if (!face || still(m)) return;
      playing = typeof m === "function" ? m(face, lv) : play(face, [{ transform: "scale(1)" }, { transform: "scale(1.12)" }, { transform: "scale(1)" }], { duration: 260, easing: "out", fill: "none" });
    });
  });

  face = h("span", {
    class: () => cx("m-chc", `m-chc-${val(props.variant) ?? "text"}`, `is-${level()}`, val(props.class)), id,
  },
  () => (val(props.variant) === "ring"
    ? h("span", { class: "m-chc-ring", "aria-hidden": "true" }, h(ProgressRing, {
      value: live(() => Math.min(n(), max())), max: live(max), size: props.size ?? 22, thickness: Math.max(2, Math.round((props.size ?? 22) / 8)),
      color: live(() => (level() === "over" ? "danger" : level() === "warn" ? "warning" : "primary")), format: (_v: unknown) => "",
      animate: live(() => !still(val(props.motion))),
    }))
    : null),
  h("span", { class: "m-chc-num", "aria-hidden": "true" }, shown),
  h("span", { class: "m-sr-only" }, () => totalText(n(), max()))) as HTMLElement;

  const status = props.announce === false ? null : h(LiveStatus, { visible: false, text: said });
  if (props.value !== undefined || props.children == null) return [face, status];

  // wrap mode: read the input or textarea inside, follow its typing, and point its aria-describedby at the counter
  const read = (e: Event): void => { const el = e.target as HTMLInputElement | null; if (el && "value" in el) typed.set(String(el.value ?? "")); };
  const box = h("div", { class: "m-chc-wrap", onInput: read, onChange: read }, props.children, h("div", { class: "m-chc-foot" }, face, status)) as HTMLElement;
  const attach = (): void => {
    const el = box.querySelector<HTMLInputElement>("input, textarea");
    if (!el) return;
    typed.set(String(el.value ?? ""));
    if (props.describe === false) return;
    const ids = (el.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean);
    if (!ids.includes(id)) el.setAttribute("aria-describedby", [...ids, id].join(" "));
    if (getOwner()) onCleanup(() => el.setAttribute("aria-describedby", (el.getAttribute("aria-describedby") ?? "").split(/\s+/).filter((x) => x && x !== id).join(" ")));
  };
  attach();
  if (!untrack(typed)) queueMicrotask(attach);
  return box;
}
