// FieldRepeater (march/entry): repeatable groups of fields — "add another phone", addresses, guests. The value is an
// array of records (bind:value); you draw one row with a function that gets the row's value, its setter and its index.
// Add (from a template), remove, duplicate and reorder (drag the grip: march/behaviors/sortable; or the move up / down
// buttons of RowTools) with min / max (the add button switches off with a hint at max, remove at min). New rows rise
// in and take the focus; removed rows fade out and the rows under them glide up (motion engine). An empty list shows
// an empty state with the add button.
import "./field-repeater.css";
import { signal, computed, effect, untrack, getOwner, onCleanup, type Accessor } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { For } from "../../../dom/for.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, uid, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { model, type ControlProps } from "../../../forms/util.ts";
import { locked } from "../../../ui/behave.ts";
import { ownIcon, ownPart } from "../../../ui/parts.ts";
import { play, type Played } from "../../../motion/play.ts";
import { still, motionPreset } from "../../../motion/engine/parts.ts";
import { sortable, reorder } from "../../../behaviors/sortable/index.ts";
import { Button } from "../../actions/button/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { RowTools } from "../../forms/row-tools/index.ts";
import { Empty } from "../../feedback/empty/index.ts";
import { LiveStatus } from "../../feedback/live-status/index.ts";
import { plus } from "../../../icons/glyphs/plus.ts";
import { copy } from "../../../icons/glyphs/copy.ts";
import type { IconProp } from "../../../icons/types.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** What a row's render function can do besides setting its value. */
export interface FieldRepeaterRow {
  /** Remove this row (respects `min`). */
  remove(): void;
  /** Insert a copy after it (respects `max`). */
  duplicate(): void;
  /** Move it by `d` places (-1 up, 1 down). */
  move(d: number): void;
}

/** Set a row: a whole new record, a partial record merged into it, or `(row) => row`. */
export type RowSetter<T> = (next: T | Partial<T> | ((row: T) => T)) => void;

/** Own texts. */
export interface FieldRepeaterLabels {
  /** The add button (default "Add"). */
  add?: string | undefined;
  /** A row's group name (default "Item 2"). */
  row?: ((position: number) => string) | undefined;
  /** The whole list's name (default "Items"). */
  list?: string | undefined;
  /** The row buttons. */
  duplicate?: string | undefined;
  remove?: string | undefined;
  moveUp?: string | undefined;
  moveDown?: string | undefined;
  drag?: string | undefined;
  /** The empty state's title and line (default "Nothing added yet", "Add the first one."). */
  empty?: string | undefined;
  emptyText?: string | undefined;
  /** The hint at `max` (default "You can add up to 5"). */
  max?: ((max: number) => string) | undefined;
  /** The hint at `min` (default "At least 1 needed"). */
  min?: ((min: number) => string) | undefined;
  /** Said after a change (default "Item 3 added", "Item 2 removed", "Moved to position 1"). */
  added?: ((position: number) => string) | undefined;
  removed?: ((position: number) => string) | undefined;
  moved?: ((position: number) => string) | undefined;
}

/** How rows come and go: "rise" (default), "fade", "none" / false, or your own `(el, phase) => playback`. */
export type FieldRepeaterMotion = "rise" | "fade" | "none" | false | ((el: HTMLElement, phase: "enter" | "leave" | "move") => Played | void);

