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
import type { RemoteOptions, Credentials, Progress } from "../../../git/remote.ts";
import type { SavedToken } from "../../../git/github.ts";
import { Button } from "../../actions/button/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Textarea } from "../../forms/textarea/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { Spinner } from "../../feedback/spinner/index.ts";
import { gitBranch } from "../../../icons/glyphs/gitBranch.ts";
import { refresh as refreshIcon } from "../../../icons/glyphs/refresh.ts";
import { plus } from "../../../icons/glyphs/plus.ts";
import { minus } from "../../../icons/glyphs/minus.ts";
import { undo } from "../../../icons/glyphs/undo.ts";
import { check } from "../../../icons/glyphs/check.ts";
import { more } from "../../../icons/glyphs/more.ts";
import { history as historyIcon } from "../../../icons/glyphs/history.ts";
import { arrowDown } from "../../../icons/glyphs/arrowDown.ts";
import { arrowUp } from "../../../icons/glyphs/arrowUp.ts";
import { alertTriangle } from "../../../icons/glyphs/alertTriangle.ts";
import { fileText } from "../../../icons/glyphs/fileText.ts";
import { STATUS_LETTER, split, type Ctx, type SourceControlProps, type SourceControlView } from "./shared.ts";

export type { SourceControlProps, SourceControlView, SourceControlLabels } from "./shared.ts";

// What the first screen does not need loads on first use: the dialogs, the history, the branch / stash lists, the
// diff and conflict views, the menus' panels and the toasts (the panel's first chunk stays small)
const dialogs = () => import("./dialogs.ts");
// the header's menus and the section tabs arrive right after the first paint (the changes list shows meanwhile)
const menuModule = signal<typeof import("./menus.ts") | null>(null);
const tabsModule = signal<typeof import("../../navigation/tabs/index.ts") | null>(null);
const loadSoon = (): void => {
  if (!menuModule()) void import("./menus.ts").then((m) => menuModule.set(m));
  if (!tabsModule()) void import("../../navigation/tabs/index.ts").then((m) => tabsModule.set(m));
};
// the empty states (Empty brings the actions helpers with it): loaded with the first one shown
const emptyModule = signal<typeof import("../../feedback/empty/index.ts") | null>(null);
const empty = (p: Record<string, unknown>) => () => {
  const m = emptyModule();
  if (!m) { void import("../../feedback/empty/index.ts").then((x) => emptyModule.set(x)); return null; }
  return m.Empty(p as never);
};

