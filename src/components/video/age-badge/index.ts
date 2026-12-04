// AgeBadge (march/video): an age rating badge ("13+", "18+", "PG-13", "G"…) with optional content descriptors after a
// divider and a "Locked" sign (parental lock). The colour follows the rating through theme tones: all ages success,
// young ages info, teens warn, adults danger. Screen readers hear one sentence ("Rated 13+: violence, language").
//
// READ prop rating, system, descriptors, variant, size, locked, label, labels, tone
// DERIVE tone = rating → success | info | warn | danger
// COMPOSE Badge
// ICON lock
// TRANSLATE text
import "./age-badge.css";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, icon, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { Badge } from "../../data/badge/index.ts";
import { lock } from "../../../icons/glyphs/lock.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** The tone of a rating. @tr Bir derecelendirmenin tonu. */
export type AgeTone = "success" | "info" | "warn" | "danger";

export interface AgeBadgeProps {
  /** The rating as shown: "13+", "18+", "7+", "G", "PG-13", "TV-MA"… @tr Gösterildiği gibi derecelendirme: "13+", "18+", "7+", "G", "PG-13", "TV-MA"… */
  rating: MaybeFn<string>;
  /** "age" (default: numbers like 7+ / 13+ / 18+) or "mpa" (G, PG, PG-13, R, NC-17): only the colour mapping changes. @tr "age" (varsayılan: 7+ / 13+ / 18+ gibi sayılar) ya da "mpa" (G, PG, PG-13, R, NC-17): yalnız renk eşlemesi değişir. */
  system?: MaybeFn<"age" | "mpa" | undefined>;
  /** Content descriptors after a divider (e.g. ["violence", "language"]). @tr Ayırıcıdan sonra içerik uyarıları (ör. ["şiddet", "küfür"]). */
  descriptors?: MaybeFn<readonly string[] | undefined>;
  /** "outline" (default), "solid" or "glass" (over video). @tr "outline" (varsayılan), "solid" ya da "glass" (video üstünde). */
  variant?: MaybeFn<"outline" | "solid" | "glass" | undefined>;
  /** Size: "sm", "md" (default) or "lg". @tr Boyut: "sm", "md" (varsayılan) ya da "lg". */
  size?: MaybeFn<"sm" | "md" | "lg" | undefined>;
  /** Parental lock: a lock glyph and "Locked". @tr Ebeveyn kilidi: kilit simgesi ve "Kilitli". */
  locked?: MaybeFn<boolean | undefined>;
  /** Accessible name (default "Rated 13+"). @tr Erişilebilir ad (varsayılan "Rated 13+"). */
  label?: MaybeFn<string | undefined>;
  /** Own texts: locked. @tr Kendi metinlerin: locked. */
  labels?: { locked?: string } | undefined;
  /** Own tone instead of the one from the rating. @tr Derecelendirmeden gelen yerine kendi tonun. */
  tone?: MaybeFn<AgeTone | undefined>;
  /** Extra class on the badge. @tr Rozete eklenen sınıf. */
  class?: ClassProp;
}

const MPA: Record<string, AgeTone> = {
  G: "success", "TV-Y": "success", "TV-G": "success", U: "success", ALL: "success", A: "success",
  PG: "info", "TV-Y7": "info", "TV-PG": "info",
  "PG-13": "warn", "TV-14": "warn", "12A": "warn",
  R: "danger", "NC-17": "danger", "TV-MA": "danger", X: "danger",
};
/** The tone of a rating: "G" / "0+" → success, "7+" / "PG" → info, "13+" / "PG-13" → warn, "16+" / "R" → danger. @tr Derecelendirmenin tonu. */
export function ageTone(rating: string, system: "age" | "mpa" = "age"): AgeTone {
  const r = rating.trim().toUpperCase();
  const named = MPA[r];
  if (system === "mpa" && named) return named;
  const n = /\d+/.exec(r);
  if (n) { const age = Number(n[0]); return age < 7 ? "success" : age < 13 ? "info" : age < 16 ? "warn" : "danger"; }
  return named ?? "info";
}

/** `<AgeBadge rating="16+" descriptors={["violence", "language"]} />`, `<AgeBadge rating="PG-13" system="mpa" variant="glass" locked />` */
export function AgeBadge(props: AgeBadgeProps): unknown {
  const rating = (): string => val(props.rating) ?? "";
  const words = (): readonly string[] => val(props.descriptors) ?? [];
  const lockedText = (): string => props.labels?.locked ?? t`Locked`;
  const spoken = (): string => {
    const d = words();
    return (val(props.label) ?? t`Rated ${rating()}`) + (d.length ? `: ${d.join(", ")}` : "") + (val(props.locked) ? `, ${lockedText()}` : "");
  };
  // Badge brings the tone colours (soft and solid); outline / glass and the three sizes are this badge's own classes
  return h(Badge, {
    tone: () => val(props.tone) ?? ageTone(rating(), val(props.system) ?? "age"),
    class: () => cx("m-age", val(props.variant) === "solid" && "m-badge-solid",`m-age-${val(props.variant) ?? "outline"}`, `m-age-${val(props.size) ?? "md"}`, val(props.locked) && "is-locked", val(props.class)),
    children: [
      h("span", { class: "m-sr-only" }, spoken),
      h("span", { class: "m-age-face", "aria-hidden": "true" },
        () => (val(props.locked) ? h("span", { class: "m-age-lock" }, icon(lock)) : null),
        h("span", { class: "m-age-rating" }, rating),
        () => (words().length ? [h("span", { class: "m-age-divider" }), h("span", { class: "m-age-desc" }, words().join(", "))] : null),
        () => (val(props.locked) ? h("span", { class: "m-age-locked" }, lockedText()) : null)),
    ],
  });
}
