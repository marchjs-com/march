// SourceControl › dialogs (loaded on first use): author, sign-in, clone, remote, GitHub repository, pull request, branch,
// tag, blame and a diff of a commit's file. Every dialog is Dialog's own layout: the fields (each a Field with its label)
// in the body, Cancel / the action in the footer slot; the footer's submit button belongs to the body's form (`form`
// attribute), so Enter submits too.
import { h } from "../../../dom/h.ts";
import { t } from "../../../core/i18n.ts";
import { signal } from "../../../core/reactive.ts";
import { uid } from "../../../ui/util.ts";
import type { Repo } from "../../../git/repo.ts";
import type { SavedToken } from "../../../git/github.ts";
import { Button } from "../../actions/button/index.ts";
import { TextInput } from "../../forms/text-input/index.ts";
import { PasswordInput } from "../../forms/password-input/index.ts";
import { Textarea } from "../../forms/textarea/index.ts";
import { Checkbox } from "../../forms/checkbox/index.ts";
import { Field } from "../../../forms/field.ts";
import { openDialog, confirm as confirmDialog } from "../../overlays/dialog/index.ts";
import { externalLink } from "../../../icons/glyphs/externalLink.ts";
import type { Ctx } from "./shared.ts";

type Text = ReturnType<typeof signal<string>>;
const field = (label: string, value: Text, o: Record<string, unknown> = {}) =>
  h(Field, { label, children: TextInput({ value, ...o } as never) } as never);
function ask(o: { title: string; size?: "sm" | "md"; body: unknown[]; ok: string; valid?: () => boolean; extra?: (close: (v: boolean) => void) => unknown }): Promise<boolean> {
  const id = uid("m-scm-form");
  return openDialog<boolean>((close) => h("form", { id, class: "m-scm-form", onSubmit: (e: Event) => { e.preventDefault(); if (o.valid?.() ?? true) close(true); } }, ...o.body), {
    title: o.title, size: o.size ?? "sm", dismissValue: false,
    footer: (close) => [o.extra?.(close) ?? null, Button({ variant: "ghost", onClick: () => close(false), children: t`Cancel` }), Button({ variant: "primary", type: "submit", form: id, children: o.ok } as never)],
  });
}

export const confirm = (o: { title: string; message?: string; ok: string; danger?: boolean }): Promise<boolean> => confirmDialog(o as never);

export async function askAuthor(r: Repo): Promise<boolean> {
  const name = signal(""), email = signal("");
  const ok = await ask({ title: t`Who is committing?`, ok: t`Save`, valid: () => !!name().trim(), body: [
    h("p", { class: "m-scm-muted" }, t`Commits carry an author. It is saved in this repository's settings.`),
    field(t`Name`, name, { required: true, autocomplete: "name", "data-autofocus": "" }), field(t`E-mail`, email, { type: "email", required: true, autocomplete: "email" })] });
  if (!ok || !name().trim()) return false;
  await r.setConfig("user.name", name().trim()); await r.setConfig("user.email", email().trim());
  return true;
}

/** Asks the user for a token (they paste it; it never comes back into view) or runs the device flow. */
export async function signIn(ctx: Ctx, host: string): Promise<SavedToken | undefined> {
  const token = signal(""), user = signal("");
  const gh = host === "github.com", clientId = ctx.props.githubClientId;
  const device = signal<{ code: string; uri: string } | null>(null);
  const abort = new AbortController();
  const ok = await ask({ title: t`Sign in to ${host}`, ok: t`Sign in`, valid: () => !!token().trim(), body: [
    h("p", { class: "m-scm-muted" }, gh ? t`Paste a personal access token with the "repo" scope. It is kept encrypted in your vault and sent only to ${host}.` : t`${host} asks for a sign-in. Use a token or an app password.`),
    gh ? h("p", { class: "m-scm-muted" }, h("a", { href: "https://github.com/settings/tokens/new?scopes=repo&description=MarchIDE", target: "_blank", rel: "noopener noreferrer" }, t`Create a token on GitHub`, " ", h("span", { "aria-hidden": "true" }, "↗"))) : null,
    gh ? null : field(t`User name`, user, { autocomplete: "username" }),
    h(Field, { label: t`Token`, children: PasswordInput({ value: token, autocomplete: "off", required: true, "data-autofocus": "" } as never) } as never),
    gh && clientId ? h("div", { class: "m-scm-device" }, () => device()
      ? h("p", null, t`Enter this code at`, " ", h("a", { href: device()!.uri, target: "_blank", rel: "noopener noreferrer" }, device()!.uri), " ", h("strong", { class: "m-scm-code-big" }, device()!.code))
      : Button({ variant: "secondary", icon: externalLink, onClick: async (e: Event) => {
        const form = (e.currentTarget as HTMLElement).closest("form");
        try {
          const { githubDeviceFlow } = await import("../../../git/github.ts");
          const f = await githubDeviceFlow({ clientId, corsProxy: ctx.props.corsProxy, signal: abort.signal });
          device.set({ code: f.userCode, uri: f.verificationUri });
          token.set(await f.poll());
          form?.requestSubmit?.();   // the token arrived: as if the user pressed Sign in
        } catch (err) { if (!abort.signal.aborted) ctx.notify(String((err as Error).message), "danger"); }
      }, children: t`Sign in with GitHub instead` })) : null] });
  abort.abort();
  if (!ok || !token().trim()) return undefined;
  return { token: token().trim(), ...(user().trim() ? { username: user().trim() } : {}) };
}

