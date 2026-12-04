// march/fs — one file-system interface for projects in the browser, with providers: memory, IndexedDB, the origin's
// private file system (OPFS), a folder on the user's disk (File System Access) and zip files. Paths are absolute
// POSIX ("/", "/src/app.tsx"); data is bytes (`readText` / `writeText` for text). Every provider can be watched: its
// own writes come back as changes, and changes made elsewhere (another tab, the desktop, an editor) come back marked
// `external`, so an IDE can warn before it overwrites them (`saveChecked`). march/git works on the same interface: a
// project with a `/.git` folder is a git working tree in every provider.
//
//   import { memoryFs, idbFs, localFs, pickFolder, readText, writeText, walk } from "march/fs";
//   const fs = idbFs("my-project");                       // kept in this browser
//   await writeText(fs, "/src/app.tsx", "export default () => <p>Hi</p>");
//   const off = fs.watch!("/", (changes) => console.log(changes));
//   const disk = localFs(await pickFolder());             // a folder on the user's computer (after a click)
//   for await (const f of walk(disk, "/", { ignore: gitignore(await readText(disk, "/.gitignore")) })) …
import { mwarn } from "../core/err.ts";

/** What a path is. */
export type FsType = "file" | "dir" | "symlink";
/** A path's kind, size and change time; `etag` changes whenever its content does (mtime and size, or the provider's). */
export interface FsStat { type: FsType; size: number; mtimeMs: number; mode?: number; etag?: string }
/** A folder entry: a name in it and its kind. */
export interface FsEntry { name: string; type: FsType }
/** Why an operation failed, as in Node: ENOENT missing, EEXIST exists, EISDIR / ENOTDIR wrong kind, ENOTEMPTY, EACCES no permission, EROFS read-only. */
export type FsCode = "ENOENT" | "EEXIST" | "EISDIR" | "ENOTDIR" | "ENOTEMPTY" | "EACCES" | "EROFS";
/** One change a watcher reports; `external` when it did not come through this FileSystem object. */
export interface FsChange { path: string; type: "add" | "change" | "remove"; external?: boolean }
/** What a provider can do: keeps data after a reload, can be written, how changes are seen. */
export interface FsCaps { persistent: boolean; writable: boolean; watch: "native" | "poll" | "none" }

/** The file system: every provider implements it (march/git uses only this much). */
export interface FileSystem {
  /** "memory", "idb", "opfs", "local", "zip", "git" or a provider's own. */
  readonly kind: string;
  readonly caps?: FsCaps;
  /** A file's bytes; ENOENT when it is missing, EISDIR for a folder. */
  readFile(path: string): Promise<Uint8Array>;
  /** Writes a file (text as UTF-8), creating its missing parent folders. */
  writeFile(path: string, data: Uint8Array | string): Promise<void>;
  /** A path's stat, or null when it is missing (no throw). */
  stat(path: string): Promise<FsStat | null>;
  /** A folder's entries (any order); ENOENT / ENOTDIR. */
  readdir(path: string): Promise<FsEntry[]>;
  /** Makes a folder and its parents; no error when it exists. */
  mkdir(path: string): Promise<void>;
  /** Removes a file, or a folder (`recursive` for a non-empty one); no error when it is missing. */
  rm(path: string, o?: { recursive?: boolean }): Promise<void>;
  /** Moves a file or folder (the target's parents are made). */
  rename(from: string, to: string): Promise<void>;
  /** Calls `cb` with batches of changes under `path` (the path itself or below it); returns the stop function. */
  watch?(path: string, cb: (changes: FsChange[]) => void): () => void;
}

/** A file-system error with Node's code and the path it is about. */
export class FsError extends Error {
  readonly code: FsCode;
  readonly path: string;
  constructor(code: FsCode, path: string, message?: string) {
    super(message ?? `${code}: ${path}`);
    this.name = "FsError"; this.code = code; this.path = path;
  }
}
const fail = (code: FsCode, path: string): never => { throw new FsError(code, path); };

// ---------------------------------------------------------------------------------------------------------- paths

/** A clean absolute path: one leading "/", no "." or "..", no double or trailing slash ("a//b/../c/" → "/a/c"). */
export function normalize(path: string): string {
  const out: string[] = [];
  for (const part of path.replace(/\\/g, "/").split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") out.pop(); else out.push(part);
  }
  return "/" + out.join("/");
}
/** Joins path parts and normalizes them (`join("/src", "../lib", "a.ts")` → "/lib/a.ts"). */
export const join = (...parts: string[]): string => normalize(parts.join("/"));
/** The folder a path is in ("/src/a.ts" → "/src"; "/" → "/"). */
export const dirname = (path: string): string => { const p = normalize(path); const i = p.lastIndexOf("/"); return i <= 0 ? "/" : p.slice(0, i); };
/** The last part of a path ("/src/a.ts" → "a.ts"; "/" → ""). */
export const basename = (path: string): string => normalize(path).split("/").pop() ?? "";
/** The extension with its dot ("a.test.ts" → ".ts"; ".gitignore" and "Makefile" → ""). */
export const extname = (path: string): string => { const b = basename(path), i = b.lastIndexOf("."); return i > 0 ? b.slice(i) : ""; };
/** Whether `path` is `dir` itself or inside it. */
export const isInside = (path: string, dir: string): boolean => { const p = normalize(path), d = normalize(dir); return d === "/" || p === d || p.startsWith(d + "/"); };
/** `path` relative to `dir` ("/src/a.ts" in "/src" → "a.ts"; the folder itself → ""; outside it: "../lib/b.ts"). */
export const relative = (dir: string, path: string): string => {
  const a = normalize(dir).split("/").filter(Boolean), b = normalize(path).split("/").filter(Boolean);
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return [...a.slice(i).map(() => ".."), ...b.slice(i)].join("/");
};

const enc = new TextEncoder(), dec = new TextDecoder();
const bytes = (d: Uint8Array | string): Uint8Array => (typeof d === "string" ? enc.encode(d) : d);
const etagOf = (mtimeMs: number, size: number): string => `${Math.round(mtimeMs).toString(36)}-${size.toString(36)}`;

// --------------------------------------------------------------------------------------------------------- helpers

