// march/git — a repository on any march/fs FileSystem: status, staging (whole files or hunks), commit (amend), log,
// branches, checkout, merge (fast-forward or three-way with conflicts), rebase (linear), cherry-pick, stash, tags,
// blame, remotes. Everything is stored in `<dir>/.git` in git's own formats, so the same folder works with desktop git.
import { signal, batch, type Accessor } from "../core/reactive.ts";
import { utf8, text, isBinary, equal } from "./bytes.ts";
import { type FileSystem, join, dirname, tryRead } from "./fs.ts";
import {
  ObjectStore, GitError, encodeTree, encodeCommit, encodeTag, decodeTag, hashObject,
  type TreeEntry, type Commit, type Person, type ObjectType,
} from "./objects.ts";
import { readIndex, writeIndex, type IndexEntry } from "./gitindex.ts";
import { Refs, Config } from "./refs.ts";
import { ignoreRules } from "../fs/index.ts";
import { diffLines, splitLines, merge3, applyHunks } from "./diff.ts";

export type GitFileStatus = "modified" | "added" | "deleted" | "untracked" | "renamed" | "conflicted" | "ignored";
/** One changed path: what the index has against HEAD (staged) and what the folder has against the index (unstaged). */
export interface FileChange {
  path: string;
  staged?: "added" | "modified" | "deleted" | undefined;
  unstaged?: "modified" | "deleted" | "untracked" | undefined;
  conflicted?: boolean | undefined;
}
export interface Author { name: string; email: string }
export interface LogEntry { oid: string; commit: Commit; refs: string[] }
export interface BranchInfo { name: string; oid: string; current: boolean; remote?: string | undefined; upstream?: string | undefined; ahead?: number | undefined; behind?: number | undefined }
export interface MergeOutcome { kind: "up-to-date" | "fast-forward" | "merged" | "conflicts"; oid?: string | undefined; conflicts?: string[] | undefined }
export interface BlameLine { line: number; text: string; oid: string; author: Person; summary: string; origLine: number }
export interface StashEntry { index: number; oid: string; message: string }
export interface RepoOptions { dir?: string | undefined; author?: Author | undefined; now?: () => number }
export type OperationState = { kind: "merge" | "rebase" | "cherry-pick"; head?: string | undefined; onto?: string | undefined; todo?: string[] | undefined; message?: string | undefined } | null;

const MODE = { file: 0o100644, exec: 0o100755, link: 0o120000, gitlink: 0o160000, tree: 0o40000 } as const;
const modeStr = (m: number) => m.toString(8);

/** A git repository on a FileSystem: status, staging, commits, branches, merge, rebase, stash, tags, blame, remotes. */
export class Repo {
  readonly gitdir: string;
  readonly objects: ObjectStore;
  readonly refs: Refs;
  private ignores = new Map<string, (p: string, d?: boolean) => boolean | undefined>();
  private _status = signal<Map<string, GitFileStatus>>(new Map());
  private _branch = signal<string | null>(null);
  private _head = signal<string | null>(null);
  private _changes = signal<FileChange[]>([]);
  private _op = signal<OperationState>(null);
  private _version = signal(0);
  /** path → git status for the explorer (live; refreshed by `refresh()` and after every operation). */
  readonly status: Accessor<Map<string, GitFileStatus>> = this._status;
  /** The current branch's short name; null when detached. */
  readonly branch: Accessor<string | null> = this._branch;
  /** The oid HEAD points at; null in a repository with no commits yet. */
  readonly head: Accessor<string | null> = this._head;
  /** The changes list (staged and unstaged), live. */
  readonly changes: Accessor<FileChange[]> = this._changes;
  /** A merge / rebase / cherry-pick stopped on conflicts (null when none). */
  readonly operation: Accessor<OperationState> = this._op;
  /** Bumps after every operation that changes refs, history or the index (a history view re-reads on it). */
  readonly version: Accessor<number> = this._version;
  author?: Author | undefined;
  now: () => number;

  readonly fs: FileSystem;
  readonly dir: string;
  constructor(fs: FileSystem, dir: string, o: RepoOptions = {}) {
    this.fs = fs; this.dir = dir;
    this.gitdir = join(dir, ".git");
    this.objects = new ObjectStore(fs, this.gitdir);
    this.refs = new Refs(fs, this.gitdir);
    this.author = o.author;
    this.now = o.now ?? Date.now;
  }

  // ---------- config ----------
  async config(): Promise<Config> { const b = await tryRead(this.fs, join(this.gitdir, "config")); return new Config(b ? text(b) : ""); }
  async saveConfig(c: Config): Promise<void> { await this.fs.writeFile(join(this.gitdir, "config"), c.toString()); }
  async getConfig(key: string): Promise<string | undefined> { return (await this.config()).get(key); }
  async setConfig(key: string, value: string | undefined): Promise<void> { const c = await this.config(); c.set(key, value); await this.saveConfig(c); }

  async who(): Promise<Person> {
    let a = this.author;
    if (!a) { const c = await this.config(); const name = c.get("user.name"), email = c.get("user.email"); if (name) a = { name, email: email ?? "" }; }
    if (!a) throw new GitError("invalid", "Set an author (name and e-mail) before committing");
    const t = this.now();
    return { name: a.name, email: a.email, timestamp: Math.floor(t / 1000), timezoneOffset: new Date(t).getTimezoneOffset() };
  }

  // ---------- paths ----------
  private abs = (p: string) => join(this.dir, p);
  private async ignoreFor(dir: string) {
    if (!this.ignores.has(dir)) { const b = await tryRead(this.fs, join(this.abs(dir), ".gitignore")); this.ignores.set(dir, b ? ignoreRules(text(b)) : () => undefined); }
    return this.ignores.get(dir)!;
  }
  private ignoreCache = new Map<string, boolean>();
  /** True when .gitignore files (root, nested, .git/info/exclude) ignore the path. Synchronous after a `refresh()`. */
  isIgnored = (path: string, isDir = false): boolean => {
    const k = path + (isDir ? "/" : "");
    return this.ignoreCache.get(k) ?? false;
  };
  private async computeIgnored(path: string, isDir: boolean): Promise<boolean> {
    if (path === ".git" || path.startsWith(".git/")) return true;
    const parts = path.split("/"); let res = false;
    const ex = await this.ignoreFor(".git/info"); const e0 = ex(path, isDir) ?? undefined; if (e0 !== undefined) res = e0;
    for (let i = 0; i < parts.length; i++) {
      const dir = parts.slice(0, i).join("/"), m = await this.ignoreFor(dir), rel = parts.slice(i).join("/");
      const r = m(rel, isDir); if (r !== undefined) res = r;
    }
    this.ignoreCache.set(path + (isDir ? "/" : ""), res);
    return res;
  }
  private async readExclude() { const b = await tryRead(this.fs, join(this.gitdir, "info/exclude")); this.ignores.set(".git/info", b ? ignoreRules(text(b)) : () => undefined); }

  // ---------- index ----------
  async readIndex(): Promise<IndexEntry[]> { return readIndex(await tryRead(this.fs, join(this.gitdir, "index"))); }
  async writeIndex(entries: IndexEntry[]): Promise<void> { await this.fs.writeFile(join(this.gitdir, "index"), await writeIndex(entries)); }

