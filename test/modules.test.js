import { test } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../src/testing/dom.ts";
installDom({ url: "http://localhost/" });
const { signal, h, render, effect, createRoot } = await import("../src/index.ts");
const R = await import("../src/router/index.ts");
const D = await import("../src/data/index.ts");
const { schema, fieldType } = await import("../src/schema/index.ts");
const A = await import("../src/access/index.ts");

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));

test("router: matching, params, query, lazy pages, guards, Link, setQuery", async () => {
  assert.deepEqual(R.matchRoute([R.compilePath("/users/:id")], "/users/42").params, { id: "42" });
  assert.equal(R.matchRoute([R.compilePath("/a/*rest")], "/a/b/c").params.rest, "b/c");
  const Home = () => h("h1", {}, "home");
  const User = (p) => h("h1", {}, `user ${p.params.id}`);
  R.createRouter({ routes: { "/": { component: Home }, "/users/:id": () => Promise.resolve({ default: User }), "/secret": { component: Home, meta: {} }, "/admin": () => Promise.resolve({ default: Home, guard: () => "/" }) } });
  const el = document.createElement("div");
  render(() => [h(R.Link, { href: "/users/7" }, "go"), h(R.Router, { wrap: (page, to) => h("section", { "data-path": to.path }, page()) })], el);
  await tick();
  assert.equal(el.querySelector("h1").textContent, "home");
  el.querySelector("a").click();
  await tick(); await tick();
  assert.equal(location.pathname, "/users/7");
  assert.equal(el.querySelector("h1").textContent, "user 7");
  assert.equal(el.querySelector("section").getAttribute("data-path"), "/users/7", "wrap gets the route");
  assert.equal(el.querySelector("a").getAttribute("aria-current"), "page");
  assert.equal(R.params().id, "7");
  const h1 = el.querySelector("h1");
  const p = R.setQuery({ tab: "info", empty: "" });
  assert.equal(R.query().tab, "info", "query updates synchronously");
  await p;
  assert.equal(location.search, "?tab=info");
  assert.equal(el.querySelector("h1"), h1, "page is not re-mounted on a query-only change");
  await R.navigate("/admin");
  await tick();
  assert.equal(location.pathname, "/", "guard redirected");
  await R.navigate("/nope");
  assert.equal(el.textContent.includes("Not found"), true);
  await assert.rejects(R.navigate("https://evil.example/"), /same-origin/);
  R._resetRouter();
});

test("router: nested layouts, redirects, leave guard, preload, meta", async () => {
  const Shell = (p) => h("section", { class: "shell" }, p.children);
  const Inner = (p) => h("div", { class: "inner" }, p.children);
  let loads = 0;
  const Page = () => h("h2", {}, "page");
  R.createRouter({
    routes: { "/": { component: () => h("h2", {}, "home") }, "/a/b": { load: async () => { loads++; return { default: Page, meta: { description: "B page" }, title: "B" }; }, layouts: [async () => ({ default: Shell }), async () => ({ default: Inner })] } },
    redirects: { "/old/:x": "/a/:x" },
  });
  const el = document.createElement("div");
  render(() => h(R.Router, {}), el);
  await tick();
  await R.preload("/a/b");
  assert.equal(loads, 1);
  await R.navigate("/old/b");
  await tick();
  assert.equal(location.pathname, "/a/b");
  assert.equal(el.querySelector("section.shell div.inner h2").textContent, "page");
  assert.equal(loads, 1, "preloaded module reused");
  assert.equal(document.title, "B");
  assert.equal(document.head.querySelector('meta[name="description"]').getAttribute("content"), "B page");
  let allow = false;
  const off = R.beforeLeave(() => allow);
  await R.navigate("/");
  assert.equal(location.pathname, "/a/b", "leave guard kept the page");
  allow = true;
  await R.navigate("/");
  assert.equal(location.pathname, "/");
  off();
  assert.equal(R.fillPath("/u/:id/*rest", { id: 7, rest: "x/y" }), "/u/7/x/y");
  R._resetRouter();
});

