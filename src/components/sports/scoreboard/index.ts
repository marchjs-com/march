// Scoreboard (march/sports): a match as a broadcast shows it. Both crests and names, the score with digits that roll
// when a goal comes in (CountRoll) and a flash on the side that scored; the clock (the minute with added time, or a
// running clock from a kick-off time on the shared second beat), the period and a pulsing "Live"; the scorers under
// each side; optional stat bars (possession, shots…) that fill from the middle. "sm" makes it a one-line ticker.
//
// READ prop home, away, score, status, minute, added, start, period, scorers, stats, size, labels, motion
// DERIVE the clock text, the stat shares, who scored last
// COMPOSE CountRoll (score), Avatar (crest via team.ts), Badge (live / period), Progress (stat bars)
// TIMER second (secondBeat, only with `start` and while live and visible)
// ANIMATE score digits roll, the scoring side flashes (play), stat bars fill
// FORMAT number, percent
// TRANSLATE every text
import "./scoreboard.css";
import { computed, effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages, locale } from "../../../core/i18n.ts";
import { val, cx, uid, type MaybeFn, type ClassProp } from "../../../core/util.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { secondBeat } from "../../../ui/clock.ts";
import { CountRoll } from "../../social/count-roll/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { Progress } from "../../feedback/progress/index.ts";
import { teamOf, crest, shortName, type TeamLike } from "../team.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** Where the match is. @tr Maçın durumu. */
export type MatchStatus = "upcoming" | "live" | "halftime" | "finished" | "postponed";
/** A goal under a side. @tr Bir tarafın altındaki gol. */
export interface Scorer { side: "home" | "away"; player: string; minute: number | string; note?: string | undefined }
/** A stat bar: home and away values. @tr Bir istatistik çubuğu: ev sahibi ve deplasman değerleri. */
export interface MatchStat { label: string; home: number; away: number; unit?: string | undefined }

/** Own texts. @tr Kendi metinler. */
export interface ScoreboardLabels {
  live?: string | undefined;
  halftime?: string | undefined;
  finished?: string | undefined;
  upcoming?: string | undefined;
  postponed?: string | undefined;
  score?: ((home: string, hs: number, away: string, as: number) => string) | undefined;
  stats?: string | undefined;
}