/** A file's text (UTF-8). */
export const readText = async (fs: FileSystem, path: string): Promise<string> => dec.decode(await fs.readFile(path));
/** Writes text (UTF-8), making the parents. */
export const writeText = (fs: FileSystem, path: string, text: string): Promise<void> => fs.writeFile(path, text);
/** Whether a path exists. */
export const exists = async (fs: FileSystem, path: string): Promise<boolean> => (await fs.stat(path)) !== null;
/** A file's text, or `fallback` when it is missing. */
export async function readTextOr(fs: FileSystem, path: string, fallback = ""): Promise<string> {
  try { return await readText(fs, path); } catch (e) { if (e instanceof FsError && e.code === "ENOENT") return fallback; throw e; }
}

/** What `walk` skips: a path (absolute) and whether it is a folder; a skipped folder is not entered. */
export type IgnoreFn = (path: string, isDir?: boolean) => boolean;
/** Every path under `dir` (depth first, folders before their files, names in order), skipping what `ignore` says. */
export async function* walk(fs: FileSystem, dir = "/", o: { ignore?: IgnoreFn; files?: boolean } = {}): AsyncGenerator<{ path: string; type: FsType }> {
  const list = (await fs.readdir(dir)).sort((a, b) => (a.type === b.type ? (a.name < b.name ? -1 : a.name > b.name ? 1 : 0) : a.type === "dir" ? -1 : 1));
  for (const e of list) {
    const p = join(dir, e.name), isDir = e.type === "dir";
    if (o.ignore?.(p, isDir)) continue;
    if (!(o.files && isDir)) yield { path: p, type: e.type };
    if (isDir) yield* walk(fs, p, o);
  }
}
/** Copies a file or folder from one file system (or place) to another; returns how many files were copied. */
export async function copy(from: FileSystem, src: string, to: FileSystem, dst: string, o: { ignore?: IgnoreFn } = {}): Promise<number> {
  const st = await from.stat(src);
  if (!st) return fail("ENOENT", src);
  if (st.type !== "dir") { await to.writeFile(dst, await from.readFile(src)); return 1; }
  await to.mkdir(dst);
  let n = 0;
  for await (const e of walk(from, src, o)) {
    const target = join(dst, relative(src, e.path));
    if (e.type === "dir") await to.mkdir(target); else { await to.writeFile(target, await from.readFile(e.path)); n++; }
  }
  return n;
}

/** The result of a checked save: written (with the new etag), or the file changed on its side since `etag` (a conflict). */
export type SaveResult = { ok: true; etag: string | undefined } | { ok: false; theirs: Uint8Array | null; etag: string | undefined };
/**
 * Writes a file only if it is still what was read (its `etag` then): an external change in between is a conflict,
 * returned with the other side's bytes (null: deleted) so the caller can merge, keep one, or compare. `etag`
 * undefined: the file must not exist yet.
 */
export async function saveChecked(fs: FileSystem, path: string, data: Uint8Array | string, etag: string | undefined): Promise<SaveResult> {
  const st = await fs.stat(path);
  const now = st ? (st.etag ?? etagOf(st.mtimeMs, st.size)) : undefined;
  if (now !== etag) return { ok: false, theirs: st ? await fs.readFile(path) : null, etag: now };
  await fs.writeFile(path, data);
  const after = await fs.stat(path);
  return { ok: true, etag: after ? (after.etag ?? etagOf(after.mtimeMs, after.size)) : undefined };
}
/** A stat's etag (its own, or made from mtime and size). */
export const etag = (st: FsStat | null): string | undefined => (st ? (st.etag ?? etagOf(st.mtimeMs, st.size)) : undefined);

// --------------------------------------------------------------------------------------------------------- watchers

/** The watchers of one provider: changes are batched per microtask and given to each watcher whose path covers them. */
function watchers() {
  const subs = new Set<{ path: string; cb: (c: FsChange[]) => void }>();
  let queue: FsChange[] = [];
  const flush = (): void => {
    const batch = queue; queue = [];
    for (const s of [...subs]) {
      const mine = batch.filter((c) => isInside(c.path, s.path) || isInside(s.path, c.path) && c.type === "remove");
      if (mine.length) { try { s.cb(mine); } catch (e) { console.error(e); } }
    }
  };
  return {
    add(path: string, cb: (c: FsChange[]) => void): () => void {
      const s = { path: normalize(path), cb }; subs.add(s);
      return () => { subs.delete(s); };
    },
    emit(c: FsChange): void { if (!subs.size) return; if (!queue.length) queueMicrotask(flush); queue.push(c); },
    get size(): number { return subs.size; },
  };
}

// ----------------------------------------------------------------------------------------------------------- memory

interface Node { type: FsType; data?: Uint8Array; mtimeMs: number; mode?: number }
let clock = 0;
/** A strictly increasing time: two writes in one millisecond still get different etags. */
const now = (): number => { const t = Date.now(); clock = t > clock ? t : clock + 0.001; return clock; };

