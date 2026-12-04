// MentionInput (march/entry): a Textarea where trigger characters (`@` people, `#` topics… any list) open a list of
// suggestions at the caret; a chosen item becomes a token kept in a structured value { text, mentions }. A highlight
// layer behind the textarea draws the tokens (text nodes and <mark>s, never HTML strings); Backspace at the end of a
// token removes the whole token. Suggestions are an OptionList in the shared floating panel, driven from the textarea
// with the list-nav keys (focus stays in the field, aria-activedescendant names the option).
import "../../../ui/field.css";
import "../../actions/menu/menu.css";
import "./mention-input.css";
import { signal, computed, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t } from "../../../core/i18n.ts";
import { model, cx, uid, debounce, listNav, fold, type ControlProps } from "../../../forms/util.ts";
import { on, type Handler } from "../../../core/util.ts";
import { floating, virtualAnchor } from "../../../ui/popover.ts";
import { errorText } from "../../../ui/format.ts";
import { locked } from "../../../ui/behave.ts";
import { withColor, type ColorToken } from "../../../theme/colors.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { Textarea } from "../../forms/textarea/index.ts";
import { OptionList, type OptionItem } from "../../forms/option-list/index.ts";

/** One suggestion of a trigger. */
export interface MentionItem {
  id: string | number;
  label: string;
  /** Second line in the list (a handle, a count). */
  hint?: unknown;
  /** Before the label in the list: an icon, an avatar node. */
  icon?: unknown;
  disabled?: boolean;
}
/** A token in the text: `text.slice(start, end)` is `trigger + label`. */
export interface Mention { trigger: string; id: string | number; label: string; start: number; end: number }
/** The value: the plain text and the tokens in it (sorted by start). */
export interface MentionValue { text: string; mentions: Mention[] }

/** A character (or text) that opens a list of suggestions. */
export interface MentionTrigger {
  /** The trigger, e.g. "@" or "#". */
  char: string;
  /** Static suggestions, filtered by the typed text (accent and case-insensitive). */
  items?: readonly MentionItem[] | undefined;
  /** Async suggestions for the typed text (debounced; late answers are ignored). */
  search?: ((query: string) => Promise<readonly MentionItem[]> | readonly MentionItem[]) | undefined;
  /** Draws a list row. */
  renderOption?: ((item: MentionItem) => unknown) | undefined;
  /** Colour token of its tokens (default: the accent). */
  color?: ColorToken | undefined;
  /** Characters after the trigger before suggesting (default 0). */
  minChars?: number | undefined;
  /** The text a picked item puts after the trigger (default: its label). */
  labelOf?: ((item: MentionItem) => string) | undefined;
}

export interface MentionInputLabels {
  searching?: unknown;
  noResults?: unknown;
  searchFailed?: ((message: string) => unknown) | undefined;
}

export interface MentionInputProps extends ControlProps<MentionValue> {
  /** The triggers and where their suggestions come from (default: `@` with no list). @tr Tetikleyiciler ve önerilerinin nereden geldiği (varsayılan: listesiz `@`). */
  triggers?: readonly MentionTrigger[] | undefined;
  /** Placeholder of the textarea. @tr Metin alanının yer tutucusu. */
  placeholder?: string | null | undefined;
  /** Starting height in lines (default 3). @tr Satır cinsinden başlangıç yüksekliği (varsayılan 3). */
  rows?: number | undefined;
  /** Grow with the content (default true). @tr İçerikle birlikte büyür (varsayılan true). */
  autosize?: boolean | undefined;
  /** Wait before an async search, ms (200). @tr Eşzamansız aramadan önce bekleme, ms (200). */
  debounce?: number | undefined;
  /** Most suggestions shown (default 8). @tr Gösterilen en fazla öneri (varsayılan 8). */
  limit?: number | undefined;
  /** Text after a picked token: " " (default) or "" for none. @tr Seçilen belirtecin ardından gelen metin: " " (varsayılan) ya da hiçbiri için "". */
  suffix?: string | undefined;
  /** Token highlight: true (default) or false (plain text, the value still keeps the tokens). @tr Belirteç vurgusu: true (varsayılan) ya da false (düz metin; değer belirteçleri yine tutar). */
  highlight?: boolean | undefined;
  /** A new token pops in: false / "none" turns it off. @tr Yeni belirteç belirerek gelir: false / "none" kapatır. */
  motion?: boolean | "none" | undefined;
  /** The list texts (defaults: "Searching…", "No results", "Search failed: …"). @tr Liste metinleri (varsayılanlar: "Searching…", "No results", "Search failed: …"). */
  labels?: MentionInputLabels | undefined;
  /** Called with the token when an item is picked. @tr Bir öge seçilince belirteçle çağrılır. */
  onMention?: Handler<[mention: Mention, item: MentionItem]> | undefined;
  /** Called with the plain text on every change. @tr Her değişiklikte düz metinle çağrılır. */
  onTextChange?: Handler<[text: string]> | undefined;
}

