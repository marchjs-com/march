// SourceControl (march/components/composite/source-control): the whole git workflow in one panel, on march/git.
//  - Header: branch picker (switch, create, check out a remote branch), sync (↓ behind ↑ ahead: pull then push; menu:
//    fetch, pull, pull with rebase, push, force push), refresh, and "More" (clone, remotes, stash, tag, GitHub).
//  - A banner while a merge / rebase / cherry-pick waits on conflicts: Continue / Abort.
//  - Commit box: message (Ctrl+Enter commits), Commit / Commit & push / Amend.
//  - Changes: conflicts, staged and unstaged files; click a file for its diff with Stage / Unstage / Discard per hunk;
//    a conflicted file opens the resolver (keep current / take incoming / both per conflict).
//  - History: the commit graph with branches and tags; a commit shows its files (diff on click); checkout, branch
//    here, cherry-pick, reset, tag.
//  - Branches (local, remote, tags) and Stashes (apply, pop, drop).
//  - GitHub: sign in (a token the user pastes, or the device flow), create a repository and push, open a pull request.
//    Tokens go to the vault the host gives (march/vault); this component never shows them back.
// Every text is replaceable (`labels`), every section can be hidden (`views`), motion can be turned off (`motion`).
//
//   <SourceControl repo={repo} vault={vault} corsProxy={GITHUB_PROXY} onOpenFile={(p) => open(p)} />
import "./source-control.css";
import { h } from "../../../dom/h.ts";
import { t } from "../../../core/i18n.ts";
import { signal, effect, computed, untrack, onCleanup, getOwner, runWithOwner, type Accessor } from "../../../core/reactive.ts";
import { cx, type ClassProp } from "../../../ui/util.ts";
import { For } from "../../../dom/for.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { isActivateKey } from "../../../ui/behave.ts";
import type { Repo, FileChange, LogEntry, BranchInfo, StashEntry, MergeOutcome } from "../../../git/repo.ts";
import { GitError } from "../../../git/objects.ts";
import { text as bytesText, utf8, isBinary } from "../../../git/bytes.ts";
import type { RemoteOptions, Credentials, Progress } from "../../../git/remote.ts";
import type { TokenStore, SavedToken } from "../../../git/github.ts";
import { Button } from "../../actions/button/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Menu, type MenuItem } from "../../actions/menu/index.ts";
import { Textarea } from "../../forms/textarea/index.ts";
import { TextInput } from "../../forms/text-input/index.ts";
import { PasswordInput } from "../../forms/password-input/index.ts";
import { Checkbox } from "../../forms/checkbox/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { Empty } from "../../feedback/empty/index.ts";
import { Spinner } from "../../feedback/spinner/index.ts";
import { Tabs } from "../../navigation/tabs/index.ts";
import { openDialog, confirm } from "../../overlays/dialog/index.ts";
import { toast } from "../../overlays/toast/index.ts";
import { DiffHunks, ConflictView, BlameView } from "./diff-view.ts";
import { layoutGraph, graphCell, type GraphRow } from "./graph.ts";
import { gitBranch } from "../../../icons/glyphs/gitBranch.ts";
import { refresh as refreshIcon } from "../../../icons/glyphs/refresh.ts";
import { plus } from "../../../icons/glyphs/plus.ts";
import { minus } from "../../../icons/glyphs/minus.ts";
import { undo } from "../../../icons/glyphs/undo.ts";
import { check } from "../../../icons/glyphs/check.ts";
import { more } from "../../../icons/glyphs/more.ts";
import { externalLink } from "../../../icons/glyphs/externalLink.ts";
import { history as historyIcon } from "../../../icons/glyphs/history.ts";
import { arrowDown } from "../../../icons/glyphs/arrowDown.ts";
import { arrowUp } from "../../../icons/glyphs/arrowUp.ts";
import { alertTriangle } from "../../../icons/glyphs/alertTriangle.ts";
import { fileText } from "../../../icons/glyphs/fileText.ts";

export type SourceControlView = "changes" | "history" | "branches" | "stashes";
export interface SourceControlLabels {
  changes?: string; history?: string; branches?: string; stashes?: string;
  message?: string; commit?: string; commitPush?: string; amend?: string;
  staged?: string; unstaged?: string; conflicts?: string; noChanges?: string; noRepo?: string;
  init?: string; clone?: string; sync?: string; fetch?: string; pull?: string; push?: string;
}
export interface SourceControlProps {
  /** The repository (march/git `openRepo` / `initRepo` / `clone`). Without one the panel offers "Initialize" and "Clone" (needs `onInit` / `onClone`). @tr Depo (march/git `openRepo` / `initRepo` / `clone`). Yoksa panel "Başlat" ve "Klonla" sunar (`onInit` / `onClone` gerekir). */
  repo?: Accessor<Repo | null | undefined> | Repo | null | undefined;
  /** Makes a new repository here (the host calls initRepo on its file system). @tr Burada yeni bir depo oluşturur (barındıran kendi dosya sisteminde initRepo çağırır). */
  onInit?: (() => Promise<unknown> | unknown) | undefined;
  /** Clones a URL here (the host calls march/git `clone` with the options it gets). @tr Bir adresi buraya klonlar (barındıran aldığı seçeneklerle march/git `clone` çağırır). */
  onClone?: ((url: string, o: RemoteOptions & { branch?: string | undefined; depth?: number | undefined }) => Promise<unknown>) | undefined;
  /** Where tokens are kept (march/vault, unlocked by the host). Without it the user is asked on every sign-in. @tr Belirteçlerin tutulduğu yer (march/vault, barındıranca açılmış). Yoksa her girişte kullanıcıya sorulur. */
  vault?: TokenStore | undefined;
  /** CORS proxy for github.com's git endpoints in a page (march/git `GITHUB_PROXY`). @tr Sayfada github.com'un git uçları için CORS vekili (march/git `GITHUB_PROXY`). */
  corsProxy?: string | undefined;
  /** An OAuth app's client id for "Sign in with GitHub" (device flow); without it the user pastes a token. @tr "GitHub ile giriş" (cihaz akışı) için bir OAuth uygulamasının istemci kimliği; yoksa kullanıcı bir belirteç yapıştırır. */
  githubClientId?: string | undefined;
  /** Author of new commits (else the repository's user.name / user.email; asked once when missing). @tr Yeni commit'lerin yazarı (yoksa deponun user.name / user.email değeri; eksikse bir kez sorulur). */
  author?: { name: string; email: string } | undefined;
  /** Opens a file in the editor (a row's "Open file"). @tr Bir dosyayı düzenleyicide açar (satırın "Dosyayı aç" eylemi). */
  onOpenFile?: ((path: string) => void) | undefined;
  /** Shows a diff in the host's editor (else it opens inline in the list). @tr Farkı barındıranın düzenleyicisinde gösterir (yoksa listede satır içinde açılır). */
  onOpenDiff?: ((o: { title: string; path: string; left: string; right: string }) => void) | undefined;
  /** After a checkout, pull, merge or stash changed files (the host re-reads its tree / open editors). @tr Bir checkout, pull, merge ya da stash dosyaları değiştirdikten sonra (barındıran ağacını / açık düzenleyicileri yeniden okur). */
  onFilesChanged?: (() => void) | undefined;
  /** The sections shown, in order (default all four). @tr Gösterilen bölümler, sırayla (varsayılan dördü de). */
  views?: readonly SourceControlView[] | undefined;
  /** The section shown first. @tr İlk gösterilen bölüm. */
  view?: SourceControlView | undefined;
  /** Rows enter and diffs open with motion (default true; reduced motion is always honoured). @tr Satırlar ve farklar hareketle açılır (varsayılan true; azaltılmış hareket her zaman dikkate alınır). */
  motion?: boolean | undefined;
  /** How many commits the history loads at first (default 200; "Load more" adds as many). @tr Geçmişin ilk yüklediği commit sayısı (varsayılan 200; "Daha fazla" bir o kadar ekler). */
  historyLimit?: number | undefined;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: SourceControlLabels | undefined;
  /** Height of the panel (CSS length; default fills its parent). @tr Panelin yüksekliği (CSS uzunluğu; varsayılan ebeveynini doldurur). */
  height?: string | undefined;
  /** Extra classes on the root (`m-scm`). @tr Köke (`m-scm`) eklenen ek sınıflar. */
  class?: ClassProp;
}

