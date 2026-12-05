// InlineEdit (march/entry): a value shown as text that becomes an editor in place. A click (or Enter, Space, F2) starts
// editing; Enter saves (Ctrl / ⌘ + Enter in a multi-line editor), Escape cancels, leaving the field saves or cancels.
// The editor is a TextInput, a Textarea or your own (a Select, a NumberInput…). `onSave(value)` may return a promise:
// the editor stays open and busy until it settles, and a rejection shows its message under it (the editor stays
// open). The text and the editor share one grid cell, so the width does not jump when editing starts.
import "./inline-edit.css";
import { signal, effect, untrack, type Accessor } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, uid, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { model, live, type ControlProps } from "../../../forms/util.ts";
import { locked, isActivateKey } from "../../../ui/behave.ts";
import { isMod } from "../../../ui/key-label.ts";
import { errorText } from "../../../ui/format.ts";
import { ownIcon } from "../../../ui/parts.ts";
import { play, type Played } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { TextInput } from "../../forms/text-input/index.ts";
import { Textarea } from "../../forms/textarea/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Spinner } from "../../feedback/spinner/index.ts";
import { edit as editIcon } from "../../../icons/glyphs/edit.ts";
import { check as checkIcon } from "../../../icons/glyphs/check.ts";
import { x as xIcon } from "../../../icons/glyphs/x.ts";
import type { IconProp } from "../../../icons/types.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** What your own editor gets: the draft value, its setter, save / cancel and a ref for the element to focus. */
export interface InlineEditorContext<T> {
  /** The draft (not saved yet). */
  value: Accessor<T>;
  /** Change the draft. */
  setValue: (v: T) => void;
  /** Save the draft (validate, then onSave). */
  save: () => void;
  /** Drop the draft and close. */
  cancel: () => void;
  /** onSave is running. */
  busy: Accessor<boolean>;
  /** The error message under the editor ("" when none). */
  error: Accessor<string>;
  /** The accessible name for the editor. */
  label: string;
  /** Give the element that gets the focus when editing starts. */
  ref: (el: HTMLElement) => void;
}

/** Own texts. */
export interface InlineEditLabels {
  /** Shown when the value is empty (default "Click to edit"). */
  placeholder?: string | undefined;
  /** Name of the text button (default "Name: value"; without `label` the value). */
  edit?: ((label: string, text: string) => string) | undefined;
  /** Hint read after the name (default "Press Enter to edit"). */
  hint?: string | undefined;
  /** The save and cancel buttons (`buttons`). */
  save?: string | undefined;
  cancel?: string | undefined;
  /** The spinner's name (default "Saving…"). */
  saving?: string | undefined;
  /** Shown when onSave rejects without a message (default "Could not save"). */
  failed?: string | undefined;
}

/** How the editor and the text swap: "fade" (default), "none" / false, or your own `(el, editing) => playback`. */
export type InlineEditMotion = "fade" | "none" | false | ((el: HTMLElement, editing: boolean) => Played | void);

