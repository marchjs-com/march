// SeatPicker (march/location): seats and tables of a hall, a concert, a theatre or a restaurant on one SVG. Price
// zones, availability that changes live, max / together / no-single-gap rules, zoom and pan (wheel, pinch, drag,
// buttons), a minimap, fit-to-section, a tooltip with price, a legend and a summary with the total. Thousands of seats
// stay fast: the seats are drawn once, one listener per event on the SVG (delegation), changes touch only the seats
// that changed. The plan model and the row / arc / table helpers are in ./plan.ts.
import "./seat-picker.css";
import "../../actions/menu/menu.css";
import "../../overlays/tooltip/tooltip.css";
import { signal, computed, effect, untrack, onCleanup, type Signal } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, locale, messages } from "../../../core/i18n.ts";
import tr from "./tr.ts";

messages("tr", tr);
import { model } from "../../../forms/util.ts";
import { val, cx, uid, clamp, later, debounce, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { glyph } from "../../../ui/util.ts";
import { hasPart } from "../../../ui/parts.ts";
import { isActivateKey, locked } from "../../../ui/behave.ts";
import { floating } from "../../../ui/popover.ts";
import { colorAttr, tokenColor, type ColorToken } from "../../../theme/colors.ts";
import { pointerDrag } from "../../../behaviors/drag/index.ts";
import { play, type PlayFrames } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Chip } from "../../actions/chip/index.ts";
import { Toolbar } from "../../layout/stack/index.ts";
import { plus } from "../../../icons/glyphs/plus.ts";
import { minus } from "../../../icons/glyphs/minus.ts";
import { maximize } from "../../../icons/glyphs/maximize.ts";
import { planBounds, boxOf, type SeatPlan, type Seat, type SeatSection, type SeatCategory, type SeatStatus, type SeatKind, type SeatTable, type Box } from "./plan.ts";
export * from "./plan.ts";

// the announcer loads when first used (the component barrel stays free of side effects)
const announcer = () => import("../../../managers/announcer/index.ts");

/** What a callback gets about one seat. */
export interface SeatInfo {
  seat: Seat;
  section: SeatSection;
  /** Row name, for a seat in a row. */
  row?: string | undefined;
  /** Table name, for a chair at a table. */
  table?: string | undefined;
  category?: SeatCategory | undefined;
  price: number;
  status: SeatStatus;
  kind: SeatKind;
  selected: boolean;
}

/** What the summary gets. */
export interface SeatSummary { seats: SeatInfo[]; count: number; total: number }

/** The component's motion, each part replaceable (keyframes for play()) or `false`. */
export interface SeatPickerMotion {
  /** A picked seat pops (default: scale 1 → 1.4 → 1). */
  select?: false | PlayFrames | undefined;
  /** Rows and tables fade in one after another when the plan appears. */
  enter?: false | PlayFrames | undefined;
  /** ms between two rows of the entrance (default: up to 40, the whole entrance under a second). */
  stagger?: number | undefined;
  /** A seat taken live by someone else flashes (a ring that grows and fades) and fades to taken. */
  taken?: false | PlayFrames | undefined;
  /** A refused press shakes the seat. */
  reject?: false | PlayFrames | undefined;
  /** Zoom / fit glide in ms (default 480), `false` jumps. */
  glide?: false | number | undefined;
}

/** Every text the picker shows or speaks. */
export interface SeatPickerLabels {
  plan?: string | undefined;
  row?: ((label: string) => string) | undefined;
  table?: ((label: string) => string) | undefined;
  /** Name of a seat (default "Row C, seat 12" / "Table 4, chair 2"). */
  seat?: ((info: SeatInfo) => string) | undefined;
  /** Names of the states and kinds (legend, tooltip, screen readers). */
  states?: Partial<Record<SeatStatus | Exclude<SeatKind, "standard"> | "selected", string>> | undefined;
  selected?: string | undefined;
  deselected?: string | undefined;
  max?: ((n: number) => string) | undefined;
  gap?: string | undefined;
  together?: ((n: number) => string) | undefined;
  justTaken?: ((seat: string) => string) | undefined;
  count?: ((n: number) => string) | undefined;
  total?: string | undefined;
  empty?: string | undefined;
  remove?: ((seat: string) => string) | undefined;
  zoomIn?: string | undefined;
  zoomOut?: string | undefined;
  fit?: string | undefined;
  controls?: string | undefined;
  legend?: string | undefined;
  summary?: string | undefined;
}