  // ---------- trees ----------
  /** A tree (or commit's tree) flattened: path → { oid, mode }. */
  async flatTree(oid: string | undefined, prefix = "", out = new Map<string, { oid: string; mode: number }>()) {
    if (!oid) return out;
    for (const e of await this.objects.readTree(oid)) {
      const p = prefix ? prefix + "/" + e.name : e.name;
      if (e.mode === "40000") await this.flatTree(e.oid, p, out);
      else out.set(p, { oid: e.oid, mode: parseInt(e.mode, 8) });
    }
    return out;
  }
  /** Writes nested trees for flat entries and returns the root tree oid. */
  async writeTree(entries: { path: string; oid: string; mode: number }[]): Promise<string> {
    const root: Map<string, unknown> = new Map();
    for (const e of entries) {
      const parts = e.path.split("/"); let node = root;
      for (let i = 0; i < parts.length - 1; i++) { let n = node.get(parts[i] + "/") as Map<string, unknown>; if (!n) node.set(parts[i] + "/", (n = new Map())); node = n; }
      node.set(parts[parts.length - 1]!, e);
    }
    const write = async (node: Map<string, unknown>): Promise<string> => {
      const items: TreeEntry[] = [];
      for (const [k, v] of node) {
        if (k.endsWith("/")) items.push({ mode: "40000", name: k.slice(0, -1), oid: await write(v as Map<string, unknown>) });
        else { const e = v as { oid: string; mode: number }; items.push({ mode: modeStr(e.mode), name: k, oid: e.oid }); }
      }
      return this.objects.write("tree", encodeTree(items));
    };
    return write(root);
  }

