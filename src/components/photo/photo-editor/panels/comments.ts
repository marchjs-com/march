// The Comments panel: every layer comment of the document (collab.ts shares them as they are written), newest first,
// with its layer, author and time; show or hide resolved ones; resolve; jump to a comment (selects its layer and
// centers the view on its point); write a new comment on the active layer at the view's center. When collaboration
// runs (ed.shared.collab with comment / resolve), comments go through it so everyone sees them.
import { signal, untrack } from "../../../../core/reactive.ts";
import { h } from "../../../../dom/h.ts";
import { For } from "../../../../dom/for.ts";
import { t, locale } from "../../../../core/i18n.ts";
import { cx } from "../../../../core/util.ts";
import { roving } from "../../../../ui/focus.ts";
import { Button } from "../../../actions/button/index.ts";
import { IconButton } from "../../../actions/icon-button/index.ts";
import { Checkbox } from "../../../forms/checkbox/index.ts";
import { Textarea } from "../../../forms/textarea/index.ts";
import { Empty } from "../../../feedback/empty/index.ts";
import { defineIcon } from "../../../../icons/svg.ts";
import { newId, walk, type ImageDocument, type LayerComment } from "../../../../image/doc/index.ts";
import type { DocEntry, Editor } from "../editor.ts";
import { forActive } from "./common.ts";
import { panTo, viewportOf } from "./navigator.ts";
import { screenToDoc } from "../../../../image/doc/tools/view.ts";

const CICONS = {
  resolve: defineIcon("pe-cm-resolve", ["M5 12l5 5 9-10"]),
  reopen: defineIcon("pe-cm-reopen", ["M4 12a8 8 0 1 0 2.5-5.8", "M4 4v4h4"]),
  jump: defineIcon("pe-cm-jump", ["o:12,12,7", "M12 2v4", "M12 18v4", "M2 12h4", "M18 12h4"]),
};

export interface CommentRow { layer: string; layerName: string; comment: LayerComment }
/** Every comment of the document, newest first. */
export function allComments(doc: ImageDocument): CommentRow[] {
  const out: CommentRow[] = [];
  for (const [l] of walk(doc.layers)) for (const c of l.comments ?? []) out.push({ layer: l.id, layerName: l.name, comment: c });
  return out.sort((a, b) => b.comment.at - a.comment.at);
}

interface CollabLike { me?: { name?: string }; comment?: (layer: string, text: string, at?: [number, number]) => void; resolve?: (layer: string, id: string) => void }
const collabOf = (ed: Editor): CollabLike | undefined => ed.shared.collab as CollabLike | undefined;

/** Add a comment to a layer (one undo step; shared when collaborating). */
export function addComment(ed: Editor, layer: string, text: string, at?: [number, number]): void {
  const c = collabOf(ed);
  if (c?.comment) { c.comment(layer, text, at); return; }
  const author = c?.me?.name ?? t`You`;
  const item: LayerComment = { id: newId("c"), author, text, at: Date.now(), ...(at ? { x: at[0], y: at[1] } : {}) };
  ed.change("Comment", (d) => { const l = d.find(layer); if (l) l.comments = [...(l.comments ?? []), item]; });
}
/** Resolve (or reopen) a comment (one undo step). */
export function resolveComment(ed: Editor, layer: string, id: string, resolved = true): void {
  const c = collabOf(ed);
  if (resolved && c?.resolve) { c.resolve(layer, id); return; }
  ed.change(resolved ? "Resolve Comment" : "Reopen Comment", (d) => { const l = d.find(layer); if (l) l.comments = (l.comments ?? []).map((x) => (x.id === id ? { ...x, resolved } : x)); });
}

export default function CommentsPanel(ed: Editor): Element {
  return forActive(ed, "m-pe-comments", t`Comments`, (e) => commentsOf(ed, e));
}

