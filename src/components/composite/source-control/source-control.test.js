// SourceControl on a march/git repository in memory: the changes list follows the repository, a row opens its diff
// with per-hunk staging, staging / committing from the panel, the history graph, branches, the conflict resolver and
// the "no repository" state.
import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../../../testing/dom.ts";
const { document } = installDom({ url: "http://localhost/" });
const { h, render, signal } = await import("../../../index.ts");
const { initRepo } = await import("../../../git/index.ts");
const { SourceControl } = await import("./index.ts");
const { layoutGraph } = await import("./graph.ts");
const { parseConflicts, resolveBlock } = await import("./diff-view.ts");
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 3000) => { const end = Date.now() + ms; while (Date.now() < end) { const v = fn(); if (v) return v; await tick(5); } throw new Error("timeout"); };
const mount = (fn) => { const el = document.createElement("div"); document.body.appendChild(el); const dispose = render(fn, el); return { el, dispose }; };

// a small in-memory FileSystem (test only; apps use march/fs)
function memFs() {
  const files = new Map(), dirs = new Set(["/"]);
  const norm = (p) => (p.replace(/\/+/g, "/").replace(/(.)\/$/, "$1") || "/");
  const parent = (p) => { const i = p.lastIndexOf("/"); return i <= 0 ? "/" : p.slice(0, i); };
  const mk = (p) => { for (let d = norm(p); !dirs.has(d); d = parent(d)) dirs.add(d); };
  let clock = 1;
  return {
    kind: "memory",
    async readFile(p) { const f = files.get(norm(p)); if (!f) throw Object.assign(new Error("ENOENT " + p), { code: "ENOENT" }); return f.data; },
    async writeFile(p, d) { p = norm(p); mk(parent(p)); files.set(p, { data: typeof d === "string" ? new TextEncoder().encode(d) : d, mtimeMs: clock++ }); },
    async stat(p) { p = norm(p); const f = files.get(p); if (f) return { type: "file", size: f.data.length, mtimeMs: f.mtimeMs }; return dirs.has(p) ? { type: "dir", size: 0, mtimeMs: 0 } : null; },
    async readdir(p) { p = norm(p); const pre = p === "/" ? "/" : p + "/", out = new Map();
      for (const k of [...files.keys(), ...dirs]) if (k !== p && k.startsWith(pre)) { const rest = k.slice(pre.length), i = rest.indexOf("/"), n = i < 0 ? rest : rest.slice(0, i); out.set(n, { name: n, type: i < 0 && files.has(k) ? "file" : "dir" }); }
      return [...out.values()]; },
    async mkdir(p) { mk(p); },
    async rm(p) { p = norm(p); for (const k of [...files.keys()]) if (k === p || k.startsWith(p + "/")) files.delete(k); for (const d of [...dirs]) if (d === p || d.startsWith(p + "/")) dirs.delete(d); },
    async rename(a, b) { const f = files.get(norm(a)); files.delete(norm(a)); files.set(norm(b), f); },
  };
}
const author = { name: "Ada", email: "ada@example.test" };

test("graph lanes: a branch and its merge", () => {
  const rows = layoutGraph([
    { oid: "m", parents: ["a", "b"] }, { oid: "b", parents: ["base"] }, { oid: "a", parents: ["base"] }, { oid: "base", parents: [] },
  ]);
  assert.deepEqual(rows.map((r) => r.lane), [0, 1, 0, 0]);
  assert.equal(rows[0].merge, true);
  assert.ok(rows[0].bottom.some(([f, t]) => f === 0 && t === 1), "the merge draws a line to its second parent");
  assert.ok(rows[3].top.some(([f, t]) => f === 1 && t === 0), "the branch joins back at the base");
});

test("conflict blocks: parse and resolve", () => {
  const src = "a\n<<<<<<< HEAD\nours\n=======\ntheirs\n>>>>>>> f\nb\n";
  assert.equal(parseConflicts(src).length, 3);
  assert.equal(resolveBlock(src, 0, "theirs"), "a\ntheirs\nb\n");
  assert.equal(resolveBlock(src, 0, "both"), "a\nours\ntheirs\nb\n");
});

