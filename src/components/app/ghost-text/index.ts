// GhostText (march/app): the faint completion after the caret of a text field, as code editors and mail apps show
// it. Tab (or → at the end) takes it, Ctrl+→ takes the next word, Escape drops it; the value never changes until a
// suggestion is taken. The suggestion comes from the app (`suggest({ text, caret, signal })`, a function: a model, a
// word list, the last entries), asked after a pause in typing; a newer keystroke aborts the question before.
//
// Three forms, one behaviour:
//   ghostText(field, { suggest })                 the behaviour on any <input> / <textarea> (also `use:ghostText`)
//   extend([TextInput, Textarea], ghostTextExtension)   gives TextInput and Textarea a `ghost` prop
//   <GhostText field={el} text={$s} />            the element itself: a mirror over the field that draws the text
//                                                 faintly where the caret is (what the behaviour draws; m:parts reaches it)
import "./ghost-text.css";
import { h } from "../../../dom/h.ts";
import { signal, effect, untrack, createRoot, onCleanup, getOwner } from "../../../core/reactive.ts";
import { t, messages } from "../../../core/i18n.ts";
import { cx, val, on, later, uid, rest, type ClassProp, type MaybeFn, type Handler } from "../../../ui/util.ts";
import { observeSize, owned } from "../../../ui/observe.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { defineExtension } from "../../../dom/extend.ts";
import { LiveStatus } from "../../feedback/live-status/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** A text field the ghost can sit on. */
export type GhostField = HTMLInputElement | HTMLTextAreaElement;
/** What `suggest` is asked with: the whole text, the caret and a signal that aborts when the text changes again. */
export interface GhostContext { text: string; caret: number; before: string; signal: AbortSignal }
/** The suggestion hook: the text to write after the caret ("" / null: none). */
export type GhostSuggest = (ctx: GhostContext) => string | null | undefined | Promise<string | null | undefined>;
/** How the ghost appears: "blur" (default: sharpens while it fades in), "fade", your own `(el) => …`, or `false`. */
export type GhostMotion = "blur" | "fade" | false | "none" | ((el: HTMLElement) => unknown);
/** Texts of the ghost: the hint screen readers get, and how a new suggestion is announced. */
export interface GhostTextLabels { hint?: string; announce?: (suggestion: string) => string }

export interface GhostTextOptions {
  /** The suggestion hook (required): `({ text, caret, before, signal }) => string | Promise<string>`. @tr Öneri kancası (zorunlu): `({ text, caret, before, signal }) => string | Promise<string>`. */
  suggest: GhostSuggest;
  /** Pause in typing before asking, in ms (default 250). @tr Sormadan önce yazmadaki duraklama, ms (varsayılan 250). */
  debounce?: number | undefined;
  /** Characters before the caret needed before asking (default 1). @tr Sormak için imleçten önce gereken karakter sayısı (varsayılan 1). */
  minLength?: number | undefined;
  /** Keys that take the whole suggestion (default Tab and → at the end; → is ← in right-to-left text). @tr Önerinin tamamını alan tuşlar (varsayılan Tab ve sondayken →; sağdan sola metinde ←). */
  acceptKeys?: readonly ("Tab" | "ArrowRight")[] | undefined;
  /** Ctrl+→ (Alt+→ on a Mac) takes the next word (default true). @tr Ctrl+→ (Mac'te Alt+→) sonraki kelimeyi alır (varsayılan true). */
  wordKey?: boolean | undefined;
  /** How the ghost appears (default "blur"). @tr Hayaletin beliriş biçimi (varsayılan "blur"). */
  motion?: GhostMotion | undefined;
  /** Own texts: the screen reader hint ("Tab to accept") and the announcement. @tr Kendi metinler: ekran okuyucu ipucu ("Tab to accept") ve duyuru. */
  labels?: GhostTextLabels | undefined;
  /** Called after a suggestion (or a word of it) was taken. @tr Bir öneri (ya da bir kelimesi) alındıktan sonra çağrılır. */
  onAccept?: Handler<[text: string, how: "all" | "word"]> | undefined;
  /** Called when Escape drops a suggestion. @tr Escape bir öneriyi bıraktığında çağrılır. */
  onDismiss?: Handler<[suggestion: string]> | undefined;
  /** Extra classes on the ghost layer. @tr Hayalet katmanına eklenen sınıflar. */
  class?: string | undefined;
}