export interface InlineEditProps<T = string> extends ControlProps<T> {
  /** The editor: "text" (TextInput, default), "textarea" (Textarea: Ctrl / ⌘ + Enter saves) or your own `(ctx) => node` (ctx: value, setValue, save, cancel, busy, error, label, ref). @tr Düzenleyici: "text" (TextInput, varsayılan), "textarea" (Textarea: Ctrl / ⌘ + Enter kaydeder) ya da kendi `(ctx) => node` (ctx: value, setValue, save, cancel, busy, error, label, ref). */
  editor?: "text" | "textarea" | ((ctx: InlineEditorContext<T>) => unknown) | undefined;
  /** Saves the value: may return a promise (busy while it runs; a rejection shows its message and keeps the editor open). Without it the value is written at once. @tr Değeri kaydeder: promise döndürebilir (sürerken meşgul; reddedilirse mesajı görünür, düzenleyici açık kalır). Verilmezse değer hemen yazılır. */
  onSave?: ((value: T) => unknown) | undefined;
  /** Checks the draft before saving: return an error message to keep the editor open, or nothing. @tr Kaydetmeden önce taslağı denetler: düzenleyiciyi açık tutmak için bir hata mesajı döndürün, yoksa hiçbir şey. */
  validate?: ((value: T) => string | null | undefined | false) | undefined;
  /** Accessible name of the value ("Name", "Title"): the text reads "Name: Ada", the editor is named by it. @tr Değerin erişilebilir adı ("Ad", "Başlık"): metin "Ad: Ada" diye okunur, düzenleyici bu adı alır. */
  label?: MaybeFn<string | undefined>;
  /** Shown when the value is empty (default "Click to edit"). @tr Değer boşken gösterilir (varsayılan "Click to edit"). */
  placeholder?: MaybeFn<string | undefined>;
  /** How the value is shown: `(value) => node` (default its text). @tr Değerin nasıl gösterildiği: `(value) => node` (varsayılan metni). */
  display?: ((value: T) => unknown) | undefined;
  /** Leaving the editor: "save" (default), "cancel" or "none" (stays open; for editors with popups). @tr Düzenleyiciden çıkınca: "save" (varsayılan), "cancel" ya da "none" (açık kalır; açılır listeli düzenleyiciler için). */
  blur?: "save" | "cancel" | "none" | undefined;
  /** What starts editing with the pointer: "click" (default) or "dblclick"; Enter, Space and F2 always do. @tr Düzenlemeyi işaretçiyle ne başlatır: "click" (varsayılan) ya da "dblclick"; Enter, Space ve F2 her zaman başlatır. */
  trigger?: "click" | "dblclick" | undefined;
  /** Select the text when editing starts (default true). @tr Düzenleme başlayınca metni seçer (varsayılan true). */
  selectOnEdit?: boolean | undefined;
  /** Save and cancel buttons next to the editor (good on touch screens). @tr Düzenleyicinin yanında kaydet ve vazgeç düğmeleri (dokunmatik ekranlarda iyi olur). */
  buttons?: boolean | undefined;
  /** Editing now: a controlled switch (with `onEditingChange`). @tr Şu an düzenleniyor mu: denetimli anahtar (`onEditingChange` ile). */
  editing?: MaybeFn<boolean | undefined>;
  /** Called when editing starts (true) and ends (false). @tr Düzenleme başlayınca (true) ve bitince (false) çağrılır. */
  onEditingChange?: Handler<[editing: boolean]> | undefined;
  /** Called when editing is cancelled (Escape, the cancel button, leaving with blur="cancel"). @tr Düzenlemeden vazgeçilince çağrılır (Escape, vazgeç düğmesi, blur="cancel" ile çıkış). */
  onCancel?: Handler<[]> | undefined;
  /** The pencil hint shown on hover and focus: an icon, `false` for none. @tr Üzerine gelince ve odakta görünen kalem ipucu: bir ikon, hiçbiri için `false`. */
  editIcon?: IconProp | false;
  /** Icons of the save and cancel buttons. @tr Kaydet ve vazgeç düğmelerinin ikonları. */
  icons?: { save?: IconProp; cancel?: IconProp } | undefined;
  /** Own texts: placeholder, edit (name of the text), hint, save, cancel, saving, failed. @tr Kendi metinlerin: placeholder, edit (metnin adı), hint, save, cancel, saving, failed. */
  labels?: InlineEditLabels | undefined;
  /** How the text and the editor swap: "fade" (default), "none" / false, or `(el, editing) => playback`. @tr Metin ile düzenleyicinin yer değiştirmesi: "fade" (varsayılan), "none" / false ya da `(el, editing) => playback`. */
  motion?: MaybeFn<InlineEditMotion | undefined>;
}