export interface FieldRepeaterProps<T = Record<string, unknown>> extends ControlProps<T[]> {
  /** One row: `(row, setRow, index, tools) => node`; `row` and `index` are accessors, `setRow` takes a record, a part of one or `(row) => row`. @tr Bir satır: `(row, setRow, index, tools) => node`; `row` ve `index` erişimcidir, `setRow` bir kayıt, kaydın bir parçası ya da `(row) => row` alır. */
  children: (row: Accessor<T>, setRow: RowSetter<T>, index: Accessor<number>, tools: FieldRepeaterRow) => unknown;
  /** The record a new row starts from (a function for a fresh object each time). @tr Yeni satırın başladığı kayıt (her seferinde yeni bir nesne için bir fonksiyon). */
  template: T | (() => T);
  /** Fewest rows: remove switches off at this count. @tr En az satır: bu sayıda kaldırma kapanır. */
  min?: MaybeFn<number | undefined>;
  /** Most rows: the add button switches off with a hint. @tr En çok satır: ekle düğmesi bir ipucuyla kapanır. */
  max?: MaybeFn<number | undefined>;
  /** Text of the add button (default "Add"). @tr Ekle düğmesinin metni (varsayılan "Add"). */
  addLabel?: MaybeFn<string | undefined>;
  /** Reorder: the drag grip and the move up / down buttons (default true). @tr Sıralama: sürükleme tutamağı ve yukarı / aşağı taşıma düğmeleri (varsayılan true). */
  sortable?: boolean | undefined;
  /** The duplicate button of each row (default true). @tr Her satırın çoğalt düğmesi (varsayılan true). */
  duplicable?: boolean | undefined;
  /** The remove button of each row (default true). @tr Her satırın kaldır düğmesi (varsayılan true). */
  removable?: boolean | undefined;
  /** The empty state: a node, `false` for none (default an Empty with the add button). @tr Boş durum: bir düğüm, hiçbiri için `false` (varsayılan ekle düğmeli bir Empty). */
  empty?: unknown;
  /** Called after a row is added (also by duplicate): `(row, index)`. @tr Bir satır eklenince çağrılır (çoğaltınca da): `(row, index)`. */
  onAdd?: Handler<[row: T, index: number]> | undefined;
  /** Called after a row is removed: `(row, index)`. @tr Bir satır kaldırılınca çağrılır: `(row, index)`. */
  onRemove?: Handler<[row: T, index: number]> | undefined;
  /** Own icons: add, duplicate, up, down, remove, drag. @tr Kendi ikonların: add, duplicate, up, down, remove, drag. */
  icons?: { add?: IconProp | false; duplicate?: IconProp; up?: unknown; down?: unknown; remove?: unknown; drag?: unknown } | undefined;
  /** Own texts: add, row(n), list, duplicate, remove, moveUp, moveDown, drag, empty, emptyText, max(n), min(n), added(n), removed(n), moved(n). @tr Kendi metinlerin: add, row(n), list, duplicate, remove, moveUp, moveDown, drag, empty, emptyText, max(n), min(n), added(n), removed(n), moved(n). */
  labels?: FieldRepeaterLabels | undefined;
  /** How rows come and go: "rise" (default), "fade", "none" / false, or `(el, phase) => playback`. @tr Satırların gelip gidişi: "rise" (varsayılan), "fade", "none" / false ya da `(el, phase) => playback`. */
  motion?: MaybeFn<FieldRepeaterMotion | undefined>;
}

const copyOf = <T>(x: T): T => (x && typeof x === "object" ? (Array.isArray(x) ? [...x] : { ...x }) as T : x);
const FOCUSABLE = "input, textarea, select, button, [tabindex]:not([tabindex='-1']), [contenteditable='true']";

/**
 * Repeatable groups of fields: `<FieldRepeater bind:value={$phones} template={{ label: "Mobile", number: "" }} max={5}>
 * {(row, set) => <TextInput value={row().number} onChange={(v) => set({ number: v })} />}</FieldRepeater>`
 */
