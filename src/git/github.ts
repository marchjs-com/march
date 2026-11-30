// march/git — GitHub over its REST API (api.github.com answers CORS itself): who the token belongs to, the user's
// repositories, create a repository, open / list pull requests, and the OAuth device flow ("enter this code on
// github.com/login/device"). Tokens live in march/vault (see `vaultAuth`): this module takes them as arguments and
// never stores, logs or puts them in a URL.
import { GitError } from "./objects.ts";
import type { Credentials } from "./remote.ts";

export interface GitHubOptions {
  token: string;
  /** API base (GitHub Enterprise: "https://ghe.example/api/v3"). */
  api?: string | undefined;
  fetch?: typeof fetch | undefined;
  signal?: AbortSignal | undefined;
}
export interface GitHubRepo { name: string; fullName: string; private: boolean; cloneUrl: string; htmlUrl: string; defaultBranch: string; description: string | null; updatedAt: string }
export interface GitHubPull { number: number; title: string; state: string; draft: boolean; htmlUrl: string; head: string; base: string; user: string }

const API = "https://api.github.com";
async function call<T>(o: GitHubOptions, path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const f = o.fetch ?? fetch;
  let r: Response;
  try {
    r = await f((o.api ?? API) + path, {
      method: init.method ?? "GET",
      headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${o.token}`, "X-GitHub-Api-Version": "2022-11-28", ...(init.body ? { "Content-Type": "application/json" } : {}) },
      ...(init.body ? { body: JSON.stringify(init.body) } : {}),
      ...(o.signal ? { signal: o.signal } : {}),
    });
  } catch (e) { throw new GitError("network", `GitHub could not be reached (${(e as Error)?.message ?? e})`); }
  const data = r.status === 204 ? undefined : await r.json().catch(() => undefined);
  if (r.status === 401) throw new GitError("auth", "GitHub did not accept the token");
  if (r.status === 403 || r.status === 429) throw new GitError("auth", (data as { message?: string })?.message ?? "GitHub refused the request");
  if (r.status === 404) throw new GitError("notfound", "Not found on GitHub (or the token cannot see it)");
  if (r.status === 422) throw new GitError("invalid", ((data as { errors?: { message?: string }[]; message?: string })?.errors?.[0]?.message) ?? (data as { message?: string })?.message ?? "GitHub rejected the request");
  if (!r.ok) throw new GitError("network", `GitHub: HTTP ${r.status}`);
  return data as T;
}
interface RawRepo { name: string; full_name: string; private: boolean; clone_url: string; html_url: string; default_branch: string; description: string | null; updated_at: string }
const repoOf = (r: RawRepo): GitHubRepo => ({ name: r.name, fullName: r.full_name, private: r.private, cloneUrl: r.clone_url, htmlUrl: r.html_url, defaultBranch: r.default_branch, description: r.description, updatedAt: r.updated_at });
interface RawPull { number: number; title: string; state: string; draft?: boolean; html_url: string; head: { ref: string }; base: { ref: string }; user: { login: string } }
const pullOf = (p: RawPull): GitHubPull => ({ number: p.number, title: p.title, state: p.state, draft: !!p.draft, htmlUrl: p.html_url, head: p.head.ref, base: p.base.ref, user: p.user.login });

/** The signed-in user (checks that a token works). */
export async function githubUser(o: GitHubOptions): Promise<{ login: string; name: string | null; avatarUrl: string }> {
  const u = await call<{ login: string; name: string | null; avatar_url: string }>(o, "/user");
  return { login: u.login, name: u.name, avatarUrl: u.avatar_url };
}
/** The user's repositories, most recently pushed first. */
export async function githubRepos(o: GitHubOptions & { page?: number | undefined; perPage?: number | undefined }): Promise<GitHubRepo[]> {
  return (await call<RawRepo[]>(o, `/user/repos?sort=pushed&per_page=${o.perPage ?? 50}&page=${o.page ?? 1}`)).map(repoOf);
}
/** Creates a repository for the user (or in an organization with `org`). */
export async function createGithubRepo(o: GitHubOptions & { name: string; description?: string | undefined; private?: boolean | undefined; org?: string | undefined }): Promise<GitHubRepo> {
  const path = o.org ? `/orgs/${encodeURIComponent(o.org)}/repos` : "/user/repos";
  return repoOf(await call<RawRepo>(o, path, { method: "POST", body: { name: o.name, description: o.description ?? "", private: o.private ?? true, auto_init: false } }));
}
/** "https://github.com/owner/repo(.git)" or "owner/repo" → { owner, repo }; undefined when it is not GitHub. */
export function parseGithubUrl(url: string): { owner: string; repo: string } | undefined {
  const m = /^(?:https?:\/\/(?:[^@/]*@)?github\.com\/|git@github\.com:)?([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/.exec(url.trim());
  return m ? { owner: m[1]!, repo: m[2]! } : undefined;
}
/** Opens a pull request from `head` into `base`. */
export async function createPullRequest(o: GitHubOptions & { owner: string; repo: string; title: string; head: string; base: string; body?: string | undefined; draft?: boolean | undefined }): Promise<GitHubPull> {
  return pullOf(await call<RawPull>(o, `/repos/${encodeURIComponent(o.owner)}/${encodeURIComponent(o.repo)}/pulls`, { method: "POST", body: { title: o.title, head: o.head, base: o.base, body: o.body ?? "", draft: o.draft ?? false } }));
}
/** The pull requests of a repository (open by default). */
export async function listPullRequests(o: GitHubOptions & { owner: string; repo: string; state?: "open" | "closed" | "all" | undefined }): Promise<GitHubPull[]> {
  return (await call<RawPull[]>(o, `/repos/${encodeURIComponent(o.owner)}/${encodeURIComponent(o.repo)}/pulls?state=${o.state ?? "open"}&per_page=50`)).map(pullOf);
}

/**
 * OAuth device flow: `start` gives a code the user types on github.com/login/device (in their own browser tab);
 * `poll` waits until they approve and resolves with the token. Needs an OAuth app's `clientId`; github.com's login
 * endpoints have no CORS, so in a page they go through the same `corsProxy` as git.
 */
export async function githubDeviceFlow(o: { clientId: string; scope?: string | undefined; corsProxy?: string | undefined; fetch?: typeof fetch | undefined; signal?: AbortSignal | undefined }) {
  const f = o.fetch ?? fetch, base = o.corsProxy ? o.corsProxy.replace(/\/$/, "") + "/github.com" : "https://github.com";
  const post = async (path: string, body: Record<string, string>) => {
    const r = await f(base + path, { method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json" }, body: JSON.stringify(body), ...(o.signal ? { signal: o.signal } : {}) });
    if (!r.ok) throw new GitError("network", `GitHub sign-in: HTTP ${r.status}`);
    return r.json() as Promise<Record<string, string | number>>;
  };
  const d = await post("/login/device/code", { client_id: o.clientId, scope: o.scope ?? "repo" });
  if (!d["device_code"]) throw new GitError("auth", String(d["error_description"] ?? "GitHub did not start the sign-in"));
  return {
    userCode: String(d["user_code"]), verificationUri: String(d["verification_uri"]), expiresIn: Number(d["expires_in"]),
    /** Resolves with the token once the user approves; rejects when they deny, the code expires or `signal` aborts. */
    async poll(): Promise<string> {
      let wait = Number(d["interval"] ?? 5) * 1000;
      const until = Date.now() + Number(d["expires_in"]) * 1000;
      while (Date.now() < until) {
        await new Promise((r) => setTimeout(r, wait));
        if (o.signal?.aborted) throw new GitError("auth", "Sign-in cancelled");
        const t = await post("/login/oauth/access_token", { client_id: o.clientId, device_code: String(d["device_code"]), grant_type: "urn:ietf:params:oauth:grant-type:device_code" });
        if (t["access_token"]) return String(t["access_token"]);
        if (t["error"] === "slow_down") wait += 5000;
        else if (t["error"] !== "authorization_pending") throw new GitError("auth", String(t["error_description"] ?? t["error"]));
      }
      throw new GitError("auth", "The sign-in code expired");
    },
  };
}

/** What a vault (march/vault) needs to give: an async get/set by name. */
export interface TokenStore { get<T = unknown>(name: string): Promise<T | undefined>; set(name: string, value: unknown): Promise<void>; remove(name: string): Promise<void> }
export interface SavedToken { token: string; username?: string | undefined; login?: string | undefined }
const keyOf = (host: string) => `git:${host}`;
/** The host of a URL ("github.com"); the text itself when it is not a URL. */
export const hostOf = (url: string): string => { try { return new URL(url).host; } catch { return url; } };

/** Saves a token for a host in the vault (encrypted at rest; the vault must be unlocked). */
export const saveToken = (vault: TokenStore, host: string, t: SavedToken): Promise<void> => vault.set(keyOf(host), t);
/** The token saved for a host, or undefined. */
export const readToken = (vault: TokenStore, host: string): Promise<SavedToken | undefined> => vault.get<SavedToken>(keyOf(host)).catch(() => undefined);
/** Removes the token saved for a host. */
export const forgetToken = (vault: TokenStore, host: string): Promise<void> => vault.remove(keyOf(host));

/**
 * The `auth` callback for clone / fetch / push from a vault: the saved token for the URL's host; when the remote still
 * says no (or none is saved) it calls `ask(host)` (a sign-in dialog the user fills) and saves what it returns.
 */
export function vaultAuth(vault: TokenStore, ask?: (host: string) => Promise<SavedToken | undefined>) {
  return async (url: string, attempt: number): Promise<Credentials | undefined> => {
    const host = hostOf(url);
    let t = attempt === 0 ? await readToken(vault, host) : undefined;
    if (!t && attempt > 0 && ask) { t = await ask(host); if (t) await saveToken(vault, host, t); }
    if (!t) return undefined;
    // GitHub takes any username with a token as the password
    return { username: t.username || "x-access-token", password: t.token };
  };
}
