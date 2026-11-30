// march/fs: paths, the memory provider (Node-like errors), watchers, sub and mount views, gitignore rules, zip in and
// out, checked saves (external-change conflicts), and localFs over a fake File System Access folder (the same code
// runs on the user's disk and on OPFS). IndexedDB is not in Node: idbFs falls back to memory there.
import { test } from "node:test";
import assert from "node:assert/strict";
const fsm = await import("./index.ts");
const { memoryFs, idbFs, localFs, subFs, mountFs, gitignore, zipFs, toZip, readText, writeText, walk, copy, saveChecked, etag, normalize, join, dirname, basename, extname, relative, FsError, exists, readTextOr, crc32 } = fsm;
const tick = () => new Promise((r) => setTimeout(r, 0));
const code = async (p) => { try { await p; return "ok"; } catch (e) { return e instanceof FsError ? e.code : String(e); } };

test("paths", () => {
  assert.equal(normalize("a//b/../c/"), "/a/c");
  assert.equal(normalize("\\x\\y"), "/x/y");
  assert.equal(join("/src", "../lib", "a.ts"), "/lib/a.ts");
  assert.equal(dirname("/src/a.ts"), "/src");
  assert.equal(dirname("/a"), "/");
  assert.equal(basename("/src/a.ts"), "a.ts");
  assert.equal(extname("a.test.ts"), ".ts");
  assert.equal(extname(".gitignore"), "");
  assert.equal(relative("/src", "/src/x/a.ts"), "x/a.ts");
  assert.equal(relative("/", "/a"), "a");
  assert.equal(relative("/src", "/src"), "");
  assert.equal(relative("/src", "/srcx/a.ts"), "../srcx/a.ts", "a path outside the folder gets ../ steps");
  assert.equal(relative("/src/x", "/lib/b.ts"), "../../lib/b.ts");
});

test("memory: write makes parents, read, stat, readdir, errors like Node", async () => {
  const fs = memoryFs({ "README.md": "# hi" });
  await writeText(fs, "/src/app/main.tsx", "x");
  assert.equal(await readText(fs, "/src/app/main.tsx"), "x");
  assert.equal(await readText(fs, "/README.md"), "# hi");
  assert.equal((await fs.stat("/src")).type, "dir");
  assert.equal(await fs.stat("/nope"), null);
  assert.deepEqual((await fs.readdir("/")).map((e) => e.name).sort(), ["README.md", "src"]);
  assert.equal(await code(fs.readFile("/nope")), "ENOENT");
  assert.equal(await code(fs.readFile("/src")), "EISDIR");
  assert.equal(await code(fs.readdir("/README.md")), "ENOTDIR");
  assert.equal(await code(fs.rm("/src")), "ENOTEMPTY");
  assert.equal(await code(fs.rm("/missing")), "ok");
  assert.equal(await code(fs.writeFile("/README.md/x", "y")), "ENOTDIR");
  await fs.mkdir("/src/app");
  await fs.rm("/src", { recursive: true });
  assert.equal(await exists(fs, "/src/app/main.tsx"), false);
  assert.equal(await readTextOr(fs, "/none", "fallback"), "fallback");
  // bytes stay bytes
  await fs.writeFile("/b.bin", new Uint8Array([0, 255, 7]));
  assert.deepEqual([...await fs.readFile("/b.bin")], [0, 255, 7]);
});

test("memory: rename moves a folder with everything in it; a folder cannot go into itself", async () => {
  const fs = memoryFs({ "a/x.ts": "1", "a/b/y.ts": "2" });
  await fs.rename("/a", "/z/a2");
  assert.equal(await readText(fs, "/z/a2/b/y.ts"), "2");
  assert.equal(await fs.stat("/a"), null);
  assert.equal(await code(fs.rename("/z", "/z/a2/in")), "EACCES");
  assert.equal(await code(fs.rename("/missing", "/q")), "ENOENT");
});