/** A file system over a map of path → node (shared by memory, zip and the IndexedDB cache). */
function mapFs(kind: string, map: Map<string, Node>, caps: FsCaps, after?: (op: { put?: [string, Node][]; del?: string[] }) => void, w = watchers()): FileSystem & { emit: (c: FsChange) => void } {
  if (!map.has("/")) map.set("/", { type: "dir", mtimeMs: now() });
  const ro = (p: string): void => { if (!caps.writable) fail("EROFS", p); };
  const get = (p: string): Node | undefined => map.get(p);
  const children = (dir: string): string[] => { const pre = dir === "/" ? "/" : dir + "/"; const out: string[] = []; for (const k of map.keys()) if (k !== dir && k.startsWith(pre) && !k.slice(pre.length).includes("/")) out.push(k); return out; };
  const mkdirs = (p: string, put: [string, Node][]): void => {
    const parts = p.split("/").filter(Boolean);
    let at = "";
    for (const part of parts) {
      at += "/" + part;
      const n = map.get(at);
      if (n) { if (n.type !== "dir") fail("ENOTDIR", at); continue; }
      const node: Node = { type: "dir", mtimeMs: now() };
      map.set(at, node); put.push([at, node]); w.emit({ path: at, type: "add" });
    }
  };
  const fs = {
    kind, caps,
    async readFile(path: string): Promise<Uint8Array> {
      const p = normalize(path), n = get(p);
      if (!n) return fail("ENOENT", p);
      if (n.type === "dir") return fail("EISDIR", p);
      return n.data ?? new Uint8Array(0);
    },
    async writeFile(path: string, data: Uint8Array | string): Promise<void> {
      const p = normalize(path); ro(p);
      const old = get(p);
      if (old?.type === "dir") fail("EISDIR", p);
      const put: [string, Node][] = [];
      mkdirs(dirname(p), put);
      const node: Node = { type: "file", data: bytes(data).slice(), mtimeMs: now(), ...(old?.mode !== undefined ? { mode: old.mode } : {}) };
      map.set(p, node); put.push([p, node]);
      after?.({ put });
      w.emit({ path: p, type: old ? "change" : "add" });
    },
    async stat(path: string): Promise<FsStat | null> {
      const n = get(normalize(path));
      if (!n) return null;
      const size = n.data?.length ?? 0;
      return { type: n.type, size, mtimeMs: Math.floor(n.mtimeMs), ...(n.mode !== undefined ? { mode: n.mode } : {}), etag: etagOf(n.mtimeMs * 1000, size) };
    },
    async readdir(path: string): Promise<FsEntry[]> {
      const p = normalize(path), n = get(p);
      if (!n) return fail("ENOENT", p);
      if (n.type !== "dir") return fail("ENOTDIR", p);
      return children(p).map((k) => ({ name: k.slice(k.lastIndexOf("/") + 1), type: map.get(k)!.type }));
    },
    async mkdir(path: string): Promise<void> { const p = normalize(path); ro(p); const put: [string, Node][] = []; mkdirs(p, put); if (put.length) after?.({ put }); },
    async rm(path: string, o: { recursive?: boolean } = {}): Promise<void> {
      const p = normalize(path); ro(p);
      const n = get(p);
      if (!n || p === "/" && !o.recursive) return;
      const del: string[] = [];
      if (n.type === "dir") {
        const pre = p === "/" ? "/" : p + "/";
        const under = [...map.keys()].filter((k) => k.startsWith(pre) && k !== p);
        if (under.length && !o.recursive) fail("ENOTEMPTY", p);
        for (const k of under.sort().reverse()) { map.delete(k); del.push(k); w.emit({ path: k, type: "remove" }); }
      }
      if (p !== "/") { map.delete(p); del.push(p); w.emit({ path: p, type: "remove" }); }
      after?.({ del });
    },
    async rename(from: string, to: string): Promise<void> {
      const a = normalize(from), b = normalize(to); ro(a);
      if (a === b) return;
      const n = get(a);
      if (!n) return fail("ENOENT", a);
      if (isInside(b, a)) fail("EACCES", b);
      const target = get(b);
      if (target?.type === "dir" && n.type !== "dir") fail("EISDIR", b);
      if (target?.type === "dir" && children(b).length) fail("ENOTEMPTY", b);
      const put: [string, Node][] = [], del: string[] = [];
      mkdirs(dirname(b), put);
      const moved = [...map.keys()].filter((k) => k === a || k.startsWith(a + "/"));
      for (const k of moved) {
        const nk = b + k.slice(a.length), node = map.get(k)!;
        map.delete(k); del.push(k); map.set(nk, node); put.push([nk, node]);
        w.emit({ path: k, type: "remove" }); w.emit({ path: nk, type: target && nk === b ? "change" : "add" });
      }
      after?.({ put, del });
    },
    watch: (path: string, cb: (c: FsChange[]) => void): (() => void) => w.add(path, cb),
    emit: (c: FsChange): void => w.emit(c),
  };
  return fs;
}

/** Files for a new file system: path → text or bytes ("src/a.ts" or "/src/a.ts"). */
export type FileMap = Record<string, string | Uint8Array>;
const fill = (map: Map<string, Node>, files: FileMap | undefined): void => {
  if (!files) return;
  for (const [path, data] of Object.entries(files)) {
    const p = normalize(path);
    let at = "";
    for (const part of dirname(p).split("/").filter(Boolean)) { at += "/" + part; if (!map.has(at)) map.set(at, { type: "dir", mtimeMs: now() }); }
    map.set(p, { type: "file", data: bytes(data), mtimeMs: now() });
  }
};
/** A file system in memory (gone on reload), optionally filled with `files`. */
export function memoryFs(files?: FileMap): FileSystem {
  const map = new Map<string, Node>();
  map.set("/", { type: "dir", mtimeMs: now() });
  fill(map, files);
  const { emit: _e, ...fs } = mapFs("memory", map, { persistent: false, writable: true, watch: "native" });
  return fs;
}

// --------------------------------------------------------------------------------------------------------- IndexedDB

const req = <T>(r: IDBRequest<T>): Promise<T> => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
/**
 * A file system kept in this browser's IndexedDB (database `march-fs:<name>`): the whole tree is read once into memory
 * on open (reads are instant), every write goes to memory and then to the database. Other tabs with the same name see
 * the changes (as `external`). Without IndexedDB it works in memory.
 */