function commentsOf(ed: Editor, e: DocEntry): unknown {
  const doc = e.doc;
  const showResolved = signal(false);
  const draft = signal("");
  let list!: HTMLElement;
  const rows = (): CommentRow[] => { e.rev(); const all = allComments(doc); return showResolved() ? all : all.filter((r) => !r.comment.resolved); };
  const when = (at: number): string => { try { return new Intl.DateTimeFormat(locale() || undefined, { dateStyle: "short", timeStyle: "short" }).format(at); } catch { return new Date(at).toISOString(); } };

  const jump = (r: CommentRow): void => {
    if (doc.activeId !== r.layer) { doc.setActive(r.layer); doc.invalidate(null, true); }
    if (r.comment.x != null && r.comment.y != null) panTo(ed, e, r.comment.x, r.comment.y);
    ed.announce(t`Comment on ${r.layerName}`);
  };
  const post = (): void => {
    const text = untrack(draft).trim(), l = doc.active;
    if (!text || !l) return;
    const [vw, vh] = viewportOf(ed);
    const [x, y] = screenToDoc(untrack(e.view), vw / 2, vh / 2);
    addComment(ed, l.id, text, [Math.round(Math.max(0, Math.min(doc.width, x))), Math.round(Math.max(0, Math.min(doc.height, y)))]);
    draft.set("");
    ed.announce(t`Comment added to ${l.name}`);
  };

  const row = (x: () => CommentRow): Element => {
    const R = (): CommentRow => x();
    return h("article", {
      class: () => cx("m-pe-cmrow", R().comment.resolved && "is-resolved"), role: "listitem", tabindex: "-1", "data-comment": untrack(x).comment.id,
      "aria-label": () => `${R().comment.author}, ${R().layerName}: ${R().comment.text}${R().comment.resolved ? `, ${t`resolved`}` : ""}`,
      onKeydown: (ev: KeyboardEvent) => { if (ev.key === "Enter" && ev.target === ev.currentTarget) { jump(R()); ev.preventDefault(); } },
    },
      h("header", { class: "m-pe-cmhead" },
        h("strong", { class: "m-pe-cmauthor" }, () => R().comment.author),
        h("span", { class: "m-pe-cmlayer" }, () => R().layerName),
        h("time", { class: "m-pe-cmtime" }, () => when(R().comment.at)),
      ),
      h("p", { class: "m-pe-cmtext" }, () => R().comment.text),
      h("div", { class: "m-pe-cmtools" },
        h(IconButton, { icon: CICONS.jump, size: "sm", variant: "ghost", label: t`Go to comment`, onClick: () => jump(R()) }),
        h(IconButton, {
          icon: () => (R().comment.resolved ? CICONS.reopen : CICONS.resolve), size: "sm", variant: "ghost",
          label: () => (R().comment.resolved ? t`Reopen` : t`Resolve`),
          onClick: () => { const r = R(), on = !r.comment.resolved; resolveComment(ed, r.layer, r.comment.id, on); ed.announce(on ? t`Comment resolved` : t`Comment reopened`); },
        }),
      ),
    );
  };

  list = h("div", {
    class: "m-pe-cmlist", role: "list", "aria-label": t`Comments`,
    onKeydown: (ev: KeyboardEvent) => { if (roving(ev, [...list.querySelectorAll<HTMLElement>(".m-pe-cmrow")])) ev.stopPropagation(); },
  },
    h(For, { each: rows, key: (r: CommentRow) => r.comment.id, children: row }),
    () => (rows().length ? null : h(Empty, { size: "sm", title: showResolved() ? t`No comments yet` : t`No open comments` })),
  ) as HTMLElement;

  return [
    h("div", { class: "m-pe-cmbar" },
      h(Checkbox, { label: t`Show resolved`, get value() { return showResolved(); }, setValue: (v: boolean) => showResolved.set(v) }),
      h("span", { class: "m-pe-cmcount", "aria-live": "polite" }, () => { e.rev(); const all = allComments(doc); return t`${all.filter((r) => !r.comment.resolved).length} open`; }),
    ),
    h("div", { class: "m-pe-lscroll" }, list),
    h("div", { class: "m-pe-cmnew", role: "group", "aria-label": t`New comment` },
      h(Textarea, {
        class: "m-pe-cmdraft", rows: 2, autosize: true, "aria-label": t`Comment text`, get placeholder() { e.srev(); return doc.active ? t`Comment on ${doc.active.name}…` : t`Select a layer to comment on`; },
        get value() { return draft(); }, setValue: (v: string) => draft.set(v),
        onKeyDown: (ev: KeyboardEvent) => { if (ev.key === "Enter" && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); post(); } },
      }),
      h(Button, { size: "sm", variant: "primary", disabled: () => { e.srev(); return !draft().trim() || !doc.active; }, onClick: post }, t`Comment`),
    ),
  ];
}