test("watch: batched changes under the watched path, add / change / remove", async () => {
  const fs = memoryFs();
  const seen = [];
  const off = fs.watch("/src", (cs) => seen.push(...cs.map((c) => `${c.type} ${c.path}`)));
  await writeText(fs, "/src/a.ts", "1");
  await writeText(fs, "/src/a.ts", "2");
  await writeText(fs, "/other.ts", "x");
  await fs.rm("/src/a.ts");
  await tick();
  assert.deepEqual(seen, ["add /src", "add /src/a.ts", "change /src/a.ts", "remove /src/a.ts"]);
  off();
  await writeText(fs, "/src/b.ts", "1"); await tick();
  assert.equal(seen.length, 4);
});

test("walk skips ignored folders; copy between file systems", async () => {
  const a = memoryFs({ "src/a.ts": "a", "node_modules/x/i.js": "x", "dist/o.js": "o", ".gitignore": "node_modules/\n/dist\n" });
  const ig = gitignore(await readText(a, "/.gitignore"));
  const paths = [];
  for await (const e of walk(a, "/", { ignore: ig })) paths.push(e.path);
  assert.deepEqual(paths, ["/src", "/src/a.ts", "/.gitignore"]);
  const b = memoryFs();
  assert.equal(await copy(a, "/src", b, "/lib", { ignore: ig }), 1);
  assert.equal(await readText(b, "/lib/a.ts"), "a");
});

test("gitignore: anchors, folders, negation, globs, ignored parents", () => {
  const ig = gitignore(["# comment", "*.log", "!keep.log", "/build", "out/", "docs/**/*.tmp", "a?c", "[Tt]emp", "\\#hash"].join("\n"));
  assert.equal(ig("/x/err.log"), true);
  assert.equal(ig("/keep.log"), false);
  assert.equal(ig("/build"), true);
  assert.equal(ig("/src/build"), false);
  assert.equal(ig("/src/out", true), true);
  assert.equal(ig("/src/out", false), false);
  assert.equal(ig("/src/out/file.js"), true);
  assert.equal(ig("/docs/a/b/c.tmp"), true);
  assert.equal(ig("/docs/c.tmp"), true);
  assert.equal(ig("/abc"), true);
  assert.equal(ig("/abbc"), false);
  assert.equal(ig("/Temp"), true);
  assert.equal(ig("/#hash"), true);
  assert.equal(ig("src/ok.ts"), false);
  // a nested .gitignore applies under its own folder only
  const sub = gitignore("*.gen.ts", "/pkg");
  assert.equal(sub("/pkg/x.gen.ts"), true);
  assert.equal(sub("/x.gen.ts"), false);
});

test("ignoreRules: three-way answers for nested .gitignore files (undefined: this file says nothing)", () => {
  const { ignoreRules } = fsm;
  const root = ignoreRules("*.log\nbuild/\n");
  const pkg = ignoreRules("!keep.log\n", "/pkg");
  assert.equal(root("/a.log"), true);
  assert.equal(root("/src/a.ts"), undefined);
  assert.equal(root("/build/x.js"), true);
  assert.equal(pkg("/pkg/keep.log"), false);
  assert.equal(pkg("/pkg/other.log"), undefined);
  assert.equal(pkg("/elsewhere/keep.log"), undefined);
  // the deepest file first, then the next: keep.log comes back, other.log stays ignored
  const ask = (p) => pkg(p) ?? root(p) ?? false;
  assert.equal(ask("/pkg/keep.log"), false);
  assert.equal(ask("/pkg/other.log"), true);
  // relative paths work too, and the yes / no form agrees where both speak
  assert.equal(root("a.log"), true);
  assert.equal(gitignore("*.log\nbuild/\n")("/build/x.js"), true);
});

