// march/git — objects: blob, tree, commit, tag. Encoding/decoding, the loose store and pack files (.pack + .idx v2),
// exactly the formats desktop git writes, so a repository made here opens in any git and the other way round.
import { utf8, text, toHex, fromHex, concat, sha1, sha1Bytes } from "./bytes.ts";
import { inflate, deflate } from "./zlib.ts";
import { type FileSystem, join, tryRead } from "./fs.ts";

export type ObjectType = "blob" | "tree" | "commit" | "tag";
export interface GitObject { type: ObjectType; data: Uint8Array }
export interface TreeEntry { mode: string; name: string; oid: string }
export interface Person { name: string; email: string; timestamp: number; timezoneOffset: number }
export interface Commit { tree: string; parents: string[]; author: Person; committer: Person; message: string; gpgsig?: string | undefined }
export interface Tag { object: string; type: ObjectType; tag: string; tagger?: Person | undefined; message: string }

// ---------- encoding ----------
export const objectBytes = (type: ObjectType, data: Uint8Array): Uint8Array => concat([utf8(`${type} ${data.length}\0`), data]);
/** The oid (SHA-1) git gives an object of this type and content. */
export const hashObject = (type: ObjectType, data: Uint8Array): Promise<string> => sha1(objectBytes(type, data));

const treeSortKey = (e: TreeEntry) => (e.mode === "40000" ? e.name + "/" : e.name);
/** A tree object's bytes from its entries (sorted the way git sorts them). */
export function encodeTree(entries: TreeEntry[]): Uint8Array {
  const sorted = [...entries].sort((a, b) => { const x = treeSortKey(a), y = treeSortKey(b); return x < y ? -1 : x > y ? 1 : 0; });
  return concat(sorted.flatMap((e) => [utf8(`${e.mode} ${e.name}\0`), fromHex(e.oid)]));
}
/** A tree object's entries (mode, name, oid). */
export function decodeTree(b: Uint8Array): TreeEntry[] {
  const out: TreeEntry[] = [];
  for (let i = 0; i < b.length;) {
    const sp = b.indexOf(32, i), nul = b.indexOf(0, sp);
    out.push({ mode: text(b.subarray(i, sp)), name: text(b.subarray(sp + 1, nul)), oid: toHex(b.subarray(nul + 1, nul + 21)) });
    i = nul + 21;
  }
  return out;
}
const tz = (m: number) => { const s = m <= 0 ? "+" : "-", a = Math.abs(m); return s + String(Math.floor(a / 60)).padStart(2, "0") + String(a % 60).padStart(2, "0"); };
export const formatPerson = (p: Person): string => `${p.name} <${p.email}> ${p.timestamp} ${tz(p.timezoneOffset)}`;
export function parsePerson(s: string): Person {
  const m = /^(.*?) <(.*?)> (\d+) ([+-])(\d\d)(\d\d)$/.exec(s);
  if (!m) return { name: s, email: "", timestamp: 0, timezoneOffset: 0 };
  const off = Number(m[5]) * 60 + Number(m[6]);
  return { name: m[1]!, email: m[2]!, timestamp: Number(m[3]), timezoneOffset: m[4] === "+" ? -off : off };
}
/** A commit object's bytes (tree, parents, author, committer, message). */
export function encodeCommit(c: Commit): Uint8Array {
  let s = `tree ${c.tree}\n`;
  for (const p of c.parents) s += `parent ${p}\n`;
  s += `author ${formatPerson(c.author)}\ncommitter ${formatPerson(c.committer)}\n`;
  if (c.gpgsig) s += `gpgsig ${c.gpgsig.replace(/\n/g, "\n ")}\n`;
  return utf8(s + "\n" + c.message);
}
function headers(b: Uint8Array): { h: [string, string][]; message: string } {
  const s = text(b), end = s.indexOf("\n\n"), head = end < 0 ? s : s.slice(0, end), h: [string, string][] = [];
  for (const line of head.split("\n")) {
    if (line.startsWith(" ") && h.length) h[h.length - 1]![1] += "\n" + line.slice(1);
    else { const i = line.indexOf(" "); h.push([line.slice(0, i), line.slice(i + 1)]); }
  }
  return { h, message: end < 0 ? "" : s.slice(end + 2) };
}
/** A commit object's fields from its bytes. */
export function decodeCommit(b: Uint8Array): Commit {
  const { h, message } = headers(b);
  const c: Commit = { tree: "", parents: [], author: parsePerson(""), committer: parsePerson(""), message };
  for (const [k, v] of h) {
    if (k === "tree") c.tree = v; else if (k === "parent") c.parents.push(v);
    else if (k === "author") c.author = parsePerson(v); else if (k === "committer") c.committer = parsePerson(v);
    else if (k === "gpgsig") c.gpgsig = v;
  }
  return c;
}
export function encodeTag(t: Tag): Uint8Array {
  let s = `object ${t.object}\ntype ${t.type}\ntag ${t.tag}\n`;
  if (t.tagger) s += `tagger ${formatPerson(t.tagger)}\n`;
  return utf8(s + "\n" + t.message);
}
export function decodeTag(b: Uint8Array): Tag {
  const { h, message } = headers(b);
  const t: Tag = { object: "", type: "commit", tag: "", message };
  for (const [k, v] of h) {
    if (k === "object") t.object = v; else if (k === "type") t.type = v as ObjectType;
    else if (k === "tag") t.tag = v; else if (k === "tagger") t.tagger = parsePerson(v);
  }
  return t;
}

