// TournamentBracket (march/sports): a knockout bracket. Rounds stand as columns (Round of 16 → Final); each match is a
// card with the two teams (crest, name, score), the winner in bold and the loser faded, a live match marked; lines join
// every pair to the match they feed. Pointing at a team lights its road through the rounds; a press on a match calls
// onMatch. `bracketFrom(teams)` builds the empty rounds of a single elimination (byes for a non-power of two). A new
// winner pops into the next round. The bracket scrolls sideways on a phone.
//
// READ prop rounds, onMatch, highlight (bind), labels, motion
// STATE the team in focus (hover / focus, local when not bound)
// DERIVE each team's road (the matches it played)
// COMPOSE Avatar (crest via team.ts), Badge (live)
// ANIMATE a newly decided slot pops (play)
// EMIT onMatch
// TRANSLATE round names, every text
import "./tournament-bracket.css";
import { computed } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { model } from "../../../forms/util.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { Badge } from "../../data/badge/index.ts";
import { Avatar } from "../../social/avatar/index.ts";
import { teamOf, crest, type Team, type TeamLike } from "../team.ts";
import tr from "./tr.ts";

messages("tr", tr);

export { teamOf, shortName, type Team, type TeamLike } from "../team.ts";

/** One side of a match. @tr Bir maçın bir tarafı. */
export interface BracketSide { team?: TeamLike | null | undefined; score?: number | string | null | undefined }
/** One match. @tr Bir maç. */
export interface BracketMatch { id: string; a: BracketSide; b: BracketSide; winner?: "a" | "b" | null | undefined; status?: "upcoming" | "live" | "done" | undefined; time?: string | undefined }
/** One round. @tr Bir tur. */
export interface BracketRound { name?: string | undefined; matches: readonly BracketMatch[] }

/** Own texts. @tr Kendi metinler. */
export interface TournamentBracketLabels {
  label?: string | undefined;
  live?: string | undefined;
  tbd?: string | undefined;
  bye?: string | undefined;
  final?: string | undefined;
  semi?: string | undefined;
  quarter?: string | undefined;
  roundOf?: ((n: number) => string) | undefined;
  match?: ((a: string, b: string) => string) | undefined;
}