/** Props of GhostText, the layer drawn over a field. */
export interface GhostTextProps {
  /** The input or textarea the layer sits on. @tr Katmanın üstünde durduğu input ya da textarea. */
  field: GhostField;
  /** The suggestion to draw after the caret ("" draws nothing). @tr İmleçten sonra çizilecek öneri ("" hiçbir şey çizmez). */
  text: MaybeFn<string | null | undefined>;
  /** How it appears (default "blur"): "fade", your own `(el) => …`, or `false`. @tr Beliriş biçimi (varsayılan "blur"): "fade", kendi `(el) => …` fonksiyonun ya da `false`. */
  motion?: GhostMotion | undefined;
  /** Extra classes on the layer. @tr Katmana eklenen sınıflar. */
  class?: ClassProp;
  /** Other attributes (`data-*`) go to the layer. */
  [attr: string]: unknown;
}

// the field's own text metrics, copied to the mirror so the ghost lands right after the caret
const COPY = ["font-family", "font-size", "font-weight", "font-style", "font-stretch", "font-variant", "letter-spacing", "word-spacing", "line-height", "text-transform", "text-indent", "text-align", "tab-size", "direction",
  "padding-top", "padding-right", "padding-bottom", "padding-left", "border-top-width", "border-right-width", "border-bottom-width", "border-left-width", "box-sizing"];
const px = (n: number): string => `${Math.max(0, n)}px`;

/**
 * The ghost layer: a mirror of the field, laid exactly over it, whose text is invisible up to the caret and shows the
 * suggestion after it, faint. Never takes input (pointer-events none) and is hidden from assistive technology (the
 * behaviour announces the suggestion itself). `<GhostText field={el} text={$suggestion} />`
 */
export function GhostText(props: GhostTextProps): Element {
  const field = props.field;
  // no field yet (drawn before its input exists): an empty layer, nothing to follow
  if (!field) return h("div", { class: () => cx("m-ghost-text", val(props.class)), "aria-hidden": "true" }) as HTMLElement;
  const ghost = h("span", { class: "m-ghost-text-hint" }) as HTMLElement;
  const typed = document.createTextNode("");
  const layer = h("div", { ...rest(props, ["field", "text", "motion"]), class: () => cx("m-ghost-text", field.tagName === "TEXTAREA" ? "m-ghost-text-multi" : "m-ghost-text-line", val(props.class)), "aria-hidden": "true" }, typed, ghost) as HTMLElement;
  // place and dress the mirror like the field (read once per suggestion: the field's look rarely changes)
  const place = (): void => {
    const cs = globalThis.getComputedStyle?.(field);
    const st = layer.style;
    if (cs) for (const k of COPY) { const v = cs.getPropertyValue(k); if (v) st.setProperty(k, v); }
    st.setProperty("left", px(field.offsetLeft ?? 0));
    st.setProperty("top", px(field.offsetTop ?? 0));
    st.setProperty("width", px(field.offsetWidth ?? 0));
    st.setProperty("height", px(field.offsetHeight ?? 0));
    // a textarea's scrollbar narrows its text: the mirror wraps at the same width
    const bar = (field.offsetWidth ?? 0) - (field.clientWidth ?? 0) - (parseFloat(cs?.getPropertyValue("border-left-width") || "0") + parseFloat(cs?.getPropertyValue("border-right-width") || "0"));
    if (bar > 0 && cs) st.setProperty("padding-right", px(parseFloat(cs.getPropertyValue("padding-right") || "0") + bar));
  };
  const scroll = (): void => { layer.scrollTop = field.scrollTop; layer.scrollLeft = field.scrollLeft; };
  let shown = "";
  effect(() => {
    const s = val(props.text) ?? "";
    untrack(() => {
      const caret = field.selectionStart ?? field.value.length;
      typed.data = field.value.slice(0, caret);
      const grew = !!s && !(shown && shown.endsWith(s)); // a new suggestion, not the rest of one typed through
      ghost.textContent = s;
      shown = s;
      layer.classList.toggle("is-shown", !!s);
      if (!s) return;
      place();
      scroll();
      const m = props.motion;
      if (!grew || still(m)) return;
      if (typeof m === "function") m(ghost);
      else play(ghost, m === "fade" ? { opacity: [0, 1] } : { opacity: [0, 1], filter: ["blur(3px)", "blur(0px)"] }, { duration: 180, easing: "out" });
    });
  });
  on(field, "scroll", scroll, { passive: true });
  observeSize(field, () => { if (shown) place(); });
  return layer;
}

