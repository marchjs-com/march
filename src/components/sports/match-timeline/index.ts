// MatchTimeline (march/sports): what happened in a match, minute by minute. A strip across the top shows the whole match
// (0 – 90 + added) with a mark for every goal and card; below it the events stand on a centre line, home events on the
// start side and away events on the end side: goals (own goals and penalties named), yellow and red cards drawn as
// cards, substitutions (in and out), VAR checks, notes such as half-time in the middle. A filter keeps all, goals or
// cards; newest first or oldest first; a new live event slides in (animateList).
//
// READ prop events, home, away, length, order (bind), filter (bind), labels, motion
// STATE order, filter (local when not bound)
// DERIVE the shown events, the strip marks, the running score after each goal
// COMPOSE Segmented (filter), Avatar (crests via team.ts)
// ANIMATE new events slide in (animateList), unless still(motion)
// TRANSLATE every text
import "./match-timeline.css";
import { computed, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { For } from "../../../dom/for.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp } from "../../../core/util.ts";
import { model, live } from "../../../forms/util.ts";
import { animateList } from "../../../motion/list.ts";
import { still } from "../../../motion/engine/parts.ts";
import { defineIcon, svgIcon, type IconDef } from "../../../icons/svg.ts";
import { monitor } from "../../../icons/glyphs/monitor.ts";
import { flag } from "../../../icons/glyphs/flag.ts";
import { repeat } from "../../../icons/glyphs/repeat.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { teamOf, crest, type TeamLike } from "../team.ts";
import tr from "./tr.ts";

messages("tr", tr);

const ball: IconDef = defineIcon("sport-ball", ["o:12,12,9", "M12 7l3.5 2.5-1.3 4h-4.4l-1.3-4z", "M12 3v4", "M20.6 9.5l-5.1 0", "M3.4 9.5l5.1 0", "M16.8 19.4l-2.6-5.4", "M7.2 19.4l2.6-5.4"]);

/** What happened. @tr Ne oldu. */
export type MatchEventType = "goal" | "own-goal" | "penalty" | "missed-penalty" | "yellow" | "second-yellow" | "red" | "sub" | "var" | "chance" | "note";
/** One event of the match. @tr Maçın bir olayı. */
export interface MatchEvent {
  id?: string | undefined;
  minute: number;
  added?: number | undefined;
  type: MatchEventType;
  /** "home", "away" or none (a note in the middle). */
  side?: "home" | "away" | undefined;
  player?: string | undefined;
  /** Assist for a goal; the player who went off for a substitution; the text of a note. */
  detail?: string | undefined;
}

/** Own texts. @tr Kendi metinler. */
export interface MatchTimelineLabels {
  label?: string | undefined;
  strip?: string | undefined;
  filter?: string | undefined;
  all?: string | undefined;
  goals?: string | undefined;
  cards?: string | undefined;
  newest?: string | undefined;
  oldest?: string | undefined;
  type?: Partial<Record<MatchEventType, string>> | undefined;
  assist?: ((name: string) => string) | undefined;
  off?: ((name: string) => string) | undefined;
}

export interface MatchTimelineProps {
  /** The events (any order). @tr Olaylar (herhangi bir sırada). */
  events: MaybeFn<readonly MatchEvent[]>;
  /** The home team. @tr Ev sahibi takım. */
  home?: MaybeFn<TeamLike | undefined>;
  /** The away team. @tr Deplasman takımı. */
  away?: MaybeFn<TeamLike | undefined>;
  /** Minutes of the match for the strip (default 90; 120 with extra time). @tr Şerit için maç dakikası (varsayılan 90; uzatmalarla 120). */
  length?: MaybeFn<number | undefined>;
  /** "desc" (default: newest on top) or "asc"; `bind:order`. @tr "desc" (varsayılan: en yeni üstte) ya da "asc"; `bind:order`. */
  order?: MaybeFn<"asc" | "desc" | undefined>;
  /** Writes the order back (`bind:order`). @tr Sırayı geri yazar (`bind:order`). */
  setOrder?: ((v: "asc" | "desc") => void) | undefined;
  /** "all" (default), "goals" or "cards"; `bind:filter`. @tr "all" (varsayılan), "goals" ya da "cards"; `bind:filter`. */
  filter?: MaybeFn<"all" | "goals" | "cards" | undefined>;
  /** Writes the filter back (`bind:filter`). @tr Süzgeci geri yazar (`bind:filter`). */
  setFilter?: ((v: "all" | "goals" | "cards") => void) | undefined;
  /** The filter and order switches (default true). @tr Süzgeç ve sıra anahtarları (varsayılan true). */
  controls?: MaybeFn<boolean | undefined>;
  /** The match strip (default true). @tr Maç şeridi (varsayılan true). */
  strip?: MaybeFn<boolean | undefined>;
  /** Own texts. @tr Kendi metinler. */
  labels?: MatchTimelineLabels | undefined;
  /** false / "none": new events appear without sliding (reduced motion does the same). @tr false / "none": yeni olaylar kaymadan gelir (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

const GOALS = new Set<MatchEventType>(["goal", "own-goal", "penalty"]);
const CARDS = new Set<MatchEventType>(["yellow", "second-yellow", "red"]);
const time = (e: MatchEvent): number => e.minute + (e.added ?? 0) / 100;

/** The score after each goal, in match order: own goals count for the other side. @tr Her golden sonraki skor, maç sırasıyla: kendi kalesine goller diğer tarafa sayılır. */
export function runningScore(events: readonly MatchEvent[]): Map<MatchEvent, [number, number]> {
  const out = new Map<MatchEvent, [number, number]>();
  let a = 0, b = 0;
  for (const e of [...events].sort((x, y) => time(x) - time(y))) {
    if (!GOALS.has(e.type) || !e.side) continue;
    const home = e.type === "own-goal" ? e.side === "away" : e.side === "home";
    if (home) a++; else b++;
    out.set(e, [a, b]);
  }
  return out;
}

/** `<MatchTimeline events={events} home="Aslanlar" away="Kartallar" />` */
export function MatchTimeline(props: MatchTimelineProps): Element {
  const L = (): MatchTimelineLabels => props.labels ?? {};
  const [order, setOrder] = model<"asc" | "desc">(props, "desc", "order");
  const [filter, setFilter] = model<"all" | "goals" | "cards">(props, "all", "filter");
  const all = (): readonly MatchEvent[] => val(props.events) ?? [];
  const scores = computed(() => runningScore(all()));
  const shown = computed(() => {
    const f = filter();
    const list = all().filter((e) => f === "all" || (f === "goals" ? GOALS.has(e.type) : CARDS.has(e.type)));
    return [...list].sort((x, y) => (order() === "asc" ? time(x) - time(y) : time(y) - time(x)));
  });
  const length = (): number => val(props.length) ?? 90;
  const typeName = (ty: MatchEventType): string => L().type?.[ty] ?? ({
    goal: t`Goal`, "own-goal": t`Own goal`, penalty: t`Penalty goal`, "missed-penalty": t`Missed penalty`, yellow: t`Yellow card`, "second-yellow": t`Second yellow`,
    red: t`Red card`, sub: t`Substitution`, var: t`VAR check`, chance: t`Big chance`, note: t`Note`,
  } as Record<MatchEventType, string>)[ty];
  const minuteText = (e: MatchEvent): string => `${e.minute}'${e.added ? `+${e.added}` : ""}`;
  const keyOf = (e: MatchEvent): string => e.id ?? `${e.minute}-${e.added ?? 0}-${e.type}-${e.side ?? ""}-${e.player ?? e.detail ?? ""}`;
  const mark = (ty: MatchEventType): Element => {
    if (CARDS.has(ty)) return h("span", { class: cx("m-mtl-card", ty === "yellow" ? "is-yellow" : ty === "red" ? "is-red" : "is-second"), "aria-hidden": "true" }) as Element;
    const icon = ty === "sub" ? repeat : ty === "var" ? monitor : ty === "note" ? flag : ball;
    return h("span", { class: cx("m-mtl-glyph", `is-${ty}`), "aria-hidden": "true" }, svgIcon(icon, "m-svg")) as Element;
  };

  const row = (ev: () => MatchEvent): Element => {
    const e = ev();
    const sc = scores().get(e);
    const body = h("div", { class: "m-mtl-body" },
      mark(e.type),
      h("div", { class: "m-mtl-text" },
        h("span", { class: "m-mtl-player" }, e.type === "note" ? e.detail ?? typeName("note") : e.player ?? typeName(e.type)),
        h("span", { class: "m-mtl-what" }, [
          e.type === "note" ? "" : typeName(e.type),
          sc ? ` · ${sc[0]}–${sc[1]}` : "",
          e.detail && e.type !== "note" ? ` · ${e.type === "sub" ? L().off?.(e.detail) ?? t`off: ${e.detail}` : GOALS.has(e.type) ? L().assist?.(e.detail) ?? t`assist: ${e.detail}` : e.detail}` : "",
        ].join(""))));
    return h("li", { class: cx("m-mtl-row", e.side ? `is-${e.side}` : "is-mid", GOALS.has(e.type) && "is-goal", CARDS.has(e.type) && "is-cardrow") },
      h("span", { class: "m-mtl-start" }, e.side === "home" ? body : null),
      h("span", { class: "m-mtl-min" }, minuteText(e)),
      h("span", { class: "m-mtl-end" }, e.side === "away" ? body : e.side ? null : body)) as Element;
  };
  const list = h("ol", { class: "m-mtl-list", "aria-label": () => L().label ?? t`Match events` }, h(For, { each: shown, key: keyOf, children: row })) as HTMLElement;
  if (!still(props.motion)) onCleanup(animateList(list, { enter: "rise", exit: "fade", duration: 360 }));
  const team = (s: "home" | "away"): unknown => () => { const tm = teamOf(val(s === "home" ? props.home : props.away)); return tm ? h("span", { class: cx("m-mtl-team", `is-${s}`) }, crest(tm, "xs"), tm.name) : null; };

  return h("section", { class: () => cx("m-mtl", val(props.class)) },
    () => (val(props.strip) === false ? null : h("div", { class: "m-mtl-strip", role: "img", "aria-label": () => L().strip ?? t`Goals and cards over the match` },
      h("span", { class: "m-mtl-half", "aria-hidden": "true" }),
      ...all().filter((e) => GOALS.has(e.type) || CARDS.has(e.type)).map((e) => h("span", {
        class: cx("m-mtl-tick", e.side && `is-${e.side}`, GOALS.has(e.type) ? "is-goal" : e.type === "yellow" ? "is-yellow" : "is-red"),
        style: { insetInlineStart: `${Math.min(100, (Math.min(e.minute, length()) / length()) * 100)}%` }, title: `${minuteText(e)} ${typeName(e.type)}${e.player ? ` · ${e.player}` : ""}`,
      })))),
    h("div", { class: "m-mtl-head" }, team("home"),
      () => (val(props.controls) === false ? null : h("div", { class: "m-mtl-controls" },
        h(Segmented, { size: "sm" as const, "aria-label": L().filter ?? t`Show`, value: live(filter), onChange: (v: "all" | "goals" | "cards" | null) => { if (v) setFilter(v); },
          get options() { return [{ value: "all", label: L().all ?? t`All` }, { value: "goals", label: L().goals ?? t`Goals` }, { value: "cards", label: L().cards ?? t`Cards` }]; } }),
        h(Segmented, { size: "sm" as const, "aria-label": t`Order`, value: live(order), onChange: (v: "asc" | "desc" | null) => { if (v) setOrder(v); },
          get options() { return [{ value: "desc", label: L().newest ?? t`Newest` }, { value: "asc", label: L().oldest ?? t`Oldest` }]; } }))),
      team("away")),
    list) as Element;
}