export function idbFs(name: string): FileSystem & { ready: Promise<void>; close(): void } {
  const map = new Map<string, Node>();
  const g = globalThis as { indexedDB?: IDBFactory; BroadcastChannel?: typeof BroadcastChannel };
  const w = watchers();
  let db: IDBDatabase | null = null;
  let chain: Promise<unknown> = Promise.resolve();
  const channel = g.BroadcastChannel ? new g.BroadcastChannel(`march-fs:${name}`) : null;
  const persist = (op: { put?: [string, Node][]; del?: string[] }): void => {
    // the database is written in order, after the open; other tabs hear what changed
    chain = chain.then(async () => {
      if (!db) return;
      const tx = db.transaction("nodes", "readwrite"), st = tx.objectStore("nodes");
      for (const k of op.del ?? []) st.delete(k);
      for (const [k, n] of op.put ?? []) st.put({ ...n }, k);
      await new Promise<void>((ok, no) => { tx.oncomplete = () => ok(); tx.onerror = () => no(tx.error); tx.onabort = () => no(tx.error); });
      channel?.postMessage({ put: (op.put ?? []).map(([k, n]) => [k, n.type]), del: op.del ?? [] });
    }).catch((e: unknown) => console.error(`[march] ${mwarn("M3105", "a change was not saved to IndexedDB (it stays in memory). Fix: see the error below (storage quota, private mode, a deleted database)")}`, e));
  };
  const base = mapFs("idb", map, { persistent: !!g.indexedDB, writable: true, watch: "native" }, persist, w);
  const load = async (): Promise<void> => {
    if (!db) return;
    const tx = db.transaction("nodes", "readonly"), st = tx.objectStore("nodes");
    const [keys, vals] = await Promise.all([req(st.getAllKeys()), req(st.getAll())]);
    keys.forEach((k, i) => map.set(String(k), vals[i] as Node));
  };
  const ready = (async () => {
    if (!g.indexedDB) return;
    const open = g.indexedDB.open(`march-fs:${name}`, 1);
    open.onupgradeneeded = () => { open.result.createObjectStore("nodes"); };
    db = await req(open);
    // deleteIdbFs (here or in another tab) waits for every open connection: this one lets go (memory only from then)
    db.onversionchange = () => { db?.close(); db = null; };
    await load();
  })().catch((e: unknown) => { console.error(`[march] ${mwarn("M3106", "the IndexedDB file system could not open (files stay in memory only). Fix: see the error below; allow site storage, or use a memory file system")}`, e); db = null; });
  if (channel) channel.onmessage = (ev: MessageEvent<{ put: [string, FsType][]; del: string[] }>) => {
    // another tab wrote: read its nodes again, then tell the watchers
    void (async () => {
      if (!db) return;
      const tx = db.transaction("nodes", "readonly"), st = tx.objectStore("nodes");
      for (const k of ev.data.del) { if (map.delete(k)) w.emit({ path: k, type: "remove", external: true }); }
      for (const [k] of ev.data.put) {
        const n = await req(st.get(k)) as Node | undefined;
        if (!n) continue;
        const had = map.has(k); map.set(k, n);
        w.emit({ path: k, type: had ? "change" : "add", external: true });
      }
    })();
  };
  const wait = <A extends unknown[], R>(f: (...a: A) => Promise<R>) => async (...a: A): Promise<R> => { await ready; return f(...a); };
  return {
    kind: "idb", caps: base.caps!, ready,
    readFile: wait(base.readFile), writeFile: wait(base.writeFile), stat: wait(base.stat), readdir: wait(base.readdir),
    mkdir: wait(base.mkdir), rm: wait(base.rm), rename: wait(base.rename), watch: base.watch!,
    close: () => { channel?.close(); db?.close(); db = null; },
  };
}
/** Deletes an IndexedDB file system with all its files. */
export async function deleteIdbFs(name: string): Promise<void> {
  const g = globalThis as { indexedDB?: IDBFactory };
  if (g.indexedDB) await req(g.indexedDB.deleteDatabase(`march-fs:${name}`) as unknown as IDBRequest<unknown>);
}

// ----------------------------------------------------------------------------------- folders: local disk and OPFS

/** A folder handle of the File System Access API (the user's disk) or of the origin's private file system. */
export type DirHandle = FileSystemDirectoryHandle;
type Handles = FileSystemDirectoryHandle & { entries(): AsyncIterable<[string, FileSystemHandle]> };
const notFound = (e: unknown): boolean => { const n = (e as { name?: string })?.name; return n === "NotFoundError" || n === "TypeMismatchError"; };
const denied = (e: unknown): boolean => (e as { name?: string })?.name === "NotAllowedError";

/**
 * A file system over a folder handle: a folder on the user's disk (`pickFolder()`), or the origin's private file
 * system (`opfsFs`). Changes made on the disk by other programs are found by polling while the page is visible
 * (`poll` ms, default 2000; FileSystemObserver where the browser has it) and reported as `external`; `pollIgnore`
 * skips heavy folders (default node_modules and .git internals).
 */