const empty = (v: unknown): boolean => v == null || v === "";

/**
 * A value shown as text that becomes an editor in place. `<InlineEdit bind:value={$title} label="Title"
 * onSave={(v) => api.rename(v)} />`; `editor="textarea"` for several lines, `editor={(ctx) => <Select …/>}` for your own.
 */
export function InlineEdit<T = string>(props: InlineEditProps<T>): Element {
  const [get, set] = model<T>(props, "" as T);
  const editing = signal(false), busy = signal(false), error = signal("");
  const draft = signal<T>(untrack(get), { equals: false });
  const label = (): string => val(props.label) ?? "";
  const multi = (): boolean => props.editor === "textarea";
  let root!: HTMLElement, face!: HTMLElement, box!: HTMLElement, target: HTMLElement | null = null;
  let playing: Played | void;

  const swap = (on: boolean): void => {
    const m = val(props.motion) ?? "fade";
    playing?.cancel();
    if (still(m)) return;
    const el = on ? box : face;
    playing = typeof m === "function" ? m(el, on) : play(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 140, easing: "out", fill: "none" });
  };
  const focusEditor = (selectAll: boolean): void => {
    const el = target ?? box.querySelector<HTMLElement>("input, textarea, select, [tabindex]");
    el?.focus();
    if (selectAll && props.selectOnEdit !== false) (el as HTMLInputElement | null)?.select?.();
  };
  const setEditing = (on: boolean): void => {
    if (untrack(editing) === on) return;
    editing.set(on);
    props.onEditingChange?.(on);
    swap(on);
  };
  const start = (): void => {
    if (locked(props) || untrack(editing)) return;
    draft.set(untrack(get));
    error.set("");
    target = null;
    setEditing(true);
    queueMicrotask(() => focusEditor(true));
  };
  const close = (refocus: boolean): void => {
    setEditing(false);
    error.set("");
    if (refocus) queueMicrotask(() => face.focus());
  };
  const cancel = (refocus = true): void => {
    if (untrack(busy) || !untrack(editing)) return;
    close(refocus);
    props.onCancel?.();
  };
  const save = async (refocus = true): Promise<void> => {
    if (untrack(busy) || !untrack(editing)) return;
    const v = untrack(draft);
    if (Object.is(v, untrack(get))) { close(refocus); return; }
    const bad = props.validate?.(v);
    if (bad) { error.set(bad); if (refocus) focusEditor(false); return; }
    if (props.onSave) {
      busy.set(true);
      error.set("");
      try { await props.onSave(v); } catch (e) {
        busy.set(false);
        error.set((e == null ? "" : errorText(e)) || props.labels?.failed || t`Could not save`);
        if (refocus) focusEditor(false);
        return;
      }
      busy.set(false);
    }
    set(v);
    close(refocus);
  };

  // a controlled `editing`: true starts, false cancels
  effect(() => { const want = val(props.editing); if (want == null) return; untrack(() => (want ? start() : cancel(false))); });

  const ctx: InlineEditorContext<T> = {
    value: draft, setValue: (v) => { draft.set(v); if (untrack(error)) error.set(""); }, save: () => void save(), cancel: () => cancel(),
    busy, error, get label() { return label() || t`Edit`; }, ref: (el) => { target = el; },
  };
  const editorNode = (): unknown => {
    const own = props.editor;
    if (typeof own === "function") return own(ctx);
    const common = {
      "aria-label": live(() => label() || t`Edit`), value: live(() => String(draft() ?? "")), setValue: (v: string) => ctx.setValue(v as T),
      placeholder: live(() => val(props.placeholder) ?? undefined), readonly: live(() => busy()),
      invalid: live(() => !!error()), describedby: live(() => (error() ? errId : undefined)),
    };
    return own === "textarea" ? h(Textarea, { ...common, rows: 2, class: "m-inedit-input" }) : h(TextInput, { ...common, class: "m-inedit-input" });
  };
  const errId = `${uid("m-inedit")}-err`;
  const text = (): string => { const v = get(); return empty(v) ? "" : String(v); };

  // Enter saves (Ctrl / ⌘ + Enter in several lines); Escape anywhere inside cancels (a popup of your editor that
  // handles Escape itself prevents it first)
  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.defaultPrevented || e.isComposing) return;
    if (e.key === "Enter" && !e.shiftKey && (!multi() || isMod(e))) { e.preventDefault(); void save(); }
  };
  const onEscape = (e: KeyboardEvent): void => {
    if (e.key !== "Escape" || e.defaultPrevented || !untrack(editing)) return;
    e.preventDefault(); e.stopPropagation(); cancel();
  };
  const onFocusOut = (e: FocusEvent): void => {
    const next = e.relatedTarget as Node | null;
    if (!untrack(editing) || (next && root.contains(next))) return;
    const how = props.blur ?? "save";
    if (how === "save") void save(false); else if (how === "cancel") cancel(false);
  };

  face = h("span", {
    class: "m-inedit-text", role: "button", tabindex: () => (props.disabled ? "-1" : "0"),
    "aria-disabled": () => (props.disabled ? "true" : null), "aria-readonly": () => (props.readonly ? "true" : null),
    "aria-hidden": () => (editing() ? "true" : null),
    "aria-label": () => { const l = label(), s = text() || (val(props.placeholder) ?? props.labels?.placeholder ?? t`Click to edit`); return props.labels?.edit?.(l, s) ?? (l ? t`${l}: ${s}` : null); },
    "aria-description": () => (locked(props) ? null : props.labels?.hint ?? t`Press Enter to edit`),
    onClick: () => { if ((props.trigger ?? "click") === "click") start(); },
    onDblClick: () => { if (props.trigger === "dblclick") start(); },
    onKeyDown: (e: KeyboardEvent) => { if (isActivateKey(e) || e.key === "F2") { e.preventDefault(); start(); } },
  },
  h("span", { class: () => cx("m-inedit-value", !text() && "is-empty") }, () => {
    const v = get();
    if (empty(v)) return val(props.placeholder) ?? props.labels?.placeholder ?? t`Click to edit`;
    return props.display ? props.display(v) : String(v);
  }),
  () => (locked(props) ? null : h("span", { class: "m-inedit-pen", "aria-hidden": "true" }, ownIcon(props.editIcon, editIcon, null)))) as HTMLElement;

  box = h("span", { class: "m-inedit-editor", onKeyDown }, () => (editing() ? untrack(editorNode) : null),
    () => (busy() ? h(Spinner, { size: "sm", class: "m-inedit-busy", label: () => props.labels?.saving ?? t`Saving…` }) : null)) as HTMLElement;

  root = h("span", {
    class: () => cx("m-inedit", multi() && "is-multiline", editing() && "is-editing", busy() && "is-busy", error() && "is-invalid", props.disabled && "is-disabled", val(props.class)),
    onFocusOut, onKeyDown: onEscape,
  },
  h("span", { class: "m-inedit-row" },
    h("span", { class: "m-inedit-field" }, face, box),
    () => (editing() && props.buttons ? h("span", { class: "m-inedit-buttons" },
      h(IconButton, { size: "sm", class: "m-inedit-save", label: () => props.labels?.save ?? t`Save`, icon: ownIcon(props.icons?.save, checkIcon, null), disabled: busy, onClick: () => void save() }),
      h(IconButton, { size: "sm", class: "m-inedit-cancel", label: () => props.labels?.cancel ?? t`Cancel`, icon: ownIcon(props.icons?.cancel, xIcon, null), disabled: busy, onClick: () => cancel() })) : null)),
  h("span", { class: "m-inedit-error", id: errId, role: "alert", hidden: () => !error() }, error)) as HTMLElement;
  return root;
}