/**
 * The ghost behaviour on a field: `ghostText(input, { suggest })`, or as an action `<input use:ghostText={[ghostText,
 * { suggest }]} />`. Returns a function that takes it off (also run with the owner).
 */
export function ghostText(field: GhostField, opts: GhostTextOptions): () => void {
  return owned(createRoot((dispose) => { attach(field, opts); return dispose; }));
}

function attach(field: GhostField, o: GhostTextOptions): void {
  const suggestion = signal("");
  const said = signal("");
  const hintId = uid("m-ghost");
  const multi = field.tagName === "TEXTAREA";
  let base = "", ask: AbortController | null = null, timer: ReturnType<typeof setTimeout> | undefined, composing = false;
  const caret = (): number => field.selectionStart ?? field.value.length;
  const collapsed = (): boolean => (field.selectionEnd ?? caret()) === caret();
  // the ghost stands only at the end of a line: text after the caret would sit under it
  const atLineEnd = (): boolean => { const c = field.value.charAt(caret()); return c === "" || c === "\n"; };
  const lockedNow = (): boolean => field.disabled || field.readOnly;
  const describe = (on: boolean): void => {
    const ids = (field.getAttribute("aria-describedby") ?? "").split(/\s+/).filter((x) => x && x !== hintId);
    if (on) ids.push(hintId);
    if (ids.length) field.setAttribute("aria-describedby", ids.join(" ")); else field.removeAttribute("aria-describedby");
  };
  const show = (s: string): void => { if (s) mount(); suggestion.set(s); describe(!!s); };
  const clear = (): void => { clearTimeout(timer); ask?.abort(); ask = null; if (suggestion.peek()) show(""); };
  const request = (): void => {
    clearTimeout(timer); ask?.abort(); ask = null;
    const before = field.value.slice(0, caret());
    if (composing || lockedNow() || !collapsed() || !atLineEnd() || before.length < (o.minLength ?? 1) || !before.trim()) return;
    timer = later(() => {
      const ctl = new AbortController();
      ask = ctl;
      const text = field.value, at = caret();
      Promise.resolve(o.suggest({ text, caret: at, before: text.slice(0, at), signal: ctl.signal })).then((r) => {
        if (ctl.signal.aborted || field.value !== text || caret() !== at) return;
        let s = r ?? "";
        if (!multi) s = s.split("\n")[0] ?? "";
        if (!s.trim()) return;
        base = text.slice(0, at);
        show(s);
        said.set(o.labels?.announce?.(s) ?? `${t`Suggestion`}: ${s}`);
      }, () => { /* the hook failed or was aborted: no ghost */ });
    }, o.debounce ?? 250);
  };
  // write `piece` at the caret as typing would, so bind:value, onChange and undo see an ordinary edit
  const take = (piece: string, how: "all" | "word"): void => {
    const at = caret(), v = field.value;
    field.value = v.slice(0, at) + piece + v.slice(at);
    field.setSelectionRange?.(at + piece.length, at + piece.length);
    const rest = suggestion.peek().slice(piece.length);
    base = field.value.slice(0, at + piece.length);
    suggestion.set(rest);
    if (!rest) describe(false);
    field.dispatchEvent(new Event("input", { bubbles: true }));
    o.onAccept?.(piece, how);
  };
  const rtl = (): boolean => globalThis.getComputedStyle?.(field)?.getPropertyValue("direction") === "rtl";
  on<KeyboardEvent>(field, "keydown", (e) => {
    const s = suggestion.peek();
    if (!s || e.defaultPrevented || composing) return;
    const fwd = rtl() ? "ArrowLeft" : "ArrowRight";
    const keys = o.acceptKeys ?? ["Tab", "ArrowRight"];
    const wordMod = e.ctrlKey || e.altKey;
    if (e.key === fwd && wordMod && o.wordKey !== false) {
      e.preventDefault();
      take(/^\s*\S+/.exec(s)?.[0] ?? s, "word");
    } else if ((e.key === "Tab" && keys.includes("Tab") && !e.shiftKey && !wordMod && !e.metaKey) || (e.key === fwd && keys.includes("ArrowRight") && !wordMod && !e.shiftKey && !e.metaKey && collapsed() && atLineEnd())) {
      e.preventDefault();
      take(s, "all");
    } else if (e.key === "Escape") {
      // the Escape is the ghost's: a dialog around the field stays open
      e.preventDefault(); e.stopPropagation();
      clear();
      o.onDismiss?.(s);
    }
  });
  on(field, "input", () => {
    if (composing) return;
    // typed what the ghost said: the ghost shrinks, nothing is asked
    const before = field.value.slice(0, caret()), s = suggestion.peek();
    if (s && collapsed() && atLineEnd() && before.startsWith(base)) {
      const typedNow = before.slice(base.length);
      if (typedNow && s.startsWith(typedNow) && typedNow.length < s.length) { base = before; suggestion.set(s.slice(typedNow.length)); return; }
      if (!typedNow) return; // our own take()
    }
    clear();
    request();
  });
  on(field, "compositionstart", () => { composing = true; clear(); });
  on(field, "compositionend", () => { composing = false; request(); });
  on(field, "blur", clear);
  on(field, "focus", () => mount());
  // the caret moved away (a click, Home, arrows): the ghost goes
  const moved = (): void => { if (suggestion.peek() && (field.value.slice(0, caret()) !== base || !collapsed())) clear(); };
  on(field, "pointerup", moved);
  on(field, "keyup", moved);
  onCleanup(() => { clearTimeout(timer); ask?.abort(); describe(false); });

  const layer = h(GhostText, { field, text: suggestion, motion: o.motion, class: o.class }) as Element;
  const sr = h("span", { class: "m-ghost-text-sr" }, h(LiveStatus, { visible: false, text: said, help: o.labels?.hint ?? t`Tab to accept the suggestion, Escape to dismiss it.`, helpId: hintId, helpClass: "m-sr-only" })) as Element;
  // beside the field; an action runs before its element is placed, so this waits for the first suggestion then
  function mount(): void {
    const parent = field.parentNode;
    if (!parent || layer.parentNode === parent) return;
    parent.insertBefore(layer, field.nextSibling);
    parent.insertBefore(sr, layer.nextSibling);
  }
  mount();
  onCleanup(() => { layer.remove(); sr.remove(); });
}

/** The `ghost` prop the extension gives a component: a suggest hook, or the options. */
export type GhostProp = GhostSuggest | GhostTextOptions | null | undefined | false;
/**
 * Gives TextInput and Textarea (or any component whose root is or holds an input / textarea) a `ghost` prop:
 * `extend([TextInput, Textarea], ghostTextExtension)`, then `<TextInput ghost={suggest} />` or
 * `<Textarea ghost={{ suggest, debounce: 400 }} />`.
 */
export const ghostTextExtension = defineExtension<{ ghost: GhostProp }>({
  name: "ghostText",
  props: { ghost: { type: "any", doc: "A suggest hook or ghost text options: the faint completion after the caret." } },
  setup({ props, roots }) {
    effect(() => {
      const g = props.ghost;
      if (!g) return;
      const root = roots()[0];
      const field = (root && /^(INPUT|TEXTAREA)$/.test(root.tagName) ? root : root?.querySelector("input, textarea")) as GhostField | null | undefined;
      if (!field) return;
      untrack(() => { const stop = ghostText(field, typeof g === "function" ? { suggest: g } : g); if (getOwner()) onCleanup(stop); });
    });
  },
});