export interface TournamentBracketProps {
  /** The rounds, first to final. @tr İlkten finale turlar. */
  rounds: MaybeFn<readonly BracketRound[]>;
  /** Called with a pressed match. @tr Basılan maçla çağrılır. */
  onMatch?: Handler<[match: BracketMatch, round: number]> | undefined;
  /** The team whose road is lit (its id); `bind:highlight`. @tr Yolu ışıklanan takım (kimliği); `bind:highlight`. */
  highlight?: MaybeFn<string | null | undefined>;
  /** Writes the lit team back (`bind:highlight`). @tr Işıklanan takımı geri yazar (`bind:highlight`). */
  setHighlight?: ((v: string | null) => void) | undefined;
  /** Own texts. @tr Kendi metinler. */
  labels?: TournamentBracketLabels | undefined;
  /** false / "none": winners appear without the pop (reduced motion does the same). @tr false / "none": kazananlar animasyonsuz gelir (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

/** The empty rounds of a single elimination for these teams (seeded in order, byes to the top seeds when the count is not a power of two). @tr Bu takımlar için tek eleme turlarının boş hâli (sırayla tohumlanır; sayı ikinin kuvveti değilse üst tohumlara bay). */
export function bracketFrom(teams: readonly TeamLike[]): BracketRound[] {
  const n = Math.max(2, 2 ** Math.ceil(Math.log2(Math.max(2, teams.length))));
  // standard seeding: 1 v n, n/2 v n/2+1 … placed so the top seeds meet last
  let order = [1];
  while (order.length < n) { const m = order.length * 2 + 1; order = order.flatMap((s) => [s, m - s]); }
  const seed = (i: number): TeamLike | null => teams[i - 1] ?? null;
  const rounds: BracketRound[] = [];
  const first: BracketMatch[] = [];
  for (let i = 0; i < n; i += 2) {
    const a = seed(order[i]!), b = seed(order[i + 1]!);
    first.push({ id: `r0-${i / 2}`, a: { team: a }, b: { team: b }, winner: a && !b ? "a" : b && !a ? "b" : null });
  }
  rounds.push({ matches: first });
  for (let r = 1, size = n / 4; size >= 1; r++, size /= 2) {
    const prev = rounds[r - 1]!.matches;
    rounds.push({ matches: Array.from({ length: size }, (_, k) => {
      const p = prev[k * 2]!, q = prev[k * 2 + 1]!;
      const w = (m: BracketMatch): TeamLike | null => (m.winner === "a" && m.b.team == null ? m.a.team ?? null : m.winner === "b" && m.a.team == null ? m.b.team ?? null : null);
      return { id: `r${r}-${k}`, a: { team: w(p) }, b: { team: w(q) } };
    }) });
  }
  return rounds;
}

/** `<TournamentBracket rounds={rounds} onMatch={(m) => open(m.id)} />`, `<TournamentBracket rounds={bracketFrom(teams)} />` */
export function TournamentBracket(props: TournamentBracketProps): Element {
  const L = (): TournamentBracketLabels => props.labels ?? {};
  const [highlight, setHighlight] = model<string | null>(props, null, "highlight");
  const rounds = (): readonly BracketRound[] => val(props.rounds) ?? [];
  const roundName = (r: BracketRound, i: number, all: number): string => {
    if (r.name) return r.name;
    const left = all - i;
    return left === 1 ? L().final ?? t`Final` : left === 2 ? L().semi ?? t`Semi-finals` : left === 3 ? L().quarter ?? t`Quarter-finals` : L().roundOf?.(2 ** left) ?? t`Round of ${2 ** left}`;
  };
  // the matches each team played: its road
  const roads = computed(() => {
    const m = new Map<string, Set<string>>();
    for (const r of rounds()) for (const x of r.matches) for (const s of [x.a, x.b]) { const tm = teamOf(s.team); if (tm) (m.get(tm.id) ?? m.set(tm.id, new Set()).get(tm.id)!).add(x.id); }
    return m;
  });
  const onRoad = (id: string): boolean => { const hl = highlight(); return !!hl && !!roads().get(hl)?.has(id); };

  const slot = (s: BracketSide, won: boolean, lost: boolean, bye: boolean): Element => {
    const tm = teamOf(s.team);
    return h("div", { class: () => cx("m-brk-side", won && "is-won", lost && "is-lost", tm && highlight() === tm.id && "is-hl"),
      onPointerEnter: () => tm && setHighlight(tm.id), onPointerLeave: () => setHighlight(null) },
      tm ? crest(tm, "xs") : h(Avatar, { class: "m-team-crest is-empty", size: "xs", text: "?", decorative: true }),
      h("span", { class: "m-brk-name" }, tm ? tm.name : bye ? L().bye ?? t`Bye` : L().tbd ?? t`To be decided`),
      h("span", { class: "m-brk-score" }, s.score == null ? "" : String(s.score))) as Element;
  };
  const known = new Map<string, string>();
  const card = (m: BracketMatch, ri: number, isFirst: boolean): Element => {
    const a = teamOf(m.a.team), b = teamOf(m.b.team);
    const name = L().match?.(a?.name ?? "?", b?.name ?? "?") ?? t`${a?.name ?? "?"} against ${b?.name ?? "?"}`;
    const el = h("button", { type: "button", class: () => cx("m-brk-match", m.status === "live" && "is-live", onRoad(m.id) && "is-road"), "aria-label": name,
      onClick: () => props.onMatch?.(m, ri), onFocus: () => setHighlight(a?.id ?? null) },
      slot(m.a, m.winner === "a", m.winner === "b", isFirst && !a && !!b),
      slot(m.b, m.winner === "b", m.winner === "a", isFirst && !b && !!a),
      m.status === "live" ? h(Badge, { class: "m-brk-live", tone: "danger", dot: true, pulse: !still(props.motion), size: "xs" }, L().live ?? t`Live`) : m.time ? h("span", { class: "m-brk-time" }, m.time) : null) as HTMLElement;
    // a slot that was empty and now has a team: pop it in
    const sig = `${a?.id ?? ""}|${b?.id ?? ""}`, was = known.get(m.id);
    if (was !== undefined && was !== sig && !still(props.motion)) queueMicrotask(() => play(el, { transform: ["scale(.9)", "scale(1.04)", "none"], opacity: [0.4, 1, 1] }, { duration: 420, easing: "spring" }));
    known.set(m.id, sig);
    return el;
  };

  return h("div", { class: () => cx("m-brk", val(props.class)), role: "group", "aria-label": () => L().label ?? t`Tournament bracket` },
    h("div", { class: "m-brk-grid" }, () => {
      const all = rounds();
      return all.map((r, ri) => h("section", { class: cx("m-brk-round", ri === all.length - 1 && "is-final"), "aria-label": roundName(r, ri, all.length) },
        h("h3", { class: "m-brk-title" }, roundName(r, ri, all.length)),
        h("div", { class: "m-brk-matches" },
          ...(ri === all.length - 1 ? r.matches.map((m) => h("div", { class: "m-brk-pair is-single" }, card(m, ri, ri === 0)))
            : Array.from({ length: Math.ceil(r.matches.length / 2) }, (_, k) => h("div", { class: "m-brk-pair" }, ...r.matches.slice(k * 2, k * 2 + 2).map((m) => card(m, ri, ri === 0))))))));
    })) as Element;
}

/** The winner of a match, if it is decided. @tr Karar verildiyse bir maçın kazananı. */
export const matchWinner = (m: BracketMatch): Team | null => (m.winner === "a" ? teamOf(m.a.team) : m.winner === "b" ? teamOf(m.b.team) : null);