export async function cloneDialog(ctx: Ctx): Promise<void> {
  const url = signal(""), branch = signal(""), shallow = signal(false);
  const ok = await ask({ title: t`Clone a repository`, ok: t`Clone`, valid: () => !!url().trim(), body: [
    field(t`Repository URL`, url, { type: "url", placeholder: "https://github.com/owner/repo.git", required: true, "data-autofocus": "" }),
    field(t`Branch (optional)`, branch, { placeholder: t`default branch` }),
    Checkbox({ value: shallow, label: t`Only the latest commit (faster for big repositories)` } as never)] });
  if (!ok || !ctx.props.onClone) return;
  // credentials typed into the URL ("https://user:token@host/…") are kept like a sign-in (vault), never in .git/config
  let target = url().trim();
  const cred = /^(https?:\/\/)([^@/]*)@/.exec(target);
  if (cred) {
    target = cred[1] + target.slice(cred[0].length);
    const c = cred[2]!, i = c.indexOf(":"), dec = (x: string) => { try { return decodeURIComponent(x); } catch { return x; } };
    const s = i < 0 ? { token: dec(c) } : { username: dec(c.slice(0, i)), token: dec(c.slice(i + 1)) };
    if (s.token) await ctx.keepToken(new URL(target).host, s);
  }
  ctx.busy.set(t`Cloning`);
  try { await ctx.props.onClone(target, { ...ctx.remoteOpts(), ...(branch().trim() ? { branch: branch().trim() } : {}), ...(shallow() ? { depth: 1 } : {}) }); ctx.props.onFilesChanged?.(); ctx.notify(t`Cloned`, "success"); }
  catch (e) { ctx.notify(String((e as Error).message), "danger"); }
  finally { ctx.busy.set(null); ctx.progress.set(null); }
}

export async function addRemoteDialog(ctx: Ctx): Promise<void> {
  const name = signal(ctx.remotes().length ? "upstream" : "origin"), url = signal("");
  let github = false;
  const ok = await ask({ title: t`Add a remote`, ok: t`Add remote`, valid: () => !!url().trim() && !!name().trim(), body: [
    field(t`Name`, name, { required: true }), field(t`URL`, url, { type: "url", placeholder: "https://github.com/owner/repo.git", required: true, "data-autofocus": "" })],
    extra: (close) => Button({ variant: "secondary", onClick: () => { github = true; close(false); }, children: t`Create on GitHub…` }) });
  if (github) { await createGithubDialog(ctx); return; }
  if (ok) await ctx.run(t`Adding remote`, (r) => r.addRemote(name().trim(), url().trim()));
}

async function githubToken(ctx: Ctx): Promise<string | undefined> {
  let tk = (await ctx.tokenFor("github.com"))?.token;
  if (!tk) { const s = await signIn(ctx, "github.com"); if (s) { tk = s.token; await ctx.keepToken("github.com", s); } }
  return tk;
}

export async function createGithubDialog(ctx: Ctx): Promise<void> {
  const r = ctx.repoOf(); if (!r) return;
  const name = signal(r.dir.split("/").filter(Boolean).pop() ?? "my-project"), desc = signal(""), priv = signal(true);
  const ok = await ask({ title: t`Create a GitHub repository`, ok: t`Create and push`, valid: () => !!name().trim(), body: [
    field(t`Repository name`, name, { required: true, pattern: "[A-Za-z0-9_.\\-]+", "data-autofocus": "" }), field(t`Description`, desc),
    Checkbox({ value: priv, label: t`Private` } as never),
    h("p", { class: "m-scm-muted" }, t`The repository is created under your GitHub account, added as "origin" and this branch is pushed.`)] });
  if (!ok) return;
  const token = await githubToken(ctx); if (!token) return;
  const made = await ctx.run(t`Creating repository`, async (rr) => {
    const { createGithubRepo } = await import("../../../git/github.ts");
    const repo = await createGithubRepo({ token, name: name().trim(), description: desc(), private: priv() });
    if ((await rr.remotes()).some((x) => x.name === "origin")) await rr.setRemoteUrl("origin", repo.cloneUrl); else await rr.addRemote("origin", repo.cloneUrl);
    return repo;
  });
  if (made) { ctx.notify(t`Created ${made.fullName}`, "success"); await ctx.doPush(); }
}

