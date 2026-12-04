// march/git against desktop git: what march/git writes passes `git fsck` and reads back in `git log/status`, and what
// git writes (loose objects, packs with deltas, the index) march/git reads. Clone/fetch/push talk to real
// `git upload-pack` / `git receive-pack` (stateless-rpc) through a test HTTP transport.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, renameSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const git = await import("./index.ts");
const { initRepo, openRepo, clone, fetchRemote, pull, push, hunks, merge3, inflate, deflate, GitError } = git;

const hasGit = spawnSync("git", ["--version"]).status === 0;
const T = (name, fn) => test(name, { skip: !hasGit && "git CLI missing" }, fn);
const run = (cwd, ...a) => {
  const r = spawnSync("git", ["-c", "user.name=T", "-c", "user.email=t@x", "-c", "core.autocrlf=false", "-c", "init.defaultBranch=main", ...a], { cwd, encoding: "utf8" });
  if (r.status !== 0) throw new Error(`git ${a.join(" ")}: ${r.stderr}`);
  return r.stdout.trim();
};
const tmp = () => mkdtempSync(join(tmpdir(), "march-git-"));

// a FileSystem over a real folder (test-only stand-in for march/fs's providers)
function diskFs(root) {
  const P = (p) => join(root, p);
  return {
    kind: "disk",
    async readFile(p) { try { return new Uint8Array(readFileSync(P(p))); } catch { const e = new Error("ENOENT " + p); e.code = "ENOENT"; throw e; } },
    async writeFile(p, d) { mkdirSync(join(P(p), ".."), { recursive: true }); writeFileSync(P(p), d); },
    async stat(p) { try { const s = statSync(P(p)); return { type: s.isDirectory() ? "dir" : "file", size: s.size, mtimeMs: s.mtimeMs }; } catch { return null; } },
    async readdir(p) { return readdirSync(P(p), { withFileTypes: true }).map((d) => ({ name: d.name, type: d.isDirectory() ? "dir" : "file" })); },
    async mkdir(p) { mkdirSync(P(p), { recursive: true }); },
    async rm(p, o) { rmSync(P(p), { recursive: !!o?.recursive, force: true }); },
    async rename(a, b) { renameSync(P(a), P(b)); },
  };
}
// git smart HTTP served by the git CLI: GET info/refs and POST git-upload-pack / git-receive-pack
function gitHttp(repos) {
  return async (url, init) => {
    const m = /^https:\/\/example\.test\/([^/]+?)(\/info\/refs\?service=(git-[a-z-]+)|\/(git-[a-z-]+))$/.exec(url);
    if (!m) return { status: 404, body: new Uint8Array() };
    const dir = repos[m[1]], service = m[3] ?? m[4];
    if (!dir) return { status: 404, body: new Uint8Array() };
    if (m[3]) {
      const out = spawnSync("git", [service.slice(4), "--stateless-rpc", "--advertise-refs", dir]).stdout;
      const head = `# service=${service}\n`, pkt = (head.length + 4).toString(16).padStart(4, "0") + head + "0000";
      return { status: 200, body: new Uint8Array(Buffer.concat([Buffer.from(pkt), out])) };
    }
    const r = spawnSync("git", [service.slice(4), "--stateless-rpc", dir], { input: Buffer.from(init.body) });
    return { status: 200, body: new Uint8Array(r.stdout) };
  };
}
const author = { name: "Ada", email: "ada@example.test" };
let clock = 1_700_000_000_000;
const now = () => (clock += 1000);

test("zlib: inflate reads platform deflate and reports the bytes it used", async () => {
  const data = new TextEncoder().encode("hello hello hello git ".repeat(200));
  const z = await deflate(data), both = new Uint8Array([...z, 9, 9, 9]);
  const r = inflate(both);
  assert.deepEqual(r.data, data);
  assert.equal(r.used, z.length);
});

