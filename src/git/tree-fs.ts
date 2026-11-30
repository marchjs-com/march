// march/git — a commit as a read-only FileSystem (kind "git"): "open this file at that revision", browse an old tree,
// or diff two revisions with the same tools that read the working folder.
import { GitError } from "./objects.ts";
import type { Repo } from "./repo.ts";
import type { FileSystem, FsEntry, FsStat } from "./fs.ts";

const ro = (): never => { const e = new GitError("invalid", "A revision is read-only") as GitError & { code: string }; (e as { fsCode?: string | undefined }).fsCode = "EROFS"; throw e; };

/** A read-only view of `rev` (a commit, branch or tag) in `repo`. */
export async function treeFs(repo: Repo, rev: string): Promise<FileSystem> {
  const oid = await repo.resolve(rev), c = await repo.objects.readCommit(oid), when = c.committer.timestamp * 1000;
  const files = await repo.flatTree(oid), dirs = new Set<string>([""]);
  for (const p of files.keys()) { const parts = p.split("/"); for (let i = 1; i < parts.length; i++) dirs.add(parts.slice(0, i).join("/")); }
  const rel = (p: string) => p.replace(/^\/+|\/+$/g, "");
  const notFound = (p: string): never => { const e = new GitError("notfound", `${p} is not in ${rev}`); (e as { fsCode?: string | undefined }).fsCode = "ENOENT"; throw e; };
  return {
    kind: "git",
    async readFile(p) { const f = files.get(rel(p)); return f ? (await repo.objects.read(f.oid)).data : notFound(p); },
    async stat(p): Promise<FsStat | null> {
      const r = rel(p), f = files.get(r);
      if (f) return { type: f.mode === 0o120000 ? "symlink" : "file", size: (await repo.objects.read(f.oid)).data.length, mtimeMs: when, mode: f.mode };
      return dirs.has(r) ? { type: "dir", size: 0, mtimeMs: when } : null;
    },
    async readdir(p): Promise<FsEntry[]> {
      const r = rel(p), pre = r ? r + "/" : "", out = new Map<string, FsEntry>();
      if (!dirs.has(r)) notFound(p);
      for (const k of files.keys()) if (k.startsWith(pre)) { const rest = k.slice(pre.length), i = rest.indexOf("/"); out.set(i < 0 ? rest : rest.slice(0, i), { name: i < 0 ? rest : rest.slice(0, i), type: i < 0 ? "file" : "dir" }); }
      return [...out.values()];
    },
    writeFile: ro, mkdir: ro, rm: ro, rename: ro,
  };
}