// ---------- pack files ----------
const TYPES: (ObjectType | undefined)[] = [undefined, "commit", "tree", "blob", "tag"];
const TYPE_NUM: Record<ObjectType, number> = { commit: 1, tree: 2, blob: 3, tag: 4 };

let CRC: Uint32Array | undefined;
export function crc32(b: Uint8Array): number {
  if (!CRC) { CRC = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c >>> 0; } }
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Applies a git delta to its base. */
export function applyDelta(base: Uint8Array, delta: Uint8Array): Uint8Array {
  let p = 0;
  const varint = () => { let v = 0, s = 0, c; do { c = delta[p++]; v |= (c! & 0x7f) << s; s += 7; } while (c! & 0x80); return v; };
  varint(); const size = varint();
  const out = new Uint8Array(size); let o = 0;
  while (p < delta.length) {
    const op = delta[p++];
    if (op! & 0x80) {
      let off = 0, n = 0;
      if (op! & 1) off |= delta[p++]!; if (op! & 2) off |= delta[p++]! << 8; if (op! & 4) off |= delta[p++]! << 16; if (op! & 8) off |= delta[p++]! << 24;
      if (op! & 16) n |= delta[p++]!; if (op! & 32) n |= delta[p++]! << 8; if (op! & 64) n |= delta[p++]! << 16;
      if (n === 0) n = 0x10000;
      out.set(base.subarray(off >>> 0, (off >>> 0) + n), o); o += n;
    } else if (op) { out.set(delta.subarray(p, p + op), o); o += op; p += op; }
    else throw new Error("git: bad delta");
  }
  return out;
}

interface PackEntryHead { type: number; size: number; dataStart: number; baseOffset?: number | undefined; baseOid?: string | undefined }
function entryHead(pack: Uint8Array, off: number): PackEntryHead {
  let c = pack[off++], type = (c! >> 4) & 7, size = c! & 15, s = 4;
  while (c! & 0x80) { c = pack[off++]; size |= (c! & 0x7f) << s; s += 7; }
  if (type === 6) {
    c = pack[off++]; let n = c! & 0x7f;
    while (c! & 0x80) { c = pack[off++]; n = ((n + 1) << 7) | (c! & 0x7f); }
    return { type, size, dataStart: off, baseOffset: n };
  }
  if (type === 7) return { type, size, dataStart: off + 20, baseOid: toHex(pack.subarray(off, off + 20)) };
  return { type, size, dataStart: off };
}

/** A pack in memory with its index (oid → offset). */
export class Pack {
  readonly offsets = new Map<string, number>();
  private cache = new Map<number, GitObject>();
  readonly data: Uint8Array;
  private external: ((oid: string) => Promise<GitObject | undefined>) | undefined;
  constructor(data: Uint8Array, external?: (oid: string) => Promise<GitObject | undefined>) { this.data = data; this.external = external; }
  /** Reads the object at an offset (deltas resolved). */
  async at(off: number): Promise<GitObject> {
    const hit = this.cache.get(off); if (hit) return hit;
    const h = entryHead(this.data, off);
    const raw = inflate(this.data, h.dataStart, h.size).data;
    let obj: GitObject;
    if (h.type === 6 || h.type === 7) {
      let base: GitObject | undefined;
      if (h.type === 6) base = await this.at(off - h.baseOffset!);
      else { const bo = this.offsets.get(h.baseOid!); base = bo !== undefined ? await this.at(bo) : await this.external?.(h.baseOid!); }
      if (!base) throw new Error(`git: missing delta base ${h.baseOid}`);
      obj = { type: base.type, data: applyDelta(base.data, raw) };
    } else obj = { type: TYPES[h.type]!, data: raw };
    if (this.cache.size > 512) this.cache.clear();
    this.cache.set(off, obj);
    return obj;
  }
  get(oid: string): Promise<GitObject> | undefined { const o = this.offsets.get(oid); return o === undefined ? undefined : this.at(o); }

