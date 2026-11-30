// SourceControl › Branches (local, remote, tags, remotes) and Stashes (loaded when their tab opens).
import { h } from "../../../dom/h.ts";
import { t } from "../../../core/i18n.ts";
import { cx } from "../../../ui/util.ts";
import { Button } from "../../actions/button/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Menu } from "../../actions/menu/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { Empty } from "../../feedback/empty/index.ts";
import { plus } from "../../../icons/glyphs/plus.ts";
import { minus } from "../../../icons/glyphs/minus.ts";
import { more } from "../../../icons/glyphs/more.ts";
import type { Ctx } from "./shared.ts";

const dialogs = () => import("./dialogs.ts");

/** The Branches tab: branches with ahead / behind and actions, tags, remotes. */
export function branchesView(ctx: Ctx): unknown {
  const run = ctx.run;
  return () => h("div", { class: "m-scm-branches" },
    h("header", { class: "m-scm-group-head" }, h("span", null, t`Branches`), h("span", { class: "m-scm-spacer" }), Button({ size: "sm", variant: "ghost", icon: plus, onClick: () => dialogs().then((d) => d.newBranchDialog(ctx)), children: t`New` })),
    h("ul", { class: "m-scm-files" }, ...ctx.branchList().map((b) => h("li", { class: cx("m-scm-branch-row", b.current && "m-current") },
      h("span", { class: "m-scm-name" }, b.name),
      b.upstream ? h("span", { class: "m-scm-dir" }, `${b.upstream}${b.ahead || b.behind ? ` ↑${b.ahead ?? 0} ↓${b.behind ?? 0}` : ""}`) : null,
      h("span", { class: "m-scm-actions m-scm-actions-on" },
        b.current ? Badge({ label: t`current`, size: "xs", tone: "success" } as never) : Button({ size: "sm", variant: "ghost", onClick: () => run(t`Switching`, (r) => r.checkout(b.name), { filesChanged: true }), children: t`Switch` }),
        b.current ? null : Menu({ icon: more, label: t`Branch actions`, variant: "ghost", size: "sm", items: () => [
          { label: t`Merge into current`, onSelect: () => run(t`Merging`, (r) => r.merge(b.remote ? `refs/remotes/${b.name}` : b.name), { filesChanged: true }).then((o) => ctx.outcome(o, t`Merge`)) },
          { label: t`Rebase current onto it`, onSelect: () => run(t`Rebasing`, (r) => r.rebase(b.remote ? `refs/remotes/${b.name}` : b.name), { filesChanged: true }).then((o) => ctx.outcome(o, t`Rebase`)) },
          ...(b.remote ? [] : [{ label: t`Delete`, danger: true, onSelect: async () => { if (await ctx.confirm({ title: t`Delete ${b.name}?`, ok: t`Delete`, danger: true })) await run(t`Deleting`, (r) => r.deleteBranch(b.name, { force: true })); } }]),
        ] } as never))))),
    ctx.tags().length ? h("header", { class: "m-scm-group-head" }, h("span", null, t`Tags`), Badge({ count: ctx.tags().length, size: "xs" } as never)) : null,
    ctx.tags().length ? h("ul", { class: "m-scm-files" }, ...ctx.tags().map((g) => h("li", { class: "m-scm-branch-row" }, h("span", { class: "m-scm-name" }, g.name), g.message ? h("span", { class: "m-scm-dir" }, g.message) : null,
      h("span", { class: "m-scm-actions" }, IconButton({ icon: minus, label: t`Delete tag`, size: "xs", onClick: () => run(t`Deleting`, (r) => r.deleteTag(g.name)) } as never))))) : null,
    h("header", { class: "m-scm-group-head" }, h("span", null, t`Remotes`), h("span", { class: "m-scm-spacer" }), Button({ size: "sm", variant: "ghost", icon: plus, onClick: () => dialogs().then((d) => d.addRemoteDialog(ctx)), children: t`Add` })),
    ctx.remotes().length ? h("ul", { class: "m-scm-files" }, ...ctx.remotes().map((rm) => h("li", { class: "m-scm-branch-row" }, h("span", { class: "m-scm-name" }, rm.name), h("span", { class: "m-scm-dir" }, rm.url),
      h("span", { class: "m-scm-actions" }, IconButton({ icon: minus, label: t`Remove remote`, size: "xs", onClick: async () => { if (await ctx.confirm({ title: t`Remove ${rm.name}?`, ok: t`Remove`, danger: true })) await run(t`Removing`, (r) => r.removeRemote(rm.name)); } } as never)))))
      : h("p", { class: "m-scm-muted m-scm-pad" }, t`No remote yet: add one or create a GitHub repository to push.`));
}

/** The Stashes tab: apply, pop, drop. */
export function stashView(ctx: Ctx): unknown {
  const run = ctx.run;
  return () => ctx.stashes().length ? h("ul", { class: "m-scm-files" }, ...ctx.stashes().map((s) => h("li", { class: "m-scm-branch-row" },
    h("span", { class: "m-scm-name" }, s.message), h("span", { class: "m-scm-dir" }, `stash@{${s.index}}`),
    h("span", { class: "m-scm-actions m-scm-actions-on" },
      Button({ size: "sm", variant: "ghost", onClick: () => run(t`Applying stash`, (r) => r.stashApply(s.index), { filesChanged: true }).then((o) => ctx.outcome(o, t`Apply`)), children: t`Apply` }),
      Button({ size: "sm", variant: "ghost", onClick: () => run(t`Applying stash`, (r) => r.stashPop(s.index), { filesChanged: true }).then((o) => ctx.outcome(o, t`Pop`)), children: t`Pop` }),
      IconButton({ icon: minus, label: t`Drop`, size: "xs", onClick: async () => { if (await ctx.confirm({ title: t`Drop this stash?`, message: s.message, ok: t`Drop`, danger: true })) await run(t`Dropping`, (r) => r.stashDrop(s.index)); } } as never)))))
    : Empty({ title: t`No stashes`, size: "sm", children: t`"Stash changes" in the menu puts your work aside.` } as never);
}
