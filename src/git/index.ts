// march/git — git in the browser, on any march/fs file system (memory, IndexedDB/OPFS, a folder on the user's disk).
// Our own small engine: git's own formats (loose objects, packs with deltas, index v2, refs, reflogs, config), so a
// folder made here is a normal repository for desktop git and the other way round. Remotes over smart HTTP (GitHub,
// GitLab, any git server); in a page, GitHub's git endpoints go through a CORS proxy (`corsProxy`).
//
//   import { clone, openRepo, initRepo, push, pull } from "march/git";
//   const repo = await clone(fs, "https://github.com/owner/repo.git", { corsProxy, auth, author });
//   await fs.writeFile("/README.md", "# Hi\n");
//   await repo.add(".");
//   await repo.commit({ message: "Update README" });
//   await push(repo, { auth });
//   repo.status();   // live: Map path → "modified" | "added" | "untracked" | …
//
// Errors are GitError with a `code` ("conflict", "dirty", "rejected", "auth", "notfound", …) a UI can act on.
export { Repo, initRepo, openRepo, findRepo } from "./repo.ts";
export type { GitFileStatus, FileChange, Author, LogEntry, BranchInfo, MergeOutcome, BlameLine, StashEntry, RepoOptions, OperationState } from "./repo.ts";
export { clone, fetchRemote, pull, push, listRemote } from "./remote.ts";
export type { Credentials, Progress, RemoteOptions, RemoteRef, RemoteInfo, FetchResult, PushResult } from "./remote.ts";
export { GitError, decodeCommit, decodeTree, encodeCommit, encodeTree, hashObject } from "./objects.ts";
export type { GitErrorCode, Commit, TreeEntry, Person, ObjectType, GitObject } from "./objects.ts";
export { hunks, unifiedDiff, applyHunks, merge3, diffLines, splitLines } from "./diff.ts";
export type { Hunk, HunkLine, MergeResult, Edit } from "./diff.ts";
export { gitignore } from "./ignore.ts";
export { inflate, deflate } from "./zlib.ts";
export { treeFs } from "./tree-fs.ts";
export type { FileSystem, FsStat, FsEntry, FsType } from "./fs.ts";
export { githubUser, githubRepos, createGithubRepo, createPullRequest, listPullRequests, parseGithubUrl, githubDeviceFlow, vaultAuth, saveToken, readToken, forgetToken, hostOf } from "./github.ts";
export type { GitHubOptions, GitHubRepo, GitHubPull, TokenStore, SavedToken } from "./github.ts";
/** The CORS proxy march/git uses in a page for github.com's git endpoints (tools/git-proxy). */
export const GITHUB_PROXY = "https://git.marchjs.com";