  /** Reads an .idx v2 file into the offsets. */
  loadIndex(idx: Uint8Array): void {
    const v = new DataView(idx.buffer, idx.byteOffset, idx.byteLength);
    const n = v.getUint32(8 + 255 * 4), shaAt = 8 + 256 * 4, offAt = shaAt + n * 20 + n * 4, bigAt = offAt + n * 4;
    for (let i = 0; i < n; i++) {
      let off = v.getUint32(offAt + i * 4);
      if (off & 0x80000000) off = Number(v.getBigUint64(bigAt + (off & 0x7fffffff) * 8));
      this.offsets.set(toHex(idx.subarray(shaAt + i * 20, shaAt + i * 20 + 20)), off);
    }
  }

  /** Walks a pack received from a remote: every object's oid, offset and crc (what .idx needs); thin-pack bases come from `external`. */
  async index(onProgress?: (done: number, total: number) => void): Promise<{ oid: string; offset: number; crc: number }[]> {
    const d = this.data, v = new DataView(d.buffer, d.byteOffset, d.byteLength);
    if (text(d.subarray(0, 4)) !== "PACK") throw new Error("git: not a pack");
    const count = v.getUint32(8), rows: { offset: number; end: number }[] = [];
    let off = 12;
    for (let i = 0; i < count; i++) {
      const h = entryHead(d, off), used = inflate(d, h.dataStart, h.size).used;
      rows.push({ offset: off, end: h.dataStart + used }); off = h.dataStart + used;
    }
    const out: { oid: string; offset: number; crc: number }[] = [];
    // ref-deltas may point at objects later in the pack: name the plain objects first, then resolve the rest in passes
    const pending = rows.map((r, i) => i);
    let guard = 0;
    while (pending.length && guard++ < 64) {
      for (let k = 0; k < pending.length;) {
        const r = rows[pending[k]!], h = entryHead(d, r!.offset);
        if (h.type === 7 && !this.offsets.has(h.baseOid!) && !(await this.external?.(h.baseOid!))) { k++; continue; }
        const obj = await this.at(r!.offset), oid = await hashObject(obj.type, obj.data);
        this.offsets.set(oid, r!.offset);
        out.push({ oid, offset: r!.offset, crc: crc32(d.subarray(r!.offset, r!.end)) });
        pending.splice(k, 1);
        onProgress?.(out.length, count);
      }
    }
    if (pending.length) throw new Error("git: pack has deltas without bases");
    return out;
  }
}

/** Builds an .idx v2 for a pack. */
export function buildIndex(rows: { oid: string; offset: number; crc: number }[], packSha: Uint8Array): Promise<Uint8Array> {
  const s = [...rows].sort((a, b) => (a.oid < b.oid ? -1 : 1)), n = s.length;
  const big = s.filter((r) => r.offset >= 0x80000000);
  const buf = new Uint8Array(8 + 1024 + n * 28 + big.length * 8 + 40), v = new DataView(buf.buffer);
  buf.set([0xff, 0x74, 0x4f, 0x63, 0, 0, 0, 2]);
  const fan = new Uint32Array(256); for (const r of s) fan[parseInt(r.oid.slice(0, 2), 16)]!++;
  let acc = 0; for (let i = 0; i < 256; i++) { acc += fan[i]!; v.setUint32(8 + i * 4, acc); }
  let p = 8 + 1024;
  for (const r of s) { buf.set(fromHex(r.oid), p); p += 20; }
  for (const r of s) { v.setUint32(p, r.crc); p += 4; }
  let bi = 0;
  for (const r of s) { v.setUint32(p, r.offset >= 0x80000000 ? 0x80000000 | bi++ : r.offset); p += 4; }
  for (const r of big) { v.setBigUint64(p, BigInt(r.offset)); p += 8; }
  buf.set(packSha, p); p += 20;
  return sha1Bytes(buf.subarray(0, p)).then((h) => { buf.set(h, p); return buf; });
}

/** Writes a pack of whole objects (no deltas): what a push sends. */
export async function buildPack(objects: GitObject[]): Promise<Uint8Array> {
  const head = new Uint8Array(12), v = new DataView(head.buffer);
  head.set(utf8("PACK")); v.setUint32(4, 2); v.setUint32(8, objects.length);
  const parts: Uint8Array[] = [head];
  for (const o of objects) {
    let size = o.data.length, c = (TYPE_NUM[o.type] << 4) | (size & 15); size >>>= 4;
    const h: number[] = [];
    while (size) { h.push(c | 0x80); c = size & 0x7f; size >>>= 7; }
    h.push(c);
    parts.push(new Uint8Array(h), await deflate(o.data));
  }
  const body = concat(parts);
  return concat([body, await sha1Bytes(body)]);
}

