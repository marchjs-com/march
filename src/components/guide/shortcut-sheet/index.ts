// ShortcutSheet (march/guide): the keyboard shortcut cheat sheet. "?" (or Ctrl+/ / ⌘/; your own keys; never while
// typing in a field) opens a Dialog that lists the shortcuts in groups: those described in the HotkeyManager
// (march/managers/hotkey), the commands with a shortcut (march/managers/command, loaded only when it is asked for), or
// your own list. Each row has its keys as Kbd caps in the platform's notation (⌘K on a Mac, Ctrl+K elsewhere; "g h"
// as G then H), a search filters by action or by key ("ctrl k", "⌘", "save"), and the groups flow into as many
// columns as fit the width. `inline` draws the same sheet in the page (a help page, a settings tab) without a dialog.
//
//   <ShortcutSheet />                                                 // "?" opens it, the app's hotkeys are listed
//   <ShortcutSheet bind:open={$help} shortcuts={[{ keys: "mod+k", description: "Search", group: "General" }]} />
//   <ShortcutSheet inline sources={["commands"]} />
import "./shortcut-sheet.css";
import { signal, computed, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, uid, type MaybeFn, type ClassProp, type Handler } from "../../../ui/util.ts";
import { formatKey } from "../../../ui/key-label.ts";
import { play, type Played } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { hotkeys, hotkeyLabel } from "../../../managers/hotkey/index.ts";
import type { Command } from "../../../managers/command/index.ts";
import { Dialog, type DialogMotion } from "../../overlays/dialog/index.ts";
import { Kbd } from "../../typography/kbd/index.ts";
import { SearchBox } from "../../forms/search-box/index.ts";
import { Empty } from "../../feedback/empty/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** One shortcut: its keys ("mod+k", a sequence "g h", or several alternatives), what it does and its group. */
export interface ShortcutItem {
  keys: string | readonly string[];
  description: string;
  group?: string | null | undefined;
  /** false: listed dimmed as "not available here" (another scope, under a dialog). Default true. */
  active?: boolean | undefined;
}

/** Where the listed shortcuts come from besides `shortcuts`. */
export type ShortcutSource = "hotkeys" | "commands";

/** Own texts of a ShortcutSheet. */
export interface ShortcutSheetLabels {
  /** The dialog's title / the inline heading (default "Keyboard shortcuts"). */
  title?: string | undefined;
  /** The search field's name and placeholder (default "Search shortcuts"). */
  search?: string | undefined;
  /** Nothing to list (default "No shortcuts yet"). */
  empty?: string | undefined;
  /** No row matches the search (default `No shortcut matches "x"`). */
  noMatch?: ((query: string) => string) | undefined;
  /** The group of shortcuts without one (default "Other"). */
  other?: string | undefined;
  /** Between the keys of a sequence (default "then"). */
  then?: string | undefined;
  /** Between alternative keys (default "or"). */
  or?: string | undefined;
  /** The hint on a dimmed row (default "Not available here"). */
  unavailable?: string | undefined;
  /** The line under the sheet with the opening key (default "Press ? anytime to see this list"); gets the key's text. */
  hint?: ((key: string) => string) | undefined;
}

/** How the groups come in: "stagger" (default: one after another), "none" / false, or `(columns) => playback`. */
export type ShortcutSheetMotion = "stagger" | "none" | false | ((columns: HTMLElement) => Played | void);

