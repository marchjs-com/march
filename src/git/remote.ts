// march/git — talking to a remote over git's smart HTTP protocol (v1, stateless): list refs, clone, fetch, pull, push.
// A browser page cannot call github.com's git endpoints directly (no CORS), so `corsProxy` routes them through a proxy
// that only forwards git's own endpoints (tools/git-proxy). Credentials come from a callback (march/vault in the UI);
// this module never stores them.
import { utf8, text, concat } from "./bytes.ts";
import { GitError, buildPack, decodeTree, decodeCommit, type GitObject } from "./objects.ts";
import { type Repo, initRepo, type RepoOptions } from "./repo.ts";
import { type FileSystem, join } from "./fs.ts";

export interface Credentials { username: string; password: string }
export interface Progress { phase: "connecting" | "receiving" | "indexing" | "checking out" | "sending" | "done"; loaded?: number | undefined; total?: number | undefined; message?: string | undefined }
export interface RemoteOptions {
  /** Credentials for a URL (asked when the remote wants them); return undefined to cancel. */
  auth?: ((url: string, attempt: number) => Promise<Credentials | undefined> | Credentials | undefined) | undefined;
  /** "https://proxy.example" → requests go to "https://proxy.example/github.com/owner/repo.git/…". */
  corsProxy?: string | undefined;
  /** The HTTP client (defaults to fetch); tests and other transports plug in here. */
  http?: (url: string, init: { method: string; headers: Record<string, string>; body?: Uint8Array | undefined }) => Promise<{ status: number; headers?: { get(n: string): string | null }; body: Uint8Array }>;
  onProgress?: ((p: Progress) => void) | undefined;
  /** Server messages ("Counting objects…", hook output). */
  onMessage?: ((line: string) => void) | undefined;
  signal?: AbortSignal | undefined;
}
export interface RemoteRef { name: string; oid: string; peeled?: string | undefined }
export interface RemoteInfo { refs: RemoteRef[]; head?: string | undefined; caps: Set<string> }

// ---------- pkt-line ----------
export const pkt = (s: string | Uint8Array): Uint8Array => { const b = typeof s === "string" ? utf8(s) : s; return concat([utf8((b.length + 4).toString(16).padStart(4, "0")), b]); };
export const FLUSH = utf8("0000");
export function* pktLines(b: Uint8Array, start = 0): Generator<Uint8Array | null> {
  for (let p = start; p + 4 <= b.length;) {
    const n = parseInt(text(b.subarray(p, p + 4)), 16);
    if (n === 0 || n === 1 || n === 2) { yield null; p += 4; continue; }
    yield b.subarray(p + 4, p + n); p += n;
  }
}
const line = (b: Uint8Array) => text(b).replace(/\n$/, "");