// ---------- the object store (.git/objects) ----------
export class ObjectStore {
  private packs: Pack[] | undefined;
  private cache = new Map<string, GitObject>();
  readonly fs: FileSystem;
  readonly gitdir: string;
  constructor(fs: FileSystem, gitdir: string) { this.fs = fs; this.gitdir = gitdir; }
  private loosePath = (oid: string) => join(this.gitdir, "objects", oid.slice(0, 2), oid.slice(2));

  async loadPacks(): Promise<Pack[]> {
    if (this.packs) return this.packs;
    const dir = join(this.gitdir, "objects/pack"), packs: Pack[] = [];
    if (await this.fs.stat(dir)) {
      for (const e of await this.fs.readdir(dir)) {
        if (!e.name.endsWith(".idx")) continue;
        const idx = await this.fs.readFile(join(dir, e.name)), pack = await tryRead(this.fs, join(dir, e.name.replace(/\.idx$/, ".pack")));
        if (!pack) continue;
        const p = new Pack(pack, (oid) => this.read(oid).catch(() => undefined));
        p.loadIndex(idx); packs.push(p);
      }
    }
    return (this.packs = packs);
  }
  /** Forget the pack list (after a fetch wrote a new pack). */
  reloadPacks(): void { this.packs = undefined; }

  async has(oid: string): Promise<boolean> {
    if (this.cache.has(oid) || (await this.fs.stat(this.loosePath(oid)))) return true;
    return (await this.loadPacks()).some((p) => p.offsets.has(oid));
  }
  async read(oid: string): Promise<GitObject> {
    const hit = this.cache.get(oid); if (hit) return hit;
    let obj: GitObject | undefined;
    const loose = await tryRead(this.fs, this.loosePath(oid));
    if (loose) {
      const raw = inflate(loose).data, nul = raw.indexOf(0), [type] = text(raw.subarray(0, nul)).split(" ");
      obj = { type: type as ObjectType, data: raw.subarray(nul + 1) };
    } else for (const p of await this.loadPacks()) { const g = p.get(oid); if (g) { obj = await g; break; } }
    if (!obj) throw new GitError("notfound", `object ${oid} not found`);
    if (this.cache.size > 2000) this.cache.clear();
    this.cache.set(oid, obj);
    return obj;
  }
  async write(type: ObjectType, data: Uint8Array): Promise<string> {
    const raw = objectBytes(type, data), oid = await sha1(raw);
    if (!(await this.has(oid))) {
      await this.fs.mkdir(join(this.gitdir, "objects", oid.slice(0, 2)));
      await this.fs.writeFile(this.loosePath(oid), await deflate(raw));
    }
    this.cache.set(oid, { type, data });
    return oid;
  }
  /** Stores a pack received from a remote (with its new .idx). */
  async writePack(pack: Uint8Array, onProgress?: (done: number, total: number) => void): Promise<number> {
    if (pack.length <= 32) return 0;
    const p = new Pack(pack, (oid) => this.read(oid).catch(() => undefined));
    const rows = await p.index(onProgress);
    const sum = pack.subarray(pack.length - 20), name = toHex(sum), dir = join(this.gitdir, "objects/pack");
    await this.fs.mkdir(dir);
    await this.fs.writeFile(join(dir, `pack-${name}.pack`), pack);
    await this.fs.writeFile(join(dir, `pack-${name}.idx`), await buildIndex(rows, sum));
    this.reloadPacks();
    return rows.length;
  }
  async readTree(oid: string): Promise<TreeEntry[]> {
    let o = await this.read(oid);
    if (o.type === "commit") o = await this.read(decodeCommit(o.data).tree);
    if (o.type !== "tree") throw new GitError("type", `${oid} is not a tree`);
    return decodeTree(o.data);
  }
  async readCommit(oid: string): Promise<Commit> {
    let o = await this.read(oid);
    while (o.type === "tag") o = await this.read(decodeTag(o.data).object);
    if (o.type !== "commit") throw new GitError("type", `${oid} is not a commit`);
    return decodeCommit(o.data);
  }
}

export type GitErrorCode = "notfound" | "type" | "conflict" | "dirty" | "exists" | "auth" | "network" | "rejected" | "nothing" | "state" | "invalid";
/** A git operation failed: `code` says why (a conflict to resolve, a push the remote rejected, a missing sign-in…). */
export class GitError extends Error {
  code: GitErrorCode;
  data?: unknown | undefined;
  constructor(code: GitErrorCode, message: string, data?: unknown) { super(message); this.name = "GitError"; this.code = code; this.data = data; }
}
