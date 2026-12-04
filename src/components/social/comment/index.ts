// Comment (march/social): one comment. Avatar in the author's colour, name (+ VerifiedMark, a role badge), a relative
// time that stays exact in its title, the body with @mentions picked out, an "edited" mark, reaction chips whose counts
// roll (CountRoll) with a "+" that opens a ReactionPicker, an actions slot (Reply…) and a "⋯" Menu. Pending comments
// (an optimistic send) are dimmed, a failed one offers Retry, `highlight` flashes it once (a new arrival, a link to it).
// Every text, part and motion is replaceable or off; CommentThread builds threads from it.
import "./comment.css";
import { signal, computed, effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { For } from "../../../dom/for.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, uid, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { applyPipe } from "../../../core/pipes.ts";
import { peerColor } from "../../../ui/format.ts";
import type { ColorToken } from "../../../theme/colors.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { playNamed, type NamedMotion } from "../../../motion/named.ts";
import { smile } from "../../../icons/glyphs/smile.ts";
import { more as moreHorizontal } from "../../../icons/glyphs/more.ts";
import { Avatar } from "../avatar/index.ts";
import { VerifiedMark } from "../verified-mark/index.ts";
import { CountRoll } from "../count-roll/index.ts";
import { Chip } from "../../actions/chip/index.ts";
import { Button } from "../../actions/button/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Badge } from "../../data/badge/index.ts";
import type { MenuItem } from "../../actions/menu/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** Who wrote a comment. */
export interface CommentAuthor {
  id?: string | undefined;
  name: string;
  /** Picture address (initials on the author's colour without one). */
  src?: string | undefined;
  /** Own colour (default a stable colour from the id or name). */
  color?: ColorToken | undefined;
  /** A VerifiedMark after the name. */
  verified?: boolean | undefined;
  /** A small badge after the name ("Author", "Moderator"). */
  role?: string | undefined;
}
/** One reaction on a comment: the emoji, how many, and whether you are one of them. */
export interface CommentReaction { emoji: string; count: number; mine?: boolean | undefined }
/** A named animation of Comment: the comment appearing ("enter") or a reaction chip popping ("react"). */
export type CommentMotion = NamedMotion<"enter" | "react">;
/** Every text of a Comment. */
export interface CommentLabels {
  edited?: string; react?: string; more?: string; reply?: string; sending?: string; failed?: string; retry?: string;
  /** Accessible name of a reaction chip: `(emoji, count, mine) => text`. */
  reaction?: (emoji: string, count: number, mine: boolean) => string;
}

export interface CommentProps {
  /** The author: name, picture, colour, verified, role. @tr Yazar: ad, resim, renk, onaylı, rol. */
  author: MaybeFn<CommentAuthor>;
  /** When it was written (relative, the exact time in the tooltip). @tr Ne zaman yazıldı (göreli; tam zaman ipucunda). */
  time?: MaybeFn<Date | string | number | undefined>;
  /** The text (@mentions are picked out) or your own node. @tr Metin (@bahsetmeler vurgulanır) ya da kendi düğümünüz. */
  body?: MaybeFn<unknown>;
  /** Shows "edited". @tr "düzenlendi" gösterir. */
  edited?: MaybeFn<boolean | undefined>;
  /** Reactions under the body. @tr Metnin altındaki tepkiler. */
  reactions?: MaybeFn<readonly CommentReaction[] | undefined>;
  /** A reaction was toggled (on: added, off: taken back); shows the chips as buttons and the "+" picker. @tr Bir tepki değişti (on: eklendi, off: geri alındı); çipleri düğme yapar ve "+" seçiciyi gösterir. */
  onReact?: ((emoji: string, on: boolean) => void) | undefined;
  /** Emoji offered by the "+" picker (default ReactionPicker's quick row); false hides the "+". @tr "+" seçicinin sunduğu emojiler (varsayılan ReactionPicker'ın hızlı satırı); false "+" düğmesini gizler. */
  picker?: readonly string[] | false | undefined;
  /** Shows a Reply button. @tr Yanıtla düğmesini gösterir. */
  onReply?: (() => void) | undefined;
  /** Items of the "⋯" menu (edit, pin, report…). @tr "⋯" menüsünün öğeleri (düzenle, sabitle, bildir…). */
  menu?: MaybeFn<readonly MenuItem[] | undefined>;
  /** Extra actions after Reply: a node or `() => node`; false hides the whole actions row. @tr Yanıtla'dan sonra ek eylemler: düğüm ya da `() => node`; false tüm eylem satırını gizler. */
  actions?: unknown;
  /** Badges or marks after the time (pinned, resolved…). @tr Zamandan sonraki rozetler ya da işaretler (sabitlendi, çözüldü…). */
  badges?: unknown;
  /** The avatar: true (default), false, or your own node. @tr Avatar: true (varsayılan), false ya da kendi düğümünüz. */
  avatar?: boolean | unknown;
  /** Names to pick out as mentions (default every @word). @tr Bahsetme olarak vurgulanacak adlar (varsayılan her @kelime). */
  mentions?: readonly string[] | undefined;
  /** A press on a mention. @tr Bir bahsetmeye basış. */
  onMention?: ((name: string) => void) | undefined;
  /** An optimistic comment on its way (dimmed, "Sending…"). @tr Yoldaki iyimser yorum (soluk, "Gönderiliyor…"). */
  pending?: MaybeFn<boolean | undefined>;
  /** Sending failed: shows the message and Retry. @tr Gönderim başarısız: mesajı ve Yeniden dene'yi gösterir. */
  failed?: MaybeFn<boolean | undefined>;
  /** Retry a failed send. @tr Başarısız gönderimi yeniden dener. */
  onRetry?: (() => void) | undefined;
  /** Flash once when it turns true (a new arrival, a linked comment). @tr true olunca bir kez parlar (yeni gelen, bağlantıyla açılan yorum). */
  highlight?: MaybeFn<boolean | undefined>;
  /** compact: smaller avatar and text (replies). @tr compact: daha küçük avatar ve metin (yanıtlar). */
  size?: MaybeFn<"md" | "compact" | undefined>;
  /** Every text. @tr Bütün metinler. */
  labels?: CommentLabels | undefined;
  /** All motion: false / "none" turns it off. @tr Bütün hareket: false / "none" kapatır. */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** The comment appearing (default rise; false: none). @tr Yorumun belirmesi (varsayılan rise; false: yok). */
  enter?: CommentMotion | undefined;
  /** A new reaction chip popping (default pop). @tr Yeni tepki çipinin belirmesi (varsayılan pop). */
  react?: CommentMotion | undefined;
  /** Play the enter animation when it is first drawn. Default false. @tr İlk çizimde belirme animasyonu. Varsayılan false. */
  appear?: boolean | undefined;
  /** Extra class on the root. @tr Köke eklenen sınıf. */
  class?: ClassProp;
}

const MENTION = /(@[\p{L}\p{N}_.-]+)/u;

/** `<Comment author={{ name: "Ayşe" }} time={at} body="Great point @Mert" reactions={$r} onReact={toggle} onReply={reply} />` */
export function Comment(props: CommentProps): Element {
  const L = (): CommentLabels => props.labels ?? {};
  const off = (): boolean => still(props.motion);
  const author = (): CommentAuthor => val(props.author);
  const color = (): ColorToken => author().color ?? peerColor(author().id ?? author().name);
  const nameId = uid("m-comment-name");
  // the popups load on the first press (extras.ts): reading a comment never downloads Popover, ReactionPicker or Menu
  const extras = signal<typeof import("./extras.ts") | null>(null);
  const load = (): Promise<typeof import("./extras.ts")> => import("./extras.ts").then((m) => { extras.set(m); return m; });
  // one popup button: an IconButton with the ARIA of a popup trigger; `panel` draws the popup once the module is here
  const popup = (o: { icon: unknown; cls: string; label: () => string; haspopup: string; panel: (m: typeof import("./extras.ts"), p: { anchor: () => Element | undefined; open: () => boolean; close: (refocus?: boolean) => void; label: () => string }) => unknown; opened?: () => void }): unknown => {
    const open = signal(false);
    let btn: HTMLElement | undefined;
    const close = (refocus?: boolean): void => { open.set(false); if (refocus) btn?.focus(); };
    return [
      h(IconButton, { icon: o.icon, size: "xs", variant: "ghost", class: o.cls, label: o.label, "aria-haspopup": o.haspopup, "aria-expanded": () => String(open()), ref: (x: HTMLElement) => { btn = x; },
        onClick: () => { if (open.peek()) { close(false); return; } void load().then(() => { open.set(true); queueMicrotask(() => o.opened?.()); }); } }),
      () => { const m = extras(); return m ? untrack(() => o.panel(m, { anchor: () => btn, open, close, label: o.label })) : null; },
    ];
  };

  const bodyNode = (): unknown => {
    const b = val(props.body);
    if (typeof b !== "string") return b;
    const known = props.mentions;
    return b.split(MENTION).map((part, i) => {
      if (i % 2 === 0) return part;
      const name = part.slice(1);
      if (known && !known.some((k) => k.toLowerCase() === name.toLowerCase())) return part;
      return props.onMention
        ? h(Button, { variant: "link", size: "sm", class: "m-comment-mention", onClick: () => props.onMention?.(name) }, part)
        : h("span", { class: "m-comment-mention" }, part);
    });
  };

  const reactionLabel = (r: CommentReaction): string => L().reaction?.(r.emoji, r.count, !!r.mine) ?? (r.mine ? t`${r.emoji} ${r.count}, you reacted` : t`${r.emoji} ${r.count}`);
  let reactReady = false;
  // one chip per emoji, kept while it stays: the count rolls and the pressed state changes in place
  const chip = (r: () => CommentReaction): unknown => {
    const fresh = reactReady;
    const inner = [h("span", { class: "m-comment-emoji", "aria-hidden": "true" }, () => r().emoji), h(CountRoll, { value: () => r().count, class: "m-comment-rcount" }), h("span", { class: "m-sr-only" }, () => reactionLabel(r()))];
    const el = props.onReact
      ? h(Chip, { size: "sm", selected: () => !!r().mine, selectedIcon: false, tone: () => (r().mine ? "primary" : "neutral"), class: "m-comment-reaction", onClick: () => { const x = untrack(r); props.onReact?.(x.emoji, !x.mine); } }, inner)
      : h(Chip, { size: "sm", class: "m-comment-reaction" }, inner);
    if (fresh && !off()) queueMicrotask(() => playNamed(props.react, { preset: "pop", from: { scale: 0.4 }, duration: 320, easing: "easeOutBack" }, el as HTMLElement, "react"));
    return el;
  };
  const list = computed(() => (val(props.reactions) ?? []).filter((r) => r.count > 0));
  const showPicker = !!props.onReact && props.picker !== false;
  const reactions = (): unknown => (!list().length && !showPicker ? null : untrack(() => h("div", { class: "m-comment-reactions", role: "group", "aria-label": () => L().react ?? t`Reactions` },
    h(For as never, { each: list, key: "emoji", children: (r: () => CommentReaction) => chip(r) }),
    showPicker ? popup({ icon: smile, cls: "m-comment-react-add", label: () => L().react ?? t`Add reaction`, haspopup: "dialog",
      panel: (m, p) => m.reactionPanel({ ...p, emojis: Array.isArray(props.picker) ? props.picker : undefined, selected: () => list().find((r) => r.mine)?.emoji ?? null,
        onPick: (e: string) => { const mine = untrack(list).find((r) => r.emoji === e)?.mine; props.onReact?.(e, !mine); } }) }) : null)));
  const hasReactions = computed(() => list().length > 0 || showPicker);

  const timeNode = (): unknown => {
    const v = val(props.time);
    if (v == null) return null;
    const d = new Date(v);
    return h("time", { class: "m-comment-time", datetime: d.toISOString(), title: d.toLocaleString() }, applyPipe("relative", d));
  };

  const actions = (): unknown => {
    if (props.actions === false) return null;
    const extra = typeof props.actions === "function" ? (props.actions as () => unknown)() : props.actions;
    const items = val(props.menu) ?? [];
    if (!props.onReply && extra == null && !items.length) return null;
    return h("div", { class: "m-comment-actions" },
      props.onReply ? h(Button, { variant: "ghost", size: "sm", class: "m-comment-reply", onClick: () => props.onReply?.() }, () => L().reply ?? t`Reply`) : null,
      extra ?? null,
      items.length ? (() => { let panel: HTMLElement | undefined; return popup({ icon: moreHorizontal, cls: "m-comment-menu", label: () => L().more ?? t`More`, haspopup: "menu",
        panel: (m, p) => m.morePanel({ ...p, items: () => val(props.menu) ?? [], ref: (x: HTMLElement) => { panel = x; } }), opened: () => extras.peek()?.focusFirst(panel) }); })() : null);
  };

  const avatar = (): unknown => {
    if (props.avatar === false) return null;
    if (props.avatar != null && props.avatar !== true) return h("span", { class: "m-comment-avatar" }, props.avatar);
    return h("span", { class: "m-comment-avatar" }, h(Avatar, { name: () => author().name, src: () => author().src, color, size: () => (val(props.size) === "compact" ? "sm" : "md"), decorative: true }));
  };

  const root = h("article", {
    class: () => cx("m-comment", val(props.size) === "compact" && "is-compact", val(props.pending) && "is-pending", val(props.failed) && "is-failed", val(props.class)),
    "data-m-color": color, "aria-labelledby": nameId, "aria-busy": () => (val(props.pending) ? "true" : null),
  },
  avatar(),
  h("div", { class: "m-comment-main" },
    h("header", { class: "m-comment-head" },
      h("span", { class: "m-comment-name", id: nameId }, () => author().name),
      () => (author().verified ? h(VerifiedMark, { size: "sm" }) : null),
      () => (author().role ? h(Badge, { size: "xs", tone: "primary", class: "m-comment-role" }, author().role) : null),
      timeNode,
      () => (val(props.edited) ? h("span", { class: "m-comment-edited" }, L().edited ?? t`edited`) : null),
      props.badges == null ? null : h("span", { class: "m-comment-badges" }, props.badges)),
    h("div", { class: "m-comment-body" }, bodyNode),
    () => (val(props.pending) ? h("p", { class: "m-comment-status", role: "status" }, L().sending ?? t`Sending…`) : null),
    () => (val(props.failed) ? h("p", { class: "m-comment-status is-error", role: "alert" }, L().failed ?? t`Not sent.`, " ",
      props.onRetry ? h(Button, { variant: "link", size: "sm", class: "m-comment-retry", onClick: () => props.onRetry?.() }, L().retry ?? t`Retry`) : null) : null),
    () => (hasReactions() ? untrack(reactions) : null),
    actions)) as HTMLElement;
  queueMicrotask(() => { reactReady = true; });

  if (props.appear && !off()) queueMicrotask(() => playNamed(props.enter, { preset: "rise", duration: 320, easing: "expo" }, root, "enter"));
  // highlight: a soft accent wash that fades out once (each time it turns true)
  const lit = signal(false);
  effect(() => {
    const on = !!val(props.highlight);
    untrack(() => {
      if (on === lit.peek()) return;
      lit.set(on);
      if (on && !off()) play(root, [{ backgroundColor: "var(--m-accent-soft)" }, { backgroundColor: "var(--m-accent-soft)", offset: 0.35 }, { backgroundColor: "transparent" }], { duration: 1600, easing: "out" });
    });
  });
  return root;
}