// ---------- HTTP ----------
const proxied = (url: string, proxy?: string) => (proxy ? proxy.replace(/\/$/, "") + "/" + url.replace(/^https?:\/\//, "") : url);
async function request(o: RemoteOptions, url: string, method: string, headers: Record<string, string>, body?: Uint8Array) {
  const http = o.http ?? (async (u, init) => {
    const r = await fetch(u, { method: init.method, headers: init.headers, ...(init.body ? { body: init.body as BodyInit } : {}), ...(o.signal ? { signal: o.signal } : {}) });
    return { status: r.status, headers: r.headers, body: new Uint8Array(await r.arrayBuffer()) };
  });
  const clean = url.replace(/\/\/[^@/]*@/, "//");
  for (let attempt = 0; ; attempt++) {
    const h = { ...headers, "Git-Protocol": "version=1" } as Record<string, string>;
    const cred = await credsFor(o, url, attempt);   // attempt 0: saved credentials (no prompt); later: the UI may ask
    if (attempt && !cred) throw new GitError("auth", "Sign-in needed for " + clean);
    if (cred) h.Authorization = "Basic " + btoa(unescape(encodeURIComponent(`${cred.username}:${cred.password}`)));
    let r;
    try { r = await http(proxied(clean, o.corsProxy), { method, headers: h, body }); }
    catch (e) { if ((e as Error)?.name === "AbortError") throw e; throw new GitError("network", `Could not reach ${clean} (${(e as Error)?.message ?? e})`); }
    if ((r.status === 401 || r.status === 403) && o.auth && attempt < 3) continue;
    if (r.status === 401 || r.status === 403) throw new GitError("auth", r.status === 401 ? "Sign-in needed for " + clean : "Access denied to " + clean);
    if (r.status === 404) throw new GitError("notfound", "Repository not found: " + clean);
    if (r.status >= 400) throw new GitError("network", `${clean}: HTTP ${r.status}`);
    return r.body;
  }
}
async function credsFor(o: RemoteOptions, url: string, attempt: number): Promise<Credentials | undefined> {
  const m = /\/\/([^:@/]*)(?::([^@/]*))?@/.exec(url);
  if (m && attempt === 0) return { username: decodeURIComponent(m[1]!), password: decodeURIComponent(m[2] ?? "") };
  return o.auth?.(url.replace(/\/\/[^@/]*@/, "//"), attempt);
}

/** The refs a remote has (`git ls-remote`), with its capabilities. */
export async function listRemote(url: string, o: RemoteOptions = {}, service = "git-upload-pack"): Promise<RemoteInfo> {
  o.onProgress?.({ phase: "connecting" });
  const body = await request(o, `${url.replace(/\/$/, "")}/info/refs?service=${service}`, "GET", { Accept: `application/x-${service}-advertisement` });
  const refs: RemoteRef[] = []; let caps = new Set<string>(), head: string | undefined;
  for (const b of pktLines(body)) {
    if (!b) continue;
    let s = line(b);
    if (s.startsWith("# service=")) continue;
    const nul = s.indexOf("\0");
    if (nul >= 0) {
      caps = new Set(s.slice(nul + 1).split(" "));
      for (const c of caps) if (c.startsWith("symref=HEAD:")) head = c.slice(12);
      s = s.slice(0, nul);
    }
    const [oid, name] = s.split(" ");
    if (name === "capabilities^{}") continue;
    if (name!.endsWith("^{}")) { const r = refs.find((x) => x.name === name!.slice(0, -3)); if (r) r.peeled = oid; continue; }
    refs.push({ name: name!, oid: oid! });
  }
  if (!refs.length && !caps.size) throw new GitError("network", `${url} did not answer as a git server`);
  return { refs, head, caps };
}

/** Reads a side-band stream: pack bytes (band 1), progress (band 2), errors (band 3). */
function sideband(lines: Iterable<Uint8Array | null>, o: RemoteOptions): Uint8Array {
  const pack: Uint8Array[] = [];
  for (const b of lines) {
    if (!b) continue;
    const band = b[0];
    if (band === 1) pack.push(b.subarray(1));
    else if (band === 2) { for (const m of text(b.subarray(1)).split(/[\r\n]+/)) if (m.trim()) { o.onMessage?.(m.trim()); const p = /(\d+)% \((\d+)\/(\d+)\)/.exec(m); o.onProgress?.({ phase: "receiving", message: m.trim(), loaded: p ? Number(p[2]) : undefined, total: p ? Number(p[3]) : undefined }); } }
    else if (band === 3) throw new GitError("network", "Remote error: " + text(b.subarray(1)).trim());
  }
  return concat(pack);
}

/** Commits we already have (sent as "have" lines so the remote sends only what is new). */
async function haves(repo: Repo, limit = 256): Promise<string[]> {
  const tips: string[] = [];
  for (const pre of ["refs/heads/", "refs/remotes/", "refs/tags/"]) for (const v of (await repo.refs.list(pre)).values()) tips.push(v);
  const out: string[] = [], seen = new Set<string>(), queue = [...tips];
  while (queue.length && out.length < limit) {
    const oid = queue.shift()!; if (seen.has(oid)) continue; seen.add(oid);
    const o = await repo.objects.read(oid).catch(() => undefined);
    if (o?.type !== "commit") continue;
    out.push(oid); queue.push(...decodeCommit(o.data).parents);
  }
  return out;
}

export interface FetchResult { updated: { ref: string; old?: string | undefined; oid: string }[]; objects: number; head?: string | undefined; defaultBranch?: string | undefined }

/** Downloads what a remote has (`git fetch`): new objects as a pack, remote-tracking refs and tags updated. */
export async function fetchRemote(repo: Repo, o: RemoteOptions & { remote?: string | undefined; url?: string | undefined; depth?: number | undefined; tags?: boolean | undefined; prune?: boolean | undefined } = {}): Promise<FetchResult> {
  const remote = o.remote ?? "origin";
  const url = o.url ?? (await repo.getConfig(`remote.${remote}.url`));
  if (!url) throw new GitError("notfound", `No remote ${remote}`);
  const info = await listRemote(url, o);
  const heads = info.refs.filter((r) => r.name.startsWith("refs/heads/"));
  const tags = o.tags === false ? [] : info.refs.filter((r) => r.name.startsWith("refs/tags/"));
  const want = new Set<string>();
  for (const r of [...heads, ...tags]) if (!(await repo.objects.has(r.oid))) want.add(r.oid);
  let objects = 0;
  if (want.size) {
    const caps = ["side-band-64k", "ofs-delta", "agent=march-git/1"].filter((c) => info.caps.has(c.split("=")[0]!) || c.startsWith("agent"));
    if (o.depth && !info.caps.has("shallow")) throw new GitError("invalid", "This server does not support shallow clones");
    const parts: Uint8Array[] = [];
    [...want].forEach((oid, i) => parts.push(pkt(`want ${oid}${i ? "" : " " + caps.join(" ")}\n`)));
    const shallowFile = join(repo.gitdir, "shallow");
    const shallow = (await repo.fs.stat(shallowFile)) ? text(await repo.fs.readFile(shallowFile)).split("\n").filter(Boolean) : [];
    for (const s of shallow) parts.push(pkt(`shallow ${s}\n`));
    if (o.depth) parts.push(pkt(`deepen ${o.depth}\n`));
    parts.push(FLUSH);
    for (const h of await haves(repo)) parts.push(pkt(`have ${h}\n`));
    parts.push(pkt("done\n"));
    o.onProgress?.({ phase: "receiving" });
    const body = await request(o, `${url.replace(/\/$/, "")}/git-upload-pack`, "POST",
      { "Content-Type": "application/x-git-upload-pack-request", Accept: "application/x-git-upload-pack-result" }, concat(parts));
    // shallow/unshallow lines and ACK/NAK come first, then the side-band pack
    const rest: (Uint8Array | null)[] = []; let inPack = false;
    const newShallow = new Set(shallow);
    for (const b of pktLines(body)) {
      if (!inPack) {
        if (!b) continue;
        const s = text(b);
        if (s.startsWith("shallow ")) { newShallow.add(s.slice(8).trim()); continue; }
        if (s.startsWith("unshallow ")) { newShallow.delete(s.slice(10).trim()); continue; }
        if (s.startsWith("ACK") || s.startsWith("NAK")) continue;
        inPack = true;
      }
      rest.push(b);
    }
    const pack = info.caps.has("side-band-64k") ? sideband(rest, o) : concat(rest.filter(Boolean) as Uint8Array[]);
    o.onProgress?.({ phase: "indexing" });
    objects = await repo.objects.writePack(pack, (loaded, total) => o.onProgress?.({ phase: "indexing", loaded, total }));
    if (newShallow.size) await repo.fs.writeFile(shallowFile, [...newShallow].join("\n") + "\n"); else if (shallow.length) await repo.fs.rm(shallowFile);
  }
  const updated: FetchResult["updated"] = [];
  const who = await repo.who().catch(() => ({ name: "march", email: "", timestamp: Math.floor(repo.now() / 1000), timezoneOffset: 0 }));
  for (const r of heads) {
    const ref = `refs/remotes/${remote}/${r.name.slice(11)}`, old = await repo.refs.resolve(ref);
    if (old !== r.oid) { await repo.refs.write(ref, r.oid, { who, message: `fetch: ${old ? "fast-forward" : "storing head"}`, old }); updated.push({ ref, old, oid: r.oid }); }
  }
  for (const r of tags) if (!(await repo.refs.raw(r.name)) && (await repo.objects.has(r.oid))) { await repo.refs.write(r.name, r.oid); updated.push({ ref: r.name, oid: r.oid }); }
  if (o.prune) for (const ref of (await repo.refs.list(`refs/remotes/${remote}/`)).keys())
    if (!ref.endsWith("/HEAD") && !heads.some((h) => `refs/remotes/${remote}/${h.name.slice(11)}` === ref)) await repo.refs.remove(ref);
  const defaultBranch = info.head?.replace(/^refs\/heads\//, "");
  if (defaultBranch) await repo.refs.writeSymbolic(`refs/remotes/${remote}/HEAD`, `refs/remotes/${remote}/${defaultBranch}`);
  o.onProgress?.({ phase: "done" });
  await repo.refresh();
  return { updated, objects, head: info.refs.find((r) => r.name === info.head)?.oid, defaultBranch };
}

/** Clones `url` into `dir`: init, add the remote, fetch, check out the default (or given) branch. */
export async function clone(fs: FileSystem, url: string, o: RemoteOptions & RepoOptions & { branch?: string | undefined; depth?: number | undefined; remote?: string | undefined } = {}): Promise<Repo> {
  const remote = o.remote ?? "origin";
  const repo = await initRepo(fs, { ...o, defaultBranch: o.branch ?? "main" });
  // .git/config gets the URL without credentials (later fetch / push sign in through `auth`); this fetch still uses them
  await repo.addRemote(remote, url.replace(/\/\/[^@/]*@/, "//"));
  let r: FetchResult;
  try { r = await fetchRemote(repo, { ...o, remote, url }); }
  catch (e) { await fs.rm(repo.gitdir, { recursive: true }).catch(() => {}); throw e; }   // no half-made .git left
  const branch = o.branch ?? r.defaultBranch;
  if (branch && (await repo.refs.resolve(`refs/remotes/${remote}/${branch}`))) {
    o.onProgress?.({ phase: "checking out" });
    await repo.refs.writeSymbolic("HEAD", `refs/heads/${branch}`);
    const oid = (await repo.refs.resolve(`refs/remotes/${remote}/${branch}`))!;
    await repo.refs.write(`refs/heads/${branch}`, oid, { who: await repo.who().catch(() => ({ name: "march", email: "", timestamp: Math.floor(repo.now() / 1000), timezoneOffset: 0 })), message: `clone: from ${url.replace(/\/\/[^@/]*@/, "//")}` });
    await repo.setUpstream(branch, remote);
    await repo.reset("HEAD", "hard");
  } else if (branch) await repo.refs.writeSymbolic("HEAD", `refs/heads/${branch}`);
  o.onProgress?.({ phase: "done" });
  await repo.refresh();
  return repo;
}

/** fetch + merge (or rebase) the current branch's upstream. */
export async function pull(repo: Repo, o: RemoteOptions & { rebase?: boolean | undefined } = {}) {
  const branch = await repo.currentBranch();
  if (!branch) throw new GitError("state", "You are not on a branch");
  const remote = (await repo.getConfig(`branch.${branch}.remote`)) ?? "origin";
  const merge = ((await repo.getConfig(`branch.${branch}.merge`)) ?? `refs/heads/${branch}`).replace(/^refs\/heads\//, "");
  await fetchRemote(repo, { ...o, remote });
  const ref = `refs/remotes/${remote}/${merge}`;
  if (!(await repo.refs.resolve(ref))) throw new GitError("notfound", `${remote} has no branch ${merge}`);
  if (!(await repo.headOid())) { await repo.reset(ref, "hard"); return { kind: "fast-forward" as const }; }
  return o.rebase ? repo.rebase(ref) : repo.merge(ref);
}

/** The objects a push must send: every object reachable from `tips` that the remote (which has `known`) lacks. */
async function objectsToSend(repo: Repo, tips: string[], known: string[]): Promise<GitObject[]> {
  const have = new Set<string>();
  const knownCommits = new Set<string>();
  for (const k of known) if (await repo.objects.has(k)) for (const a of await repo.ancestors(k, 5000)) knownCommits.add(a);
  const commits: string[] = [], seen = new Set<string>(), stack = [...tips];
  while (stack.length) {
    const c = stack.pop()!; if (seen.has(c) || knownCommits.has(c)) continue; seen.add(c); commits.push(c);
    stack.push(...(await repo.objects.readCommit(c)).parents);
  }
  // trees/blobs of the boundary (parents the remote has) are on the remote already
  const markTree = async (oid: string) => {
    if (have.has(oid)) return; have.add(oid);
    for (const e of decodeTree((await repo.objects.read(oid)).data)) if (e.mode === "40000") await markTree(e.oid); else have.add(e.oid);
  };
  const uniq = [...new Set(commits)];
  for (const c of uniq) for (const p of (await repo.objects.readCommit(c)).parents) if (knownCommits.has(p)) await markTree((await repo.objects.readCommit(p)).tree);
  const out: GitObject[] = [], added = new Set<string>();
  const addTree = async (oid: string) => {
    if (have.has(oid) || added.has(oid)) return; added.add(oid);
    const t = await repo.objects.read(oid); out.push(t);
    for (const e of decodeTree(t.data)) {
      if (e.mode === "40000") await addTree(e.oid);
      else if (e.mode !== "160000" && !have.has(e.oid) && !added.has(e.oid)) { added.add(e.oid); out.push(await repo.objects.read(e.oid)); }
    }
  };
  for (const c of uniq) { const o = await repo.objects.read(c); out.push(o); await addTree(decodeCommit(o.data).tree); }
  return out;
}

export interface PushResult { ok: boolean; refs: { ref: string; ok: boolean; reason?: string | undefined }[] }

/**
 * Sends a branch (default: the current one) to a remote (`git push`). `force` overwrites what the remote has;
 * `setUpstream` remembers the remote branch for pull/push; `delete` removes the remote branch; `tags` pushes tags too.
 */
export async function push(repo: Repo, o: RemoteOptions & { remote?: string | undefined; branch?: string | undefined; remoteBranch?: string | undefined; force?: boolean | undefined; setUpstream?: boolean | undefined; delete?: boolean | undefined; tags?: string[] | undefined } = {}): Promise<PushResult> {
  const branch = o.branch ?? (await repo.currentBranch());
  if (!branch) throw new GitError("state", "You are not on a branch");
  const remote = o.remote ?? (await repo.getConfig(`branch.${branch}.remote`)) ?? "origin";
  const url = await repo.getConfig(`remote.${remote}.url`);
  if (!url) throw new GitError("notfound", `No remote ${remote}`);
  const target = o.remoteBranch ?? ((await repo.getConfig(`branch.${branch}.merge`)) ?? `refs/heads/${branch}`).replace(/^refs\/heads\//, "");
  const info = await listRemote(url, o, "git-receive-pack");
  const remoteRefs = new Map(info.refs.map((r) => [r.name, r.oid]));
  const zero = "0".repeat(40), updates: { ref: string; old: string; new: string }[] = [];
  const ref = `refs/heads/${target}`, old = remoteRefs.get(ref) ?? zero;
  const local = o.delete ? zero : await repo.resolve(`refs/heads/${branch}`);
  if (!o.delete && old !== zero && !o.force) {
    if (!(await repo.objects.has(old)) || !(await repo.ancestors(local)).has(old))
      throw new GitError("rejected", "The remote has commits you do not have. Pull first (or force push).", { ref });
  }
  if (old !== local) updates.push({ ref, old, new: local });
  for (const t of o.tags ?? []) { const oid = await repo.refs.resolve(`refs/tags/${t}`); if (oid && remoteRefs.get(`refs/tags/${t}`) !== oid) updates.push({ ref: `refs/tags/${t}`, old: remoteRefs.get(`refs/tags/${t}`) ?? zero, new: oid }); }
  if (!updates.length) return { ok: true, refs: [] };
  const caps = ["report-status", "side-band-64k", "agent=march-git/1"].filter((c) => info.caps.has(c) || c.startsWith("agent"));
  if (o.delete && info.caps.has("delete-refs")) caps.push("delete-refs");
  const parts = updates.map((u, i) => pkt(`${u.old} ${u.new} ${u.ref}${i ? "" : "\0" + caps.join(" ")}\n`));
  parts.push(FLUSH);
  const tips = updates.filter((u) => u.new !== zero).map((u) => u.new);
  if (tips.length) {
    o.onProgress?.({ phase: "sending" });
    const objs = await objectsToSend(repo, tips, [...remoteRefs.values()]);
    parts.push(await buildPack(objs));
  }
  const body = await request(o, `${url.replace(/\/$/, "")}/git-receive-pack`, "POST",
    { "Content-Type": "application/x-git-receive-pack-request", Accept: "application/x-git-receive-pack-result" }, concat(parts));
  let report = body;
  if (caps.includes("side-band-64k")) report = sideband(pktLines(body), o);
  const res: PushResult = { ok: true, refs: [] };
  for (const b of pktLines(report)) {
    if (!b) continue;
    const s = line(b);
    if (s.startsWith("unpack ") && s !== "unpack ok") throw new GitError("rejected", "The remote could not unpack: " + s.slice(7));
    if (s.startsWith("ok ")) res.refs.push({ ref: s.slice(3), ok: true });
    if (s.startsWith("ng ")) { const [r, ...why] = s.slice(3).split(" "); res.refs.push({ ref: r!, ok: false, reason: why.join(" ") }); res.ok = false; }
  }
  if (res.ok) {
    const who = await repo.who().catch(() => ({ name: "march", email: "", timestamp: Math.floor(repo.now() / 1000), timezoneOffset: 0 }));
    const track = `refs/remotes/${remote}/${target}`;
    if (o.delete) await repo.refs.remove(track); else await repo.refs.write(track, local, { who, message: "update by push" });
    if (o.setUpstream && !o.delete) await repo.setUpstream(branch, remote, target);
  }
  o.onProgress?.({ phase: "done" });
  await repo.refresh();
  if (!res.ok) throw new GitError("rejected", res.refs.filter((r) => !r.ok).map((r) => `${r.ref}: ${r.reason}`).join("; "), res);
  return res;
}
