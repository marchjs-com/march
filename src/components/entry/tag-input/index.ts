// TagInput (march/entry): free tags typed into one field. The text field is a Combobox (suggestions, async search,
// keys and the list panel are all its own; a plain TextInput when there is nothing to suggest) and every tag is a Chip
// with its own colour token. Typing or pasting a delimiter splits the text into tags; Enter adds what is typed;
// Backspace on the empty field removes the last tag. Tags reorder by dragging (the drag behavior) or with Alt / Ctrl +
// arrows on a focused tag, and enter, leave and move on the motion engine (animateList, loaded only when motion is on).
import "../../../ui/field.css";
import "./tag-input.css";
import { signal, computed, untrack, onCleanup, type Signal } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { For } from "../../../dom/for.ts";
import { t, locale } from "../../../core/i18n.ts";
import { model, cx, uid, normOptions, type ControlProps, type OptionsProp, type Option } from "../../../forms/util.ts";
import { isRtl, type Handler } from "../../../core/util.ts";
import { locked } from "../../../ui/behave.ts";
import { roving } from "../../../ui/focus.ts";
import { owned } from "../../../ui/observe.ts";
import { hashString } from "../../../ui/format.ts";
import { withColor, type ColorToken } from "../../../theme/colors.ts";
import { draggable } from "../../../behaviors/drag/index.ts";
import { dragGhost, type DragGhost } from "../../../behaviors/drag/ghost.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { Chip } from "../../actions/chip/index.ts";
import { Combobox } from "../../forms/combobox/index.ts";
import { TextInput } from "../../forms/text-input/index.ts";
import type { ListPreset } from "../../../motion/list.ts";
import type { IconProp } from "../../../icons/types.ts";

/** Why a tag was not added. */
export type TagRejection = "invalid" | "duplicate" | "limit";

/** The texts TagInput writes itself (all translated by default). */
export interface TagInputLabels {
  /** Accessible name of a tag: `(tag, position, count)` (default "React, 2 of 5"). */
  tag?: ((tag: string, position: number, count: number) => string) | undefined;
  /** Name of a tag's remove button (default "Remove React"). */
  remove?: ((tag: string) => string) | undefined;
  /** Announced when a tag is added. */
  added?: ((tag: string) => string) | undefined;
  /** Announced when a tag is removed. */
  removed?: ((tag: string) => string) | undefined;
  /** Announced when a tag is moved. */
  moved?: ((tag: string, position: number, count: number) => string) | undefined;
  /** Error for a duplicate. */
  duplicate?: ((tag: string) => string) | undefined;
  /** Error for a tag `validate` refused with `false`. */
  invalid?: ((tag: string) => string) | undefined;
  /** Error and placeholder at the limit. */
  limit?: ((max: number) => string) | undefined;
  /** The list's line when nothing matches the typed text (default `Press Enter to add "…"`). */
  enterToAdd?: ((text: string) => unknown) | undefined;
  /** Combobox list state while searching. */
  searching?: unknown;
  /** Combobox list state before typing (with `search`). */
  typeToSearch?: unknown;
  /** Combobox list state when the search failed. */
  searchFailed?: ((message: string) => unknown) | undefined;
}

/** How tags animate: `false` / "none" turns it off; an object picks the presets. */
export type TagMotion = boolean | "none" | { enter?: ListPreset | false; exit?: ListPreset | false; move?: boolean; duration?: number } | undefined;

