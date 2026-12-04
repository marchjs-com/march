// FreeSlotFinder (march/time): when can everyone meet? Each attendee is a row on a shared timeline (one day or a few):
// busy blocks, the hours outside their working day (in their own time zone), and a last row with the stretches where
// everyone is free for the chosen length. The duration is a Segmented; findFreeSlots (find.ts, pure) ranks the common
// free times and they are offered as Chips, best first. Picking one lays a band over all rows (it glides from the
// previous pick) and calls onPick. Rows share the TimeRuler's scale (timePercent).
import "./free-slot-finder.css";
import { signal, computed, effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, locale, messages } from "../../../core/i18n.ts";
import { val, cx, uid, clamp, setStyle, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { model } from "../../../forms/util.ts";
import { roving } from "../../../ui/focus.ts";
import { todayIso, daysFrom, dateFormat, utcDate, formatMinutes, joinDateTime, pad2, type IsoDate } from "../../../core/date.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { Chip } from "../../actions/chip/index.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { Avatar } from "../../social/avatar/index.ts";
import { AvatarGroup } from "../../social/avatar-group/index.ts";
import { TimeRuler, timePercent } from "../../data/time-ruler/index.ts";
import { LiveStatus } from "../../feedback/live-status/index.ts";
import { colorAttr, type ColorToken } from "../../../theme/colors.ts";
import { toWall, shiftZone, zoneName, localZone, rangeText, type TimeRange } from "../availability-grid/wall.ts";
import { findFreeSlots, freeAt, atWork, type WorkHours, type FreeSlot } from "./find.ts";
import tr from "./tr.ts";

messages("tr", tr);

export { findFreeSlots, freeAt, atWork };
export type { WorkHours, FreeSlot, TimeRange };
export type { FindSlotsOptions } from "./find.ts";

/** A busy block of an attendee (an optional title shows on hover). */
export interface BusyTime extends TimeRange { title?: string | undefined }
/** One attendee: a name (picture, colour), busy times on the shared clock, working hours and time zone. */
export interface Attendee {
  id?: string | undefined;
  name: string;
  src?: string | undefined;
  color?: ColorToken | undefined;
  busy: readonly BusyTime[];
  /** Their working day in their own zone (null: any time; default the finder's `workHours`). */
  workHours?: WorkHours | null | undefined;
  /** Their IANA time zone (default the finder's). */
  timeZone?: string | undefined;
}
/** The finder's own animations; each `false` (off) or, for the band, your own keyframes. */
export interface FreeSlotFinderMotion {
  /** The picked band: sweeps in, then glides from pick to pick. */
  band?: false | Keyframe[] | undefined;
  /** Suggestion chips pop in one after another. */
  chips?: boolean | undefined;
  /** The "everyone free" stretches grow in when the length changes. */
  free?: boolean | undefined;
}
/** Texts FreeSlotFinder writes itself; pass any of them in `labels`. */
export interface FreeSlotFinderLabels {
  label: string;
  duration: string;
  suggestions: string;
  none: string;
  everyone: string;
  freeOf: (free: number, total: number) => string;
  best: string;
  busy: string;
  offHours: string;
  picked: (when: string, who: string) => string;
  theirTime: (time: string) => string;
  /** A meeting length ("30 min", "1.5 hr"). */
  minutes: (minutes: number) => string;
  /** Spoken summary of a row. */
  row: (name: string, busy: string) => string;
  rowFree: (name: string) => string;
}
const unit = (m: number, loc: string): string => {
  const hr = m >= 60 && m % 30 === 0;
  try { return new Intl.NumberFormat(loc, { style: "unit", unit: hr ? "hour" : "minute", unitDisplay: "short", maximumFractionDigits: 1 }).format(hr ? m / 60 : m); } catch { return `${m}′`; }
};
const LABELS: { [K in keyof FreeSlotFinderLabels]: () => FreeSlotFinderLabels[K] } = {
  label: () => t`Find a time`,
  duration: () => t`Meeting length`,
  suggestions: () => t`Suggested times`,
  none: () => t`No time when everyone is free. Try a shorter meeting or another day.`,
  everyone: () => t`Everyone free`,
  freeOf: () => (free, total) => t`${free}/${total} free`,
  best: () => t`Best`,
  busy: () => t`Busy`,
  offHours: () => t`Outside working hours`,
  picked: () => (when, who) => t`Picked: ${when}, ${who}`,
  theirTime: () => (time) => t`${time} their time`,
  minutes: () => (m) => unit(m, untrack(locale)),
  row: () => (name, busy) => t`${name}: busy ${busy}`,
  rowFree: () => (name) => t`${name}: free all day`,
};

export interface FreeSlotFinderProps {
  /** The people: name, busy times, optional working hours, time zone, picture and colour. @tr Kişiler: ad, meşgul zamanlar; isteğe bağlı mesai saatleri, saat dilimi, resim ve renk. */
  attendees: MaybeFn<readonly Attendee[]>;
  /** Meeting length in minutes (default 60). @tr Dakika cinsinden toplantı süresi (varsayılan 60). */
  duration?: MaybeFn<number | undefined>;
  /** Called when the user picks another length. @tr Kullanıcı başka bir süre seçince çağrılır. */
  onDuration?: Handler<[minutes: number]> | undefined;
  /** Lengths offered (default [30, 45, 60, 90]); false hides the switch. @tr Sunulan süreler (varsayılan [30, 45, 60, 90]); false seçiciyi gizler. */
  durations?: readonly number[] | false | undefined;
  /** First day (ISO, default today). @tr İlk gün (ISO, varsayılan bugün). */
  date?: MaybeFn<IsoDate | undefined>;
  /** Number of days (default 1). @tr Gün sayısı (varsayılan 1). */
  days?: MaybeFn<number | undefined>;
  /** Hour the timeline starts (default 8). @tr Zaman çizelgesinin başladığı saat (varsayılan 8). */
  dayStart?: MaybeFn<number | undefined>;
  /** Hour the timeline ends (default 20). @tr Zaman çizelgesinin bittiği saat (varsayılan 20). */
  dayEnd?: MaybeFn<number | undefined>;
  /** Minutes between candidate start times (default 15). @tr Aday başlangıç saatleri arasındaki dakika (varsayılan 15). */
  step?: MaybeFn<number | undefined>;
  /** Working hours of attendees without their own (`{ start: "09:00", end: "18:00", days }`; default none). @tr Kendi mesaisi olmayan kişilerin mesai saatleri (`{ start: "09:00", end: "18:00", days }`; varsayılan yok). */
  workHours?: WorkHours | null | undefined;
  /** IANA zone of the timeline and the busy times (default the viewer's). @tr Zaman çizelgesinin ve meşgul zamanların IANA saat dilimi (varsayılan izleyicininki). */
  timeZone?: MaybeFn<string | undefined>;
  /** How many must be free (default everyone). @tr Kaç kişinin boş olması gerektiği (varsayılan herkes). */
  quorum?: MaybeFn<number | undefined>;
  /** When nobody-misses-out finds nothing, suggest times where all but one are free (default true). @tr Herkesin boş olduğu saat yoksa biri dışında herkesin boş olduğu saatleri önerir (varsayılan true). */
  fallback?: boolean | undefined;
  /** Most suggestions (default 6). @tr En çok öneri sayısı (varsayılan 6). */
  limit?: MaybeFn<number | undefined>;
  /** The picked time `{ start, end }` or null; use `bind:value`. @tr Seçilen zaman `{ start, end }` ya da null; `bind:value` ile kullanın. */
  value?: TimeRange | null | (() => TimeRange | null) | undefined;
  /** Writes the value back (set by `bind:value`). @tr Değeri geri yazar (`bind:value` bunu verir). */
  setValue?: ((v: TimeRange | null) => void) | undefined;
  /** Called with the picked range (null when the pick is cleared). @tr Seçilen aralıkla çağrılır (seçim kalkınca null). */
  onChange?: Handler<[v: TimeRange | null]> | undefined;
  /** Called with the suggestion picked. @tr Seçilen öneriyle çağrılır. */
  onPick?: Handler<[slot: FreeSlot]> | undefined;
  /** The ruler over the rows (default true). @tr Satırların üstündeki cetvel (varsayılan true). */
  ruler?: boolean | undefined;
  /** The "everyone free" row (default true). @tr "Herkes boş" satırı (varsayılan true). */
  common?: boolean | undefined;
  /** The attendees' avatars above the timeline (default true). @tr Zaman çizelgesinin üstünde katılımcı avatarları (varsayılan true). */
  avatars?: boolean | undefined;
  /** Content of a suggestion chip (default: day, time and "Best" / "5/6 free"). @tr Öneri çipinin içeriği (varsayılan: gün, saat ve "En iyi" / "5/6 boş"). */
  renderChip?: ((slot: FreeSlot) => unknown) | undefined;
  /** Theme colour token of the free stretches and the band (default the accent). @tr Boş aralıkların ve bandın tema renk belirteci (varsayılan vurgu rengi). */
  color?: MaybeFn<ColorToken | undefined>;
  /** Date locale (default: the app locale). @tr Tarih dili (varsayılan: uygulamanın dili). */
  locale?: MaybeFn<string | undefined>;
  /** Your own texts (see FreeSlotFinderLabels). @tr Kendi metinleriniz (bkz. FreeSlotFinderLabels). */
  labels?: Partial<FreeSlotFinderLabels> | undefined;
  /** Animations: true (default), false, or per part `{ band, chips, free }`. Reduced motion jumps to the end. @tr Animasyonlar: true (varsayılan), false ya da parça parça `{ band, chips, free }`. Azaltılmış harekette sona atlar. */
  motion?: MaybeFn<boolean | FreeSlotFinderMotion | undefined>;
  /** Accessible name (default "Find a time"). @tr Erişilebilir ad (varsayılan "Find a time"). */
  label?: MaybeFn<string | undefined>;
  /** Extra CSS classes on the root. @tr Köke eklenen CSS sınıfları. */
  class?: ClassProp;
}

const hhmm = (m: number): string => `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`;

/** `<FreeSlotFinder attendees={team} duration={60} workHours={{ start: "09:00", end: "18:00" }} bind:value={$meeting} />` */
export function FreeSlotFinder(props: FreeSlotFinderProps): Element {
  const id = uid("m-fsf");
  const [get, set] = model<TimeRange | null>(props, null);
  const lb = <K extends keyof FreeSlotFinderLabels>(k: K): FreeSlotFinderLabels[K] => props.labels?.[k] ?? LABELS[k]();
  const loc = (): string => val(props.locale) ?? locale();
  const motion = (): FreeSlotFinderMotion | null => { const m = val(props.motion); return still(m) ? null : typeof m === "object" && m ? m : {}; };
  const dur = signal<number>(untrack(() => val(props.duration)) ?? 60);
  // follow outside changes of `duration` (a signal, a getter prop or a function); the Segmented writes `dur` directly
  effect(() => { const d = val(props.duration); if (d) untrack(() => dur.set(d)); });
  const people = (): readonly Attendee[] => val(props.attendees) ?? [];
  const days = computed((): IsoDate[] => daysFrom(val(props.date) ?? todayIso(), Math.max(1, val(props.days) ?? 1)));
  const H0 = (): number => (val(props.dayStart) ?? 8) * 60;
  const H1 = (): number => (val(props.dayEnd) ?? 20) * 60;
  const span = (): number => Math.max(60, H1() - H0());
  const step = (): number => Math.max(5, val(props.step) ?? 15);
  const zone = (): string | undefined => val(props.timeZone);
  const whOf = (a: Attendee): WorkHours | null => { const w = a.workHours === null ? null : a.workHours ?? props.workHours ?? null; return w ? { ...w, timeZone: w.timeZone ?? a.timeZone ?? zone() } : null; };
  const time = (m: number): string => formatMinutes(((m % 1440) + 1440) % 1440, loc());
  const dayName = (d: IsoDate): string => dateFormat(loc(), { weekday: "long", day: "numeric", month: "long" }).format(utcDate(d));

  // ------------------------------------------------------------------ the suggestions
  const base = () => {
    const ds = days();
    return { from: joinDateTime(ds[0] as IsoDate, H0()), to: joinDateTime(ds[ds.length - 1] as IsoDate, H1()), step: step(), timeZone: zone(), workHours: people().map(whOf), hours: { start: hhmm(H0()), end: hhmm(H1()) } };
  };
  const suggestions = computed((): FreeSlot[] => {
    const busy = people().map((a) => a.busy), o = { ...base(), duration: dur(), limit: val(props.limit) ?? 6 }, q = val(props.quorum);
    const all = findFreeSlots(busy, { ...o, quorum: q });
    return all.length || q != null || props.fallback === false || busy.length < 2 ? all : findFreeSlots(busy, { ...o, quorum: busy.length - 1 });
  });
  const isPicked = (s: TimeRange): boolean => { const v = get(); return !!v && v.start === s.start && v.end === s.end; };
  const status = signal("");
  const pick = (s: FreeSlot): void => {
    if (isPicked(s)) { set(null); return; }
    set({ start: s.start, end: s.end });
    props.onPick?.(s);
    status.set(lb("picked")(rangeText(s, loc()), s.free === s.total ? lb("everyone") : lb("freeOf")(s.free, s.total)));
  };
  const hover = signal<TimeRange | null>(null);

  // ------------------------------------------------------------------ positions on a day's timeline
  const pos = (a: number, b: number, d: IsoDate): { "inset-inline-start": string; "inline-size": string } | null => {
    const o = toWall(d) + H0(), S = span(), x0 = clamp(a - o, 0, S), x1 = clamp(b - o, 0, S);
    return x1 <= x0 ? null : { "inset-inline-start": timePercent(x0, S), "inline-size": `${((x1 - x0) / S) * 100}%` };
  };
  const seg = (cls: string, a: number, b: number, d: IsoDate, extra: Record<string, unknown> = {}): Element | null => { const p = pos(a, b, d); return p ? h("span", { class: cls, style: p, ...extra }) : null; };
  // stretches where a test holds, step by step, merged
  const stretches = (d: IsoDate, ok: (t: number) => boolean): [number, number][] => {
    const o = toWall(d) + H0(), st = step(), out: [number, number][] = [];
    for (let t = o; t < o + span(); t += st) {
      if (!ok(t)) continue;
      const last = out[out.length - 1];
      if (last && last[1] === t) last[1] = t + st; else out.push([t, t + st]);
    }
    return out;
  };

  const row = (a: Attendee, d: IsoDate): Element[] => {
    const wh = whOf(a), z = zone(), own = a.timeZone && a.timeZone !== z ? a.timeZone : null;
    const busy = a.busy.map((b) => [toWall(b.start), toWall(b.end), b] as const).filter(([s, e]) => pos(s, e, d));
    const off = wh ? stretches(d, (t) => !atWork(wh, t, t + step(), z)) : [];
    const who = h("div", { class: "m-fsf-who" },
      h(Avatar, { name: a.name, src: a.src, color: a.color, size: "sm", decorative: true }),
      h("span", { class: "m-fsf-name" },
        h("span", { class: "m-fsf-nm" }, a.name),
        own ? h("span", { class: "m-fsf-tz" }, () => {
          const v = get();
          if (!v || !v.start.startsWith(d)) return zoneName(own, loc());
          return lb("theirTime")(`${time(shiftZone(toWall(v.start), z, own))}–${time(shiftZone(toWall(v.end), z, own))}`);
        }) : null));
    const said = busy.length ? lb("row")(a.name, busy.map(([s, e]) => `${time(s)}–${time(e)}`).join(", ")) : lb("rowFree")(a.name);
    const track = h("div", { class: "m-fsf-track", role: "img", "aria-label": said, "data-m-color": a.color ? colorAttr(a.color) : null },
      off.map(([s, e]) => seg("m-fsf-off", s, e, d, { title: lb("offHours") })),
      busy.map(([s, e, b]) => seg("m-fsf-busy", s, e, d, { title: `${b.title ?? lb("busy")} · ${time(s)}–${time(e)}` })));
    return [who, track];
  };

  // the "everyone free" row: stretches where the chosen length fits for everyone (or the quorum)
  const commonRow = (d: IsoDate): Element[] => {
    const track = h("div", { class: "m-fsf-track m-fsf-common", "aria-hidden": "true" }, () => {
      const busy = people().map((a) => a.busy), need = val(props.quorum) ?? busy.length, len = dur();
      const ok = freeAt(busy, { ...base(), duration: len, from: joinDateTime(d, H0()), to: joinDateTime(d, H1()) }).filter((x) => x.who.length >= need && busy.length > 0);
      const spans: [number, number][] = [];
      for (const x of ok) { const last = spans[spans.length - 1]; if (last && x.at <= last[1]) last[1] = Math.max(last[1], x.at + len); else spans.push([x.at, x.at + len]); }
      const els = spans.map(([s, e]) => seg("m-fsf-free", s, e, d)).filter((x): x is Element => !!x);
      const mo = untrack(motion);
      if (mo && mo.free !== false) els.forEach((el, i) => void play(el, [{ opacity: 0, transform: "scaleX(.2)" }, { opacity: 1, transform: "none" }], { duration: 420, delay: i * 40, easing: "expo", fill: "backwards" }));
      return els;
    });
    return [h("div", { class: "m-fsf-who m-fsf-who-common" }, h("span", { class: "m-fsf-nm" }, lb("everyone"))), track];
  };

  // the band over all rows of the picked day (glides between picks), and a ghost for the hovered chip
  const dayView = (d: IsoDate): Element => {
    const ps = people(), withRuler = props.ruler !== false, withCommon = props.common !== false;
    const band = h("div", { class: "m-fsf-band" }, h("span", { class: "m-fsf-band-txt" })) as HTMLElement;
    const ghost = h("div", { class: "m-fsf-ghost" }) as HTMLElement;
    const over = h("div", { class: "m-fsf-over", "aria-hidden": "true" }, ghost, band) as HTMLElement;
    let shown = false;
    effect(() => {
      const v = get(), p = v && v.start.startsWith(d) ? pos(toWall(v.start), toWall(v.end), d) : null;
      untrack(() => {
        const before = shown ? band.getBoundingClientRect() : null;
        band.classList.toggle("is-on", !!p);
        if (!p) { shown = false; return; }
        setStyle(band, p);
        (band.firstChild as HTMLElement).textContent = `${time(toWall(v!.start))}–${time(toWall(v!.end))}`;
        const mo = motion();
        if (mo && mo.band !== false) {
          const after = band.getBoundingClientRect();
          if (before && before.width && after.width && !mo.band) void play(band, [{ transform: `translateX(${before.left - after.left}px) scaleX(${before.width / after.width})` }, { transform: "none" }], { duration: 460, easing: "expo" });
          else void play(band, mo.band ?? [{ opacity: 0, transform: "scaleY(.3)" }, { opacity: 1, transform: "none" }], { duration: 420, easing: "easeOutBack" });
        }
        shown = true;
      });
    });
    effect(() => { const v = hover(), p = v && v.start.startsWith(d) ? pos(toWall(v.start), toWall(v.end), d) : null; ghost.classList.toggle("is-on", !!p); if (p) setStyle(ghost, p); });
    const grid = h("div", { class: "m-fsf-grid", style: { "--m-fsf-rows": String(ps.length + (withCommon ? 1 : 0)) } },
      h("div", { class: "m-fsf-corner" }),
      withRuler ? h(TimeRuler, {
        class: "m-fsf-ruler", duration: () => span() * 60000, major: 3600000, step: span() > 12 * 60 ? 3600000 : 1800000,
        format: (ms: number) => formatMinutes(H0() + ms / 60000, loc(), { hour: "numeric" }),
        value: () => { if (d !== todayIso()) return null; const n = new Date(), m = n.getHours() * 60 + n.getMinutes() - H0(); return m >= 0 && m <= span() ? m * 60000 : null; },
      }) : h("div", { class: "m-fsf-ruler-none" }),
      ...ps.flatMap((a) => row(a, d)),
      ...(withCommon ? commonRow(d) : []),
      over);
    return h("div", { class: "m-fsf-day", role: "group", "aria-label": dayName(d) }, h("div", { class: "m-fsf-dayname", "aria-hidden": "true" }, dayName(d)), grid);
  };

  // ------------------------------------------------------------------ the chips
  const chips = (): Element => {
    const list = suggestions();
    if (!list.length) return h("p", { class: "m-fsf-none" }, lb("none"));
    const many = days().length > 1;
    const ul = h("ul", {
      class: "m-fsf-chips", "aria-label": lb("suggestions"),
      onKeyDown: (e: KeyboardEvent) => { roving(e, [...ul.querySelectorAll<HTMLElement>(".m-chip2-hit")], { horizontal: true }); },
    }, list.map((s) => {
      const a = toWall(s.start), b = toWall(s.end);
      const text = props.renderChip ? props.renderChip(s) : [
        many ? h("span", { class: "m-fsf-chip-day" }, dateFormat(loc(), { weekday: "short" }).format(utcDate(s.start.slice(0, 10)))) : null,
        h("span", { class: "m-fsf-chip-time" }, `${time(a)}–${time(b)}`),
        s.rank === 1 ? h("span", { class: "m-fsf-chip-best" }, lb("best")) : s.free < s.total ? h("span", { class: "m-fsf-chip-of" }, lb("freeOf")(s.free, s.total)) : null,
      ];
      return h("li", {
        class: cx("m-fsf-chip", s.rank === 1 && "is-best"),
        onPointerEnter: () => hover.set(s), onPointerLeave: () => hover.set(null),
        onFocusIn: () => hover.set(s), onFocusOut: () => hover.set(null),
      }, h(Chip, { tone: s.free === s.total ? "success" : "warn", selected: () => isPicked(s), onClick: () => pick(s) }, text));
    })) as HTMLElement;
    const mo = untrack(motion);
    if (mo && mo.chips !== false) [...ul.children].forEach((li, i) => void play(li, [{ opacity: 0, transform: "translateY(8px) scale(.9)" }, { opacity: 1, transform: "none" }], { duration: 340, delay: i * 55, easing: "easeOutBack", fill: "backwards" }));
    return ul;
  };

  const durs = props.durations === false ? [] : props.durations ?? [30, 45, 60, 90];
  const bar = h("div", { class: "m-fsf-bar" },
    durs.length ? h(Segmented, {
      class: "m-fsf-durations", size: "sm" as const, indicator: "slide" as const, "aria-label": lb("duration"), value: dur,
      onChange: (v: unknown) => { const m = Number(v); props.onDuration?.(m); if (untrack(get)) set(null); },
      options: () => durs.map((m) => ({ value: m, label: (props.labels?.minutes ?? ((x: number) => unit(x, loc())))(m) })),
    }) : null,
    props.avatars === false ? null : h(AvatarGroup, { class: "m-fsf-avatars", names: () => people().map((a) => ({ name: a.name, src: a.src, color: a.color })), max: 5, size: "sm" }));

  return h("section", { class: () => cx("m-fsf", val(props.class)), "aria-label": () => val(props.label) ?? lb("label"), "data-m-color": () => colorAttr(val(props.color)), id },
    bar,
    // the days are drawn again when the people, the hours, the zone or the locale change; the pick and the length only move parts
    h("div", { class: "m-fsf-days" }, () => { const ds = days(); people(); H0(); H1(); step(); zone(); loc(); return untrack(() => ds.map(dayView)); }),
    h("div", { class: "m-fsf-sugs" }, h("span", { class: "m-fsf-sugs-h", "aria-hidden": "true" }, lb("suggestions")), () => chips()),
    h(LiveStatus, { class: "m-fsf-status", visible: false, as: "div", text: status })) as HTMLElement;
}
