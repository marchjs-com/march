// TimeZoneConverter (march/time): rows of IANA time zones on one shared 24-hour ruler aligned to one instant. A time
// cursor runs across every row (drag it on any ruler, or the keyboard on its handle); each row shows its local time,
// offset, the difference to the home zone and "+1 day" when its date differs; night is shaded and working hours are a
// band. Zones are added with a search over Intl.supportedValuesOf("timeZone"), removed and reordered (RowTools). Intl
// only: summer time is always right, there is no time zone table of ours (tz.ts).
import "./time-zone-converter.css";
import { signal, computed, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { For } from "../../../dom/for.ts";
import { t, locale, messages, dir } from "../../../core/i18n.ts";
import { model, cx, uid } from "../../../forms/util.ts";
import { val, clamp, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { colorAttr, type ColorToken } from "../../../theme/colors.ts";
import { play, type Played } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { animateList, type ListPreset } from "../../../motion/list.ts";
import { track, arrowStep } from "../../../behaviors/drag/index.ts";
import { icon } from "../../../ui/util.ts";
import { Combobox } from "../../forms/combobox/index.ts";
import { RowTools } from "../../forms/row-tools/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { PeriodNav } from "../../navigation/period-nav/index.ts";
import { home as homeIcon } from "../../../icons/glyphs/home.ts";
import { wallTime, zoneOffset, zoneMidnight, zoneDate, isZone, allZones, cityOf, regionOf, formatOffset, zoneLongName, isDst } from "./tz.ts";
import tr from "./tr.ts";

messages("tr", tr);

export { wallTime, zoneOffset, zoneMidnight, zoneDate, isZone, allZones, cityOf, formatOffset, isDst };

const HOUR = 3600000, DAY = 24 * HOUR;

/** Texts TimeZoneConverter writes itself (each a string or an accessor; the functions build a text). */
export interface TimeZoneLabels {
  /** Name of the whole control (default "Time zones"). */
  group?: MaybeFn<string | undefined>;
  /** Placeholder of the search that adds a zone. */
  add?: MaybeFn<string | undefined>;
  /** Accessible name of the time cursor. */
  cursor?: MaybeFn<string | undefined>;
  /** The home zone's mark. */
  home?: MaybeFn<string | undefined>;
  /** Summer time badge. */
  dst?: MaybeFn<string | undefined>;
  /** The button that jumps to the present. */
  now?: MaybeFn<string | undefined>;
  previousDay?: MaybeFn<string | undefined>;
  nextDay?: MaybeFn<string | undefined>;
  /** The date badge: `(days) => "+1 day"`. */
  dayShift?: ((days: number) => string) | undefined;
  /** The difference to the home zone: `(minutes) => "+8 h"`. */
  difference?: ((minutes: number) => string) | undefined;
}
/** Motion of the converter. */
export interface TimeZoneMotion {
  /** ms of the cursor's glide after a key, a button or a value from outside (default 360); `0` jumps. @tr İmlecin bir tuştan, düğmeden ya da dışarıdan gelen değerden sonraki kayma süresi, ms (varsayılan 360); `0` atlar. */
  glide?: number | undefined;
  /** Easing of the glide (default "expo"). @tr Kaymanın yumuşatması (varsayılan "expo"). */
  easing?: string | undefined;
  /** How an added row comes in (default "rise"); `false`: no entrance. @tr Eklenen satırın girişi (varsayılan "rise"); `false`: giriş yok. */
  enter?: ListPreset | false | undefined;
  /** How a removed row leaves (default "fade"). @tr Kaldırılan satırın çıkışı (varsayılan "fade"). */
  exit?: ListPreset | false | undefined;
  /** ms of a row's move when the order changes (default 420). @tr Sıra değişince satırın kayma süresi, ms (varsayılan 420). */
  duration?: number | undefined;
}

export interface TimeZoneConverterProps {
  /** The instant shown (epoch ms, a Date or an ISO text; default now); `bind:instant` writes epoch ms back. @tr Gösterilen an (epoch ms, Date ya da ISO metin; varsayılan şimdi); `bind:instant` epoch ms olarak geri yazar. */
  instant?: number | Date | string | null | undefined;
  /** Writes the instant back (set by `bind:instant`). @tr Anı geri yazar (`bind:instant` bunu verir). */
  setInstant?: ((ms: number) => void) | undefined;
  /** Called with the new instant (epoch ms) on every move of the cursor. @tr İmlecin her hareketinde yeni anla (epoch ms) çağrılır. */
  onChange?: Handler<[ms: number]> | undefined;
  /** The zones, in order (IANA ids; default: the home zone and a few world cities); `bind:zones` writes the list back. @tr Saat dilimleri, sırayla (IANA kimlikleri; varsayılan: ev saati ve birkaç dünya şehri); `bind:zones` listeyi geri yazar. */
  zones?: readonly string[] | null | undefined;
  /** Writes the zones back (set by `bind:zones`). @tr Saat dilimlerini geri yazar (`bind:zones` bunu verir). */
  setZones?: ((zones: string[]) => void) | undefined;
  /** Called with the new list after a zone is added, removed or moved. @tr Bir dilim eklenince, kaldırılınca ya da taşınınca yeni listeyle çağrılır. */
  onZonesChange?: Handler<[zones: string[]]> | undefined;
  /** The reference zone: the ruler is its day, "+1 day" and the difference are against it (default "Europe/Istanbul"). @tr Referans dilim: cetvel onun günüdür, "+1 gün" ve fark ona göredir (varsayılan "Europe/Istanbul"). */
  home?: MaybeFn<string | undefined>;
  /** Working hours [from, to) in local hours, drawn as a band (default [9, 18]); `false` hides it. @tr Yerel saatle çalışma saatleri [başlangıç, bitiş), bir bant olarak çizilir (varsayılan [9, 18]); `false` gizler. */
  workHours?: MaybeFn<readonly [number, number] | false | undefined>;
  /** Daylight hours [from, to); the rest is shaded as night (default [7, 19]); `false`: no shading. @tr Gündüz saatleri [başlangıç, bitiş); gerisi gece olarak gölgelenir (varsayılan [7, 19]); `false`: gölge yok. */
  dayHours?: MaybeFn<readonly [number, number] | false | undefined>;
  /** Minutes one arrow key or one drag step moves (default 15). @tr Bir ok tuşunun ya da sürükleme adımının ilerlettiği dakika (varsayılan 15). */
  step?: MaybeFn<number | undefined>;
  /** 12-hour clock (default: from the locale). @tr 12 saatlik saat (varsayılan: dile göre). */
  hour12?: MaybeFn<boolean | undefined>;
  /** Locale of times, dates and names (default: the app locale). @tr Saatlerin, tarihlerin ve adların dili (varsayılan: uygulamanın dili). */
  locale?: MaybeFn<string | undefined>;
  /** Zones can be added, removed and reordered (default true). @tr Dilimler eklenebilir, kaldırılabilir ve sıralanabilir (varsayılan true). */
  editable?: MaybeFn<boolean | undefined>;
  /** The day bar (previous day · now · next day with the home date): `false` hides it. @tr Gün çubuğu (önceki gün · şimdi · sonraki gün, ev tarihiyle): `false` gizler. */
  nav?: boolean | undefined;
  /** The name of a zone in a row and in the search (default: its city, translated where March knows the name). @tr Bir dilimin satırdaki ve aramadaki adı (varsayılan: şehri; March adını biliyorsa çevrilir). */
  cityName?: ((zone: string) => string) | undefined;
  /** Texts (translated defaults). @tr Metinler (varsayılanlar çevrilir). */
  labels?: TimeZoneLabels | undefined;
  /** Motion: `false` / "none" off, `true` default, or `{ glide, easing, enter, exit, duration }`. Reduced motion is respected. @tr Hareket: `false` / "none" kapalı, `true` varsayılan ya da `{ glide, easing, enter, exit, duration }`. Azaltılmış hareket tercihine uyulur. */
  motion?: MaybeFn<boolean | "none" | TimeZoneMotion | undefined>;
  /** Theme colour token of the cursor and the working-hours band (default: the accent). @tr İmlecin ve çalışma saati bandının tema renk belirteci (varsayılan: vurgu rengi). */
  color?: ColorToken | undefined;
  /** Extra CSS classes on the root. @tr Köke eklenen CSS sınıfları. */
  class?: ClassProp;
}

const toMs = (v: unknown): number => (typeof v === "number" ? v : v instanceof Date ? v.getTime() : typeof v === "string" && v ? Date.parse(v) : NaN);
const DEFAULT_ZONES = ["Europe/Istanbul", "Europe/London", "America/New_York", "Asia/Tokyo"];
const same = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((x, i) => x === b[i]);

/**
 * `<TimeZoneConverter bind:instant={$at} bind:zones={$zones} home="Europe/Istanbul" />` — drag the cursor or use the
 * arrows on its handle (Shift: an hour, PageUp / PageDown: 6 hours, Home / End: the day's ends).
 */
export function TimeZoneConverter(props: TimeZoneConverterProps): Element {
  const [getRaw, setRaw] = model<unknown>(props, null, "instant");
  const start0 = Date.now();
  const stepMin = (): number => Math.max(1, val(props.step) ?? 15);
  const instant = computed(() => { const v = toMs(getRaw()); return Number.isFinite(v) ? v : start0; });
  const setInstant = (ms: number): void => { if (ms !== untrack(instant)) setRaw(ms); };
  const snap = (ms: number): number => { const s = stepMin() * 60000; return Math.round(ms / s) * s; };

  // zones: own list, followed from outside when the prop changes
  const homeZone = (): string => { const z = val(props.home); return isZone(z) ? z : "Europe/Istanbul"; };
  const clean = (zs: readonly string[] | null | undefined): string[] => [...new Set((zs ?? []).filter(isZone))];
  const zones = signal<string[]>(clean(untrack(() => props.zones) ?? (untrack(homeZone) === "Europe/Istanbul" ? DEFAULT_ZONES : [untrack(homeZone), ...DEFAULT_ZONES.slice(1)])));
  effect(() => { const z = props.zones; if (z) { const c = clean(z); untrack(() => { if (!same(c, zones.peek())) zones.set(c); }); } });
  const setZones = (z: string[]): void => { zones.set(z); props.setZones?.(z); props.onZonesChange?.(z); };

  const loc = (): string => val(props.locale) ?? locale();
  const edit = (): boolean => val(props.editable) !== false;
  const L = (k: Exclude<keyof TimeZoneLabels, "dayShift" | "difference">, d: () => string): string => val(props.labels?.[k]) ?? d();
  const name = (z: string): string => (props.cityName ? props.cityName(z) : t(cityOf(z)));
  const rtl = (): boolean => dir() === "rtl";
  const m = (): TimeZoneMotion | null => { const x = val(props.motion); return still(x as unknown) ? null : typeof x === "object" && x ? x : {}; };

  // the ruler: 24 hours from the home zone's midnight
  const windowStart = computed(() => zoneMidnight(homeZone(), instant()));
  const x = computed(() => clamp((instant() - windowStart()) / DAY, 0, 1));
  const timeFmt = (z: string): Intl.DateTimeFormat => new Intl.DateTimeFormat(loc(), { timeZone: z, hour: "2-digit", minute: "2-digit", ...(val(props.hour12) != null ? { hour12: val(props.hour12) } : null) });
  const dayFmt = (z: string): Intl.DateTimeFormat => new Intl.DateTimeFormat(loc(), { timeZone: z, weekday: "short", day: "numeric", month: "short" });
  const work = (): readonly [number, number] | null => { const w = val(props.workHours); return w === false ? null : w ?? [9, 18]; };
  const light = (): readonly [number, number] | null => { const w = val(props.dayHours); return w === false ? null : w ?? [7, 19]; };
  const inRange = (h: number, r: readonly [number, number] | null): boolean => !!r && (r[0] <= r[1] ? h >= r[0] && h < r[1] : h >= r[0] || h < r[1]);
  const diffText = (min: number): string => {
    if (props.labels?.difference) return props.labels.difference(min);
    if (!min) return t`same time`;
    const a = Math.abs(min), hh = Math.floor(a / 60), mm = a % 60, v = `${min < 0 ? "−" : "+"}${hh}${mm ? `:${String(mm).padStart(2, "0")}` : ""}`;
    return t`${v} h`;
  };
  const shiftText = (d: number): string => (props.labels?.dayShift ? props.labels.dayShift(d) : t`${d > 0 ? `+${d}` : `−${-d}`} day`);
  const dayDiff = (z: string, ms: number): number => Math.round((Date.parse(zoneDate(z, ms)) - Date.parse(zoneDate(homeZone(), ms))) / DAY);

  // ---- the cursor: a handle above the rulers and one mark per ruler; they glide together ----
  let dragging = false;
  const tx = (): string => `translateX(${(rtl() ? -1 : 1) * x() * 100}%)`;
  const flying = new Map<Element, Played>();
  let root: HTMLElement;
  let lastTx = untrack(tx), lastStart = untrack(windowStart);
  effect(() => {
    const to = tx(), ws = windowStart();
    untrack(() => {
      const from = lastTx, glideOk = !dragging && ws === lastStart && from !== to;
      lastTx = to; lastStart = ws;
      const mo = m(), ms = mo?.glide ?? 360;
      if (!root) return;
      for (const el of root.querySelectorAll(".m-tzc-mark, .m-tzc-cursor")) {
        flying.get(el)?.cancel(); flying.delete(el);
        if (glideOk && mo && ms > 0) flying.set(el, play(el, [{ transform: from }, { transform: to }], { duration: ms, easing: mo.easing ?? "expo", fill: "none" }));
      }
    });
  });
  onCleanup(() => { for (const p of flying.values()) p.cancel(); });

  const fullText = (z: string, ms: number): string => `${timeFmt(z).format(ms)}, ${new Intl.DateTimeFormat(loc(), { timeZone: z, weekday: "long", day: "numeric", month: "long" }).format(ms)}`;
  const onKey = (e: KeyboardEvent): void => {
    const s = arrowStep(e, rtl());
    if (!s) return;
    e.preventDefault();
    const cur = untrack(instant), ws = untrack(windowStart), st = stepMin() * 60000;
    let next: number;
    if (s.home) next = ws;
    else if (s.end) next = ws + DAY - st;
    else if (e.key === "PageUp" || e.key === "PageDown") next = cur + (e.key === "PageUp" ? 6 : -6) * HOUR;
    else if (s.dy) next = cur + (s.dy < 0 ? 1 : -1) * HOUR;
    else next = cur + Math.sign(s.dx) * (e.shiftKey ? HOUR : st);
    setInstant(snap(next));
  };
  const handle = h("div", {
    class: "m-tzc-handle", role: "slider", tabindex: "0", "aria-orientation": "horizontal",
    "aria-label": () => L("cursor", () => t`Time`),
    "aria-valuemin": () => String(windowStart()), "aria-valuemax": () => String(windowStart() + DAY), "aria-valuenow": () => String(instant()),
    "aria-valuetext": () => `${fullText(homeZone(), instant())} (${name(homeZone())})`,
    onKeyDown: onKey,
  }, h("span", { class: "m-tzc-handle-time" }, () => timeFmt(homeZone()).format(instant()))) as HTMLElement;
  const cursor = h("div", { class: "m-tzc-cursor", style: () => ({ transform: tx() }) }, handle);

  // ---- one row ----
  const row = (zone: () => string, index: () => number): Element => {
    const z = zone;
    const wall = computed(() => wallTime(z(), instant()));
    const off = computed(() => zoneOffset(z(), instant()));
    const cells = computed(() => {
      const ws = windowStart(), zz = z(), w = work(), lt = light();
      return Array.from({ length: 24 }, (_, i) => {
        const at = ws + i * HOUR, wt = wallTime(zz, at);
        return { at, h: wt.hh, mm: wt.mm, midnight: wt.hh === 0 || (i > 0 && wallTime(zz, at - HOUR).d !== wt.d), work: inRange(wt.hh, w), night: !!lt && !inRange(wt.hh, lt) };
      });
    });
    const shift = computed(() => dayDiff(z(), instant()));
    const isHome = (): boolean => z() === homeZone();
    const ruler = h("div", { class: "m-tzc-track", "aria-hidden": "true" },
      () => cells().map((c) => h("span", { class: cx("m-tzc-hour", c.night && "is-night", c.work && "is-work", c.midnight && "is-midnight") },
        c.midnight ? h("span", { class: "m-tzc-day" }, dayFmt(untrack(z)).format(c.at)) : null,
        h("span", { class: "m-tzc-num" }, c.mm ? `${c.h}:${String(c.mm).padStart(2, "0")}` : String(c.h)))),
      h("span", { class: "m-tzc-mark", style: () => ({ transform: tx() }) }));
    const nightNow = (): boolean => { const lt = light(); return !!lt && !inRange(wall().hh, lt); };
    return h("li", { class: () => cx("m-tzc-row", isHome() && "is-home", nightNow() && "is-night"), "data-m-row": "", "data-zone": z },
      h("div", { class: "m-tzc-info" },
        h("div", { class: "m-tzc-place" },
          () => (isHome() ? h("span", { class: "m-tzc-home", title: L("home", () => t`Home`), role: "img", "aria-label": L("home", () => t`Home`) }, icon(homeIcon, "m-tzc-home-icon")) : null),
          h("strong", { class: "m-tzc-city", title: z }, () => name(z()))),
        h("div", { class: "m-tzc-now" },
          h("span", { class: "m-tzc-time" }, () => timeFmt(z()).format(instant())),
          h("span", { class: "m-tzc-date" }, () => dayFmt(z()).format(instant()))),
        h("div", { class: "m-tzc-badges" },
          h(Badge, { class: "m-tzc-offset" }, () => formatOffset(off())),
          () => (isHome() ? null : h(Badge, { class: "m-tzc-diff", tone: "info" }, () => diffText(off() - zoneOffset(homeZone(), instant())))),
          () => (shift() ? h(Badge, { class: "m-tzc-shift", tone: shift() > 0 ? "success" : "warn" }, () => shiftText(shift())) : null),
          () => (isDst(z(), instant()) ? h(Badge, { class: "m-tzc-dst", tone: "neutral" }, () => L("dst", () => t`DST`)) : null))),
      ruler,
      () => (edit() ? h(RowTools, {
        class: "m-tzc-tools", size: "sm", actions: ["drag", "up", "down", "remove"], index, count: () => zones().length,
        disabled: { remove: () => zones().length <= 1 },
        onUp: () => move(index(), index() - 1), onDown: () => move(index(), index() + 1),
        onRemove: () => setZones(zones.peek().filter((x) => x !== z())),
        onReorder: (from: number, to: number) => move(from, to),
      }) : null));
  };
  const move = (from: number, to: number): void => {
    const list = [...zones.peek()];
    if (to < 0 || to >= list.length || from === to) return;
    const [it] = list.splice(from, 1);
    list.splice(to, 0, it!);
    setZones(list);
  };

  // ---- rows, the add search, the day bar ----
  const listId = uid("m-tzc-l");
  const rows = h("ol", { class: "m-tzc-rows", id: listId, "aria-label": () => L("group", () => t`Time zones`) },
    h(For<string>, { each: zones, children: row })) as HTMLElement;
  effect(() => {
    const mo = m();
    if (!mo) return;
    const stop = animateList(rows, { enter: mo.enter ?? "rise", exit: mo.exit ?? "fade", duration: mo.duration ?? 420 });
    onCleanup(stop);
  });
  // drag on any ruler moves the cursor (one listener on the list; the first ruler gives the geometry)
  track(rows, {
    area: () => rows.querySelector(".m-tzc-track"), rtl,
    onStart: (p) => { if (!(p.event.target as Element | null)?.closest?.(".m-tzc-track")) return false; dragging = true; handle.focus({ preventScroll: true }); return undefined; },
    onMove: (p) => setInstant(snap(untrack(windowStart) + p.x * DAY)),
    onEnd: () => { dragging = false; },
  });
  const scale = h("div", { class: "m-tzc-scale" }, h("span", { class: "m-tzc-scale-pad" }), h("div", { class: "m-tzc-scale-track" }, cursor));
  track(scale.querySelector(".m-tzc-scale-track")!, {
    rtl, onStart: () => { dragging = true; handle.focus({ preventScroll: true }); return undefined; },
    onMove: (p) => setInstant(snap(untrack(windowStart) + p.x * DAY)), onEnd: () => { dragging = false; },
  });

  const pick = signal<string | null>(null);
  const options = (): { value: string; label: string; hint: string }[] => {
    const have = new Set(zones()), ms = untrack(instant), l = loc();
    return allZones().filter((z) => !have.has(z)).map((z) => {
      const long = zoneLongName(z, l, ms);
      return { value: z, label: name(z), hint: `${[long, regionOf(z)].filter(Boolean).join(" · ")} · ${formatOffset(zoneOffset(z, ms))}` };
    });
  };
  const add = () => (edit() ? h("div", { class: "m-tzc-add" },
    h(Combobox<string>, {
      class: "m-tzc-search", value: pick, options, limit: 40,
      get placeholder() { return L("add", () => t`Add a city or time zone…`); },
      get "aria-label"() { return L("add", () => t`Add a city or time zone…`); },
      onSelect: (o: { value: unknown }) => { const z = String(o.value); if (isZone(z) && !zones.peek().includes(z)) setZones([...zones.peek(), z]); queueMicrotask(() => pick.set(null)); },
    })) : null);

  const dayStep = (n: number) => (): void => setInstant(untrack(instant) + n * DAY);
  const bar = props.nav === false ? null : h(PeriodNav, {
    class: "m-tzc-nav", size: "sm", onPrev: dayStep(-1), onNext: dayStep(1), onToday: () => setInstant(snap(Date.now())),
    labels: { previous: () => L("previousDay", () => t`Previous day`), next: () => L("nextDay", () => t`Next day`), today: () => L("now", () => t`Now`) },
    title: () => new Intl.DateTimeFormat(loc(), { timeZone: homeZone(), weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(instant()),
  });

  root = h("div", {
    class: () => cx("m-tzc", edit() && "is-editable", val(props.class)), "data-m-color": () => colorAttr(props.color), role: "group",
    "aria-label": () => L("group", () => t`Time zones`),
  }, bar, h("div", { class: "m-tzc-body" }, scale, rows), add) as HTMLElement;
  return root;
}
