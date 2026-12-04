// AvailabilityGrid (march/time): days × time slots. Three modes on one grid:
//   paint  press and drag paints a rectangle available (or, starting on a painted cell, unavailable); keyboard: arrows
//          move, Space toggles, Shift+arrows stretch a rectangle from where Shift went down. `bind:value` holds the
//          painted times as merged { start, end } ranges ("YYYY-MM-DDTHH:mm", local wall time).
//   group  `people` with their availability: each cell is tinted by how many are free (a ramp of the accent), hovering
//          or focusing one lists who is free and who is busy; the best runs glow.
//   book   bookable `slots` with a capacity; full ones are marked, picking one sets the value and calls onBook.
// Dates and times are formatted with Intl (core/date); `timeZone` names the zone the times are in, and when the viewer
// is elsewhere every row also shows the viewer's own time. Motion: paint wash, heat fade, best-slot glow, booking pop.
import "./availability-grid.css";
import { signal, computed, effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, locale, messages } from "../../../core/i18n.ts";
import { val, cx, uid, isRtl, setStyle, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { model } from "../../../forms/util.ts";
import { locked, isActivateKey } from "../../../ui/behave.ts";
import { todayIso, daysFrom, dayOfWeek, dateFormat, utcDate, formatMinutes, joinDateTime, type IsoDate } from "../../../core/date.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { pointerDrag } from "../../../behaviors/drag/index.ts";
import { moveCursor } from "../../../behaviors/list-nav/index.ts";
import { LiveStatus } from "../../feedback/live-status/index.ts";
import { AvatarGroup } from "../../social/avatar-group/index.ts";
import { colorAttr, type ColorToken } from "../../../theme/colors.ts";
import { toWall, shiftZone, zoneName, localZone, rangeText, type TimeRange } from "./wall.ts";
import tr from "./tr.ts";

messages("tr", tr);

export type { TimeRange };
export { toWall, fromWall, shiftZone, zoneName, localZone, rangeText } from "./wall.ts";

/** One person in group mode: a name (and picture, colour) with the times they are free. */
export interface GridPerson { id?: string | undefined; name: string; src?: string | undefined; color?: ColorToken | undefined; available: readonly TimeRange[] }
/** A bookable slot: its times, how many can book it and how many already did. */
export interface BookSlot extends TimeRange { id?: string | undefined; capacity?: number | undefined; taken?: number | undefined; label?: unknown; data?: unknown }
export type AvailabilityMode = "paint" | "group" | "book";
/** What a group cell knows (the details panel and `details` get it). */
export interface SlotInfo extends TimeRange { free: GridPerson[]; busy: GridPerson[]; total: number; best: boolean }
/** The grid's own animations; each one `false` (off) or, where it takes keyframes, your own. */
export interface AvailabilityGridMotion {
  /** Cells painted available wash in from the press (keyframes of the fill: hidden → shown). */
  paint?: false | Keyframe[] | undefined;
  /** Group heat fades between levels. */
  heat?: boolean | undefined;
  /** The best runs glow in; the first one breathes. */
  glow?: boolean | undefined;
  /** The picked slot pops (keyframes of the cell). */
  book?: false | Keyframe[] | undefined;
}
/** Texts AvailabilityGrid writes itself; pass any of them in `labels`. */
export interface AvailabilityGridLabels {
  label: string;
  available: string;
  unavailable: string;
  freeOf: (free: number, total: number) => string;
  free: string;
  busy: string;
  best: string;
  left: (count: number) => string;
  full: string;
  closed: string;
  picked: string;
  painted: (count: number, available: boolean) => string;
  booked: (when: string) => string;
  yourTime: string;
  /** The corner over the time column: the zone's short name ("GMT+3"); return "" to hide it. */
  zone: (name: string) => string;
  hover: string;
  helpPaint: string;
  helpGroup: string;
  helpBook: string;
  nobody: string;
  everyone: string;
}
const LABELS: { [K in keyof AvailabilityGridLabels]: () => AvailabilityGridLabels[K] } = {
  label: () => t`Availability`,
  available: () => t`Available`,
  unavailable: () => t`Unavailable`,
  freeOf: () => (free, total) => t`${free} of ${total} free`,
  free: () => t`Free`,
  busy: () => t`Busy`,
  best: () => t`Best time`,
  left: () => (n) => t`${n} left`,
  full: () => t`Full`,
  closed: () => t`Not bookable`,
  picked: () => t`Booked`,
  painted: () => (n, on) => (on ? t`${n} slots marked available` : t`${n} slots marked unavailable`),
  booked: () => (when) => t`Booked: ${when}`,
  yourTime: () => t`your time`,
  zone: () => (name) => name,
  hover: () => t`Hover or focus a time to see who is free.`,
  helpPaint: () => t`Drag to paint your free times. Keyboard: arrows move, Space toggles, Shift+arrows extend.`,
  helpGroup: () => t`Hover or focus a time to see who is free.`,
  helpBook: () => t`Pick a free time to book it.`,
  nobody: () => t`Nobody`,
  everyone: () => t`Everyone`,
};

export interface AvailabilityGridProps {
  /** The painted (paint) or booked (book) times as `{ start, end }` ranges, "YYYY-MM-DDTHH:mm"; use `bind:value`. @tr Boyanan (paint) ya da rezerve edilen (book) zamanlar, `{ start, end }` aralıkları, "YYYY-MM-DDTHH:mm"; `bind:value` ile kullanın. */
  value?: readonly TimeRange[] | (() => readonly TimeRange[]) | null | undefined;
  /** Writes the value back (set by `bind:value`). @tr Değeri geri yazar (`bind:value` bunu verir). */
  setValue?: ((v: readonly TimeRange[]) => void) | undefined;
  /** Called with the new ranges after every paint or booking. @tr Her boyamadan ya da rezervasyondan sonra yeni aralıklarla çağrılır. */
  onChange?: Handler<[v: readonly TimeRange[]]> | undefined;
  /** "paint" (default): mark your own free times; "group": a heat map of `people`; "book": pick one of `slots`. @tr "paint" (varsayılan): kendi müsait saatlerini işaretle; "group": `people` için ısı haritası; "book": `slots` içinden birini seç. */
  mode?: MaybeFn<AvailabilityMode | undefined>;
  /** First day (ISO, default today). @tr İlk gün (ISO, varsayılan bugün). */
  from?: MaybeFn<IsoDate | undefined>;
  /** Number of days from `from` (default 7). @tr `from`'dan itibaren gün sayısı (varsayılan 7). */
  days?: MaybeFn<number | undefined>;
  /** Your own list of days (ISO); wins over `from` / `days`. @tr Kendi gün listeniz (ISO); `from` / `days`'in önüne geçer. */
  dates?: MaybeFn<readonly IsoDate[] | undefined>;
  /** Only these weekdays (0 = Sunday … 6 = Saturday), e.g. [1, 2, 3, 4, 5]. @tr Yalnız bu günler (0 = Pazar … 6 = Cumartesi), ör. [1, 2, 3, 4, 5]. */
  weekdays?: MaybeFn<readonly number[] | undefined>;
  /** A typical week: the columns show weekday names only, no dates. @tr Tipik bir hafta: sütunlar yalnız gün adlarını gösterir, tarih yok. */
  weekly?: MaybeFn<boolean | undefined>;
  /** Minutes per row (default 30). @tr Satır başına dakika (varsayılan 30). */
  slot?: MaybeFn<number | undefined>;
  /** First hour of the day shown (default 9). @tr Gösterilen ilk saat (varsayılan 9). */
  startHour?: MaybeFn<number | undefined>;
  /** Hour the day ends (exclusive, default 18). @tr Günün bittiği saat (dahil değil, varsayılan 18). */
  endHour?: MaybeFn<number | undefined>;
  /** IANA zone the times are in ("Europe/Istanbul"); default the viewer's zone. @tr Zamanların ait olduğu IANA saat dilimi ("Europe/Istanbul"); varsayılan izleyicinin dilimi. */
  timeZone?: MaybeFn<string | undefined>;
  /** The viewer's zone (default from the browser): when it differs from `timeZone`, rows also show its time. @tr İzleyicinin saat dilimi (varsayılan tarayıcıdan): `timeZone`'dan farklıysa satırlar onun saatini de gösterir. */
  viewerTimeZone?: MaybeFn<string | undefined>;
  /** Group mode: the people and their free times. @tr Grup kipi: kişiler ve müsait oldukları zamanlar. */
  people?: MaybeFn<readonly GridPerson[] | undefined>;
  /** Group mode: how many best runs glow (default 3; 0 or false: none). @tr Grup kipi: kaç en iyi aralık parlar (varsayılan 3; 0 ya da false: hiç). */
  best?: MaybeFn<number | false | undefined>;
  /** Group mode: the panel beside the grid: true (default), false, or `(info) => node`. @tr Grup kipi: ızgaranın yanındaki panel: true (varsayılan), false ya da `(info) => node`. */
  details?: boolean | ((info: SlotInfo) => unknown) | undefined;
  /** Book mode: the bookable slots (capacity default 1). @tr Rezervasyon kipi: rezerve edilebilir aralıklar (kapasite varsayılan 1). */
  slots?: MaybeFn<readonly BookSlot[] | undefined>;
  /** Book mode: called with the slot picked. @tr Rezervasyon kipi: seçilen aralıkla çağrılır. */
  onBook?: Handler<[slot: BookSlot]> | undefined;
  /** Book mode: content of a slot's first cell (default: places left or "Full"). @tr Rezervasyon kipi: aralığın ilk hücresinin içeriği (varsayılan: kalan yer ya da "Dolu"). */
  renderSlot?: ((slot: BookSlot, info: { left: number; picked: boolean }) => unknown) | undefined;
  /** Nothing can be painted or booked. @tr Hiçbir şey boyanamaz ya da rezerve edilemez. */
  disabled?: boolean | undefined;
  /** Shown, focusable, not changeable. @tr Gösterilir, odaklanılabilir, değiştirilemez. */
  readonly?: boolean | undefined;
  /** Theme colour token of the painted / free cells (default the accent). @tr Boyanan / müsait hücrelerin tema renk belirteci (varsayılan vurgu rengi). */
  color?: MaybeFn<ColorToken | undefined>;
  /** The key under the grid (default true). @tr Izgaranın altındaki renk açıklaması (varsayılan true). */
  legend?: boolean | undefined;
  /** The hint under the grid: true (default: the mode's text in `labels`), false, or your own node. @tr Izgaranın altındaki ipucu: true (varsayılan: `labels`'taki kip metni), false ya da kendi düğümünüz. */
  help?: unknown;
  /** Date locale (default: the app locale). @tr Tarih dili (varsayılan: uygulamanın dili). */
  locale?: MaybeFn<string | undefined>;
  /** Your own texts (see AvailabilityGridLabels). @tr Kendi metinleriniz (bkz. AvailabilityGridLabels). */
  labels?: Partial<AvailabilityGridLabels> | undefined;
  /** Animations: true (default), false, or per part `{ paint, heat, glow, book }`. Reduced motion jumps to the end. @tr Animasyonlar: true (varsayılan), false ya da parça parça `{ paint, heat, glow, book }`. Azaltılmış harekette sona atlar. */
  motion?: MaybeFn<boolean | AvailabilityGridMotion | undefined>;
  /** Accessible name of the grid (default "Availability"). @tr Izgaranın erişilebilir adı (varsayılan "Availability"). */
  label?: MaybeFn<string | undefined>;
  /** Extra CSS classes on the root. @tr Köke eklenen CSS sınıfları. */
  class?: ClassProp;
}

interface Run { c: number; r0: number; r1: number; count: number }
interface Rect { a: number; b: number; on: boolean }
interface BookCell { s: BookSlot; first: boolean; last: boolean; left: number; at: number }

const NAV = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End", "PageUp", "PageDown"];

/** `<AvailabilityGrid bind:value={$free} from="2026-03-02" days={5} startHour={9} endHour={21} />` */
export function AvailabilityGrid(props: AvailabilityGridProps): Element {
  const id = uid("m-ag");
  const [get, set] = model<readonly TimeRange[]>(props, []);
  const lb = <K extends keyof AvailabilityGridLabels>(k: K): AvailabilityGridLabels[K] => props.labels?.[k] ?? LABELS[k]();
  const mode = (): AvailabilityMode => val(props.mode) ?? "paint";
  const loc = (): string => val(props.locale) ?? locale();
  const motion = (): AvailabilityGridMotion | null => { const m = val(props.motion); return still(m) ? null : typeof m === "object" && m ? m : {}; };
  const off = (): boolean => locked(props);

  // ------------------------------------------------------------------ the grid's shape
  const dates = computed((): IsoDate[] => {
    const list = val(props.dates) ?? daysFrom(val(props.from) ?? todayIso(), Math.max(1, val(props.days) ?? 7));
    const wd = val(props.weekdays);
    return wd ? list.filter((d) => wd.includes(dayOfWeek(d))) : [...list];
  });
  const slot = (): number => Math.max(5, val(props.slot) ?? 30);
  const rows = computed((): number[] => {
    const s = (val(props.startHour) ?? 9) * 60, e = (val(props.endHour) ?? 18) * 60, st = slot(), out: number[] = [];
    for (let m = s; m + st <= e; m += st) out.push(m);
    return out;
  });
  const n = (): number => dates().length;
  const zone = (): string | undefined => val(props.timeZone);
  const viewer = (): string => val(props.viewerTimeZone) ?? localZone();
  // the viewer's clock differs from the grid's: rows show both
  const shifted = computed((): boolean => {
    const z = zone(), ds = dates();
    if (!z || !ds.length || z === viewer()) return false;
    const w = toWall(ds[0] as IsoDate) + 720;
    return shiftZone(w, z, viewer()) !== w;
  });
  const timeOf = (m: number): string => formatMinutes(m, loc());
  const viewerTime = (wall: number): string => { const v = shiftZone(wall, zone(), viewer()); const m = ((v % 1440) + 1440) % 1440; return timeOf(m); };
  const dayLong = (d: IsoDate): string => dateFormat(loc(), val(props.weekly) ? { weekday: "long" } : { weekday: "long", day: "numeric", month: "long" }).format(utcDate(d));
  const cellText = (i: number): string => {
    const c = n(), d = dates()[i % c] as IsoDate, m = rows()[Math.floor(i / c)] ?? 0;
    return `${dayLong(d)}, ${timeOf(m)} – ${timeOf(m + slot())}${untrack(shifted) ? ` (${viewerTime(toWall(d) + m)} ${lb("yourTime")})` : ""}`;
  };
  const rangeOf = (i: number): TimeRange => { const c = n(), d = dates()[i % c] as IsoDate, m = rows()[Math.floor(i / c)] ?? 0; return { start: joinDateTime(d, m), end: joinDateTime(d, m + slot()) }; };

  // ------------------------------------------------------------------ paint: value ⇄ cells
  const covered = (iv: readonly (readonly [number, number])[], a: number, b: number): boolean => iv.some(([s, e]) => s <= a && b <= e);
  const sel = computed((): Set<number> => {
    const iv = get().map((x) => [toWall(x.start), toWall(x.end)] as const), out = new Set<number>(), ds = dates(), rs = rows(), st = slot();
    ds.forEach((d, c) => { const base = toWall(d); rs.forEach((m, r) => { if (covered(iv, base + m, base + m + st)) out.add(r * ds.length + c); }); });
    return out;
  });
  const toRanges = (cells: Set<number>): TimeRange[] => {
    const ds = untrack(dates), rs = untrack(rows), st = slot(), c = ds.length, out: TimeRange[] = [];
    if (!rs.length) return [...untrack(get)];
    // ranges outside the shown window stay as they were
    const win = ds.map((d) => { const b = toWall(d); return [b + (rs[0] as number), b + (rs[rs.length - 1] as number) + st] as const; });
    for (const x of untrack(get)) { const s = toWall(x.start), e = toWall(x.end); if (!win.some(([a, b]) => s < b && a < e)) out.push(x); }
    ds.forEach((d, col) => {
      let from = -1;
      rs.forEach((m, r) => {
        if (!cells.has(r * c + col)) return;
        if (from < 0) from = m;
        if (!(rs[r + 1] === m + st && cells.has((r + 1) * c + col))) { out.push({ start: joinDateTime(d, from), end: joinDateTime(d, m + st) }); from = -1; }
      });
    });
    return out.sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
  };
  const inRect = (i: number, p: Rect): boolean => {
    const c = untrack(n), [ra, ca, rb, cb] = [Math.floor(p.a / c), p.a % c, Math.floor(p.b / c), p.b % c];
    const r = Math.floor(i / c), col = i % c;
    return r >= Math.min(ra, rb) && r <= Math.max(ra, rb) && col >= Math.min(ca, cb) && col <= Math.max(ca, cb);
  };
  const status = signal("");
  const preview = signal<Rect | null>(null);
  let washFrom = 0;
  const paintRect = (p: Rect, base: Set<number> = untrack(sel)): void => {
    const next = new Set(base);
    let count = 0;
    for (let i = 0; i < cellEls.length; i++) if (inRect(i, p)) { count++; if (p.on) next.add(i); else next.delete(i); }
    washFrom = p.a;
    set(toRanges(next));
    status.set(lb("painted")(count, p.on));
  };

  // ------------------------------------------------------------------ group: who is free in each cell
  const people = computed(() => (val(props.people) ?? []).map((p) => ({ p, iv: p.available.map((x) => [toWall(x.start), toWall(x.end)] as const) })));
  const who = computed((): number[][] => {
    const ps = people(), ds = dates(), rs = rows(), st = slot(), out: number[][] = [];
    rs.forEach((m, r) => ds.forEach((d, c) => {
      const a = toWall(d) + m;
      out[r * ds.length + c] = ps.flatMap((x, k) => (covered(x.iv, a, a + st) ? [k] : []));
    }));
    return out;
  });
  const runs = computed((): Run[] => {
    const want = val(props.best);
    if (mode() !== "group" || want === false || want === 0) return [];
    const w = who(), c = n(), R = rows().length, all: Run[] = [];
    for (let col = 0; col < c; col++) {
      let r = 0;
      while (r < R) {
        const k = w[r * c + col]?.length ?? 0;
        let e = r;
        while (e + 1 < R && (w[(e + 1) * c + col]?.length ?? 0) === k) e++;
        if (k > 0) all.push({ c: col, r0: r, r1: e, count: k });
        r = e + 1;
      }
    }
    return all.sort((a, b) => b.count - a.count || (b.r1 - b.r0) - (a.r1 - a.r0) || a.c - b.c || a.r0 - b.r0).slice(0, want ?? 3);
  });
  const isBest = (i: number): boolean => { const c = n(), r = Math.floor(i / c), col = i % c; return runs().some((x) => x.c === col && r >= x.r0 && r <= x.r1); };
  const infoOf = (i: number): SlotInfo => {
    const ps = people(), free = new Set(who()[i] ?? []);
    return { ...rangeOf(i), free: ps.filter((_, k) => free.has(k)).map((x) => x.p), busy: ps.filter((_, k) => !free.has(k)).map((x) => x.p), total: ps.length, best: isBest(i) };
  };

  // ------------------------------------------------------------------ book: slots on cells
  const bookMap = computed((): Map<number, BookCell> => {
    const out = new Map<number, BookCell>();
    if (mode() !== "book") return out;
    const ds = dates(), rs = rows(), st = slot(), c = ds.length;
    for (const s of val(props.slots) ?? []) {
      const a = toWall(s.start), b = toWall(s.end), left = Math.max(0, (s.capacity ?? 1) - (s.taken ?? 0)), mine: number[] = [];
      ds.forEach((d, col) => { const base = toWall(d); rs.forEach((m, r) => { if (base + m >= a && base + m + st <= b) mine.push(r * c + col); }); });
      mine.forEach((i, k) => out.set(i, { s, first: k === 0, last: k === mine.length - 1, left, at: a }));
    }
    return out;
  });
  const picked = computed((): number | null => { const v = get()[0]; return mode() === "book" && v ? toWall(v.start) : null; });
  const bookAt = (i: number): void => {
    const b = untrack(bookMap).get(i);
    if (off() || !b || b.left <= 0) return;
    const r = { start: b.s.start, end: b.s.end };
    set([r]);
    props.onBook?.(b.s);
    status.set(lb("booked")(rangeText(r, loc())));
    const m = motion();
    if (m && m.book !== false) for (const [k, x] of untrack(bookMap)) if (x.s === b.s) void play(cellEls[k] as HTMLElement, m.book ?? [{ transform: "scale(.86)" }, { transform: "scale(1.06)", offset: 0.6 }, { transform: "none" }], { duration: 420, easing: "easeOutCubic" });
  };

  // ------------------------------------------------------------------ cursor, hover
  const cursor = signal(0);
  const hot = signal<number | null>(null);
  let kbd = false, anchor: number | null = null, anchorBase = new Set<number>(), anchorOn = true;
  let cellEls: HTMLElement[] = [];
  let grid!: HTMLElement;
  const cellOf = (el: EventTarget | null): number | null => {
    const c = (el as Element | null)?.closest?.<HTMLElement>("[data-cell]");
    return c && grid.contains(c) ? Number(c.dataset["cell"]) : null;
  };
  const cellAtPoint = (x: number, y: number): number | null => cellOf(grid.ownerDocument.elementFromPoint?.(x, y) ?? null);

  const onPointerDown = (e: PointerEvent): void => {
    if (e.button || mode() !== "paint" || off()) return;
    const c0 = cellOf(e.target);
    if (c0 == null) return;
    e.preventDefault();
    const p0: Rect = { a: c0, b: c0, on: !untrack(sel).has(c0) };
    cursor.set(c0);
    preview.set(p0);
    const finish = (ok: boolean): void => { const p = untrack(preview); preview.set(null); if (ok && p) paintRect(p); };
    pointerDrag(e, {
      threshold: 0,
      onMove: (p) => { const i = cellAtPoint(p.clientX, p.clientY); if (i != null && i !== untrack(preview)?.b) preview.set({ ...p0, b: i }); },
      onEnd: (_p, cancelled) => finish(!cancelled),
      onClick: () => finish(true),
    });
  };
  const onKeyDown = (e: KeyboardEvent): void => {
    const i = untrack(cursor), c = untrack(n), count = cellEls.length;
    if (NAV.includes(e.key)) {
      let j = moveCursor({ key: e.key, index: i, count, columns: c, ctrl: e.ctrlKey || e.metaKey, rtl: isRtl(grid), page: 4 });
      if (j == null) return;
      // left / right stay in the row
      if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && Math.floor(j / c) !== Math.floor(i / c)) j = i;
      e.preventDefault();
      if (e.shiftKey && mode() === "paint" && !off()) {
        if (anchor == null) { anchor = i; anchorBase = new Set(untrack(sel)); anchorOn = !anchorBase.has(i); }
        paintRect({ a: anchor, b: j, on: anchorOn }, anchorBase);
      } else anchor = null;
      kbd = true;
      cursor.set(j);
      hot.set(j);
      return;
    }
    if (!isActivateKey(e)) return;
    e.preventDefault();
    if (mode() === "paint" && !off()) paintRect({ a: i, b: i, on: !untrack(sel).has(i) });
    else if (mode() === "book") bookAt(i);
  };

  // ------------------------------------------------------------------ the grid (rebuilt when its shape changes)
  const build = (): unknown[] => {
    const ds = dates(), rs = rows(), m = mode(), L = loc(), st = slot(), c = ds.length, weekly = !!val(props.weekly), two = shifted();
    return untrack(() => {
      cellEls = [];
      const today = todayIso();
      const zn = lb("zone")(zoneName(zone() ?? viewer(), L));
      const head = h("div", { role: "row", class: "m-ag-row m-ag-head" },
        h("div", { role: "columnheader", class: "m-ag-corner", title: zone() ?? viewer() }, zn ? h("span", { class: "m-ag-zone" }, zn) : null),
        ds.map((d) => h("div", { role: "columnheader", class: cx("m-ag-day", !weekly && d === today && "is-today"), "aria-label": dayLong(d) },
          h("span", { class: "m-ag-wd", "aria-hidden": "true" }, dateFormat(L, { weekday: "short" }).format(utcDate(d))),
          weekly ? null : h("span", { class: "m-ag-date", "aria-hidden": "true" }, dateFormat(L, { day: "numeric", month: "short" }).format(utcDate(d))))));
      const body = rs.map((min, r) => h("div", { role: "row", class: cx("m-ag-row", min % 60 === 0 && "is-hour") },
        h("div", { role: "rowheader", class: cx("m-ag-time", min % 60 !== 0 && st < 60 && "is-minor") },
          h("span", { class: "m-ag-t" }, timeOf(min)),
          two ? h("span", { class: "m-ag-t2" }, viewerTime(toWall(ds[0] as IsoDate) + min)) : null),
        ds.map((_d, col) => {
          const i = r * c + col;
          const el = h("div", { role: "gridcell", class: "m-ag-cell", "data-cell": String(i), tabindex: "-1" },
            h("span", { class: "m-ag-fill", "aria-hidden": "true" }), m === "book" ? h("span", { class: "m-ag-cap" }) : null) as HTMLElement;
          cellEls[i] = el;
          return el;
        })));
      const glows = h("div", { class: "m-ag-glows", "aria-hidden": "true" }) as HTMLElement;
      if (untrack(cursor) >= cellEls.length) cursor.set(0);
      wire(m, glows);
      return [head, ...body, glows];
    });
  };

  // the live parts of a built grid: selection, preview, heat, glow, booking, cursor (owned by the build, so a rebuild drops them)
  const wire = (m: AvailabilityMode, glows: HTMLElement): void => {
    const els = cellEls;
    const fillOf = (i: number): HTMLElement => (els[i] as HTMLElement).firstChild as HTMLElement;
    if (m === "paint") {
      let shown: Set<number> | null = null;
      effect(() => {
        const s = sel();
        untrack(() => {
          const mo = shown && motion(), added: number[] = [], removed: number[] = [];
          els.forEach((el, i) => {
            const on = s.has(i);
            el.classList.toggle("is-on", on);
            el.setAttribute("aria-selected", String(on));
            el.setAttribute("aria-label", `${cellText(i)}, ${on ? lb("available") : lb("unavailable")}`);
            if (shown) { if (on && !shown.has(i)) added.push(i); else if (!on && shown.has(i)) removed.push(i); }
          });
          shown = new Set(s);
          if (!mo || mo.paint === false) return;
          const c = n(), o = washFrom;
          const dist = (i: number): number => Math.max(Math.abs((i % c) - (o % c)), Math.abs(Math.floor(i / c) - Math.floor(o / c)));
          for (const i of added) void play(fillOf(i), mo.paint ?? [{ opacity: 0, transform: "scale(.35)" }, { opacity: 1, transform: "none" }], { duration: 340, delay: Math.min(dist(i) * 26, 380), easing: "easeOutBack", fill: "backwards" });
          for (const i of removed) void play(fillOf(i), [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.5)" }], { duration: 220, delay: Math.min(dist(i) * 18, 260), easing: "easeOutCubic", fill: "backwards" });
        });
      });
      effect(() => {
        const p = preview();
        untrack(() => els.forEach((el, i) => {
          const inside = !!p && inRect(i, p);
          el.classList.toggle("is-preview", inside && p.on);
          el.classList.toggle("is-preview-off", inside && !p.on);
        }));
      });
    }
    if (m === "group") {
      let before: number[] | null = null, drawn = "";
      effect(() => {
        const w = who(), total = people().length, best = runs();
        untrack(() => {
          const mo = motion(), c = n();
          els.forEach((el, i) => {
            const k = w[i]?.length ?? 0, op = k && total ? 0.14 + 0.86 * (k / total) : 0, f = fillOf(i);
            setStyle(f, { opacity: String(op) });
            el.setAttribute("data-free", String(k));
            el.classList.toggle("is-all", total > 0 && k === total);
            el.classList.toggle("is-best", best.some((x) => x.c === i % c && Math.floor(i / c) >= x.r0 && Math.floor(i / c) <= x.r1));
            el.setAttribute("aria-label", `${cellText(i)}, ${lb("freeOf")(k, total)}`);
            if (mo && mo.heat !== false) {
              const from = before ? before[i] ?? 0 : 0;
              if (from !== op) void play(f, [{ opacity: from }, { opacity: op }], { duration: before ? 480 : 420, delay: before ? 0 : (i % c) * 45 + Math.floor(i / c) * 8, easing: "easeOutCubic", fill: "backwards" });
            }
          });
          before = els.map((el) => Number((el.firstChild as HTMLElement).style.opacity || 0));
          // the best runs: a glowing frame over each (drawn again only when they change)
          const key = best.map((x) => `${x.c}:${x.r0}:${x.r1}:${x.count}`).join("|");
          if (key === drawn) return;
          drawn = key;
          glows.replaceChildren(...best.map((x, k) => {
            const g = h("div", { class: cx("m-ag-glow", k === 0 && "is-top"), style: { "--m-ag-gc": String(x.c), "--m-ag-gr": String(x.r0), "--m-ag-gl": String(x.r1 - x.r0 + 1) } },
              h("span", { class: "m-ag-glow-ring" }),
              k === 0 ? h("span", { class: "m-ag-glow-tag" }, lb("best")) : null) as HTMLElement;
            if (mo && mo.glow !== false) {
              void play(g, [{ opacity: 0, transform: "scale(.9)" }, { opacity: 1, transform: "none" }], { duration: 560, delay: 200 + k * 140, easing: "expo", fill: "backwards" });
              if (k === 0) void play(g.firstChild as HTMLElement, [{ opacity: 1 }, { opacity: 0.4 }], { duration: 1500, delay: 800, iterations: Infinity, direction: "alternate", easing: "ease-in-out" });
            }
            return g;
          }));
        });
      });
    }
    if (m === "book") {
      effect(() => {
        const map = bookMap(), pk = picked();
        untrack(() => els.forEach((el, i) => {
          const b = map.get(i), isPicked = !!b && b.at === pk;
          el.classList.toggle("is-slot", !!b);
          el.classList.toggle("is-slot-start", !!b?.first);
          el.classList.toggle("is-slot-end", !!b?.last);
          el.classList.toggle("is-full", !!b && b.left <= 0);
          el.classList.toggle("is-picked", isPicked);
          el.setAttribute("aria-selected", String(isPicked));
          if (!b || b.left <= 0) el.setAttribute("aria-disabled", "true"); else el.removeAttribute("aria-disabled");
          el.setAttribute("aria-label", `${cellText(i)}, ${!b ? lb("closed") : isPicked ? lb("picked") : b.left > 0 ? lb("left")(b.left) : lb("full")}`);
          const cap = el.lastChild as HTMLElement;
          cap.replaceChildren();
          if (b?.first) {
            const own = props.renderSlot?.(b.s, { left: b.left, picked: isPicked });
            const content = own ?? (b.s.label != null ? b.s.label : isPicked ? lb("picked") : b.left > 0 ? lb("left")(b.left) : lb("full"));
            if (content != null) cap.append(content instanceof Node ? content : String(content));
          }
        }));
      });
    }
    // one Tab stop: the cursor cell
    let prev = -1;
    effect(() => {
      const i = cursor();
      untrack(() => {
        if (prev >= 0) els[prev]?.setAttribute("tabindex", "-1"); else els.forEach((el) => el.setAttribute("tabindex", "-1"));
        els[i]?.setAttribute("tabindex", "0");
        prev = i;
        if (kbd) { kbd = false; els[i]?.focus(); }
      });
    });
  };

  grid = h("div", {
    role: "grid", id, class: "m-ag-grid",
    "aria-label": () => val(props.label) ?? lb("label"),
    "aria-multiselectable": () => (mode() === "paint" ? "true" : null),
    "aria-readonly": () => (mode() === "group" || off() ? "true" : null),
    "aria-describedby": props.help === false ? null : `${id}-help`,
    style: () => ({ "--m-ag-n": String(n()) }),
    onPointerDown, onKeyDown,
    onKeyUp: (e: KeyboardEvent) => { if (e.key === "Shift") anchor = null; },
    onFocusIn: (e: FocusEvent) => { const i = cellOf(e.target); if (i != null) { if (i !== untrack(cursor)) cursor.set(i); hot.set(i); } },
    onPointerOver: (e: PointerEvent) => { if (mode() === "group") { const i = cellOf(e.target); if (i != null) hot.set(i); } },
    onPointerLeave: () => { if (!grid.contains(grid.ownerDocument.activeElement)) hot.set(null); },
    onClick: (e: MouseEvent) => { if (mode() === "book") { const i = cellOf(e.target); if (i != null) { cursor.set(i); bookAt(i); } } },
  }, () => build()) as HTMLElement;

  // group mode: who is free at the hovered / focused time (else at the best one)
  const panel = (): unknown => {
    if (mode() !== "group" || props.details === false) return null;
    const box = h("aside", { class: "m-ag-panel" }, () => {
      const first = runs()[0];
      const i = hot() ?? (first ? first.r0 * n() + first.c : null);
      if (i == null || !people().length) return h("p", { class: "m-ag-panel-hint" }, lb("hover"));
      const info = infoOf(i);
      if (typeof props.details === "function") return props.details(info);
      const out = h("div", { class: "m-ag-panel-in" },
        h("div", { class: "m-ag-panel-time" }, rangeText(info, loc())),
        h("div", { class: "m-ag-panel-count" },
          h("b", {}, `${info.free.length}/${info.total}`),
          h("span", {}, info.free.length === info.total ? lb("everyone") : info.free.length ? lb("freeOf")(info.free.length, info.total) : lb("nobody"))),
        info.best ? h("span", { class: "m-ag-panel-best" }, lb("best")) : null,
        info.free.length ? h(AvatarGroup, { names: info.free.map((p) => ({ name: p.name, src: p.src, color: p.color })), max: 6, size: "sm" }) : null,
        h("div", { class: "m-ag-panel-lists" },
          info.free.length ? h("div", { class: "m-ag-panel-group is-free" }, h("span", { class: "m-ag-panel-h" }, lb("free")), h("ul", {}, info.free.map((p) => h("li", {}, p.name)))) : null,
          info.busy.length ? h("div", { class: "m-ag-panel-group is-busy" }, h("span", { class: "m-ag-panel-h" }, lb("busy")), h("ul", {}, info.busy.map((p) => h("li", {}, p.name)))) : null)) as HTMLElement;
      if (untrack(motion)) void play(out, [{ opacity: 0.35, transform: "translateY(4px)" }, { opacity: 1, transform: "none" }], { duration: 180, easing: "easeOutCubic" });
      return out;
    });
    return box;
  };
  const legend = (): unknown => {
    if (props.legend === false) return null;
    const m = mode(), sw = (cls: string, text: unknown): Element => h("span", { class: "m-ag-key" }, h("span", { class: cx("m-ag-sw", cls), "aria-hidden": "true" }), text);
    if (m === "group") return h("div", { class: "m-ag-legend" }, h("span", { class: "m-ag-ramp-txt" }, `0/${people().length}`), h("span", { class: "m-ag-ramp", "aria-hidden": "true" }), h("span", { class: "m-ag-ramp-txt" }, `${people().length}/${people().length}`), runs().length ? sw("is-best", lb("best")) : null);
    if (m === "book") return h("div", { class: "m-ag-legend" }, sw("is-slot", lb("free")), sw("is-full", lb("full")), sw("is-picked", lb("picked")));
    return h("div", { class: "m-ag-legend" }, sw("is-on", lb("available")), sw("is-offsw", lb("unavailable")));
  };
  const helpText = (): string => { const m = mode(); return m === "group" ? lb("helpGroup") : m === "book" ? lb("helpBook") : off() ? "" : lb("helpPaint"); };

  return h("div", { class: () => cx("m-ag", `is-${mode()}`, off() && "is-locked", val(props.class)), "data-m-color": () => colorAttr(val(props.color)) },
    h("div", { class: "m-ag-main" }, h("div", { class: "m-ag-scroll" }, grid), panel),
    legend,
    h(LiveStatus, { class: "m-ag-status", visible: false, as: "div", text: status, helpId: `${id}-help`, helpClass: "m-ag-help", help: props.help == null || props.help === true ? helpText : props.help })) as HTMLElement;
}