test("subFs: a folder as its own root, watch paths relative to it", async () => {
  const fs = memoryFs({ "repo/a.txt": "A", "other.txt": "O" });
  const r = subFs(fs, "/repo");
  assert.equal(await readText(r, "/a.txt"), "A");
  assert.deepEqual((await r.readdir("/")).map((e) => e.name), ["a.txt"]);
  const seen = [];
  r.watch("/", (cs) => seen.push(...cs.map((c) => c.path)));
  await writeText(r, "/b.txt", "B"); await writeText(fs, "/x.txt", "x"); await tick();
  assert.deepEqual(seen, ["/b.txt"]);
  assert.equal(await readText(fs, "/repo/b.txt"), "B");
  assert.equal((await code(r.readFile("/zz"))), "ENOENT");
  assert.equal((await code(r.readFile("../other.txt"))), "ENOENT", "../ does not leave the root");
});

test("mountFs: longest mount wins, mounts show in readdir, rename across mounts copies", async () => {
  const root = memoryFs({ "src/a.ts": "a" }), vendor = memoryFs({ "lib.js": "L" });
  const fs = mountFs({ "/": root, "/vendor/pkg": vendor });
  assert.equal(await readText(fs, "/vendor/pkg/lib.js"), "L");
  assert.deepEqual((await fs.readdir("/")).map((e) => e.name).sort(), ["src", "vendor"]);
  assert.deepEqual((await fs.readdir("/vendor")).map((e) => e.name), ["pkg"]);
  assert.equal((await fs.stat("/vendor")).type, "dir");
  await fs.rename("/vendor/pkg/lib.js", "/src/lib.js");
  assert.equal(await readText(root, "/src/lib.js"), "L");
  assert.equal(await vendor.stat("/lib.js"), null);
  const seen = [];
  fs.watch("/", (cs) => seen.push(...cs.map((c) => c.path)));
  await writeText(fs, "/vendor/pkg/n.js", "n"); await tick();
  assert.deepEqual(seen, ["/vendor/pkg/n.js"]);
});