export function localFs(root: DirHandle, o: { kind?: string; poll?: number; pollIgnore?: IgnoreFn } = {}): FileSystem & { handle: DirHandle } {
  const kind = o.kind ?? "local";
  const w = watchers();
  const parts = (p: string): string[] => normalize(p).split("/").filter(Boolean);
  const guard = async <T>(p: string, f: () => Promise<T>): Promise<T> => {
    try { return await f(); } catch (e) {
      if (e instanceof FsError) throw e;
      if (notFound(e)) return fail("ENOENT", p);
      if (denied(e)) return fail("EACCES", p);
      throw e;
    }
  };
  const dirAt = async (p: string, create = false): Promise<Handles> => {
    let d = root as Handles;
    for (const part of parts(p)) d = await d.getDirectoryHandle(part, { create }) as Handles;
    return d;
  };
  const parentOf = async (p: string, create = false): Promise<[Handles, string]> => [await dirAt(dirname(p), create), basename(p)];
  const statOf = async (p: string): Promise<FsStat | null> => {
    if (normalize(p) === "/") return { type: "dir", size: 0, mtimeMs: 0 };
    let parent: Handles, name: string;
    try { [parent, name] = await parentOf(p); } catch (e) { if (notFound(e)) return null; throw e; }
    try {
      const f = await (await parent.getFileHandle(name)).getFile();
      return { type: "file", size: f.size, mtimeMs: f.lastModified, etag: etagOf(f.lastModified, f.size) };
    } catch (e) {
      if (!notFound(e)) { if (denied(e)) fail("EACCES", p); throw e; }
    }
    try { await parent.getDirectoryHandle(name); return { type: "dir", size: 0, mtimeMs: 0 }; } catch (e) { if (notFound(e)) return null; throw e; }
  };
  // what this object wrote lately: a poll that sees it does not report it again as external
  const mine = new Map<string, string | undefined>();
  const own = async (c: FsChange): Promise<void> => { mine.set(c.path, c.type === "remove" ? undefined : etag(await statOf(c.path).catch(() => null))); w.emit(c); };
  const write = async (path: string, data: Uint8Array | string): Promise<void> => {
    const p = normalize(path);
    await guard(p, async () => {
      const had = await statOf(p);
      if (had?.type === "dir") fail("EISDIR", p);
      const [parent, name] = await parentOf(p, true);
      const fh = await parent.getFileHandle(name, { create: true });
      const out = await (fh as FileSystemFileHandle & { createWritable(): Promise<FileSystemWritableFileStream> }).createWritable();
      await out.write(bytes(data) as unknown as ArrayBuffer); await out.close();
      await own({ path: p, type: had ? "change" : "add" });
    });
  };
  const remove = async (path: string, recursive: boolean): Promise<void> => {
    const p = normalize(path);
    if (p === "/") { for (const e of await fs.readdir("/")) await remove("/" + e.name, recursive); return; }
    await guard(p, async () => {
      const st = await statOf(p);
      if (!st) return;
      if (st.type === "dir" && !recursive && (await fs.readdir(p)).length) fail("ENOTEMPTY", p);
      const [parent, name] = await parentOf(p);
      await parent.removeEntry(name, { recursive });
      await own({ path: p, type: "remove" });
    });
  };
  const fs: FileSystem & { handle: DirHandle } = {
    kind, handle: root,
    caps: { persistent: true, writable: true, watch: "poll" },
    readFile: (path) => { const p = normalize(path); return guard(p, async () => {
      const st = await statOf(p);
      if (!st) return fail("ENOENT", p);
      if (st.type === "dir") return fail("EISDIR", p);
      const [parent, name] = await parentOf(p);
      return new Uint8Array(await (await (await parent.getFileHandle(name)).getFile()).arrayBuffer());
    }); },
    writeFile: write,
    stat: (path) => guard(normalize(path), () => statOf(path)),
    readdir: (path) => { const p = normalize(path); return guard(p, async () => {
      const st = await statOf(p);
      if (!st) return fail("ENOENT", p);
      if (st.type !== "dir") return fail("ENOTDIR", p);
      const out: FsEntry[] = [];
      for await (const [name, h] of (await dirAt(p)).entries()) out.push({ name, type: h.kind === "directory" ? "dir" : "file" });
      return out;
    }); },
    mkdir: (path) => { const p = normalize(path); return guard(p, async () => {
      let d = root as Handles, at = "";
      for (const part of parts(p)) {
        at += "/" + part;
        let next: Handles | null = null;
        try { next = await d.getDirectoryHandle(part) as Handles; } catch (e) { if (!notFound(e)) throw e; }
        if (!next) {
          if ((await statOf(at))?.type === "file") fail("ENOTDIR", at);
          next = await d.getDirectoryHandle(part, { create: true }) as Handles;
          await own({ path: at, type: "add" });
        }
        d = next;
      }
    }); },
    rm: (path, o2 = {}) => remove(path, !!o2.recursive),
    rename: async (from, to) => {
      const a = normalize(from), b = normalize(to);
      if (a === b) return;
      const st = await statOf(a);
      if (!st) return fail("ENOENT", a);
      // a file the browser can move itself (same folder tree) keeps its identity; otherwise copy, then remove
      const [parent, name] = await parentOf(a);
      if (st.type === "file") {
        const fh = await parent.getFileHandle(name) as FileSystemFileHandle & { move?: (d: FileSystemDirectoryHandle, n: string) => Promise<void> };
        if (fh.move && !(await statOf(b))) {
          try { const [bp, bn] = await parentOf(b, true); await fh.move(bp, bn); await own({ path: a, type: "remove" }); await own({ path: b, type: "add" }); return; } catch { /* copy below */ }
        }
      }
      await copy(fs, a, fs, b);
      await remove(a, true);
    },
    watch: (path, cb) => {
      const off = w.add(path, cb);
      start();
      return () => { off(); if (!w.size) stop(); };
    },
  };
  // --- polling: a snapshot of etags under the root, compared while the page is visible
  const skip: IgnoreFn = o.pollIgnore ?? ((p, isDir) => !!isDir && /(^|\/)(node_modules|\.git\/objects|\.git\/logs)$/.test(p));
  let snap: Map<string, string> | null = null, timer: ReturnType<typeof setInterval> | undefined, busy = false;
  const scan = async (): Promise<Map<string, string>> => {
    const m = new Map<string, string>();
    for await (const e of walk(fs, "/", { ignore: skip })) m.set(e.path, e.type === "dir" ? "d" : etag(await statOf(e.path)) ?? "");
    return m;
  };
  const tickPoll = async (): Promise<void> => {
    const doc = (globalThis as { document?: Document }).document;
    if (busy || doc?.visibilityState === "hidden") return;
    busy = true;
    try {
      const next = await scan(), old = snap;
      snap = next;
      if (!old) return;
      for (const [p, t] of next) {
        const was = old.get(p);
        if (was === t) continue;
        if (mine.has(p) && mine.get(p) === t) { mine.delete(p); continue; }
        mine.delete(p);
        w.emit({ path: p, type: was === undefined ? "add" : "change", external: true });
      }
      for (const p of old.keys()) if (!next.has(p)) { if (mine.has(p) && mine.get(p) === undefined) { mine.delete(p); continue; } w.emit({ path: p, type: "remove", external: true }); }
    } catch { /* permission gone or folder moved: try again next time */ } finally { busy = false; }
  };
  const Observer = (globalThis as { FileSystemObserver?: new (cb: (records: { changedHandles?: unknown; relativePathComponents: string[]; type: string }[]) => void) => { observe(h: unknown, o: { recursive: boolean }): Promise<void>; disconnect(): void } }).FileSystemObserver;
  let observer: { disconnect(): void } | null = null;
  const start = (): void => {
    if (timer !== undefined || observer) return;
    if (Observer) {
      // the browser tells: each record is a path relative to the root
      const ob = new Observer((records) => { for (const r of records) {
        const p = "/" + r.relativePathComponents.join("/");
        const type = r.type === "appeared" ? "add" : r.type === "disappeared" ? "remove" : "change";
        if (mine.has(p)) { mine.delete(p); continue; }
        w.emit({ path: p, type, external: true });
      } });
      observer = ob;
      ob.observe(root, { recursive: true }).catch(() => { observer = null; ob.disconnect(); start(); });
      return;
    }
    void scan().then((m) => { snap = m; }).catch(() => {});
    timer = setInterval(() => void tickPoll(), o.poll ?? 2000);
  };
  const stop = (): void => { clearInterval(timer); timer = undefined; observer?.disconnect(); observer = null; snap = null; };
  return fs;
}