test("SourceControl: changes, diff with hunk staging, commit, history, branches", async () => {
  const fs = memFs();
  const repo = await initRepo(fs, { author });
  await fs.writeFile("/a.txt", Array.from({ length: 12 }, (_, i) => `line ${i}\n`).join(""));
  await repo.add("."); await repo.commit({ message: "first" });
  const lines = Array.from({ length: 12 }, (_, i) => `line ${i}\n`); lines[0] = "changed 0\n"; lines[11] = "changed 11\n";
  await fs.writeFile("/a.txt", lines.join(""));
  await fs.writeFile("/src/new.ts", "export {};\n");
  await repo.refresh();
  let opened = null;
  const m = mount(() => h(SourceControl, { repo, motion: false, onOpenFile: (p) => (opened = p) }));
  await until(() => m.el.querySelectorAll(".m-scm-file").length === 2);
  const names = [...m.el.querySelectorAll(".m-scm-file .m-scm-name")].map((n) => n.textContent);
  assert.deepEqual(names, ["a.txt", "new.ts"]);
  assert.equal(m.el.querySelector('[data-status="untracked"] .m-scm-letter').textContent, "U");
  assert.equal(m.el.querySelector('[data-status="untracked"] .m-scm-dir').textContent, "src");

  // open the diff: two hunks, stage the first one only
  m.el.querySelector('[data-status="modified"] .m-scm-file-row').click();
  await until(() => m.el.querySelectorAll(".m-scm-hunk").length === 2);
  assert.ok(m.el.querySelector(".m-scm-line-add .m-scm-code").textContent.includes("changed 0"));
  m.el.querySelector(".m-scm-hunk .m-scm-hunk-actions button").click();
  await until(() => repo.changes().find((c) => c.path === "a.txt")?.staged === "modified");
  assert.equal(repo.changes().find((c) => c.path === "a.txt").unstaged, "modified", "the second hunk stays unstaged");
  await until(() => m.el.querySelectorAll(".m-scm-group").length === 2);

  // open file action
  [...m.el.querySelectorAll('[data-status="untracked"] button')].find((b) => b.getAttribute("aria-label") === "Open file").click();
  assert.equal(opened, "src/new.ts");

  // commit what is staged with Ctrl+Enter
  const ta = m.el.querySelector(".m-scm-commit textarea");
  ta.value = "Stage one hunk"; ta.dispatchEvent(new Event("input", { bubbles: true }));
  ta.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", ctrlKey: true, bubbles: true, cancelable: true }));
  await until(() => repo.changes().every((c) => !c.staged));
  assert.equal((await repo.log())[0].commit.message, "Stage one hunk\n");
  assert.equal(ta.value, "", "the message box empties after a commit");

  // history tab with the graph
  const tabs = [...m.el.querySelectorAll('[role="tab"]')];
  assert.deepEqual(tabs.map((t) => t.textContent.replace(/\d+$/, "")), ["Changes", "History", "Branches", "Stashes"]);
  tabs[1].click();
  await until(() => m.el.querySelectorAll(".m-scm-log-row").length === 2);
  assert.ok(m.el.querySelector(".m-scm-log-row svg circle"));
  assert.equal(m.el.querySelector(".m-scm-headref").textContent, "main");
  m.el.querySelector(".m-scm-log-row").click();
  await until(() => m.el.querySelector(".m-scm-commit-files .m-scm-file"));

  // branches tab
  await repo.createBranch("feature");
  tabs[2].click();
  await until(() => [...m.el.querySelectorAll(".m-scm-branch-row .m-scm-name")].some((n) => n.textContent === "feature"));
  m.dispose();
});

test("SourceControl: conflicts banner and resolver", async () => {
  const fs = memFs();
  const repo = await initRepo(fs, { author });
  await fs.writeFile("/f.txt", "1\n2\n"); await repo.add("."); await repo.commit({ message: "base" });
  await repo.createBranch("x", { checkout: true });
  await fs.writeFile("/f.txt", "X\n2\n"); await repo.add("."); await repo.commit({ message: "x" });
  await repo.checkout("main");
  await fs.writeFile("/f.txt", "M\n2\n"); await repo.add("."); await repo.commit({ message: "m" });
  const r = await repo.merge("x");
  assert.equal(r.kind, "conflicts");
  const m = mount(() => h(SourceControl, { repo, motion: false }));
  await until(() => m.el.querySelector(".m-scm-op"));
  assert.match(m.el.querySelector(".m-scm-op").textContent, /Merging: 1 conflicts left/);
  m.el.querySelector('[data-status="conflicted"] .m-scm-file-row').click();
  await until(() => m.el.querySelector(".m-scm-conflict"));
  const take = [...m.el.querySelectorAll(".m-scm-conflict-head button")].find((b) => b.textContent === "Take incoming");
  take.click();
  await until(() => !repo.changes().some((c) => c.conflicted));
  assert.equal(new TextDecoder().decode(await fs.readFile("/f.txt")), "X\n2\n");
  await until(() => /conflicts resolved/.test(m.el.querySelector(".m-scm-op")?.textContent ?? ""));
  [...m.el.querySelectorAll(".m-scm-op button")].find((b) => b.textContent === "Continue").click();
  await until(() => repo.operation() === null);
  assert.equal((await repo.log())[0].commit.parents.length, 2);
  m.dispose();
});

