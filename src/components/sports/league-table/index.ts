// LeagueTable (march/sports): the standings. Rows of results (played, won, drawn, lost, goals for and against) become a
// sorted table: points (3 / 1 / 0 or your own), goal difference, the last five results as W D L marks, an arrow where a
// team moved since `previous`; zones colour the edge of the rows they cover (title, Europe, relegation) and a legend
// names them. When the results change the rows glide to their new places (animateList: FLIP). On a narrow screen the
// detail columns fold away and the team, played, difference and points stay.
//
// READ prop rows, points, sort, zones, highlight, previous, form, compact, labels, motion, onTeam
// DERIVE points, goal difference, the order (points, difference, goals for, name), rank changes
// COMPOSE Avatar (crest), Badge (zone legend)
// ANIMATE rows glide to their new rank (animateList FLIP), unless still(motion)
// EMIT onTeam
// TRANSLATE every text
import "./league-table.css";
import { computed, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { For } from "../../../dom/for.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { animateList } from "../../../motion/list.ts";
import { still } from "../../../motion/engine/parts.ts";
import { Badge } from "../../data/badge/index.ts";
import { teamOf, crest, type Team, type TeamLike } from "../team.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** One team's results. @tr Bir takımın sonuçları. */
export interface LeagueRow { team: TeamLike; played: number; won: number; drawn: number; lost: number; goalsFor: number; goalsAgainst: number; points?: number | undefined; form?: readonly ("W" | "D" | "L")[] | undefined }
/** A band of ranks with a meaning (title, Europe, relegation). @tr Anlamı olan bir sıra bandı (şampiyonluk, Avrupa, küme düşme). */
export interface LeagueZone { from: number; to: number; label: string; color?: string | undefined }
/** A row as the table shows it. @tr Tablonun gösterdiği bir satır. */
export interface Standing extends LeagueRow { rank: number; points: number; diff: number; teamInfo: Team; move: number }

/** Own texts. @tr Kendi metinler. */
export interface LeagueTableLabels {
  caption?: string | undefined;
  rank?: string | undefined;
  team?: string | undefined;
  played?: string | undefined;
  won?: string | undefined;
  drawn?: string | undefined;
  lost?: string | undefined;
  goals?: string | undefined;
  diff?: string | undefined;
  points?: string | undefined;
  form?: string | undefined;
  up?: ((n: number) => string) | undefined;
  down?: ((n: number) => string) | undefined;
  result?: ((r: "W" | "D" | "L") => string) | undefined;
}

export interface LeagueTableProps {
  /** One row per team. @tr Takım başına bir satır. */
  rows: MaybeFn<readonly LeagueRow[]>;
  /** Points for a win, a draw and a loss (default [3, 1, 0]). @tr Galibiyet, beraberlik ve yenilgi puanı (varsayılan [3, 1, 0]). */
  points?: MaybeFn<readonly [number, number, number] | undefined>;
  /** Your own order of two standings (default points, difference, goals for, name). @tr İki sıralamanın kendi düzenin (varsayılan puan, averaj, atılan gol, ad). */
  sort?: ((a: Standing, b: Standing) => number) | undefined;
  /** Bands of ranks. @tr Sıra bantları. */
  zones?: MaybeFn<readonly LeagueZone[] | undefined>;
  /** The team to mark (its id or name). @tr İşaretlenecek takım (kimliği ya da adı). */
  highlight?: MaybeFn<string | null | undefined>;
  /** The ranks before (team id → rank): arrows show the moves. @tr Önceki sıralar (takım kimliği → sıra): oklar değişimi gösterir. */
  previous?: MaybeFn<Readonly<Record<string, number>> | undefined>;
  /** The last results column (default true when rows have form). @tr Son sonuçlar sütunu (satırlarda form varsa varsayılan true). */
  form?: MaybeFn<boolean | undefined>;
  /** Only rank, team, played, difference and points. @tr Yalnız sıra, takım, oynanan, averaj ve puan. */
  compact?: MaybeFn<boolean | undefined>;
  /** Makes each team a button. @tr Her takımı bir düğme yapar. */
  onTeam?: Handler<[row: Standing]> | undefined;
  /** Own texts. @tr Kendi metinler. */
  labels?: LeagueTableLabels | undefined;
  /** false / "none": rows jump to their place (reduced motion does the same). @tr false / "none": satırlar yerine atlar (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

/** The sorted standings of rows. @tr Satırların sıralı puan durumu. */
export function standings(rows: readonly LeagueRow[], pts: readonly [number, number, number] = [3, 1, 0], sort?: (a: Standing, b: Standing) => number, previous?: Readonly<Record<string, number>>): Standing[] {
  const list = rows.map((r) => {
    const teamInfo = teamOf(r.team)!;
    return { ...r, teamInfo, points: r.points ?? r.won * pts[0] + r.drawn * pts[1] + r.lost * pts[2], diff: r.goalsFor - r.goalsAgainst, rank: 0, move: 0 };
  });
  list.sort(sort ?? ((a, b) => b.points - a.points || b.diff - a.diff || b.goalsFor - a.goalsFor || a.teamInfo.name.localeCompare(b.teamInfo.name)));
  list.forEach((s, i) => { s.rank = i + 1; const p = previous?.[s.teamInfo.id]; s.move = p ? p - s.rank : 0; });
  return list;
}

/** `<LeagueTable rows={rows} zones={[{ from: 1, to: 1, label: "Champion", color: "brand-gold" }]} highlight="Kartallar" />` */
export function LeagueTable(props: LeagueTableProps): Element {
  const L = (): LeagueTableLabels => props.labels ?? {};
  const list = computed(() => standings(val(props.rows) ?? [], val(props.points) ?? [3, 1, 0], props.sort, val(props.previous)));
  const zoneOf = (rank: number): LeagueZone | undefined => (val(props.zones) ?? []).find((z) => rank >= z.from && rank <= z.to);
  const hasForm = (): boolean => val(props.form) ?? list().some((r) => r.form?.length);
  const compact = (): boolean => !!val(props.compact);
  const resultWord = (r: "W" | "D" | "L"): string => L().result?.(r) ?? (r === "W" ? t`Win` : r === "D" ? t`Draw` : t`Loss`);
  const resultMark = (r: "W" | "D" | "L"): string => (r === "W" ? t`W` : r === "D" ? t`D` : t`L`);
  const sign = (n: number): string => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");

  const row = (s: () => Standing): Element => {
    const z = (): LeagueZone | undefined => zoneOf(s().rank);
    const hl = (): boolean => { const v = val(props.highlight); return !!v && (v === s().teamInfo.id || v === s().teamInfo.name); };
    const teamCell = (): unknown => [crest(s().teamInfo, "xs"), h("span", { class: "m-league-name" }, s().teamInfo.name)];
    return h("tr", { class: () => cx("m-league-row", hl() && "is-hl", z() && "is-zone"), style: () => (z()?.color ? { "--m-league-z": `var(--m-${z()!.color})` } : {}), "aria-current": () => (hl() ? "true" : null) },
      h("td", { class: "m-league-rank" }, () => String(s().rank),
        () => (s().move ? h("span", { class: cx("m-league-move", s().move > 0 ? "is-up" : "is-down"), "aria-label": s().move > 0 ? L().up?.(s().move) ?? t`Up ${s().move}` : L().down?.(-s().move) ?? t`Down ${-s().move}` }, s().move > 0 ? "▲" : "▼") : null)),
      h("th", { scope: "row", class: "m-league-team" }, () => (props.onTeam ? h("button", { type: "button", class: "m-league-teambtn", onClick: () => props.onTeam?.(s()) }, teamCell()) : teamCell())),
      h("td", {}, () => String(s().played)),
      () => (compact() ? null : [h("td", { class: "m-league-detail" }, () => String(s().won)), h("td", { class: "m-league-detail" }, () => String(s().drawn)), h("td", { class: "m-league-detail" }, () => String(s().lost)),
        h("td", { class: "m-league-detail" }, () => `${s().goalsFor}:${s().goalsAgainst}`)]),
      h("td", { class: "m-league-diff" }, () => sign(s().diff)),
      h("td", { class: "m-league-pts" }, () => String(s().points)),
      () => (hasForm() && !compact() ? h("td", { class: "m-league-form" }, h("span", { class: "m-league-marks" }, ...(s().form ?? []).slice(-5).map((r) => h("span", { class: `m-league-mark is-${r}`, title: resultWord(r) }, h("span", { "aria-hidden": "true" }, resultMark(r)), h("span", { class: "m-sr-only" }, resultWord(r)))))) : null)) as Element;
  };
  const body = h("tbody", {}, h(For, { each: list, key: (s: Standing) => s.teamInfo.id, children: row })) as HTMLElement;
  if (!still(props.motion)) onCleanup(animateList(body, { enter: "fade", exit: false, duration: 520 }));
  const th = (text: () => string, abbr: () => string, cls?: string): Element => h("th", { scope: "col", class: cls, title: text }, h("abbr", { title: text }, abbr)) as Element;

  return h("div", { class: () => cx("m-league", compact() && "is-compact", val(props.class)) },
    h("table", { class: "m-league-table" },
      h("caption", { class: () => cx("m-league-caption", !L().caption && "m-sr-only") }, () => L().caption ?? t`Standings`),
      h("thead", {}, h("tr", {},
        th(() => L().rank ?? t`Position`, () => "#", "m-league-rank"),
        h("th", { scope: "col", class: "m-league-team" }, () => L().team ?? t`Team`),
        th(() => L().played ?? t`Played`, () => t`P`),
        () => (compact() ? null : [th(() => L().won ?? t`Won`, () => t`W`, "m-league-detail"), th(() => L().drawn ?? t`Drawn`, () => t`D`, "m-league-detail"), th(() => L().lost ?? t`Lost`, () => t`L`, "m-league-detail"), th(() => L().goals ?? t`Goals`, () => t`G`, "m-league-detail")]),
        th(() => L().diff ?? t`Goal difference`, () => t`GD`, "m-league-diff"),
        th(() => L().points ?? t`Points`, () => t`Pts`, "m-league-pts"),
        () => (hasForm() && !compact() ? h("th", { scope: "col", class: "m-league-form" }, () => L().form ?? t`Last 5`) : null))),
      body),
    () => (val(props.zones)?.length ? h("ul", { class: "m-league-legend" }, ...(val(props.zones) ?? []).map((z) => h("li", { class: "m-league-zone", style: z.color ? { "--m-league-z": `var(--m-${z.color})` } : {} },
      h(Badge, { size: "xs", dot: true, dotColor: z.color as never }, z.label)))) : null)) as Element;
}