export interface ShortcutSheetProps {
  /** Your own shortcuts (`{ keys, description, group, active }`); without it the HotkeyManager and the commands are listed. @tr Kendi kısayolların (`{ keys, description, group, active }`); verilmezse HotkeyManager ve komutlar listelenir. */
  shortcuts?: MaybeFn<readonly ShortcutItem[] | undefined>;
  /** Registries listed besides `shortcuts`: "hotkeys" and / or "commands" (default both when `shortcuts` is not given, none when it is). @tr `shortcuts` dışında listelenen kayıtlar: "hotkeys" ve / veya "commands" (varsayılan: `shortcuts` yoksa ikisi, varsa hiçbiri). */
  sources?: readonly ShortcutSource[] | undefined;
  /** Open (the dialog look); `bind:open` keeps it in your signal. @tr Açık mı (pencere görünümü); `bind:open` bunu sinyalinde tutar. */
  open?: MaybeFn<boolean | undefined>;
  /** Writes the open state back (set by `bind:open`). @tr Açıklık durumunu geri yazar (`bind:open` bunu verir). */
  setOpen?: ((open: boolean) => void) | undefined;
  /** Called when it opens or closes. @tr Açılınca ya da kapanınca çağrılır. */
  onOpenChange?: Handler<[open: boolean]> | undefined;
  /** Keys that open it (default "?" and "mod+/"); false: none. Never while typing in a field. @tr Açan tuşlar (varsayılan "?" ve "mod+/"); false: yok. Bir alana yazarken hiç çalışmaz. */
  openKeys?: string | readonly string[] | false | undefined;
  /** Drawn in the page, without a dialog (a help page, a settings tab). @tr Pencere olmadan sayfada çizilir (yardım sayfası, ayarlar sekmesi). */
  inline?: boolean | undefined;
  /** The search field (default true). @tr Arama alanı (varsayılan true). */
  search?: boolean | undefined;
  /** Narrowest column in px: the groups flow into as many columns as fit (default 260). @tr Px cinsinden en dar sütun: gruplar sığdığı kadar sütuna akar (varsayılan 260). */
  columnWidth?: number | undefined;
  /** Groups in this order first; the rest follow as they come. @tr Önce bu sıradaki gruplar; kalanlar geldiği sırayla. */
  groupOrder?: readonly string[] | undefined;
  /** List shortcuts that do not work here (dimmed, default true); false hides them. @tr Burada çalışmayan kısayolları listeler (soluk, varsayılan true); false gizler. */
  showInactive?: boolean | undefined;
  /** The line with the opening key under the sheet (default true). @tr Sayfanın altında açan tuşu söyleyen satır (varsayılan true). */
  hint?: boolean | undefined;
  /** Own texts: title, search, empty, `noMatch(q)`, other, then, or, unavailable, `hint(key)`. @tr Kendi metinlerin: title, search, empty, `noMatch(q)`, other, then, or, unavailable, `hint(key)`. */
  labels?: ShortcutSheetLabels | undefined;
  /** How the groups come in: "stagger" (default), "none" / false, or `(columns) => playback`. @tr Grupların gelişi: "stagger" (varsayılan), "none" / false ya da `(columns) => playback`. */
  motion?: ShortcutSheetMotion | undefined;
  /** The dialog's entrance: "scale" (default), "fade", "rise" or "none". @tr Pencerenin girişi: "scale" (varsayılan), "fade", "rise" ya da "none". */
  dialogMotion?: DialogMotion | undefined;
  /** Extra classes on the sheet. @tr Sayfaya eklenen sınıflar. */
  class?: ClassProp;
}

/** One row as drawn: what it does, its key alternatives, its group. */
interface Row { description: string; group: string; keys: string[]; active: boolean }

const MARK = "";
const list = (k: string | readonly string[]): string[] => (typeof k === "string" ? [k] : [...k]).filter(Boolean);
// "Ctrl+Shift+K" / "⌘⇧K" / "mod+shift+k" → "ctrlshiftk": a search for "ctrl k" or "⌘k" finds it
const squash = (s: string): string => s.toLowerCase().replace(/[\s+]/g, "");

/**
 * The keyboard shortcut cheat sheet: grouped rows with Kbd keys, a search and columns that fit.
 * `<ShortcutSheet />` ("?" opens it) · `<ShortcutSheet inline shortcuts={list} />`
 */