/** The origin's private file system (OPFS, kept in this browser, fast), or a folder in it. */
export async function opfsFs(dir = ""): Promise<FileSystem & { handle: DirHandle }> {
  const storage = (globalThis as { navigator?: { storage?: { getDirectory?: () => Promise<DirHandle> } } }).navigator?.storage;
  if (!storage?.getDirectory) throw new FsError("EACCES", "/", "march/fs: this browser has no origin private file system");
  let d = await storage.getDirectory();
  for (const part of normalize(dir).split("/").filter(Boolean)) d = await d.getDirectoryHandle(part, { create: true });
  return localFs(d, { kind: "opfs" });
}

/** Whether the browser can open folders on the user's disk (File System Access API). */
export const canPickFolder = (): boolean => typeof (globalThis as { showDirectoryPicker?: unknown }).showDirectoryPicker === "function";
/**
 * Asks the user for a folder on their disk (the browser's own picker; call it from a click). `id` lets the browser
 * remember where the picker was last; `mode` "readwrite" (default) asks to edit too.
 */
export async function pickFolder(o: { id?: string; mode?: "read" | "readwrite"; startIn?: DirHandle | string } = {}): Promise<DirHandle> {
  const pick = (globalThis as { showDirectoryPicker?: (o: unknown) => Promise<DirHandle> }).showDirectoryPicker;
  if (!pick) throw new FsError("EACCES", "/", "march/fs: this browser cannot open folders on the disk");
  return pick({ mode: o.mode ?? "readwrite", ...(o.id ? { id: o.id } : {}), ...(o.startIn ? { startIn: o.startIn } : {}) });
}
type PermHandle = DirHandle & { queryPermission?(o: { mode: string }): Promise<PermissionState>; requestPermission?(o: { mode: string }): Promise<PermissionState> };
/**
 * A remembered folder's permission: "granted", "prompt" (ask with `request: true`, from a click, after your own
 * explanation: the pre-prompt) or "denied".
 */
export async function folderPermission(handle: DirHandle, mode: "read" | "readwrite" = "readwrite", request = false): Promise<PermissionState> {
  const h = handle as PermHandle;
  const q = await (h.queryPermission?.({ mode }) ?? Promise.resolve<PermissionState>("granted"));
  if (q !== "prompt" || !request) return q;
  return (await h.requestPermission?.({ mode })) ?? "denied";
}
// folder handles survive a reload in IndexedDB (the browser keeps them; permission is asked again)
const HANDLES = "march-fs:handles";
const handleStore = async (mode: IDBTransactionMode): Promise<IDBObjectStore | null> => {
  const g = globalThis as { indexedDB?: IDBFactory };
  if (!g.indexedDB) return null;
  const open = g.indexedDB.open(HANDLES, 1);
  open.onupgradeneeded = () => { open.result.createObjectStore("h"); };
  return (await req(open)).transaction("h", mode).objectStore("h");
};
/** Keeps a folder handle under a key for the next visit (`recallFolder(key)`); null forgets it. */
export async function rememberFolder(key: string, handle: DirHandle | null): Promise<void> {
  const st = await handleStore("readwrite");
  if (st) await req<unknown>((handle ? st.put(handle, key) : st.delete(key)) as IDBRequest<unknown>);
}
/** A folder handle kept with `rememberFolder`, or null. */
export async function recallFolder(key: string): Promise<DirHandle | null> {
  const st = await handleStore("readonly");
  return st ? ((await req(st.get(key))) as DirHandle | undefined) ?? null : null;
}

// --------------------------------------------------------------------------------------------- views: sub and mount

/** A folder of a file system as a file system of its own (its root is `root`): a repository inside a project. */
export function subFs(fs: FileSystem, root: string): FileSystem {
  const base = normalize(root);
  const at = (p: string): string => join(base, normalize(p));   // "../x" stays inside the root
  const back = (p: string): string => "/" + relative(base, p);
  return {
    kind: fs.kind, ...(fs.caps ? { caps: fs.caps } : {}),
    readFile: (p) => fs.readFile(at(p)).catch((e: unknown) => { throw e instanceof FsError ? new FsError(e.code, normalize(p)) : e; }),
    writeFile: (p, d) => fs.writeFile(at(p), d),
    stat: (p) => fs.stat(at(p)), readdir: (p) => fs.readdir(at(p)), mkdir: (p) => fs.mkdir(at(p)),
    rm: (p, o) => fs.rm(at(p), o), rename: (a, b) => fs.rename(at(a), at(b)),
    ...(fs.watch ? { watch: (p: string, cb: (c: FsChange[]) => void) => fs.watch!(at(p), (cs) => { const mine = cs.filter((c) => isInside(c.path, base)).map((c) => ({ ...c, path: back(c.path) })); if (mine.length) cb(mine); }) } : {}),
  };
}