test("zip: toZip then zipFs gives the same tree (deflated and stored), strip removes one top folder", async () => {
  const big = "export const x = 1;\n".repeat(200);
  const fs = memoryFs({ "src/a.ts": big, "b.bin": new Uint8Array([1, 2, 3]), "empty.txt": "" });
  await fs.mkdir("/empty-dir");
  const z = await toZip(fs, "/", { folder: "proj" });
  assert.equal(new DataView(z.buffer).getUint32(0, true), 0x04034b50);
  const back = await zipFs(z, { strip: true });
  assert.equal(back.kind, "zip");
  assert.equal(await readText(back, "/src/a.ts"), big);
  assert.deepEqual([...await back.readFile("/b.bin")], [1, 2, 3]);
  assert.equal(await readText(back, "/empty.txt"), "");
  assert.equal((await back.stat("/empty-dir"))?.type, "dir", "an empty folder is kept");
  const kept = await zipFs(z);
  assert.equal((await kept.stat("/proj")).type, "dir");
  assert.equal(crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
  await assert.rejects(zipFs(new Uint8Array(30)), FsError);
});

test("saveChecked: writes while the file is unchanged, reports a conflict after an outside change", async () => {
  const fs = memoryFs({ "a.ts": "v1" });
  const t1 = etag(await fs.stat("/a.ts"));
  const r1 = await saveChecked(fs, "/a.ts", "mine", t1);
  assert.equal(r1.ok, true);
  await writeText(fs, "/a.ts", "theirs");
  const r2 = await saveChecked(fs, "/a.ts", "mine again", r1.etag);
  assert.equal(r2.ok, false);
  assert.equal(new TextDecoder().decode(r2.theirs), "theirs");
  assert.equal(await readText(fs, "/a.ts"), "theirs");
  assert.equal((await saveChecked(fs, "/new.ts", "n", undefined)).ok, true);
  assert.equal((await saveChecked(fs, "/new.ts", "n", undefined)).ok, false);
});

test("idbFs without IndexedDB works in memory", async () => {
  const fs = idbFs("t");
  await fs.ready;
  await writeText(fs, "/a.txt", "x");
  assert.equal(await readText(fs, "/a.txt"), "x");
  assert.equal(fs.caps.persistent, false);
  fs.close();
});

// a minimal File System Access folder, as the browser gives it (the disk and OPFS share this API)
function fakeDir(name = "") {
  const kids = new Map();
  const nf = () => Object.assign(new Error("not found"), { name: "NotFoundError" });
  const dir = {
    kind: "directory", name,
    async getDirectoryHandle(n, o = {}) { const k = kids.get(n); if (k?.kind === "directory") return k; if (k) throw Object.assign(new Error("type"), { name: "TypeMismatchError" }); if (!o.create) throw nf(); const d = fakeDir(n); kids.set(n, d); return d; },
    async getFileHandle(n, o = {}) {
      const k = kids.get(n); if (k?.kind === "file") return k; if (k) throw Object.assign(new Error("type"), { name: "TypeMismatchError" }); if (!o.create) throw nf();
      const f = { kind: "file", name: n, data: new Uint8Array(0), t: Date.now(),
        async getFile() { const d = f.data; return { size: d.length, lastModified: f.t, arrayBuffer: async () => d.buffer.slice(d.byteOffset, d.byteOffset + d.length) }; },
        async createWritable() { let buf = new Uint8Array(0); return { async write(x) { buf = new Uint8Array(x); }, async close() { f.data = buf; f.t = Date.now() + Math.random(); } }; } };
      kids.set(n, f); return f;
    },
    async removeEntry(n, o = {}) { const k = kids.get(n); if (!k) throw nf(); if (k.kind === "directory" && k._kids.size && !o.recursive) throw Object.assign(new Error("ne"), { name: "InvalidModificationError" }); kids.delete(n); },
    async *entries() { yield* kids.entries(); },
    _kids: kids,
  };
  return dir;
}

test("localFs over a folder handle: the same contract as memory", async () => {
  const fs = localFs(fakeDir(), { poll: 10 });
  await writeText(fs, "/src/a.ts", "A");
  assert.equal(await readText(fs, "/src/a.ts"), "A");
  assert.equal((await fs.stat("/src")).type, "dir");
  assert.equal(await fs.stat("/src/none"), null);
  assert.equal(await fs.stat("/none/deeper"), null);
  assert.equal(await code(fs.readFile("/none")), "ENOENT");
  assert.equal(await code(fs.readFile("/src")), "EISDIR");
  assert.equal(await code(fs.rm("/src")), "ENOTEMPTY");
  await fs.mkdir("/x/y");
  assert.deepEqual((await fs.readdir("/")).map((e) => e.name).sort(), ["src", "x"]);
  await fs.rename("/src", "/lib");
  assert.equal(await readText(fs, "/lib/a.ts"), "A");
  assert.equal(await fs.stat("/src"), null);
  await fs.rm("/lib", { recursive: true });
  assert.equal(await fs.stat("/lib"), null);
});

test("localFs: own writes are reported once, changes made outside are found by polling as external", async () => {
  const root = fakeDir();
  const fs = localFs(root, { poll: 15 });
  await writeText(fs, "/a.txt", "1");
  const seen = [];
  const off = fs.watch("/", (cs) => seen.push(...cs.map((c) => `${c.type} ${c.path}${c.external ? " ext" : ""}`)));
  await new Promise((r) => setTimeout(r, 40));
  await writeText(fs, "/a.txt", "2");
  // another program writes the disk
  const other = localFs(root);
  await writeText(other, "/b.txt", "outside");
  await new Promise((r) => setTimeout(r, 80));
  off();
  assert.ok(seen.includes("change /a.txt"), seen.join(", "));
  assert.ok(!seen.includes("change /a.txt ext"), seen.join(", "));
  assert.ok(seen.includes("add /b.txt ext"), seen.join(", "));
});
