// CommentThread (march/social): a whole discussion built from Comment. Nested replies (indented with a guide line up to
// `maxDepth`, deeper ones stay at the last level), pinned comments first, resolved threads folded into one line,
// long reply lists folded ("View 4 more replies"), a sort switch (oldest / newest / top), a count that rolls, and a
// composer (Textarea + Send) with @mention suggestions as Chips; Reply opens the same composer under the comment.
// Data in (`comments`, flat with parentId; bind:comments or uncontrolled), events out: sends, reactions, pins and
// resolves are optimistic and roll back when the hook rejects; a failed send stays with Retry. New comments slide in
// and flash, removed ones leave (kept until their animation ends); all on the motion engine, replaceable or off.
import "./comment-thread.css";
import { signal, computed, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { For } from "../../../dom/for.ts";
import { LEAVE } from "../../../dom/insert.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, uid, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { on } from "../../../core/util.ts";
import { model } from "../../../forms/util.ts";
import { announce } from "../../../managers/announcer/index.ts";
import { still } from "../../../motion/engine/parts.ts";
import { playNamed, type NamedMotion } from "../../../motion/named.ts";
import { pin as pinIcon } from "../../../icons/glyphs/pin.ts";
import { checkCircle } from "../../../icons/glyphs/checkCircle.ts";
import { message } from "../../../icons/glyphs/message.ts";
import { Comment, type CommentAuthor, type CommentReaction, type CommentLabels } from "../comment/index.ts";
import { Avatar } from "../avatar/index.ts";
import { CountRoll } from "../count-roll/index.ts";
import { Button } from "../../actions/button/index.ts";
import { Chip } from "../../actions/chip/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { Textarea } from "../../forms/textarea/index.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { Empty } from "../../feedback/empty/index.ts";
import type { MenuItem } from "../../actions/menu/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

export type { CommentAuthor, CommentReaction } from "../comment/index.ts";

/** One comment of a thread (flat: replies name their `parentId`). */
export interface ThreadComment {
  id: string;
  /** The comment this one answers (none: a top-level comment). */
  parentId?: string | null | undefined;
  author: CommentAuthor;
  time: Date | string | number;
  body: unknown;
  edited?: boolean | undefined;
  reactions?: readonly CommentReaction[] | undefined;
  /** Pinned to the top (top-level comments). */
  pinned?: boolean | undefined;
  /** Resolved: the thread folds into one line (top-level comments). */
  resolved?: boolean | undefined;
  /** On its way (an optimistic send). */
  pending?: boolean | undefined;
  /** Sending failed (Retry). */
  failed?: boolean | undefined;
}
export type CommentSort = "oldest" | "newest" | "top";
/** The leave and enter of comments. */
export type CommentThreadMotion = NamedMotion<"enter" | "leave">;
/** Every text of a CommentThread (each Comment's own texts go in `commentLabels`). */
export interface CommentThreadLabels {
  title?: string; placeholder?: string; replyPlaceholder?: string; send?: string; cancel?: string; sort?: string;
  oldest?: string; newest?: string; top?: string; pinned?: string; resolved?: string; pin?: string; unpin?: string;
  resolve?: string; reopen?: string; delete?: string; show?: string; hide?: string; empty?: string; emptyText?: string; mention?: string;
  /** "12 comments". */
  count?: (n: number) => string;
  /** "View 4 more replies". */
  moreReplies?: (n: number) => string;
  /** What screen readers hear when someone else's comment arrives. */
  arrived?: (name: string) => string;
}
/** Handed to `renderComment`. */
export interface ThreadCommentContext { depth: number; reply(): void; react(emoji: string, on: boolean): void; menu: readonly MenuItem[] }

export interface CommentThreadProps {
  /** The comments, flat (replies name their parentId). A plain array is the starting list; a signal, getter or `bind:comments` is yours. @tr Yorumlar, düz liste (yanıtlar parentId belirtir). Düz dizi başlangıç listesidir; sinyal, erişimci ya da `bind:comments` sizindir. */
  comments?: MaybeFn<readonly ThreadComment[] | undefined>;
  /** Writes the list back (set by `bind:comments`). @tr Listeyi geri yazar (`bind:comments` verir). */
  setComments?: ((list: readonly ThreadComment[]) => void) | undefined;
  /** You: the author of new comments; without it there is no composer. @tr Siz: yeni yorumların yazarı; verilmezse yazma alanı olmaz. */
  me?: MaybeFn<CommentAuthor | undefined>;
  /** Send a comment (parentId null: top level). Return the saved comment (replaces the optimistic one) or nothing; a rejected promise marks it failed (Retry). @tr Yorum gönderir (parentId null: en üst düzey). Kaydedilen yorumu döndürün (iyimser olanın yerine geçer) ya da hiçbir şey; reddedilen söz başarısız sayar (Yeniden dene). */
  onSend?: ((text: string, parentId: string | null) => unknown) | undefined;
  /** A reaction toggled (optimistic; a rejected promise rolls back). @tr Bir tepki değişti (iyimser; reddedilen söz geri alır). */
  onReact?: ((comment: ThreadComment, emoji: string, on: boolean) => unknown) | undefined;
  /** Pin or unpin a top-level comment; shows Pin in its menu. @tr En üst düzey yorumu sabitler ya da bırakır; menüsünde Sabitle görünür. */
  onPin?: ((comment: ThreadComment, on: boolean) => unknown) | undefined;
  /** Resolve or reopen a thread; shows Resolve in its menu. @tr Bir konuyu çözüldü sayar ya da yeniden açar; menüsünde Çözüldü görünür. */
  onResolve?: ((comment: ThreadComment, on: boolean) => unknown) | undefined;
  /** Delete your own comment (it leaves at once; a rejected promise brings it back). @tr Kendi yorumunuzu siler (hemen gider; reddedilen söz geri getirir). */
  onDelete?: ((comment: ThreadComment) => unknown) | undefined;
  /** Order of top-level comments: oldest (default), newest, top (most reactions). Replies stay oldest first. @tr En üst düzey yorumların sırası: oldest (varsayılan), newest, top (en çok tepki). Yanıtlar hep eskiden yeniye. */
  sort?: MaybeFn<CommentSort | undefined>;
  /** Writes the sort back (set by `bind:sort`). @tr Sıralamayı geri yazar (`bind:sort` verir). */
  setSort?: ((s: CommentSort) => void) | undefined;
  /** The sort switch in the header: the orders it offers, or false. Default all three. @tr Başlıktaki sıralama seçici: sunduğu sıralar ya da false. Varsayılan üçü de. */
  sorts?: readonly CommentSort[] | false | undefined;
  /** Nesting levels before replies stop indenting (default 3). @tr Yanıtların içeri girmeyi bıraktığı düzey sayısı (varsayılan 3). */
  maxDepth?: number | undefined;
  /** Replies shown before "View N more replies" (default 2; 0 shows all). @tr "N yanıt daha gör" öncesinde gösterilen yanıtlar (varsayılan 2; 0 hepsini gösterir). */
  collapseAfter?: number | undefined;
  /** People offered after "@" in the composer and picked out in bodies. @tr Yazma alanında "@" sonrası önerilen ve metinlerde vurgulanan kişiler. */
  mentions?: MaybeFn<readonly CommentAuthor[] | undefined>;
  /** Where the composer sits: bottom (default), top, or false. @tr Yazma alanının yeri: bottom (varsayılan), top ya da false. */
  composer?: "top" | "bottom" | false | undefined;
  /** The header (title, count, sort): false hides it, `(count) => node` replaces it. @tr Başlık (ad, sayı, sıralama): false gizler, `(count) => node` yerine geçer. */
  header?: false | ((count: number) => unknown) | undefined;
  /** The empty state: your node, or false. @tr Boş durum: kendi düğümünüz ya da false. */
  empty?: unknown;
  /** Draw a comment yourself (the nesting, folding and keys stay). @tr Bir yorumu kendiniz çizin (iç içelik, katlama ve tuşlar kalır). */
  renderComment?: ((c: ThreadComment, ctx: ThreadCommentContext) => unknown) | undefined;
  /** Flash comments that arrive while it is open. Default true. @tr Açıkken gelen yorumları parlatır. Varsayılan true. */
  highlightNew?: boolean | undefined;
  /** Screen readers hear others' new comments. Default true. @tr Ekran okuyucular başkalarının yeni yorumlarını duyar. Varsayılan true. */
  announce?: boolean | undefined;
  /** Every text of the thread. @tr Konunun bütün metinleri. */
  labels?: CommentThreadLabels | undefined;
  /** Texts of each Comment (edited, reply, sending…). @tr Her Comment'in metinleri (düzenlendi, yanıtla, gönderiliyor…). */
  commentLabels?: CommentLabels | undefined;
  /** All motion: false / "none" turns it off. @tr Bütün hareket: false / "none" kapatır. */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** A new comment appearing (default slide). @tr Yeni yorumun belirmesi (varsayılan slide). */
  enter?: CommentThreadMotion | undefined;
  /** A comment leaving (default fade). @tr Bir yorumun gidişi (varsayılan fade). */
  leave?: CommentThreadMotion | undefined;
  /** Extra class on the root. @tr Köke eklenen sınıf. */
  class?: ClassProp;
}

const settles = (r: unknown): r is PromiseLike<unknown> => !!r && typeof (r as PromiseLike<unknown>).then === "function";
const score = (c: ThreadComment): number => (c.reactions ?? []).reduce((a, r) => a + r.count, 0);
const at = (c: ThreadComment): number => +new Date(c.time);

/** `<CommentThread bind:comments={$comments} me={me} onSend={(text, parent) => api.post(text, parent)} />` */
export function CommentThread(props: CommentThreadProps): Element {
  const L = (): CommentThreadLabels => props.labels ?? {};
  const off = (): boolean => still(props.motion);
  const [list, setList] = model<readonly ThreadComment[]>(props, [], "comments");
  const [sortRaw, setSortRaw] = model<CommentSort | undefined>(props, "oldest", "sort");
  const sort = (): CommentSort => sortRaw() ?? "oldest";
  const me = (): CommentAuthor | undefined => val(props.me);
  const mine = (c: ThreadComment): boolean => { const m = me(); return !!m && (m.id != null ? m.id === c.author.id : m.name === c.author.name); };
  const maxDepth = Math.max(1, props.maxDepth ?? 3);
  const people = (): readonly CommentAuthor[] => val(props.mentions) ?? [];

  const byParent = computed(() => {
    const map = new Map<string | null, ThreadComment[]>(), ids = new Set(list().map((c) => c.id));
    for (const c of list()) { const p = c.parentId && ids.has(c.parentId) ? c.parentId : null; map.set(p, [...(map.get(p) ?? []), c]); }
    for (const [p, xs] of map) {
      if (p !== null) xs.sort((a, b) => at(a) - at(b));
      else { const s = sort(); xs.sort((a, b) => (+!!b.pinned - +!!a.pinned) || (s === "newest" ? at(b) - at(a) : s === "top" ? score(b) - score(a) || at(a) - at(b) : at(a) - at(b))); }
    }
    return map;
  });
  const count = computed(() => list().filter((c) => !c.failed).length);

  // ---- writes: optimistic, rolled back when the hook rejects
  const patch = (id: string, f: (c: ThreadComment) => ThreadComment | null): void => {
    setList(untrack(list).flatMap((c) => (c.id === id ? (f(c) ?? []) : [c])));
  };
  const guard = (res: unknown, undo: () => void): void => { if (settles(res)) res.then(undefined, undo); };
  const react = (c: ThreadComment, emoji: string, on: boolean): void => {
    const before = untrack(list);
    patch(c.id, (x) => {
      const rs = [...(x.reactions ?? [])], i = rs.findIndex((r) => r.emoji === emoji);
      if (i < 0) rs.push({ emoji, count: on ? 1 : 0, mine: on });
      else rs[i] = { ...rs[i]!, count: Math.max(0, rs[i]!.count + (on ? 1 : -1)), mine: on };
      return { ...x, reactions: rs };
    });
    guard(props.onReact?.(c, emoji, on), () => setList(before));
  };
  const toggle = (c: ThreadComment, key: "pinned" | "resolved", hook: ((c: ThreadComment, on: boolean) => unknown) | undefined): void => {
    const before = untrack(list), on = !c[key];
    patch(c.id, (x) => ({ ...x, [key]: on }));
    guard(hook?.(c, on), () => setList(before));
  };
  const remove = (c: ThreadComment): void => {
    const before = untrack(list), gone = new Set([c.id]);
    for (let grew = true; grew;) { grew = false; for (const x of before) if (x.parentId && gone.has(x.parentId) && !gone.has(x.id)) { gone.add(x.id); grew = true; } }
    setList(before.filter((x) => !gone.has(x.id)));
    guard(props.onDelete?.(c), () => setList(before));
  };
  const send = (text: string, parentId: string | null, retryId?: string): void => {
    const author = me();
    if (!author || !text.trim()) return;
    const id = retryId ?? uid("m-comment-tmp");
    const draft: ThreadComment = { id, parentId, author, time: new Date(), body: text.trim(), pending: true };
    if (retryId) patch(id, (x) => ({ ...x, pending: true, failed: false })); else { ownIds.add(id); setList([...untrack(list), draft]); }
    Promise.resolve(props.onSend?.(text.trim(), parentId)).then((saved) => {
      const s = saved && typeof saved === "object" && "id" in (saved as object) ? (saved as ThreadComment) : null;
      if (s) ownIds.add(s.id);
      patch(id, (x) => (s ? { ...x, ...s, pending: false, failed: false } : { ...x, pending: false }));
    }, () => patch(id, (x) => ({ ...x, pending: false, failed: true })));
  };

  // ---- folding, replying, what is new
  const expanded = signal<ReadonlySet<string>>(new Set()), shownResolved = signal<ReadonlySet<string>>(new Set());
  const flip = (s: typeof expanded, id: string): void => { const n = new Set(s.peek()); if (!n.delete(id)) n.add(id); s.set(n); };
  const replying = signal<string | null>(null);
  const ownIds = new Set<string>();
  const seen = new Set<string>(untrack(list).map((c) => c.id));
  let ready = false;
  queueMicrotask(() => { ready = true; });

  // ---- the composer: Textarea + Send, @mention suggestions, Ctrl/Cmd+Enter
  const composer = (parentId: string | null, onDone?: () => void): HTMLElement => {
    const text = signal("");
    let area: HTMLTextAreaElement | null = null;
    const query = signal<string | null>(null);
    const findQuery = (): void => {
      const v = area?.value ?? "", upto = v.slice(0, area?.selectionStart ?? v.length), m = /(?:^|\s)@([\p{L}\p{N}_]*)$/u.exec(upto);
      query.set(m && people().length ? m[1]!.toLowerCase() : null);
    };
    const pick = (p: CommentAuthor): void => {
      const v = text(), caret = area?.selectionStart ?? v.length, upto = v.slice(0, caret).replace(/@([\p{L}\p{N}_]*)$/u, `@${p.name.replace(/\s+/g, "")} `);
      text.set(upto + v.slice(caret));
      query.set(null);
      queueMicrotask(() => { area?.focus(); area?.setSelectionRange?.(upto.length, upto.length); });
    };
    const submit = (): void => { const v = text(); if (!v.trim()) return; send(v, parentId); text.set(""); query.set(null); onDone?.(); };
    const suggestions = computed(() => { const q = query(); return q === null ? [] : people().filter((p) => p.name.toLowerCase().replace(/\s+/g, "").includes(q)).slice(0, 5); });
    const box = h("div", { class: cx("m-thread-composer", parentId && "is-reply") },
      () => { const m = me(); return m ? untrack(() => h(Avatar, { name: m.name, src: m.src, color: m.color, size: parentId ? "sm" : "md", decorative: true, class: "m-thread-me" })) : null; },
      h("div", { class: "m-thread-field" },
        h(Textarea, {
          value: text, rows: parentId ? 1 : 2, autosize: true, placeholder: parentId ? L().replyPlaceholder ?? t`Write a reply…` : L().placeholder ?? t`Add a comment…`,
          "aria-label": parentId ? L().replyPlaceholder ?? t`Write a reply…` : L().placeholder ?? t`Add a comment…`,
          ref: (el: HTMLTextAreaElement) => { area = el; on(el, "input", findQuery); on(el, "click", findQuery); },
          onKeyDown: (e: KeyboardEvent) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); submit(); }
            else if (e.key === "Escape" && (query() !== null || parentId)) { e.preventDefault(); if (query() !== null) query.set(null); else onDone?.(); }
          },
        }),
        () => (suggestions().length ? untrack(() => h("div", { class: "m-thread-suggest", role: "group", "aria-label": L().mention ?? t`Mention someone` },
          suggestions().map((p) => h(Chip, { size: "sm", class: "m-thread-suggest-chip", onClick: () => pick(p), icon: h(Avatar, { name: p.name, src: p.src, color: p.color, size: "xs", decorative: true }) }, p.name)))) : null),
        h("div", { class: "m-thread-composer-actions" },
          parentId ? h(Button, { variant: "ghost", size: "sm", onClick: () => onDone?.() }, L().cancel ?? t`Cancel`) : null,
          h(Button, { variant: "primary", size: "sm", disabled: () => !text().trim(), onClick: submit, class: "m-thread-send" }, L().send ?? t`Send`)))) as HTMLElement;
    if (parentId) queueMicrotask(() => area?.focus());
    return box;
  };

  // ---- one comment with its replies
  const item = (c: () => ThreadComment, depth: number): HTMLElement => {
    const first = untrack(c), id = first.id;
    const fresh = ready && !seen.has(id);
    seen.add(id);
    const lit = signal(false);
    if (fresh && !ownIds.has(id)) {
      if (props.highlightNew !== false) { lit.set(true); queueMicrotask(() => lit.set(false)); }
      if (props.announce !== false) announce(L().arrived?.(first.author.name) ?? t`New comment from ${first.author.name}`);
    }
    const top = !first.parentId;
    const menu = (): MenuItem[] => {
      const x = c(), out: MenuItem[] = [];
      if (top && props.onPin) out.push({ label: x.pinned ? L().unpin ?? t`Unpin` : L().pin ?? t`Pin`, icon: pinIcon, onSelect: () => toggle(untrack(c), "pinned", props.onPin) });
      if (top && props.onResolve) out.push({ label: x.resolved ? L().reopen ?? t`Reopen` : L().resolve ?? t`Resolve`, icon: checkCircle, onSelect: () => toggle(untrack(c), "resolved", props.onResolve) });
      if (props.onDelete && mine(x) && !x.pending) out.push({ label: L().delete ?? t`Delete`, danger: true, onSelect: () => remove(untrack(c)) });
      return out;
    };
    const canReply = (): boolean => !!me() && !!props.onSend && !c().pending && !c().failed;
    const reply = (): void => { replying.set(replying.peek() === id ? null : id); };
    const ctx: ThreadCommentContext = { depth, reply, react: (e, on) => react(untrack(c), e, on), get menu() { return menu(); } };
    const names = (): string[] | undefined => { const p = people(); return p.length ? p.map((x) => x.name.replace(/\s+/g, "")) : undefined; };
    const body = props.renderComment ? () => { const x = c(); return untrack(() => props.renderComment!(x, ctx)); } : h(Comment, {
      author: () => c().author, time: () => c().time, body: () => c().body, edited: () => c().edited, reactions: () => c().reactions,
      onReact: props.onReact || me() ? (e: string, on: boolean) => react(untrack(c), e, on) : undefined,
      onReply: me() && props.onSend ? () => { if (canReply()) reply(); } : undefined, menu,
      badges: () => { const x = c(); return [x.pinned ? h(Badge, { size: "xs", tone: "primary", class: "m-thread-pinned" }, L().pinned ?? t`Pinned`) : null, x.resolved ? h(Badge, { size: "xs", tone: "success", class: "m-thread-resolved" }, L().resolved ?? t`Resolved`) : null]; },
      mentions: names(), pending: () => c().pending, failed: () => c().failed, onRetry: () => send(String(untrack(c).body), untrack(c).parentId ?? null, id),
      highlight: lit, size: depth > 0 ? "compact" : "md", labels: props.commentLabels, motion: props.motion,
    });
    const replies = (): unknown => {
      const kids = byParent().get(id) ?? [];
      if (!kids.length) return null;
      return untrack(() => {
        const nextDepth = Math.min(depth + 1, maxDepth - 1), limit = props.collapseAfter ?? 2;
        const shown = computed(() => { const all = byParent().get(id) ?? []; return limit > 0 && !expanded().has(id) ? all.slice(0, limit) : all; });
        const rest = computed(() => Math.max(0, (byParent().get(id) ?? []).length - shown().length));
        return h("div", { class: cx("m-thread-replies", nextDepth > depth && "is-nested"), role: "group" },
          h(For as never, { each: shown, key: "id", children: (r: () => ThreadComment) => item(r, nextDepth) }),
          () => (rest() > 0 || (expanded().has(id) && limit > 0 && (byParent().get(id) ?? []).length > limit) ? untrack(() => h(Button, {
            variant: "ghost", size: "sm", icon: message, class: "m-thread-more", "aria-expanded": () => String(expanded().has(id)), onClick: () => flip(expanded, id),
          }, () => (expanded().has(id) ? L().hide ?? t`Hide replies` : L().moreReplies?.(rest()) ?? t`View ${rest()} more replies`))) : null));
      });
    };
    const folded = (): boolean => !!c().resolved && top && !shownResolved().has(id);
    const el = h("div", { class: () => cx("m-thread-item", top && "is-top", c().pinned && "is-pinned", c().resolved && "is-resolved"), "data-comment": id },
      () => (folded() ? untrack(() => h("div", { class: "m-thread-folded" },
        h(Avatar, { name: () => c().author.name, src: () => c().author.src, color: () => c().author.color, size: "xs", decorative: true }),
        h("span", { class: "m-thread-folded-text" }, h("strong", null, () => c().author.name), " · ", L().resolved ?? t`Resolved`),
        h(Button, { variant: "ghost", size: "sm", onClick: () => flip(shownResolved, id) }, L().show ?? t`Show`))) : untrack(() => [
        body,
        () => (replying() === id ? untrack(() => h("div", { class: "m-thread-reply-box" }, composer(id, () => replying.set(null)))) : null),
        replies,
        c().resolved && top ? h(Button, { variant: "ghost", size: "sm", class: "m-thread-fold", onClick: () => flip(shownResolved, id) }, L().hide ?? t`Hide`) : null,
      ]))) as HTMLElement;
    if (fresh && !off()) queueMicrotask(() => playNamed(props.enter, { preset: "slide", from: { y: 10 }, duration: 340, easing: "expo" }, el, "enter"));
    (el as unknown as Record<symbol, () => Promise<void>>)[LEAVE] = () => {
      const p = off() ? null : playNamed(props.leave, { preset: "fade", from: { x: -16 }, duration: 220, easing: "in" }, el, "leave");
      return p ? p.finished : Promise.resolve();
    };
    return el;
  };

  // ---- header, list, empty, composer
  const header = (): unknown => {
    if (props.header === false) return null;
    if (typeof props.header === "function") return () => (props.header as (n: number) => unknown)(count());
    const sorts = props.sorts === false ? [] : props.sorts ?? ["oldest", "newest", "top"];
    const sortName = (s: CommentSort): string => (s === "oldest" ? L().oldest ?? t`Oldest` : s === "newest" ? L().newest ?? t`Newest` : L().top ?? t`Top`);
    return h("div", { class: "m-thread-head" },
      h("h3", { class: "m-thread-title" }, L().title ?? t`Comments`, h("span", { class: "m-thread-count", "aria-hidden": "true" }, h(CountRoll, { value: count })),
        h("span", { class: "m-sr-only m-thread-count-text" }, () => L().count?.(count()) ?? t`${count()} comments`)),
      sorts.length > 1 ? h(Segmented, { size: "sm" as const, options: sorts.map((s) => ({ value: s, label: sortName(s) })), value: sort, onChange: (v: unknown) => setSortRaw(v as CommentSort), "aria-label": L().sort ?? t`Sort comments`, class: "m-thread-sort" }) : null);
  };
  const tops = computed(() => byParent().get(null) ?? []);
  const empty = (): unknown => {
    if (props.empty === false) return null;
    if (props.empty != null) return props.empty;
    return h(Empty, { size: "sm", icon: message, title: L().empty ?? t`No comments yet`, class: "m-thread-empty" }, L().emptyText ?? t`Start the conversation.`);
  };
  const where = props.composer ?? "bottom";
  const mainComposer = (): unknown => (where === false ? null : () => (me() && props.onSend ? untrack(() => composer(null)) : null));
  return h("section", { class: () => cx("m-thread", val(props.class)), "aria-label": () => L().title ?? t`Comments` },
    header(),
    where === "top" ? mainComposer() : null,
    h("div", { class: "m-thread-list", role: "feed", "aria-busy": () => String(list().some((c) => c.pending)) },
      h(For as never, { each: tops, key: "id", children: (r: () => ThreadComment) => item(r, 0) })),
    () => (tops().length ? null : untrack(empty)),
    where === "bottom" ? mainComposer() : null) as HTMLElement;
}