export interface ScoreboardProps {
  /** The home team (a name or `{ id, name, short, color, logo }`). @tr Ev sahibi takım (bir ad ya da `{ id, name, short, color, logo }`). */
  home: MaybeFn<TeamLike>;
  /** The away team. @tr Deplasman takımı. */
  away: MaybeFn<TeamLike>;
  /** The score `[home, away]`. @tr Skor `[ev sahibi, deplasman]`. */
  score?: MaybeFn<readonly [number, number] | undefined>;
  /** "upcoming", "live" (default), "halftime", "finished" or "postponed". @tr "upcoming", "live" (varsayılan), "halftime", "finished" ya da "postponed". */
  status?: MaybeFn<MatchStatus | undefined>;
  /** The match minute ("67"). @tr Maç dakikası ("67"). */
  minute?: MaybeFn<number | undefined>;
  /** Added time of the period ("+3"). @tr Uzatma dakikası ("+3"). */
  added?: MaybeFn<number | undefined>;
  /** Kick-off (epoch ms): the clock runs from it while live, instead of `minute`. @tr Başlama anı (epoch ms): canlıyken saat `minute` yerine buradan işler. */
  start?: MaybeFn<number | undefined>;
  /** The period text ("2nd half", "Q3"). @tr Dönem metni ("2. yarı", "3. çeyrek"). */
  period?: MaybeFn<string | undefined>;
  /** The kick-off time shown before the match ("20:45"). @tr Maç öncesi gösterilen başlama saati ("20:45"). */
  kickoff?: MaybeFn<string | undefined>;
  /** Goals under each side. @tr Her tarafın altındaki goller. */
  scorers?: MaybeFn<readonly Scorer[] | undefined>;
  /** Stat bars. @tr İstatistik çubukları. */
  stats?: MaybeFn<readonly MatchStat[] | undefined>;
  /** "md" (default) or "sm" (one line). @tr "md" (varsayılan) ya da "sm" (tek satır). */
  size?: MaybeFn<"sm" | "md" | undefined>;
  /** Own texts. @tr Kendi metinler. */
  labels?: ScoreboardLabels | undefined;
  /** false / "none": digits change at once, no flash (reduced motion does the same). @tr false / "none": rakamlar hemen değişir, parlama yok (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

/** `<Scoreboard home="Aslanlar" away="Kartallar" score={[2, 1]} minute={67} status="live" />` */
export function Scoreboard(props: ScoreboardProps): Element {
  const L = (): ScoreboardLabels => props.labels ?? {};
  const home = computed(() => teamOf(val(props.home))!), away = computed(() => teamOf(val(props.away))!);
  const score = (): readonly [number, number] => val(props.score) ?? [0, 0];
  const status = (): MatchStatus => val(props.status) ?? "live";
  const tick = secondBeat();
  const clock = computed(() => {
    const st = status();
    if (st === "upcoming") return val(props.kickoff) ?? "";
    if (st === "halftime") return L().halftime ?? t`HT`;
    if (st === "finished") return L().finished ?? t`FT`;
    if (st === "postponed") return L().postponed ?? t`Postponed`;
    const s = val(props.start);
    if (s != null) { tick.beat(); const ms = Math.max(0, Date.now() - s); const m = Math.floor(ms / 60000), sec = Math.floor((ms % 60000) / 1000); return `${m}:${String(sec).padStart(2, "0")}`; }
    const m = val(props.minute), a = val(props.added);
    return m == null ? "" : `${m}'${a ? ` +${a}` : ""}`;
  });
  const sideEls: Record<"home" | "away", HTMLElement | null> = { home: null, away: null };
  let last = untrack(score);
  effect(() => {
    const [a, b] = score();
    const which = a > last[0] ? "home" : b > last[1] ? "away" : null;
    last = [a, b];
    const el = which && sideEls[which];
    if (el && !still(props.motion)) untrack(() => play(el, { transform: ["scale(1)", "scale(1.06)", "none"], filter: ["brightness(1)", "brightness(1.25)", "brightness(1)"] }, { duration: 700, easing: "out" }));
  });
  const scoreText = (): string => { const [a, b] = score(); return L().score?.(home().name, a, away().name, b) ?? t`${home().name} ${a}, ${away().name} ${b}`; };
  const statusWord = (): string => ({ live: L().live ?? t`Live`, halftime: L().halftime ?? t`Half-time`, finished: L().finished ?? t`Full-time`, upcoming: L().upcoming ?? t`Upcoming`, postponed: L().postponed ?? t`Postponed` } as Record<MatchStatus, string>)[status()];
  const scoreId = uid("m-sb");

  const side = (which: "home" | "away"): Element => {
    const tm = (): ReturnType<typeof home> => (which === "home" ? home() : away());
    const el = h("div", { class: cx("m-sb-side", `is-${which}`), style: () => (tm().color ? { "--m-sb-c": `var(--m-${tm().color})` } : {}) },
      () => crest(tm(), val(props.size) === "sm" ? "xs" : "lg"),
      h("span", { class: "m-sb-team" }, h("span", { class: "m-sb-long" }, () => tm().name), h("span", { class: "m-sb-short", "aria-hidden": "true" }, () => shortName(tm())))) as HTMLElement;
    sideEls[which] = el;
    return el;
  };
  const goals = (which: "home" | "away"): unknown => () => {
    const list = (val(props.scorers) ?? []).filter((s) => s.side === which);
    return list.length ? h("ul", { class: cx("m-sb-scorers", `is-${which}`) }, ...list.map((s) => h("li", {}, `${s.player} ${typeof s.minute === "number" ? `${s.minute}'` : s.minute}${s.note ? ` (${s.note})` : ""}`))) : null;
  };
  const statRow = (s: MatchStat): Element => {
    const sum = s.home + s.away || 1, fmt = (v: number): string => `${new Intl.NumberFormat(locale()).format(v)}${s.unit ?? ""}`;
    return h("li", { class: "m-sb-stat" },
      h("span", { class: "m-sb-stat-v" }, fmt(s.home)), h("span", { class: "m-sb-stat-l" }, s.label), h("span", { class: "m-sb-stat-v" }, fmt(s.away)),
      h("div", { class: "m-sb-bars", "aria-hidden": "true" },
        h(Progress, { class: "m-sb-bar is-home", size: "sm", value: (s.home / sum) * 100, max: 100, decorative: true, smooth: !still(props.motion) }),
        h(Progress, { class: "m-sb-bar is-away", size: "sm", value: (s.away / sum) * 100, max: 100, decorative: true, smooth: !still(props.motion) }))) as Element;
  };

  const root = h("section", { class: () => cx("m-sb", `is-${status()}`, `is-${val(props.size) ?? "md"}`, val(props.class)), "aria-labelledby": scoreId },
    h("div", { class: "m-sb-main" },
      side("home"),
      h("div", { class: "m-sb-mid" },
        h("div", { class: "m-sb-score", id: scoreId, role: "status", "aria-label": scoreText },
          () => (status() === "upcoming" ? null : h(CountRoll, { class: "m-sb-num", value: () => score()[0], format: "full", get roll() { return !still(props.motion); } })),
          h("span", { class: "m-sb-dash", "aria-hidden": "true" }, () => (status() === "upcoming" ? "vs" : "–")),
          () => (status() === "upcoming" ? null : h(CountRoll, { class: "m-sb-num", value: () => score()[1], format: "full", get roll() { return !still(props.motion); } }))),
        h("div", { class: "m-sb-clock" },
          () => (status() === "live" ? h(Badge, { class: "m-sb-live", tone: "danger", size: "xs", dot: true, pulse: !still(props.motion) }, () => L().live ?? t`Live`) : h(Badge, { size: "xs", tone: "neutral" }, statusWord)),
          h("span", { class: "m-sb-time" }, clock),
          () => (val(props.period) ? h("span", { class: "m-sb-period" }, () => val(props.period)) : null))),
      side("away")),
    () => (val(props.size) === "sm" ? null : h("div", { class: "m-sb-goals" }, goals("home"), goals("away"))),
    () => (val(props.size) === "sm" || !val(props.stats)?.length ? null : h("ul", { class: "m-sb-stats", "aria-label": L().stats ?? t`Match stats` }, ...(val(props.stats) ?? []).map(statRow)))) as HTMLElement;
  if (val(props.start) != null) tick.watch(root);
  return root;
}