export interface TagInputProps extends ControlProps<string[]> {
  /** Suggested tags: [tag] or [{ value, label, hint }], or a comma-separated text. Chosen ones leave the list. @tr Önerilen etiketler: [etiket] ya da [{ value, label, hint }] ya da virgülle ayrılmış bir metin. Seçilenler listeden çıkar. */
  suggestions?: OptionsProp;
  /** Async suggestions for the typed text (debounced; late answers are ignored). @tr Yazılan metne göre eşzamansız öneriler (beklemeli; geç gelen yanıtlar yok sayılır). */
  search?: ((q: string) => Promise<readonly unknown[]> | readonly unknown[]) | undefined;
  /** Wait before searching, ms (250). @tr Aramadan önce bekleme, ms (250). */
  debounce?: number | undefined;
  /** Characters before searching (default 1 with `search`). @tr Aramadan önce gereken karakter sayısı (`search` ile varsayılan 1). */
  minChars?: number | undefined;
  /** Placeholder of the text field. @tr Metin alanının yer tutucusu. */
  placeholder?: string | null | undefined;
  /** Texts that end a tag while typing or pasting (default [",", ";", Tab, new line]); Enter always does. @tr Yazarken ya da yapıştırırken etiketi bitiren metinler (varsayılan [",", ";", Tab, yeni satır]); Enter her zaman bitirir. */
  delimiters?: readonly string[] | undefined;
  /** Most tags; the field turns read-only when full. @tr En fazla etiket sayısı; dolunca alan salt okunur olur. */
  max?: number | undefined;
  /** Allow the same tag twice (default false: the existing tag pulses and an error is shown). @tr Aynı etiketin iki kez eklenmesine izin verir (varsayılan false: var olan etiket titreşir, hata gösterilir). */
  duplicates?: boolean | undefined;
  /** Duplicates compare case (default false: "React" and "react" are the same tag). @tr Yineleme denetimi büyük / küçük harfe bakar (varsayılan false: "React" ile "react" aynı etikettir). */
  caseSensitive?: boolean | undefined;
  /** Checks a tag before it is added: `true` / nothing accepts, `false` refuses, a text refuses with that message. @tr Etiketi eklemeden önce denetler: `true` / hiçbir şey kabul eder, `false` reddeder, bir metin o iletiyle reddeder. */
  validate?: ((tag: string, tags: readonly string[]) => boolean | string | null | undefined) | undefined;
  /** Turns typed text into a tag (default: trimmed); return "" to drop it. @tr Yazılan metni etikete çevirir (varsayılan: kırpılmış); bırakmak için "" döndürün. */
  transform?: ((text: string) => string) | undefined;
  /** One colour token for every tag, or "auto" (a stable cat-1…8 colour per tag text). @tr Bütün etiketler için bir renk belirteci ya da "auto" (her etiket metnine sabit bir cat-1…8 rengi). */
  color?: ColorToken | "auto" | undefined;
  /** The colour token of one tag (wins over `color`). @tr Bir etiketin renk belirteci (`color`'dan önce gelir). */
  colorOf?: ((tag: string) => ColorToken | null | undefined) | undefined;
  /** Tags can be reordered by dragging and with Alt / Ctrl + arrows (default true). @tr Etiketler sürükleyerek ve Alt / Ctrl + oklarla sıralanabilir (varsayılan true). */
  reorder?: boolean | undefined;
  /** Text left in the field becomes a tag when the focus leaves the control (default true). @tr Alanda kalan metin, odak denetimden çıkınca etiket olur (varsayılan true). */
  addOnBlur?: boolean | undefined;
  /** Shows "3 / 10" under the field (needs `max`). @tr Alanın altında "3 / 10" gösterir (`max` gerekir). */
  counter?: boolean | undefined;
  /** Tag size: sm or md (default). @tr Etiket boyutu: sm ya da md (varsayılan). */
  size?: "sm" | "md" | undefined;
  /** Draws the inside of a tag: `(tag, index) => node`. @tr Etiketin içini çizer: `(tag, index) => node`. */
  renderTag?: ((tag: string, index: number) => unknown) | undefined;
  /** Draws a suggestion row: `(option) => node`. @tr Bir öneri satırını çizer: `(option) => node`. */
  renderOption?: ((o: Option) => unknown) | undefined;
  /** The remove button of a tag: `false` hides it (Backspace still removes), a node / icon replaces the "×". @tr Etiketin kaldırma düğmesi: `false` gizler (Backspace yine siler), bir düğüm / ikon "×" yerine geçer. */
  removeIcon?: IconProp;
  /** Tag animations: false / "none" off, or `{ enter, exit, move, duration }` (presets: fade, scale, rise, slide, pop, flip). @tr Etiket animasyonları: false / "none" kapalı ya da `{ enter, exit, move, duration }` (hazırlar: fade, scale, rise, slide, pop, flip). */
  motion?: TagMotion;
  /** Every text TagInput writes (names, announcements, errors, list states). @tr TagInput'un yazdığı bütün metinler (adlar, duyurular, hatalar, liste durumları). */
  labels?: TagInputLabels | undefined;
  /** Called when a tag is added. @tr Bir etiket eklenince çağrılır. */
  onAdd?: Handler<[tag: string]> | undefined;
  /** Called when a tag is removed. @tr Bir etiket kaldırılınca çağrılır. */
  onRemove?: Handler<[tag: string, index: number]> | undefined;
  /** Called when a tag is refused (invalid, duplicate, limit) with the message shown. @tr Bir etiket reddedilince (invalid, duplicate, limit) gösterilen iletiyle çağrılır. */
  onInvalid?: Handler<[tag: string, why: TagRejection, message: string]> | undefined;
}

