// ShortcutRecorder (march/entry): a field that records a key combination. Focus it (or press Enter on it) and press
// the keys: the combination shows as key caps (⌘⌥⇧ on a Mac, Ctrl+Alt+Shift elsewhere) and becomes the value, the
// normalized string the hotkey and command managers use ("ctrl+shift+k"). Escape cancels the recording, Backspace /
// Delete or the clear button clear it. A plain letter without Ctrl, Alt or ⌘ is refused (`requireModifier`), and a
// combination that a registered hotkey or command already uses is reported (a warning, or refused with
// conflicts="block").
import "./shortcut-recorder.css";
import { signal, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, uid, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { model, type ControlProps } from "../../../forms/util.ts";
import { locked, isActivateKey } from "../../../ui/behave.ts";
import { parseKey, formatKey, isMac } from "../../../ui/key-label.ts";
import { ownIcon } from "../../../ui/parts.ts";
import { play, type Played } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { hotkeys, hotkeyManager } from "../../../managers/hotkey/index.ts";
import { commands, commandManager, normalizeShortcut } from "../../../managers/command/index.ts";
import { Kbd } from "../../typography/kbd/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { LiveStatus } from "../../feedback/live-status/index.ts";
import { x as xIcon } from "../../../icons/glyphs/x.ts";
import type { IconProp } from "../../../icons/types.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** A shortcut that is already taken: the combination and what uses it. */
export interface TakenShortcut { keys: string; label?: string | undefined }

/** Own texts. */
export interface ShortcutRecorderLabels {
  /** The field's name (default "Shortcut"). */
  label?: string | undefined;
  /** Shown when no shortcut is set (default "Not set"). */
  empty?: string | undefined;
  /** Shown while recording (default "Press keys…"). */
  recording?: string | undefined;
  /** The hint while recording (default "Escape cancels · Backspace clears"). */
  help?: string | undefined;
  /** The clear button (default "Clear shortcut"). */
  clear?: string | undefined;
  /** A key without a modifier was pressed (default "Use Ctrl or Alt with this key", ⌘ / ⌥ / ⌃ on a Mac). */
  needsModifier?: string | undefined;
  /** The combination is taken (default "Already used by Save"). */
  conflict?: ((by: string, keys: string) => string) | undefined;
  /** Said when a shortcut is recorded (default "Shortcut set to Ctrl+K"). */
  recorded?: ((keys: string) => string) | undefined;
  /** Said when it is cleared (default "Shortcut cleared"). */
  cleared?: string | undefined;
}

/** How the recorded keys appear: "pop" (default), "none" / false, or your own `(el) => playback`. */
export type ShortcutRecorderMotion = "pop" | "none" | false | ((el: HTMLElement) => Played | void);

export interface ShortcutRecorderProps extends ControlProps<string> {
  /** A plain key (a letter, a digit, Space) needs Ctrl, Alt or ⌘ (default true); F1–F24 and keys like Home are always allowed. @tr Düz bir tuş (harf, rakam, Space) Ctrl, Alt ya da ⌘ ister (varsayılan true); F1–F24 ve Home gibi tuşlara her zaman izin verilir. */
  requireModifier?: boolean | undefined;
  /** What a taken combination does: "warn" (default: saved, with a warning), "block" (refused) or "ignore". @tr Kullanılmış bir birleşim ne yapar: "warn" (varsayılan: uyarıyla kaydedilir), "block" (reddedilir) ya da "ignore". */
  conflicts?: "warn" | "block" | "ignore" | undefined;
  /** Shortcuts that are taken besides the registered ones: strings or `{ keys, label }`. @tr Kayıtlı olanların dışında kullanılmış kısayollar: metinler ya da `{ keys, label }`. */
  taken?: MaybeFn<readonly (string | TakenShortcut)[] | undefined>;
  /** Check the shortcuts registered with march/managers/hotkey and march/managers/command (default true). @tr march/managers/hotkey ve march/managers/command ile kayıtlı kısayolları denetler (varsayılan true). */
  registered?: boolean | undefined;
  /** The id of the command this shortcut is for: its own shortcut is not a conflict. @tr Bu kısayolun ait olduğu komutun kimliği: kendi kısayolu çakışma sayılmaz. */
  commandId?: string | undefined;
  /** Write the primary modifier as "mod" (Ctrl on Windows and Linux, ⌘ on a Mac): one value for every platform. @tr Birincil değiştiriciyi "mod" olarak yazar (Windows ve Linux'ta Ctrl, Mac'te ⌘): her platform için tek değer. */
  portable?: boolean | undefined;
  /** Called when a recorded combination is taken: `(keys, by)`. @tr Kaydedilen birleşim kullanılmışsa çağrılır: `(keys, by)`. */
  onConflict?: Handler<[keys: string, by: string]> | undefined;
  /** Start recording on focus (default true); false: Enter, Space or a click starts it. @tr Odaklanınca kaydı başlatır (varsayılan true); false: Enter, Space ya da tıklama başlatır. */
  recordOnFocus?: boolean | undefined;
  /** Draw one key cap yourself: `(text) => node` (default Kbd). @tr Bir tuş başlığını kendin çiz: `(text) => node` (varsayılan Kbd). */
  renderKey?: ((text: string) => unknown) | undefined;
  /** The clear button's icon; `false` hides the button (Backspace still clears). @tr Temizle düğmesinin ikonu; `false` düğmeyi gizler (Backspace yine temizler). */
  clearIcon?: IconProp | false;
  /** Own texts: label, empty, recording, help, clear, needsModifier, conflict(by, keys), recorded(keys), cleared. @tr Kendi metinlerin: label, empty, recording, help, clear, needsModifier, conflict(by, keys), recorded(keys), cleared. */
  labels?: ShortcutRecorderLabels | undefined;
  /** How the recorded keys appear: "pop" (default), "none" / false, or `(el) => playback`. @tr Kaydedilen tuşların belirişi: "pop" (varsayılan), "none" / false ya da `(el) => playback`. */
  motion?: MaybeFn<ShortcutRecorderMotion | undefined>;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

const MODS = new Set(["Shift", "Control", "Alt", "Meta", "OS", "AltGraph"]);

/** The key caps of a combination for this platform: "ctrl+shift+k" → ["Ctrl", "Shift", "K"] (⌃⇧K on a Mac). */
export function shortcutKeys(combo: string): string[] {
  if (!combo) return [];
  const k = parseKey(combo), mac = isMac();
  const mods = mac ? [k.ctrl && "⌃", k.alt && "⌥", k.shift && "⇧", k.meta && "⌘"] : [k.ctrl && "Ctrl", k.alt && "Alt", k.shift && "Shift", k.meta && "Win"];
  return [...mods.filter((x): x is string => !!x), ...(k.key ? [formatKey(k.key === "+" ? "plus" : k.key)] : [])];
}

// the key of an event as the managers write it: letters and digits by their place (Alt / Option changes e.key)
const keyOf = (e: KeyboardEvent): string => {
  const c = e.code ?? "";
  const m = /^Key([A-Z])$/.exec(c) ?? /^Digit(\d)$/.exec(c);
  if (m) return m[1]!.toLowerCase();
  return e.key === " " ? "space" : e.key === "+" ? "plus" : String(e.key ?? "").toLowerCase();
};
// keys that are fine alone: function keys, navigation and editing keys (not letters, digits, Space or symbols)
const plainOk = (key: string): boolean => /^f\d{1,2}$/.test(key) || (key.length > 1 && key !== "space" && key !== "plus");

/**
 * A field that records a key combination: `<ShortcutRecorder bind:value={$keys} commandId="doc.save" />`; the value is
 * the normalized combination ("ctrl+shift+s"), "" when cleared.
 */
export function ShortcutRecorder(props: ShortcutRecorderProps): Element {
  const [get, set] = model<string>(props, "");
  const recording = signal(false), held = signal(""), note = signal<{ kind: "warn" | "error" | "info"; text: string } | null>(null), said = signal("");
  const hintId = uid("m-shrec");
  const mac = isMac();
  let caps!: HTMLElement, field!: HTMLElement;
  let playing: Played | void;

  const conflictOf = (combo: string): string | null => {
    const k = normalizeShortcut(combo);
    for (const x of val(props.taken) ?? []) {
      const o = typeof x === "string" ? { keys: x } : x;
      if (normalizeShortcut(o.keys) === k) return o.label ?? formatKey(o.keys);
    }
    if (props.registered === false) return null;
    if (commandManager.alive()) for (const c of untrack(commands.list)) if (c.id !== props.commandId && c.spec.shortcut && normalizeShortcut(c.spec.shortcut) === k) return c.title();
    if (hotkeyManager.alive()) for (const b of untrack(hotkeys.list)) if (!/\s/.test(b.combo.trim()) && normalizeShortcut(b.combo) === k) return b.description || b.label;
    return null;
  };
  const pop = (): void => {
    const m = val(props.motion) ?? "pop";
    playing?.cancel();
    if (still(m)) return;
    playing = typeof m === "function" ? m(caps) : play(caps, [{ opacity: 0.3, transform: "scale(.86)" }, { opacity: 1, transform: "none" }], { duration: 200, easing: "back", fill: "none" });
  };
  const start = (): void => {
    if (locked(props) || untrack(recording)) return;
    held.set(""); note.set(null); recording.set(true);
  };
  const stop = (): void => { recording.set(false); held.set(""); };
  const record = (combo: string): void => {
    const by = props.conflicts === "ignore" ? null : conflictOf(combo);
    if (by && props.conflicts === "block") {
      note.set({ kind: "error", text: props.labels?.conflict?.(by, formatKey(combo)) ?? t`Already used by ${by}` });
      said.set(untrack(note)!.text);
      return;
    }
    set(combo);
    stop();
    note.set(by ? { kind: "warn", text: props.labels?.conflict?.(by, formatKey(combo)) ?? t`Already used by ${by}` } : null);
    said.set([props.labels?.recorded?.(formatKey(combo)) ?? t`Shortcut set to ${formatKey(combo)}`, by ? untrack(note)!.text : ""].filter(Boolean).join(". "));
    if (by) props.onConflict?.(combo, by);
    queueMicrotask(pop);
  };
  const clear = (): void => {
    if (locked(props)) return;
    set(""); stop(); note.set(null);
    said.set(props.labels?.cleared ?? t`Shortcut cleared`);
  };
  const heldOf = (e: KeyboardEvent): string => [e.ctrlKey && "ctrl", e.metaKey && "meta", e.altKey && "alt", e.shiftKey && "shift"].filter(Boolean).join("+");

  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.isComposing) return;
    const mod = e.ctrlKey || e.metaKey || e.altKey;
    if (!untrack(recording)) {
      if (isActivateKey(e) && !mod) { e.preventDefault(); start(); }
      else if ((e.key === "Backspace" || e.key === "Delete") && !mod && untrack(get)) { e.preventDefault(); clear(); }
      return;
    }
    if (e.key === "Tab" && !mod) { stop(); return; }
    // every other key belongs to the recording: the page's own shortcuts must not run
    e.preventDefault();
    e.stopPropagation();
    if (MODS.has(e.key)) { held.set(heldOf(e)); return; }
    if (!mod && !e.shiftKey && e.key === "Escape") { stop(); note.set(null); return; }
    if (!mod && !e.shiftKey && (e.key === "Backspace" || e.key === "Delete")) { clear(); return; }
    const key = keyOf(e);
    if (!key) return;
    if (props.requireModifier !== false && !mod && !plainOk(key)) {
      note.set({ kind: "error", text: props.labels?.needsModifier ?? (mac ? t`Use ⌘, ⌥ or ⌃ with this key` : t`Use Ctrl or Alt with this key`) });
      said.set(untrack(note)!.text);
      return;
    }
    const primary = mac ? e.metaKey : e.ctrlKey;
    const parts = [!props.portable || !primary ? e.ctrlKey && "ctrl" : null, !props.portable || !primary ? e.metaKey && "meta" : null, e.altKey && "alt", e.shiftKey && "shift"];
    const combo = normalizeShortcut([...parts, key].filter(Boolean).join("+"));
    record(props.portable && primary ? `mod+${combo}` : combo);
  };

  const capsOf = (combo: string): unknown[] => shortcutKeys(combo).map((s) => (props.renderKey ? props.renderKey(s) : h(Kbd, { class: "m-shrec-key" }, s)));
  const status = (): { kind: string; text: string } | null => note() ?? (recording() ? { kind: "info", text: props.labels?.help ?? t`Escape cancels · Backspace clears` } : null);

  field = h("span", {
    class: "m-shrec-field", role: "textbox", tabindex: () => (props.disabled ? "-1" : "0"),
    "aria-label": () => props.labels?.label ?? props.ariaLabel ?? t`Shortcut`, "aria-describedby": hintId,
    "aria-disabled": () => (props.disabled ? "true" : null), "aria-readonly": () => (props.readonly ? "true" : null),
    "aria-invalid": () => (note()?.kind === "error" ? "true" : null),
    onKeyDown, onKeyUp: (e: KeyboardEvent) => { if (untrack(recording)) held.set(heldOf(e)); },
    onFocus: (e: FocusEvent) => { props.onFocus?.(e); if (props.recordOnFocus !== false) start(); },
    onBlur: (e: FocusEvent) => { stop(); if (untrack(note)?.kind !== "warn") note.set(null); props.onBlur?.(e); },
    onClick: start,
  },
  caps = h("span", { class: "m-shrec-keys" }, () => {
    const v = get();
    if (recording()) {
      const now = held();
      // the modifiers held so far, then an ellipsis for the key still to come
      return now ? [...shortcutKeys(now).map((s) => (props.renderKey ? props.renderKey(s) : h(Kbd, { class: "m-shrec-key is-held" }, s))), h("span", { class: "m-shrec-more", "aria-hidden": "true" }, "…")]
        : h("span", { class: "m-shrec-placeholder is-live" }, props.labels?.recording ?? t`Press keys…`);
    }
    return v ? capsOf(v) : h("span", { class: "m-shrec-placeholder" }, props.labels?.empty ?? t`Not set`);
  }) as HTMLElement) as HTMLElement;

  return h("span", {
    class: () => cx("m-shrec", recording() && "is-recording", note()?.kind === "error" && "is-invalid", note()?.kind === "warn" && "is-warning", props.disabled && "is-disabled", val(props.class)),
    role: "group", "aria-label": () => props.labels?.label ?? t`Shortcut`,
  },
  h("span", { class: "m-shrec-box" }, field,
    () => (get() && props.clearIcon !== false && !locked(props) && !recording()
      ? h(IconButton, { class: "m-shrec-clear", size: "sm", label: () => props.labels?.clear ?? t`Clear shortcut`, icon: ownIcon(props.clearIcon, xIcon, null), onClick: () => { clear(); field.focus(); } })
      : null)),
  h("span", { class: () => cx("m-shrec-hint", status() && `is-${status()!.kind}`), id: hintId, hidden: () => !status() }, () => status()?.text ?? ""),
  h(LiveStatus, { visible: false, text: said })) as Element;
}