export async function pullRequestDialog(ctx: Ctx): Promise<void> {
  const r = ctx.repoOf(); if (!r) return;
  const { parseGithubUrl } = await import("../../../git/github.ts");
  const origin = (await r.remotes()).find((x) => parseGithubUrl(x.url));
  if (!origin) { ctx.notify(t`This repository has no GitHub remote`, "warn"); return; }
  const gh = parseGithubUrl(origin.url)!, head = ctx.current()?.name ?? "";
  const log1 = await r.log({ limit: 1 }).catch(() => []);
  const title = signal(log1[0]?.commit.message.split("\n")[0] ?? head), body = signal(""), base = signal("main"), draft = signal(false);
  const ok = await ask({ title: t`Open a pull request`, size: "md", ok: t`Open pull request`, valid: () => !!title().trim(), body: [
    h("p", { class: "m-scm-muted" }, `${gh.owner}/${gh.repo}: `, h("strong", null, head), " → ", h("strong", null, () => base())),
    field(t`Into branch`, base, { required: true }), field(t`Title`, title, { required: true, "data-autofocus": "" }),
    h(Field, { label: t`Description`, children: Textarea({ value: body, rows: 5 } as never) } as never),
    Checkbox({ value: draft, label: t`Draft` } as never)] });
  if (!ok) return;
  const b = ctx.current();
  if (!b?.upstream || b.ahead) await ctx.doPush();
  const token = await githubToken(ctx); if (!token) return;
  const pr = await ctx.run(t`Opening pull request`, async () => { const { createPullRequest } = await import("../../../git/github.ts"); return createPullRequest({ token, ...gh, title: title(), body: body(), head, base: base(), draft: draft() }); });
  if (pr) ctx.notify(h("span", null, t`Pull request #${pr.number} opened. `, h("a", { href: pr.htmlUrl, target: "_blank", rel: "noopener noreferrer" }, t`View on GitHub`)), "success", { timeout: 10000 });
}

export async function newBranchDialog(ctx: Ctx, start?: string): Promise<void> {
  const name = signal("");
  const ok = await ask({ title: t`New branch`, ok: t`Create and switch`, valid: () => !!name().trim(), body: [
    field(t`Branch name`, name, { required: true, "data-autofocus": "", placeholder: "feature/my-change" }),
    start ? h("p", { class: "m-scm-muted" }, t`Starts at ${start.slice(0, 7)}`) : null] });
  if (ok) await ctx.run(t`Creating branch`, (r) => r.createBranch(name().trim().replace(/\s+/g, "-"), { checkout: true, ...(start ? { start } : {}) }), { filesChanged: true });
}

export async function tagDialog(ctx: Ctx, at = "HEAD"): Promise<void> {
  const name = signal(""), msg = signal("");
  const ok = await ask({ title: t`New tag`, ok: t`Create tag`, valid: () => !!name().trim(), body: [
    field(t`Tag`, name, { required: true, "data-autofocus": "", placeholder: "v1.0.0" }), field(t`Message (makes an annotated tag)`, msg)] });
  if (ok) await ctx.run(t`Tagging`, (r) => r.createTag(name().trim(), { ref: at, ...(msg().trim() ? { message: msg().trim() } : {}) }));
}

/** Who last changed each line of a file (at HEAD); a commit label jumps to it in the history. */
export async function blameDialog(ctx: Ctx, path: string): Promise<void> {
  const lines = await ctx.run(t`Reading history`, (r) => r.blame(path));
  if (!lines) return;
  const { BlameView } = await import("./diff-view.ts");
  void openDialog((close) => BlameView({ lines, onCommit: (oid) => { close(); ctx.tab.set("history"); ctx.selected.set(oid); } }), { title: t`Blame · ${path}`, size: "lg" });
}

/** A file's diff between two texts in a dialog (when the host shows no diffs of its own). */
export async function diffDialog(title: string, a: Uint8Array | undefined, b: Uint8Array | undefined): Promise<void> {
  const { DiffHunks } = await import("./diff-view.ts");
  const { text, isBinary } = await import("../../../git/bytes.ts");
  void openDialog(() => DiffHunks({ oldText: a ? text(a) : "", newText: b ? text(b) : "", binary: !!((a && isBinary(a)) || (b && isBinary(b))) }), { title, size: "lg" });
}