test("SourceControl: without a repository it offers init and clone", async () => {
  const repo = signal(null);
  let inited = 0;
  const m = mount(() => h(SourceControl, { repo, onInit: () => { inited++; }, onClone: async () => {} }));
  await tick();
  const buttons = [...m.el.querySelectorAll("button")].map((b) => b.textContent);
  assert.ok(buttons.includes("Initialize repository") && buttons.includes("Clone…"));
  [...m.el.querySelectorAll("button")].find((b) => b.textContent === "Initialize repository").click();
  await tick();
  assert.equal(inited, 1);
  m.dispose();
});

test("SourceControl: blame shows each line's commit, grouped", async () => {
  const fs = memFs();
  const repo = await initRepo(fs, { author });
  await fs.writeFile("/b.txt", "one\ntwo\n"); await repo.add("."); await repo.commit({ message: "first two" });
  await fs.writeFile("/b.txt", "one\ntwo\nthree\n"); await repo.add("."); await repo.commit({ message: "third line" });
  await fs.writeFile("/b.txt", "one\ntwo\nthree!\n"); await repo.refresh();
  const m = mount(() => h(SourceControl, { repo, motion: false }));
  await until(() => m.el.querySelector('[data-status="modified"]'));
  [...m.el.querySelectorAll('[data-status="modified"] button')].find((b) => b.getAttribute("aria-label") === "Blame").click();
  const rows = await until(() => { const r = document.querySelectorAll(".m-scm-blame-row"); return r.length === 3 && r; });
  assert.deepEqual([...document.querySelectorAll(".m-scm-blame-sum")].map((n) => n.textContent), ["first two", "third line"]);
  assert.equal(rows[2].querySelector(".m-scm-code").textContent, "three");
  m.dispose();
});

test("SourceControl: called without props it shows the no-repository state", async () => {
  const m = mount(() => SourceControl());
  await tick();
  assert.ok(m.el.querySelector(".m-scm"));
  m.dispose();
});

test("SourceControl: the commit box placeholder is text and follows amend; Turkish texts with the tr pack", async () => {
  const { messages, setLocale } = await import("../../../core/i18n.ts");
  const { default: tr } = await import("../../../i18n/tr.ts");
  const fs = memFs();
  const repo = await initRepo(fs, { author });
  await fs.writeFile("/x.txt", "x\n"); await repo.add("."); await repo.commit({ message: "x" });
  const m = mount(() => h(SourceControl, { repo, motion: false }));
  await until(() => m.el.querySelector(".m-scm-commit textarea"));
  const ta = m.el.querySelector(".m-scm-commit textarea");
  assert.equal(ta.getAttribute("placeholder"), "Message (Ctrl+Enter to commit)");
  const amendBtn = m.el.querySelector(".m-scm-commit .m-scm-amend");
  amendBtn.click();
  assert.equal(amendBtn.getAttribute("aria-pressed"), "true");
  await tick();
  assert.equal(ta.getAttribute("placeholder"), "Message (empty: keep the last one)");
  m.dispose();
  messages("tr", tr); await setLocale("tr");
  try {
    const t2 = mount(() => h(SourceControl, { repo, motion: false }));
    await until(() => t2.el.querySelector('[role="tab"]'));
    assert.deepEqual([...t2.el.querySelectorAll('[role="tab"]')].map((x) => x.textContent.replace(/\d+$/, "")), ["Değişiklikler", "Geçmiş", "Dallar", "Raf"]);
    assert.equal(t2.el.querySelector(".m-scm-commit textarea").getAttribute("placeholder"), "Mesaj (Ctrl+Enter ile commit)");
    t2.dispose();
  } finally { await setLocale("en"); }
});

