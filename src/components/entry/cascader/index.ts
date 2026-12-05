// Cascader (march/entry): a field that opens a Popover of columns, one per level, for picking a path — country → city
// → district, category → sub-category. Hovering a row (or focusing it, or → / ← in right-to-left) opens the next
// column; Enter or a click picks a leaf (with `changeOnSelect` any level). The value is the key path; the field shows
// the joined labels. A search finds every path at once (the matched text marked), children can load lazily through
// `load(node)` (a spinner in the row, a retry when it fails), and a clear button empties it. Each column is an
// OptionList; new columns slide in on the motion engine.
import "../../../ui/field.css";
import "./cascader.css";
import { signal, computed, effect, untrack, batch, type Signal } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { For } from "../../../dom/for.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, uid, isRtl, type MaybeFn, type Handler } from "../../../core/util.ts";
import { fold } from "../../../core/text.ts";
import { model, ctl, type ControlProps } from "../../../forms/util.ts";
import { locked } from "../../../ui/behave.ts";
import { ownIcon } from "../../../ui/parts.ts";
import { markText } from "../../../ui/mark.ts";
import { errorText } from "../../../ui/format.ts";
import { play, type Played } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { Popover } from "../../overlays/popover/index.ts";
import { OptionList, type OptionItem, type OptionState } from "../../forms/option-list/index.ts";
import { SearchBox } from "../../forms/search-box/index.ts";
import { Button } from "../../actions/button/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Spinner } from "../../feedback/spinner/index.ts";
import { chevronRight } from "../../../icons/glyphs/chevronRight.ts";
import { chevronDown } from "../../../icons/glyphs/chevronDown.ts";
import { x as xIcon } from "../../../icons/glyphs/x.ts";
import type { IconProp } from "../../../icons/types.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** One node of the tree a Cascader picks from. */
export interface CascaderNode {
  /** Key of the node; the value is a path of these. */
  value: string;
  label: string;
  /** Child nodes; leave out (with `load`) to load them when the node opens. */
  children?: readonly CascaderNode[] | null | undefined;
  /** Never has children (no `load` for it). */
  isLeaf?: boolean | undefined;
  disabled?: boolean | undefined;
  /** Before the label: an icon, an emoji, a flag. */
  icon?: unknown;
  /** After the label, muted. */
  hint?: unknown;
}

/** What `renderOption` gets besides the node. */
export interface CascaderOptionState { depth: number; branch: boolean; selected: () => boolean; active: () => boolean }

/** Every text Cascader writes (all translated by default). */
export interface CascaderLabels {
  /** The field while nothing is picked (default "Choose…"). */
  placeholder?: string | undefined;
  /** Placeholder and name of the search (default "Search"). */
  search?: string | undefined;
  /** Name of the clear button (default "Clear"). */
  clear?: string | undefined;
  /** Name of the panel (default "Choose"). */
  panel?: string | undefined;
  /** Name of the spinner of a loading node (default "Loading İstanbul"). */
  loading?: ((label: string) => string) | undefined;
  /** A search with no hit (default `Nothing matches "…"`). */
  noMatch?: ((query: string) => string) | undefined;
  /** A column with no options (default "No options"). */
  empty?: string | undefined;
  /** A failed load (default "Could not load"). */
  failed?: string | undefined;
  /** The retry button of a failed load (default "Retry"). */
  retry?: string | undefined;
  /** Name of a column (default "Level 2"). */
  column?: ((depth: number) => string) | undefined;
}

/** How a new column comes in: "slide" (default), "fade", "none" / false, or your own `(el, depth) => playback`. */
export type CascaderMotion = "slide" | "fade" | "none" | false | ((el: HTMLElement, depth: number) => Played | void);