export interface SeatPickerProps {
  /** The plan: categories, sections with rows and tables, shapes (see plan.ts; build rows with seatRows / seatTable). @tr Plan: kategoriler, sıralı ve masalı bölümler, şekiller (bkz. plan.ts; sıraları seatRows / seatTable ile kurun). */
  plan: MaybeFn<SeatPlan>;
  /** Picked seat ids: a list, a signal, or `bind:value`. @tr Seçili koltuk kimlikleri: bir liste, bir sinyal ya da `bind:value`. */
  value?: string[] | Signal<string[]> | null | undefined;
  /** Writes the value back (set by `bind:value`). @tr Değeri geri yazar (`bind:value` bunu verir). */
  setValue?: ((v: string[]) => void) | undefined;
  /** Called with the new list of seat ids. @tr Yeni koltuk kimliği listesiyle çağrılır. */
  onChange?: Handler<[ids: string[]]> | undefined;
  /** Live availability by seat id; overrides the plan's. A seat that turns taken flashes. @tr Koltuk kimliğine göre canlı durum; planınkini ezer. Dolan koltuk parlar. */
  status?: MaybeFn<Readonly<Record<string, SeatStatus>> | null | undefined>;
  /** Most seats one can pick (1: a new pick replaces the old one). @tr Seçilebilecek en çok koltuk (1: yeni seçim eskisinin yerini alır). */
  max?: MaybeFn<number | null | undefined>;
  /** Hint when picked seats are not side by side in groups of this size. @tr Seçili koltuklar bu sayıda yan yana değilse ipucu gösterir. */
  minTogether?: MaybeFn<number | null | undefined>;
  /** No single empty seat between two taken ones: "warn" tells, "block" refuses; default off. @tr İki dolu koltuk arasında tek boş koltuk kalmasın: "warn" uyarır, "block" izin vermez; varsayılan kapalı. */
  gapRule?: MaybeFn<false | "warn" | "block" | null | undefined>;
  /** Returns true for a seat that cannot be picked (shown as blocked). @tr Seçilemeyecek koltuk için true döndürür (kapalı görünür). */
  isDisabled?: ((seat: Seat) => boolean) | undefined;
  /** Currency of the prices (ISO code, default "TRY"). @tr Fiyatların para birimi (ISO kodu, varsayılan "TRY"). */
  currency?: MaybeFn<string | undefined>;
  /** Locale of numbers and prices (default the app's). @tr Sayıların ve fiyatların dili (varsayılan: uygulamanınki). */
  locale?: MaybeFn<string | undefined>;
  /** Own price text instead of Intl currency. @tr Intl para biçimi yerine kendi fiyat metniniz. */
  formatPrice?: ((n: number) => string) | undefined;
  /** The legend: `false` hides it, or the parts to show ("categories", "states"). @tr Açıklama: `false` gizler ya da gösterilecek parçalar ("categories", "states"). */
  legend?: MaybeFn<boolean | readonly ("categories" | "states")[] | undefined>;
  /** The summary under the plan (count, chips, total): `false` hides it, a function draws your own. @tr Planın altındaki özet (sayı, çipler, toplam): `false` gizler, bir işlev kendi özetinizi çizer. */
  summary?: boolean | ((s: SeatSummary) => unknown) | undefined;
  /** Zoom buttons: `false` hides them, or the parts ("zoom", "fit"). @tr Yakınlaştırma düğmeleri: `false` gizler ya da parçalar ("zoom", "fit"). */
  controls?: MaybeFn<boolean | readonly ("zoom" | "fit")[] | undefined>;
  /** A small overview of the whole plan while zoomed in (default true). @tr Yakınlaşınca planın küçük genel görünümü (varsayılan true). */
  minimap?: MaybeFn<boolean | undefined>;
  /** A press on a section's area zooms to it (default true). @tr Bölümün alanına basınca o bölüme yakınlaşır (varsayılan true). */
  zoomOnSection?: MaybeFn<boolean | undefined>;
  /** Largest zoom (default 6). @tr En büyük yakınlaştırma (varsayılan 6). */
  maxZoom?: number | undefined;
  /** The seat tooltip: `false` hides it, a function draws its content. @tr Koltuk ipucu: `false` gizler, bir işlev içeriğini çizer. */
  tooltip?: boolean | ((info: SeatInfo) => unknown) | undefined;
  /** Row names at both ends of each row (default true). @tr Her sıranın iki ucunda sıra adı (varsayılan true). */
  rowLabels?: MaybeFn<boolean | undefined>;
  /** Seat look: "circle" (default) or "square". @tr Koltuk görünümü: "circle" (varsayılan) ya da "square". */
  seatShape?: "circle" | "square" | undefined;
  /** Height of the plan area (px or CSS length); default from the plan's proportions. @tr Plan alanının yüksekliği (px ya da CSS uzunluğu); varsayılan planın oranından. */
  height?: MaybeFn<number | string | undefined>;
  /** Accessible name of the plan. @tr Planın erişilebilir adı. */
  label?: MaybeFn<string | undefined>;
  /** Every text (see SeatPickerLabels). @tr Bütün metinler (bkz. SeatPickerLabels). */
  labels?: SeatPickerLabels | undefined;
  /** Motion: `false` / "none" turns it off, or replace parts (see SeatPickerMotion). @tr Hareket: `false` / "none" kapatır ya da parçaları değiştirin (bkz. SeatPickerMotion). */
  motion?: boolean | "none" | SeatPickerMotion | undefined;
  /** Spoken messages: `false` silences them, a function receives them instead of the announcer. @tr Sesli iletiler: `false` susturur, bir işlev duyurucunun yerine alır. */
  announce?: boolean | ((text: string) => void) | undefined;
  /** Called when a press is refused ("unavailable", "max", "gap"). @tr Bir basış reddedilince çağrılır ("unavailable", "max", "gap"). */
  onReject?: Handler<[info: SeatInfo, reason: "unavailable" | "max" | "gap"]> | undefined;
  /** No picking; the plan can still be explored. @tr Seçim yok; plan yine gezilebilir. */
  disabled?: boolean | null | undefined;
  /** Same as disabled for picking. @tr Seçim için disabled ile aynı. */
  readonly?: boolean | null | undefined;
  /** Theme color token of picked seats (default the accent). @tr Seçili koltukların tema renk belirteci (varsayılan vurgu rengi). */
  color?: ColorToken | undefined;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

interface Group { kind: "row" | "table"; label: string; sec: number; recs: Rec[]; el: Element; table?: SeatTable | undefined }
interface Rec {
  id: string; seat: Seat; sec: number; g: Group; cat: SeatCategory | undefined; price: number; kind: SeatKind;
  status: SeatStatus; el: SVGGElement; body: SVGGElement; on: boolean;
}
interface Built { recs: Rec[]; byId: Map<string, Rec>; groups: Group[]; secs: SeatSection[]; secBoxes: Box[]; base: Box; sel: Set<string>; ready: boolean; live: boolean; states: Set<string> }

const CHECK = "M-5 .5l3.2 3.2L5.5-4";
const WHEEL = "M-1.2-7.4a1.5 1.5 0 1 0 .01 0M-1.2-4.2v4.6h4.2l1.9 4.2M-1.6-1.6a4.1 4.1 0 1 0 4.9 5.2";
const POP: PlayFrames = [{ transform: "scale(1)" }, { transform: "scale(1.45)" }, { transform: "scale(1)" }];
const ENTER: PlayFrames = [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }];
const FLASH: PlayFrames = [{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(2.8)" }];
const SHAKE: PlayFrames = [{ transform: "translateX(0)" }, { transform: "translateX(-3px)" }, { transform: "translateX(3px)" }, { transform: "translateX(-2px)" }, { transform: "translateX(0)" }];

/**
 * `<SeatPicker plan={hall} bind:value={$seats} max={6} status={$live} />`. Keyboard: arrows move to the nearest seat
 * in that direction, Home / End the row's ends, Page Up / Down the sections, Enter / Space pick, + / − / 0 zoom.
 */
export function SeatPicker(props: SeatPickerProps): Element {
  const [read, set] = model<string[]>(props, []);
  // a getter that hands over a signal or an accessor (value={seats}) reads through it
  const get = (): string[] => { const v = read() as unknown; return (typeof v === "function" ? (v as () => string[])() : (v as string[])) ?? []; };
  const L = (): SeatPickerLabels => props.labels ?? {};
  const loc = (): string => val(props.locale) ?? locale();
  const tipId = uid("m-seat-tip");
  const mo = <K extends keyof SeatPickerMotion>(k: K): SeatPickerMotion[K] | false => {
    const m = props.motion;
    if (still(m)) return false;
    return typeof m === "object" && m ? m[k] : undefined;
  };
  const frames = (k: "select" | "enter" | "taken" | "reject", def: PlayFrames): PlayFrames | null => { const f = mo(k); return f === false ? null : (f as PlayFrames | undefined) ?? def; };

  // ------------------------------------------------------------------ words
  const money = computed(() => {
    const own = props.formatPrice;
    if (own) return own;
    const o = { style: "currency", currency: val(props.currency) ?? "TRY", currencyDisplay: "narrowSymbol" } as const;
    const nf = new Intl.NumberFormat(loc(), { ...o, minimumFractionDigits: 0, maximumFractionDigits: 0 }), nf2 = new Intl.NumberFormat(loc(), o);
    return (n: number): string => (n % 1 ? nf2 : nf).format(n);
  });
  const stateName = (s: SeatStatus | SeatKind | "selected"): string => (L().states as Record<string, string> | undefined)?.[s] ?? ({
    available: t`available`, taken: t`taken`, held: t`on hold`, blocked: t`not for sale`, selected: t`selected`,
    accessible: t`wheelchair place`, companion: t`companion seat`, standard: "",
  } as Record<string, string>)[s] ?? s;
  const groupName = (g: Group): string => (g.kind === "row" ? L().row?.(g.label) ?? t`Row ${g.label}` : L().table?.(g.label) ?? t`Table ${g.label}`);
  const info = (r: Rec): SeatInfo => ({
    seat: r.seat, section: built.peek()!.secs[r.sec]!, row: r.g.kind === "row" ? r.g.label : undefined, table: r.g.kind === "table" ? r.g.label : undefined,
    category: r.cat, price: r.price, status: r.status, kind: r.kind, selected: r.on,
  });
  const seatName = (r: Rec): string => L().seat?.(info(r)) ?? `${groupName(r.g)}, ${r.g.kind === "row" ? t`seat ${r.seat.label}` : t`chair ${r.seat.label}`}`;
  const ariaOf = (r: Rec): string => [seatName(r), r.cat?.name, money()(r.price), r.kind !== "standard" ? stateName(r.kind) : "", r.status !== "available" ? stateName(r.status) : ""].filter(Boolean).join(", ");
  const say = (text: string): void => {
    const a = props.announce;
    if (a === false) return;
    if (typeof a === "function") { a(text); return; }
    void announcer().then((m) => m.announce(text));
  };

  // ------------------------------------------------------------------ building the plan (once per plan)
  const shapesLayer = h("g", { class: "m-seat-shapes", "aria-hidden": "true" }) as SVGGElement;
  const zonesLayer = h("g", { class: "m-seat-zones" }) as SVGGElement;
  const seatsLayer = h("g", { class: "m-seat-sections" }) as SVGGElement;
  const miniLayer = h("g", { class: "m-seat-minizones" }) as SVGGElement;
  const built = signal<Built | null>(null);
  // a new state (held, blocked…) appearing live adds it to the legend
  const statesSeen = signal(0);
  let active: Rec | null = null;

  function build(plan: SeatPlan): Built {
    const cats = new Map<string, { c: SeatCategory; color: string }>();
    plan.categories.forEach((c, i) => cats.set(c.id, { c, color: tokenColor(c.color ?? `cat-${(i % 8) + 1}`) }));
    const R = 11, square = props.seatShape === "square";
    const recs: Rec[] = [], groups: Group[] = [], byId = new Map<string, Rec>(), secBoxes: Box[] = [], states = new Set<string>();
    const zones: Element[] = [], minis: Element[] = [], secEls: Element[] = [];
    const seatEl = (s: Seat, sec: number, g: Group, catId: string | undefined): Rec => {
      const cat = cats.get(s.category ?? catId ?? "");
      const kind = s.kind ?? "standard";
      if (kind !== "standard") states.add(kind);
      const body = h("g", { class: "m-seat-body" },
        square ? h("rect", { class: "m-seat-bg", x: -R, y: -R, width: R * 2, height: R * 2, rx: 4 }) : h("circle", { class: "m-seat-bg", r: R }),
        kind === "accessible" ? h("path", { class: "m-seat-glyph", d: WHEEL }) : kind === "companion" ? h("circle", { class: "m-seat-glyph", r: 4.5 }) : null,
        kind === "standard" ? h("text", { class: "m-seat-num", "text-anchor": "middle", "dominant-baseline": "central" }, s.label) : null,
        h("path", { class: "m-seat-mark", d: CHECK })) as SVGGElement;
      const el = h("g", { class: "m-seat", "data-id": s.id, role: "option", "aria-selected": "false", transform: `translate(${s.x} ${s.y})`, style: { "--m-seat-c": cat?.color ?? "var(--m-cat-1)" } }, body) as SVGGElement;
      const r: Rec = { id: s.id, seat: s, sec, g, cat: cat?.c, price: s.price ?? cat?.c.price ?? 0, kind, status: "available", el, body, on: false };
      recs.push(r); byId.set(s.id, r); g.recs.push(r);
      return r;
    };
    plan.sections.forEach((section, si) => {
      const kids: Element[] = [];
      for (const row of section.rows ?? []) {
        const gEl = h("g", { class: "m-seat-row", role: "group" }) as SVGGElement;
        const g: Group = { kind: "row", label: row.label, sec: si, recs: [], el: gEl };
        groups.push(g);
        for (const s of row.seats) gEl.appendChild(seatEl(s, si, g, row.category ?? section.category).el);
        g.recs.sort((a, b) => (a.seat.slot ?? a.seat.x) - (b.seat.slot ?? b.seat.x));
        gEl.setAttribute("aria-label", `${section.name}, ${groupName(g)}`);
        if (g.recs.length && val(props.rowLabels) !== false) {
          // the row's name beyond both ends (aria-hidden: each seat already says its row)
          const byX = [...g.recs].sort((a, b) => a.seat.x - b.seat.x), a = byX[0]!.seat, z = byX[byX.length - 1]!.seat;
          gEl.prepend(h("text", { class: "m-seat-rowname", x: a.x - 24, y: a.y, "text-anchor": "middle", "dominant-baseline": "central", "aria-hidden": "true" }, row.label),
            h("text", { class: "m-seat-rowname", x: z.x + 24, y: z.y, "text-anchor": "middle", "dominant-baseline": "central", "aria-hidden": "true" }, row.label));
        }
        kids.push(gEl);
      }
      for (const tb of section.tables ?? []) {
        const top = tb.shape === "rect"
          ? h("rect", { class: "m-seat-tabletop", x: tb.x - (tb.w ?? 30), y: tb.y - (tb.h ?? 18), width: (tb.w ?? 30) * 2, height: (tb.h ?? 18) * 2, rx: 6 })
          : h("circle", { class: "m-seat-tabletop", cx: tb.x, cy: tb.y, r: tb.r ?? 24 });
        const gEl = h("g", { class: cx("m-seat-table", tb.whole && "is-whole"), role: "group", "data-table": tb.id },
          top, h("text", { class: "m-seat-tablename", x: tb.x, y: tb.y, "text-anchor": "middle", "dominant-baseline": "central", "aria-hidden": "true" }, tb.label)) as SVGGElement;
        const g: Group = { kind: "table", label: tb.label, sec: si, recs: [], el: gEl, table: tb };
        groups.push(g);
        for (const s of tb.seats) gEl.appendChild(seatEl(s, si, g, tb.category ?? section.category).el);
        gEl.setAttribute("aria-label", `${section.name}, ${groupName(g)}`);
        kids.push(gEl);
      }
      const secRecs = recs.filter((r) => r.sec === si);
      const pts: { x: number; y: number; r?: number; w?: number; h?: number }[] = secRecs.map((r) => ({ x: r.seat.x, y: r.seat.y, r: R + 4 }));
      for (const tb of section.tables ?? []) pts.push(tb.shape === "rect" ? { x: tb.x, y: tb.y, w: (tb.w ?? 30) * 2, h: (tb.h ?? 18) * 2 } : { x: tb.x, y: tb.y, r: tb.r ?? 24 });
      const box = boxOf(pts, 14);
      secBoxes.push(box);
      const color = cats.get(section.category ?? secRecs[0]?.cat?.id ?? "")?.color ?? "var(--m-border)";
      zones.push(h("g", { class: "m-seat-zone", "data-section": String(si), style: { "--m-seat-c": color } },
        h("rect", { class: "m-seat-zonebg", x: box.x, y: box.y, width: box.w, height: box.h, rx: 16 }),
        h("text", { class: "m-seat-zonename", x: box.x + 8, y: box.y - 8, "aria-hidden": "true" }, section.name)));
      minis.push(h("rect", { class: "m-seat-minizone", x: box.x, y: box.y, width: box.w, height: box.h, rx: 10, style: { "--m-seat-c": color } }));
      secEls.push(h("g", { class: "m-seat-section", role: "presentation", "data-section": String(si) }, kids));
    });
    // stage, screen, exits, bar, areas, texts
    const shapes = (plan.shapes ?? []).map((s) => {
      const w = s.w ?? 120, hh = s.h ?? 40, x0 = s.x - w / 2, y0 = s.y - hh / 2;
      const kind = `m-seat-shape m-seat-shape-${s.kind}`;
      const text = s.label ? h("text", { class: "m-seat-shapename", x: s.x, y: s.kind === "screen" ? s.y + hh / 2 + 14 : s.y, "text-anchor": "middle", "dominant-baseline": "central" }, s.label) : null;
      if (s.kind === "label") return h("g", { class: kind }, text);
      if (s.kind === "screen") return h("g", { class: kind }, h("path", { class: "m-seat-shapebg", d: `M${x0} ${s.y + hh / 2}Q${s.x} ${s.y - hh / 2} ${x0 + w} ${s.y + hh / 2}` }), text);
      const bg = s.shape === "round" ? h("ellipse", { class: "m-seat-shapebg", cx: s.x, cy: s.y, rx: w / 2, ry: hh / 2 })
        : s.shape === "arc" ? h("path", { class: "m-seat-shapebg", d: `M${x0} ${y0}H${x0 + w}V${y0 + hh * 0.6}Q${s.x} ${y0 + hh * 1.4} ${x0} ${y0 + hh * 0.6}Z` })
        : h("rect", { class: "m-seat-shapebg", x: x0, y: y0, width: w, height: hh, rx: s.kind === "exit" ? 4 : 10 });
      return h("g", { class: kind }, bg, text);
    });
    shapesLayer.replaceChildren(...shapes);
    zonesLayer.replaceChildren(...zones);
    miniLayer.replaceChildren(...minis);
    seatsLayer.replaceChildren(...secEls);
    return { recs, byId, groups, secs: plan.sections, secBoxes, base: planBounds(plan), sel: new Set(), ready: false, live: false, states };
  }

  // ------------------------------------------------------------------ view box: zoom and pan
  const vb = signal<Box>({ x: 0, y: 0, w: 100, h: 100 });
  const base = (): Box => built()?.base ?? { x: 0, y: 0, w: 100, h: 100 };
  const kMax = (): number => props.maxZoom ?? 6;
  const zoom = computed(() => base().w / vb().w);
  let svg!: SVGSVGElement;
  const clampBox = (b: Box): Box => {
    const o = base();
    const w = clamp(b.w, o.w / kMax(), o.w), hh = (w * o.h) / o.w;
    const cx0 = b.x + b.w / 2, cy0 = b.y + b.h / 2;
    return { x: clamp(cx0 - w / 2, o.x, o.x + o.w - w), y: clamp(cy0 - hh / 2, o.y, o.y + o.h - hh), w, h: hh };
  };
  // a box with the plan's proportions around a region (fit-to-section)
  const around = (b: Box): Box => {
    const o = base(), ar = o.w / o.h;
    let w = b.w, hh = b.h;
    if (w / hh > ar) hh = w / ar; else w = hh * ar;
    return clampBox({ x: b.x + b.w / 2 - w / 2, y: b.y + b.h / 2 - hh / 2, w, h: hh });
  };
  let glideToken = 0, glide: { cancel(): void } | null = null;
  const stopGlide = (): void => { glideToken++; glide?.cancel(); glide = null; };
  const goTo = (b: Box, animated = true): void => {
    const to = clampBox(b);
    stopGlide();
    const ms = mo("glide");
    if (!animated || ms === false || !svg?.isConnected) { vb.set(to); return; }
    const from = vb.peek(), me = glideToken;
    // the engine loads with the first glide (a plan that is never zoomed does not download it)
    void import("../../../motion/engine/value.ts").then(({ animateValue }) => {
      if (me !== glideToken) return;
      glide = animateValue([from.x, from.y, from.w, from.h], [to.x, to.y, to.w, to.h], {
        duration: typeof ms === "number" ? ms : 480, easing: "expo",
        onUpdate: ((v: number[]) => vb.set({ x: v[0]!, y: v[1]!, w: v[2]!, h: v[3]! })) as never,
      });
    });
  };
  /** px per plan unit and the drawing's offset inside the SVG box (preserveAspectRatio meet). */
  const screen = (): { s: number; ox: number; oy: number; r: DOMRect } => {
    const r = svg.getBoundingClientRect(), v = vb.peek();
    const s = Math.min(r.width / v.w, r.height / v.h) || 1;
    return { s, ox: (r.width - v.w * s) / 2, oy: (r.height - v.h * s) / 2, r };
  };
  const toPlan = (x: number, y: number): { x: number; y: number } => {
    const { s, ox, oy, r } = screen(), v = vb.peek();
    return { x: v.x + (x - r.left - ox) / s, y: v.y + (y - r.top - oy) / s };
  };
  const zoomBy = (f: number, at?: { x: number; y: number }, animated = true): void => {
    const v = vb.peek(), o = base();
    const p = at ?? { x: v.x + v.w / 2, y: v.y + v.h / 2 };
    const w = clamp(v.w / f, o.w / kMax(), o.w), k = w / v.w;
    goTo({ x: p.x - (p.x - v.x) * k, y: p.y - (p.y - v.y) * k, w, h: (w * o.h) / o.w }, animated);
  };
  const fitAll = (): void => goTo(base());
  let fitted = -1;
  const fitSection = (i: number): void => { const b = built.peek()?.secBoxes[i]; if (!b) return; fitted = i; goTo(around(b)); };
  const ensureVisible = (r: Rec): void => {
    const v = vb.peek(), m = Math.min(v.w, v.h) * 0.08, { x, y } = r.seat;
    if (x > v.x + m && x < v.x + v.w - m && y > v.y + m && y < v.y + v.h - m) return;
    goTo({ ...v, x: x - v.w / 2, y: y - v.h / 2 });
  };

  // ------------------------------------------------------------------ state of the seats
  const note = signal<string | null>(null);
  const paint = (r: Rec): void => {
    const c = r.el.classList;
    for (const s of ["available", "taken", "held", "blocked"]) c.toggle(`is-${s}`, r.status === s);
    c.toggle("is-accessible", r.kind === "accessible");
    c.toggle("is-companion", r.kind === "companion");
    c.toggle("is-selected", r.on);
    r.el.setAttribute("aria-selected", String(r.on));
    if (r.status !== "available") r.el.setAttribute("aria-disabled", "true"); else r.el.removeAttribute("aria-disabled");
    r.el.setAttribute("aria-label", ariaOf(r));
  };
  const statusOf = (r: Rec, live: Readonly<Record<string, SeatStatus>> | null | undefined): SeatStatus => {
    const s = live?.[r.id] ?? r.seat.status ?? "available";
    return s === "available" && props.isDisabled?.(r.seat) ? "blocked" : s;
  };
  const flash = (r: Rec): void => {
    const f = frames("taken", FLASH);
    if (!f) return;
    const ring = h("circle", { class: "m-seat-flash", r: 11 }) as SVGCircleElement;
    r.el.appendChild(ring);
    void play(ring, f, { duration: 900, easing: "out" }).finished.then(() => ring.remove());
    void play(r.body, [{ opacity: 0.25 }, { opacity: 1 }], { duration: 700, easing: "out" });
  };

  // the plan: drawn again only when the plan itself changes
  effect(() => {
    // no plan yet (loading): an empty stage, never an error
    const plan = val(props.plan) ?? { categories: [], sections: [] };
    untrack(() => {
      stopGlide();
      const b = build(plan);
      active = null;
      built.set(b);
      vb.set(b.base);
      fitted = -1;
    });
  });
  // live availability: only the seats whose state changed are touched
  effect(() => {
    const b = built();
    if (!b) return;
    const live = val(props.status);
    const lost: Rec[] = [];
    let fresh = false;
    for (const r of b.recs) {
      const s = statusOf(r, live);
      if (s === r.status && b.live) continue;
      const was = r.status;
      r.status = s;
      if (s !== "available" && !b.states.has(s)) { b.states.add(s); fresh = true; }
      untrack(() => paint(r));
      if (b.live && was === "available" && (s === "taken" || s === "held")) { untrack(() => flash(r)); if (r.on) lost.push(r); }
    }
    b.live = true;
    if (fresh) untrack(() => statesSeen.set(statesSeen.peek() + 1));
    if (lost.length) untrack(() => {
      const gone = new Set(lost.map((r) => r.id));
      set(get().filter((id) => !gone.has(id)));
      const msg = lost.map((r) => L().justTaken?.(seatName(r)) ?? t`${seatName(r)} was just taken`).join(". ");
      note.set(msg);
      say(msg);
    });
  });
  // the picked seats: only the difference is painted; a new pick pops
  effect(() => {
    const b = built();
    if (!b) return;
    const now = new Set(get());
    untrack(() => {
      const pop = b.ready ? frames("select", POP) : null;
      for (const id of b.sel) if (!now.has(id)) { const r = b.byId.get(id); if (r) { r.on = false; paint(r); } }
      for (const id of now) if (!b.sel.has(id)) {
        const r = b.byId.get(id);
        if (!r) continue;
        r.on = true; paint(r);
        if (pop) void play(r.body, pop, { duration: 380, easing: "out" });
      }
      b.sel = now;
      if (!b.ready) {
        b.ready = true;
        // first appearance: rows and tables one after another
        const f = frames("enter", ENTER);
        if (f && b.groups.length) {
          const order = [...b.groups].sort((x, y) => (x.recs[0]?.seat.y ?? 0) - (y.recs[0]?.seat.y ?? 0));
          const st = mo("stagger") ?? Math.min(40, 900 / order.length);
          order.forEach((g, i) => { void play(g.el, f, { duration: 420, delay: i * (st as number), easing: "expo" }); });
        }
        // the Tab stop: the first picked seat, else the first free one
        const first = b.byId.get([...now][0] ?? "") ?? b.recs.find((r) => r.status === "available") ?? b.recs[0];
        if (first) setActive(first);
      }
    });
  });
  // the words in the seats' names follow the locale and the labels
  effect(() => { const b = built(); if (!b) return; money(); loc(); untrack(() => { for (const r of b.recs) r.el.setAttribute("aria-label", ariaOf(r)); }); });

  // ------------------------------------------------------------------ picking
  const reject = (r: Rec, reason: "unavailable" | "max" | "gap", msg: string | null): void => {
    const f = frames("reject", SHAKE);
    if (f) void play(r.body, f, { duration: 320, easing: "out" });
    if (msg) { note.set(msg); say(msg); }
    props.onReject?.(info(r), reason);
  };
  const occupied = (r: Rec, sel: Set<string>): boolean => sel.has(r.id) || r.status !== "available";
  // a single free seat left between two occupied ones, next to a seat just picked (rows only; aisles break the row)
  const leavesGap = (sel: Set<string>, changed: Rec[]): boolean => {
    const now = new Set(changed);
    for (const g of new Set(changed.map((r) => r.g))) {
      if (g.kind !== "row") continue;
      const rs = g.recs;
      for (let i = 1; i < rs.length - 1; i++) {
        const r = rs[i]!, a = rs[i - 1]!, z = rs[i + 1]!;
        if (occupied(r, sel)) continue;
        const sl = r.seat.slot ?? i;
        if ((a.seat.slot ?? i - 1) !== sl - 1 || (z.seat.slot ?? i + 1) !== sl + 1) continue;
        if (occupied(a, sel) && occupied(z, sel) && (now.has(a) || now.has(z))) return true;
      }
    }
    return false;
  };
  const pick = (r: Rec, whole = !!r.g.table?.whole): void => {
    if (locked(props)) return;
    const cur = new Set(get());
    const adding = !cur.has(r.id);
    const targets = whole ? r.g.recs.filter((x) => (adding ? x.status === "available" && !cur.has(x.id) : cur.has(x.id))) : [r];
    if (adding && (r.status !== "available" || !targets.length)) { reject(r, "unavailable", null); say(`${seatName(r)}, ${stateName(r.status)}`); return; }
    if (adding) {
      const max = val(props.max);
      if (max === 1 && targets.length === 1) cur.clear();
      else if (max != null && cur.size + targets.length > max) { reject(r, "max", L().max?.(max) ?? t("{n, plural, one {You can pick # seat} other {You can pick up to # seats}}", { n: max })); return; }
      for (const x of targets) cur.add(x.id);
    } else for (const x of targets) cur.delete(x.id);
    const rule = val(props.gapRule);
    if (adding && rule && leavesGap(cur, targets)) {
      const msg = L().gap ?? t`Please do not leave a single empty seat`;
      if (rule === "block") { reject(r, "gap", msg); return; }
      note.set(msg);
    } else note.set(null);
    set(get().filter((id) => cur.has(id)).concat([...cur].filter((id) => !get().includes(id))));
    const word = adding ? L().selected ?? t`selected` : L().deselected ?? t`deselected`;
    say(`${whole ? groupName(r.g) : seatName(r)}, ${money()(targets.reduce((s, x) => s + x.price, 0))}, ${word}`);
  };
  const remove = (id: string): void => { set(get().filter((x) => x !== id)); };

  // the hint for seats picked apart (minTogether)
  const togetherHint = computed(() => {
    const min = val(props.minTogether), ids = get(), b = built();
    if (!min || min < 2 || !b || ids.length < 2) return null;
    const need = Math.min(min, ids.length), sel = new Set(ids);
    for (const id of ids) {
      const r = b.byId.get(id);
      if (!r) continue;
      if (r.g.kind === "table") { if (r.g.recs.filter((x) => sel.has(x.id)).length < need) return L().together?.(min) ?? t`Pick ${min} seats side by side`; continue; }
      // the run of picked seats this one is in
      const rs = r.g.recs, i = rs.indexOf(r);
      let lo = i, hi = i;
      while (lo > 0 && sel.has(rs[lo - 1]!.id) && (rs[lo - 1]!.seat.slot ?? lo - 1) === (rs[lo]!.seat.slot ?? lo) - 1) lo--;
      while (hi < rs.length - 1 && sel.has(rs[hi + 1]!.id) && (rs[hi + 1]!.seat.slot ?? hi + 1) === (rs[hi]!.seat.slot ?? hi) + 1) hi++;
      if (hi - lo + 1 < need) return L().together?.(min) ?? t`Pick ${min} seats side by side`;
    }
    return null;
  });

  // ------------------------------------------------------------------ focus and keyboard
  const setActive = (r: Rec): void => {
    if (active && active !== r) active.el.removeAttribute("tabindex");
    active = r;
    r.el.setAttribute("tabindex", "0");
  };
  const focusSeat = (r: Rec, keyboard: boolean): void => {
    setActive(r);
    (r.el as unknown as HTMLElement).focus?.({ preventScroll: true });
    if (keyboard) { ensureVisible(r); showTip.cancel(); tip.set(r); }
  };
  // the nearest seat in a direction: inside a 45° cone, distance along it plus a penalty for the side step
  const nearest = (r: Rec, dx: number, dy: number): Rec | null => {
    let best: Rec | null = null, score = Infinity;
    const w = dx ? 3 : 2;
    for (const c of built.peek()!.recs) {
      if (c === r) continue;
      const ax = c.seat.x - r.seat.x, ay = c.seat.y - r.seat.y;
      const along = ax * dx + ay * dy, side = Math.abs(ax * dy) + Math.abs(ay * dx);
      if (along <= 1 || side > along) continue;
      const sc = along + side * w;
      if (sc < score) { score = sc; best = c; }
    }
    return best;
  };
  const sectionStart = (i: number): Rec | null => {
    const recs = built.peek()!.recs.filter((r) => r.sec === i);
    return recs.find((r) => r.status === "available") ?? recs[0] ?? null;
  };
  const onKeyDown = (e: KeyboardEvent): void => {
    const r = active, b = built.peek();
    if (!r || !b) return;
    let next: Rec | null = null;
    const k = e.key;
    if (k === "ArrowRight") next = nearest(r, 1, 0);
    else if (k === "ArrowLeft") next = nearest(r, -1, 0);
    else if (k === "ArrowDown") next = nearest(r, 0, 1);
    else if (k === "ArrowUp") next = nearest(r, 0, -1);
    else if (k === "Home" || k === "End") { const byX = [...r.g.recs].sort((a, z) => a.seat.x - z.seat.x); next = (k === "Home" ? byX[0] : byX[byX.length - 1]) ?? null; }
    else if (k === "PageUp" || k === "PageDown") {
      const n = b.secBoxes.length, i = (r.sec + (k === "PageDown" ? 1 : -1) + n) % n;
      next = sectionStart(i);
      if (next && zoom() > 1.05) fitSection(i);
    }
    else if (k === "+" || k === "=") { e.preventDefault(); zoomBy(1.5, r.seat); return; }
    else if (k === "-" || k === "_") { e.preventDefault(); zoomBy(1 / 1.5, r.seat); return; }
    else if (k === "0") { e.preventDefault(); fitAll(); return; }
    else if (isActivateKey(e)) { e.preventDefault(); pick(r); return; }
    else if (k === "Escape") { tip.set(null); return; }
    else return;
    e.preventDefault();
    if (next) focusSeat(next, true);
  };

  // ------------------------------------------------------------------ pointer: press, drag to pan, pinch, wheel
  const pointers = new Map<number, { x: number; y: number }>();
  let stopPan: (() => void) | null = null, swallow = false, pinchD = 0;
  const swallowClick = (): void => { swallow = true; later(() => { swallow = false; }, 0); };
  const onPointerDown = (e: PointerEvent): void => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      // the second finger: the pan session ends, the pinch follows both (captured, so its release comes back here)
      stopPan?.(); stopPan = null; pinchD = 0;
      try { svg.setPointerCapture?.(e.pointerId); } catch { /* synthetic event */ }
      return;
    }
    if (pointers.size > 2) return;
    stopGlide();
    const v0 = vb.peek();
    stopPan = pointerDrag(e, {
      threshold: 5,
      onStart: () => { tip.set(null); svg.classList.add("is-panning"); },
      onMove: (p) => { const s = screen().s; vb.set(clampBox({ ...v0, x: v0.x - p.dx / s, y: v0.y - p.dy / s })); },
      onEnd: () => { svg.classList.remove("is-panning"); swallowClick(); },
    });
  };
  const onPointerMove = (e: PointerEvent): void => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size !== 2) return;
    const [a, z] = [...pointers.values()] as [{ x: number; y: number }, { x: number; y: number }];
    const d = Math.hypot(a.x - z.x, a.y - z.y);
    if (pinchD) zoomBy(d / pinchD, toPlan((a.x + z.x) / 2, (a.y + z.y) / 2), false);
    pinchD = d;
  };
  const onPointerUp = (e: PointerEvent): void => { if (pointers.delete(e.pointerId) && pinchD && pointers.size < 2) { pinchD = 0; swallowClick(); } };
  const onWheel = (e: WheelEvent): void => {
    // Ctrl / ⌘ + wheel (and a trackpad pinch) zooms; a plain wheel pans while zoomed in, else the page scrolls
    if (e.ctrlKey || e.metaKey) { e.preventDefault(); stopGlide(); zoomBy(Math.exp(-e.deltaY * 0.004), toPlan(e.clientX, e.clientY), false); return; }
    if (zoom() <= 1.001) return;
    e.preventDefault();
    stopGlide();
    const v = vb.peek(), s = screen().s;
    vb.set(clampBox({ ...v, x: v.x + e.deltaX / s, y: v.y + e.deltaY / s }));
  };
  const onClick = (e: MouseEvent): void => {
    if (swallow) { swallow = false; return; }
    const tg = e.target as Element;
    const seat = tg.closest?.(".m-seat");
    const b = built.peek();
    if (!b) return;
    if (seat) { const r = b.byId.get(seat.getAttribute("data-id") ?? ""); if (r) { focusSeat(r, false); pick(r); } return; }
    const top = tg.closest?.(".m-seat-tabletop");
    if (top) { const g = b.groups.find((x) => x.el === top.parentNode); const r = g?.recs.find((x) => x.status === "available" || x.on); if (r) { focusSeat(r, false); pick(r, true); } return; }
    const zone = tg.closest?.("[data-section]");
    if (zone && val(props.zoomOnSection) !== false) {
      const i = Number(zone.getAttribute("data-section"));
      if (fitted === i && zoom() > 1.05) { fitted = -1; fitAll(); } else fitSection(i);
    }
  };

  // ------------------------------------------------------------------ tooltip (one, moved to the seat under the pointer)
  const tip = signal<Rec | null>(null);
  const showTip = debounce((r: Rec | null) => tip.set(r), 220);
  onCleanup(() => showTip.cancel());
  const tipOn = (): boolean => props.tooltip !== false;
  const tipContent = (r: Rec): unknown => {
    if (typeof props.tooltip === "function") return props.tooltip(info(r));
    return h("span", { class: "m-seat-tipbody" },
      h("strong", { class: "m-seat-tipname" }, seatName(r)),
      h("span", { class: "m-seat-tipline" }, [r.cat?.name, money()(r.price)].filter(Boolean).join(" · ")),
      r.kind !== "standard" || r.status !== "available" ? h("span", { class: "m-seat-tipstate" }, [r.kind !== "standard" ? stateName(r.kind) : "", r.status !== "available" ? stateName(r.status) : ""].filter(Boolean).join(" · ")) : null);
  };
  const onPointerOver = (e: PointerEvent): void => {
    if (!tipOn() || e.pointerType === "touch" || pointers.size) return;
    const seat = (e.target as Element).closest?.(".m-seat");
    const r = seat ? built.peek()?.byId.get(seat.getAttribute("data-id") ?? "") ?? null : null;
    if (r !== tip.peek()) { if (!r) { showTip.cancel(); tip.set(null); } else showTip(r); }
  };

  // ------------------------------------------------------------------ the parts
  svg = h("svg", {
    class: () => cx("m-seatpicker-plan", zoom() >= 2 && "is-near", zoom() > 1.001 && "is-zoomed"),
    viewBox: () => { const v = vb(); return `${v.x} ${v.y} ${v.w} ${v.h}`; },
    preserveAspectRatio: "xMidYMid meet",
    role: "listbox", "aria-multiselectable": () => String(val(props.max) !== 1),
    "aria-label": () => val(props.label) ?? L().plan ?? t`Seating plan`,
    "aria-disabled": () => (locked(props) ? "true" : null),
    onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp, onWheel, onClick, onKeyDown, onPointerOver,
    onPointerLeave: () => { showTip.cancel(); if (!svg.contains(globalThis.document?.activeElement ?? null)) tip.set(null); },
    onFocusOut: (e: FocusEvent) => { if (!svg.contains(e.relatedTarget as Node | null)) tip.set(null); },
  }, shapesLayer, zonesLayer, seatsLayer) as SVGSVGElement;

  const L2 = (k: "zoomIn" | "zoomOut" | "fit" | "controls", d: () => string) => (): string => L()[k] ?? d();
  const controls = (): unknown => {
    const c = val(props.controls);
    if (c === false) return null;
    return h(Toolbar, { class: "m-seatpicker-controls", label: L2("controls", () => t`Zoom`) },
      hasPart(c, "zoom") && [
        h(IconButton, { class: "m-seatpicker-zoomin", icon: glyph(plus), size: "sm", variant: "raised", label: L2("zoomIn", () => t`Zoom in`), onClick: () => zoomBy(1.6) }),
        h(IconButton, { class: "m-seatpicker-zoomout", icon: glyph(minus), size: "sm", variant: "raised", label: L2("zoomOut", () => t`Zoom out`), onClick: () => zoomBy(1 / 1.6) })],
      hasPart(c, "fit") && h(IconButton, { class: "m-seatpicker-fit", icon: glyph(maximize), size: "sm", variant: "raised", label: L2("fit", () => t`Show the whole plan`), onClick: () => { fitted = -1; fitAll(); } }));
  };
  const minimap = (): unknown => {
    if (val(props.minimap) === false) return null;
    const mini = h("svg", {
      class: () => cx("m-seatpicker-minimap", zoom() > 1.05 && "is-shown"), "aria-hidden": "true",
      viewBox: () => { const o = base(); return `${o.x} ${o.y} ${o.w} ${o.h}`; }, preserveAspectRatio: "xMidYMid meet",
      onPointerDown: (e: PointerEvent) => {
        // a press in the overview centres the view there
        const r = (e.currentTarget as Element).getBoundingClientRect(), o = base(), s = Math.min(r.width / o.w, r.height / o.h) || 1;
        const x = o.x + (e.clientX - r.left - (r.width - o.w * s) / 2) / s, y = o.y + (e.clientY - r.top - (r.height - o.h * s) / 2) / s, v = vb.peek();
        e.stopPropagation();
        goTo({ ...v, x: x - v.w / 2, y: y - v.h / 2 });
      },
    }, miniLayer, h("rect", { class: "m-seat-miniview", x: () => vb().x, y: () => vb().y, width: () => vb().w, height: () => vb().h, rx: 6 }));
    return mini;
  };
  const tipLayer = (): unknown => {
    const r = tip();
    if (!r || !tipOn()) return null;
    return untrack(() => floating({ anchor: r.el, placement: "top", role: "tooltip", id: tipId, class: "m-tooltip m-seat-tip", onClose: () => tip.set(null), children: tipContent(r) }));
  };

  const stage = h("div", {
    class: "m-seatpicker-stage",
    style: () => { const o = base(), hh = val(props.height); return { "aspect-ratio": hh == null ? `${o.w} / ${o.h}` : null, height: hh == null ? null : typeof hh === "number" ? `${hh}px` : hh }; },
  }, svg, controls, minimap, tipLayer);

  // legend: categories with their prices, then the states that occur in the plan
  const swatch = (cls: string, color?: string): Element => h("svg", { class: "m-seat-swatch", viewBox: "-13 -13 26 26", "aria-hidden": "true" },
    h("g", { class: cx("m-seat", cls), style: color ? { "--m-seat-c": color } : null },
      h("g", { class: "m-seat-body" }, props.seatShape === "square" ? h("rect", { class: "m-seat-bg", x: -11, y: -11, width: 22, height: 22, rx: 4 }) : h("circle", { class: "m-seat-bg", r: 11 }),
        cls.includes("accessible") ? h("path", { class: "m-seat-glyph", d: WHEEL }) : cls.includes("companion") ? h("circle", { class: "m-seat-glyph", r: 4.5 }) : null,
        h("path", { class: "m-seat-mark", d: CHECK }))));
  const legend = (): unknown => {
    const l = val(props.legend), b = built();
    statesSeen();
    if (l === false || !b) return null;
    const plan = untrack(() => val(props.plan)) ?? { categories: [], sections: [] };
    const items: unknown[] = [];
    if (hasPart(l, "categories")) plan.categories.forEach((c, i) => items.push(h("li", { class: "m-seatpicker-legenditem is-category" },
      swatch("is-available", tokenColor(c.color ?? `cat-${(i % 8) + 1}`)), h("span", {}, c.name), h("span", { class: "m-seatpicker-price" }, () => money()(c.price)))));
    if (hasPart(l, "states")) {
      const keys: (SeatStatus | SeatKind | "selected")[] = ["selected", "taken", "held", "blocked", "accessible", "companion"];
      for (const k of keys) if (k === "selected" || b.states.has(k)) items.push(h("li", { class: `m-seatpicker-legenditem is-${k}` }, swatch(k === "accessible" || k === "companion" ? `is-available is-${k}` : `is-${k}`, "var(--m-cat-1)"), h("span", {}, () => stateName(k))));
    }
    return h("ul", { class: "m-seatpicker-legend", "aria-label": () => L().legend ?? t`Legend` }, items);
  };
  // summary: how many, which (removable chips) and the total
  const picked = computed((): Rec[] => { const b = built(); return b ? get().map((id) => b.byId.get(id)).filter((r): r is Rec => !!r) : []; });
  const total = computed(() => picked().reduce((s, r) => s + r.price, 0));
  let totalEl: Element | null = null;
  effect(() => { total(); const f = untrack(() => frames("select", POP)); if (totalEl && f) untrack(() => void play(totalEl!, [{ transform: "scale(1)" }, { transform: "scale(1.12)" }, { transform: "scale(1)" }], { duration: 320, easing: "out" })); });
  const summary = (): unknown => {
    const sm = props.summary;
    if (sm === false) return null;
    if (typeof sm === "function") return () => sm({ seats: picked().map(info), count: picked().length, total: total() });
    return h("div", { class: "m-seatpicker-summary", role: "group", "aria-label": () => L().summary ?? t`Your seats` },
      h("span", { class: "m-seatpicker-count" }, () => { const n = picked().length; return n ? L().count?.(n) ?? t("{n, plural, one {# seat} other {# seats}}", { n }) : L().empty ?? t`No seats picked yet`; }),
      h("span", { class: "m-seatpicker-chips" }, () => picked().map((r) => h(Chip, { size: "sm", class: "m-seatpicker-chip", removeLabel: () => L().remove?.(seatName(r)) ?? t`Remove ${seatName(r)}`, onRemove: () => remove(r.id), children: seatName(r) }))),
      h("span", { class: "m-seatpicker-total" }, h("span", { class: "m-seatpicker-totallabel" }, () => L().total ?? t`Total`), " ",
        h("strong", { class: "m-seatpicker-totalvalue", ref: (x: Element) => { totalEl = x; } }, () => money()(total()))));
  };

  return h("div", { class: () => cx("m-seatpicker", locked(props) && "is-locked", val(props.class)), "data-m-color": () => colorAttr(props.color) },
    stage,
    h("p", { class: "m-seatpicker-note", role: "status" }, () => note() ?? togetherHint() ?? ""),
    legend, summary) as Element;
}