test("query: loads, caches by key, dedupes, refetches on key change, retries transient errors", async () => {
  let calls = 0;
  const page = signal(1);
  const fetcher = async ({ signal: s }) => { calls++; await tick(1); if (s.aborted) throw Object.assign(new Error("a"), { name: "AbortError" }); return `p${page.peek()}`; };
  let q1, q2;
  createRoot(() => { q1 = D.query(fetcher, { key: () => ["items", page()] }); q2 = D.query(fetcher, { key: () => ["items", page()] }); });
  assert.equal(q1.loading(), true);
  await tick(25);
  assert.equal(q1(), "p1"); assert.equal(q2(), "p1");
  assert.equal(calls, 1, "deduped");
  page.set(2);
  await tick(25);
  assert.equal(q1(), "p2");
  D.configure({ retryDelay: 1 });
  let n = 0;
  let q3;
  createRoot(() => { q3 = D.query(async () => { n++; if (n < 3) throw Object.assign(new Error("down"), { status: 503 }); return "ok"; }, { key: "flaky" }); });
  await tick(60);
  assert.equal(q3(), "ok"); assert.equal(n, 3);
  let m = 0, q4;
  createRoot(() => { q4 = D.query(async () => { m++; throw Object.assign(new Error("no"), { status: 403 }); }, { key: "forbidden" }); });
  await tick(10);
  assert.equal(q4.error().message, "no"); assert.equal(m, 1, "4xx not retried");
});

test("query without key tracks signals read before the first await", async () => {
  const id = signal("a");
  const seen = [];
  let q;
  createRoot(() => { q = D.query(async () => { const v = id(); seen.push(v); await tick(1); return v.toUpperCase(); }); });
  await tick(25);
  assert.equal(q(), "A");
  id.set("b");
  await tick(25);
  assert.equal(q(), "B");
  assert.deepEqual(seen, ["a", "b"]);
});

test("mutation: invalidates queries, optimistic undo on error", async () => {
  let v = 1, q;
  createRoot(() => { q = D.query(async () => v, { key: ["counter"] }); });
  await tick(2);
  const inc = D.mutation(async () => { v++; }, { invalidates: ["counter"] });
  await inc();
  await tick(2);
  assert.equal(q(), 2);
  const fail = D.mutation(async () => { throw new Error("x"); }, { optimistic: () => { q.mutate(99); return () => q.mutate(2); } });
  await assert.rejects(fail());
  assert.equal(q(), 2);
  assert.equal(fail.error().message, "x");
});

test("query: cached data no mounted query uses expires after cacheTime", async () => {
  D.configure({ cacheTime: 80 });
  let n = 0, q;
  const fetcher = async () => ++n;
  const stop = createRoot((dispose) => { q = D.query(fetcher, { key: "ct" }); return dispose; });
  await tick(2);
  assert.equal(q(), 1);
  stop();
  createRoot(() => { q = D.query(fetcher, { key: "ct" }); });
  assert.equal(q(), 1, "within cacheTime: shown from the cache at once");
  await tick(2);
  assert.equal(q(), 2);
  q = null;
  await tick(120);
  createRoot(() => { q = D.query(fetcher, { key: "ct" }); });
  assert.equal(q(), 2, "a mounted query still uses the key: kept");
  const unused = createRoot((dispose) => { D.query(fetcher, { key: "gone" }); return dispose; });
  await tick(2);
  unused();
  await tick(120);
  createRoot(() => { q = D.query(fetcher, { key: "gone" }); });
  assert.equal(q(), undefined, "older than cacheTime and unused: dropped");
  assert.equal(q.loading(), true);
  D.configure({ cacheTime: 5 * 60_000 });
});

