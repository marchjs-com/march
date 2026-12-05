// A team as the sports screens of march/sports draw it (TournamentBracket, LeagueTable, Scoreboard, MatchTimeline,
// LineupPitch): a name, a short name for tight places, a theme colour token and an optional crest image. The crest is
// an Avatar (the image, or the short name on the team's colour), so every screen shows a team the same way.
import { h } from "../../dom/h.ts";
import { Avatar } from "../social/avatar/index.ts";

/** A team. @tr Bir takım. */
export interface Team { id: string; name: string; short?: string | undefined; color?: string | undefined; logo?: string | undefined }
/** A team, or just its name. @tr Bir takım ya da yalnız adı. */
export type TeamLike = Team | string;

/** A team from a team or a name. @tr Bir takım ya da addan takım. */
export const teamOf = (t: TeamLike | null | undefined): Team | null => (t == null ? null : typeof t === "string" ? { id: t, name: t } : t);
/** The short name: its own, else the first three letters in capitals. @tr Kısa ad: kendi kısa adı, yoksa ilk üç harf büyük. */
export const shortName = (t: Team): string => t.short ?? t.name.replace(/[^\p{L}\p{N}]/gu, "").slice(0, 3).toLocaleUpperCase();

/** The team's crest: an Avatar with its logo or its short name on its colour. @tr Takımın arması: logosu ya da renginde kısa adıyla bir Avatar. */
export function crest(t: Team, size: "xs" | "sm" | "md" | "lg" = "sm"): unknown {
  return h(Avatar, { class: "m-team-crest", size, name: t.name, text: shortName(t), src: t.logo, color: t.color as never, shape: "circle", decorative: true });
}