/** Several file systems in one tree: `mountFs({ "/": idb, "/vendor": zip })`; each path goes to its longest mount. */
export function mountFs(table: Record<string, FileSystem>): FileSystem {
  const mounts = Object.entries(table).map(([p, fs]) => [normalize(p), fs] as const).sort((a, b) => b[0].length - a[0].length);
  if (!mounts.some(([p]) => p === "/")) mounts.push(["/", memoryFs()]);
  const route = (path: string): [FileSystem, string, string] => {
    const p = normalize(path);
    for (const [m, fs] of mounts) if (isInside(p, m)) return [fs, "/" + relative(m, p), m];
    throw new Error("unreachable");
  };
  // the folders that lead to mounts below `dir` ("/vendor/pkg" shows "vendor" in "/")
  const under = (dir: string): FsEntry[] => [...new Set(mounts.filter(([m]) => m !== dir && isInside(m, dir)).map(([m]) => relative(dir, m).split("/")[0]!))].map((name) => ({ name, type: "dir" }));
  return {
    kind: "mount",
    readFile: (p) => { const [fs, q] = route(p); return fs.readFile(q); },
    writeFile: (p, d) => { const [fs, q] = route(p); return fs.writeFile(q, d); },
    stat: async (p) => { const n = normalize(p); if (mounts.some(([m]) => m === n || isInside(m, n) && m !== "/")) { const [fs, q] = route(n); return (await fs.stat(q)) ?? { type: "dir", size: 0, mtimeMs: 0 }; } const [fs, q] = route(n); return fs.stat(q); },
    readdir: async (p) => {
      const n = normalize(p), [fs, q] = route(n), extra = under(n);
      const own = await fs.readdir(q).catch((e: unknown) => { if (extra.length) return [] as FsEntry[]; throw e; });
      return [...own.filter((e) => !extra.some((x) => x.name === e.name)), ...extra];
    },
    mkdir: (p) => { const [fs, q] = route(p); return fs.mkdir(q); },
    rm: (p, o) => { const [fs, q] = route(p); return fs.rm(q, o); },
    rename: async (a, b) => {
      const [fa, qa] = route(a), [fb, qb] = route(b);
      if (fa === fb) return fa.rename(qa, qb);
      await copy(fa, qa, fb, qb); await fa.rm(qa, { recursive: true });
    },
    watch: (path, cb) => {
      const n = normalize(path);
      const offs = mounts.filter(([m]) => isInside(m, n) || isInside(n, m)).map(([m, fs]) => fs.watch?.(isInside(n, m) ? "/" + relative(m, n) : "/", (cs) => cb(cs.map((c) => ({ ...c, path: join(m, c.path) })).filter((c) => isInside(c.path, n) && route(c.path)[2] === m))));
      return () => { for (const off of offs) off?.(); };
    },
  };
}

// --------------------------------------------------------------------------------------------------------- gitignore

const globRe = (glob: string): string => {
  let s = "";
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i]!;
    if (c === "*") {
      if (glob[i + 1] === "*") {
        // "**/" any folders, "/**" everything inside, "**" anything
        if (glob[i + 2] === "/") { s += "(?:.*/)?"; i += 2; } else { s += ".*"; i++; }
      } else s += "[^/]*";
    } else if (c === "?") s += "[^/]";
    else if (c === "[") { const end = glob.indexOf("]", i + 1); if (end < 0) s += "\\["; else { let cls = glob.slice(i + 1, end); if (cls[0] === "!") cls = "^" + cls.slice(1); s += `[${cls.replace(/\\/g, "\\\\")}]`; i = end; } }
    else if (c === "\\" && i + 1 < glob.length) { s += glob[++i]!.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&"); }
    else s += c.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
  }
  return s;
};
/** A .gitignore's rules, parsed once (in file order). */
const parseIgnore = (text: string): { re: RegExp; neg: boolean; dir: boolean }[] => {
  const rules: { re: RegExp; neg: boolean; dir: boolean }[] = [];
  for (let line of text.split(/\r?\n/)) {
    if (!line || line.startsWith("#")) continue;
    line = line.replace(/(?<!\\)\s+$/, "");
    if (!line) continue;
    let neg = false;
    if (line.startsWith("!")) { neg = true; line = line.slice(1); } else if (line.startsWith("\\!") || line.startsWith("\\#")) line = line.slice(1);
    let dir = false;
    if (line.endsWith("/")) { dir = true; line = line.slice(0, -1); }
    const anchored = line.includes("/");
    if (line.startsWith("/")) line = line.slice(1);
    const body = globRe(line);
    rules.push({ re: new RegExp(anchored ? `^${body}$` : `(?:^|/)${body}$`), neg, dir });
  }
  return rules;
};
/** A path relative to `root` ("" when outside it or the root itself). */
const relTo = (root: string, path: string): string => {
  const abs = path.startsWith("/") ? normalize(path) : join(root, path);
  return !isInside(abs, root) || abs === root ? "" : relative(root, abs);
};
/**
 * A .gitignore's rules as a three-way test, as git reads them: `(path, isDir) => true` (ignored), `false` (re-included
 * by a `!` rule) or `undefined` (no rule of this file says anything), the last matching rule winning; a rule that
 * matches a folder above the path matches the path too. Nested .gitignore files: ask the deepest first and fall back
 * to the next while it answers `undefined`. Paths are absolute or relative to `base` (the file's folder).
 */
export function ignoreRules(text: string, base = "/"): (path: string, isDir?: boolean) => boolean | undefined {
  const rules = parseIgnore(text), root = normalize(base);
  return (path, isDir = false) => {
    const rel = relTo(root, path);
    if (!rel) return undefined;
    const parts = rel.split("/");
    let res: boolean | undefined;
    for (const r of rules) {
      let hit = (!r.dir || isDir) && r.re.test(rel);
      for (let i = 1; !hit && i < parts.length; i++) hit = r.re.test(parts.slice(0, i).join("/"));
      if (hit) res = !r.neg;
    }
    return res;
  };
}
/**
 * A .gitignore's rules as a yes / no test: `(path, isDir) => ignored` (paths absolute or relative to the folder the file
 * is in; `base` when it is not the root). Comments, `!` negation, `/` anchors, trailing `/` for folders, `*`, `**`,
 * `?`, `[…]`; a path inside an ignored folder stays ignored (as in git, a `!` rule cannot bring it back). The three-way
 * form for nested files: `ignoreRules`.
 */
export function gitignore(text: string, base = "/"): IgnoreFn {
  const rules = parseIgnore(text), root = normalize(base);
  const own = (rel: string, isDir: boolean): boolean => {
    let hit = false;
    for (const r of rules) if ((!r.dir || isDir) && r.re.test(rel)) hit = !r.neg;
    return hit;
  };
  return (path: string, isDir = false): boolean => {
    const rel = relTo(root, path);
    if (!rel) return false;
    const parts = rel.split("/");
    for (let i = 1; i < parts.length; i++) if (own(parts.slice(0, i).join("/"), true)) return true;
    return own(rel, isDir);
  };
}

// ---------------------------------------------------------------------------------------------------------------- zip