/** The git panel of an IDE: changes, commit, history graph, branches, stashes, sync and GitHub. */
export function SourceControl(props: SourceControlProps = {}): Element {
  const L = props.labels ?? {};
  const repoOf = (): Repo | null => { const r = props.repo; return (typeof r === "function" ? (r as Accessor<Repo | null | undefined>)() : r) ?? null; };
  const busy = signal<string | null>(null);
  const progress = signal<Progress | null>(null);
  const tab = signal<SourceControlView>(props.view ?? props.views?.[0] ?? "changes");
  const selected = signal<string | null>(null);
  const message = signal("");
  const amend = signal(false);
  const open = signal<string | null>(null);          // the file whose diff is open ("s:path" staged, "u:path" unstaged)
  const animate = () => !still(props.motion);
  const enter = (el: Element) => { if (animate()) play(el, [{ opacity: 0, transform: "translateY(4px)" }, { opacity: 1, transform: "none" }], { duration: 180, easing: "out" }); return el; };
  const notify = (msg: unknown, kind: "info" | "success" | "warn" | "danger" = "info", o: Parameters<Ctx["notify"]>[2] = {}): void =>
    void import("../../overlays/toast/index.ts").then((m) => m.toast(msg, { kind, ...o } as never));
  const confirm = (o: { title: string; message?: string; ok: string; danger?: boolean }): Promise<boolean> => dialogs().then((d) => d.confirm(o));

  // ---------- running operations ----------
  // A token the user gave (the sign-in dialog, or credentials typed into a clone URL) is kept in the vault when there
  // is one, else in memory while the panel lives. A remote's URL in .git/config never carries it (march/git's clone
  // strips it), so every fetch / pull / push signs in through `auth` below.
  const tokens = new Map<string, SavedToken>();
  let lastHost = "";
  const keepToken = async (host: string, s: SavedToken): Promise<void> => {
    tokens.set(host, s);
    if (props.vault) { const { saveToken } = await import("../../../git/github.ts"); await saveToken(props.vault, host, s).catch(() => {}); }
  };
  const tokenFor = async (host: string): Promise<SavedToken | undefined> =>
    tokens.get(host) ?? (props.vault ? (await import("../../../git/github.ts")).readToken(props.vault, host) : undefined);
  // attempt 0: the kept token, without asking; the remote said no (401/403): the sign-in dialog, and keep what it gives
  const auth = (): RemoteOptions["auth"] => async (url: string, attempt: number): Promise<Credentials | undefined> => {
    const host = new URL(url).host; lastHost = host;
    let s = attempt ? undefined : await tokenFor(host);
    if (!s && attempt) { s = await (await dialogs()).signIn(ctx, host); if (s) await keepToken(host, s); }
    return s ? { username: s.username || "x-access-token", password: s.token } : undefined;
  };
  const remoteOpts = (): RemoteOptions => ({ auth: auth(), ...(props.corsProxy ? { corsProxy: props.corsProxy } : {}), onProgress: (p) => progress.set(p) });
  async function run<T>(label: string, fn: (r: Repo) => Promise<T>, o: { filesChanged?: boolean } = {}): Promise<T | undefined> {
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
    // a GitError by its name: the error class lives in the engine, which the first chunk does not load
    const g = (e as { name?: string } | null)?.name === "GitError" ? (e as Error & { code: string; data?: unknown }) : null;
    if (g?.code === "invalid" && /author/i.test(g.message)) { if (await (await dialogs()).askAuthor(r)) notify(t`Author saved: try again`, "info"); return; }
    // no sign-in (the dialog was closed, or the remote still said no): the toast's action opens the sign-in again
    if (g?.code === "auth" && lastHost) {
      const host = lastHost;
      notify(g.message, "danger", { action: { label: t`Sign in`, run: async () => {
        const s = await (await dialogs()).signIn(ctx, host);
        if (s) { await keepToken(host, s); notify(t`Signed in: try again`, "info"); }
      } } });
      return;
    }
    const files = Array.isArray(g?.data) ? (g!.data as string[]) : [];
    notify(g ? g.message + (files.length ? `: ${files.slice(0, 3).join(", ")}${files.length > 3 ? "…" : ""}` : "") : String((e as Error)?.message ?? e), "danger");
  }
  const outcome = (o: MergeOutcome | undefined, what: string): void => {
    if (!o) return;
    if (o.kind === "conflicts") { notify(t`${what}: ${o.conflicts?.length ?? 0} conflicts to resolve`, "warn"); tab.set("changes"); }
    else if (o.kind === "up-to-date") notify(t`Already up to date`, "info");
    else notify(t`${what} done`, "success");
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
    const ok = await confirm({ title: t`Discard changes?`, message: paths.length === 1 ? t`${paths[0]} goes back to its last committed state. This cannot be undone.` : t`${paths.length} files go back to their last committed state. This cannot be undone.`, ok: t`Discard`, danger: true });
    if (ok) await run(t`Discarding`, (r) => r.discard(paths), { filesChanged: true });
  };
  const commit = async (then?: "push") => {
    const msg = message().trim();
    if (!msg && !amend()) { notify(t`Write a commit message first`, "warn"); return; }
    const r = repoOf(); if (!r) return;
    if (!staged().length && !amend() && unstaged().length) {
      const all = await confirm({ title: t`Nothing is staged`, message: t`Stage all ${unstaged().length} changes and commit them?`, ok: t`Stage all and commit` });
      if (!all) return;
      await stage(unstaged().map((c) => c.path));
    }
    const oid = await run(t`Committing`, async (rr) => {
      const last = amend() && !msg ? (await rr.objects.readCommit((await rr.headOid())!)).message : msg;
      return rr.commit({ message: last, amend: amend() });
    });
    if (!oid) return;
    message.set(""); amend.set(false);
    notify(t`Committed ${oid.slice(0, 7)}`, "success");
    if (then === "push") await doPush();
  };
  const doFetch = () => run(t`Fetching`, async (r) => { const { fetchRemote } = await import("../../../git/remote.ts"); for (const rm of await r.remotes()) await fetchRemote(r, { ...remoteOpts(), remote: rm.name, prune: true }); });
  const doPull = async (rebase = false): Promise<void> => outcome(await run(t`Pulling`, async (r) => { const { pull } = await import("../../../git/remote.ts"); return pull(r, { ...remoteOpts(), rebase }); }, { filesChanged: true }), t`Pull`);
  const doPush = async (force = false): Promise<void> => {
    const r = repoOf(); if (!r) return;
    if (!(await r.remotes()).length) { await (await dialogs()).addRemoteDialog(ctx); if (!(await r.remotes()).length) return; }
    if (force && !(await confirm({ title: t`Force push?`, message: t`The remote branch is replaced by yours; commits only the remote has are lost.`, ok: t`Force push`, danger: true }))) return;
    const b = current();
    const res = await run(t`Pushing`, async (rr) => { const { push } = await import("../../../git/remote.ts"); return push(rr, { ...remoteOpts(), force, setUpstream: !b?.upstream }); });
    if (res) notify(t`Pushed`, "success");
  };
  const sync = async () => { const b = current(); if (b?.upstream && b.behind) await doPull(); await doPush(); };
  const ctx: Ctx = { props, L, repoOf, run, busy, progress, tab, selected, enter, outcome, notify, confirm, remoteOpts, current, branchList, stashes, tags, remotes, log, limit, doPush, doPull, keepToken, tokenFor, doFetch: async () => { await doFetch(); } };
  /** A lazy section: a skeleton until its module is here, then the module's view (made under this panel's owner). */
  const later = (load: () => Promise<(c: Ctx) => unknown>) => {
    const view = signal<{ v: unknown } | null>(null), owner = getOwner();
    void load().then((f) => view.set({ v: runWithOwner(owner, () => f(ctx)) }));
    return () => view()?.v ?? h("div", { class: "m-scm-pad" }, Spinner({ size: "sm" } as never));
  };

  // ---------- header ----------
  // the menus load right after the first paint; until then their buttons wait, disabled
  loadSoon();
  const menu = (o: Record<string, unknown>, items: "branchItems" | "moreItems") => () => {
    const m = menuModule();
    return m ? m.Menu({ ...o, items: () => m[items](ctx) } as never) : Button({ variant: "ghost", size: "sm", icon: o["icon"] as never, disabled: true, class: o["class"] as ClassProp, children: o["label"] } as never);
  };
  const header = () => h("header", { class: "m-scm-head" },
    menu({ label: () => repoOf()?.branch() ?? (repoOf()?.head() ? t`detached` : t`no branch`), icon: gitBranch, variant: "ghost", size: "sm", class: "m-scm-branch" }, "branchItems"),
    h("span", { class: "m-scm-spacer" }),
    Button({ variant: "ghost", size: "sm", class: "m-scm-sync", disabled: () => !!busy(), onClick: sync, title: L.sync ?? t`Sync: pull, then push`,
      children: [h("span", { class: "m-scm-count" }, IconButton({ icon: arrowDown, label: t`behind`, size: "xs", tabIndex: -1, class: "m-scm-mini" } as never), () => String(current()?.behind ?? 0)),
        h("span", { class: "m-scm-count" }, IconButton({ icon: arrowUp, label: t`ahead`, size: "xs", tabIndex: -1, class: "m-scm-mini" } as never), () => String(current()?.ahead ?? 0))] }),
    IconButton({ icon: refreshIcon, label: t`Refresh`, size: "sm", onClick: () => run(t`Refreshing`, (r) => r.refresh()) }),
    menu({ icon: more, label: t`More`, variant: "ghost", size: "sm", class: "m-scm-more" }, "moreItems"));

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
      // a toggle button (aria-pressed): amend the last commit instead of making a new one
      Button({ variant: "ghost", size: "sm", pressed: amend, onClick: () => amend.set(!amend()), class: "m-scm-amend", children: L.amend ?? t`Amend last commit` }),
      h("span", { class: "m-scm-spacer" }),
      Button({ variant: "secondary", size: "sm", disabled: () => !!busy(), onClick: () => commit("push"), children: L.commitPush ?? t`Commit & push` }),
      Button({ variant: "primary", size: "sm", icon: check, disabled: () => !!busy(), onClick: () => commit(), children: () => (amend() ? t`Amend` : L.commit ?? t`Commit`) })));

  // ---------- changes ----------
  const diffFor = (c: FileChange, side: "s" | "u") => {
    const box = h("div", { class: "m-scm-diffbox" }, Spinner({ size: "sm" } as never)) as HTMLElement;
    const r = repoOf()!, owner = getOwner();
    (async () => {
      const [{ DiffHunks, ConflictView }, { text, utf8, isBinary }] = await Promise.all([import("./diff-view.ts"), import("../../../git/bytes.ts")]);
      const [a, b] = side === "s" ? await Promise.all([r.readAt(c.path, "HEAD"), r.readAt(c.path, "index")]) : await Promise.all([r.readAt(c.path, "index"), r.readAt(c.path, "work")]);
      const binary = (a && isBinary(a)) || (b && isBinary(b));
      const work = c.conflicted ? text((await r.readAt(c.path, "work")) ?? new Uint8Array()) : "";
      // the parts are made under the row's owner (their cleanups run when the row closes)
      const node: Element = runWithOwner(owner, () => c.conflicted ? ConflictView({ text: work, onResolve: async (txt) => {
          await r.fs.writeFile(`${r.dir === "/" ? "" : r.dir}/${c.path}`, utf8(txt)); props.onFilesChanged?.();
          if (!txt.includes("<<<<<<<")) await run(t`Resolving`, (rr) => rr.markResolved(c.path)); else box.replaceChildren(diffFor(c, side));
        } }) : DiffHunks({ oldText: a ? text(a) : "", newText: b ? text(b) : "", binary: !!binary, actions: side === "s"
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
    if (st === "modified" || (side === "s" && st !== "added")) actions.push(IconButton({ icon: historyIcon, label: t`Blame`, size: "xs", onClick: (e: Event) => { e.stopPropagation(); void dialogs().then((d) => d.blameDialog(ctx, c.path)); } } as never));
    if (side === "u") actions.push(IconButton({ icon: undo, label: t`Discard changes`, size: "xs", onClick: (e: Event) => { e.stopPropagation(); void discard([c.path]); } } as never),
      IconButton({ icon: plus, label: t`Stage`, size: "xs", onClick: (e: Event) => { e.stopPropagation(); void stage([c.path]); } } as never));
    if (side === "s") actions.push(IconButton({ icon: minus, label: t`Unstage`, size: "xs", onClick: (e: Event) => { e.stopPropagation(); void unstage([c.path]); } } as never));
    if (side === "c") actions.push(Button({ size: "sm", variant: "ghost", onClick: (e: Event) => { e.stopPropagation(); void run(t`Resolving`, (r) => r.resolveWith(c.path, "ours"), { filesChanged: true }); }, children: t`Ours` }),
      Button({ size: "sm", variant: "ghost", onClick: (e: Event) => { e.stopPropagation(); void run(t`Resolving`, (r) => r.resolveWith(c.path, "theirs"), { filesChanged: true }); }, children: t`Theirs` }));
    const toggle = async () => {
      if (props.onOpenDiff && side !== "c") {
        const r = repoOf()!, [a, b] = side === "s" ? [await r.readAt(c.path, "HEAD"), await r.readAt(c.path, "index")] : [await r.readAt(c.path, "index"), await r.readAt(c.path, "work")];
        const { text } = await import("../../../git/bytes.ts");
        props.onOpenDiff({ title: `${name} (${side === "s" ? t`staged` : t`working tree`})`, path: c.path, left: a ? text(a) : "", right: b ? text(b) : "" });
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
    if (!changes().length) return empty({ icon: check, title: L.noChanges ?? t`No changes`, size: "sm", children: t`Everything is committed.` });
    return h("div", { class: "m-scm-changes" },
      group(L.conflicts ?? t`Merge conflicts`, conflicted, "c"),
      group(L.staged ?? t`Staged`, staged, "s", () => IconButton({ icon: minus, label: t`Unstage all`, size: "xs", onClick: () => unstage(staged().map((c) => c.path)) } as never)),
      group(L.unstaged ?? t`Changes`, unstaged, "u", () => [
        IconButton({ icon: undo, label: t`Discard all`, size: "xs", onClick: () => discard(unstaged().map((c) => c.path)) } as never),
        IconButton({ icon: plus, label: t`Stage all`, size: "xs", onClick: () => stage(unstaged().map((c) => c.path)) } as never)]));
  };

  // ---------- history, branches, stashes (lazy) ----------
  const historyView = () => later(() => import("./history.ts").then((m) => m.historyView));
  const branchesView = () => later(() => import("./lists.ts").then((m) => m.branchesView));
  const stashView = () => later(() => import("./lists.ts").then((m) => m.stashView));

  // ---------- no repository ----------
  const noRepo = () => empty({ icon: gitBranch, title: L.noRepo ?? t`No git repository here`, children: t`Start one to track your changes, or clone an existing project.`,
    action: [props.onInit ? Button({ variant: "primary", onClick: async () => { busy.set(t`Initializing`); try { await props.onInit!(); } finally { busy.set(null); } }, children: L.init ?? t`Initialize repository` }) : null,
      props.onClone ? Button({ variant: "secondary", onClick: () => dialogs().then((d) => d.cloneDialog(ctx)), children: L.clone ?? t`Clone…` }) : null].filter(Boolean) });

  const views = props.views ?? ["changes", "history", "branches", "stashes"];
  const tabSpec = (v: SourceControlView) => ({
    changes: { id: "changes", label: L.changes ?? t`Changes`, badge: () => changes().length || undefined, content: changesView },
    history: { id: "history", label: L.history ?? t`History`, content: historyView },
    branches: { id: "branches", label: L.branches ?? t`Branches`, content: branchesView },
    stashes: { id: "stashes", label: L.stashes ?? t`Stashes`, badge: () => stashes().length || undefined, content: stashView },
  })[v];
  const root = h("div", { class: cx("m-scm", props.class), role: "region", "aria-label": t`Source control`, "aria-busy": () => String(!!busy()), ...(props.height ? { style: { blockSize: props.height } } : {}) },
    () => repoOf() ? [header(), busyBar, opBanner, views.includes("changes") ? commitBox() : null,
      () => {
        const T = tabsModule();
        // until the tabs are here, the first section is shown as it will be inside them
        if (!T) return h("div", { class: "m-scm-tabs" }, h("div", { class: "m-tabs-panel" }, tabSpec(tab())?.content()));
        return untrack(() => T.Tabs({ tabs: views.map(tabSpec), value: tab, onChange: (id: string) => tab.set(id as SourceControlView), class: "m-scm-tabs" } as never));
      }]
      : [busyBar, noRepo()]);
  return root;
}