export function FieldRepeater<T = Record<string, unknown>>(props: FieldRepeaterProps<T>): Element {
  const [get, set] = model<T[]>(props, []);
  const list = (): T[] => get() ?? [];
  const count = (): number => list().length;
  const min = (): number => Math.max(0, val(props.min) ?? 0);
  const max = (): number => val(props.max) ?? Infinity;
  const full = (): boolean => count() >= max();
  const ro = (): boolean => locked(props);
  const L = (): FieldRepeaterLabels => props.labels ?? {};
  const rowName = (i: number): string => L().row?.(i) ?? t`Item ${i}`;

  // a stable key per row, so a row's fields keep their DOM (and focus) when rows move; rows changed from outside get
  // fresh keys for what is new
  const keys = signal<string[]>(untrack(list).map(() => uid("m-frep")));
  effect(() => {
    const n = count();
    untrack(() => { const k = keys(); if (k.length !== n) keys.set(k.length > n ? k.slice(0, n) : [...k, ...Array.from({ length: n - k.length }, () => uid("m-frep"))]); });
  });
  const said = signal("");
  const fresh = new Set<string>();
  let box!: HTMLElement, root!: HTMLElement;
  const rowEls = (): HTMLElement[] => (box ? (Array.from(box.children) as HTMLElement[]).filter((el) => el.classList.contains("m-frep-row")) : []);
  const rowEl = (key: string): HTMLElement | null => rowEls().find((el) => el.getAttribute("data-key") === key) ?? null;
  const motion = (): FieldRepeaterMotion => val(props.motion) ?? "rise";

  // change the rows; the rows that stay glide from where they were (a FLIP on transform only)
  const commit = (nextKeys: string[], next: T[]): void => {
    const m = motion();
    const before = still(m) ? null : new Map(rowEls().map((el) => [el, el.getBoundingClientRect().top]));
    keys.set(nextKeys);
    set(next);
    if (!before) return;
    queueMicrotask(() => {
      for (const el of rowEls()) {
        const was = before.get(el);
        if (was == null) continue;
        const dy = was - el.getBoundingClientRect().top;
        if (!dy) continue;
        if (typeof m === "function") m(el, "move");
        else play(el, [{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 240, easing: "expo", fill: "none" });
      }
    });
  };
  const focusRow = (key: string | undefined, sel = FOCUSABLE): void => {
    queueMicrotask(() => { const el = key ? rowEl(key) : null; (el?.querySelector<HTMLElement>(sel) ?? (key ? null : root?.querySelector<HTMLElement>(".m-frep-add, .m-empty-action button")))?.focus(); });
  };
  const insert = (at: number, item: T): void => {
    if (ro() || untrack(full)) return;
    const k = uid("m-frep");
    fresh.add(k);
    const ks = [...untrack(keys)], vs = [...untrack(list)];
    ks.splice(at, 0, k); vs.splice(at, 0, item);
    commit(ks, vs);
    said.set(L().added?.(at + 1) ?? t`${rowName(at + 1)} added`);
    props.onAdd?.(item, at);
    focusRow(k);
  };
  const add = (): void => { const tp = props.template; insert(untrack(count), copyOf(typeof tp === "function" ? (tp as () => T)() : tp)); };
  const duplicate = (i: number): void => insert(i + 1, copyOf(untrack(list)[i]!));
  const remove = (i: number): void => {
    if (ro() || untrack(count) <= untrack(min)) return;
    const key = untrack(keys)[i]!, el = rowEl(key), item = untrack(list)[i]!;
    const done = (): void => {
      const ks = untrack(keys), at = ks.indexOf(key);
      if (at < 0) return;
      commit(ks.filter((x) => x !== key), untrack(list).filter((_, j) => j !== at));
      said.set(L().removed?.(at + 1) ?? t`${rowName(at + 1)} removed`);
      props.onRemove?.(item, at);
      const left = untrack(keys);
      focusRow(left[Math.min(at, left.length - 1)]);
    };
    const m = motion();
    if (!el || still(m)) { done(); return; }
    el.classList.add("is-leaving");
    const p = typeof m === "function" ? m(el, "leave") : play(el, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.97)" }], { duration: 160, easing: "in", fill: "forwards" });
    void (p?.finished ?? Promise.resolve()).then(done, done);
  };
  const move = (i: number, d: number, tool?: string): void => {
    const j = i + d, n = untrack(count);
    if (ro() || j < 0 || j >= n) return;
    const key = untrack(keys)[i]!;
    commit(reorder(untrack(keys), i, j), reorder(untrack(list), i, j));
    said.set(L().moved?.(j + 1) ?? t`Moved to position ${j + 1}`);
    // the focus stays on the same button of the moved row (the other one when it reached an end)
    if (tool) queueMicrotask(() => {
      const el = rowEl(key);
      const b = el?.querySelector<HTMLButtonElement>(`.m-row-tool-${tool}`);
      (b && !b.disabled ? b : el?.querySelector<HTMLElement>(`.m-row-tool-${tool === "up" ? "down" : "up"}`))?.focus();
    });
  };

  const row = (key: Accessor<string>): unknown => {
    const k = untrack(key);
    const index = computed(() => keys().indexOf(k));
    const value = computed(() => list()[index()]!);
    const setRow: RowSetter<T> = (next) => {
      const i = untrack(index);
      if (i < 0) return;
      const cur = untrack(list)[i]!;
      const v = typeof next === "function" ? (next as (r: T) => T)(cur) : next && typeof next === "object" && cur && typeof cur === "object" && !Array.isArray(cur) ? { ...cur, ...next } as T : next as T;
      const vs = [...untrack(list)]; vs[i] = v;
      set(vs);
    };
    const tools: FieldRepeaterRow = { remove: () => remove(untrack(index)), duplicate: () => duplicate(untrack(index)), move: (d) => move(untrack(index), d) };
    const sortOn = props.sortable !== false;
    const el = h("div", { class: "m-frep-row", "data-key": k, role: "group", "aria-label": () => rowName(index() + 1) },
      sortOn && !untrack(ro) ? h(RowTools, { class: "m-frep-grip", actions: ["drag"], count, labels: { drag: L().drag }, icons: { drag: props.icons?.drag } }) : null,
      h("div", { class: "m-frep-body" }, props.children(value, setRow, index, tools)),
      () => (ro() ? null : h("div", { class: "m-frep-tools" },
        props.duplicable === false ? null : h(IconButton, { class: "m-frep-dup", size: "sm", label: () => L().duplicate ?? t`Duplicate`, icon: ownIcon(props.icons?.duplicate, copy, null), disabled: full, onClick: () => tools.duplicate() }),
        h(RowTools, {
          actions: [...(sortOn ? ["up", "down"] as const : []), ...(props.removable === false ? [] : ["remove"] as const)],
          index, count, disabled: { remove: () => count() <= min() },
          labels: { up: L().moveUp, down: L().moveDown, remove: L().remove }, icons: { up: props.icons?.up, down: props.icons?.down, remove: props.icons?.remove },
          onUp: () => move(untrack(index), -1, "up"), onDown: () => move(untrack(index), 1, "down"), onRemove: () => tools.remove(),
        })))) as HTMLElement;
    // a new row rises in (after it is placed)
    if (fresh.delete(k)) {
      const m = motion();
      if (!still(m)) queueMicrotask(() => { if (typeof m === "function") m(el, "enter"); else play(el, motionPreset(m === "fade" ? "fade" : "rise", m === "fade" ? {} : { y: 10 }), { duration: 260, easing: "expo", fill: "none" }); });
    }
    return el;
  };

  box = h("div", { class: "m-frep-rows" }, h(For, { each: keys, children: row })) as HTMLElement;
  // drag to reorder by the grip (pointer); the keyboard uses the move buttons
  if (props.sortable !== false) {
    const off = sortable(box, {
      items: ".m-frep-row", handle: ".m-row-grip", keyboard: false, motion: () => val(props.motion),
      disabled: () => ro() || count() < 2,
      label: (el) => el.getAttribute("aria-label") ?? "",
      onDrop: (d) => { keys.set(reorder(untrack(keys), d.fromIndex, d.index)); set(reorder(untrack(list), d.fromIndex, d.index)); said.set(L().moved?.(d.index + 1) ?? t`Moved to position ${d.index + 1}`); },
    });
    if (getOwner()) onCleanup(off);
  }

  const hint = (): string => (full() && max() !== Infinity ? L().max?.(max()) ?? t`You can add up to ${max()}` : min() > 0 && count() <= min() && count() > 0 ? L().min?.(min()) ?? t`At least ${min()} needed` : "");
  const addText = (): string => val(props.addLabel) ?? L().add ?? t`Add`;
  const addIcon = (): unknown => ownIcon(props.icons?.add, plus, null);

  root = h("div", {
    class: () => cx("m-frep", !count() && "is-empty", ro() && "is-locked", val(props.class)),
    role: "group", "aria-label": () => L().list ?? props.ariaLabel ?? t`Items`,
  },
  box,
  () => (count() || props.empty === false ? null : untrack(() => ownPart(props.empty, () => h(Empty, {
    size: "sm", title: () => L().empty ?? t`Nothing added yet`,
    action: ro() ? undefined : h(Button, { size: "sm", variant: "secondary", icon: addIcon(), onClick: add }, addText),
  }, () => L().emptyText ?? t`Add the first one.`)))),
  () => (ro() || !count() ? null : h("div", { class: "m-frep-foot" },
    h(Button, { class: "m-frep-add", size: "sm", variant: "ghost", icon: addIcon(), disabled: full, onClick: add }, addText),
    h("span", { class: "m-frep-hint", hidden: () => !hint() }, hint))),
  h(LiveStatus, { visible: false, text: said })) as HTMLElement;
  return root;
}
