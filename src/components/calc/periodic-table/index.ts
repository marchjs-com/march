// PeriodicTable (march/calc): the 118 elements on their 18 × 7 grid with the lanthanide and actinide rows below. Each
// cell is a button (number, symbol, name, mass) coloured by category, block or state; a legend of category chips and
// a search box dim what does not match; `highlight` marks a lesson's elements. Choosing a cell opens its card (big
// symbol, name, KeyValue facts) beside the table; arrow keys move across the grid by position. The cells wave in on
// first show.
//
// READ prop selected (bind), colorBy, legend, search, highlight, compact, detail, labels, motion, onSelect
// STATE selected, query, the category in focus (legend)
// DERIVE each cell's match (search, legend, highlight)
// COMPOSE SearchBox, Chip (legend), KeyValue (facts), IconButton (close)
// ON key Arrows|Home|End (grid position), Enter|Space (the native button)
// ANIMATE cells wave in, the card pops in (play)
// FORMAT number (mass)
// TRANSLATE every text, element names
import "./periodic-table.css";
import { signal, computed, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages, locale } from "../../../core/i18n.ts";
import { val, cx, isRtl, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { model } from "../../../forms/util.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { x as xIcon } from "../../../icons/glyphs/x.ts";
import { SearchBox } from "../../forms/search-box/index.ts";
import { Chip } from "../../actions/chip/index.ts";
import { KeyValue } from "../../data/key-value/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { elements, categoryName, stateName, ELEMENT_CATEGORIES, type ChemicalElement, type ElementCategory } from "./elements.ts";
import tr from "./tr.ts";

messages("tr", tr);

export { elements, placeOf, categoryName, stateName, ELEMENT_CATEGORIES, type ChemicalElement, type ElementCategory, type ElementBlock, type ElementState } from "./elements.ts";

/** Own texts. @tr Kendi metinler. */
export interface PeriodicTableLabels {
  label?: string | undefined;
  search?: string | undefined;
  legend?: string | undefined;
  close?: string | undefined;
  number?: string | undefined;
  mass?: string | undefined;
  category?: string | undefined;
  group?: string | undefined;
  period?: string | undefined;
  block?: string | undefined;
  state?: string | undefined;
  /** The placeholder cells in groups 3 of periods 6 and 7 ("57–71"). */
  series?: ((range: string) => string) | undefined;
}

export interface PeriodicTableProps {
  /** The chosen element's atomic number; `bind:selected`. @tr Seçilen elementin atom numarası; `bind:selected`. */
  selected?: MaybeFn<number | null | undefined>;
  /** Writes the chosen element back (`bind:selected`). @tr Seçilen elementi geri yazar (`bind:selected`). */
  setSelected?: ((v: number | null) => void) | undefined;
  /** Called with the chosen element. @tr Seçilen elementle çağrılır. */
  onSelect?: Handler<[el: ChemicalElement]> | undefined;
  /** "category" (default), "block" (s p d f) or "state" (solid, liquid, gas at room temperature). @tr "category" (varsayılan), "block" (s p d f) ya da "state" (oda sıcaklığında katı, sıvı, gaz). */
  colorBy?: MaybeFn<"category" | "block" | "state" | undefined>;
  /** The category chips; pressing one dims the others (default true). @tr Kategori çipleri; birine basmak diğerlerini soldurur (varsayılan true). */
  legend?: MaybeFn<boolean | undefined>;
  /** The search box (name, symbol or number; default true). @tr Arama kutusu (ad, simge ya da numara; varsayılan true). */
  search?: MaybeFn<boolean | undefined>;
  /** Elements to mark (atomic numbers or a test); the rest dims. @tr İşaretlenecek elementler (atom numaraları ya da bir sınama); diğerleri solar. */
  highlight?: MaybeFn<readonly number[] | ((el: ChemicalElement) => boolean) | null | undefined>;
  /** Symbols only, smaller cells. @tr Yalnız simgeler, daha küçük hücreler. */
  compact?: MaybeFn<boolean | undefined>;
  /** The card of the chosen element (default true). @tr Seçilen elementin kartı (varsayılan true). */
  detail?: MaybeFn<boolean | undefined>;
  /** Own texts. @tr Kendi metinler. */
  labels?: PeriodicTableLabels | undefined;
  /** false / "none": no wave, no pop (reduced motion does the same). @tr false / "none": dalga yok, açılma yok (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

const fold = (s: string): string => s.toLocaleLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ı/g, "i");

/** `<PeriodicTable bind:selected={$z} />`, `<PeriodicTable colorBy="block" highlight={[1, 6, 7, 8]} compact />` */
export function PeriodicTable(props: PeriodicTableProps): Element {
  const L = (): PeriodicTableLabels => props.labels ?? {};
  const [selected, setSelected] = model<number | null>(props, null, "selected");
  const query = signal(""), focusCat = signal<ElementCategory | null>(null);
  const all = elements();
  const fmtMass = computed(() => new Intl.NumberFormat(locale(), { maximumFractionDigits: 3 }));
  const highlighted = (el: ChemicalElement): boolean => {
    const hl = val(props.highlight);
    return !hl ? true : typeof hl === "function" ? hl(el) : hl.includes(el.number);
  };
  const matches = (el: ChemicalElement): boolean => {
    const q = fold(query().trim());
    if (q && !(String(el.number) === q || fold(el.symbol) === q || fold(t(el.name)).includes(q) || fold(el.name).includes(q))) return false;
    const c = focusCat();
    if (c && el.category !== c) return false;
    return highlighted(el);
  };
  const choose = (el: ChemicalElement): void => { setSelected(untrack(selected) === el.number ? null : el.number); if (untrack(selected) != null) props.onSelect?.(el); };
  const tone = (el: ChemicalElement): string => { const by = val(props.colorBy) ?? "category"; return by === "block" ? `is-block-${el.block}` : by === "state" ? `is-state-${el.state}` : `is-${el.category}`; };

  const cells = new Map<number, HTMLElement>();
  const move = (e: KeyboardEvent, el: ChemicalElement): void => {
    let dr = 0, dc = 0;
    const rtl = isRtl(e.currentTarget as Element);
    if (e.key === "ArrowUp") dr = -1; else if (e.key === "ArrowDown") dr = 1;
    else if (e.key === "ArrowLeft") dc = rtl ? 1 : -1; else if (e.key === "ArrowRight") dc = rtl ? -1 : 1;
    else if (e.key === "Home" || e.key === "End") {
      const row = all.filter((x) => x.row === el.row);
      const to = e.key === "Home" ? row[0] : row[row.length - 1];
      if (to) { e.preventDefault(); cells.get(to.number)?.focus(); }
      return;
    } else return;
    e.preventDefault();
    // the nearest cell in that direction (rows 8 is the gap before the f-block)
    let best: ChemicalElement | null = null, score = Infinity;
    for (const x of all) {
      const r = x.row - el.row, c = x.col - el.col;
      if ((dr && Math.sign(r) !== dr) || (dc && Math.sign(c) !== dc) || (dr && !r) || (dc && !c)) continue;
      const s = dr ? Math.abs(r) * 100 + Math.abs(c) : Math.abs(c) * 100 + Math.abs(r);
      if (s < score) { score = s; best = x; }
    }
    if (best) cells.get(best.number)?.focus();
  };
  const cell = (el: ChemicalElement): HTMLElement => {
    const b = h("button", {
      type: "button", class: () => cx("m-ptable-cell", tone(el), !matches(el) && "is-dim", selected() === el.number && "is-selected"),
      style: { gridRow: String(el.row), gridColumn: String(el.col) }, tabindex: el.number === (untrack(selected) ?? 1) ? 0 : -1,
      "aria-pressed": () => String(selected() === el.number), "aria-label": () => `${el.number} ${t(el.name)} (${el.symbol})`,
      onClick: () => choose(el), onKeyDown: (e: KeyboardEvent) => move(e, el), onFocus: () => { for (const [, c] of cells) c.tabIndex = -1; b.tabIndex = 0; },
    },
      h("span", { class: "m-ptable-num", "aria-hidden": "true" }, String(el.number)),
      h("span", { class: "m-ptable-sym", "aria-hidden": "true" }, el.symbol),
      h("span", { class: "m-ptable-name", "aria-hidden": "true", hidden: () => !!val(props.compact) }, () => t(el.name)),
      h("span", { class: "m-ptable-mass", "aria-hidden": "true", hidden: () => !!val(props.compact) }, () => fmtMass().format(el.mass))) as HTMLElement;
    cells.set(el.number, b);
    return b;
  };
  const placeholder = (row: number, range: string): Element => h("span", { class: "m-ptable-gap", style: { gridRow: String(row), gridColumn: "3" }, "aria-hidden": "true" }, () => L().series?.(range) ?? range);
  const grid = h("div", { class: "m-ptable-grid", role: "group", "aria-label": () => L().label ?? t`Periodic table` },
    ...all.map(cell), placeholder(6, "57–71"), placeholder(7, "89–103")) as HTMLElement;
  if (!still(props.motion)) queueMicrotask(() => { for (const [z, c] of cells) { const e = all[z - 1]!; play(c, { opacity: [0, 1], transform: ["translateY(8px) scale(.9)", "none"] }, { duration: 320, delay: (e.col + e.row * 1.5) * 18, easing: "out" }); } });

  const card = (): unknown => {
    const z = selected();
    if (z == null || val(props.detail) === false) return null;
    const el = all[z - 1];
    if (!el) return null;
    const node = h("aside", { class: cx("m-ptable-card", `is-${el.category}`), "aria-label": t(el.name) },
      h(IconButton, { class: "m-ptable-close", size: "sm", icon: xIcon, label: () => L().close ?? t`Close`, onClick: () => setSelected(null) }),
      h("div", { class: "m-ptable-big" }, h("span", { class: "m-ptable-big-num" }, String(el.number)), h("span", { class: "m-ptable-big-sym" }, el.symbol)),
      h("h3", { class: "m-ptable-title" }, () => t(el.name)),
      h(KeyValue, { class: "m-ptable-facts", columns: 2, get items() { return [
        { label: L().number ?? t`Atomic number`, value: String(el.number) },
        { label: L().mass ?? t`Atomic mass`, value: fmtMass().format(el.mass) },
        { label: L().category ?? t`Category`, value: categoryName(el.category) },
        { label: L().state ?? t`State at 20 °C`, value: stateName(el.state) },
        { label: L().group ?? t`Group`, value: el.group == null ? "—" : String(el.group) },
        { label: L().period ?? t`Period`, value: String(el.period) },
        { label: L().block ?? t`Block`, value: el.block },
      ]; } })) as HTMLElement;
    if (!still(props.motion)) queueMicrotask(() => play(node, { opacity: [0, 1], transform: ["scale(.94)", "none"] }, { duration: 240, easing: "out" }));
    return node;
  };

  return h("div", { class: () => cx("m-ptable", val(props.compact) && "is-compact", val(props.class)) },
    h("div", { class: "m-ptable-tools" },
      () => (val(props.search) === false ? null : h(SearchBox, { class: "m-ptable-search", size: "sm", value: query, setValue: (v: string) => query.set(v), placeholder: () => L().search ?? t`Search elements`, label: () => L().search ?? t`Search elements` })),
      () => (val(props.legend) === false || (val(props.colorBy) ?? "category") !== "category" ? null : h("div", { class: "m-ptable-legend", role: "group", "aria-label": () => L().legend ?? t`Categories` },
        ...ELEMENT_CATEGORIES.map((c) => h(Chip, { class: `m-ptable-chip is-${c}`, size: "sm", selected: () => focusCat() === c, onClick: () => focusCat.set(untrack(focusCat) === c ? null : c) }, () => categoryName(c)))))),
    h("div", { class: "m-ptable-body" }, h("div", { class: "m-ptable-scroll" }, grid), card)) as Element;
}
