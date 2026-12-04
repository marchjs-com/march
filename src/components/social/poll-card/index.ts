// PollCard (march/social): a poll in a Card. Before you vote the options are choices (one tap votes; with `multiple`,
// pick then Vote); after it every option turns into a result bar (Progress) that grows to its share while the percent
// rolls up (CountRoll), your choice gets a check, the leader a crown of colour, and the total rolls too. Quiz mode marks
// the right answer and yours. Votes are optimistic (a rejected onVote rolls back), can be changed, and new votes from
// others (a live `options` change) glide the bars. Ends at a time ("2 days left") or when `closed`. Every text, part and
// motion is replaceable or off.
import "./poll-card.css";
import { signal, computed, effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, uid, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { applyPipe } from "../../../core/pipes.ts";
import { later } from "../../../core/util.ts";
import { model } from "../../../forms/util.ts";
import { roving } from "../../../ui/focus.ts";
import { isActivateKey } from "../../../ui/behave.ts";
import { announce } from "../../../managers/announcer/index.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { playNamed, type NamedMotion } from "../../../motion/named.ts";
import { check } from "../../../icons/glyphs/check.ts";
import { x as xIcon } from "../../../icons/glyphs/x.ts";
import { icon as iconOf } from "../../../ui/util.ts";
import type { ColorToken } from "../../../theme/colors.ts";
import { Card } from "../../data/card/index.ts";
import { Progress } from "../../feedback/progress/index.ts";
import { CountRoll } from "../count-roll/index.ts";
import { Avatar } from "../avatar/index.ts";
import { AvatarGroup, type AvatarPerson } from "../avatar-group/index.ts";
import { Button } from "../../actions/button/index.ts";
import { Badge } from "../../data/badge/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** One answer of a poll. */
export interface PollOption {
  id: string;
  label: string;
  /** Votes so far (yours included once you voted). */
  votes: number;
  /** An emoji or short mark before the label. */
  emoji?: string | undefined;
  /** Some of the people who chose it (an AvatarGroup on the result). */
  voters?: readonly AvatarPerson[] | undefined;
}
/** The bars growing ("reveal") and the card when the results first show. */
export type PollMotion = NamedMotion<"reveal">;
/** Every text of a PollCard. */
export interface PollLabels {
  vote?: string; change?: string; final?: string; quiz?: string; correct?: string; wrong?: string; anonymous?: string; pick?: string;
  /** "128 votes". */
  total?: (n: number) => string;
  /** "2 days left" from the end time. */
  left?: (ends: Date) => string;
  /** What screen readers hear after a vote. */
  voted?: (labels: readonly string[]) => string;
}

export interface PollCardProps {
  /** The question. @tr Soru. */
  question: MaybeFn<unknown>;
  /** The answers with their votes (live: others' votes glide the bars). @tr Oylarıyla seçenekler (canlı: başkalarının oyları çubukları kaydırır). */
  options: MaybeFn<readonly PollOption[]>;
  /** Your vote(s): option ids (controlled with `bind:voted`, or kept here). @tr Oy(lar)ınız: seçenek id'leri (`bind:voted` ile denetimli ya da burada tutulur). */
  voted?: MaybeFn<readonly string[] | undefined>;
  /** Writes your votes back (set by `bind:voted`). @tr Oylarınızı geri yazar (`bind:voted` verir). */
  setVoted?: ((ids: readonly string[]) => void) | undefined;
  /** Send a vote (empty: taken back). It shows at once; a rejected promise rolls it back. @tr Oy gönderir (boş: geri alındı). Hemen görünür; reddedilen söz geri alır. */
  onVote?: ((ids: readonly string[]) => unknown) | undefined;
  /** Several answers: pick, then Vote. @tr Birden çok yanıt: seçin, sonra Oy ver. */
  multiple?: MaybeFn<boolean | undefined>;
  /** Your vote can be changed ("Change vote"). Default true. @tr Oy değiştirilebilir ("Oyu değiştir"). Varsayılan true. */
  changeable?: MaybeFn<boolean | undefined>;
  /** Results: after you vote (default), always, or never (only the total). @tr Sonuçlar: oy verince (varsayılan), her zaman ya da asla (yalnız toplam). */
  results?: MaybeFn<"after-vote" | "always" | "never" | undefined>;
  /** Voting has ended: results only ("Final results"). @tr Oylama bitti: yalnız sonuçlar ("Kesin sonuçlar"). */
  closed?: MaybeFn<boolean | undefined>;
  /** When voting ends ("2 days left"; closes by itself then). @tr Oylamanın bittiği an ("2 gün kaldı"; o an kendiliğinden kapanır). */
  endsAt?: MaybeFn<Date | string | number | undefined>;
  /** Quiz: the right answer's id (shown after you answer). @tr Test: doğru yanıtın id'si (yanıt verince gösterilir). */
  correct?: MaybeFn<string | undefined>;
  /** Who asks: name, picture, colour. @tr Soran: ad, resim, renk. */
  author?: MaybeFn<{ name: string; src?: string | undefined; color?: ColorToken | undefined } | undefined>;
  /** Shows "Anonymous poll". @tr "Anonim anket" gösterir. */
  anonymous?: MaybeFn<boolean | undefined>;
  /** Voter avatars on each result. Default true. @tr Her sonuçta oy verenlerin avatarları. Varsayılan true. */
  voters?: boolean | undefined;
  /** Colour of the bars (a theme token). @tr Çubukların rengi (tema belirteci). */
  color?: MaybeFn<ColorToken | undefined>;
  /** Under the card (a share button, a link). @tr Kartın altı (paylaş düğmesi, bağlantı). */
  footer?: unknown;
  /** Every text. @tr Bütün metinler. */
  labels?: PollLabels | undefined;
  /** All motion: false / "none" turns it off. @tr Bütün hareket: false / "none" kapatır. */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** The results appearing: bars and numbers grow (default rise, staggered); false: at once. @tr Sonuçların belirmesi: çubuklar ve sayılar büyür (varsayılan rise, sıralı); false: hemen. */
  reveal?: PollMotion | undefined;
  /** Extra class on the root. @tr Köke eklenen sınıf. */
  class?: ClassProp;
}

const settles = (r: unknown): r is PromiseLike<unknown> => !!r && typeof (r as PromiseLike<unknown>).then === "function";

/** `<PollCard question="Where do we meet?" options={$options} bind:voted={$mine} onVote={(ids) => api.vote(ids)} />` */
export function PollCard(props: PollCardProps): Element {
  const L = (): PollLabels => props.labels ?? {};
  const off = (): boolean => still(props.motion);
  const [voted, setVoted] = model<readonly string[]>(props, [], "voted");
  const mine = computed(() => voted() ?? []);
  // optimistic layer: votes you just cast on top of the given counts until the data includes them
  const delta = signal<ReadonlyMap<string, number>>(new Map());
  const options = computed(() => { const d = delta(); return (val(props.options) ?? []).map((o) => (d.has(o.id) ? { ...o, votes: Math.max(0, o.votes + d.get(o.id)!) } : o)); });
  let lastOptions = untrack(() => val(props.options));
  effect(() => { const o = val(props.options); if (o !== lastOptions) { lastOptions = o; untrack(() => { if (delta.peek().size) delta.set(new Map()); }); } });
  const total = computed(() => options().reduce((a, o) => a + o.votes, 0));
  const pct = (o: PollOption): number => (total() ? Math.round((o.votes / total()) * 100) : 0);
  const leader = computed(() => { const top = Math.max(0, ...options().map((o) => o.votes)); return top > 0 ? new Set(options().filter((o) => o.votes === top).map((o) => o.id)) : new Set<string>(); });

  const now = signal(Date.now());
  const ends = (): Date | null => { const e = val(props.endsAt); return e == null ? null : new Date(e); };
  effect(() => { const e = ends(); if (e && e.getTime() > now()) later(() => now.set(Date.now()), Math.min(2 ** 31 - 1, e.getTime() - now() + 50)); });
  const closed = (): boolean => !!val(props.closed) || (!!ends() && ends()!.getTime() <= now());
  const hasVoted = (): boolean => mine().length > 0;
  const changing = signal(false);
  const picking = signal<ReadonlySet<string>>(new Set());
  const quiz = (): string | undefined => val(props.correct);
  const showResults = (): boolean => {
    const r = val(props.results) ?? "after-vote";
    if (r === "never") return false;
    return closed() || r === "always" || (hasVoted() && !changing());
  };
  const canVote = (): boolean => !closed() && (!hasVoted() || changing()) && !(quiz() && hasVoted());

  const cast = (ids: readonly string[]): void => {
    const before = untrack(mine), d = new Map(delta.peek());
    for (const id of before) d.set(id, (d.get(id) ?? 0) - 1);
    for (const id of ids) d.set(id, (d.get(id) ?? 0) + 1);
    const prevDelta = delta.peek();
    delta.set(d); setVoted(ids); changing.set(false); picking.set(new Set());
    const names = untrack(options).filter((o) => ids.includes(o.id)).map((o) => o.label);
    if (ids.length) announce(L().voted?.(names) ?? t`You voted: ${names.join(", ")}`);
    const res = props.onVote?.(ids);
    if (settles(res)) res.then(undefined, () => { delta.set(prevDelta); setVoted(before); });
  };
  const choose = (o: PollOption): void => {
    if (!untrack(canVote)) return;
    if (val(props.multiple)) { const s = new Set(picking.peek()); if (!s.delete(o.id)) s.add(o.id); picking.set(s); }
    else cast([o.id]);
  };

  const qid = uid("m-poll-q");
  const rows = (): unknown => {
    const results = showResults(), voting = canVote(), multi = !!val(props.multiple), answer = quiz();
    return untrack(() => options().map((o, i) => {
      const isMine = () => mine().includes(o.id);
      const picked = () => picking().has(o.id);
      const right = answer != null && hasVoted() ? o.id === answer : null;
      const mark = right === true ? h("span", { class: "m-poll-mark is-right", "aria-hidden": "true" }, iconOf(check, "m-poll-mark-icon"))
        : right === false && isMine() ? h("span", { class: "m-poll-mark is-wrong", "aria-hidden": "true" }, iconOf(xIcon, "m-poll-mark-icon"))
        : isMine() ? h("span", { class: "m-poll-mark", "aria-hidden": "true" }, iconOf(check, "m-poll-mark-icon")) : null;
      const label = [o.emoji ? h("span", { class: "m-poll-emoji", "aria-hidden": "true" }, o.emoji) : null, h("span", { class: "m-poll-label" }, o.label), mark];
      if (!results) {
        return h("div", {
          class: () => cx("m-poll-option", picked() && "is-picked", isMine() && "is-mine"), "data-option": o.id,
          role: voting ? (multi ? "checkbox" : "radio") : null, "aria-checked": voting ? () => String(multi ? picked() : isMine()) : null,
          "aria-disabled": voting ? null : "true", tabindex: voting ? (i === 0 ? "0" : "-1") : null,
          onClick: () => choose(o), onKeyDown: (e: KeyboardEvent) => { if (isActivateKey(e)) { e.preventDefault(); choose(o); } },
        }, h("span", { class: "m-poll-tick", "aria-hidden": "true" }), label);
      }
      const cur = (): PollOption => options().find((x) => x.id === o.id) ?? o;
      const shown = signal(off() ? pct(o) : 0);
      const row = h("div", {
        class: () => cx("m-poll-option", "is-result", leader().has(o.id) && "is-leader", isMine() && "is-mine", right === true && "is-right", right === false && isMine() && "is-wrong"), "data-option": o.id,
        role: voting ? (multi ? "checkbox" : "radio") : null, "aria-checked": voting ? () => String(multi ? picked() : isMine()) : null, tabindex: voting ? (i === 0 ? "0" : "-1") : null,
        onClick: voting ? () => choose(o) : null, onKeyDown: voting ? (e: KeyboardEvent) => { if (isActivateKey(e)) { e.preventDefault(); choose(o); } } : null,
      },
      h(Progress, { value: shown, max: 100, color: val(props.color), size: "lg", decorative: true, class: "m-poll-bar", smooth: !off() }),
      h("span", { class: "m-poll-row" }, label,
        props.voters !== false && o.voters?.length ? h(AvatarGroup, { names: () => cur().voters ?? [], size: "xs", max: 3, class: "m-poll-voters" }) : null,
        h("span", { class: "m-poll-pct" }, h(CountRoll, { value: shown, formatter: (n: number) => `${Math.round(n)}%`, spoken: () => t`${cur().votes} votes, ${pct(cur())}%` })))) as HTMLElement;
      // the bar and the number follow the share: grow from 0 when the results first show, glide on others' votes
      let firstShow = shown.peek() !== pct(o);
      effect(() => {
        const p = pct(cur());
        untrack(() => {
          if (!firstShow) { shown.set(p); return; }
          firstShow = false;
          queueMicrotask(() => { shown.set(pct(cur())); playNamed(props.reveal, { preset: "rise", from: { y: 6 }, duration: 360, easing: "expo", stagger: 70 }, row, "reveal", i); });
        });
      });
      return row;
    }));
  };
  // live votes glide in place: results re-render only when the view changes; numbers follow through Progress / CountRoll
  const view = computed(() => `${showResults()}|${canVote()}|${options().map((o) => o.id).join(",")}|${mine().join(",")}|${val(props.multiple)}|${quiz() ?? ""}`);

  const status = (): unknown => {
    const parts: unknown[] = [h("span", { class: "m-poll-total" }, h(CountRoll, { value: total }), " ", h("span", null, () => (L().total ? "" : total() === 1 ? t`vote` : t`votes`)))];
    if (L().total) parts.splice(0, 1, h("span", { class: "m-poll-total" }, () => L().total!(total())));
    const e = ends();
    if (closed()) parts.push(h(Badge, { size: "xs", tone: "neutral", class: "m-poll-final" }, L().final ?? t`Final results`));
    else if (e) parts.push(h("span", { class: "m-poll-left" }, L().left?.(e) ?? t`Ends ${applyPipe("relative", e)}`));
    if (val(props.anonymous)) parts.push(h("span", { class: "m-poll-anon" }, L().anonymous ?? t`Anonymous`));
    if (quiz()) parts.push(h(Badge, { size: "xs", tone: "info", class: "m-poll-quiz" }, L().quiz ?? t`Quiz`));
    return parts;
  };

  const actions = (): unknown => {
    if (closed()) return null;
    if (val(props.multiple) && canVote()) return h(Button, { variant: "primary", size: "sm", class: "m-poll-vote", disabled: () => !picking().size, onClick: () => cast([...picking.peek()]) }, L().vote ?? t`Vote`);
    if (hasVoted() && !changing() && val(props.changeable) !== false && !quiz()) return h(Button, { variant: "ghost", size: "sm", class: "m-poll-change", onClick: () => { changing.set(true); picking.set(new Set(untrack(mine))); } }, L().change ?? t`Change vote`);
    if (changing()) return h(Button, { variant: "ghost", size: "sm", class: "m-poll-cancel", onClick: () => { changing.set(false); picking.set(new Set()); } }, L().pick ?? t`Keep my vote`);
    return null;
  };

  let list!: HTMLElement;
  const root = h("div", { class: () => cx("m-poll", closed() && "is-closed", quiz() && "is-quiz", val(props.class)), "data-m-color": () => val(props.color) ?? null },
    h(Card, { class: "m-poll-card", footer: props.footer },
      () => { const a = val(props.author); return a ? untrack(() => h("div", { class: "m-poll-author" }, h(Avatar, { name: a.name, src: a.src, color: a.color, size: "sm", decorative: true }), h("span", null, a.name))) : null; },
      h("p", { class: "m-poll-question", id: qid }, () => val(props.question)),
      h("div", {
        class: "m-poll-options", role: () => (canVote() ? (val(props.multiple) ? "group" : "radiogroup") : "list"), "aria-labelledby": qid, ref: (x: HTMLElement) => { list = x; },
        onKeyDown: (e: KeyboardEvent) => { roving(e, [...list.querySelectorAll<HTMLElement>("[tabindex]")], { wrap: true }); },
      }, () => { view(); return untrack(rows); }),
      h("div", { class: "m-poll-foot" }, h("span", { class: "m-poll-status", "aria-live": "polite" }, status), actions))) as HTMLElement;
  // the card bounces softly when your vote lands (not on the first draw)
  let wasVoted = untrack(hasVoted);
  effect(() => { const v = hasVoted(); untrack(() => { if (v && !wasVoted && !off() && props.reveal !== false) play(root, [{ transform: "scale(1)" }, { transform: "scale(1.015)", offset: 0.4 }, { transform: "scale(1)" }], { duration: 360, easing: "out" }); wasVoted = v; }); });
  return root;
}