const EMPTY: MentionValue = { text: "", mentions: [] };
const BEFORE = /[\s([{"'“‘«]/; // a trigger counts at the start or after a space / an opening mark

/** Text where each token is written by `format` (default `@[label](id)`): for storing or sending the value. */
export function mentionMarkup(v: MentionValue, format: (m: Mention) => string = (m) => `${m.trigger}[${m.label}](${m.id})`): string {
  let out = "", at = 0;
  for (const m of [...v.mentions].sort((a, b) => a.start - b.start)) { out += v.text.slice(at, m.start) + format(m); at = m.end; }
  return out + v.text.slice(at);
}

/** Tokens kept after `prev` became `next`: those before the edit stay, those after it move, a touched one is dropped. */
export function shiftMentions(prev: string, next: string, mentions: readonly Mention[], caret?: number): Mention[] {
  let s = 0;
  const max = Math.min(prev.length, next.length);
  while (s < max && prev[s] === next[s]) s++;
  // the edit ends at the caret when it is known (typing the same letter twice stays unambiguous)
  if (caret != null) s = Math.min(s, Math.max(0, caret - Math.max(0, next.length - prev.length)));
  let e = 0;
  while (e < prev.length - s && e < next.length - s && prev[prev.length - 1 - e] === next[next.length - 1 - e]) e++;
  const oldEnd = prev.length - e, delta = next.length - prev.length;
  return mentions.flatMap((m) => (m.end <= s ? [m] : m.start >= oldEnd ? [{ ...m, start: m.start + delta, end: m.end + delta }] : []));
}

interface Query { tr: MentionTrigger; start: number; q: string }

/**
 * `<MentionInput bind:value={$post} triggers={[{ char: "@", search: findPeople }, { char: "#", items: topics }]} />` —
 * `value` is `{ text, mentions: [{ trigger, id, label, start, end }] }`. Keys while the list is open: ↑ / ↓ move,
 * Enter / Tab pick, Escape closes; Backspace right after a token (Delete right before it) removes the whole token.
 */
export function MentionInput(props: MentionInputProps): Element {
  const [get, set] = model<MentionValue>(props, EMPTY);
  const value = (): MentionValue => get() ?? EMPTY;
  const text = signal(untrack(value).text);
  const triggers = (): readonly MentionTrigger[] => props.triggers ?? [{ char: "@" }];
  const query = signal<Query | null>(null), results = signal<MentionItem[]>([]), active = signal(-1);
  const loading = signal(false), failed = signal<string | null>(null);
  const listId = uid("m-mention-list");
  let ta: HTMLTextAreaElement | null = null, wrap!: HTMLElement, marker: HTMLElement | null = null;
  let dismissed = -1, fresh = -1, reqId = 0;
  const motionOff = (): boolean => props.motion === false || props.motion === "none" || still();
  const open = computed(() => !!query() && (loading() || !!failed() || results().length > 0));
  const shownAt = computed(() => (open() ? query()!.start : -1));

  // ---- the value: the textarea writes text; tokens follow the edit
  const write = (next: string, mentions: Mention[]): void => {
    set({ text: next, mentions });
    props.onTextChange?.(next);
  };
  effect(() => { const s = value().text; untrack(() => { if (text.peek() !== s) text.set(s); }); });
  const onText = (next: string): void => {
    const v = untrack(value);
    if (next === v.text) return;
    write(next, shiftMentions(v.text, next, v.mentions, ta?.selectionEnd ?? undefined));
  };

  // ---- suggestions
  const close = (): void => { reqId++; run.cancel(); query.set(null); results.set([]); active.set(-1); loading.set(false); failed.set(null); };
  const run = debounce(async (tr: MentionTrigger, q: string) => {
    const id = ++reqId;
    loading.set(true); failed.set(null);
    try {
      const r = await tr.search!(q);
      if (id === reqId) { results.set(r.slice(0, props.limit ?? 8)); active.set(r.length ? 0 : -1); }
    } catch (e) { if (id === reqId) { results.set([]); failed.set(errorText(e)); } }
    finally { if (id === reqId) loading.set(false); }
  }, props.debounce ?? 200);
  onCleanup(() => { run.cancel(); reqId++; });
  const ask = (qu: Query): void => {
    const was = query.peek();
    query.set(qu);
    if (was && was.tr === qu.tr && was.start === qu.start && was.q === qu.q) return;
    if (qu.q.length < (qu.tr.minChars ?? 0)) { reqId++; run.cancel(); results.set([]); loading.set(false); return; }
    if (qu.tr.search) { loading.set(true); run(qu.tr, qu.q); return; }
    const f = fold(qu.q);
    const r = (qu.tr.items ?? []).filter((x) => fold(x.label).includes(f)).slice(0, props.limit ?? 8);
    results.set(r); active.set(r.length ? 0 : -1);
  };
  /** Find a trigger before the caret (no space between them, not inside a token) and ask for its suggestions. */
  const detect = (): void => {
    if (!ta || locked(props)) return close();
    const caret = ta.selectionStart ?? 0;
    if (ta.selectionEnd !== caret) return close();
    const v = ta.value, ms = untrack(value).mentions;
    if (ms.some((m) => caret > m.start && caret <= m.end)) return close();
    for (let i = caret - 1; i >= 0 && caret - i <= 64; i--) {
      const tr = triggers().find((x) => x.char && v.startsWith(x.char, i));
      if (tr && (i === 0 || BEFORE.test(v[i - 1]!)) && !ms.some((m) => i >= m.start && i < m.end)) {
        if (i === dismissed) return;
        return ask({ tr, start: i, q: v.slice(i + tr.char.length, caret) });
      }
      if (/\s/.test(v[i]!)) break;
    }
    dismissed = -1;
    close();
  };
  const pick = (i: number): void => {
    const qu = query.peek(), item = results.peek()[i];
    if (!qu || !item || item.disabled || !ta) return;
    const v = untrack(value), caret = ta.selectionStart ?? v.text.length;
    const label = qu.tr.labelOf ? qu.tr.labelOf(item) : item.label;
    const token = qu.tr.char + label, rest = v.text.slice(caret);
    const after = props.suffix ?? " ", gap = after && rest.startsWith(after) ? "" : after;
    const next = v.text.slice(0, qu.start) + token + gap + rest;
    const delta = next.length - v.text.length;
    const m: Mention = { trigger: qu.tr.char, id: item.id, label, start: qu.start, end: qu.start + token.length };
    const kept = v.mentions.flatMap((x) => (x.end <= qu.start ? [x] : x.start >= caret ? [{ ...x, start: x.start + delta, end: x.end + delta }] : []));
    fresh = m.start;
    close();
    text.set(next);
    write(next, [...kept, m].sort((a, b) => a.start - b.start));
    const at = m.end + after.length, el = ta;
    // the textarea gets the new text when this event's batch ends: place the caret after that
    queueMicrotask(() => { el.focus(); el.setSelectionRange?.(at, at); });
    props.onMention?.(m, item);
  };
  const nav = listNav({ count: () => results.peek().length, active, onPick: pick, isOpen: () => open.peek() });

  // ---- keys: the list first, then whole-token deletion
  const onKeyDown = (e: KeyboardEvent): void => {
    if (!ta) return;
    if (open.peek()) {
      if (nav(e)) return;
      if (e.key === "Tab" && active.peek() >= 0) { e.preventDefault(); pick(active.peek()); return; }
      if (e.key === "Escape") { e.preventDefault(); dismissed = query.peek()?.start ?? -1; close(); return; }
    }
    if ((e.key === "Backspace" || e.key === "Delete") && !locked(props)) {
      const caret = ta.selectionStart ?? 0;
      if (ta.selectionEnd !== caret) return;
      const v = untrack(value);
      const m = v.mentions.find((x) => (e.key === "Backspace" ? x.end === caret : x.start === caret));
      if (!m) return;
      e.preventDefault();
      const next = v.text.slice(0, m.start) + v.text.slice(m.end);
      const len = m.end - m.start;
      text.set(next);
      write(next, v.mentions.filter((x) => x !== m).map((x) => (x.start >= m.end ? { ...x, start: x.start - len, end: x.end - len } : x)));
      const el = ta;
      queueMicrotask(() => el.setSelectionRange?.(m.start, m.start));
    }
  };

  // ---- the highlight layer: the same text, tokens as <mark>, a zero-width marker where the list is anchored
  const mirror = (): unknown => {
    const v = value(), qu = query(), out: unknown[] = [];
    let at = 0;
    const plain = (to: number): void => {
      if (qu && qu.start >= at && qu.start < to) {
        out.push(v.text.slice(at, qu.start), h("span", { class: "m-mention-at", ref: (x: HTMLElement) => { marker = x; } }));
        at = qu.start;
      }
      if (to > at) out.push(v.text.slice(at, to));
      at = Math.max(at, to);
    };
    for (const m of v.mentions) {
      if (m.start < at || m.end > v.text.length) continue;
      plain(m.start);
      const tr = triggers().find((x) => x.char === m.trigger);
      const mark = h("mark", { class: "m-mention-token", "data-trigger": m.trigger, ref: (x: HTMLElement) => {
        if (m.start === fresh && !motionOff()) { fresh = -1; queueMicrotask(() => play(x, [{ filter: "blur(3px) brightness(1.6)", opacity: 0 }, { filter: "none", opacity: 1 }], { duration: 320, easing: "out", fill: "none" })); }
      } }, v.text.slice(m.start, m.end));
      out.push(withColor(mark, tr?.color));
      at = m.end;
    }
    plain(v.text.length);
    out.push(String.fromCharCode(0x200b)); // a zero-width space: a last empty line keeps its height
    return out;
  };

  const status = (): unknown => {
    const l = props.labels;
    return h("div", { class: "m-listbox-status", role: "status" },
      failed() ? (l?.searchFailed ? l.searchFailed(failed()!) : t`Search failed: ${failed()}`) : loading() ? l?.searching ?? t`Searching…` : l?.noResults ?? t`No results`);
  };
  const rows = computed(() => results().map((x): OptionItem<MentionItem> => ({ value: x, label: x.label, hint: x.hint, icon: x.icon, disabled: !!x.disabled })));
  const panel = (): unknown => floating({
    anchor: virtualAnchor(() => marker?.getBoundingClientRect(), () => wrap), class: "m-listbox m-mention-list", role: null,
    onClose: () => { dismissed = query.peek()?.start ?? -1; close(); },
    children: h(OptionList<MentionItem>, {
      id: listId, keys: false, active, check: false, size: "sm", options: rows, value: null, empty: status,
      label: () => props["aria-label"] ?? props.ariaLabel ?? undefined,
      onPick: (x: MentionItem) => pick(results.peek().indexOf(x)),
      ...(query.peek()?.tr.renderOption ? { renderOption: (it: OptionItem<MentionItem>) => query.peek()!.tr.renderOption!(it.value) } : null),
    }),
  });

  const field = h(Textarea, {
    get id() { return props.id; }, get name() { return props.name; }, get "aria-label"() { return props["aria-label"] ?? props.ariaLabel; },
    get labelledby() { return props.labelledby; }, get describedby() { return props.describedby; },
    get disabled() { return props.disabled; }, get readonly() { return props.readonly; }, get required() { return props.required; }, get invalid() { return props.invalid; },
    get placeholder() { return props.placeholder; }, rows: props.rows ?? 3, autosize: props.autosize,
    class: "m-mention-field", value: text, onChange: onText, onKeyDown, onFocus: props.onFocus,
    onBlur: (e: FocusEvent) => { close(); props.onBlur?.(e); },
    ref: (x: HTMLTextAreaElement) => {
      ta = x;
      x.setAttribute("aria-autocomplete", "list");
      effect(() => {
        const o = open();
        x.setAttribute("aria-expanded", String(o));
        if (o) x.setAttribute("aria-controls", listId); else x.removeAttribute("aria-controls");
        const a = active();
        if (o && a >= 0 && results()[a]) x.setAttribute("aria-activedescendant", `${listId}-${a}`); else x.removeAttribute("aria-activedescendant");
      });
      on(x, "scroll", () => { const m = wrap?.querySelector<HTMLElement>(".m-mention-hl"); if (m) m.scrollTop = x.scrollTop; });
    },
  });

  wrap = h("div", {
    class: () => cx("m-mention", props.highlight === false && "is-plain", props.disabled && "is-disabled", props.class as string),
    // the caret moved (typing, arrows, a click): look for a trigger before it
    onInput: () => queueMicrotask(detect), onKeyUp: (e: KeyboardEvent) => { if (!/^(Arrow(Up|Down)|Enter|Tab|Escape)$/.test(e.key) || !open.peek()) detect(); },
    onPointerUp: () => queueMicrotask(detect),
  },
  props.highlight === false ? null : h("div", { class: "m-mention-hl", "aria-hidden": "true" }, mirror),
  field,
  // one panel per trigger position (placed at its marker); typing after the trigger keeps it
  () => (shownAt() >= 0 ? panel() : null)) as HTMLElement;
  return wrap;
}