  // ---------- revisions ----------
  /** Resolves a revision: an oid (full or ≥4 chars), HEAD, a branch, a tag, a remote branch, `x~n`, `x^`. */
  async resolve(rev: string): Promise<string> {
    const m = /^(.*?)((?:[~^]\d*)*)$/.exec(rev)!;
    let oid = await this.resolveName(m[1]!);
    for (const step of m[2]!.match(/[~^]\d*/g) ?? []) {
      const n = step.length > 1 ? Number(step.slice(1)) : 1;
      if (step[0] === "~") for (let i = 0; i < n; i++) oid = this.firstParent(await this.objects.readCommit(oid), rev);
      else { const c = await this.objects.readCommit(oid); oid = n === 0 ? oid : c.parents[n - 1] ?? this.fail(rev); }
    }
    return oid;
  }
  private fail(rev: string): never { throw new GitError("notfound", `unknown revision ${rev}`); }
  private firstParent(c: Commit, rev: string) { return c.parents[0] ?? this.fail(rev); }
  private async resolveName(name: string): Promise<string> {
    if (/^[0-9a-f]{40}$/.test(name)) return name;
    for (const r of [name, `refs/${name}`, `refs/tags/${name}`, `refs/heads/${name}`, `refs/remotes/${name}`, `refs/remotes/${name}/HEAD`]) {
      let oid = await this.refs.resolve(r);
      if (oid) {
        // annotated tags peel to their commit
        for (let o = await this.objects.read(oid).catch(() => undefined); o?.type === "tag"; o = await this.objects.read(oid)) oid = decodeTag(o.data).object;
        return oid;
      }
    }
    if (/^[0-9a-f]{4,39}$/.test(name)) {
      const hits = new Set<string>();
      const loose = join(this.gitdir, "objects", name.slice(0, 2));
      if (await this.fs.stat(loose)) for (const e of await this.fs.readdir(loose)) if ((name.slice(0, 2) + e.name).startsWith(name)) hits.add(name.slice(0, 2) + e.name);
      for (const p of await this.objects.loadPacks()) for (const o of p.offsets.keys()) if (o.startsWith(name)) hits.add(o);
      if (hits.size === 1) return [...hits][0]!;
      if (hits.size > 1) throw new GitError("invalid", `short id ${name} is ambiguous`);
    }
    return this.fail(name);
  }
  async headOid(): Promise<string | undefined> { return this.refs.resolve("HEAD"); }
  async currentBranch(): Promise<string | undefined> { const t = await this.refs.headTarget(); return t?.replace(/^refs\/heads\//, ""); }

  // ---------- status ----------
  /** Walks the working folder: path → stat (files only; .git and ignored folders skipped). */
  private async walk(): Promise<Map<string, { size: number; mtimeMs: number; mode: number }>> {
    const out = new Map<string, { size: number; mtimeMs: number; mode: number }>();
    const go = async (rel: string) => {
      let list; try { list = await this.fs.readdir(this.abs(rel)); } catch { return; }
      for (const e of list) {
        const p = rel ? rel + "/" + e.name : e.name;
        if (p === ".git") continue;
        if (e.type === "dir") { if (!(await this.computeIgnored(p, true)) || (await this.tracksUnder(p))) await go(p); }
        else {
          const st = await this.fs.stat(this.abs(p));
          if (st) out.set(p, { size: st.size, mtimeMs: st.mtimeMs, mode: e.type === "symlink" ? MODE.link : st.mode && st.mode & 0o111 ? MODE.exec : MODE.file });
        }
      }
    };
    await go("");
    return out;
  }
  private trackedDirs?: Set<string> | undefined;
  private async tracksUnder(dir: string) { return this.trackedDirs?.has(dir) ?? false; }

  private async hashFile(path: string): Promise<string> { return hashObject("blob", await this.fs.readFile(this.abs(path))); }

  /** Compares HEAD, the index and the folder: the full changes list (and updates `status`, `changes`, `branch`, `head`). */
  async refresh(): Promise<FileChange[]> {
    this.ignoreCache.clear(); this.ignores.clear(); await this.readExclude();
    const [headOid, branch, index] = await Promise.all([this.headOid(), this.currentBranch(), this.readIndex()]);
    const head = await this.flatTree(headOid);
    this.trackedDirs = new Set();
    for (const e of index) { const parts = e.path.split("/"); for (let i = 1; i < parts.length; i++) this.trackedDirs.add(parts.slice(0, i).join("/")); }
    const work = await this.walk();
    const changes = new Map<string, FileChange>(), get = (p: string) => changes.get(p) ?? (changes.set(p, { path: p }), changes.get(p)!);
    const stage0 = new Map<string, IndexEntry>();
    let indexDirty = false;
    for (const e of index) {
      if (e.stage) { get(e.path).conflicted = true; continue; }
      stage0.set(e.path, e);
    }
    for (const [p, e] of stage0) {
      const h = head.get(p);
      if (!h) get(p).staged = "added"; else if (h.oid !== e.oid || h.mode !== e.mode) get(p).staged = "modified";
      const w = work.get(p);
      if (!w) get(p).unstaged = "deleted";
      // a file written again within the clock's resolution keeps its size and mtime ("racy clean", as git calls it): a
      // stat match is trusted only for files older than two seconds, newer ones are hashed
      else if (w.size !== e.size || Math.floor(w.mtimeMs) !== Math.floor(e.mtimeMs) || Date.now() - w.mtimeMs < 2000) {
        const oid = await this.hashFile(p);
        if (oid !== e.oid) get(p).unstaged = "modified";
        else { e.mtimeMs = w.mtimeMs; e.size = w.size; indexDirty = true; }   // same content, new stat: remember it
      }
    }
    for (const p of head.keys()) if (!stage0.has(p) && !changes.get(p)?.conflicted) get(p).staged = "deleted";
    for (const p of work.keys()) if (!stage0.has(p) && !changes.get(p)?.conflicted && !(await this.computeIgnored(p, false))) get(p).unstaged = "untracked";
    if (indexDirty && !index.some((e) => e.stage)) await this.writeIndex(index).catch(() => {});
    const list = [...changes.values()].filter((c) => c.staged || c.unstaged || c.conflicted).sort((a, b) => (a.path < b.path ? -1 : 1));
    const status = new Map<string, GitFileStatus>();
    for (const c of list) status.set(c.path, c.conflicted ? "conflicted" : c.unstaged === "untracked" ? "untracked"
      : c.staged === "added" ? "added" : c.unstaged === "deleted" || c.staged === "deleted" ? "deleted" : "modified");
    const op = await this.readOperation();
    batch(() => {
      this._status.set(status); this._changes.set(list); this._branch.set(branch ?? null); this._head.set(headOid ?? null);
      this._op.set(op); this._version.update((v) => v + 1);
    });
    return list;
  }

  // ---------- staging ----------
  private async entryFor(path: string): Promise<IndexEntry | undefined> {
    const st = await this.fs.stat(this.abs(path));
    if (!st || st.type === "dir") return undefined;
    const data = await this.fs.readFile(this.abs(path));
    const oid = await this.objects.write("blob", data);
    return { path, oid, mode: st.mode && st.mode & 0o111 ? MODE.exec : MODE.file, size: st.size, mtimeMs: st.mtimeMs, stage: 0 };
  }
  /** Stages paths ("." or a folder stages everything under it, deletions included). */
  async add(paths: string | string[]): Promise<void> {
    const want = (Array.isArray(paths) ? paths : [paths]).map((p) => p.replace(/^\/+|\/+$/g, ""));
    const all = want.includes(".") || want.includes("");
    const changes = await this.refresh();
    const index = await this.readIndex();
    const under = (p: string) => all || want.some((w) => p === w || p.startsWith(w + "/"));
    const map = new Map(index.map((e) => [e.path + "\0" + e.stage, e]));
    for (const c of changes) {
      if (!under(c.path)) continue;
      for (const s of [1, 2, 3]) map.delete(c.path + "\0" + s);
      const e = await this.entryFor(c.path);
      if (e) map.set(c.path + "\0" + 0, e); else map.delete(c.path + "\0" + 0);
    }
    await this.writeIndex([...map.values()]);
    await this.refresh();
  }
  /** Removes paths from the index and the folder (`git rm`); `cached` keeps the files. */
  async remove(paths: string[], o: { cached?: boolean | undefined } = {}): Promise<void> {
    const set = new Set(paths);
    await this.writeIndex((await this.readIndex()).filter((e) => !set.has(e.path)));
    if (!o.cached) for (const p of paths) await this.fs.rm(this.abs(p));
    await this.refresh();
  }
  /** Unstages paths: the index takes HEAD's version back (`git restore --staged`). */
  async unstage(paths: string[]): Promise<void> {
    const head = await this.flatTree(await this.headOid()), set = new Set(paths);
    const keep = (await this.readIndex()).filter((e) => !set.has(e.path));
    for (const p of paths) { const h = head.get(p); if (h) keep.push({ path: p, oid: h.oid, mode: h.mode, size: 0, mtimeMs: 0, stage: 0 }); }
    await this.writeIndex(keep);
    await this.refresh();
  }
  /** Throws away unstaged changes: tracked files go back to the index's version, untracked ones are deleted. */
  async discard(paths: string[]): Promise<void> {
    const index = new Map((await this.readIndex()).filter((e) => !e.stage).map((e) => [e.path, e]));
    for (const p of paths) {
      const e = index.get(p);
      if (e) { await this.writeWork(p, (await this.objects.read(e.oid)).data); const st = await this.fs.stat(this.abs(p)); if (st) { e.size = st.size; e.mtimeMs = st.mtimeMs; } }
      else await this.fs.rm(this.abs(p));
    }
    await this.writeIndex([...index.values()]);
    await this.refresh();
  }
  /** The text a path has in the index (stage 0), HEAD, a revision or the folder: what a diff view shows. */
  async readAt(path: string, where: "index" | "work" | string): Promise<Uint8Array | undefined> {
    if (where === "work") return tryRead(this.fs, this.abs(path));
    if (where === "index") { const e = (await this.readIndex()).find((x) => x.path === path && x.stage === 0); return e ? (await this.objects.read(e.oid)).data : undefined; }
    const oid = await this.resolve(where).catch(() => undefined);
    if (!oid) return undefined;
    const t = (await this.flatTree(oid)).get(path);
    return t ? (await this.objects.read(t.oid)).data : undefined;
  }
  /** Stages new content for one path (hunk staging writes the index's text with the picked hunks applied). */
  async stageContent(path: string, data: Uint8Array): Promise<void> {
    const oid = await this.objects.write("blob", data);
    const index = (await this.readIndex()).filter((e) => e.path !== path);
    index.push({ path, oid, mode: MODE.file, size: 0, mtimeMs: 0, stage: 0 });
    await this.writeIndex(index);
    await this.refresh();
  }
  /** Stages only some hunks of a file's unstaged change (`pick(i)` over the hunks of index → folder). */
  async stageHunks(path: string, pick: (i: number) => boolean): Promise<void> {
    const idx = text((await this.readAt(path, "index")) ?? new Uint8Array()), work = text((await this.readAt(path, "work")) ?? new Uint8Array());
    await this.stageContent(path, utf8(applyHunks(idx, work, pick)));
  }
  /** Unstages some hunks of a file's staged change (the hunks of HEAD → index; picked ones go back to HEAD's lines). */
  async unstageHunks(path: string, pick: (i: number) => boolean): Promise<void> {
    const head = text((await this.readAt(path, "HEAD")) ?? new Uint8Array()), idx = text((await this.readAt(path, "index")) ?? new Uint8Array());
    await this.stageContent(path, utf8(applyHunks(head, idx, (i) => !pick(i))));
  }

  // ---------- commit ----------
  /** Commits the index. `amend` replaces the last commit (same parents); `allowEmpty` commits with nothing staged. */
  async commit(o: { message: string; amend?: boolean | undefined; allowEmpty?: boolean | undefined; author?: Author | undefined }): Promise<string> {
    if (!o.message.trim()) throw new GitError("invalid", "A commit needs a message");
    const index = await this.readIndex();
    if (index.some((e) => e.stage)) throw new GitError("conflict", "Resolve the conflicts first", index.filter((e) => e.stage).map((e) => e.path));
    const tree = await this.writeTree(index);
    const head = await this.headOid(), op = await this.readOperation();
    let parents = head ? [head] : [];
    let author = await this.who(); const committer = author;
    if (o.author) author = { ...author, ...o.author };
    if (o.amend) {
      if (!head) throw new GitError("invalid", "Nothing to amend");
      const last = await this.objects.readCommit(head); parents = last.parents; if (!o.author) author = last.author;
    } else if (!o.allowEmpty && head && (await this.objects.readCommit(head)).tree === tree && op?.kind !== "merge")
      throw new GitError("nothing", "Nothing to commit");
    if (op?.kind === "merge" && op.head) parents.push(op.head);
    const message = o.message.endsWith("\n") ? o.message : o.message + "\n";
    const oid = await this.objects.write("commit", encodeCommit({ tree, parents, author, committer, message }));
    await this.moveHead(oid, `commit${o.amend ? " (amend)" : op?.kind === "merge" ? " (merge)" : head ? "" : " (initial)"}: ${message}`);
    if (op?.kind === "merge") await this.clearOperation();
    await this.refresh();
    return oid;
  }
  /** Points the current branch (or a detached HEAD) at an oid, with reflog lines. */
  private async moveHead(oid: string, message: string) {
    const who = await this.who().catch(() => ({ name: "march", email: "", timestamp: Math.floor(this.now() / 1000), timezoneOffset: 0 }));
    const target = await this.refs.headTarget(), old = await this.headOid();
    if (target) await this.refs.write(target, oid, { who, message, old });
    else await this.fs.writeFile(join(this.gitdir, "HEAD"), oid + "\n");
    await this.refs.appendLog("HEAD", old ?? "0".repeat(40), oid, who, message);
  }

  // ---------- history ----------
  /** Commits reachable from `ref` (default HEAD), newest first; `path` keeps those that changed it; `all` walks every branch. */
  async log(o: { ref?: string | undefined; limit?: number | undefined; path?: string | undefined; all?: boolean | undefined } = {}): Promise<LogEntry[]> {
    const starts: string[] = [];
    if (o.all) { for (const pre of ["refs/heads/", "refs/remotes/", "refs/tags/"]) for (const v of (await this.refs.list(pre)).values()) starts.push(v); const h = await this.headOid(); if (h) starts.push(h); }
    else { const s = await this.resolve(o.ref ?? "HEAD").catch(() => undefined); if (s) starts.push(s); }
    const decorations = await this.decorations();
    const seen = new Set<string>(), queue: { oid: string; c: Commit }[] = [], out: LogEntry[] = [];
    const push = async (oid: string) => {
      if (seen.has(oid)) return; seen.add(oid);
      const c = await this.objects.readCommit(oid).catch(() => undefined);
      if (c) queue.push({ oid, c });
    };
    for (const s of starts) await push(s);
    const limit = o.limit ?? Infinity;
    while (queue.length && out.length < limit) {
      queue.sort((a, b) => b.c.committer.timestamp - a.c.committer.timestamp);
      const { oid, c } = queue.shift()!;
      if (!o.path || (await this.touches(c, o.path))) out.push({ oid, commit: c, refs: decorations.get(oid) ?? [] });
      for (const p of c.parents) await push(p);
    }
    return out;
  }
  private async touches(c: Commit, path: string): Promise<boolean> {
    const at = async (tree: string | undefined) => (tree ? (await this.flatTree(tree)).get(path)?.oid : undefined);
    const mine = await at(c.tree);
    if (!c.parents.length) return !!mine;
    return (await Promise.all(c.parents.map(async (p) => at((await this.objects.readCommit(p)).tree)))).every((x) => x !== mine);
  }
  /** oid → ref names pointing at it ("HEAD -> main", "origin/main", "tag: v1"). */
  async decorations(): Promise<Map<string, string[]>> {
    const m = new Map<string, string[]>(), add = (oid: string, n: string) => (m.get(oid) ?? (m.set(oid, []), m.get(oid)!)).push(n);
    const branch = await this.currentBranch(), head = await this.headOid();
    for (const [n, o] of await this.refs.list("refs/heads/")) add(o, n.slice(11) === branch ? `HEAD -> ${branch}` : n.slice(11));
    if (!branch && head) add(head, "HEAD");
    for (const [n, o] of await this.refs.list("refs/remotes/")) if (!n.endsWith("/HEAD")) add(o, n.slice(13));
    for (const [n, o] of await this.refs.list("refs/tags/")) add(await this.resolveName(n).catch(() => o), `tag: ${n.slice(10)}`);
    return m;
  }
  /** Commits in `a` that are not in `b` (ahead/behind counts, "commits to push"). */
  async only(a: string, b: string): Promise<string[]> {
    const inB = await this.ancestors(b), out: string[] = [], seen = new Set<string>(), stack = [a];
    while (stack.length) {
      const o = stack.pop()!; if (seen.has(o) || inB.has(o)) continue; seen.add(o); out.push(o);
      const c = await this.objects.readCommit(o).catch(() => undefined); if (c) stack.push(...c.parents);
    }
    return out;
  }
  async ancestors(oid: string | undefined, limit = 100000): Promise<Set<string>> {
    const seen = new Set<string>(); if (!oid) return seen;
    const stack = [oid];
    while (stack.length && seen.size < limit) {
      const o = stack.pop()!; if (seen.has(o)) continue; seen.add(o);
      const c = await this.objects.readCommit(o).catch(() => undefined); if (c) stack.push(...c.parents);
    }
    return seen;
  }
  /** The best common ancestor of two commits (the merge base). */
  async mergeBase(a: string, b: string): Promise<string | undefined> {
    const A = await this.ancestors(a), queue = [b], seen = new Set<string>(), found: string[] = [];
    while (queue.length) {
      const o = queue.shift()!; if (seen.has(o)) continue; seen.add(o);
      if (A.has(o)) { found.push(o); continue; }
      const c = await this.objects.readCommit(o).catch(() => undefined); if (c) queue.push(...c.parents);
    }
    // drop candidates that are ancestors of another candidate
    for (const f of found) { let best = true; for (const g of found) if (g !== f && (await this.ancestors(g)).has(f)) { best = false; break; } if (best) return f; }
    return found[0];
  }

  // ---------- branches and tags ----------
  async branches(): Promise<BranchInfo[]> {
    const cur = await this.currentBranch(), c = await this.config(), out: BranchInfo[] = [];
    for (const [n, oid] of await this.refs.list("refs/heads/")) {
      const name = n.slice(11), remote = c.get(`branch.${name}.remote`), merge = c.get(`branch.${name}.merge`);
      const upstream = remote && merge ? `${remote}/${merge.replace(/^refs\/heads\//, "")}` : undefined;
      const b: BranchInfo = { name, oid, current: name === cur, upstream };
      if (upstream) { const u = await this.refs.resolve(`refs/remotes/${upstream}`); if (u) { b.ahead = (await this.only(oid, u)).length; b.behind = (await this.only(u, oid)).length; } }
      out.push(b);
    }
    for (const [n, oid] of await this.refs.list("refs/remotes/")) if (!n.endsWith("/HEAD")) { const s = n.slice(13); out.push({ name: s, oid, current: false, remote: s.split("/")[0] }); }
    return out.sort((a, b) => Number(!!a.remote) - Number(!!b.remote) || (a.name < b.name ? -1 : 1));
  }
  async createBranch(name: string, o: { start?: string | undefined; checkout?: boolean | undefined; force?: boolean | undefined } = {}): Promise<void> {
    if (!/^(?!\/|.*\/\/|.*\.\.|.*\.lock$|.*[ ~^:?*[\\])[^\0-\x1f\x7f]+(?<![/.])$/.test(name)) throw new GitError("invalid", `"${name}" is not a valid branch name`);
    if (!o.force && (await this.refs.raw(`refs/heads/${name}`))) throw new GitError("exists", `Branch ${name} already exists`);
    const oid = await this.resolve(o.start ?? "HEAD");
    await this.refs.write(`refs/heads/${name}`, oid, { who: await this.who().catch(() => this.anon()), message: `branch: Created from ${o.start ?? "HEAD"}` });
    if (o.checkout) await this.checkout(name); else await this.refresh();
  }
  private anon(): Person { return { name: "march", email: "", timestamp: Math.floor(this.now() / 1000), timezoneOffset: 0 }; }
  async deleteBranch(name: string, o: { force?: boolean | undefined } = {}): Promise<void> {
    if (name === (await this.currentBranch())) throw new GitError("invalid", "You cannot delete the branch you are on");
    const oid = await this.refs.resolve(`refs/heads/${name}`); if (!oid) throw new GitError("notfound", `No branch ${name}`);
    if (!o.force) { const head = await this.headOid(); if (head && !(await this.ancestors(head)).has(oid)) throw new GitError("state", `${name} is not merged; delete it anyway with force`); }
    await this.refs.remove(`refs/heads/${name}`);
    const c = await this.config(); c.removeSection("branch", name); await this.saveConfig(c);
    await this.refresh();
  }
  async renameBranch(from: string, to: string): Promise<void> {
    await this.createBranch(to, { start: `refs/heads/${from}` });
    const cur = (await this.currentBranch()) === from;
    if (cur) await this.refs.writeSymbolic("HEAD", `refs/heads/${to}`);
    await this.refs.remove(`refs/heads/${from}`);
    await this.refresh();
  }
  async setUpstream(branch: string, remote: string, remoteBranch = branch): Promise<void> {
    const c = await this.config(); c.set(`branch.${branch}.remote`, remote); c.set(`branch.${branch}.merge`, `refs/heads/${remoteBranch}`); await this.saveConfig(c);
  }
  async tags(): Promise<{ name: string; oid: string; target: string; message?: string | undefined }[]> {
    const out = [];
    for (const [n, oid] of await this.refs.list("refs/tags/")) {
      const o = await this.objects.read(oid).catch(() => undefined);
      const t = o?.type === "tag" ? decodeTag(o.data) : undefined;
      out.push({ name: n.slice(10), oid, target: t ? await this.resolveName(n) : oid, message: t?.message.trim() });
    }
    return out.sort((a, b) => (a.name < b.name ? -1 : 1));
  }
  /** A lightweight tag, or an annotated one with `message`. */
  async createTag(name: string, o: { ref?: string | undefined; message?: string | undefined; force?: boolean | undefined } = {}): Promise<void> {
    if (!o.force && (await this.refs.raw(`refs/tags/${name}`))) throw new GitError("exists", `Tag ${name} already exists`);
    let oid = await this.resolve(o.ref ?? "HEAD");
    if (o.message) oid = await this.objects.write("tag", encodeTag({ object: oid, type: "commit", tag: name, tagger: await this.who(), message: o.message.endsWith("\n") ? o.message : o.message + "\n" }));
    await this.refs.write(`refs/tags/${name}`, oid);
    this._version.update((v) => v + 1);
  }
  async deleteTag(name: string): Promise<void> { await this.refs.remove(`refs/tags/${name}`); this._version.update((v) => v + 1); }

  // ---------- checkout ----------
  private async writeWork(path: string, data: Uint8Array) { await this.fs.mkdir(dirname(this.abs(path))); await this.fs.writeFile(this.abs(path), data); }
  /**
   * Moves the folder and index to another tree. Only files that differ are written. Local changes to files the move
   * touches stop it (GitError "dirty") unless `force`; other local changes are carried over.
   */
  private async moveTo(target: string | undefined, o: { force?: boolean | undefined } = {}) {
    const changes = await this.refresh();
    const cur = await this.flatTree(await this.headOid()), next = await this.flatTree(target);
    const touched = new Set<string>();
    for (const [p, e] of next) { const c = cur.get(p); if (!c || c.oid !== e.oid || c.mode !== e.mode) touched.add(p); }
    for (const p of cur.keys()) if (!next.has(p)) touched.add(p);
    if (!o.force) {
      const blocked = changes.filter((c) => touched.has(c.path) && (c.staged || c.unstaged === "modified" || c.unstaged === "deleted" || c.conflicted || (c.unstaged === "untracked" && next.has(c.path))));
      if (blocked.length) throw new GitError("dirty", "Commit or stash your changes to these files first", blocked.map((c) => c.path));
    }
    const index = new Map((await this.readIndex()).filter((e) => !e.stage).map((e) => [e.path, e]));
    for (const p of touched) {
      const e = next.get(p);
      if (!e) { await this.fs.rm(this.abs(p)); index.delete(p); await this.pruneEmpty(p); continue; }
      await this.writeWork(p, (await this.objects.read(e.oid)).data);
      const st = await this.fs.stat(this.abs(p));
      index.set(p, { path: p, oid: e.oid, mode: e.mode, size: st?.size ?? 0, mtimeMs: st?.mtimeMs ?? 0, stage: 0 });
    }
    if (o.force) {
      // a forced move also drops staged and unstaged changes of tracked files
      for (const c of changes) if (c.unstaged !== "untracked" && !touched.has(c.path)) {
        const e = next.get(c.path);
        if (e) { await this.writeWork(c.path, (await this.objects.read(e.oid)).data); const st = await this.fs.stat(this.abs(c.path)); index.set(c.path, { path: c.path, oid: e.oid, mode: e.mode, size: st?.size ?? 0, mtimeMs: st?.mtimeMs ?? 0, stage: 0 }); }
        else { index.delete(c.path); await this.fs.rm(this.abs(c.path)); }
      }
    }
    await this.writeIndex([...index.values()]);
  }
  private async pruneEmpty(path: string) {
    for (let d = dirname(path); d !== "/" && d !== "." && d; d = dirname(d)) {
      const abs = this.abs(d);
      try { if ((await this.fs.readdir(abs)).length) break; await this.fs.rm(abs, { recursive: true }); } catch { break; }
      if (!d.includes("/")) break;
    }
  }
  /** Switches to a branch, tag or commit (detached); `create` makes the branch first; a remote branch makes a tracking branch. */
  async checkout(ref: string, o: { create?: boolean | undefined; force?: boolean | undefined } = {}): Promise<void> {
    if (o.create) { await this.createBranch(ref); }
    let branch = (await this.refs.raw(`refs/heads/${ref}`)) ? ref : undefined;
    if (!branch && (await this.refs.raw(`refs/remotes/${ref}`)) && ref.includes("/")) {
      // "origin/feature" → a local "feature" tracking it
      const [remote, ...rest] = ref.split("/"), name = rest.join("/");
      if (!(await this.refs.raw(`refs/heads/${name}`))) { await this.createBranch(name, { start: `refs/remotes/${ref}` }); await this.setUpstream(name, remote!); }
      branch = name;
    }
    const target = await this.resolve(branch ? `refs/heads/${branch}` : ref);
    const from = (await this.currentBranch()) ?? (await this.headOid())?.slice(0, 7) ?? "";
    await this.moveTo(target, o);
    const old = await this.headOid();
    if (branch) await this.refs.writeSymbolic("HEAD", `refs/heads/${branch}`); else await this.fs.writeFile(join(this.gitdir, "HEAD"), target + "\n");
    await this.refs.appendLog("HEAD", old ?? "0".repeat(40), target, await this.who().catch(() => this.anon()), `checkout: moving from ${from} to ${branch ?? ref}`);
    await this.refresh();
  }
  /** `git reset`: soft (only the ref), mixed (ref + index) or hard (ref + index + folder). */
  async reset(ref: string, mode: "soft" | "mixed" | "hard" = "mixed"): Promise<void> {
    const oid = await this.resolve(ref);
    if (mode === "hard") await this.moveTo(oid, { force: true });
    else if (mode === "mixed") {
      const t = await this.flatTree(oid);
      await this.writeIndex([...t].map(([path, e]) => ({ path, oid: e.oid, mode: e.mode, size: 0, mtimeMs: 0, stage: 0 })));
    }
    await this.moveHead(oid, `reset: moving to ${ref}`);
    await this.refresh();
  }

  // ---------- merge ----------
  /**
   * Three-way merge of trees into the folder and index. Text conflicts get markers in the file and stages 1/2/3 in the
   * index; binary or delete/modify conflicts keep "ours" in the folder and the three stages in the index.
   */
  private async mergeTrees(base: string | undefined, ours: string, theirs: string, labels: { ours: string; theirs: string }): Promise<string[]> {
    const B = await this.flatTree(base), O = await this.flatTree(ours), T = await this.flatTree(theirs);
    const paths = new Set([...B.keys(), ...O.keys(), ...T.keys()]);
    const index = new Map((await this.readIndex()).filter((e) => !e.stage).map((e) => [e.path, e]));
    const conflicts: string[] = [];
    const put = async (p: string, e: { oid: string; mode: number } | undefined) => {
      if (!e) { if (O.has(p)) { await this.fs.rm(this.abs(p)); await this.pruneEmpty(p); } index.delete(p); return; }
      if (O.get(p)?.oid !== e.oid) await this.writeWork(p, (await this.objects.read(e.oid)).data);
      const st = await this.fs.stat(this.abs(p));
      index.set(p, { path: p, oid: e.oid, mode: e.mode, size: st?.size ?? 0, mtimeMs: st?.mtimeMs ?? 0, stage: 0 });
    };
    const stages: IndexEntry[] = [];
    for (const p of paths) {
      const b = B.get(p), o = O.get(p), t = T.get(p);
      if (o?.oid === t?.oid) continue;                       // same on both sides
      if (b?.oid === o?.oid) { await put(p, t); continue; }   // only theirs changed
      if (b?.oid === t?.oid) continue;                       // only ours changed
      // both changed
      if (o && t) {
        const od = (await this.objects.read(o.oid)).data, td = (await this.objects.read(t.oid)).data;
        const bd = b ? (await this.objects.read(b.oid)).data : new Uint8Array();
        if (!isBinary(od) && !isBinary(td) && !isBinary(bd)) {
          const r = merge3(text(bd), text(od), text(td), labels);
          const data = utf8(r.text);
          if (!r.conflicts) { await put(p, { oid: await this.objects.write("blob", data), mode: o.mode }); continue; }
          await this.writeWork(p, data);
        }
      }
      conflicts.push(p); index.delete(p);
      if (b) stages.push({ path: p, oid: b.oid, mode: b.mode, size: 0, mtimeMs: 0, stage: 1 });
      if (o) stages.push({ path: p, oid: o.oid, mode: o.mode, size: 0, mtimeMs: 0, stage: 2 });
      if (t) { stages.push({ path: p, oid: t.oid, mode: t.mode, size: 0, mtimeMs: 0, stage: 3 }); if (!o) await this.writeWork(p, (await this.objects.read(t.oid)).data); }
    }
    await this.writeIndex([...index.values(), ...stages]);
    return conflicts;
  }
  /** Merges a branch / ref into the current branch: fast-forward when possible, else a merge commit (or conflicts to resolve). */
  async merge(ref: string, o: { message?: string | undefined; noFastForward?: boolean | undefined } = {}): Promise<MergeOutcome> {
    const theirs = await this.resolve(ref), ours = await this.headOid();
    if (!ours) { await this.moveTo(theirs); await this.moveHead(theirs, `merge ${ref}: Fast-forward`); await this.refresh(); return { kind: "fast-forward", oid: theirs }; }
    const changes = await this.refresh();
    if (changes.some((c) => c.staged || c.conflicted)) throw new GitError("dirty", "Commit or stash your staged changes before merging");
    if ((await this.ancestors(ours)).has(theirs)) return { kind: "up-to-date" };
    const base = await this.mergeBase(ours, theirs);
    if (base === ours && !o.noFastForward) {
      await this.moveTo(theirs); await this.moveHead(theirs, `merge ${ref}: Fast-forward`); await this.refresh();
      return { kind: "fast-forward", oid: theirs };
    }
    const dirty = changes.filter((c) => c.unstaged === "modified" || c.unstaged === "deleted").map((c) => c.path);
    const touchedByThem = await this.diffPaths(base, theirs);
    const clash = dirty.filter((p) => touchedByThem.has(p));
    if (clash.length) throw new GitError("dirty", "Commit or stash your changes to these files first", clash);
    const message = o.message ?? `Merge ${ref.startsWith("refs/remotes/") ? "remote-tracking branch '" + ref.slice(13) + "'" : "branch '" + ref.replace(/^refs\/heads\//, "") + "'"}`;
    const conflicts = await this.mergeTrees(base, ours, theirs, { ours: "HEAD", theirs: ref.replace(/^refs\/(heads|remotes)\//, "") });
    await this.saveOperation({ kind: "merge", head: theirs, message });
    if (conflicts.length) { await this.refresh(); return { kind: "conflicts", conflicts }; }
    const oid = await this.commit({ message, allowEmpty: true });
    return { kind: "merged", oid };
  }
  private async diffPaths(a: string | undefined, b: string): Promise<Set<string>> {
    const A = await this.flatTree(a), B = await this.flatTree(b), out = new Set<string>();
    for (const [p, e] of B) if (A.get(p)?.oid !== e.oid) out.add(p);
    for (const p of A.keys()) if (!B.has(p)) out.add(p);
    return out;
  }
  /** Marks a conflicted file resolved with the folder's current content (`git add` after editing the markers). */
  async markResolved(path: string): Promise<void> { await this.add(path); }
  /** Resolves a conflict by taking one side whole. */
  async resolveWith(path: string, side: "ours" | "theirs"): Promise<void> {
    const e = (await this.readIndex()).find((x) => x.path === path && x.stage === (side === "ours" ? 2 : 3));
    if (e) await this.writeWork(path, (await this.objects.read(e.oid)).data); else await this.fs.rm(this.abs(path));
    await this.add(path);
  }
  /** Gives up a stopped merge / cherry-pick / rebase: back to where it started. */
  async abort(): Promise<void> {
    const op = await this.readOperation();
    if (!op) throw new GitError("state", "Nothing to abort");
    if (op.kind === "rebase" && op.head) {
      const [ref, oid] = op.head.split(" ");
      await this.moveTo(oid, { force: true });
      if (ref!.startsWith("refs/")) { await this.refs.write(ref!, oid!); await this.refs.writeSymbolic("HEAD", ref!); } else await this.fs.writeFile(join(this.gitdir, "HEAD"), oid + "\n");
    } else await this.moveTo(await this.headOid(), { force: true });
    await this.clearOperation();
    await this.refresh();
  }
  private opPath = () => join(this.gitdir, "march-operation.json");
  private async readOperation(): Promise<OperationState> {
    const b = await tryRead(this.fs, this.opPath()); if (!b) return null;
    try { return JSON.parse(text(b)); } catch { return null; }
  }
  private async saveOperation(op: NonNullable<OperationState>) {
    await this.fs.writeFile(this.opPath(), JSON.stringify(op));
    // desktop git sees a merge in progress too
    if (op.kind === "merge" && op.head) { await this.fs.writeFile(join(this.gitdir, "MERGE_HEAD"), op.head + "\n"); await this.fs.writeFile(join(this.gitdir, "MERGE_MSG"), (op.message ?? "") + "\n"); }
  }
  private async clearOperation() { for (const f of ["march-operation.json", "MERGE_HEAD", "MERGE_MSG", "CHERRY_PICK_HEAD"]) await this.fs.rm(join(this.gitdir, f)); this._op.set(null); }

  // ---------- cherry-pick and rebase ----------
  private async pickOnto(oid: string, ours: string): Promise<string[]> {
    const c = await this.objects.readCommit(oid);
    return this.mergeTrees(c.parents[0], ours, oid, { ours: "HEAD", theirs: `${oid.slice(0, 7)} (${c.message.split("\n")[0]})` });
  }
  /** Applies one commit's change on top of HEAD as a new commit. */
  async cherryPick(rev: string): Promise<MergeOutcome> {
    const oid = await this.resolve(rev), head = await this.headOid();
    if (!head) throw new GitError("state", "Cherry-pick needs a commit to start from");
    const c = await this.objects.readCommit(oid);
    const conflicts = await this.pickOnto(oid, head);
    if (conflicts.length) { await this.saveOperation({ kind: "cherry-pick", head: oid, message: c.message }); await this.refresh(); return { kind: "conflicts", conflicts }; }
    const n = await this.commit({ message: c.message, author: { name: c.author.name, email: c.author.email }, allowEmpty: true });
    return { kind: "merged", oid: n };
  }
  /** Rebases the current branch onto `onto` (linear: merges in the range are flattened). Stops on a conflict: `continue` / `abort`. */
  async rebase(onto: string): Promise<MergeOutcome> {
    const target = await this.resolve(onto), head = await this.headOid(), ref = await this.refs.headTarget();
    if (!head) throw new GitError("state", "Nothing to rebase");
    const changes = await this.refresh();
    if (changes.some((c) => c.staged || c.unstaged === "modified" || c.unstaged === "deleted")) throw new GitError("dirty", "Commit or stash your changes before rebasing");
    const base = await this.mergeBase(head, target);
    if (base === head) { await this.moveTo(target); await this.moveHead(target, `rebase: fast-forward to ${onto}`); await this.refresh(); return { kind: "fast-forward", oid: target }; }
    if (base === target || (await this.ancestors(head)).has(target)) return { kind: "up-to-date" };
    const mine = (await this.only(head, target)).reverse();
    // oldest first, by first-parent order
    const set = new Set(mine), todo: string[] = [];
    for (let o: string | undefined = head; o && set.has(o);) {
      const c: Commit = await this.objects.readCommit(o);
      if (c.parents.length < 2) todo.unshift(o);   // merge commits are flattened away
      o = c.parents[0];
    }
    await this.moveTo(target, { force: true });
    await this.fs.writeFile(join(this.gitdir, "HEAD"), target + "\n");
    await this.saveOperation({ kind: "rebase", head: `${ref ?? "detached"} ${head}`, onto: target, todo });
    return this.rebaseContinue();
  }
  /** Goes on with a stopped rebase / cherry-pick / merge after the conflicts are resolved (and staged). */
  async continue(): Promise<MergeOutcome> {
    const op = await this.readOperation();
    if (!op) throw new GitError("state", "Nothing to continue");
    if (op.kind === "rebase") return this.rebaseContinue();
    const oid = await this.commit({ message: op.message ?? "Merge", allowEmpty: true });
    await this.clearOperation(); await this.refresh();
    return { kind: "merged", oid };
  }
  private async rebaseContinue(): Promise<MergeOutcome> {
    const op = (await this.readOperation())!;
    const index = await this.readIndex();
    if (index.some((e) => e.stage)) throw new GitError("conflict", "Resolve the conflicts first", [...new Set(index.filter((e) => e.stage).map((e) => e.path))]);
    // a stopped pick whose conflicts are resolved: commit it first
    if (op.message !== undefined && op.todo?.length) {
      const cur = op.todo.shift()!, c = await this.objects.readCommit(cur);
      await this.commitRaw(c, await this.writeTree(index));
      op.message = undefined;
    }
    while (op.todo?.length) {
      const cur = op.todo[0], c = await this.objects.readCommit(cur!);
      const conflicts = await this.pickOnto(cur!, (await this.headOid())!);
      if (conflicts.length) { op.message = c.message; await this.saveOperation(op); await this.refresh(); return { kind: "conflicts", conflicts }; }
      op.todo.shift();
      await this.commitRaw(c, await this.writeTree(await this.readIndex()));
      await this.saveOperation(op);
    }
    const [ref] = op.head!.split(" "), last = (await this.headOid())!;
    if (ref!.startsWith("refs/")) { await this.refs.write(ref!, last, { who: await this.who().catch(() => this.anon()), message: `rebase: finished onto ${op.onto}` }); await this.refs.writeSymbolic("HEAD", ref!); }
    await this.clearOperation(); await this.refresh();
    return { kind: "merged", oid: last };
  }
  private async commitRaw(orig: Commit, tree: string) {
    const head = (await this.headOid())!;
    if ((await this.objects.readCommit(head)).tree === tree) return;   // already applied upstream: drop it
    const oid = await this.objects.write("commit", encodeCommit({ ...orig, tree, parents: [head], committer: await this.who().catch(() => orig.committer) }));
    await this.fs.writeFile(join(this.gitdir, "HEAD"), oid + "\n");
  }

  // ---------- stash ----------
  /** Saves staged and unstaged changes (and untracked files with `includeUntracked`) and cleans the folder. */
  async stash(o: { message?: string | undefined; includeUntracked?: boolean | undefined } = {}): Promise<string> {
    const head = await this.headOid(); if (!head) throw new GitError("state", "Stash needs a first commit");
    const changes = await this.refresh();
    const tracked = changes.filter((c) => c.staged || c.unstaged === "modified" || c.unstaged === "deleted");
    const untracked = o.includeUntracked ? changes.filter((c) => c.unstaged === "untracked") : [];
    if (!tracked.length && !untracked.length) throw new GitError("nothing", "No local changes to save");
    const who = await this.who(), index = await this.readIndex(), branch = (await this.currentBranch()) ?? "(no branch)";
    const hc = await this.objects.readCommit(head), subject = `${head.slice(0, 7)} ${hc.message.split("\n")[0]}`;
    const iTree = await this.writeTree(index.filter((e) => !e.stage));
    const iOid = await this.objects.write("commit", encodeCommit({ tree: iTree, parents: [head], author: who, committer: who, message: `index on ${branch}: ${subject}\n` }));
    const work = new Map((await this.flatTree(iTree)));
    for (const c of tracked) { if (c.unstaged === "deleted") work.delete(c.path); else { const d = await tryRead(this.fs, this.abs(c.path)); if (d) work.set(c.path, { oid: await this.objects.write("blob", d), mode: work.get(c.path)?.mode ?? MODE.file }); } }
    const wTree = await this.writeTree([...work].map(([path, e]) => ({ path, ...e })));
    const parents = [head, iOid];
    if (untracked.length) {
      const u: { path: string; oid: string; mode: number }[] = [];
      for (const c of untracked) { const d = await tryRead(this.fs, this.abs(c.path)); if (d) u.push({ path: c.path, oid: await this.objects.write("blob", d), mode: MODE.file }); }
      parents.push(await this.objects.write("commit", encodeCommit({ tree: await this.writeTree(u), parents: [], author: who, committer: who, message: `untracked files on ${branch}: ${subject}\n` })));
    }
    const msg = o.message ? `On ${branch}: ${o.message}` : `WIP on ${branch}: ${subject}`;
    const oid = await this.objects.write("commit", encodeCommit({ tree: wTree, parents, author: who, committer: who, message: msg + "\n" }));
    const old = await this.refs.resolve("refs/stash");
    await this.refs.write("refs/stash", oid, { who, message: msg, old });
    await this.moveTo(head, { force: true });
    for (const c of untracked) { await this.fs.rm(this.abs(c.path)); await this.pruneEmpty(c.path); }
    await this.refresh();
    return oid;
  }
  async stashList(): Promise<StashEntry[]> {
    return (await this.refs.readLog("refs/stash")).reverse().map((r, index) => ({ index, oid: r.oid, message: r.message }));
  }
  /** Applies a stash entry on top of the folder (a three-way merge, so it works after new commits too). */
  async stashApply(i = 0, o: { index?: boolean | undefined } = {}): Promise<MergeOutcome> {
    const e = (await this.stashList())[i]; if (!e) throw new GitError("notfound", `No stash entry ${i}`);
    const head = await this.headOid(); if (!head) throw new GitError("state", "Nothing to apply onto");
    const w = await this.objects.readCommit(e.oid);
    const changes = await this.refresh();
    const touched = await this.diffPaths(w.parents[0], e.oid);
    const clash = changes.filter((c) => touched.has(c.path) && (c.staged || c.unstaged === "modified" || c.unstaged === "deleted")).map((c) => c.path);
    if (clash.length) throw new GitError("dirty", "Commit or stash your changes to these files first", clash);
    const conflicts = await this.mergeTrees(w.parents[0], head, e.oid, { ours: "Updated upstream", theirs: "Stashed changes" });
    if (!o.index && !conflicts.length) {
      // like `git stash apply`: the changes come back unstaged
      const hTree = await this.flatTree(head), keep = (await this.readIndex()).filter((x) => !x.stage);
      const cur = new Map(keep.map((x) => [x.path, x]));
      for (const p of touched) { const h = hTree.get(p); if (h) cur.set(p, { path: p, oid: h.oid, mode: h.mode, size: 0, mtimeMs: 0, stage: 0 }); else cur.delete(p); }
      await this.writeIndex([...cur.values()]);
    }
    if (w.parents[2]) for (const [p, t] of await this.flatTree(w.parents[2])) if (!(await this.fs.stat(this.abs(p)))) await this.writeWork(p, (await this.objects.read(t.oid)).data);
    await this.refresh();
    return conflicts.length ? { kind: "conflicts", conflicts } : { kind: "merged" };
  }
  async stashDrop(i = 0): Promise<void> {
    const rows = await this.refs.rawLog("refs/stash"), at = rows.length - 1 - i;
    if (at < 0) throw new GitError("notfound", `No stash entry ${i}`);
    rows.splice(at, 1);
    if (!rows.length) { await this.refs.remove("refs/stash"); }
    else {
      await this.refs.writeLog("refs/stash", rows.map((line) => ({ old: "", oid: "", line })));
      await this.refs.write("refs/stash", rows[rows.length - 1]!.split(" ")[1]!);
    }
    this._version.update((v) => v + 1);
  }
  async stashPop(i = 0): Promise<MergeOutcome> { const r = await this.stashApply(i); if (r.kind !== "conflicts") await this.stashDrop(i); return r; }

  // ---------- blame ----------
  /** Who last changed each line of a file (following the first parent; lines moved within the file keep their commit). */
  async blame(path: string, o: { ref?: string | undefined } = {}): Promise<BlameLine[]> {
    let oid = await this.resolve(o.ref ?? "HEAD");
    const blob = async (c: Commit) => { const e = (await this.flatTree(c.tree)).get(path); return e ? text((await this.objects.read(e.oid)).data) : undefined; };
    let c = await this.objects.readCommit(oid), cur = await blob(c);
    if (cur === undefined) throw new GitError("notfound", `${path} is not in ${o.ref ?? "HEAD"}`);
    const lines = splitLines(cur), result: (BlameLine | undefined)[] = new Array(lines.length);
    let map = lines.map((_, i) => i);   // line in the current revision → final line
    for (;;) {
      const parent = c.parents[0];
      const pc = parent ? await this.objects.readCommit(parent) : undefined, prev = pc ? await blob(pc) : undefined;
      const curLines = splitLines(cur!);
      const nextMap: number[] = [];
      if (prev === undefined) { for (let i = 0; i < curLines.length; i++) if (map[i]! >= 0) result[map[i]!] ??= this.blameLine(map[i]!, lines[map[i]!]!, oid, c, i); break; }
      const pl = splitLines(prev), kept = new Set<number>();
      for (const e of diffLines(pl, curLines)) if (e.op === "=") { nextMap[e.a] = map[e.b]!; kept.add(e.b); }
      for (let i = 0; i < curLines.length; i++) if (!kept.has(i) && map[i]! >= 0) result[map[i]!] ??= this.blameLine(map[i]!, lines[map[i]!]!, oid, c, i);
      map = Array.from({ length: pl.length }, (_, i) => nextMap[i] ?? -1);
      if (!map.some((x) => x >= 0)) break;
      oid = parent!; c = pc!; cur = prev;
    }
    return result.map((r, i) => r ?? this.blameLine(i, lines[i]!, oid, c, i));
  }
  private blameLine(line: number, t: string, oid: string, c: Commit, orig: number): BlameLine {
    return { line: line + 1, text: t.replace(/\n$/, ""), oid, author: c.author, summary: c.message.split("\n")[0] ?? "", origLine: orig + 1 };
  }

  // ---------- remotes ----------
  async remotes(): Promise<{ name: string; url: string }[]> {
    const c = await this.config();
    return c.subsections("remote").map((name) => ({ name, url: c.get(`remote.${name}.url`) ?? "" }));
  }
  async addRemote(name: string, url: string): Promise<void> {
    const c = await this.config();
    if (c.get(`remote.${name}.url`)) throw new GitError("exists", `Remote ${name} already exists`);
    c.set(`remote.${name}.url`, url); c.set(`remote.${name}.fetch`, `+refs/heads/*:refs/remotes/${name}/*`);
    await this.saveConfig(c);
  }
  async removeRemote(name: string): Promise<void> {
    const c = await this.config(); c.removeSection("remote", name); await this.saveConfig(c);
    for (const r of (await this.refs.list(`refs/remotes/${name}/`)).keys()) await this.refs.remove(r);
    await this.refs.remove(`refs/remotes/${name}/HEAD`);
    this._version.update((v) => v + 1);
  }
  async setRemoteUrl(name: string, url: string): Promise<void> { await this.setConfig(`remote.${name}.url`, url); }

  /** Diff summary between two revisions (or a revision and the index / folder): which paths changed and how. */
  async changedFiles(a: string | undefined, b: string): Promise<{ path: string; kind: "added" | "modified" | "deleted" }[]> {
    const A = await this.flatTree(a ? await this.resolve(a) : undefined), B = await this.flatTree(await this.resolve(b)), out: { path: string; kind: "added" | "modified" | "deleted" }[] = [];
    for (const [p, e] of B) { const x = A.get(p); if (!x) out.push({ path: p, kind: "added" }); else if (x.oid !== e.oid) out.push({ path: p, kind: "modified" }); }
    for (const p of A.keys()) if (!B.has(p)) out.push({ path: p, kind: "deleted" });
    return out.sort((x, y) => (x.path < y.path ? -1 : 1));
  }
  /** Writes an object the caller made (tools, tests). */
  writeObject(type: ObjectType, data: Uint8Array): Promise<string> { return this.objects.write(type, data); }
  /** True when the two byte arrays are the same file content. */
  static same = equal;
}

/** Makes a new repository in `dir` (an empty .git with HEAD on `defaultBranch`). */
export async function initRepo(fs: FileSystem, o: RepoOptions & { defaultBranch?: string | undefined } = {}): Promise<Repo> {
  const dir = o.dir ?? "/", gitdir = join(dir, ".git");
  if (await fs.stat(join(gitdir, "HEAD"))) throw new GitError("exists", "There is a repository here already");
  for (const d of ["objects/info", "objects/pack", "refs/heads", "refs/tags", "info"]) await fs.mkdir(join(gitdir, d));
  await fs.writeFile(join(gitdir, "HEAD"), `ref: refs/heads/${o.defaultBranch ?? "main"}\n`);
  await fs.writeFile(join(gitdir, "config"), "[core]\n\trepositoryformatversion = 0\n\tfilemode = false\n\tbare = false\n\tlogallrefupdates = true\n");
  await fs.writeFile(join(gitdir, "description"), "Unnamed repository; edit this file 'description' to name the repository.\n");
  await fs.writeFile(join(gitdir, "info/exclude"), "# git ls-files --others --exclude-from=.git/info/exclude\n");
  const r = new Repo(fs, dir, o);
  await r.refresh();
  return r;
}

/** Opens the repository in `dir` (its `.git` folder must exist; `findRepo` looks upwards). */
export async function openRepo(fs: FileSystem, o: RepoOptions = {}): Promise<Repo> {
  const dir = o.dir ?? "/";
  if (!(await fs.stat(join(dir, ".git/HEAD")))) throw new GitError("notfound", `No git repository in ${dir}`);
  const r = new Repo(fs, dir, o);
  await r.refresh();
  return r;
}

/** The folder of the repository that holds `path` (looking upwards), or undefined. */
export async function findRepo(fs: FileSystem, path = "/"): Promise<string | undefined> {
  for (let d = path; ; d = dirname(d)) {
    if (await fs.stat(join(d, ".git/HEAD"))) return d;
    if (d === "/") return undefined;
  }
}
