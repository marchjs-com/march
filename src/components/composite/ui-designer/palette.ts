// DesignPalette: every component (and page section) the designer can drop, by category, with search (Turkish- and
// accent-insensitive), favorites and the sections tab. Drag a card onto the canvas (or the layers) to place it exactly;
// a click or Enter adds it next to the selection. Each card shows the Turkish name with the March name under it.
import { signal, computed, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t } from "../../../core/i18n.ts";
import { val, cx, setStyle, uid, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { isActivateKey } from "../../../ui/behave.ts";
import { pointerDrag } from "../../../behaviors/drag/index.ts";
import { dragGhost, type DragGhost } from "../../../behaviors/drag/ghost.ts";
import type { PaletteItem } from "../../../designer/props.ts";
import { SearchBox } from "../../forms/search-box/index.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { SectionLabel } from "../../typography/section-label/index.ts";
import { OverflowText } from "../../typography/overflow-text/index.ts";
import { Empty } from "../../feedback/empty/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { star } from "../../../icons/glyphs/star.ts";
import { starFilled } from "../../../icons/glyphs/starFilled.ts";
import type { Designer } from "./designer.ts";

export interface DesignPaletteProps {
  /** The designer (createDesigner). @tr Tasarımcı (createDesigner). */
  designer: Designer;
  /** The category titles in order, by id ({ actions: "Eylemler" }); unknown ids keep their id. @tr Sıralı kategori başlıkları, kimliğe göre ({ actions: "Eylemler" }); bilinmeyen kimlik kendi adıyla kalır. */
  categories?: Readonly<Record<string, string>> | undefined;
  /** The tabs: components, sections, favorites (default all three). @tr Sekmeler: bileşenler, bölümler, favoriler (varsayılan üçü de). */
  tabs?: MaybeFn<boolean | undefined>;
  /** Show the search box (default true). @tr Arama kutusunu göster (varsayılan true). */
  search?: MaybeFn<boolean | undefined>;
  /** Own card content: `(item) => node`; the card stays a draggable button. @tr Kendi kart içeriğin: `(item) => node`; kart sürüklenebilir düğme olarak kalır. */
  renderCard?: ((item: PaletteItem) => unknown) | undefined;
  /** The tilt and fly-back of a dragged card (default true). @tr Sürüklenen kartın eğilmesi ve geri uçuşu (varsayılan true). */
  motion?: boolean | undefined;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: { region?: string; search?: string; components?: string; sections?: string; favorites?: string; empty?: string; noFavorites?: string; hint?: string } | undefined;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

/** `<DesignPalette designer={d} categories={{ actions: "Eylemler", layout: "Yerleşim" }} />`. */
export function DesignPalette(props: DesignPaletteProps): Element {
  const d = props.designer;
  const q = signal("");
  const tab = signal<"components" | "sections" | "favorites">("components");
  const hint = uid("m-dzp-hint");
  const L = (k: keyof NonNullable<DesignPaletteProps["labels"]>, dflt: () => string): string => props.labels?.[k] ?? dflt();
  const order = (cat: string): number => { const keys = Object.keys(props.categories ?? {}); const i = keys.indexOf(cat); return i < 0 ? keys.length : i; };
  const shown = computed(() => {
    const query = q().trim(), tb = tab(), fav = d.favorites();
    const all = query ? d.search(query) : [...d.palette()];
    const list = all.filter((it) => (tb === "favorites" ? fav.includes(it.name) : query ? true : tb === "sections" ? !!it.section : !it.section));
    const cats = new Map<string, PaletteItem[]>();
    for (const it of list) cats.set(it.category, [...(cats.get(it.category) ?? []), it]);
    return [...cats].sort(([a], [b]) => order(a) - order(b) || a.localeCompare(b));
  });

  function drag(e: PointerEvent, it: PaletteItem, card: HTMLElement): void {
    if (e.button !== 0) return;
    const r = card.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY;
    let ghost: DragGhost | null = null;
    pointerDrag(e, {
      threshold: 5,
      onClick: () => d.add(it),
      onMove: (p) => {
        if (!ghost) {
          const copy = card.cloneNode(true) as HTMLElement;
          copy.classList.add("m-dzp-ghost");
          setStyle(copy, { width: `${r.width}px` });
          ghost = dragGhost(copy, { offset: { x: -(x0 - r.left), y: -(y0 - r.top) }, motion: () => props.motion,
            enter: [{ transform: "scale(1) rotate(0deg)" }, { transform: "scale(1.04) rotate(-2deg)" }], timing: { duration: 160, easing: "out", fill: "forwards" } });
          card.classList.add("is-dragging");
          d.drag.set({ item: it });
        }
        ghost.move(p.clientX, p.clientY);
        d.over.set({ x: p.clientX, y: p.clientY });
        ghost.el.classList.toggle("is-over", !!untrack(d.drop));
      },
      onEnd: (p, cancelled) => {
        card.classList.remove("is-dragging");
        const at = untrack(d.drop);
        d.drag.set(null); d.over.set(null); d.drop.set(null);
        if (!ghost) return;
        const ok = !cancelled && !!at;
        if (ok) d.commitDrop({ item: it }, at!);
        // dropped: melt into the canvas; missed: fly back to the palette
        void ghost.leave(ok ? [{ opacity: 1, transform: "scale(1.04)" }, { opacity: 0, transform: "scale(.9)" }] : [{ opacity: 1, translate: "0 0" }, { opacity: 0.2, translate: `${x0 - p.clientX}px ${y0 - p.clientY}px` }], { duration: ok ? 180 : 280 });
      },
    });
  }

  const card = (it: PaletteItem): Element => {
    let el!: HTMLElement;
    const fav = (): boolean => d.favorites().includes(it.name);
    return h("li", { class: "m-dzp-item" },
      h("button", {
        type: "button", class: "m-dzp-card", ref: (x: HTMLElement) => { el = x; }, title: it.summary ?? null,
        "aria-label": `${it.title ?? it.name}${it.title ? ` (${it.name})` : ""}${it.summary ? `. ${it.summary}` : ""}`, "aria-describedby": hint,
        disabled: d.readonly,
        onPointerdown: (e: PointerEvent) => { e.preventDefault(); el.focus(); drag(e, it, el); },
        onKeydown: (e: KeyboardEvent) => { if (isActivateKey(e)) { e.preventDefault(); d.add(it); } },
      }, props.renderCard ? props.renderCard(it) : [
        h("span", { class: cx("m-dzp-glyph", it.section && "is-section"), "aria-hidden": "true" }, (it.title ?? it.name).slice(0, 1)),
        h("span", { class: "m-dzp-names" },
          h(OverflowText, { class: "m-dzp-title" }, it.title ?? it.name),
          it.title ? h("code", { class: "m-dzp-name" }, it.name) : null),
      ]),
      h(IconButton, { class: () => cx("m-dzp-fav", fav() && "is-on"), size: "sm" as const, variant: "ghost", icon: () => (fav() ? starFilled : star),
        label: () => (fav() ? t`Remove from favorites` : t`Add to favorites`), "aria-pressed": () => String(fav()), onClick: () => d.toggleFavorite(it.name) }),
    );
  };

  return h("div", { class: () => cx("m-dzp", val(props.class)), role: "region", "aria-label": () => L("region", () => t`Components`) },
    () => (val(props.search) ?? true ? h(SearchBox, { value: q, debounce: 0, size: "sm" as const, placeholder: () => L("search", () => t`Search components`), label: () => L("search", () => t`Search components`) }) : null),
    () => (val(props.tabs) === false ? null : h(Segmented, { size: "sm" as const, class: "m-dzp-tabs", "aria-label": t`Palette`, value: tab, onChange: (v: unknown) => tab.set(v as "components"), options: [
      { value: "components", label: L("components", () => t`Components`) },
      { value: "sections", label: L("sections", () => t`Sections`) },
      { value: "favorites", label: L("favorites", () => t`Favorites`) },
    ] })),
    h("p", { class: "m-sr-only", id: hint }, () => L("hint", () => t`Drag onto the page, or press Enter to add it next to the selection.`)),
    h("div", { class: "m-dzp-scroll" }, () => {
      const groups = shown();
      if (!groups.length) return h(Empty, { size: "sm" as const, class: "m-dzp-empty", title: tab() === "favorites" && !q() ? L("noFavorites", () => t`Star a component to keep it here.`) : L("empty", () => t`No component matches.`) });
      return groups.map(([cat, list]) => h("section", { class: "m-dzp-cat" },
        h(SectionLabel, { as: "h3", size: "md", class: "m-dzp-cattitle" }, props.categories?.[cat] ?? list[0]?.categoryTitle ?? cat),
        h("ul", { class: "m-dzp-list" }, list.map(card))));
    }),
  );
}
