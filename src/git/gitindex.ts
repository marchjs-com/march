// march/git — the index (.git/index, "DIRC" version 2): the staging area. Desktop git reads what this writes and the
// other way round. Extensions (cached trees and the like) are dropped on write; git rebuilds them when it needs them.
import { utf8, text, toHex, fromHex, concat, sha1Bytes } from "./bytes.ts";

export interface IndexEntry {
  path: string; oid: string; mode: number;
  /** Size and mtime as seen when staged: a file with the same size and mtime is taken as unchanged (no hashing). */
  size: number; mtimeMs: number;
  /** 0 normal; 1 base, 2 ours, 3 theirs while a merge conflict is open. */
  stage: number;
}

export function readIndex(b: Uint8Array | undefined): IndexEntry[] {
  if (!b || b.length < 12) return [];
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (text(b.subarray(0, 4)) !== "DIRC") throw new Error("git: bad index");
  const version = v.getUint32(4), n = v.getUint32(8), out: IndexEntry[] = [];
  let p = 12, prev = "";
  for (let i = 0; i < n; i++) {
    const mtime = v.getUint32(p + 8) * 1000 + Math.floor(v.getUint32(p + 12) / 1e6);
    const mode = v.getUint32(p + 24), size = v.getUint32(p + 36), oid = toHex(b.subarray(p + 40, p + 60));
    const flags = v.getUint16(p + 60), stage = (flags >> 12) & 3;
    let q = p + 62;
    if (version >= 3 && flags & 0x4000) q += 2;
    let path: string;
    if (version === 4) {
      let strip = 0, c, s = 0;
      do { c = b[q++]; strip |= (c! & 0x7f) << s; s += 7; } while (c! & 0x80);
      const end = b.indexOf(0, q); path = prev.slice(0, prev.length - strip) + text(b.subarray(q, end)); p = end + 1;
    } else {
      const end = b.indexOf(0, q); path = text(b.subarray(q, end));
      p += Math.ceil((end - p + 1) / 8) * 8;
    }
    prev = path;
    out.push({ path, oid, mode, size, mtimeMs: mtime, stage });
  }
  return out;
}

const cmp = (a: IndexEntry, b: IndexEntry) => (a.path < b.path ? -1 : a.path > b.path ? 1 : a.stage - b.stage);

export async function writeIndex(entries: IndexEntry[]): Promise<Uint8Array> {
  const sorted = [...entries].sort(cmp), parts: Uint8Array[] = [];
  const head = new Uint8Array(12), hv = new DataView(head.buffer);
  head.set(utf8("DIRC")); hv.setUint32(4, 2); hv.setUint32(8, sorted.length); parts.push(head);
  for (const e of sorted) {
    const name = utf8(e.path), len = Math.ceil((62 + name.length + 1) / 8) * 8;
    const b = new Uint8Array(len), v = new DataView(b.buffer);
    const s = Math.floor(e.mtimeMs / 1000), ns = Math.round((e.mtimeMs % 1000) * 1e6);
    v.setUint32(0, s); v.setUint32(4, ns); v.setUint32(8, s); v.setUint32(12, ns);
    v.setUint32(24, e.mode); v.setUint32(36, e.size >>> 0);
    b.set(fromHex(e.oid), 40);
    v.setUint16(60, (Math.min(name.length, 0xfff)) | (e.stage << 12));
    b.set(name, 62);
    parts.push(b);
  }
  const body = concat(parts);
  return concat([body, await sha1Bytes(body)]);
}
