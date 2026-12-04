// TimeTracker (march/time): track time on tasks and projects. A bar on top (what you work on, the project, the live
// elapsed time, Start / Stop), the week as seven bars, and the entries grouped by day with their totals; every entry's
// description, start and end are edited in place, entries are added by hand and deleted with an undo toast. The data is
// plain JSON (`bind:entries`, epoch ms) so the app keeps it where it wants.
import "./time-tracker.css";
import { signal, computed, effect, onCleanup, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { For } from "../../../dom/for.ts";
import { t, locale, messages } from "../../../core/i18n.ts";
import tr from "./tr.ts";

messages("tr", tr);
import { later, val, cx, setStyle, type MaybeFn, type ClassProp, type Handler } from "../../../ui/util.ts";
import { model, live } from "../../../forms/util.ts";
import { formatDuration } from "../../../ui/format.ts";
import { isoOf, pad2, addDays, startOfWeek, firstDayOf, formatIso, weekdayNames, daysFrom, type IsoDate } from "../../../core/date.ts";
import { play, type PlayFrames } from "../../../motion/play.ts";
import { still, motionPreset } from "../../../motion/engine/parts.ts";
import type { ColorToken } from "../../../theme/colors.ts";
import { TextInput } from "../../forms/text-input/index.ts";
import { TimeInput } from "../../forms/time-input/index.ts";
import { ChoicePicker } from "../../forms/choice-picker/index.ts";
import { Button } from "../../actions/button/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { StatusDot } from "../../feedback/status-dot/index.ts";
import { LiveStatus } from "../../feedback/live-status/index.ts";
import { Empty } from "../../feedback/empty/index.ts";
import { toast } from "../../overlays/toast/index.ts";
import { play as playIcon } from "../../../icons/glyphs/play.ts";
import { plus } from "../../../icons/glyphs/plus.ts";
import { trash } from "../../../icons/glyphs/trash.ts";
import { defineIcon } from "../../../icons/svg.ts";

const stopIcon = /* @__PURE__ */ defineIcon("stop", ["M7 7h10v10H7z"]);

/** One tracked stretch of time (plain JSON). `end: null` while it runs. */
export interface TimeEntry {
  id: string;
  description: string;
  /** Id of a project in `projects`. */
  project?: string | null | undefined;
  /** Epoch ms. */
  start: number;
  /** Epoch ms; `null` while it runs. */
  end: number | null;
}
/** A project entries belong to. */
export interface TimeProject {
  id: string;
  name: string;
  /** Theme colour token of its dot (default "cat-1"…). */
  color?: ColorToken | undefined;
}
/** Texts of a TimeTracker (each a string or an accessor; defaults are translated). */
export interface TimeTrackerLabels {
  placeholder?: MaybeFn<string | undefined>;
  description?: MaybeFn<string | undefined>;
  project?: MaybeFn<string | undefined>;
  noProject?: MaybeFn<string | undefined>;
  start?: MaybeFn<string | undefined>;
  stop?: MaybeFn<string | undefined>;
  add?: MaybeFn<string | undefined>;
  delete?: MaybeFn<string | undefined>;
  deleted?: MaybeFn<string | undefined>;
  undo?: MaybeFn<string | undefined>;
  startTime?: MaybeFn<string | undefined>;
  endTime?: MaybeFn<string | undefined>;
  week?: MaybeFn<string | undefined>;
  today?: MaybeFn<string | undefined>;
  yesterday?: MaybeFn<string | undefined>;
  empty?: MaybeFn<string | undefined>;
  elapsed?: MaybeFn<string | undefined>;
}
/** The motion of a TimeTracker: each part on, off or your own keyframes. */
export interface TimeTrackerMotion {
  /** A new entry row comes in (default: rises). */
  enter?: boolean | PlayFrames | undefined;
  /** The week bars grow to a new total. */
  bars?: boolean | undefined;
}

export interface TimeTrackerProps {
  /** The entries (`bind:entries`): plain JSON, epoch ms. @tr Kayıtlar (`bind:entries`): düz JSON, epoch ms. */
  entries?: TimeEntry[] | undefined;
  /** Writes the entries back (set by `bind:entries`). @tr Kayıtları geri yazar (`bind:entries` bunu verir). */
  setEntries?: ((v: TimeEntry[]) => void) | undefined;
  /** Called with the new list on every change. @tr Her değişiklikte yeni listeyle çağrılır. */
  onChange?: Handler<[entries: TimeEntry[]]> | undefined;
  /** Projects to pick from; the colour token is the dot's. @tr Seçilecek projeler; renk belirteci noktanın rengidir. */
  projects?: MaybeFn<readonly TimeProject[] | undefined>;
  /** The project the next entry starts with (default: none). @tr Sonraki kaydın başlayacağı proje (varsayılan: yok). */
  project?: string | null | undefined;
  /** The week bars: `false` hides them. @tr Hafta çubukları: `false` gizler. */
  week?: boolean | undefined;
  /** First day of the week, 0 = Sunday (default: from the locale). @tr Haftanın ilk günü, 0 = Pazar (varsayılan: dile göre). */
  firstDay?: number | undefined;
  /** The "Add entry" button for a manual entry: `false` hides it. @tr Elle kayıt için "Kayıt ekle" düğmesi: `false` gizler. */
  manual?: boolean | undefined;
  /** Length of a manual entry in minutes (default 30, ending now). @tr Elle eklenen kaydın süresi, dakika (varsayılan 30, şimdi biter). */
  manualMinutes?: number | undefined;
  /** Delete shows an undo toast (default true); `false` deletes at once. @tr Silme geri al bildirimi gösterir (varsayılan true); `false` hemen siler. */
  undo?: boolean | undefined;
  /** Makes the id of a new entry (default: time + random, base 36). @tr Yeni kaydın id'sini üretir (varsayılan: zaman + rastgele, 36 tabanında). */
  newId?: (() => string) | undefined;
  /** Texts and accessible names (see TimeTrackerLabels). @tr Metinler ve erişilebilir adlar (bkz. TimeTrackerLabels). */
  labels?: TimeTrackerLabels | undefined;
  /** Motion: `false` none; or `{ enter, bars }`, each on, off or your own keyframes. Reduced motion: none. @tr Hareket: `false` yok; ya da `{ enter, bars }`, her biri açık, kapalı ya da kendi keyframe'lerin. Azaltılmış harekette yok. */
  motion?: MaybeFn<boolean | TimeTrackerMotion | undefined>;
  /** Tracking started (the new running entry). @tr Takip başladı (yeni çalışan kayıt). */
  onStart?: Handler<[entry: TimeEntry]> | undefined;
  /** Tracking stopped (the finished entry). @tr Takip durdu (biten kayıt). */
  onStop?: Handler<[entry: TimeEntry]> | undefined;
  /** An entry was deleted (before an undo). @tr Bir kayıt silindi (geri almadan önce). */
  onDelete?: Handler<[entry: TimeEntry]> | undefined;
  /** Extra class on the root. @tr Köke eklenen sınıf. */
  class?: ClassProp;
}

const dayOf = (ms: number): IsoDate => { const d = new Date(ms); return isoOf(d.getFullYear(), d.getMonth() + 1, d.getDate()); };
const hhmm = (ms: number): string => { const d = new Date(ms); return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
/** The same day as `ms`, at "HH:MM" local time. */
const atTime = (ms: number, v: string): number => { const [hh, mm] = v.split(":").map(Number); const d = new Date(ms); d.setHours(hh ?? 0, mm ?? 0, 0, 0); return d.getTime(); };
/** "1:05:09", "05:09" (formatDuration below an hour). */
const clock = (ms: number): string => { const hr = Math.floor(Math.max(0, ms) / 3600000); return hr ? `${hr}:${formatDuration(ms - hr * 3600000, { pad: true })}` : formatDuration(ms, { pad: true }); };
/** "2 h 10 min" for the week bars. */
const words = (ms: number): string => { const m = Math.floor(ms / 60000), hr = Math.floor(m / 60); return hr ? t`${hr} h ${m % 60} min` : t`${m} min`; };
const CATS: ColorToken[] = ["cat-1", "cat-2", "cat-3", "cat-4", "cat-5", "cat-6", "cat-7", "cat-8"];

/** `<TimeTracker bind:entries={$entries} projects={[{ id: "hadi", name: "HADİ", color: "brand-orange" }]} />` */
export function TimeTracker(props: TimeTrackerProps): Element {
  const L = props.labels ?? {};
  const lab = (k: keyof TimeTrackerLabels, def: () => string): string => val(L[k]) ?? def();
  const [entries, setEntries] = model<TimeEntry[]>(props, [], "entries");
  const M = (): TimeTrackerMotion | false => { const m = val(props.motion); return m === false || still(m as never) ? false : m === true || m == null ? {} : m; };
  const part = <K extends keyof TimeTrackerMotion>(k: K): TimeTrackerMotion[K] | false => { const m = M(); return m ? (m[k] ?? true) : false; };
  const projects = computed(() => val(props.projects) ?? []);
  const projectOf = (id: string | null | undefined): TimeProject | undefined => (id ? projects().find((p) => p.id === id) : undefined);
  const colorOf = (id: string | null | undefined): ColorToken | null => {
    const p = projectOf(id);
    return p ? p.color ?? CATS[projects().indexOf(p) % CATS.length]! : null;
  };

  const now = signal(Date.now());
  const running = computed(() => entries().find((e) => e.end == null) ?? null);
  const draft = signal("");
  const draftProject = signal<string>(untrack(() => props.project) ?? "");
  const said = signal("");
  const spent = (e: TimeEntry): number => Math.max(0, (e.end ?? now()) - e.start);

  // the clock ticks once a second while an entry runs
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stopTick = (): void => { clearTimeout(timer); timer = undefined; };
  onCleanup(stopTick);
  const tick = (): void => { const n = Date.now(); now.set(n); timer = later(tick, 1000 - (n % 1000)); };
  effect(() => { const on = !!running(); untrack(() => { stopTick(); if (on) { now.set(Date.now()); timer = later(tick, 1000 - (Date.now() % 1000)); } }); });

  const id = (): string => props.newId?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const write = (list: TimeEntry[]): void => setEntries(list);
  const patch = (eid: string, change: Partial<TimeEntry>): void => write(untrack(entries).map((e) => (e.id === eid ? { ...e, ...change } : e)));
  const stop = (): void => {
    const r = untrack(running);
    if (!r) return;
    const done = { ...r, end: Math.max(r.start, Date.now()) };
    write(untrack(entries).map((e) => (e.id === r.id ? done : e)));
    draft.set("");
    said.set(t`Stopped: ${clock(done.end - done.start)}`);
    props.onStop?.(done);
  };
  const start = (): void => {
    stop();
    const e: TimeEntry = { id: id(), description: draft.peek().trim(), project: draftProject.peek() || null, start: Date.now(), end: null };
    write([e, ...untrack(entries)]);
    said.set(t`Tracking started`);
    props.onStart?.(e);
  };
  const add = (): void => {
    const end = Date.now(), mins = props.manualMinutes ?? 30;
    const e: TimeEntry = { id: id(), description: "", project: draftProject.peek() || null, start: end - mins * 60000, end };
    write([...untrack(entries), e]);
    queueMicrotask(() => root.querySelector<HTMLInputElement>(`[data-entry="${e.id}"] .m-time-tracker-desc input, [data-entry="${e.id}"] input.m-time-tracker-desc`)?.focus());
  };
  const remove = (e: TimeEntry): void => {
    write(untrack(entries).filter((x) => x.id !== e.id));
    props.onDelete?.(e);
    const msg = lab("deleted", () => t`Entry deleted`);
    said.set(msg);
    if (props.undo !== false) toast(msg, { kind: "info", action: { label: lab("undo", () => t`Undo`), run: () => { if (!untrack(entries).some((x) => x.id === e.id)) write([...untrack(entries), e]); } } });
  };

  const todayIso = computed(() => dayOf(now())); // changes once a day, not every second
  // days, newest first; inside a day the newest entry first
  const days = computed(() => {
    const by = new Map<IsoDate, TimeEntry[]>();
    for (const e of entries()) { const d = dayOf(e.start); (by.get(d) ?? by.set(d, []).get(d)!).push(e); }
    return [...by.keys()].sort().reverse().map((d) => ({ day: d, list: by.get(d)!.slice().sort((a, b) => b.start - a.start) }));
  });
  const dayTotal = (d: IsoDate): number => entries().reduce((n, e) => n + (dayOf(e.start) === d ? spent(e) : 0), 0);
  const dayName = (d: IsoDate): string => {
    const today = todayIso();
    if (d === today) return lab("today", () => t`Today`);
    if (d === addDays(today, -1)) return lab("yesterday", () => t`Yesterday`);
    return formatIso(d, locale(), { weekday: "long", day: "numeric", month: "long" });
  };
  const first = (): number => props.firstDay ?? firstDayOf(locale());
  const week = computed(() => daysFrom(startOfWeek(todayIso(), first()), 7));

  // the bar on top
  const projectOptions = (): unknown[] => [{ value: "", label: lab("noProject", () => t`No project`) },
    ...projects().map((p) => ({ value: p.id, label: p.name, icon: h(StatusDot, { size: "sm", "data-m-color": colorOf(p.id) }) }))];
  const desc = computed(() => { const r = running(); return r ? r.description : draft(); });
  const bar = h("div", { class: () => cx("m-time-tracker-bar", running() && "is-running"), "data-m-color": () => colorOf(running()?.project ?? draftProject()) },
    h("div", { class: "m-time-tracker-what" },
      h(TextInput, { class: "m-time-tracker-input", value: live(() => desc()), "aria-label": live(() => lab("description", () => t`Description`)),
        placeholder: live(() => lab("placeholder", () => t`What are you working on?`)),
        setValue: (v: string) => { const r = untrack(running); if (r) patch(r.id, { description: v }); else draft.set(v); },
        onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter" && !untrack(running)) { e.preventDefault(); start(); } } })),
    () => (projects().length ? h("div", { class: "m-time-tracker-project" },
      h(ChoicePicker, { options: projectOptions, "aria-label": live(() => lab("project", () => t`Project`)),
        value: live(() => running()?.project ?? draftProject()),
        onChange: (v: unknown) => { const r = untrack(running); if (r) patch(r.id, { project: (v as string) || null }); draftProject.set((v as string) ?? ""); } })) : null),
    h("span", { class: "m-time-tracker-elapsed", role: "timer", "aria-live": "off", "aria-label": () => `${lab("elapsed", () => t`Elapsed`)}: ${clock(running() ? spent(running()!) : 0)}` },
      () => clock(running() ? spent(running()!) : 0)),
    h(Button, { class: "m-time-tracker-go", variant: () => (running() ? "danger" : "primary"), shape: "pill", icon: () => (running() ? stopIcon : playIcon),
      onClick: () => (untrack(running) ? stop() : start()) }, () => (running() ? lab("stop", () => t`Stop`) : lab("start", () => t`Start`))));

  // the week: one bar per day, the height is the day's share of the busiest day
  const weekBox = props.week === false ? null : h("section", { class: "m-time-tracker-week", "aria-label": () => lab("week", () => t`This week`) },
    h("header", { class: "m-time-tracker-week-head" },
      h("span", { class: "m-time-tracker-week-title" }, () => lab("week", () => t`This week`)),
      h("strong", { class: "m-time-tracker-week-total" }, () => clock(week().reduce((n, d) => n + dayTotal(d), 0)))),
    h("div", { class: "m-time-tracker-bars", role: "list" }, () => {
      const names = weekdayNames(locale(), first(), "short");
      return week().map((d, i) => {
        const fill = h("span", { class: "m-time-tracker-fill" }) as HTMLElement;
        let was = -1;
        effect(() => {
          const max = Math.max(3600000, ...week().map(dayTotal)), k = dayTotal(d) / max;
          untrack(() => {
            setStyle(fill, { transform: `scaleY(${k.toFixed(4)})` });
            if (was >= 0 && Math.abs(k - was) > 0.02 && part("bars")) play(fill, { transform: [`scaleY(${was.toFixed(4)})`, `scaleY(${k.toFixed(4)})`] }, { duration: 480, easing: "expo", fill: "none" });
            was = k;
          });
        });
        return h("div", { role: "listitem", class: () => cx("m-time-tracker-day", d === todayIso() && "is-today"), "aria-label": () => `${names[i]}: ${words(dayTotal(d))}` },
          h("span", { class: "m-time-tracker-track", "aria-hidden": "true" }, fill),
          h("span", { class: "m-time-tracker-dayname", "aria-hidden": "true" }, names[i]));
      });
    }));

  // the entries by day
  let ready = false;
  const row = (e: () => TimeEntry): Element => {
    const el = h("li", { class: () => cx("m-time-tracker-entry", e().end == null && "is-running"), "data-entry": () => e().id, "data-m-color": () => colorOf(e().project) },
      h(StatusDot, { class: "m-time-tracker-dot", size: "sm", tone: () => (colorOf(e().project) ? "primary" : "neutral"), pulse: () => (e().end == null ? "ring" : false),
        label: () => projectOf(e().project)?.name ?? lab("noProject", () => t`No project`) }),
      h(TextInput, { class: "m-time-tracker-desc", value: live(() => e().description), "aria-label": live(() => lab("description", () => t`Description`)),
        placeholder: live(() => lab("placeholder", () => t`What are you working on?`)), setValue: (v: string) => patch(e().id, { description: v }) }),
      h("span", { class: "m-time-tracker-times" },
        h(TimeInput, { class: "m-time-tracker-from", value: live(() => hhmm(e().start)), "aria-label": live(() => lab("startTime", () => t`Start time`)),
          onChange: (v: unknown) => { if (typeof v === "string" && v) { const s = atTime(e().start, v); patch(e().id, { start: e().end != null ? Math.min(s, e().end!) : Math.min(s, Date.now()) }); } } }),
        h("span", { class: "m-time-tracker-dash", "aria-hidden": "true" }, "–"),
        () => (e().end == null ? h("span", { class: "m-time-tracker-now" }, () => hhmm(now()))
          : h(TimeInput, { class: "m-time-tracker-to", value: live(() => hhmm(e().end ?? now())), "aria-label": live(() => lab("endTime", () => t`End time`)),
            onChange: (v: unknown) => { if (typeof v === "string" && v) { let s = atTime(e().start, v); if (s < e().start) s += 86400000; patch(e().id, { end: s }); } } }))),
      h("span", { class: "m-time-tracker-spent" }, () => clock(spent(e()))),
      h(IconButton, { class: "m-time-tracker-delete", icon: trash, size: "sm", label: () => lab("delete", () => t`Delete entry`), onClick: () => remove(e()) })) as HTMLElement;
    const f = ready && part("enter");
    if (f) queueMicrotask(() => play(el, f === true ? motionPreset("rise") : f, { duration: 360, easing: "expo", fill: "none" }));
    return el;
  };
  const list = h("div", { class: "m-time-tracker-days" },
    h(For<{ day: IsoDate; list: TimeEntry[] }>, { each: days, key: "day", fallback: h(Empty, { size: "sm", title: () => lab("empty", () => t`No entries yet`) }),
      children: (g) => h("section", { class: "m-time-tracker-group", "aria-label": () => dayName(g().day) },
        h("header", { class: "m-time-tracker-group-head" },
          h("span", { class: "m-time-tracker-group-day" }, () => dayName(g().day)),
          h("strong", { class: "m-time-tracker-group-total" }, () => clock(dayTotal(g().day)))),
        h("ul", { class: "m-time-tracker-entries", role: "list" }, h(For<TimeEntry>, { each: () => g().list, key: "id", children: (e) => row(e) }))) }));
  queueMicrotask(() => { ready = true; });

  const root = h("div", { class: () => cx("m-time-tracker", val(props.class)) },
    bar, weekBox,
    props.manual === false ? null : h("div", { class: "m-time-tracker-actions" },
      h(Button, { class: "m-time-tracker-add", variant: "ghost", size: "sm", icon: plus, onClick: add }, () => lab("add", () => t`Add entry`))),
    list,
    h(LiveStatus, { visible: false, text: () => said() })) as HTMLElement;
  return root;
}