export function ShortcutSheet(props: ShortcutSheetProps): Element {
  const lab = (): ShortcutSheetLabels => props.labels ?? {};
  const sources = props.sources ?? (props.shortcuts === undefined ? ["hotkeys", "commands"] : []);
  const own = signal(false);
  const isOpen = (): boolean => (props.open !== undefined ? !!val(props.open) : own());
  const setOpen = (v: boolean): void => {
    if (v === untrack(isOpen)) return;
    if (props.open === undefined) own.set(v);
    props.setOpen?.(v);
  };
  // told on every change, also when the app opens it through `open`
  let wasOpen = untrack(isOpen);
  effect(() => { const v = isOpen(); if (v !== wasOpen) { wasOpen = v; untrack(() => props.onOpenChange?.(v)); } });
  const keys = props.openKeys === false ? [] : list(props.openKeys ?? ["?", "mod+/"]);
  // the opening keys: the HotkeyManager skips them while typing in a field and while a dialog is open
  // (one description for all of them: the sheet lists them on one row, "? or Ctrl+/")
  for (const k of props.inline ? [] : keys) hotkeys.bind(k, () => setOpen(true), { description: () => lab().title ?? t`Keyboard shortcuts`, group: () => t`Help` });

  // the commands are read from their registry, loaded only when listed
  const commandList = signal<(() => Command[]) | null>(null);
  if (sources.includes("commands")) {
    let alive = true;
    onCleanup(() => { alive = false; });
    void import("../../../managers/command/index.ts").then((m) => { if (alive) commandList.set(() => m.commands.list()); });
  }

  const rows = computed<Row[]>(() => {
    const other = lab().other ?? t`Other`;
    const items: ShortcutItem[] = [...(val(props.shortcuts) ?? [])];
    if (sources.includes("hotkeys")) for (const x of hotkeys.list()) items.push({ keys: x.combo, description: x.description, group: x.group, active: x.active });
    const cmds = commandList();
    if (cmds) for (const c of cmds()) if (c.spec.shortcut && c.visible()) items.push({ keys: c.spec.shortcut, description: c.title(), group: c.spec.group ?? null, active: c.enabled() });
    // one row per group and action; alternatives of the same action join it (a command bound as a hotkey is one row)
    const by = new Map<string, Row>();
    for (const it of items) {
      if (it.active === false && props.showInactive === false) continue;
      const group = it.group || other, id = `${group}\u0000${it.description}`;
      const row = by.get(id) ?? by.set(id, { description: it.description, group, keys: [], active: it.active !== false }).get(id)!;
      for (const k of list(it.keys)) if (!row.keys.some((x) => squash(hotkeyLabel(x)) === squash(hotkeyLabel(k)))) row.keys.push(k);
    }
    return [...by.values()];
  });
  const query = signal("");
  const shown = computed<[string, Row[]][]>(() => {
    const q = query().trim().toLowerCase(), qs = squash(q);
    const groups = new Map<string, Row[]>();
    for (const g of props.groupOrder ?? []) groups.set(g, []);
    for (const r of rows()) {
      const hit = !q || r.description.toLowerCase().includes(q) || r.group.toLowerCase().includes(q)
        || r.keys.some((k) => squash(hotkeyLabel(k)).includes(qs) || squash(k).includes(qs));
      if (hit) groups.set(r.group, [...(groups.get(r.group) ?? []), r]);
    }
    return [...groups].filter(([, l]) => l.length);
  });

  // a combo's caps: "g h" is G then H; alternatives are joined by "or"
  const caps = (combo: string): unknown[] => combo.trim().split(/\s+/).flatMap((step, i) => [
    i > 0 ? h("span", { class: "m-shortcuts-sep" }, () => lab().then ?? t`then`) : null, h(Kbd, { keys: step }),
  ]);
  const row = (r: Row): unknown => h("div", { class: cx("m-shortcuts-row", !r.active && "is-inactive"), title: r.active ? null : () => lab().unavailable ?? t`Not available here` },
    h("dt", { class: "m-shortcuts-what" }, r.description),
    h("dd", { class: "m-shortcuts-keys", "aria-label": r.keys.map((k) => k.trim().split(/\s+/).map(formatKey).join(" ")).join(", ") },
      r.keys.flatMap((k, i) => [i > 0 ? h("span", { class: "m-shortcuts-sep" }, () => lab().or ?? t`or`) : null, h("span", { class: "m-shortcuts-combo", "aria-hidden": "true" }, caps(k))])));

  let columns!: HTMLElement;
  const moved = new WeakSet<Element>();
  const enter = (): void => {
    const m = props.motion ?? "stagger";
    if (!columns || still(m)) return;
    if (typeof m === "function") { m(columns); return; }
    [...columns.children].forEach((el, i) => {
      if (moved.has(el)) return;
      moved.add(el);
      play(el, [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 320, easing: "expo", delay: Math.min(i, 8) * 45, fill: "backwards" });
    });
  };
  const titleId = uid("m-shortcuts");
  const sheet = (): Element => {
    if (!props.inline) query.set("");
    const el = h("div", { class: () => cx("m-shortcuts", props.inline && "m-shortcuts-inline", val(props.class)) },
      props.inline ? h("h2", { class: "m-shortcuts-title", id: titleId }, () => lab().title ?? t`Keyboard shortcuts`) : null,
      props.search !== false && h(SearchBox, { class: "m-shortcuts-search", value: query, size: "sm", shortcut: false,
        label: () => lab().search ?? t`Search shortcuts`, placeholder: () => lab().search ?? t`Search shortcuts` }),
      h("div", { class: "m-shortcuts-cols", ref: (x: HTMLElement) => { columns = x; }, style: { "--m-shortcuts-col": `${props.columnWidth ?? 260}px` } },
        () => shown().map(([g, l]) => h("section", { class: "m-shortcuts-group", "data-group": g },
          h("h3", { class: "m-shortcuts-head" }, g), h("dl", { class: "m-shortcuts-list" }, l.map(row))))),
      () => {
        if (shown().length) return null;
        const q = query().trim();
        return h(Empty, { class: "m-shortcuts-empty", size: "sm", icon: "⌨", title: () => (q ? lab().noMatch?.(q) ?? t`No shortcut matches "${q}"` : lab().empty ?? t`No shortcuts yet`) });
      },
      !props.inline && props.hint !== false && keys.length ? h("p", { class: "m-shortcuts-hint" },
        () => {
          if (lab().hint) return lab().hint!(formatKey(keys[0]!));
          // one translated sentence; the key cap goes where its {0} is (the word order differs per language)
          const [before, after] = t`Press ${MARK} anytime to see this list`.split(MARK);
          return [before, h(Kbd, { keys: keys[0]! }), after];
        }) : null) as Element;
    queueMicrotask(enter);
    return el;
  };
  // groups that appear later (commands loading, a search cleared) come in too
  effect(() => { shown(); if (columns) untrack(() => queueMicrotask(enter)); });

  if (props.inline) return h("section", { class: "m-shortcuts-host", "aria-labelledby": titleId }, sheet()) as Element;
  return h("span", { class: "m-shortcuts-host" }, h(Dialog, {
    open: isOpen, onClose: () => setOpen(false), size: "lg", class: cx("m-shortcuts-dialog"), motion: props.dialogMotion ?? (still(props.motion) ? "none" : undefined),
    title: () => lab().title ?? t`Keyboard shortcuts`, children: () => untrack(sheet),
  })) as Element;
}
