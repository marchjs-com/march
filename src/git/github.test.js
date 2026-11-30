// march/git GitHub helpers: REST calls carry the token only in the Authorization header, errors map to GitError codes,
// vaultAuth reads a saved token first and asks (then saves) only after the remote says no.
import { test } from "node:test";
import assert from "node:assert/strict";

const { createGithubRepo, createPullRequest, githubUser, parseGithubUrl, vaultAuth, readToken, GitError } = await import("./index.ts");

const fake = (status, body, seen) => async (url, init) => { seen?.push({ url, init }); return new Response(body === undefined ? null : JSON.stringify(body), { status }); };

test("REST: create repo and PR, token only in the header", async () => {
  const seen = [];
  const repo = await createGithubRepo({ token: "T0KEN", fetch: fake(201, { name: "p", full_name: "me/p", private: true, clone_url: "https://github.com/me/p.git", html_url: "https://github.com/me/p", default_branch: "main", description: null, updated_at: "x" }, seen), name: "p" });
  assert.equal(repo.cloneUrl, "https://github.com/me/p.git");
  assert.equal(seen[0].url, "https://api.github.com/user/repos");
  assert.equal(seen[0].init.headers.Authorization, "Bearer T0KEN");
  assert.doesNotMatch(seen[0].url + seen[0].init.body, /T0KEN/);
  const pr = await createPullRequest({ token: "t", fetch: fake(201, { number: 7, title: "x", state: "open", html_url: "h", head: { ref: "f" }, base: { ref: "main" }, user: { login: "me" } }), owner: "me", repo: "p", title: "x", head: "f", base: "main" });
  assert.equal(pr.number, 7);
  await assert.rejects(githubUser({ token: "bad", fetch: fake(401, { message: "Bad credentials" }) }), (e) => e instanceof GitError && e.code === "auth");
  await assert.rejects(createGithubRepo({ token: "t", fetch: fake(422, { errors: [{ message: "name already exists on this account" }] }), name: "p" }), /already exists/);
});

test("parseGithubUrl", () => {
  assert.deepEqual(parseGithubUrl("https://github.com/marchjs-com/march.git"), { owner: "marchjs-com", repo: "march" });
  assert.deepEqual(parseGithubUrl("git@github.com:a/b.git"), { owner: "a", repo: "b" });
  assert.equal(parseGithubUrl("https://gitlab.com/a/b"), undefined);
});

test("vaultAuth: saved token first, ask and save after a refusal", async () => {
  const store = new Map();
  const vault = { get: async (k) => store.get(k), set: async (k, v) => void store.set(k, v), remove: async (k) => void store.delete(k) };
  let asked = 0;
  const auth = vaultAuth(vault, async () => { asked++; return { token: "new" }; });
  assert.equal(await auth("https://github.com/a/b.git", 0), undefined);
  assert.deepEqual(await auth("https://github.com/a/b.git", 1), { username: "x-access-token", password: "new" });
  assert.equal(asked, 1);
  assert.deepEqual(await readToken(vault, "github.com"), { token: "new" });
  assert.deepEqual(await auth("https://github.com/a/b.git", 0), { username: "x-access-token", password: "new" });
});
