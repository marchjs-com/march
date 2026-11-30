// SourceControl › History (loaded when the tab opens): every branch's commits on a lane graph with branch / tag chips;
// a commit shows its message, files (a diff on click) and actions.
import { h } from "../../../dom/h.ts";
import { t } from "../../../core/i18n.ts";
import { getOwner, runWithOwner } from "../../../core/reactive.ts";
import { cx } from "../../../ui/util.ts";
import { isActivateKey } from "../../../ui/behave.ts";
import type { LogEntry } from "../../../git/repo.ts";
import { text } from "../../../git/bytes.ts";
import { Button } from "../../actions/button/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Empty } from "../../feedback/empty/index.ts";
import { Spinner } from "../../feedback/spinner/index.ts";
import { layoutGraph, graphCell } from "./graph.ts";
import { history as historyIcon } from "../../../icons/glyphs/history.ts";
import { copy } from "../../../icons/glyphs/copy.ts";
import { STATUS_LETTER, split, type Ctx } from "./shared.ts";

const ago = (ts: number): string => {
  const s = Math.max(0, Date.now() / 1000 - ts);
  if (s < 60) return t`just now`;
  if (s < 3600) return t`${Math.floor(s / 60)} min ago`;
  if (s < 86400) return t`${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 30) return t`${Math.floor(s / 86400)} d ago`;
  return new Date(ts * 1000).toLocaleDateString();
};
const dialogs = () => import("./dialogs.ts");

function commitFiles(ctx: Ctx, e: LogEntry): Element {
  const box = h("div", { class: "m-scm-commit-files" }, Spinner({ size: "sm" } as never)) as HTMLElement;
  const r = ctx.repoOf()!, owner = getOwner(), props = ctx.props, run = ctx.run;
  r.changedFiles(e.commit.parents[0], e.oid).then((files) => box.replaceChildren(ctx.enter(runWithOwner(owner, () => h("div", null,
    h("pre", { class: "m-scm-message" }, e.commit.message.trim()),
    h("p", { class: "m-scm-muted" }, `${e.commit.author.name} <${e.commit.author.email}> · ${new Date(e.commit.author.timestamp * 1000).toLocaleString()} · ${e.oid.slice(0, 10)}`),
    h("div", { class: "m-scm-commit-actions" },
      Button({ size: "sm", variant: "ghost", onClick: () => run(t`Switching`, (rr) => rr.checkout(e.oid), { filesChanged: true }), children: t`Check out` }),
      Button({ size: "sm", variant: "ghost", onClick: () => dialogs().then((d) => d.newBranchDialog(ctx, e.oid)), children: t`Branch here…` }),
      Button({ size: "sm", variant: "ghost", onClick: () => run(t`Cherry-picking`, (rr) => rr.cherryPick(e.oid), { filesChanged: true }).then((o) => ctx.outcome(o, t`Cherry-pick`)), children: t`Cherry-pick` }),
      Button({ size: "sm", variant: "ghost", onClick: () => dialogs().then((d) => d.tagDialog(ctx, e.oid)), children: t`Tag…` }),
      Button({ size: "sm", variant: "ghost", onClick: async () => { if (await ctx.confirm({ title: t`Reset the branch here?`, message: t`The branch moves to ${e.oid.slice(0, 7)}; your files keep their content as changes.`, ok: t`Reset` })) await run(t`Resetting`, (rr) => rr.reset(e.oid, "mixed"), { filesChanged: true }); }, children: t`Reset here…` }),
      IconButton({ icon: copy, label: t`Copy commit id`, size: "xs", onClick: () => { void globalThis.navigator?.clipboard?.writeText(e.oid); ctx.notify(t`Copied`, "info"); } } as never)),
    h("ul", { class: "m-scm-files" }, ...files.map((f) => h("li", { class: "m-scm-file", "data-status": f.kind },
      h("div", { class: "m-scm-file-row", role: "button", tabIndex: 0, onClick: async () => {
        const [a, b] = [await r.readAt(f.path, e.commit.parents[0] ?? "").catch(() => undefined), await r.readAt(f.path, e.oid)];
        if (props.onOpenDiff) props.onOpenDiff({ title: `${split(f.path).name} @ ${e.oid.slice(0, 7)}`, path: f.path, left: a ? text(a) : "", right: b ? text(b) : "" });
        else void dialogs().then((d) => d.diffDialog(`${f.path} @ ${e.oid.slice(0, 7)}`, a, b));
      } }, h("span", { class: "m-scm-name" }, split(f.path).name), h("span", { class: "m-scm-dir" }, split(f.path).dir), h("span", { class: "m-scm-letter" }, STATUS_LETTER[f.kind] ?? "?")))))))))).catch(() => box.replaceChildren());
  return box;
}

/** The History tab. */
export function historyView(ctx: Ctx): unknown {
  return () => {
    const entries = ctx.log();
    if (!entries.length) return Empty({ icon: historyIcon, title: t`No commits yet`, size: "sm", children: t`Your first commit starts the history.` } as never);
    const rows = layoutGraph(entries.map((e) => ({ oid: e.oid, parents: e.commit.parents })));
    const width = Math.min(8, Math.max(...rows.map((r) => r.width)));
    const head = ctx.repoOf()?.head(), sel = ctx.selected;
    const toggle = (oid: string) => sel.set(sel() === oid ? null : oid);
    return h("ol", { class: "m-scm-log", "aria-label": ctx.L.history ?? t`History` }, ...entries.map((e, i) => h("li", { class: "m-scm-log-item" },
      h("div", { class: cx("m-scm-log-row", () => sel() === e.oid && "m-selected"), role: "button", tabIndex: 0, "aria-expanded": () => String(sel() === e.oid),
        onClick: () => toggle(e.oid), onKeyDown: (ev: KeyboardEvent) => { if (isActivateKey(ev)) { ev.preventDefault(); toggle(e.oid); } } },
        graphCell(rows[i]!, width, e.oid === head),
        h("span", { class: "m-scm-subject" }, ...e.refs.map((r) => h("span", { class: cx("m-scm-ref", r.startsWith("tag:") && "m-scm-tag", r.startsWith("HEAD") && "m-scm-headref") }, r.replace(/^HEAD -> /, "").replace(/^tag: /, ""))), e.commit.message.split("\n")[0]),
        h("span", { class: "m-scm-who" }, e.commit.author.name),
        h("time", { class: "m-scm-when", dateTime: new Date(e.commit.author.timestamp * 1000).toISOString() }, ago(e.commit.author.timestamp))),
      () => (sel() === e.oid ? commitFiles(ctx, e) : null))),
      entries.length >= ctx.limit() ? h("li", { class: "m-scm-more-row" }, Button({ variant: "ghost", size: "sm", onClick: () => ctx.limit.set(ctx.limit() + (ctx.props.historyLimit ?? 200)), children: t`Load more` })) : null);
  };
}