const DELIMITERS = [",", ";", "\t", "\n"];
const CATS = ["cat-1", "cat-2", "cat-3", "cat-4", "cat-5", "cat-6", "cat-7", "cat-8"] as const;
const SHAKE = [{ transform: "translateX(0)" }, { transform: "translateX(-5px)" }, { transform: "translateX(4px)" }, { transform: "translateX(-2px)" }, { transform: "translateX(0)" }];
const PULSE = [{ transform: "scale(1)" }, { transform: "scale(1.14)" }, { transform: "scale(1)" }];

interface Row { tag: string; i: number; k: string }

/**
 * `<TagInput bind:value={$tags} suggestions={["design", "code"]} max={8} color="auto" />` — the value is an array of
 * strings. Keys: Enter / delimiters add, Backspace on the empty field removes the last tag, ← from the field start
 * moves to the tags, ← / → / Home / End move between tags, Alt or Ctrl + ← / → / Home / End moves a tag, Backspace /
 * Delete removes it, Escape goes back to the field.
 */
export function TagInput(props: TagInputProps): Element {
  const [get, set] = model<string[]>(props, []);
  const tags = (): string[] => get() ?? [];
  const L = (): TagInputLabels => props.labels ?? {};
  const text = signal(""), error = signal<string | null>(null), said = signal("");
  const pick: Signal<unknown> = signal<unknown>(null);
  const errId = uid("m-tags-err");
  const labelOf = new Map<string, string>(); // tag → label of the suggestion it came from
  const nameOf = (tag: string): string => labelOf.get(tag) ?? untrack(() => normOptions(props.suggestions)).find((o) => String(o.value) === tag)?.label ?? tag;
  const norm = (s: string): string => (props.caseSensitive ? s : s.toLocaleLowerCase(untrack(locale)));
  const max = (): number => props.max ?? Infinity;
  const full = (): boolean => tags().length >= max();
  const motionOff = (): boolean => props.motion === false || props.motion === "none" || still();
  const colorFor = (tag: string): ColorToken | null => props.colorOf?.(tag) ?? (props.color === "auto" ? CATS[hashString(norm(tag)) % 8]! : props.color ?? null);
  const say = (s: string): void => { said.set(""); said.set(s); };
  let root!: HTMLElement, field!: HTMLElement, input: HTMLInputElement | null = null;
  // the tags on screen (animateList's leaving copies are inert)
  const tagEls = (): HTMLElement[] => (field ? Array.from(field.querySelectorAll<HTMLElement>(".m-tag")).filter((x) => !x.hasAttribute("inert")) : []);
  const pulse = (i: number): void => { const el = tagEls()[i]; if (el && !motionOff()) play(el, PULSE, { duration: 360, easing: "out", fill: "none" }); };

  // ---- the value
  const fail = (tag: string, why: TagRejection, message: string): false => {
    error.set(message);
    props.onInvalid?.(tag, why, message);
    if (!motionOff()) play(field, SHAKE, { duration: 300, easing: "out", fill: "none" });
    return false;
  };
  /** Add one tag; false (with the error shown) when it is refused. */
  const add = (raw: string): boolean => {
    if (locked(props)) return false;
    const tag = props.transform ? props.transform(raw) : raw.trim();
    if (!tag) return false;
    const cur = untrack(tags);
    if (cur.length >= max()) return fail(tag, "limit", L().limit?.(max()) ?? t`Up to ${max()} tags`);
    if (!props.duplicates) {
      const at = cur.findIndex((x) => norm(x) === norm(tag));
      if (at >= 0) { pulse(at); return fail(tag, "duplicate", L().duplicate?.(tag) ?? t`${nameOf(cur[at]!)} is already added`); }
    }
    const ok = props.validate?.(tag, cur);
    if (ok === false || typeof ok === "string") return fail(tag, "invalid", typeof ok === "string" ? ok : L().invalid?.(tag) ?? t`${tag} is not a valid tag`);
    error.set(null);
    set([...cur, tag]);
    props.onAdd?.(tag);
    say(L().added?.(tag) ?? t`${nameOf(tag)} added`);
    return true;
  };
  const removeAt = (i: number): void => {
    if (locked(props)) return;
    const cur = untrack(tags), tag = cur[i];
    if (tag == null) return;
    error.set(null);
    set(cur.filter((_, j) => j !== i));
    props.onRemove?.(tag, i);
    say(L().removed?.(tag) ?? t`${nameOf(tag)} removed`);
  };
  const movedText = (tag: string, to: number, n: number): string => L().moved?.(tag, to, n) ?? t`${nameOf(tag)} moved to position ${to} of ${n}`;
  const move = (from: number, to: number, announce: boolean): boolean => {
    const cur = untrack(tags).slice();
    if (locked(props) || from < 0 || to < 0 || to >= cur.length || from === to) return false;
    const [tag] = cur.splice(from, 1) as [string];
    cur.splice(to, 0, tag);
    set(cur);
    if (announce) say(movedText(tag, to + 1, cur.length));
    return true;
  };

  // ---- the text field
  const split = (s: string, extra: readonly string[] = []): string[] => {
    let parts = [s];
    for (const d of [...(props.delimiters ?? DELIMITERS), ...extra]) if (d) parts = parts.flatMap((p) => p.split(d));
    return parts;
  };
  /** Put `v` in the field and let the Combobox see it (its filter and list follow); not split again. */
  let quiet = false;
  const setText = (v: string): void => {
    text.set(v);
    if (!input) return;
    input.value = v;
    quiet = true;
    try { input.dispatchEvent(new Event("input", { bubbles: true })); } finally { quiet = false; }
  };
  /** Add each finished part; refused parts and the unfinished last part stay in the field (the error says why). */
  const addParts = (parts: string[]): void => {
    const rest = parts.pop() ?? "", kept: string[] = [];
    for (const p of parts) if (p.trim() && !add(p)) kept.push(p.trim());
    const err = untrack(error);
    setText(kept.length ? [...kept, rest].filter((s) => s.trim()).join((props.delimiters ?? DELIMITERS)[0] ?? ",") : rest);
    error.set(err);
  };
  const focusTag = (i: number): void => { const els = tagEls(); (els[Math.min(i, els.length - 1)] ?? input)?.focus(); };

  const onFieldKey = (e: KeyboardEvent): void => {
    const el = input;
    if (!el || e.target !== el) return;
    if (e.key === "Enter" && !e.defaultPrevented && el.value.trim()) {
      e.preventDefault();
      if (add(el.value)) setText("");
    } else if (e.key === "Backspace" && !el.value && untrack(tags).length && !locked(props)) {
      e.preventDefault();
      removeAt(untrack(tags).length - 1);
    } else if (e.key === (isRtl(root) ? "ArrowRight" : "ArrowLeft") && !e.altKey && el.selectionStart === 0 && el.selectionEnd === 0 && untrack(tags).length) {
      e.preventDefault();
      focusTag(Infinity);
    }
  };
  const onFieldInput = (e: Event): void => {
    if (!input || e.target !== input) return;
    if (quiet) { text.set(input.value); return; }
    error.set(null);
    const parts = split(input.value);
    if (parts.length > 1) addParts(parts); else text.set(input.value);
  };
  const onPaste = (e: ClipboardEvent): void => {
    if (!input || e.target !== input) return;
    const s = (e.clipboardData?.getData("text") ?? "").replace(/\r\n?/g, "\n");
    if (split(s, ["\n"]).length < 2) return; // no delimiter: an ordinary paste
    e.preventDefault();
    const a = input.selectionStart ?? input.value.length, b = input.selectionEnd ?? a;
    addParts(split(input.value.slice(0, a) + s + input.value.slice(b), ["\n"]));
  };
  const onBlur = (e: FocusEvent): void => {
    const s = untrack(text), to = e.relatedTarget as Node | null;
    // only when the focus leaves the whole control (not when it moves to a tag)
    if (props.addOnBlur !== false && s.trim() && !locked(props) && !(to && root?.contains(to))) {
      if (add(s)) text.set("");
      else if (input) input.value = s; // refused: the text stays to be fixed
    }
    props.onBlur?.(e);
  };

  // suggestions without the chosen tags (unless duplicates are allowed)
  const left = (list: Option[]): Option[] => {
    if (props.duplicates) return list;
    const have = new Set(untrack(tags).map(norm));
    return list.filter((o) => !have.has(norm(String(o.value))));
  };
  const available = computed(() => { tags(); return left(normOptions(props.suggestions)); });
  const enterToAdd = (): unknown => {
    const s = text().trim();
    return s ? L().enterToAdd?.(s) ?? t`Press Enter to add "${s}"` : t`No results`;
  };
  // the props both text fields take; getters stay live (h() keeps a getter prop a getter)
  const common = <P extends object>(own: P): P => Object.defineProperties(own, Object.getOwnPropertyDescriptors({
    get id() { return props.id; },
    get "aria-label"() { return props["aria-label"] ?? props.ariaLabel; },
    get labelledby() { return props.labelledby; },
    get disabled() { return props.disabled; },
    get readonly() { return props.readonly || full(); },
    get required() { return props.required && !tags().length; },
    get invalid() { return !!error() || props.invalid; },
    get describedby() { return [error() ? errId : null, props.describedby].filter(Boolean).join(" ") || null; },
    get placeholder() { return full() ? L().limit?.(max()) ?? t`Up to ${max()} tags` : props.placeholder ?? null; },
    onBlur, onFocus: props.onFocus,
  }));
  const entry = (): unknown => {
    if (props.suggestions == null && !props.search) return h(TextInput, common({ class: "m-tags-text", autocomplete: "off", ref: (x: HTMLInputElement) => { input = x; } }));
    const combo = h(Combobox, common({
      class: "m-tags-combo", value: pick, debounce: props.debounce, minChars: props.minChars, renderOption: props.renderOption,
      options: () => available(),
      search: props.search ? async (q: string) => left(normOptions(await props.search!(q))) : undefined,
      labels: { get searching() { return L().searching; }, get typeToSearch() { return L().typeToSearch; }, get searchFailed() { return L().searchFailed; }, get noResults() { return enterToAdd(); } },
      // a picked suggestion becomes a tag; the Combobox's own value goes back to empty at once
      onChange: (v: unknown) => { if (v != null) pick.set(null); },
      onSelect: (o: Option) => { const tag = String(o.value); labelOf.set(tag, o.label); add(tag); text.set(""); },
    })) as HTMLElement;
    input = combo.querySelector("input");
    return combo;
  };

  // ---- the tags
  const rows = computed((): Row[] => {
    const n = new Map<string, number>();
    return tags().map((tag, i) => { const c = n.get(tag) ?? 0; n.set(tag, c + 1); return { tag, i, k: c ? `${tag}\u0001${c}` : tag }; });
  });
  const canMove = (): boolean => props.reorder !== false && !locked(props);
  const onTagKey = (e: KeyboardEvent, el: HTMLElement, row: () => Row): void => {
    if (e.target !== el) return; // keys of the remove button stay its own
    const i = untrack(row).i, rtl = isRtl(root);
    const back = rtl ? "ArrowRight" : "ArrowLeft", fwd = rtl ? "ArrowLeft" : "ArrowRight";
    if ((e.altKey || e.ctrlKey || e.metaKey) && (e.key === back || e.key === fwd || e.key === "Home" || e.key === "End")) {
      e.preventDefault();
      if (!canMove()) return;
      const n = untrack(tags).length;
      const to = e.key === "Home" ? 0 : e.key === "End" ? n - 1 : i + (e.key === fwd ? 1 : -1);
      // <For> moves the row after this handler (moving a node drops its focus): focus it again then
      if (move(i, to, true)) queueMicrotask(() => el.focus());
      return;
    }
    if (e.key === "Backspace" || e.key === "Delete") {
      e.preventDefault();
      if (locked(props)) return;
      removeAt(i);
      queueMicrotask(() => (untrack(tags).length ? focusTag(e.key === "Backspace" ? Math.max(0, i - 1) : i) : input?.focus()));
      return;
    }
    if (e.key === "Escape" || e.key === "Enter") { e.preventDefault(); input?.focus(); return; }
    roving(e, [...tagEls(), ...(input ? [input] : [])], { horizontal: true, wrap: false, rtl });
  };
  const tagEl = (row: () => Row): Element => {
    const tag = untrack(row).tag;
    const el: HTMLElement = h("span", {
      class: "m-tag", role: "listitem", tabindex: "-1", "data-tag": tag,
      "aria-label": () => L().tag?.(tag, row().i + 1, tags().length) ?? t`${nameOf(tag)}, ${row().i + 1} of ${tags().length}`,
      onKeyDown: (e: KeyboardEvent) => onTagKey(e, el, row),
    }, h(Chip, {
      tone: () => (colorFor(tag) ? "primary" : "neutral"), size: props.size ?? "md", class: "m-tag-chip",
      removeLabel: () => L().remove?.(tag) ?? t`Remove ${nameOf(tag)}`,
      ...(props.removeIcon === false ? null : { removeIcon: props.removeIcon, onRemove: () => { removeAt(untrack(row).i); input?.focus(); } }),
    }, () => (props.renderTag ? props.renderTag(tag, row().i) : nameOf(tag)))) as HTMLElement;
    return withColor(el, () => colorFor(tag));
  };

  // ---- dragging (pointer): the tag moves in the list while a copy follows the pointer; Escape puts it back
  let dragged: HTMLElement | null = null, before: string[] = [], ghost: DragGhost | null = null;
  const indexOf = (el: Element): number => tagEls().indexOf(el as HTMLElement);
  const startDrag = (list: HTMLElement): void => {
    owned(draggable(list, {
      handle: ".m-tag", hold: 250, disabled: () => !canMove(),
      onPress: (e) => { dragged = (e.target as Element).closest<HTMLElement>(".m-tag"); return !!dragged; },
      onClick: () => { dragged?.focus(); },
      onStart: (p) => {
        if (!dragged) return;
        before = untrack(tags).slice();
        const box = dragged.getBoundingClientRect(), copy = dragged.cloneNode(true) as HTMLElement;
        copy.classList.add("m-tag-ghost");
        copy.removeAttribute("tabindex");
        ghost = dragGhost(copy, { offset: { x: box.left - p.clientX, y: box.top - p.clientY }, motion: !motionOff() });
        dragged.classList.add("is-dragging");
      },
      onMove: (p) => {
        ghost?.move(p.clientX, p.clientY);
        const over = root.ownerDocument.elementFromPoint?.(p.clientX, p.clientY)?.closest<HTMLElement>(".m-tag");
        if (!dragged || !over || over === dragged || !field.contains(over) || over.hasAttribute("inert")) return;
        move(indexOf(dragged), indexOf(over), false);
      },
      onEnd: (_p, cancelled) => {
        const el = dragged;
        el?.classList.remove("is-dragging");
        if (cancelled) set(before);
        else if (el && untrack(tags).some((x, j) => x !== before[j])) say(movedText(el.dataset["tag"] ?? "", indexOf(el) + 1, untrack(tags).length));
        ghost?.close(); ghost = null; dragged = null;
        el?.focus();
      },
    }));
  };

  // ---- enter / leave / move animations: animateList on the motion engine, loaded only when motion is on
  let stopList: (() => void) | null = null, gone = false;
  onCleanup(() => { gone = true; stopList?.(); });
  const animateTags = (list: HTMLElement): void => {
    if (motionOff()) return;
    const m = typeof props.motion === "object" ? props.motion : {};
    void import("../../../motion/list.ts").then((x) => {
      if (gone) return;
      stopList = x.animateList(list, { enter: m.enter ?? "pop", exit: m.exit ?? "scale", move: m.move ?? true, duration: m.duration ?? 320 });
    });
  };

  field = h("div", {
    class: () => cx("m-tags", props.size === "sm" && "m-tags-sm", locked(props) && "is-locked", props.disabled && "is-disabled", error() && "is-invalid", props.removeIcon === false && "is-fixed", canMove() && "is-movable"),
    role: "list", "aria-label": () => props["aria-label"] ?? props.ariaLabel ?? null, "aria-labelledby": () => props.labelledby ?? null,
    onKeyDown: onFieldKey, onInput: onFieldInput, onPaste,
    onClick: (e: MouseEvent) => { if (e.target === field) input?.focus(); },
    ref: (x: HTMLElement) => { field = x; startDrag(x); animateTags(x); },
  },
  h(For, { each: rows, key: "k", children: (row: () => Row) => tagEl(row) }),
  h("div", { class: "m-tags-entry", role: "listitem" }, () => entry())) as HTMLElement;

  root = h("div", { class: () => cx("m-tag-input", props.class as string) },
    field,
    () => (error() || (props.counter && props.max != null) ? h("div", { class: "m-tags-foot" },
      () => (error() ? h("span", { id: errId, class: "m-tags-error", role: "alert" }, error) : null),
      props.counter && props.max != null ? h("span", { class: () => cx("m-tags-count", full() && "is-full"), "aria-hidden": "true" }, () => `${tags().length} / ${max()}`) : null) : null),
    h("div", { class: "m-sr-only", role: "status", "aria-live": "polite" }, said),
    props.name ? h("input", { type: "hidden", name: props.name, value: () => tags().join(",") }) : null) as HTMLElement;
  return root;
}
