// march/git — the file system shape git works on. It is march/fs's `FileSystem` (memory, IndexedDB/OPFS, a local-disk
// folder through the File System Access API, …); declared here structurally so march/git never carries a file system of
// its own. Paths are absolute POSIX paths ("/", "/src/a.ts").
export type FsType = "file" | "dir" | "symlink";
export interface FsStat { type: FsType; size: number; mtimeMs: number; mode?: number | undefined }
export interface FsEntry { name: string; type: FsType }
export interface FileSystem {
  readonly kind: string;
  readFile(path: string): Promise<Uint8Array>;
  writeFile(path: string, data: Uint8Array | string): Promise<void>;
  stat(path: string): Promise<FsStat | null>;
  readdir(path: string): Promise<FsEntry[]>;
  mkdir(path: string): Promise<void>;
  rm(path: string, o?: { recursive?: boolean | undefined }): Promise<void>;
  rename(from: string, to: string): Promise<void>;
  watch?(path: string, cb: (changes: { path: string; type: "add" | "change" | "remove" }[]) => void): () => void;
}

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