test("SourceControl dialogs: Dialog's own body and footer, labelled fields, nothing wider than the body", async () => {
  const { readFileSync } = await import("node:fs");
  const { closeAll } = await import("../../overlays/dialog/index.ts");
  closeAll(); await tick();
  const fs = memFs();
  const repo = await initRepo(fs, { author });
  await fs.writeFile("/x.txt", "x\n"); await repo.add("."); await repo.commit({ message: "x" });
  const m = mount(() => h(SourceControl, { repo, motion: false, onClone: async () => {} }));
  await until(() => m.el.querySelector(".m-scm-branches") || m.el.querySelector('[role="tab"]'));
  // the branches tab's "Add" opens the add-remote dialog
  [...m.el.querySelectorAll('[role="tab"]')].find((x) => /Branches/.test(x.textContent)).click();
  await until(() => [...m.el.querySelectorAll(".m-scm-branches button")].some((b) => b.textContent === "Add"));
  [...m.el.querySelectorAll(".m-scm-branches button")].find((b) => b.textContent === "Add").click();
  const dlg = await until(() => document.querySelector(".m-dialog"));
  const body = dlg.querySelector(".m-dialog-body"), foot = dlg.querySelector(".m-dialog-foot");
  assert.ok(body.querySelector("form.m-scm-form"), "the fields are in Dialog's body");
  assert.equal(body.querySelectorAll(".m-field label, label").length >= 2, true, "each field has its label");
  const form = body.querySelector("form");
  const submit = [...foot.querySelectorAll("button")].find((b) => b.textContent === "Add remote");
  assert.equal(submit.getAttribute("type"), "submit");
  assert.equal(submit.getAttribute("form"), form.id, "the footer's button submits the body's form");
  assert.ok([...foot.querySelectorAll("button")].some((b) => b.textContent === "Cancel"));
  [...foot.querySelectorAll("button")].find((b) => b.textContent === "Cancel").click();
  await until(() => !document.querySelector(".m-dialog"));
  // the stylesheet never gives the form a width of its own (that pushed it past a small dialog's body)
  const css = readFileSync(new URL("./source-control.css", import.meta.url), "utf8");
  const formRules = css.split("}").filter((r) => /\.m-scm-form\b[^{]*\{/.test(r)).join("}");
  const widths = [...formRules.matchAll(/(?:^|[;{\s])((?:min-)?(?:inline-size|width))\s*:\s*([^;}]+)/g)].map((x) => x[2].trim());
  assert.ok(widths.every((w) => w === "0" || w === "100%"), `form widths: ${widths}`);
  m.dispose();
});

// ---------- signing in: clone with a token in the URL, then push ----------
// A bare repository served over smart HTTP by the git CLI (through a stubbed fetch); like GitHub it answers 401 to a
// request without the right Basic credentials.
async function authServer(t) {
  const { mkdtempSync, mkdirSync, writeFileSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { spawnSync } = await import("node:child_process");
  const git = (cwd, ...a) => { const r = spawnSync("git", a, { cwd, encoding: "utf8", env: { ...process.env, GIT_AUTHOR_NAME: "A", GIT_AUTHOR_EMAIL: "a@x", GIT_COMMITTER_NAME: "A", GIT_COMMITTER_EMAIL: "a@x" } }); if (r.status) throw new Error(r.stderr); return r.stdout.trim(); };
  const root = mkdtempSync(join(tmpdir(), "scm-auth-")), origin = join(root, "origin.git"), work = join(root, "work");
  mkdirSync(work);
  git(root, "init", "-q", "--bare", "-b", "main", origin); git(origin, "config", "http.receivepack", "true");
  git(work, "init", "-q", "-b", "main"); writeFileSync(join(work, "a.txt"), "a\n"); git(work, "add", "."); git(work, "commit", "-qm", "c1"); git(work, "push", "-q", origin, "main");
  const good = "Basic " + btoa("x-access-token:secret-token"), seen = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (u, init = {}) => {
    const auth = init.headers?.Authorization;
    seen.push(auth ?? null);
    if (auth !== good) return new Response("", { status: 401 });
    const m = /^https:\/\/example\.test\/r\.git(\/info\/refs\?service=(git-[a-z-]+)|\/(git-[a-z-]+))$/.exec(String(u));
    if (!m) return new Response("", { status: 404 });
    const service = m[2] ?? m[3];
    if (m[2]) {
      const out = spawnSync("git", [service.slice(4), "--stateless-rpc", "--advertise-refs", origin]).stdout;
      const head = `# service=${service}\n`, pkt = (head.length + 4).toString(16).padStart(4, "0") + head + "0000";
      return new Response(Buffer.concat([Buffer.from(pkt), out]), { status: 200 });
    }
    return new Response(spawnSync("git", [service.slice(4), "--stateless-rpc", origin], { input: Buffer.from(init.body) }).stdout, { status: 200 });
  };
  t.after(() => { globalThis.fetch = realFetch; rmSync(root, { recursive: true, force: true }); });
  return { seen, lastSubject: () => git(origin, "log", "-1", "--format=%s", "main") };
}
const vaultOf = () => { const m = new Map(); return { m, async get(k) { return m.get(k); }, async set(k, v) { m.set(k, v); }, async remove(k) { m.delete(k); } }; };
const setInput = (el, v) => { el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); };
// the footer's submit button belongs to the body's form (form="…"); the test DOM does not submit through it, so submit the form
const submitDialog = () => document.querySelector(".m-dialog form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
const dialogButton = (label) => [...document.querySelectorAll(".m-dialog button")].find((b) => b.textContent === label);

test("SourceControl: a token typed into the clone URL goes to the vault, not .git/config; push then signs in with it", async (t) => {
  const { clone } = await import("../../../git/index.ts");
  const { closeAll } = await import("../../overlays/dialog/index.ts");
  closeAll(); await tick();
  const srv = await authServer(t);
  const fs = memFs(), vault = vaultOf(), repo = signal(null);
  let clonedFrom = null;
  const onClone = async (url, o) => { clonedFrom = url; repo.set(await clone(fs, url, { ...o, author })); };
  const m = mount(() => h(SourceControl, { repo, vault, onClone, motion: false }));
  (await until(() => [...m.el.querySelectorAll("button")].find((b) => b.textContent === "Clone…"))).click();
  const dlg = await until(() => document.querySelector(".m-dialog"));
  setInput(dlg.querySelector('input[type="url"]'), "https://x-access-token:secret-token@example.test/r.git");
  submitDialog();
  await until(() => repo());
  assert.equal(clonedFrom, "https://example.test/r.git", "the host app gets the URL without credentials");
  assert.deepEqual(await vault.get("git:example.test"), { username: "x-access-token", token: "secret-token" });
  const config = new TextDecoder().decode(await fs.readFile("/.git/config"));
  assert.ok(!config.includes("secret-token"), config);
  // a commit, then "Commit & push" pushes with the kept token: no sign-in dialog, no second request without credentials
  await fs.writeFile("/b.txt", "b\n");
  await repo().add(".");
  setInput(m.el.querySelector(".m-scm-commit textarea, textarea"), "b from the panel");
  const before = srv.seen.length;
  [...m.el.querySelectorAll("button")].find((b) => b.textContent === "Commit & push").click();
  await until(() => srv.lastSubject() === "b from the panel", 8000);
  assert.equal(document.querySelector(".m-dialog"), null, "no sign-in was asked");
  assert.ok(srv.seen.slice(before).every(Boolean), "every push request carried the token");
  m.dispose();
});

test("SourceControl: a closed sign-in is not a dead end: the error toast's Sign in keeps the token, the next push uses it", async (t) => {
  const { clone } = await import("../../../git/index.ts");
  const { closeAll } = await import("../../overlays/dialog/index.ts");
  const { toast } = await import("../../overlays/toast/index.ts");
  closeAll(); toast.clear(); await tick();
  const srv = await authServer(t);
  const fs = memFs();
  // cloned with a one-time sign-in: .git/config has the plain URL, the panel has no token yet
  const repo = signal(await clone(fs, "https://example.test/r.git", { author, auth: () => ({ username: "x-access-token", password: "secret-token" }) }));
  const m = mount(() => h(SourceControl, { repo, motion: false }));   // no vault: the token is kept in memory
  await fs.writeFile("/c.txt", "c\n"); await repo().add("."); await repo().commit({ message: "c" });
  const sync = await until(() => m.el.querySelector(".m-scm-sync"));
  sync.click();
  // the remote says 401: the sign-in dialog; the user closes it
  await until(() => dialogButton("Cancel"));
  dialogButton("Cancel").click();
  const item = await until(() => toast.list().find((x) => x.kind === "danger" && x.action));
  assert.match(String(item.message), /Sign-in needed/);
  assert.equal(item.action.label, "Sign in");
  // the toast's action: the sign-in dialog again; the token is kept
  const done = item.action.run();
  const pw = await until(() => document.querySelector('.m-dialog input[type="password"]'));
  setInput(pw, "secret-token");
  submitDialog();
  await done;
  await until(() => toast.list().some((x) => /Signed in/.test(String(x.message))));
  await until(() => !document.querySelector(".m-dialog"));
  // push again: no dialog, it goes through with the kept token
  sync.click();
  await until(() => srv.lastSubject() === "c", 8000);
  assert.equal(document.querySelector(".m-dialog"), null);
  toast.clear(); m.dispose();
});