const CRC = /* @__PURE__ */ (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
/** CRC-32 of bytes (zip's checksum). */
export const crc32 = (d: Uint8Array): number => { let c = 0xffffffff; for (let i = 0; i < d.length; i++) c = CRC[(c ^ d[i]!) & 0xff]! ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
type Stream = new (f: string) => { readable: ReadableStream<Uint8Array>; writable: WritableStream<Uint8Array> };
const through = async (Ctor: Stream | undefined, data: Uint8Array): Promise<Uint8Array | null> => {
  if (!Ctor) return null;
  const s = new Ctor("deflate-raw");
  const out = new Response(new Blob([data as BlobPart]).stream().pipeThrough(s as unknown as ReadableWritablePair<Uint8Array, Uint8Array>));
  return new Uint8Array(await out.arrayBuffer());
};

/**
 * Reads a zip into a file system in memory (writable; `kind` "zip"): a project downloaded or dropped as a zip. Stored and
 * deflated entries; a single top folder holding everything is removed when `strip` is true (GitHub's archives).
 */
export async function zipFs(data: Uint8Array | ArrayBuffer, o: { strip?: boolean } = {}): Promise<FileSystem> {
  const z = data instanceof Uint8Array ? data : new Uint8Array(data);
  const v = new DataView(z.buffer, z.byteOffset, z.byteLength);
  let end = -1;
  for (let i = z.length - 22; i >= Math.max(0, z.length - 65557); i--) if (v.getUint32(i, true) === 0x06054b50) { end = i; break; }
  if (end < 0) throw new FsError("ENOENT", "/", "march/fs: not a zip file");
  const count = v.getUint16(end + 10, true);
  let at = v.getUint32(end + 16, true);
  const files: [string, Uint8Array][] = [];
  const Inflate = (globalThis as { DecompressionStream?: Stream }).DecompressionStream;
  for (let n = 0; n < count; n++) {
    if (v.getUint32(at, true) !== 0x02014b50) break;
    const method = v.getUint16(at + 10, true), size = v.getUint32(at + 20, true), nameLen = v.getUint16(at + 28, true);
    const extra = v.getUint16(at + 30, true), comment = v.getUint16(at + 32, true), local = v.getUint32(at + 42, true);
    const name = dec.decode(z.subarray(at + 46, at + 46 + nameLen));
    at += 46 + nameLen + extra + comment;
    if (name.endsWith("/")) { files.push([name, new Uint8Array(0)]); continue; }
    const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    const raw = z.subarray(start, start + v.getUint32(local + 18, true) || start + size);
    const body = method === 0 ? raw.slice() : method === 8 ? await through(Inflate, raw) : null;
    if (!body) throw new FsError("EACCES", name, `march/fs: cannot read ${name} (compression ${method})`);
    files.push([name, body]);
  }
  let prefix = "";
  if (o.strip) {
    const tops = new Set(files.map(([n]) => n.split("/")[0]));
    if (tops.size === 1 && files.every(([n]) => n.includes("/"))) prefix = [...tops][0] + "/";
  }
  const map = new Map<string, Node>();
  map.set("/", { type: "dir", mtimeMs: now() });
  for (const [name, body] of files) {
    const rel = name.slice(prefix.length);
    if (!rel) continue;
    if (name.endsWith("/")) { const p = normalize(rel); let a = ""; for (const part of p.split("/").filter(Boolean)) { a += "/" + part; if (!map.has(a)) map.set(a, { type: "dir", mtimeMs: now() }); } }
    else fill(map, { [rel]: body });
  }
  const { emit: _e, ...fs } = mapFs("zip", map, { persistent: false, writable: true, watch: "native" });
  return fs;
}

/** Packs a folder of a file system into a zip (deflated where the browser can, else stored); `ignore` skips paths. */
export async function toZip(fs: FileSystem, dir = "/", o: { ignore?: IgnoreFn; folder?: string } = {}): Promise<Uint8Array> {
  const Deflate = (globalThis as { CompressionStream?: Stream }).CompressionStream;
  const parts: Uint8Array[] = [], central: Uint8Array[] = [];
  let offset = 0, count = 0;
  const d = new Date(), time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  for await (const e of walk(fs, dir, o.ignore ? { ignore: o.ignore } : {})) {
    // a folder is an entry of its own ("src/"), so an empty one is kept
    const name = enc.encode((o.folder ? o.folder.replace(/\/?$/, "/") : "") + relative(dir, e.path) + (e.type === "dir" ? "/" : ""));
    const body = e.type === "dir" ? new Uint8Array(0) : await fs.readFile(e.path), crc = crc32(body);
    const packed = body.length > 64 ? await through(Deflate, body) : null;
    const use = packed && packed.length < body.length ? packed : body, method = use === body ? 0 : 8;
    const head = new Uint8Array(30 + name.length), hv = new DataView(head.buffer);
    hv.setUint32(0, 0x04034b50, true); hv.setUint16(4, 20, true); hv.setUint16(6, 0x0800, true); hv.setUint16(8, method, true);
    hv.setUint16(10, time, true); hv.setUint16(12, date, true); hv.setUint32(14, crc, true);
    hv.setUint32(18, use.length, true); hv.setUint32(22, body.length, true); hv.setUint16(26, name.length, true);
    head.set(name, 30);
    const cen = new Uint8Array(46 + name.length), cv = new DataView(cen.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true); cv.setUint16(10, method, true);
    cv.setUint16(12, time, true); cv.setUint16(14, date, true); cv.setUint32(16, crc, true); cv.setUint32(20, use.length, true);
    cv.setUint32(24, body.length, true); cv.setUint16(28, name.length, true); cv.setUint32(42, offset, true);
    cen.set(name, 46);
    parts.push(head, use); central.push(cen);
    offset += head.length + use.length; count++;
  }
  const cenSize = central.reduce((s, c) => s + c.length, 0);
  const tail = new Uint8Array(22), tv = new DataView(tail.buffer);
  tv.setUint32(0, 0x06054b50, true); tv.setUint16(8, count, true); tv.setUint16(10, count, true);
  tv.setUint32(12, cenSize, true); tv.setUint32(16, offset, true);
  const out = new Uint8Array(offset + cenSize + 22);
  let p = 0;
  for (const c of [...parts, ...central, tail]) { out.set(c, p); p += c.length; }
  return out;
}
