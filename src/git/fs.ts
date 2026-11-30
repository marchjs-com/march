// march/git — the file system git works on is march/fs's `FileSystem` (memory, IndexedDB/OPFS, a local-disk folder
// through the File System Access API, …): march/git never carries a file system of its own. Paths are absolute POSIX
// paths ("/", "/src/a.ts"). The small path helpers below are what the engine uses on hot paths.
export type { FileSystem, FsStat, FsEntry, FsType } from "../fs/index.ts";
import type { FileSystem } from "../fs/index.ts";

export const join = (...p: string[]): string => {
  const s = p.filter(Boolean).join("/").replace(/\/+/g, "/");
  return s.length > 1 && s.endsWith("/") ? s.slice(0, -1) : s || "/";
};
export const dirname = (p: string): string => { const i = p.lastIndexOf("/"); return i <= 0 ? "/" : p.slice(0, i); };
export const basename = (p: string): string => p.slice(p.lastIndexOf("/") + 1);

/** Reads a file, or undefined when it is missing. */
export async function tryRead(fs: FileSystem, path: string): Promise<Uint8Array | undefined> {
  if (!(await fs.stat(path))) return undefined;
  try { return await fs.readFile(path); } catch { return undefined; }
}