export interface CascaderProps extends ControlProps<string[]> {
  /** The tree: `[{ value, label, children?, isLeaf?, disabled?, icon?, hint? }]` (or an accessor). @tr Ağaç: `[{ value, label, children?, isLeaf?, disabled?, icon?, hint? }]` (ya da bir erişimci). */
  options: MaybeFn<readonly CascaderNode[]>;
  /** Children of a node without `children` (and not `isLeaf`), loaded when it opens: `(node, path) => Promise<nodes>`. @tr `children` vermeyen (ve `isLeaf` olmayan) bir düğümün açılınca yüklenen alt ögeleri: `(node, path) => Promise<nodes>`. */
  load?: ((node: CascaderNode, path: CascaderNode[]) => Promise<readonly CascaderNode[]>) | undefined;
  /** Any level can be picked, not only a leaf (the value follows every click; the panel stays open on a branch). @tr Yalnız yaprak değil her düzey seçilebilir (değer her tıklamayı izler; dalda panel açık kalır). */
  changeOnSelect?: MaybeFn<boolean | undefined>;
  /** What opens the next column: "hover" (default: pointer over a row, or its focus) or "click". @tr Sonraki sütunu ne açar: "hover" (varsayılan: satırın üstüne gelmek ya da odak) ya da "click". */
  expandTrigger?: MaybeFn<"hover" | "click" | undefined>;
  /** A search over every path at the top of the panel (default true). @tr Panelin üstünde bütün yollarda arama (varsayılan true). */
  search?: MaybeFn<boolean | undefined>;
  /** Most search results shown (default 50). @tr Gösterilen en fazla arama sonucu (varsayılan 50). */
  searchLimit?: number | undefined;
  /** Between the labels in the field and in search results (default " / "). @tr Alandaki ve arama sonuçlarındaki etiketlerin arası (varsayılan " / "). */
  separator?: MaybeFn<string | undefined>;
  /** Draws the field's text: `(labels, nodes) => node` (default: the labels joined). @tr Alanın metnini çizer: `(labels, nodes) => node` (varsayılan: birleştirilmiş etiketler). */
  displayRender?: ((labels: string[], nodes: (CascaderNode | undefined)[]) => unknown) | undefined;
  /** Placeholder of the field (default "Choose…"). @tr Alanın yer tutucusu (varsayılan "Choose…"). */
  placeholder?: MaybeFn<string | undefined>;
  /** A clear button while something is picked (default true). @tr Bir şey seçiliyken temizle düğmesi (varsayılan true). */
  clearable?: MaybeFn<boolean | undefined>;
  /** Draws the inside of a row: `(node, { depth, branch, selected, active }) => node`. @tr Satırın içini çizer: `(node, { depth, branch, selected, active }) => node`. */
  renderOption?: ((node: CascaderNode, state: CascaderOptionState) => unknown) | undefined;
  /** The arrow of a row with children (default ›; mirrored in RTL); false for none. @tr Alt ögesi olan satırın oku (varsayılan ›; RTL'de aynalanır); hiçbiri için false. */
  expandIcon?: IconProp;
  /** Icon of the clear button (default ×). @tr Temizle düğmesinin ikonu (varsayılan ×). */
  clearIcon?: IconProp;
  /** Field size: "sm" or "md" (default). @tr Alan boyutu: "sm" ya da "md" (varsayılan). */
  size?: MaybeFn<"sm" | "md" | undefined>;
  /** How a new column comes in: "slide" (default), "fade", "none" / false, or `(el, depth) => playback`. @tr Yeni sütunun gelişi: "slide" (varsayılan), "fade", "none" / false ya da `(el, depth) => playback`. */
  motion?: MaybeFn<CascaderMotion | undefined>;
  /** Every text: placeholder, search, clear, loading, empty, errors. @tr Bütün metinler: yer tutucu, arama, temizle, yükleniyor, boş, hatalar. */
  labels?: CascaderLabels | undefined;
  /** Called when the panel opens or closes. @tr Panel açılınca ya da kapanınca çağrılır. */
  onOpenChange?: Handler<[open: boolean]> | undefined;
}

const KEY = "\u0001";
const pk = (path: readonly string[]): string => path.join(KEY);