const STATUS_LETTER: Record<string, string> = { added: "A", modified: "M", deleted: "D", untracked: "U", conflicted: "!", renamed: "R" };
const split = (p: string) => { const i = p.lastIndexOf("/"); return { name: p.slice(i + 1), dir: i < 0 ? "" : p.slice(0, i) }; };
const ago = (ts: number) => {
  const s = Math.max(0, Date.now() / 1000 - ts);
  if (s < 60) return t`just now`;
  if (s < 3600) return t`${Math.floor(s / 60)} min ago`;
  if (s < 86400) return t`${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 30) return t`${Math.floor(s / 86400)} d ago`;
  return new Date(ts * 1000).toLocaleDateString();
};

/** The git panel of an IDE: changes, commit, history graph, branches, stashes, sync and GitHub. */
export function SourceControl(props: SourceControlProps = {}): Element {
  const L = props.labels ?? {};
  const repoOf = (): Repo | null => { const r = props.repo; return (typeof r === "function" ? (r as Accessor<Repo | null | undefined>)() : r) ?? null; };
  const busy = signal<string | null>(null);
  const progress = signal<Progress | null>(null);
  const tab = signal<SourceControlView>(props.view ?? props.views?.[0] ?? "changes");
  const message = signal("");
  const amend = signal(false);
  const open = signal<string | null>(null);          // the file whose diff is open ("s:path" staged, "u:path" unstaged)
  const animate = () => !still(props.motion);
  const enter = (el: Element) => { if (animate()) play(el, [{ opacity: 0, transform: "translateY(4px)" }, { opacity: 1, transform: "none" }], { duration: 180, easing: "out" }); return el; };

  // ---------- running operations ----------
  const auth = (): RemoteOptions["auth"] => async (url: string, attempt: number): Promise<Credentials | undefined> => {
    const { vaultAuth } = await import("../../../git/github.ts");
    if (props.vault) return vaultAuth(props.vault, signIn)(url, attempt);
    if (!attempt) return undefined;
    const s = await signIn(new URL(url).host);
    return s ? { username: s.username || "x-access-token", password: s.token } : undefined;
  };
  const remoteOpts = (): RemoteOptions => ({ auth: auth(), ...(props.corsProxy ? { corsProxy: props.corsProxy } : {}), onProgress: (p) => progress.set(p) });
  async function run<T>(label: string, fn: (r: Repo) => Promise<T>, o: { filesChanged?: boolean; quiet?: boolean } = {}): Promise<T | undefined> {
    const r = repoOf(); if (!r || busy()) return undefined;
    busy.set(label); progress.set(null);
    try {
      if (!r.author && props.author) r.author = props.author;
      const v = await fn(r);
      if (o.filesChanged) props.onFilesChanged?.();
      return v;
    } catch (e) {
      await explain(e, r);
      return undefined;
    } finally { busy.set(null); progress.set(null); }
  }
  async function explain(e: unknown, r: Repo): Promise<void> {
    const g = e instanceof GitError ? e : null;
    if (g?.code === "invalid" && /author/i.test(g.message)) { if (await askAuthor(r)) toast(t`Author saved: try again`, { kind: "info" }); return; }
    const files = Array.isArray(g?.data) ? (g!.data as string[]) : [];
    toast(g ? g.message + (files.length ? `: ${files.slice(0, 3).join(", ")}${files.length > 3 ? "…" : ""}` : "") : String((e as Error)?.message ?? e), { kind: "danger" });
  }
  const outcome = (o: MergeOutcome | undefined, what: string) => {
    if (!o) return;
    if (o.kind === "conflicts") { toast(t`${what}: ${o.conflicts?.length ?? 0} conflicts to resolve`, { kind: "warn" }); tab.set("changes"); }
    else if (o.kind === "up-to-date") toast(t`Already up to date`, { kind: "info" });
    else toast(t`${what} done`, { kind: "success" });
  };

  // ---------- data that follows the repository ----------
  const changes = computed(() => repoOf()?.changes() ?? []);
  const conflicted = computed(() => changes().filter((c) => c.conflicted));
  const staged = computed(() => changes().filter((c) => c.staged && !c.conflicted));
  const unstaged = computed(() => changes().filter((c) => c.unstaged && !c.conflicted));
  const branchList = signal<BranchInfo[]>([]);
  const stashes = signal<StashEntry[]>([]);
  const tags = signal<{ name: string; oid: string; message?: string | undefined }[]>([]);
  const remotes = signal<{ name: string; url: string }[]>([]);
  const log = signal<LogEntry[]>([]);
  const limit = signal(props.historyLimit ?? 200);
  effect(() => {
    const r = repoOf(); if (!r) return;
    r.version();
    untrack(() => {
      r.branches().then((b) => branchList.set(b)).catch(() => {});
      r.stashList().then((s) => stashes.set(s)).catch(() => {});
      r.tags().then((x) => tags.set(x)).catch(() => {});
      r.remotes().then((x) => remotes.set(x)).catch(() => {});
    });
  });
  effect(() => {
    const r = repoOf(); if (!r) return;
    r.version(); const n = limit();
    if (tab() !== "history") return;
    untrack(() => r.log({ all: true, limit: n }).then((l) => log.set(l)).catch(() => log.set([])));
  });
  const current = computed(() => branchList().find((b) => b.current));
  // refresh on window focus (files changed by another tab or the desktop) and on the file system's watch
  effect(() => {
    const r = repoOf(); if (!r) return;
    const onFocus = () => { if (!busy()) r.refresh().catch(() => {}); };
    globalThis.addEventListener?.("focus", onFocus);
    const stop = r.fs.watch?.(r.dir, () => onFocus());
    onCleanup(() => { globalThis.removeEventListener?.("focus", onFocus); stop?.(); });
  });

  // ---------- actions ----------
  const stage = (paths: string[]) => run(t`Staging`, (r) => r.add(paths));
  const unstage = (paths: string[]) => run(t`Unstaging`, (r) => r.unstage(paths));
  const discard = async (paths: string[]) => {
    const ok = await confirm({ title: t`Discard changes?`, message: paths.length === 1 ? t`${paths[0]} goes back to its last committed state. This cannot be undone.` : t`${paths.length} files go back to their last committed state. This cannot be undone.`, ok: t`Discard`, danger: true } as never);
    if (ok) await run(t`Discarding`, (r) => r.discard(paths), { filesChanged: true });
  };
  const commit = async (then?: "push") => {
    const msg = message().trim();
    if (!msg && !amend()) { toast(t`Write a commit message first`, { kind: "warn" }); return; }
    const r = repoOf(); if (!r) return;
    if (!staged().length && !amend() && unstaged().length) {
      const all = await confirm({ title: t`Nothing is staged`, message: t`Stage all ${unstaged().length} changes and commit them?`, ok: t`Stage all and commit` } as never);
      if (!all) return;
      await stage(unstaged().map((c) => c.path));
    }
    const oid = await run(t`Committing`, async (rr) => {
      const last = amend() && !msg ? (await rr.objects.readCommit((await rr.headOid())!)).message : msg;
      return rr.commit({ message: last, amend: amend() });
    });
    if (!oid) return;
    message.set(""); amend.set(false);
    toast(t`Committed ${oid.slice(0, 7)}`, { kind: "success" });
    if (then === "push") await doPush();
  };
  const doFetch = () => run(t`Fetching`, async (r) => { const { fetchRemote } = await import("../../../git/remote.ts"); for (const rm of await r.remotes()) await fetchRemote(r, { ...remoteOpts(), remote: rm.name, prune: true }); });
  const doPull = (rebase = false) => run(t`Pulling`, async (r) => { const { pull } = await import("../../../git/remote.ts"); return pull(r, { ...remoteOpts(), rebase }); }, { filesChanged: true }).then((o) => outcome(o, t`Pull`));
  const doPush = async (force = false) => {
    const r = repoOf(); if (!r) return;
    if (!(await r.remotes()).length) { await addRemoteDialog(); if (!(await r.remotes()).length) return; }
    if (force && !(await confirm({ title: t`Force push?`, message: t`The remote branch is replaced by yours; commits only the remote has are lost.`, ok: t`Force push`, danger: true } as never))) return;
    const b = current();
    const res = await run(t`Pushing`, async (rr) => { const { push } = await import("../../../git/remote.ts"); return push(rr, { ...remoteOpts(), force, setUpstream: !b?.upstream }); });
    if (res) toast(t`Pushed`, { kind: "success" });
  };
  const sync = async () => { const b = current(); if (b?.upstream && b.behind) await doPull(); await doPush(); };

  /** Who last changed each line of a file (at HEAD); a commit label jumps to it in the history. */
  async function blame(path: string) {
    const r = repoOf(); if (!r) return;
    const lines = await run(t`Reading history`, (rr) => rr.blame(path));
    if (!lines) return;
    void openDialog((close) => BlameView({ lines, onCommit: (oid) => { close(); tab.set("history"); selected.set(oid); } }), { title: t`Blame · ${path}`, size: "lg" });
  }

  // ---------- dialogs ----------
  function field(label: string, value: ReturnType<typeof signal<string>>, o: Record<string, unknown> = {}) {
    return h("label", { class: "m-scm-field" }, h("span", null, label), TextInput({ value, ...o } as never));
  }
  async function askAuthor(r: Repo): Promise<boolean> {
    const name = signal(""), email = signal("");
    const ok = await openDialog<boolean>((close) => h("form", { class: "m-scm-form", onSubmit: (e: Event) => { e.preventDefault(); close(true); } },
      h("p", null, t`Commits carry an author. It is saved in this repository's settings.`),
      field(t`Name`, name, { required: true, autocomplete: "name" }), field(t`E-mail`, email, { type: "email", required: true, autocomplete: "email" }),
      h("div", { class: "m-scm-form-actions" }, Button({ variant: "ghost", onClick: () => close(false), children: t`Cancel` }), Button({ variant: "primary", type: "submit", children: t`Save` }))),
      { title: t`Who is committing?`, size: "sm", dismissValue: false });
    if (!ok || !name().trim()) return false;
    await r.setConfig("user.name", name().trim()); await r.setConfig("user.email", email().trim());
    return true;
  }
  /** Asks the user for a token (they paste it; it never comes back into view) or runs the device flow. */
  async function signIn(host: string): Promise<SavedToken | undefined> {
    const token = signal(""), user = signal("");
    const gh = host === "github.com";
    const device = signal<{ code: string; uri: string } | null>(null);
    const abort = new AbortController();
    const res = await openDialog<SavedToken | undefined>((close) => h("form", { class: "m-scm-form", onSubmit: (e: Event) => { e.preventDefault(); if (token().trim()) close({ token: token().trim(), ...(user().trim() ? { username: user().trim() } : {}) }); } },
      h("p", null, gh ? t`Paste a personal access token with the "repo" scope. It is kept encrypted in your vault and sent only to ${host}.` : t`${host} asks for a sign-in. Use a token or an app password.`),
      gh ? h("p", { class: "m-scm-muted" }, h("a", { href: "https://github.com/settings/tokens/new?scopes=repo&description=MarchIDE", target: "_blank", rel: "noopener noreferrer" }, t`Create a token on GitHub`, " ", h("span", { "aria-hidden": "true" }, "↗"))) : null,
      gh ? null : field(t`User name`, user, { autocomplete: "username" }),
      h("label", { class: "m-scm-field" }, h("span", null, t`Token`), PasswordInput({ value: token, autocomplete: "off", required: true } as never)),
      gh && props.githubClientId ? h("div", { class: "m-scm-device" },
        () => device() ? h("p", null, t`Enter this code at`, " ", h("a", { href: device()!.uri, target: "_blank", rel: "noopener noreferrer" }, device()!.uri), ": ", h("strong", { class: "m-scm-code-big" }, device()!.code))
          : Button({ variant: "secondary", icon: externalLink, onClick: async () => {
            try {
              const { githubDeviceFlow } = await import("../../../git/github.ts");
              const f = await githubDeviceFlow({ clientId: props.githubClientId!, corsProxy: props.corsProxy, signal: abort.signal });
              device.set({ code: f.userCode, uri: f.verificationUri });
              close({ token: await f.poll() });
            } catch (e) { if (!abort.signal.aborted) toast(String((e as Error).message), { kind: "danger" }); }
          }, children: t`Sign in with GitHub instead` })) : null,
      h("div", { class: "m-scm-form-actions" }, Button({ variant: "ghost", onClick: () => close(undefined), children: t`Cancel` }), Button({ variant: "primary", type: "submit", children: t`Sign in` }))),
      { title: t`Sign in to ${host}`, size: "sm", dismissValue: undefined });
    abort.abort();
    return res;
  }
  async function cloneDialog() {
    const url = signal(""), branch = signal(""), shallow = signal(false);
    const ok = await openDialog<boolean>((close) => h("form", { class: "m-scm-form", onSubmit: (e: Event) => { e.preventDefault(); if (url().trim()) close(true); } },
      field(t`Repository URL`, url, { type: "url", placeholder: "https://github.com/owner/repo.git", required: true, autofocus: true }),
      field(t`Branch (optional)`, branch, { placeholder: t`default branch` }),
      Checkbox({ value: shallow, label: t`Only the latest commit (faster for big repositories)` } as never),
      h("div", { class: "m-scm-form-actions" }, Button({ variant: "ghost", onClick: () => close(false), children: t`Cancel` }), Button({ variant: "primary", type: "submit", children: t`Clone` }))),
      { title: t`Clone a repository`, size: "sm", dismissValue: false });
    if (!ok || !props.onClone) return;
    busy.set(t`Cloning`);
    try { await props.onClone(url().trim(), { ...remoteOpts(), ...(branch().trim() ? { branch: branch().trim() } : {}), ...(shallow() ? { depth: 1 } : {}) }); props.onFilesChanged?.(); toast(t`Cloned`, { kind: "success" }); }
    catch (e) { toast(String((e as Error).message), { kind: "danger" }); }
    finally { busy.set(null); progress.set(null); }
  }
  async function addRemoteDialog() {
    const name = signal(remotes().length ? "upstream" : "origin"), url = signal("");
    const ok = await openDialog<boolean>((close) => h("form", { class: "m-scm-form", onSubmit: (e: Event) => { e.preventDefault(); if (url().trim() && name().trim()) close(true); } },
      field(t`Name`, name, { required: true }), field(t`URL`, url, { type: "url", placeholder: "https://github.com/owner/repo.git", required: true, autofocus: true }),
      h("div", { class: "m-scm-form-actions" },
        Button({ variant: "ghost", onClick: () => close(false), children: t`Cancel` }),
        Button({ variant: "secondary", onClick: () => { close(false); void createGithubDialog(); }, children: t`Create on GitHub…` }),
        Button({ variant: "primary", type: "submit", children: t`Add remote` }))),
      { title: t`Add a remote`, size: "sm", dismissValue: false });
    if (ok) await run(t`Adding remote`, (r) => r.addRemote(name().trim(), url().trim()));
  }
  async function githubToken(): Promise<string | undefined> {
    const { readToken, saveToken } = await import("../../../git/github.ts");
    let tk = props.vault ? (await readToken(props.vault, "github.com"))?.token : undefined;
    if (!tk) { const s = await signIn("github.com"); if (s) { tk = s.token; if (props.vault) await saveToken(props.vault, "github.com", s).catch(() => {}); } }
    return tk;
  }
  async function createGithubDialog() {
    const r = repoOf(); if (!r) return;
    const name = signal(r.dir.split("/").filter(Boolean).pop() ?? "my-project"), desc = signal(""), priv = signal(true);
    const ok = await openDialog<boolean>((close) => h("form", { class: "m-scm-form", onSubmit: (e: Event) => { e.preventDefault(); if (name().trim()) close(true); } },
      field(t`Repository name`, name, { required: true, pattern: "[A-Za-z0-9_.-]+", autofocus: true }), field(t`Description`, desc),
      Checkbox({ value: priv, label: t`Private` } as never),
      h("p", { class: "m-scm-muted" }, t`The repository is created under your GitHub account, added as "origin" and this branch is pushed.`),
      h("div", { class: "m-scm-form-actions" }, Button({ variant: "ghost", onClick: () => close(false), children: t`Cancel` }), Button({ variant: "primary", type: "submit", children: t`Create and push` }))),
      { title: t`Create a GitHub repository`, size: "sm", dismissValue: false });
    if (!ok) return;
    const token = await githubToken(); if (!token) return;
    const made = await run(t`Creating repository`, async (rr) => {
      const { createGithubRepo } = await import("../../../git/github.ts");
      const repo = await createGithubRepo({ token, name: name().trim(), description: desc(), private: priv() });
      if ((await rr.remotes()).some((x) => x.name === "origin")) await rr.setRemoteUrl("origin", repo.cloneUrl); else await rr.addRemote("origin", repo.cloneUrl);
      return repo;
    });
    if (made) { toast(t`Created ${made.fullName}`, { kind: "success" }); await doPush(); }
  }
  async function pullRequestDialog() {
    const r = repoOf(); if (!r) return;
    const { parseGithubUrl } = await import("../../../git/github.ts");
    const origin = (await r.remotes()).find((x) => parseGithubUrl(x.url));
    if (!origin) { toast(t`This repository has no GitHub remote`, { kind: "warn" }); return; }
    const gh = parseGithubUrl(origin.url)!, head = current()?.name ?? "";
    const log1 = await r.log({ limit: 1 }).catch(() => []);
    const title = signal(log1[0]?.commit.message.split("\n")[0] ?? head), body = signal(""), base = signal("main"), draft = signal(false);
    const ok = await openDialog<boolean>((close) => h("form", { class: "m-scm-form", onSubmit: (e: Event) => { e.preventDefault(); if (title().trim()) close(true); } },
      h("p", { class: "m-scm-muted" }, `${gh.owner}/${gh.repo}: `, h("strong", null, head), " → ", h("strong", null, () => base())),
      field(t`Into branch`, base, { required: true }), field(t`Title`, title, { required: true, autofocus: true }),
      h("label", { class: "m-scm-field" }, h("span", null, t`Description`), Textarea({ value: body, rows: 5 } as never)),
      Checkbox({ value: draft, label: t`Draft` } as never),
      h("div", { class: "m-scm-form-actions" }, Button({ variant: "ghost", onClick: () => close(false), children: t`Cancel` }), Button({ variant: "primary", type: "submit", children: t`Open pull request` }))),
      { title: t`Open a pull request`, size: "md", dismissValue: false });
    if (!ok) return;
    const b = current();
    if (!b?.upstream || b.ahead) await doPush();
    const token = await githubToken(); if (!token) return;
    const pr = await run(t`Opening pull request`, async () => { const { createPullRequest } = await import("../../../git/github.ts"); return createPullRequest({ token, ...gh, title: title(), body: body(), head, base: base(), draft: draft() }); });
    if (pr) toast(h("span", null, t`Pull request #${pr.number} opened. `, h("a", { href: pr.htmlUrl, target: "_blank", rel: "noopener noreferrer" }, t`View on GitHub`)), { kind: "success", timeout: 10000 } as never);
  }
  async function newBranchDialog(start?: string) {
    const name = signal("");
    const ok = await openDialog<boolean>((close) => h("form", { class: "m-scm-form", onSubmit: (e: Event) => { e.preventDefault(); if (name().trim()) close(true); } },
      field(t`Branch name`, name, { required: true, autofocus: true, placeholder: "feature/my-change" }),
      start ? h("p", { class: "m-scm-muted" }, t`Starts at ${start.slice(0, 7)}`) : null,
      h("div", { class: "m-scm-form-actions" }, Button({ variant: "ghost", onClick: () => close(false), children: t`Cancel` }), Button({ variant: "primary", type: "submit", children: t`Create and switch` }))),
      { title: t`New branch`, size: "sm", dismissValue: false });
    if (ok) await run(t`Creating branch`, (r) => r.createBranch(name().trim().replace(/\s+/g, "-"), { checkout: true, ...(start ? { start } : {}) }), { filesChanged: true });
  }
  async function tagDialog(at = "HEAD") {
    const name = signal(""), msg = signal("");
    const ok = await openDialog<boolean>((close) => h("form", { class: "m-scm-form", onSubmit: (e: Event) => { e.preventDefault(); if (name().trim()) close(true); } },
      field(t`Tag`, name, { required: true, autofocus: true, placeholder: "v1.0.0" }), field(t`Message (makes an annotated tag)`, msg),
      h("div", { class: "m-scm-form-actions" }, Button({ variant: "ghost", onClick: () => close(false), children: t`Cancel` }), Button({ variant: "primary", type: "submit", children: t`Create tag` }))),
      { title: t`New tag`, size: "sm", dismissValue: false });
    if (ok) await run(t`Tagging`, (r) => r.createTag(name().trim(), { ref: at, ...(msg().trim() ? { message: msg().trim() } : {}) }));
  }

  // ---------- header ----------
  const branchItems = (): MenuItem[] => {
    const local = branchList().filter((b) => !b.remote), remote = branchList().filter((b) => b.remote && !local.some((l) => b.name.endsWith("/" + l.name)));
    return [
      { label: t`New branch…`, icon: plus, onSelect: () => newBranchDialog() },
      ...local.map((b) => ({ label: b.name, icon: b.current ? check : gitBranch, disabled: b.current, onSelect: () => run(t`Switching`, (r) => r.checkout(b.name), { filesChanged: true }) })),
      ...remote.map((b) => ({ label: b.name, icon: gitBranch, onSelect: () => run(t`Switching`, (r) => r.checkout(b.name), { filesChanged: true }) })),
    ] as MenuItem[];
  };
  const moreItems = (): MenuItem[] => [
    { label: t`Fetch`, onSelect: () => doFetch() },
    { label: t`Pull`, onSelect: () => doPull() },
    { label: t`Pull (rebase)`, onSelect: () => doPull(true) },
    { label: t`Push`, onSelect: () => doPush() },
    { label: t`Force push…`, onSelect: () => doPush(true) },
    { label: t`Stash changes`, onSelect: () => run(t`Stashing`, (r) => r.stash({ includeUntracked: true }), { filesChanged: true }) },
    { label: t`New tag…`, onSelect: () => tagDialog() },
    { label: t`Add remote…`, onSelect: () => addRemoteDialog() },
    { label: t`Create GitHub repository…`, onSelect: () => createGithubDialog() },
    { label: t`Open pull request…`, onSelect: () => pullRequestDialog() },
    ...(props.onClone ? [{ label: t`Clone…`, onSelect: () => cloneDialog() }] : []),
  ] as MenuItem[];
  const header = () => h("header", { class: "m-scm-head" },
    Menu({ label: () => repoOf()?.branch() ?? (repoOf()?.head() ? t`detached` : t`no branch`), icon: gitBranch, variant: "ghost", size: "sm", items: branchItems, class: "m-scm-branch" } as never),
    h("span", { class: "m-scm-spacer" }),
    Button({ variant: "ghost", size: "sm", class: "m-scm-sync", disabled: () => !!busy(), onClick: sync, title: L.sync ?? t`Sync: pull, then push`,
      children: [h("span", { class: "m-scm-count" }, IconButton({ icon: arrowDown, label: t`behind`, size: "xs", tabIndex: -1, class: "m-scm-mini" } as never), () => String(current()?.behind ?? 0)),
        h("span", { class: "m-scm-count" }, IconButton({ icon: arrowUp, label: t`ahead`, size: "xs", tabIndex: -1, class: "m-scm-mini" } as never), () => String(current()?.ahead ?? 0))] }),
    IconButton({ icon: refreshIcon, label: t`Refresh`, size: "sm", onClick: () => run(t`Refreshing`, (r) => r.refresh()) }),
    Menu({ icon: more, label: t`More`, variant: "ghost", size: "sm", items: moreItems, class: "m-scm-more" } as never));

  const busyBar = () => busy() ? h("div", { class: "m-scm-busy", role: "status", "aria-live": "polite" }, Spinner({ size: "sm" } as never),
    h("span", null, () => { const p = progress(); return `${busy()}${p?.total ? ` · ${Math.round(((p.loaded ?? 0) / p.total) * 100)}%` : p?.message ? ` · ${p.message}` : "…"}`; })) : null;

  const opBanner = () => {
    const op = repoOf()?.operation(); if (!op) return null;
    const what = op.kind === "merge" ? t`Merging` : op.kind === "rebase" ? t`Rebasing` : t`Cherry-picking`;
    return enter(h("div", { class: "m-scm-op", role: "alert" }, h("span", { class: "m-scm-op-icon" }, IconButton({ icon: alertTriangle, label: what, size: "xs", tabIndex: -1, class: "m-scm-mini" } as never)),
      h("span", null, () => conflicted().length ? t`${what}: ${conflicted().length} conflicts left` : t`${what}: conflicts resolved`),
      h("span", { class: "m-scm-spacer" }),
      Button({ size: "sm", variant: "ghost", onClick: () => run(t`Aborting`, (r) => r.abort(), { filesChanged: true }), children: t`Abort` }),
      Button({ size: "sm", variant: "primary", disabled: () => conflicted().length > 0, onClick: () => run(t`Continuing`, (r) => r.continue(), { filesChanged: true }).then((o) => outcome(o, what)), children: t`Continue` })));
  };

  // ---------- commit box ----------
  const commitBox = () => h("div", { class: "m-scm-commit" },
    // Textarea reads `placeholder` as a string inside its own binding: a getter keeps it live (amend changes it)
    Textarea({ value: message, rows: 2, get placeholder() { return amend() ? t`Message (empty: keep the last one)` : L.message ?? t`Message (Ctrl+Enter to commit)`; }, "aria-label": L.message ?? t`Commit message`,
      onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void commit(e.shiftKey ? "push" : undefined); } } } as never),
    h("div", { class: "m-scm-commit-row" },
      Checkbox({ value: amend, label: L.amend ?? t`Amend last commit` } as never),
      h("span", { class: "m-scm-spacer" }),
      Button({ variant: "secondary", size: "sm", disabled: () => !!busy(), onClick: () => commit("push"), children: L.commitPush ?? t`Commit & push` }),
      Button({ variant: "primary", size: "sm", icon: check, disabled: () => !!busy(), onClick: () => commit(), children: () => (amend() ? t`Amend` : L.commit ?? t`Commit`) })));

  // ---------- changes ----------
  const diffFor = (c: FileChange, side: "s" | "u") => {
    const box = h("div", { class: "m-scm-diffbox" }, Spinner({ size: "sm" } as never)) as HTMLElement;
    const r = repoOf()!, owner = getOwner();
    (async () => {
      const [a, b] = side === "s" ? await Promise.all([r.readAt(c.path, "HEAD"), r.readAt(c.path, "index")]) : await Promise.all([r.readAt(c.path, "index"), r.readAt(c.path, "work")]);
      const binary = (a && isBinary(a)) || (b && isBinary(b));
      const work = c.conflicted ? bytesText((await r.readAt(c.path, "work")) ?? new Uint8Array()) : "";
      // the parts are made under the row's owner (their cleanups run when the row closes)
      const node: Element = runWithOwner(owner, () => c.conflicted ? ConflictView({ text: work, onResolve: async (txt) => {
          await r.fs.writeFile(`${r.dir === "/" ? "" : r.dir}/${c.path}`, utf8(txt)); props.onFilesChanged?.();
          if (!txt.includes("<<<<<<<")) await run(t`Resolving`, (rr) => rr.markResolved(c.path)); else box.replaceChildren(diffFor(c, side));
        } }) : DiffHunks({ oldText: a ? bytesText(a) : "", newText: b ? bytesText(b) : "", binary: !!binary, actions: side === "s"
        ? [{ label: t`Unstage hunk`, icon: minus, run: (i) => run(t`Unstaging`, (rr) => rr.unstageHunks(c.path, (j) => j === i)) }]
        : c.unstaged === "untracked" ? [] : [
          { label: t`Stage hunk`, icon: plus, run: (i) => run(t`Staging`, (rr) => rr.stageHunks(c.path, (j) => j === i)) },
        ] }));
      box.replaceChildren(enter(node));
    })().catch((e) => box.replaceChildren(h("div", { class: "m-scm-diff-note" }, String(e?.message ?? e))));
    return box;
  };
  const row = (c: FileChange, side: "s" | "u" | "c") => {
    const key = `${side}:${c.path}`, { name, dir } = split(c.path);
    const st = side === "c" ? "conflicted" : side === "s" ? c.staged! : c.unstaged!;
    const actions: unknown[] = [];
    if (props.onOpenFile && st !== "deleted") actions.push(IconButton({ icon: fileText, label: t`Open file`, size: "xs", onClick: (e: Event) => { e.stopPropagation(); props.onOpenFile!(c.path); } } as never));
    if (st === "modified" || (side === "s" && st !== "added")) actions.push(IconButton({ icon: historyIcon, label: t`Blame`, size: "xs", onClick: (e: Event) => { e.stopPropagation(); void blame(c.path); } } as never));
    if (side === "u") actions.push(IconButton({ icon: undo, label: t`Discard changes`, size: "xs", onClick: (e: Event) => { e.stopPropagation(); void discard([c.path]); } } as never),
      IconButton({ icon: plus, label: t`Stage`, size: "xs", onClick: (e: Event) => { e.stopPropagation(); void stage([c.path]); } } as never));
    if (side === "s") actions.push(IconButton({ icon: minus, label: t`Unstage`, size: "xs", onClick: (e: Event) => { e.stopPropagation(); void unstage([c.path]); } } as never));
    if (side === "c") actions.push(Button({ size: "sm", variant: "ghost", onClick: (e: Event) => { e.stopPropagation(); void run(t`Resolving`, (r) => r.resolveWith(c.path, "ours"), { filesChanged: true }); }, children: t`Ours` }),
      Button({ size: "sm", variant: "ghost", onClick: (e: Event) => { e.stopPropagation(); void run(t`Resolving`, (r) => r.resolveWith(c.path, "theirs"), { filesChanged: true }); }, children: t`Theirs` }));
    const toggle = async () => {
      if (props.onOpenDiff && side !== "c") {
        const r = repoOf()!, [a, b] = side === "s" ? [await r.readAt(c.path, "HEAD"), await r.readAt(c.path, "index")] : [await r.readAt(c.path, "index"), await r.readAt(c.path, "work")];
        props.onOpenDiff({ title: `${name} (${side === "s" ? t`staged` : t`working tree`})`, path: c.path, left: a ? bytesText(a) : "", right: b ? bytesText(b) : "" });
        return;
      }
      open.set(open() === key ? null : key);
    };
    return h("li", { class: "m-scm-file", "data-status": st },
      h("div", { class: "m-scm-file-row", role: "button", tabIndex: 0, "aria-expanded": () => String(open() === key), onClick: toggle, onKeyDown: (e: KeyboardEvent) => { if (isActivateKey(e)) { e.preventDefault(); void toggle(); } } },
        h("span", { class: "m-scm-name" }, name),
        dir ? h("span", { class: "m-scm-dir" }, dir) : null,
        h("span", { class: "m-scm-actions" }, ...actions),
        h("span", { class: "m-scm-letter", title: st }, STATUS_LETTER[st] ?? "?")),
      () => (open() === key ? diffFor(c, side === "c" ? "u" : side) : null));
  };
  const group = (title: string, items: Accessor<FileChange[]>, side: "s" | "u" | "c", bulk?: () => unknown) =>
    () => items().length ? h("section", { class: "m-scm-group" },
      h("header", { class: "m-scm-group-head" }, h("span", null, title), Badge({ count: () => items().length, size: "xs" } as never), h("span", { class: "m-scm-spacer" }), bulk?.()),
      h("ul", { class: "m-scm-files" }, For<FileChange>({ each: items, key: "path", children: (c) => enter(row(c(), side)) }))) : null;
  const changesView = () => () => {
    const r = repoOf();
    if (!r) return null;
    if (!changes().length) return Empty({ icon: check, title: L.noChanges ?? t`No changes`, size: "sm", children: t`Everything is committed.` } as never);
    return h("div", { class: "m-scm-changes" },
      group(L.conflicts ?? t`Merge conflicts`, conflicted, "c"),
      group(L.staged ?? t`Staged`, staged, "s", () => IconButton({ icon: minus, label: t`Unstage all`, size: "xs", onClick: () => unstage(staged().map((c) => c.path)) } as never)),
      group(L.unstaged ?? t`Changes`, unstaged, "u", () => [
        IconButton({ icon: undo, label: t`Discard all`, size: "xs", onClick: () => discard(unstaged().map((c) => c.path)) } as never),
        IconButton({ icon: plus, label: t`Stage all`, size: "xs", onClick: () => stage(unstaged().map((c) => c.path)) } as never)]));
  };

  // ---------- history ----------
  const selected = signal<string | null>(null);
  const commitFiles = (e: LogEntry) => {
    const box = h("div", { class: "m-scm-commit-files" }, Spinner({ size: "sm" } as never)) as HTMLElement;
    const r = repoOf()!, owner = getOwner();
    r.changedFiles(e.commit.parents[0], e.oid).then((files) => box.replaceChildren(enter(runWithOwner(owner, () => h("div", null,
      h("pre", { class: "m-scm-message" }, e.commit.message.trim()),
      h("p", { class: "m-scm-muted" }, `${e.commit.author.name} <${e.commit.author.email}> · ${new Date(e.commit.author.timestamp * 1000).toLocaleString()} · ${e.oid.slice(0, 10)}`),
      h("div", { class: "m-scm-commit-actions" },
        Button({ size: "sm", variant: "ghost", onClick: () => run(t`Switching`, (rr) => rr.checkout(e.oid), { filesChanged: true }), children: t`Check out` }),
        Button({ size: "sm", variant: "ghost", onClick: () => newBranchDialog(e.oid), children: t`Branch here…` }),
        Button({ size: "sm", variant: "ghost", onClick: () => run(t`Cherry-picking`, (rr) => rr.cherryPick(e.oid), { filesChanged: true }).then((o) => outcome(o, t`Cherry-pick`)), children: t`Cherry-pick` }),
        Button({ size: "sm", variant: "ghost", onClick: () => tagDialog(e.oid), children: t`Tag…` }),
        Button({ size: "sm", variant: "ghost", onClick: async () => { if (await confirm({ title: t`Reset the branch here?`, message: t`The branch moves to ${e.oid.slice(0, 7)}; your files keep their content as changes.`, ok: t`Reset` } as never)) await run(t`Resetting`, (rr) => rr.reset(e.oid, "mixed"), { filesChanged: true }); }, children: t`Reset here…` }),
        IconButton({ icon: externalLink, label: t`Copy commit id`, size: "xs", onClick: () => { void globalThis.navigator?.clipboard?.writeText(e.oid); toast(t`Copied`, { kind: "info" }); } } as never)),
      h("ul", { class: "m-scm-files" }, ...files.map((f) => h("li", { class: "m-scm-file", "data-status": f.kind },
        h("div", { class: "m-scm-file-row", role: "button", tabIndex: 0, onClick: async () => {
          const [a, b] = [await r.readAt(f.path, e.commit.parents[0] ?? "").catch(() => undefined), await r.readAt(f.path, e.oid)];
          if (props.onOpenDiff) props.onOpenDiff({ title: `${split(f.path).name} @ ${e.oid.slice(0, 7)}`, path: f.path, left: a ? bytesText(a) : "", right: b ? bytesText(b) : "" });
          else openDialog(() => DiffHunks({ oldText: a ? bytesText(a) : "", newText: b ? bytesText(b) : "", binary: !!((a && isBinary(a)) || (b && isBinary(b))) }), { title: `${f.path} @ ${e.oid.slice(0, 7)}`, size: "lg" });
        } }, h("span", { class: "m-scm-name" }, split(f.path).name), h("span", { class: "m-scm-dir" }, split(f.path).dir), h("span", { class: "m-scm-letter" }, STATUS_LETTER[f.kind] ?? "?")))))))))).catch(() => box.replaceChildren());
    return box;
  };
  const historyView = () => () => {
    const entries = log(); if (!entries.length) return Empty({ icon: historyIcon, title: t`No commits yet`, size: "sm", children: t`Your first commit starts the history.` } as never);
    const rows: GraphRow[] = layoutGraph(entries.map((e) => ({ oid: e.oid, parents: e.commit.parents })));
    const width = Math.min(8, Math.max(...rows.map((r) => r.width)));
    const head = repoOf()?.head();
    return h("ol", { class: "m-scm-log", "aria-label": L.history ?? t`History` }, ...entries.map((e, i) => h("li", { class: "m-scm-log-item" },
      h("div", { class: cx("m-scm-log-row", () => selected() === e.oid && "m-selected"), role: "button", tabIndex: 0, "aria-expanded": () => String(selected() === e.oid),
        onClick: () => selected.set(selected() === e.oid ? null : e.oid), onKeyDown: (ev: KeyboardEvent) => { if (isActivateKey(ev)) ev.preventDefault(), selected.set(selected() === e.oid ? null : e.oid); } },
        graphCell(rows[i]!, width, e.oid === head),
        h("span", { class: "m-scm-subject" }, ...e.refs.map((r) => h("span", { class: cx("m-scm-ref", r.startsWith("tag:") && "m-scm-tag", r.startsWith("HEAD") && "m-scm-headref") }, r.replace(/^HEAD -> /, "").replace(/^tag: /, ""))), e.commit.message.split("\n")[0]),
        h("span", { class: "m-scm-who" }, e.commit.author.name),
        h("time", { class: "m-scm-when", dateTime: new Date(e.commit.author.timestamp * 1000).toISOString() }, ago(e.commit.author.timestamp))),
      () => (selected() === e.oid ? commitFiles(e) : null))),
      entries.length >= limit() ? h("li", { class: "m-scm-more-row" }, Button({ variant: "ghost", size: "sm", onClick: () => limit.set(limit() + (props.historyLimit ?? 200)), children: t`Load more` })) : null);
  };

  // ---------- branches and stashes ----------
  const branchesView = () => () => h("div", { class: "m-scm-branches" },
    h("header", { class: "m-scm-group-head" }, h("span", null, t`Branches`), h("span", { class: "m-scm-spacer" }), Button({ size: "sm", variant: "ghost", icon: plus, onClick: () => newBranchDialog(), children: t`New` })),
    h("ul", { class: "m-scm-files" }, ...branchList().map((b) => h("li", { class: cx("m-scm-branch-row", b.current && "m-current") },
      h("span", { class: "m-scm-name" }, b.name),
      b.upstream ? h("span", { class: "m-scm-dir" }, `${b.upstream}${b.ahead || b.behind ? ` ↑${b.ahead ?? 0} ↓${b.behind ?? 0}` : ""}`) : null,
      h("span", { class: "m-scm-actions m-scm-actions-on" },
        b.current ? Badge({ label: t`current`, size: "xs", tone: "success" } as never) : Button({ size: "sm", variant: "ghost", onClick: () => run(t`Switching`, (r) => r.checkout(b.name), { filesChanged: true }), children: t`Switch` }),
        b.current ? null : Menu({ icon: more, label: t`Branch actions`, variant: "ghost", size: "sm", items: () => [
          { label: t`Merge into current`, onSelect: () => run(t`Merging`, (r) => r.merge(b.remote ? `refs/remotes/${b.name}` : b.name), { filesChanged: true }).then((o) => outcome(o, t`Merge`)) },
          { label: t`Rebase current onto it`, onSelect: () => run(t`Rebasing`, (r) => r.rebase(b.remote ? `refs/remotes/${b.name}` : b.name), { filesChanged: true }).then((o) => outcome(o, t`Rebase`)) },
          ...(b.remote ? [] : [{ label: t`Delete`, danger: true, onSelect: async () => { if (await confirm({ title: t`Delete ${b.name}?`, ok: t`Delete`, danger: true } as never)) await run(t`Deleting`, (r) => r.deleteBranch(b.name, { force: true })); } }]),
        ] } as never))))),
    tags().length ? h("header", { class: "m-scm-group-head" }, h("span", null, t`Tags`), Badge({ count: tags().length, size: "xs" } as never)) : null,
    tags().length ? h("ul", { class: "m-scm-files" }, ...tags().map((g) => h("li", { class: "m-scm-branch-row" }, h("span", { class: "m-scm-name" }, g.name), g.message ? h("span", { class: "m-scm-dir" }, g.message) : null,
      h("span", { class: "m-scm-actions" }, IconButton({ icon: minus, label: t`Delete tag`, size: "xs", onClick: () => run(t`Deleting`, (r) => r.deleteTag(g.name)) } as never))))) : null,
    h("header", { class: "m-scm-group-head" }, h("span", null, t`Remotes`), h("span", { class: "m-scm-spacer" }), Button({ size: "sm", variant: "ghost", icon: plus, onClick: () => addRemoteDialog(), children: t`Add` })),
    remotes().length ? h("ul", { class: "m-scm-files" }, ...remotes().map((rm) => h("li", { class: "m-scm-branch-row" }, h("span", { class: "m-scm-name" }, rm.name), h("span", { class: "m-scm-dir" }, rm.url),
      h("span", { class: "m-scm-actions" }, IconButton({ icon: minus, label: t`Remove remote`, size: "xs", onClick: async () => { if (await confirm({ title: t`Remove ${rm.name}?`, ok: t`Remove`, danger: true } as never)) await run(t`Removing`, (r) => r.removeRemote(rm.name)); } } as never)))))
      : h("p", { class: "m-scm-muted m-scm-pad" }, t`No remote yet: add one or create a GitHub repository to push.`));
  const stashView = () => () => stashes().length ? h("ul", { class: "m-scm-files" }, ...stashes().map((s) => h("li", { class: "m-scm-branch-row" },
    h("span", { class: "m-scm-name" }, s.message), h("span", { class: "m-scm-dir" }, `stash@{${s.index}}`),
    h("span", { class: "m-scm-actions m-scm-actions-on" },
      Button({ size: "sm", variant: "ghost", onClick: () => run(t`Applying stash`, (r) => r.stashApply(s.index), { filesChanged: true }).then((o) => outcome(o, t`Apply`)), children: t`Apply` }),
      Button({ size: "sm", variant: "ghost", onClick: () => run(t`Applying stash`, (r) => r.stashPop(s.index), { filesChanged: true }).then((o) => outcome(o, t`Pop`)), children: t`Pop` }),
      IconButton({ icon: minus, label: t`Drop`, size: "xs", onClick: async () => { if (await confirm({ title: t`Drop this stash?`, message: s.message, ok: t`Drop`, danger: true } as never)) await run(t`Dropping`, (r) => r.stashDrop(s.index)); } } as never)))))
    : Empty({ title: t`No stashes`, size: "sm", children: t`"Stash changes" in the menu puts your work aside.` } as never);

  // ---------- no repository ----------
  const noRepo = () => Empty({ icon: gitBranch, title: L.noRepo ?? t`No git repository here`, children: t`Start one to track your changes, or clone an existing project.`,
    action: [props.onInit ? Button({ variant: "primary", onClick: async () => { busy.set(t`Initializing`); try { await props.onInit!(); } finally { busy.set(null); } }, children: L.init ?? t`Initialize repository` }) : null,
      props.onClone ? Button({ variant: "secondary", onClick: cloneDialog, children: L.clone ?? t`Clone…` }) : null].filter(Boolean) } as never);

  const views = props.views ?? ["changes", "history", "branches", "stashes"];
  const tabSpec = (v: SourceControlView) => ({
    changes: { id: "changes", label: L.changes ?? t`Changes`, badge: () => changes().length || undefined, content: changesView },
    history: { id: "history", label: L.history ?? t`History`, content: historyView },
    branches: { id: "branches", label: L.branches ?? t`Branches`, content: branchesView },
    stashes: { id: "stashes", label: L.stashes ?? t`Stashes`, badge: () => stashes().length || undefined, content: stashView },
  })[v];
  const root = h("div", { class: cx("m-scm", props.class), role: "region", "aria-label": t`Source control`, "aria-busy": () => String(!!busy()), ...(props.height ? { style: { blockSize: props.height } } : {}) },
    () => repoOf() ? [header(), busyBar, opBanner, views.includes("changes") ? commitBox() : null,
      Tabs({ tabs: views.map(tabSpec), value: tab, onChange: (id: string) => tab.set(id as SourceControlView), class: "m-scm-tabs" } as never)]
      : [busyBar, noRepo()]);
  return root;
}