test("query: a new key drops the old key's data unless keep is set", async () => {
  const id = signal(1);
  let q, k;
  createRoot(() => {
    q = D.query(async () => { await tick(1); return `u${id.peek()}`; }, { key: () => ["kd", id()] });
    k = D.query(async () => { await tick(1); return `u${id.peek()}`; }, { key: () => ["kk", id()], keep: true });
  });
  await tick(15);
  assert.equal(q(), "u1");
  id.set(2);
  assert.equal(q(), undefined, "another user's data is not shown while the new one loads");
  assert.equal(q.loading(), true);
  assert.equal(k(), "u1", "keep: the old data stays (refreshing)");
  assert.equal(k.refreshing(), true);
  await tick(15);
  assert.equal(q(), "u2"); assert.equal(k(), "u2");
});

test("mutation: pending while any call runs; a throwing onSuccess does not undo a saved change", async () => {
  const slow = D.mutation(async (ms) => { await tick(ms); return ms; });
  const a = slow(5), b = slow(30);
  assert.equal(slow.pending(), true);
  await a;
  assert.equal(slow.pending(), true, "the second call still runs");
  await b;
  assert.equal(slow.pending(), false);
  let undone = 0;
  const save = D.mutation(async () => "ok", { optimistic: () => () => { undone++; }, onSuccess: () => { throw new Error("after"); } });
  await assert.rejects(save(), /after/);
  assert.equal(undone, 0, "the write succeeded: the optimistic change stays");
});

test("schema: validate, coerce, defaults, columns, conditional fields", () => {
  const S = schema({
    title: { type: "text", required: true, max: 5 },
    price: { type: "money", currency: "EUR", min: 0 },
    status: { type: "pick", options: ["draft", "live"], default: "draft" },
    tags: "list",
    note: { type: "text", required: true, when: (v) => v.status === "live" },
    data: "json",
  });
  assert.deepEqual(S.defaults(), { title: "", price: null, status: "draft", tags: [], note: "", data: null });
  const r = S.validate({ title: "toolong", price: "-1", status: "draft", data: "{bad" });
  assert.equal(r.ok, false);
  assert.deepEqual(Object.keys(r.errors).sort(), ["data", "price", "title"]);
  assert.equal(S.validate({ title: "ok", price: "12,5", status: "live", note: "" }).errors.note, "This field is required");
  assert.deepEqual(S.parse({ price: "1.234,50", tags: "a, b\nc" }), { price: 1234.5, tags: ["a", "b", "c"] });
  const cols = S.columns();
  assert.deepEqual(cols.find((c) => c.key === "price").format, ["money", "EUR"]);
  assert.equal(cols.find((c) => c.key === "status").filter, "select");
  assert.equal(S.pick("title").fields.length, 1);
  // a field type marked hidden (password, hidden, or a custom one) gets no column
  fieldType("apiSecret", { hidden: true });
  const keys = schema({ name: "text", pw: "password", id: "hidden", token: "apiSecret" }).columns().map((c) => c.key);
  assert.deepEqual(keys, ["name"]);
  assert.throws(() => schema({ x: "nope" }), /unknown field type/);
});

test("access: can/role/method gate", () => {
  A.setAccess(null);
  assert.equal(A.can("x"), false);
  assert.equal(A.denied({ perm: "x" }), "auth");
  A.setAccess({ user: { id: 1 }, roles: ["reviewer"], perms: ["plugins.review"], methods: ["sso"] });
  assert.equal(A.can("plugins.review"), true);
  assert.equal(A.can(["a", "plugins.review"]), true);
  assert.equal(A.role(), "reviewer");
  assert.equal(A.denied({ method: "phone" }), "method");
  const el = document.createElement("div");
  render(() => h(A.Gate, { method: "phone", fallback: (why) => `need ${why}` }, "secret"), el);
  assert.equal(el.textContent, "need method");
  A.setAccess({ user: { id: 1 }, methods: ["phone"], perms: ["*"] });
  assert.equal(el.textContent, "secret");
  assert.equal(A.can("anything"), true);
});