/**
 * A field that opens columns of choices, one per level; the value is the picked path. `<Cascader options={places}
 * bind:value={$where} />` — `$where` is `["tr", "ist", "kadikoy"]`, the field shows "Türkiye / İstanbul / Kadıköy".
 */
export function Cascader(props: CascaderProps): Element {
  const id = uid("m-casc");
  const [get, set] = model<string[]>(props, []);
  const L = (): CascaderLabels => props.labels ?? {};
  const value = (): string[] => get() ?? [];
  const roots = (): readonly CascaderNode[] => val(props.options) ?? [];
  const open = signal(false), active = signal<string[]>([]), query = signal("");
  const loaded = signal(new Map<string, readonly CascaderNode[]>()), loading = signal(new Set<string>()), failed = signal(new Map<string, string>());
  const sep = (): string => val(props.separator) ?? " / ";
  const motionOff = (): boolean => still(props.motion as MaybeFn<unknown>);
  let trigger!: HTMLElement, colsEl: HTMLElement | undefined, searchInput: HTMLInputElement | undefined, wantFocus: string | null = null;

  // ---- the tree with what was loaded
  const kidsOf = (n: CascaderNode, path: readonly string[]): readonly CascaderNode[] | undefined => n.children ?? loaded().get(pk(path));
  const isBranch = (n: CascaderNode, path: readonly string[]): boolean => {
    const kids = kidsOf(n, path);
    return kids ? kids.length > 0 : !n.isLeaf && !!props.load;
  };
  /** The nodes along a path (undefined where a node is not known yet). */
  const nodesOf = (path: readonly string[]): (CascaderNode | undefined)[] => {
    const out: (CascaderNode | undefined)[] = [];
    let list: readonly CascaderNode[] | undefined = roots();
    path.forEach((v, i) => { const n = list?.find((x) => x.value === v); out.push(n); list = n ? kidsOf(n, path.slice(0, i + 1)) : undefined; });
    return out;
  };
  const fetchKids = (n: CascaderNode, path: readonly string[]): void => {
    const k = pk(path);
    if (n.children || n.isLeaf || !props.load || untrack(loaded).has(k) || untrack(loading).has(k)) return;
    batch(() => { loading.set(new Set(untrack(loading)).add(k)); const f = new Map(untrack(failed)); f.delete(k); failed.set(f); });
    void props.load(n, nodesOf(path).filter((x): x is CascaderNode => !!x)).then(
      (kids) => loaded.set(new Map(untrack(loaded)).set(k, kids)),
      (e: unknown) => failed.set(new Map(untrack(failed)).set(k, errorText(e))),
    ).finally(() => {
      const s = new Set(untrack(loading)); s.delete(k); loading.set(s);
      if (wantFocus === k) { wantFocus = null; queueMicrotask(() => focusColumn(path.length)); }
    });
  };

  // ---- the columns: the roots, then the children of every node on the active path
  interface Column { key: string; depth: number; path: string[]; nodes: readonly CascaderNode[] | null; busy: boolean; error: string | null }
  const columns = computed((): Column[] => {
    const out: Column[] = [{ key: "", depth: 0, path: [], nodes: roots(), busy: false, error: null }];
    let list: readonly CascaderNode[] = roots();
    const path: string[] = [];
    for (const v of active()) {
      const n = list.find((x) => x.value === v);
      if (!n) break;
      path.push(v);
      if (!isBranch(n, path)) break;
      const kids = kidsOf(n, path) ?? null, k = pk(path);
      out.push({ key: k, depth: path.length, path: [...path], nodes: kids, busy: loading().has(k), error: failed().get(k) ?? null });
      if (!kids) break;
      list = kids;
    }
    return out;
  });

  // ---- choosing
  const close = (refocus: boolean): void => { open.set(false); if (refocus) trigger?.focus(); };
  const commit = (path: string[], done: boolean): void => {
    if (untrack(() => locked(props))) return;
    set(path);
    if (done) close(true);
  };
  /** Opens the node at `depth` with this value (the columns after it follow). */
  const expand = (depth: number, v: string): void => {
    // the node already on the path keeps its open columns (focusing or hovering it again changes nothing)
    if (untrack(active)[depth] === v) return;
    const path = [...untrack(active).slice(0, depth), v];
    active.set(path);
    const n = nodesOf(path)[depth];
    if (n && !n.disabled) fetchKids(n, path);
  };
  const pickAt = (depth: number, v: string, e: Event | null): void => {
    const path = [...untrack(active).slice(0, depth), v];
    const n = nodesOf(path)[depth];
    if (!n || n.disabled) return;
    active.set(path);
    if (!isBranch(n, path)) { commit(path, true); return; }
    fetchKids(n, path);
    if (val(props.changeOnSelect)) commit(path, false);
    // from the keyboard (Enter, Space: a click without a pointer) the focus goes into the next column
    if (!e || (e as MouseEvent).detail === 0) { if (untrack(loading).has(pk(path))) wantFocus = pk(path); else queueMicrotask(() => focusColumn(depth + 1)); }
  };
  const colEl = (depth: number): HTMLElement | null => colsEl?.querySelector<HTMLElement>(`[data-depth="${depth}"]`) ?? null;
  function focusColumn(depth: number): void {
    const c = colEl(depth);
    const row = c?.querySelector<HTMLElement>(".m-option-list-row[tabindex=\"0\"]") ?? c?.querySelector<HTMLElement>(".m-option-list-row:not([disabled])");
    row?.focus();
    row?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }
  const rowValue = (col: () => Column, el: Element | null): string | undefined => {
    const row = el?.closest?.<HTMLElement>(".m-option-list-row");
    return row ? col().nodes?.[Number(row.dataset["index"])]?.value : undefined;
  };

  // ---- one column: an OptionList (or a spinner / an error while its children load)
  let firstPaint = true;
  const column = (col: () => Column): Element => {
    const depth = untrack(col).depth;
    // the rows depend on the column's nodes only (the same array while the path above stays): a focused row survives
    // every change of the columns after it
    const nodes = computed(() => col().nodes), base = untrack(col).path;
    const options = computed((): OptionItem<string>[] => (nodes() ?? []).map((n) => {
      const path = [...base, n.value], branch = isBranch(n, path);
      const arrow = props.expandIcon === false ? null : ownIcon(props.expandIcon, chevronRight, "m-icon m-casc-arrow");
      return {
        value: n.value, label: n.label, icon: n.icon, disabled: !!n.disabled,
        hint: n.hint, trailing: branch ? () => (loading().has(pk(path)) ? h(Spinner, { size: "sm", label: () => L().loading?.(n.label) ?? t`Loading ${n.label}` }) : arrow) : undefined,
      };
    }));
    const own = props.renderOption;
    const state = computed(() => { const c = col(); return c.busy || (!c.nodes && !c.error) ? "wait" : c.error ? "error" : "list"; });
    const el = h("div", {
      class: "m-casc-col", "data-depth": String(depth),
      onFocusIn: (e: FocusEvent) => { const v = rowValue(col, e.target as Element); if (v != null) expand(depth, v); },
      onPointerOver: (e: PointerEvent) => { if ((val(props.expandTrigger) ?? "hover") !== "hover") return; const v = rowValue(col, e.target as Element); if (v != null) expand(depth, v); },
      onKeyDown: (e: KeyboardEvent) => {
        const rtl = isRtl(el), fwd = rtl ? "ArrowLeft" : "ArrowRight", back = rtl ? "ArrowRight" : "ArrowLeft";
        if (e.key === fwd) {
          const v = rowValue(col, e.target as Element), path = v == null ? null : [...untrack(col).path, v], n = path && nodesOf(path)[depth];
          if (!n || !path || n.disabled || !isBranch(n, path)) return;
          e.preventDefault();
          expand(depth, v!);
          if (untrack(loading).has(pk(path))) wantFocus = pk(path); else queueMicrotask(() => focusColumn(depth + 1));
        } else if (e.key === back && depth > 0) {
          e.preventDefault();
          focusColumn(depth - 1);
        }
      },
    }, () => {
      // drawn again only when the column changes kind (waiting, failed, a list); a list follows its options itself
      const kind = state();
      const c = untrack(col);
      if (kind === "wait") return h("div", { class: "m-casc-wait" }, h(Spinner, { size: "sm", label: () => L().loading?.(nodesOf(c.path)[depth - 1]?.label ?? "") ?? t`Loading ${nodesOf(c.path)[depth - 1]?.label ?? ""}` }));
      if (kind === "error") return h("div", { class: "m-casc-error", role: "alert" }, h("span", null, L().failed ?? t`Could not load`),
        h(Button, { size: "sm", variant: "ghost", onClick: () => { const n = nodesOf(c.path)[depth - 1]; if (n) { const f = new Map(untrack(failed)); f.delete(c.key); failed.set(f); fetchKids(n, c.path); } } }, () => L().retry ?? t`Retry`));
      return untrack(() => h(OptionList<string>, {
        id: `${id}-col-${depth}`, mode: "listbox", check: false, options, size: () => val(props.size), overflow: "ellipsis", class: "m-casc-list",
        value: () => active()[depth] ?? null, label: () => L().column?.(depth + 1) ?? t`Level ${depth + 1}`,
        empty: () => L().empty ?? t`No options`, onPick: (v: string, _it: OptionItem<string>, e: Event | null) => pickAt(depth, v, e),
        ...(own ? { renderOption: (o: OptionItem<string>, st: OptionState) => {
          const n = (untrack(col).nodes ?? []).find((x) => x.value === o.value)!;
          return own(n, { depth, branch: isBranch(n, [...untrack(col).path, n.value]), selected: st.selected, active: st.active });
        } } : null),
      }));
    }) as HTMLElement;
    // a column that opens after the first paint comes in on the motion engine (or your own animation)
    if (!firstPaint && depth > 0 && !motionOff()) {
      const m = val(props.motion as MaybeFn<unknown>);
      queueMicrotask(() => {
        el.scrollIntoView?.({ block: "nearest", inline: "nearest" });
        if (typeof m === "function") (m as (el: HTMLElement, depth: number) => unknown)(el, depth);
        else play(el, m === "fade" ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: `translateX(${isRtl(el) ? 8 : -8}px)` }, { opacity: 1, transform: "none" }], { duration: 200, easing: "out", fill: "none" });
      });
    }
    return el;
  };

  // ---- search: every path whose labels match, the matched text marked
  const searching = computed(() => !!query().trim());
  const results = computed((): { path: string[]; labels: string[]; disabled: boolean }[] => {
    const q = fold(query().trim());
    if (!q) return [];
    const out: { path: string[]; labels: string[]; disabled: boolean }[] = [], any = !!val(props.changeOnSelect), limit = props.searchLimit ?? 50;
    const walk = (list: readonly CascaderNode[], path: string[], labels: string[], off: boolean): void => {
      for (const n of list) {
        if (out.length >= limit) return;
        const p = [...path, n.value], l = [...labels, n.label], d = off || !!n.disabled, kids = kidsOf(n, p);
        const leaf = !isBranch(n, p);
        if ((leaf || any) && fold(l.join(" ")).includes(q)) out.push({ path: p, labels: l, disabled: d });
        if (kids?.length) walk(kids, p, l, d);
      }
    };
    walk(roots(), [], [], false);
    return out;
  });
  const hit = signal(-1);
  effect(() => { const n = results().length; untrack(() => hit.set(n ? 0 : -1)); });
  const resultList = (): Element => h(OptionList<string>, {
    id: `${id}-results`, keysFrom: () => searchInput, active: hit, check: false, overflow: "wrap", class: "m-casc-results",
    label: () => L().search ?? t`Search`, value: () => pk(value()),
    options: () => results().map((r) => ({ value: pk(r.path), label: () => markText(r.labels.join(sep()), query().trim()), disabled: r.disabled })),
    empty: () => L().noMatch?.(query().trim()) ?? t`Nothing matches "${query().trim()}"`,
    onPick: (k: string) => commit(k.split(KEY), true),
  }) as Element;

  const panel = (): Element => h("div", { class: "m-casc-pop" },
    () => (val(props.search) === false ? null : h(SearchBox, {
      class: "m-casc-search", size: "sm", value: query, debounce: 0, controls: `${id}-results`, expanded: searching,
      placeholder: () => L().search ?? t`Search`, label: () => L().search ?? t`Search`, inputRef: (x: HTMLInputElement) => { searchInput = x; },
      onKeyDown: (e: KeyboardEvent) => { if (e.key === "ArrowDown" && !untrack(searching)) { e.preventDefault(); focusColumn(untrack(active).length ? Math.max(0, untrack(columns).length - 1) : 0); } },
    })),
    () => (searching() ? untrack(resultList) : h("div", { class: "m-casc-cols", ref: (x: HTMLElement) => { colsEl = x; } },
      h(For, { each: columns, key: "key", children: (c: () => Column) => column(c) }))));

  // ---- the field: a trigger Button with the joined labels, and a clear button
  const display = (): unknown => {
    const path = value();
    if (!path.length) return h("span", { class: "m-casc-placeholder" }, () => val(props.placeholder) ?? L().placeholder ?? t`Choose…`);
    const nodes = nodesOf(path), labels = path.map((v, i) => nodes[i]?.label ?? v);
    return props.displayRender ? props.displayRender(labels, nodes) : h("span", { class: "m-casc-text" }, labels.join(sep()));
  };
  const c = ctl(props);
  trigger = h(Button, {
    class: "m-casc-trigger", variant: "secondary", size: () => val(props.size) ?? "md", iconEnd: chevronDown, disabled: () => !!props.disabled,
    id: c.id, "aria-label": c["aria-label"], "aria-labelledby": () => props.labelledby ?? null, "aria-describedby": c["aria-describedby"], "aria-invalid": c["aria-invalid"],
    onBlur: props.onBlur, onFocus: props.onFocus,
  }, display) as HTMLElement;
  const field = h("div", {
    class: () => cx("m-casc", val(props.size) === "sm" && "m-casc-sm", locked(props) && "is-locked", props.disabled && "is-disabled", c["aria-invalid"]() && "is-invalid", open() && "is-open", val(props.class as MaybeFn<unknown>) as string),
  },
  h(Popover, {
    trigger, open: open as Signal<boolean>, placement: "bottom-start", flush: true, panelClass: "m-casc-panel", label: () => L().panel ?? t`Choose`,
    onOpenChange: (on: boolean) => {
      // closed: the columns go back to the roots, so the next opening starts from the value without movement
      if (!on) { firstPaint = true; active.set([]); }
      else {
        batch(() => { query.set(""); active.set(untrack(value)); });
        // the columns along the value are open; lazy ones on the way load now
        const path = untrack(value), nodes = nodesOf(path);
        path.forEach((_, i) => { const n = nodes[i]; if (n) fetchKids(n, path.slice(0, i + 1)); });
        // without a search the focus goes to the picked row of the deepest column (the first row when nothing is picked)
        queueMicrotask(() => { firstPaint = false; if (val(props.search) === false) focusColumn(Math.max(0, path.length - 1)); });
      }
      props.onOpenChange?.(on);
    },
  }, (_close: () => void) => panel()),
  () => (value().length && val(props.clearable) !== false && !locked(props)
    ? h(IconButton, { class: "m-casc-clear", size: "sm", variant: "ghost", label: () => L().clear ?? t`Clear`, icon: ownIcon(props.clearIcon, xIcon, "m-icon"), onClick: () => { set([]); trigger.focus(); } })
    : null),
  props.name ? h("input", { type: "hidden", name: props.name, value: () => value().join("/") }) : null) as HTMLElement;
  return field;
}