test("diff: hunks and three-way merge", () => {
  const h = hunks("a\nb\nc\n", "a\nB\nc\nd\n", 1);
  assert.equal(h.length, 1);
  assert.deepEqual(h[0].lines.map((l) => l.op + l.text.trim()), [" a", "-b", "+B", " c", "+d"]);
  assert.equal(merge3("1\n2\n3\n", "1x\n2\n3\n", "1\n2\n3x\n").text, "1x\n2\n3x\n");
  const c = merge3("1\n2\n", "A\n2\n", "B\n2\n", { ours: "HEAD", theirs: "f" });
  assert.equal(c.conflicts, 1);
  assert.equal(c.text, "<<<<<<< HEAD\nA\n=======\nB\n>>>>>>> f\n2\n");
});

T("init, add, commit: desktop git reads it (fsck, log, status)", async () => {
  const dir = tmp(), fs = diskFs(dir);
  try {
    const repo = await initRepo(fs, { author, now });
    await fs.writeFile("/README.md", "# Hi\n");
    await fs.writeFile("/src/app.ts", "export const a = 1;\n");
    await fs.writeFile("/.gitignore", "dist/\n*.log\n");
    await fs.writeFile("/dist/out.js", "x");
    await fs.writeFile("/debug.log", "x");
    const ch = await repo.refresh();
    assert.deepEqual(ch.map((c) => c.path), [".gitignore", "README.md", "src/app.ts"]);
    assert.equal(repo.status().get("README.md"), "untracked");
    await repo.add(".");
    assert.equal(repo.status().get("src/app.ts"), "added");
    const oid = await repo.commit({ message: "First" });
    assert.equal(run(dir, "rev-parse", "HEAD"), oid);
    run(dir, "fsck", "--strict");
    assert.equal(run(dir, "status", "--porcelain"), "");
    assert.equal(run(dir, "log", "--format=%an %s"), "Ada First");
    assert.equal(repo.changes().length, 0);
    assert.equal(repo.branch(), "main");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

T("reads what desktop git wrote: packs with deltas, index, branches, tags", async () => {
  const dir = tmp(), fs = diskFs(dir);
  try {
    run(dir, "init", "-q");
    for (let i = 0; i < 5; i++) { writeFileSync(join(dir, "big.txt"), "line\n".repeat(300) + `v${i}\n`); run(dir, "add", "."); run(dir, "commit", "-qm", `c${i}`); }
    run(dir, "tag", "-a", "v1", "-m", "one"); run(dir, "branch", "dev"); run(dir, "gc", "-q", "--aggressive");
    const repo = await openRepo(fs, { author, now });
    const log = await repo.log();
    assert.deepEqual(log.map((l) => l.commit.message.trim()), ["c4", "c3", "c2", "c1", "c0"]);
    assert.ok(log[0].refs.includes("HEAD -> main") && log[0].refs.includes("tag: v1") && log[0].refs.includes("dev"));
    assert.equal(new TextDecoder().decode(await repo.readAt("big.txt", "HEAD~2")).trim().split("\n").pop(), "v2");
    assert.equal(repo.changes().length, 0);
    assert.equal(await repo.resolve("v1"), log[0].oid);
    writeFileSync(join(dir, "big.txt"), "changed\n");
    await repo.refresh();
    assert.equal(repo.status().get("big.txt"), "modified");
    const b = await repo.blame("big.txt");
    assert.equal(b[300].summary, "c4");
    assert.equal(b[0].summary, "c0");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

T("branches, merge (fast-forward, three-way, conflict), stash, rebase, cherry-pick", async () => {
  const dir = tmp(), fs = diskFs(dir);
  try {
    const repo = await initRepo(fs, { author, now });
    await fs.writeFile("/a.txt", "1\n2\n3\n");
    await repo.add("."); await repo.commit({ message: "base" });
    await repo.createBranch("feature", { checkout: true });
    assert.equal(repo.branch(), "feature");
    await fs.writeFile("/a.txt", "1\n2\n3x\n"); await repo.add("."); await repo.commit({ message: "feature edit" });
    await repo.checkout("main");
    assert.equal(readFileSync(join(dir, "a.txt"), "utf8"), "1\n2\n3\n");
    await fs.writeFile("/a.txt", "1x\n2\n3\n"); await repo.add("."); await repo.commit({ message: "main edit" });
    const m = await repo.merge("feature");
    assert.equal(m.kind, "merged");
    assert.equal(readFileSync(join(dir, "a.txt"), "utf8"), "1x\n2\n3x\n");
    run(dir, "fsck", "--strict");
    assert.equal(run(dir, "log", "-1", "--format=%P").split(" ").length, 2);

    // conflict
    await repo.checkout("feature");
    await fs.writeFile("/a.txt", "1F\n2\n3x\n"); await repo.add("."); await repo.commit({ message: "f2" });
    await repo.checkout("main");
    await fs.writeFile("/a.txt", "1M\n2\n3x\n"); await repo.add("."); await repo.commit({ message: "m2" });
    const c = await repo.merge("feature");
    assert.equal(c.kind, "conflicts"); assert.deepEqual(c.conflicts, ["a.txt"]);
    assert.match(readFileSync(join(dir, "a.txt"), "utf8"), /<<<<<<< HEAD\n1M\n=======\n1F\n>>>>>>> feature/);
    assert.equal(repo.status().get("a.txt"), "conflicted");
    assert.equal(repo.operation().kind, "merge");
    assert.match(run(dir, "status"), /unmerged|Unmerged/);
    await repo.resolveWith("a.txt", "theirs");
    await repo.continue();
    assert.equal(repo.operation(), null);
    run(dir, "fsck", "--strict");

    // stash with an untracked file
    await fs.writeFile("/a.txt", "dirty\n"); await fs.writeFile("/new.txt", "n\n");
    await repo.stash({ message: "wip", includeUntracked: true });
    assert.equal(existsSync(join(dir, "new.txt")), false);
    assert.equal(repo.changes().length, 0);
    assert.equal((await repo.stashList())[0].message, "On main: wip");
    assert.match(run(dir, "stash", "list"), /On main: wip/);
    await repo.stashPop();
    assert.equal(readFileSync(join(dir, "a.txt"), "utf8"), "dirty\n");
    assert.equal(readFileSync(join(dir, "new.txt"), "utf8"), "n\n");
    assert.equal((await repo.stashList()).length, 0);
    await repo.discard(["a.txt", "new.txt"]);
    assert.equal(repo.changes().length, 0);

    // rebase a topic branch onto main
    await repo.createBranch("topic", { checkout: true });
    await fs.writeFile("/t.txt", "t\n"); await repo.add("."); await repo.commit({ message: "topic 1" });
    await fs.writeFile("/t.txt", "t2\n"); await repo.add("."); await repo.commit({ message: "topic 2" });
    await repo.checkout("main");
    await fs.writeFile("/m.txt", "m\n"); await repo.add("."); await repo.commit({ message: "main 3" });
    await repo.checkout("topic");
    const r = await repo.rebase("main");
    assert.equal(r.kind, "merged");
    assert.equal(run(dir, "log", "--format=%s", "-3"), "topic 2\ntopic 1\nmain 3");
    assert.equal(readFileSync(join(dir, "m.txt"), "utf8"), "m\n");
    run(dir, "fsck", "--strict");

    // cherry-pick and tags
    await repo.checkout("main");
    await repo.cherryPick("topic~1");
    assert.equal(run(dir, "log", "-1", "--format=%s"), "topic 1");
    await repo.createTag("v1.0", { message: "Release" });
    assert.equal(run(dir, "tag", "-n1"), "v1.0            Release");
    await repo.deleteBranch("feature");
    assert.deepEqual((await repo.branches()).map((b) => b.name), ["main", "topic"]);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

T("hunk staging and amend", async () => {
  const dir = tmp(), fs = diskFs(dir);
  try {
    const repo = await initRepo(fs, { author, now });
    const lines = Array.from({ length: 20 }, (_, i) => `l${i}\n`);
    await fs.writeFile("/f.txt", lines.join("")); await repo.add("."); await repo.commit({ message: "one" });
    const next = [...lines]; next[1] = "A\n"; next[18] = "B\n";
    await fs.writeFile("/f.txt", next.join(""));
    await repo.stageHunks("f.txt", (i) => i === 0);
    assert.equal(run(dir, "diff", "--cached", "--numstat"), "1\t1\tf.txt");
    assert.match(run(dir, "diff", "--cached"), /\+A/);
    assert.doesNotMatch(run(dir, "diff", "--cached"), /\+B/);
    await repo.commit({ message: "first hunk" });
    await repo.add("."); await repo.commit({ message: "both hunks", amend: true });
    assert.equal(run(dir, "log", "--format=%s"), "both hunks\none");
    run(dir, "fsck", "--strict");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

T("clone, fetch, pull and push over smart HTTP", async () => {
  const root = tmp();
  try {
    const origin = join(root, "origin.git"), work = join(root, "work"); mkdirSync(work);
    run(root, "init", "-q", "--bare", origin);
    run(origin, "config", "http.receivepack", "true");
    run(work, "init", "-q"); writeFileSync(join(work, "a.txt"), "1\n".repeat(100)); run(work, "add", "."); run(work, "commit", "-qm", "c1");
    writeFileSync(join(work, "a.txt"), "1\n".repeat(100) + "2\n"); run(work, "commit", "-qam", "c2");
    run(work, "push", "-q", origin, "main");
    const http = gitHttp({ "r.git": origin });
    const phases = new Set();
    const mine = join(root, "mine"); mkdirSync(mine);
    const fs = diskFs(mine);
    const repo = await clone(fs, "https://example.test/r.git", { http, author, now, onProgress: (p) => phases.add(p.phase) });
    assert.ok(phases.has("indexing") && phases.has("done"));
    assert.equal(repo.branch(), "main");
    assert.equal(readFileSync(join(mine, "a.txt"), "utf8").split("\n").length, 102);
    run(mine, "fsck", "--strict");
    assert.equal(run(mine, "status", "--porcelain"), "");
    assert.equal(run(mine, "rev-parse", "@{u}"), run(origin, "rev-parse", "main"));

    // push a commit
    await fs.writeFile("/b.txt", "b\n"); await repo.add("."); await repo.commit({ message: "from march" });
    const pr = await push(repo, { http });
    assert.equal(pr.ok, true);
    assert.equal(run(origin, "log", "-1", "--format=%s"), "from march");
    run(origin, "fsck", "--strict");

    // someone else pushes; pull fast-forwards
    run(work, "pull", "-q", origin, "main");
    writeFileSync(join(work, "c.txt"), "c\n"); run(work, "add", "."); run(work, "commit", "-qm", "from desktop"); run(work, "push", "-q", origin, "main");
    await assert.rejects(async () => { await fs.writeFile("/d.txt", "d\n"); await repo.add("."); await repo.commit({ message: "local" }); await push(repo, { http }); }, (e) => e instanceof GitError && e.code === "rejected");
    const r = await pull(repo, { http });
    assert.equal(r.kind, "merged");
    assert.equal(readFileSync(join(mine, "c.txt"), "utf8"), "c\n");
    await push(repo, { http });
    assert.equal(run(origin, "log", "-1", "--format=%s"), "Merge remote-tracking branch 'origin/main'");
    run(origin, "fsck", "--strict");

    // a new branch with upstream, then fetch sees it from the desktop side
    await repo.createBranch("feat", { checkout: true });
    await fs.writeFile("/e.txt", "e\n"); await repo.add("."); await repo.commit({ message: "feat" });
    await push(repo, { http, setUpstream: true });
    assert.equal((await repo.branches()).find((b) => b.name === "feat").upstream, "origin/feat");
    assert.match(run(work, "ls-remote", origin), /refs\/heads\/feat/);
    const f = await fetchRemote(repo, { http });
    assert.equal(f.objects, 0);
    // auth callback is asked on 401
    let asked = 0;
    const authHttp = async (u, init) => (init.headers.Authorization ? http(u, init) : { status: 401, body: new Uint8Array() });
    await fetchRemote(repo, { http: authHttp, auth: (url, attempt) => { if (attempt) asked++; return attempt ? { username: "x-access-token", password: "t" } : undefined; } });
    assert.equal(asked, 1);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

T("clone keeps credentials out of .git/config; a failed clone leaves no .git", async () => {
  const root = tmp();
  try {
    const origin = join(root, "origin.git"), work = join(root, "work"); mkdirSync(work);
    run(root, "init", "-q", "--bare", origin);
    run(origin, "config", "http.receivepack", "true");
    run(work, "init", "-q"); writeFileSync(join(work, "a.txt"), "a\n"); run(work, "add", "."); run(work, "commit", "-qm", "c1");
    run(work, "push", "-q", origin, "main");
    const served = gitHttp({ "r.git": origin }), seen = [];
    const http = async (u, init) => { seen.push(init.headers.Authorization); return init.headers.Authorization ? served(u, init) : { status: 401, body: new Uint8Array() }; };
    const mine = join(root, "mine"); mkdirSync(mine);
    const fs = diskFs(mine);
    const repo = await clone(fs, "https://x-access-token:secret-token@example.test/r.git", { http, author, now });
    const config = readFileSync(join(mine, ".git/config"), "utf8");
    assert.ok(!config.includes("secret-token") && !config.includes("x-access-token"), config);
    assert.match(config, /url = https:\/\/example\.test\/r\.git/);
    assert.ok(seen.length && seen.every(Boolean), "the clone itself signed in with the URL's credentials");
    // later fetch / push sign in through auth
    await fs.writeFile("/b.txt", "b\n"); await repo.add("."); await repo.commit({ message: "b" });
    await assert.rejects(push(repo, { http }), (e) => e instanceof GitError && e.code === "auth");
    await push(repo, { http, auth: () => ({ username: "x-access-token", password: "secret-token" }) });
    assert.equal(run(origin, "log", "-1", "--format=%s"), "b");

    const other = join(root, "other"); mkdirSync(other);
    await assert.rejects(clone(diskFs(other), "https://example.test/r.git", { http, author, now }), (e) => e.code === "auth");
    assert.equal(existsSync(join(other, ".git")), false);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("a file rewritten at once with the same size is still seen as changed (racy clean)", async () => {
  // a file system whose clock counts whole seconds (as many do): every rewrite below has the same size and mtime
  const dir = tmp(), disk = diskFs(dir);
  const fs = { ...disk, async stat(p) { const st = await disk.stat(p); return st && { ...st, mtimeMs: Math.floor(st.mtimeMs / 1000) * 1000 }; } };
  const repo = await initRepo(fs, { author, now });
  const nl = String.fromCharCode(10);
  await fs.writeFile("/r.txt", "aa" + nl); await repo.add("."); await repo.commit({ message: "one" });
  for (const text of ["bb", "cc", "dd"]) {
    await fs.writeFile("/r.txt", text + nl);
    await repo.add(".");
    await repo.commit({ message: text });
  }
  assert.equal(repo.status().size, 0);
  assert.deepEqual((await repo.log()).map((l) => l.commit.message.trim()), ["dd", "cc", "bb", "one"]);
  rmSync(dir, { recursive: true, force: true });
});
