// SourceControl › the header's menus (loaded right after the first paint): the branch picker and "More".
import { t } from "../../../core/i18n.ts";
import { Menu, type MenuItem } from "../../actions/menu/index.ts";
import { gitBranch } from "../../../icons/glyphs/gitBranch.ts";
import { plus } from "../../../icons/glyphs/plus.ts";
import { check } from "../../../icons/glyphs/check.ts";
import type { Ctx } from "./shared.ts";

export { Menu };
const dialogs = () => import("./dialogs.ts");

/** Switch to a branch (a remote one becomes a tracking branch) or make a new one. */
export function branchItems(ctx: Ctx): MenuItem[] {
  const all = ctx.branchList(), local = all.filter((b) => !b.remote), remote = all.filter((b) => b.remote && !local.some((l) => b.name.endsWith("/" + l.name)));
  const go = (name: string) => ctx.run(t`Switching`, (r) => r.checkout(name), { filesChanged: true });
  return [
    { label: t`New branch…`, icon: plus, onSelect: () => dialogs().then((d) => d.newBranchDialog(ctx)) },
    ...local.map((b) => ({ label: b.name, icon: b.current ? check : gitBranch, disabled: b.current, onSelect: () => go(b.name) })),
    ...remote.map((b) => ({ label: b.name, icon: gitBranch, onSelect: () => go(b.name) })),
  ] as MenuItem[];
}

/** Fetch, pull, push, stash, tag, remotes and GitHub. */
export function moreItems(ctx: Ctx): MenuItem[] {
  return [
    { label: t`Fetch`, onSelect: () => ctx.doFetch() },
    { label: t`Pull`, onSelect: () => ctx.doPull() },
    { label: t`Pull (rebase)`, onSelect: () => ctx.doPull(true) },
    { label: t`Push`, onSelect: () => ctx.doPush() },
    { label: t`Force push…`, onSelect: () => ctx.doPush(true) },
    { label: t`Stash changes`, onSelect: () => ctx.run(t`Stashing`, (r) => r.stash({ includeUntracked: true }), { filesChanged: true }) },
    { label: t`New tag…`, onSelect: () => dialogs().then((d) => d.tagDialog(ctx)) },
    { label: t`Add remote…`, onSelect: () => dialogs().then((d) => d.addRemoteDialog(ctx)) },
    { label: t`Create GitHub repository…`, onSelect: () => dialogs().then((d) => d.createGithubDialog(ctx)) },
    { label: t`Open pull request…`, onSelect: () => dialogs().then((d) => d.pullRequestDialog(ctx)) },
    ...(ctx.props.onClone ? [{ label: t`Clone…`, onSelect: () => dialogs().then((d) => d.cloneDialog(ctx)) }] : []),
  ] as MenuItem[];
}
